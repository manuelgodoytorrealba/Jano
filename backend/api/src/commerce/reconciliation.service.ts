import {
  Injectable,
  Logger,
  NotFoundException,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import type { CommerceEvent, CommerceOrder } from '@prisma/client';
import { MailService } from '../auth/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import { StripeService } from './stripe.service';
import { snapshot, type Snapshot } from './projection';

export function changes(order: CommerceOrder, next: Snapshot) {
  const kinds: string[] = [];
  if (
    next.state !== order.state &&
    ['paid', 'failed', 'refunded', 'disputed', 'expired'].includes(next.state)
  ) {
    if (next.state === 'paid')
      kinds.push(order.paidUntil || order.state === 'disputed' ? 'recovered' : order.kind);
    else if (next.state !== 'expired' || order.paidUntil) kinds.push(next.state);
  } else if (
    next.state === 'paid' &&
    next.paidUntil &&
    order.paidUntil &&
    next.paidUntil > order.paidUntil
  )
    kinds.push('renewed');
  if (next.cancelling && !order.cancelling) kinds.push('cancel');
  if (!next.cancelling && order.cancelling && next.state === 'paid') kinds.push('resumed');
  return kinds;
}
const retry = (attempts: number) =>
  new Date(Date.now() + Math.min(3600, 2 ** attempts * 15) * 1000);

@Injectable()
export class ReconciliationService implements OnModuleInit, OnModuleDestroy {
  private timer?: NodeJS.Timeout;
  private running = false;
  private logger = new Logger('Commerce');
  constructor(
    private db: PrismaService,
    private provider: StripeService,
    private mail: MailService,
  ) {}
  onModuleInit() {
    if (this.provider.config.enabled && process.env.NODE_ENV !== 'test') {
      this.timer = setInterval(() => {
        void this.tick().catch(() => this.alert('worker'));
      }, 5000);
      this.timer.unref();
    }
  }
  onModuleDestroy() {
    clearInterval(this.timer);
  }
  private alert(stage: string, id?: string) {
    this.logger.error(
      JSON.stringify({ event: 'commerce_error', stage, id, realm: this.provider.config.realm }),
    );
  }

  async sync(id: string) {
    const { realm } = this.provider.config;
    const order = await this.db.commerceOrder.findFirst({
      where: { id, customer: { realm } },
      include: { customer: true, payments: true },
    });
    if (!order?.customer.stripeId) throw new NotFoundException();
    if (order.state === 'expired' && !order.sessionId) return;
    const customer = order.customer.stripeId;
    if (!order.sessionId) {
      const list = this.provider.stripe.checkout.sessions.list({
        customer,
        created: { gte: Math.floor(order.consentAt.getTime() / 1000) - 60 },
      });
      for await (const session of list)
        if (session.client_reference_id === id) {
          order.sessionId = session.id;
          break;
        }
      if (!order.sessionId) {
        if (Date.now() - order.consentAt.getTime() > 86400000) {
          await this.db.commerceOrder.updateMany({
            where: { id, sessionId: null },
            data: { reservation: null, state: 'expired', syncedAt: new Date() },
          });
        }
        await this.db.commerceOrder.updateMany({
          where: { id, sessionId: null },
          data: { nextSync: retry(3) },
        });
        return;
      }
    }
    const next = await snapshot(this.provider, order, customer);
    const notices = changes(order, next);
    const stamp = new Date();
    await this.db.$transaction(async (tx) => {
      const result = await tx.commerceOrder.updateMany({
        where: { id, syncedAt: order.syncedAt },
        data: {
          sessionId: order.sessionId,
          subscriptionId: next.subscriptionId,
          state: next.state,
          paidUntil: next.paidUntil,
          cancelling: next.cancelling ?? false,
          syncedAt: stamp,
          syncFailed: false,
          nextSync: new Date(
            Date.now() + (['pending', 'failed'].includes(next.state) ? 120000 : 86400000),
          ),
          reservation: next.release ? null : order.reservation,
        },
      });
      if (!result.count) throw new Error('Concurrent reconciliation');
      for (const row of next.payments ?? []) {
        const previous = order.payments.find((p) => p.id === row.id);
        if (row.refunded > (previous?.refunded ?? 0) && !notices.includes('refunded'))
          notices.push('refunded');
        await tx.commercePayment.upsert({
          where: { id: row.id, orderId: id },
          create: row,
          update: row,
        });
      }
      for (const kind of notices)
        await tx.commerceNotice.create({
          data: { id: [id, kind, stamp.getTime()].join('-'), orderId: id, kind },
        });
    });
  }

  async process(event: CommerceEvent, refreshed = new Set<string>()) {
    const { realm } = this.provider.config;
    if (event.realm !== realm || event.processedAt) return;
    try {
      let stripeId = event.stripeCustomer;
      const payment = event.resource.startsWith('ch_')
        ? await this.db.commercePayment.findFirst({
            where: { id: event.resource, order: { customer: { realm } } },
            select: {
              orderId: true,
              order: { select: { customer: { select: { stripeId: true } } } },
            },
          })
        : null;
      if (payment) stripeId ??= payment.order.customer.stripeId;
      if (!stripeId && event.resource.startsWith('ch_')) {
        const charge = await this.provider.stripe.charges.retrieve(event.resource);
        stripeId =
          typeof charge.customer === 'string' ? charge.customer : (charge.customer?.id ?? null);
      }
      if (stripeId) {
        const orders = await this.db.commerceOrder.findMany({
          where: {
            customer: { realm, stripeId },
            ...(payment ? { id: payment.orderId } : {}),
            ...(event.resource.startsWith('sub_')
              ? {
                  kind: 'membership',
                  OR: [{ subscriptionId: event.resource }, { subscriptionId: null }],
                }
              : {}),
            ...(event.resource.startsWith('cs_')
              ? { OR: [{ sessionId: event.resource }, { sessionId: null }] }
              : {}),
          },
          select: { id: true },
        });
        for (const order of orders) {
          if (refreshed.has(order.id)) continue;
          await this.sync(order.id);
          refreshed.add(order.id);
        }
      }
      await this.db.commerceEvent.update({
        where: { id: event.id },
        data: { attempts: { increment: 1 }, processedAt: new Date(), error: null },
      });
    } catch {
      this.alert('event', event.id);
      await this.db.commerceEvent.updateMany({
        where: { id: event.id, processedAt: null },
        data: {
          attempts: { increment: 1 },
          error: 'sync_failed',
          nextAttempt: retry(event.attempts),
        },
      });
    }
  }

  async tick() {
    if (this.running) return;
    this.running = true;
    const { realm, origin } = this.provider.config;
    try {
      const events = await this.db.commerceEvent.findMany({
        where: { realm, processedAt: null, nextAttempt: { lte: new Date() } },
        take: 20,
        orderBy: { receivedAt: 'asc' },
      });
      // These events all predate the authoritative read. Never reuse a snapshot across batches.
      const refreshed = new Set<string>();
      for (const event of events) await this.process(event, refreshed);
      const stale = await this.db.commerceOrder.findMany({
        where: { customer: { realm }, state: { not: 'expired' }, nextSync: { lte: new Date() } },
        orderBy: { nextSync: 'asc' },
        take: 4,
        select: { id: true },
      });
      for (const row of stale)
        await this.sync(row.id).catch(async () => {
          this.alert('reconcile', row.id);
          await this.db.commerceOrder.update({
            where: { id: row.id },
            data: { nextSync: retry(4), syncFailed: true },
          });
        });
      const notices = await this.db.commerceNotice.findMany({
        where: {
          order: { customer: { realm } },
          sentAt: null,
          retryAt: { lte: new Date() },
          attempts: { lt: 12 },
        },
        take: 20,
        include: {
          order: {
            include: {
              customer: { include: { user: { select: { email: true } } } },
              version: { select: { title: true } },
            },
          },
        },
      });
      for (const notice of notices) {
        const { id, kind, order, attempts } = notice;
        const claim = await this.db.commerceNotice.updateMany({
          where: { id, attempts, sentAt: null },
          data: { attempts: { increment: 1 }, retryAt: retry(attempts) },
        });
        if (!claim.count) continue;
        try {
          await this.mail.sendCommerce(
            id,
            order.customer.user.email,
            order.locale,
            kind,
            origin,
            order.kind === 'edition' ? order.version?.title : 'JANO Membership',
            order.paidUntil,
          );
          await this.db.commerceNotice.update({ where: { id }, data: { sentAt: new Date() } });
        } catch {
          this.alert('mail', id);
        }
      }
    } finally {
      this.running = false;
    }
  }
}
