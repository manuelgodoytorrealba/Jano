import {
  BadRequestException,
  ForbiddenException,
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { CommerceOrder } from '@prisma/client';
import Stripe from 'stripe';
import { PrismaService } from '../prisma/prisma.service';
import { commerceSettings, priceFor } from './catalog';

export type Selection = {
  kind: 'membership' | 'edition';
  versionId?: number;
  locale: 'es' | 'en';
  terms: string;
};
export function assertStripe(condition: unknown): asserts condition {
  if (!condition) throw new ServiceUnavailableException('Invalid Stripe projection');
}

@Injectable()
export class StripeService {
  readonly config = commerceSettings();
  private client = this.config.enabled
    ? new Stripe(process.env.STRIPE_SECRET_KEY!, { timeout: 8000, maxNetworkRetries: 1 })
    : null;
  constructor(private db: PrismaService) {}
  get stripe(): Stripe {
    if (!this.client) throw new ServiceUnavailableException();
    return this.client;
  }

  async checkout(userId: string, input: Selection) {
    const { realm, terms, production, sales } = this.config;
    if (!sales) throw new ServiceUnavailableException();
    if (input.terms !== terms) throw new ConflictException('Terms changed');
    const user = await this.db.user.findUniqueOrThrow({
      where: { id: userId },
      select: { email: true, emailVerifiedAt: true },
    });
    if (!user.emailVerifiedAt) throw new ForbiddenException('Email verification required');
    if (input.kind === 'edition' && !input.versionId) throw new BadRequestException();
    if (input.versionId !== undefined) {
      const version = await this.db.publicationVersion.findFirst({
        where: { id: input.versionId, project: { status: 'PUBLISHED' } },
        select: { projectId: true },
      });
      if (!version) throw new NotFoundException();
      const latest = await this.db.publicationVersion.findFirst({
        where: { projectId: version.projectId },
        orderBy: { id: 'desc' },
        select: { id: true },
      });
      if (input.versionId !== latest?.id) throw new ConflictException('Edition changed');
    }
    const { id, amount } = priceFor(input.kind);
    const price = await this.stripe.prices.retrieve(id, { expand: ['product'] });
    const monthly = input.kind === 'membership';
    const product = price.product;
    assertStripe(
      price.id === id &&
        price.active &&
        price.livemode === production &&
        price.unit_amount === amount &&
        typeof product === 'object' &&
        !product.deleted &&
        product.active &&
        ((!production && !product.metadata.jano_realm) || product.metadata.jano_realm === realm) &&
        ((!production && !product.metadata.jano_kind) ||
          product.metadata.jano_kind === input.kind) &&
        price.currency === 'eur' &&
        (!this.config.tax || price.tax_behavior === 'inclusive') &&
        !price.transform_quantity &&
        price.billing_scheme === 'per_unit' &&
        (monthly
          ? price.recurring?.interval === 'month' &&
            price.recurring.interval_count === 1 &&
            price.recurring.usage_type === 'licensed' &&
            !price.recurring.trial_period_days
          : price.type === 'one_time'),
    );
    const customer = await this.db.commerceCustomer.upsert({
      where: { realm_userId: { realm, userId } },
      create: { realm, userId },
      update: {},
    });
    if (!customer.stripeId) {
      const remote = await this.stripe.customers.create(
        { email: user.email, metadata: { jano_customer: customer.id, realm } },
        { idempotencyKey: 'customer-' + customer.id },
      );
      assertStripe(remote.livemode === production);
      await this.db.commerceCustomer.updateMany({
        where: { id: customer.id, stripeId: null },
        data: { stripeId: remote.id },
      });
      customer.stripeId = (
        await this.db.commerceCustomer.findUniqueOrThrow({ where: { id: customer.id } })
      ).stripeId;
    }
    const reservation = customer.id + ':' + (monthly ? 'membership' : input.versionId);
    const order = await this.db.commerceOrder.upsert({
      where: { reservation },
      create: {
        customerId: customer.id,
        nextSync: new Date(Date.now() + 30000),
        versionId: input.versionId,
        kind: input.kind,
        locale: input.locale,
        terms,
        priceId: id,
        amount,
        reservation,
      },
      update: {},
    });
    if (order.state !== 'pending' && order.state !== 'failed')
      throw new ConflictException('Already purchased');
    if (
      order.terms !== terms ||
      order.priceId !== id ||
      (!monthly && order.versionId !== input.versionId)
    )
      throw new ConflictException('Checkout in progress');
    const session = order.sessionId
      ? await this.stripe.checkout.sessions.retrieve(order.sessionId)
      : await this.open(order, customer.stripeId!);
    if (session.status !== 'open' || !session.url)
      throw new ConflictException('Checkout processing');
    return { url: session.url };
  }

  private async open(order: CommerceOrder, customer: string) {
    // After Stripe's idempotency window only reconciliation may attach a missing session.
    if (Date.now() - order.consentAt.getTime() > 23 * 3600000)
      throw new ConflictException('Reconciliation required');
    const { origin, realm } = this.config;
    const metadata = { realm, order: order.id };
    const url = origin + '/membership?order=' + order.id;
    const session = await this.stripe.checkout.sessions.create(
      {
        mode: order.kind === 'edition' ? 'payment' : 'subscription',
        customer,
        locale: order.locale === 'en' ? 'en' : 'es',
        client_reference_id: order.id,
        metadata,
        success_url: url,
        cancel_url: url + '&back=1',
        line_items: [{ price: order.priceId, quantity: 1 }],
        automatic_tax: { enabled: this.config.tax },
        billing_address_collection: 'required',
        customer_update: { address: 'auto', name: 'auto' },
        allowed_payment_method_types: ['card'],
        adaptive_pricing: { enabled: false },
        ...(order.kind === 'edition'
          ? {
              payment_intent_data: { metadata },
              invoice_creation: { enabled: true, invoice_data: { metadata } },
            }
          : { subscription_data: { metadata } }),
      },
      { idempotencyKey: 'checkout-' + order.id },
    );
    assertStripe(session.livemode === this.config.production && session.customer === customer);
    await this.db.commerceOrder.update({
      where: { id: order.id },
      data: { sessionId: session.id },
    });
    return session;
  }

  async portal(userId: string) {
    const { origin, realm } = this.config;
    const customer = await this.db.commerceCustomer.findUnique({
      where: { realm_userId: { realm, userId } },
    });
    if (!customer?.stripeId) throw new NotFoundException();
    const configuration = await this.stripe.billingPortal.configurations.retrieve(
      process.env.STRIPE_PORTAL_CONFIG!,
    );
    const features = configuration.features;
    assertStripe(
      configuration.active &&
        configuration.livemode === this.config.production &&
        features.subscription_cancel.enabled &&
        features.subscription_cancel.mode === 'at_period_end' &&
        !features.subscription_update.enabled &&
        features.payment_method_update.enabled &&
        features.invoice_history.enabled,
    );
    const { url } = await this.stripe.billingPortal.sessions.create({
      configuration: configuration.id,
      customer: customer.stripeId,
      return_url: origin + '/membership?portal=return',
    });
    return { url };
  }

  async webhook(body: Buffer | undefined, signature?: string) {
    const { realm, production } = this.config;
    const client = this.stripe;
    if (!body || !signature) throw new BadRequestException();
    let event: Stripe.Event;
    try {
      event = client.webhooks.constructEvent(body, signature, process.env.STRIPE_WEBHOOK_SECRET!);
    } catch {
      throw new BadRequestException('Invalid signature');
    }
    if (event.livemode !== production || event.account || !event.id || !event.data?.object)
      throw new BadRequestException();
    if (
      !/^(checkout\.session|customer\.subscription|invoice|payment_intent|charge|refund)\./.test(
        event.type,
      )
    )
      return;
    const obj = event.data.object as { id?: string; customer?: string; charge?: string };
    const resource = obj.charge || obj.id;
    if (!resource) return;
    await this.db.commerceEvent.createMany({
      data: [
        {
          id: event.id,
          type: event.type,
          resource,
          realm,
          stripeCustomer: typeof obj.customer === 'string' ? obj.customer : null,
        },
      ],
      skipDuplicates: true,
    });
  }
}
