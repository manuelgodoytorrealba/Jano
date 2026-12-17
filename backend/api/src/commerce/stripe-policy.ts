import type Stripe from 'stripe';

export const prices = { purchaseCents: 300, monthlyCents: 800 } as const;

export function stripeKeyMatches(key: string | undefined, live: boolean) {
  return (
    !!key && (live ? /^(?:rk|sk)_live_[A-Za-z0-9]+$/ : /^(?:rk|sk)_test_[A-Za-z0-9]+$/).test(key)
  );
}

export const stripeEvents = [
  'checkout.session.completed',
  'checkout.session.expired',
  'checkout.session.async_payment_succeeded',
  'checkout.session.async_payment_failed',
  'payment_intent.succeeded',
  'payment_intent.payment_failed',
  'payment_intent.canceled',
  'customer.subscription.created',
  'customer.subscription.updated',
  'customer.subscription.deleted',
  'customer.subscription.paused',
  'customer.subscription.resumed',
  'invoice.paid',
  'invoice.payment_failed',
  'invoice.payment_action_required',
  'invoice.voided',
  'invoice.marked_uncollectible',
  'charge.refunded',
  'refund.created',
  'refund.updated',
  'refund.failed',
  'charge.dispute.created',
  'charge.dispute.updated',
  'charge.dispute.closed',
  'charge.dispute.funds_withdrawn',
  'charge.dispute.funds_reinstated',
] as const satisfies readonly Stripe.WebhookEndpointCreateParams.EnabledEvent[];
type Context = { realm: string; production: boolean; tax: boolean };
export function priceProblems(
  p: Stripe.Price,
  kind: 'edition' | 'membership',
  id: string,
  config: Context,
) {
  const product = p.product;
  const monthly = kind === 'membership';
  const issues: string[] = [];
  if (p.id !== id || !p.active || p.livemode !== config.production)
    issues.push('price.active/livemode/id');
  if (
    p.currency !== 'eur' ||
    p.unit_amount !== (monthly ? prices.monthlyCents : prices.purchaseCents)
  )
    issues.push('currency/unit_amount');
  if (p.transform_quantity || p.billing_scheme !== 'per_unit' || p.custom_unit_amount)
    issues.push('billing_scheme/quantity');
  if (config.tax && p.tax_behavior !== 'inclusive') issues.push('tax_behavior');
  if (
    monthly
      ? p.type !== 'recurring' ||
        p.recurring?.interval !== 'month' ||
        p.recurring.interval_count !== 1 ||
        p.recurring.usage_type !== 'licensed' ||
        !!p.recurring.trial_period_days
      : p.type !== 'one_time' || p.recurring != null
  )
    issues.push('type/recurring');
  if (
    !product ||
    typeof product !== 'object' ||
    product.deleted ||
    !product.active ||
    product.livemode !== config.production
  )
    issues.push('product.active/livemode');
  else {
    if (
      (config.production || product.metadata.jano_realm) &&
      product.metadata.jano_realm !== config.realm
    )
      issues.push('product.metadata.jano_realm');
    if ((config.production || product.metadata.jano_kind) && product.metadata.jano_kind !== kind)
      issues.push('product.metadata.jano_kind');
  }
  return issues;
}

export function portalProblems(
  portal: Stripe.BillingPortal.Configuration,
  id: string,
  live: boolean,
) {
  const f = portal.features;
  const issues: string[] = [];
  if (portal.id !== id || !portal.active || portal.livemode !== live)
    issues.push('portal.active/livemode/id');
  if (!f.subscription_cancel.enabled || f.subscription_cancel.mode !== 'at_period_end')
    issues.push('subscription_cancel');
  if (f.subscription_update.enabled) issues.push('subscription_update');
  if (f.subscription_pause?.enabled) issues.push('subscription_pause');
  if (!f.payment_method_update.enabled) issues.push('payment_method_update');
  if (!f.invoice_history.enabled) issues.push('invoice_history');
  return issues;
}
