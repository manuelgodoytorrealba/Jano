import Stripe from 'stripe';
import { auditStripe, coverage, credentials } from '../../scripts/stripe-audit';
import { StripeService } from './stripe.service';
import { commerceSettings } from './catalog';
import { portalProblems, priceProblems, stripeEvents, stripeKeyMatches } from './stripe-policy';

const live = {
  NODE_ENV: 'production',
  APP_PUBLIC_URL: 'https://janoarchive.com',
  JANO_STRIPE: 'true',
  JANO_CHECKOUT: 'false',
  JANO_LIVE_AUTHORIZED: 'false',
  STRIPE_SECRET_KEY: 'rk_live_fixture',
  STRIPE_EDITION_PRICE: 'price_a',
  STRIPE_MEMBERSHIP_PRICE: 'price_b',
  STRIPE_WEBHOOK_SECRET: 'whsec_fixture',
  STRIPE_PORTAL_CONFIG: 'bpc_fixture',
};
const price = {
  id: 'price_b',
  active: true,
  livemode: true,
  currency: 'eur',
  unit_amount: 800,
  billing_scheme: 'per_unit',
  type: 'recurring',
  recurring: { interval: 'month', interval_count: 1, usage_type: 'licensed' },
  tax_behavior: 'inclusive',
  product: {
    active: true,
    livemode: true,
    metadata: { jano_realm: 'production', jano_kind: 'membership' },
  },
};
const asSource = (env: Record<string, string | undefined>) =>
  Object.entries(env)
    .map((pair) => pair.join('='))
    .join('\n');

