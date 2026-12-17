import type { CommerceOrder, Prisma } from '@prisma/client';
import type Stripe from 'stripe';
import { assertStripe, type StripeService } from './stripe.service';

type Payment = Prisma.CommercePaymentUncheckedCreateInput;
export type Snapshot = {
  state: string;
  release?: boolean;
  subscriptionId?: string;
  paidUntil?: Date;
  cancelling?: boolean;
  payments?: Payment[];
};
const ref = (v: string | { id: string } | null | undefined) => (typeof v === 'string' ? v : v?.id);
const date = (s: number) => new Date(s * 1000);

async function paidCharge(
  stripe: Stripe,
  order: CommerceOrder,
  customer: string,
  intentId: string,
  invoice?: Stripe.Invoice | null,
  periodEnd?: Date,
): Promise<Payment> {
  const intent = await stripe.paymentIntents.retrieve(intentId, {
    expand: ['latest_charge.balance_transaction'],
  });
  const charge = intent.latest_charge;
  assertStripe(
    intent.status === 'succeeded' &&
      charge &&
      typeof charge === 'object' &&
      charge.paid &&
      charge.captured &&
      charge.currency === 'eur' &&
      charge.amount_captured === order.amount &&
      ref(charge.customer) === customer,
  );
  const balance = charge.balance_transaction;
  const disputes = charge.disputed ? await stripe.disputes.list({ charge: charge.id }) : null;
  return {
    id: charge.id,
    orderId: order.id,
    invoiceId: invoice?.id,
    invoice: invoice?.hosted_invoice_url,
    receipt: charge.receipt_url,
    gross: charge.amount_captured,
    tax: invoice?.total_taxes?.reduce((sum, t) => sum + t.amount, 0) ?? null,
    fees: balance && typeof balance === 'object' && balance.currency === 'eur' ? balance.fee : null,
    refunded: charge.amount_refunded,
    disputed:
      !!disputes &&
      (!disputes.data.length ||
        disputes.data.some((d) => !['won', 'warning_closed'].includes(d.status))),
    paidAt: date(charge.created),
    periodEnd,
  };
}

function financialState(payment: Payment) {
  return payment.disputed ? 'disputed' : payment.refunded >= payment.gross ? 'refunded' : 'paid';
}

export async function snapshot(
  provider: StripeService,
  order: CommerceOrder,
  customer: string,
): Promise<Snapshot> {
  const { stripe, config } = provider;
  const session = await stripe.checkout.sessions.retrieve(order.sessionId!, {
    expand: ['line_items', 'invoice', 'payment_intent'],
  });
  assertStripe(
    session.client_reference_id === order.id &&
      session.metadata?.realm === config.realm &&
      session.livemode === config.production &&
      ref(session.customer) === customer &&
      session.mode === (order.kind === 'edition' ? 'payment' : 'subscription'),
  );
  if (session.status === 'expired') return { state: 'expired', release: true };
  if (session.status !== 'complete') {
    const pi = session.payment_intent;
    return { state: pi && typeof pi === 'object' && pi.last_payment_error ? 'failed' : 'pending' };
  }
  const lines = session.line_items;
  assertStripe(
    lines &&
      !lines.has_more &&
      lines.data.length === 1 &&
      lines.data[0].price?.id === order.priceId &&
      lines.data[0].quantity === 1 &&
      session.amount_total === order.amount &&
      session.currency === 'eur',
  );
  if (order.kind === 'edition') {
    if (session.payment_status !== 'paid')
      return {
        state:
          typeof session.payment_intent === 'object' && session.payment_intent?.last_payment_error
            ? 'failed'
            : 'pending',
      };
    const id = ref(session.payment_intent);
    assertStripe(id);
    const payment = await paidCharge(
      stripe,
      order,
      customer,
      id,
      typeof session.invoice === 'object' ? session.invoice : null,
    );
    payment.tax = session.total_details?.amount_tax ?? payment.tax;
    const state = financialState(payment);
    return { state, payments: [payment], release: state === 'refunded' };
  }
  const subscriptionId = ref(session.subscription);
  assertStripe(subscriptionId);
  const sub = await stripe.subscriptions.retrieve(subscriptionId);
  assertStripe(
    ref(sub.customer) === customer &&
      sub.metadata.order === order.id &&
      sub.items.data.length === 1 &&
      sub.items.data[0].price.id === order.priceId &&
      sub.items.data[0].quantity === 1,
  );
  const payments: Payment[] = [];
  for await (const invoice of stripe.invoices.list({
    subscription: sub.id,
    status: 'paid',
    limit: 50,
    expand: ['data.payments'],
  })) {
    const line = invoice.lines.data[0];
    const records = invoice.payments?.data.filter((p) => p.status === 'paid');
    assertStripe(
      invoice.amount_paid === order.amount &&
        invoice.currency === 'eur' &&
        ref(invoice.customer) === customer &&
        invoice.lines.data.length === 1 &&
        line?.pricing?.price_details?.price === order.priceId &&
        records?.length === 1 &&
        !invoice.payments?.has_more,
    );
    const id = ref(records[0].payment.payment_intent);
    assertStripe(id);
    payments.push(await paidCharge(stripe, order, customer, id, invoice, date(line.period.end)));
  }
  payments.sort((a, b) => Number(b.periodEnd) - Number(a.periodEnd));
  const latest = payments[0];
  const paidUntil = latest?.periodEnd as Date | undefined;
  const release = ['canceled', 'incomplete_expired'].includes(sub.status);
  const state = release
    ? 'expired'
    : sub.status !== 'active'
      ? sub.status === 'incomplete'
        ? 'pending'
        : 'failed'
      : !latest
        ? 'pending'
        : financialState(latest) !== 'paid'
          ? financialState(latest)
          : paidUntil && paidUntil > new Date()
            ? 'paid'
            : 'expired';
  return {
    subscriptionId,
    paidUntil,
    cancelling: !release && (sub.cancel_at_period_end || !!sub.cancel_at),
    payments,
    state,
    release,
  };
}