describe('Stripe environments and operator checks', () => {
  it.each(['sk', 'rk'])('supports %s while enforcing release gates', (prefix) => {
    const production = { ...live, STRIPE_SECRET_KEY: prefix + '_live_fixture' };
    const sandbox = { ...production, STRIPE_SECRET_KEY: prefix + '_test_fixture' };
    expect(commerceSettings(production)).toMatchObject({ sales: false, enabled: true, tax: true });
    expect(() => commerceSettings({ ...production, JANO_CHECKOUT: 'true' })).toThrow();
    expect(() =>
      commerceSettings({ ...production, JANO_CHECKOUT: 'true', JANO_LIVE_AUTHORIZED: 'true' }),
    ).toThrow();
    const ready = {
      ...production,
      JANO_CHECKOUT: 'true',
      JANO_TERMS_VERSION: 'v1',
      JANO_LEGAL_URL: 'https://example.test/terms',
      JANO_CONTACT_URL: 'https://example.test/contact',
    };
    expect(() => commerceSettings(ready)).toThrow();
    expect(commerceSettings({ ...ready, JANO_LIVE_AUTHORIZED: 'true' }).sales).toBe(true);
    expect(() => commerceSettings(sandbox)).toThrow();
    expect(() => commerceSettings({ ...production, JANO_REALM: 'staging' })).toThrow();
    expect(commerceSettings({ ...sandbox, JANO_REALM: 'staging' }).production).toBe(false);
    expect(() => commerceSettings({ ...production, NODE_ENV: 'development' })).toThrow();
    expect(commerceSettings({ ...sandbox, NODE_ENV: 'test' }).sales).toBe(false);
    expect(() =>
      commerceSettings({ ...sandbox, NODE_ENV: 'test', JANO_TEST_CHECKOUT: 'true' }),
    ).toThrow();
  });
  it('accepts signed Live snapshots while Checkout stays closed and rejects cross-environment replay', async () => {
    const original = process.env;
    try {
      process.env = { ...live };
      const createMany = jest.fn();
      const provider = new StripeService({ commerceEvent: { createMany } } as never);
      await expect(
        provider.checkout('customer', { kind: 'membership', locale: 'es', terms: 'v1' }),
      ).rejects.toThrow();
      const submit = (type: string, livemode: boolean, secret = live.STRIPE_WEBHOOK_SECRET) => {
        const payload = JSON.stringify({
          id: 'evt_fixture',
          type,
          livemode,
          data: { object: { id: 'obj_fixture', customer: 'cus_fixture' } },
        });
        const header = provider.stripe.webhooks.generateTestHeaderString({ payload, secret });
        return provider.webhook(Buffer.from(payload), header);
      };
      for (const type of stripeEvents) await submit(type, true);
      await expect(submit('invoice.paid', false)).rejects.toThrow();
      await expect(submit('invoice.paid', true, 'whsec_different')).rejects.toThrow();
      expect(createMany).toHaveBeenCalledTimes(26);
      expect(createMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: [expect.objectContaining({ realm: 'production' })],
          skipDuplicates: true,
        }),
      );
    } finally {
      process.env = original;
    }
  });
  it('rejects malformed or browser keys and ambiguous operator settings', () => {
    for (const key of [
      'pk_live_example',
      'rk_live_',
      'rk_live_x x',
      'rk_test_a',
      'sk_live_a\nextra',
    ]) {
      expect(stripeKeyMatches(key, true)).toBe(false);
    }
    const source = asSource(live);
    expect(credentials(source, 'production').STRIPE_SECRET_KEY).toBe(live.STRIPE_SECRET_KEY);
    expect(() => credentials(source, 'sandbox')).toThrow();
    expect(() => credentials(source + '\nSTRIPE_SECRET_KEY=rk_live_other', 'production')).toThrow();
    for (const value of [
      { JANO_CHECKOUT: 'true' },
      { JANO_LIVE_AUTHORIZED: 'true' },
      { STRIPE_SECRET_KEY: 'sk_live_fixture' },
      { JANO_REALM: 'development' },
    ]) {
      expect(() => credentials(asSource({ ...live, ...value }), 'production')).toThrow();
    }
  });
  it('enforces the expanded product, metadata, currency, billing interval and tax behavior', () => {
    const check = (v: object) =>
      priceProblems(
        { ...price, ...v } as unknown as Stripe.Price,
        'membership',
        'price_b',
        commerceSettings(live),
      );
    expect(check({})).toEqual([]);
    for (const change of [
      { unit_amount: 300 },
      { currency: 'usd' },
      { active: false },
      { livemode: false },
      { product: 'prod' },
      { product: { ...price.product, metadata: {} } },
      { product: { ...price.product, livemode: false } },
      { product: { ...price.product, metadata: { jano_realm: 'staging', jano_kind: 'edition' } } },
      { recurring: { ...price.recurring, interval_count: 2 } },
      { recurring: { ...price.recurring, trial_period_days: 10 } },
      { tax_behavior: 'exclusive' },
      { tax_behavior: 'unspecified' },
      { type: 'one_time' },
      { transform_quantity: {} },
    ]) {
      expect(check(change).length).toBeGreaterThan(0);
    }
  });
  it('requires portal end-of-term cancellation, invoices and payment methods without plan changes or pauses', () => {
    const features = {
      subscription_cancel: { enabled: true, mode: 'at_period_end' },
      subscription_update: { enabled: false },
      payment_method_update: { enabled: true },
      invoice_history: { enabled: true },
    };
    const check = (fields: object) =>
      portalProblems(
        {
          active: true,
          livemode: true,
          id: 'bpc_fixture',
          features: { ...features, ...fields },
        } as Stripe.BillingPortal.Configuration,
        'bpc_fixture',
        true,
      );
    expect(check({})).toEqual([]);
    for (const change of [
      { subscription_update: { enabled: true } },
      { subscription_pause: { enabled: true } },
      { payment_method_update: { enabled: false } },
      { invoice_history: { enabled: false } },
      { subscription_cancel: { enabled: true, mode: 'immediately' } },
    ]) {
      expect(check(change)).toHaveLength(1);
    }
  });
  it('compares exact event names rather than trusting a count or aliases', () => {
    expect(coverage([...stripeEvents])).toEqual({ count: 26, extra: 0, missing: [] });
    const configured = stripeEvents.filter((t) => t !== 'refund.created' && t !== 'refund.updated');
    expect(coverage([...configured, 'charge.refund.updated'])).toEqual({
      count: 25,
      extra: 1,
      missing: ['refund.created', 'refund.updated'],
    });
    const subset = stripeEvents.filter((t) => t !== 'invoice.paid');
    expect(coverage(subset)).toEqual({ count: 25, extra: 0, missing: ['invoice.paid'] });
    expect(coverage([...subset, 'invoice.payment_succeeded', ...subset])).toEqual({
      count: 26,
      extra: 1,
      missing: ['invoice.paid'],
    });
  });
  it('uses only Stripe GET requests, even on failure, and suppresses provider error bodies', async () => {
    const httpClient = Stripe.createNodeHttpClient();
    const mock = jest
      .spyOn(httpClient, 'makeRequest')
      .mockRejectedValue(new Error('private response'));
    const output = jest.fn();
    const client = new Stripe(live.STRIPE_SECRET_KEY, { httpClient, maxNetworkRetries: 0 });
    await expect(auditStripe(client, live, true, output)).resolves.toBe(false);
    expect(mock.mock.calls.length).toBeGreaterThanOrEqual(15);
    for (const call of mock.mock.calls) {
      expect(call[0]).toBe('api.stripe.com');
      expect(call[3]).toBe('GET');
    }
    expect(JSON.stringify(output.mock.calls)).not.toMatch(/private response|rk_live_|whsec_/);
  });
});
