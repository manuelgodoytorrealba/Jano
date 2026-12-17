import { commerceSettings, priceFor } from './catalog';
import { snapshot } from './projection';
import { changes } from './reconciliation.service';
import { rights } from './entitlements';
import { testCheckoutEnabled } from '../research/test-checkout';
import type { CommerceOrder } from '@prisma/client';
import type { StripeService } from './stripe.service';

describe('Commerce safety invariants', () => {
  const original = process.env;
  beforeEach(() => {
    process.env = { NODE_ENV: 'test' };
  });
  afterEach(() => {
    process.env = original;
  });
  it('requires explicit switches and consistent test vs production configuration', () => {
    expect(commerceSettings().sales).toBe(false);
    Object.assign(process.env, {
      JANO_STRIPE: 'true',
      JANO_CHECKOUT: 'true',
      STRIPE_SECRET_KEY: 'sk_test_fixture',
      STRIPE_WEBHOOK_SECRET: 'whsec_fixture',
      STRIPE_PORTAL_CONFIG: 'bpc_fixture',
      STRIPE_EDITION_PRICE: 'price_a',
      STRIPE_MEMBERSHIP_PRICE: 'price_b',
    });
    expect(commerceSettings().sales).toBe(true);
    expect(priceFor('edition')).toEqual({ id: 'price_a', amount: 300 });
    expect(priceFor('membership')).toEqual({ id: 'price_b', amount: 800 });
    process.env.NODE_ENV = 'production';
    expect(() => commerceSettings()).toThrow();
    process.env.JANO_REALM = 'development';
    expect(() => commerceSettings()).toThrow();
    process.env.NODE_ENV = 'development';
    process.env.JANO_TEST_CHECKOUT = 'true';
    expect(() => commerceSettings()).toThrow();
    expect(testCheckoutEnabled('dt26-research-dante-madrid')).toBe(false);
  });
  it('does not trust an expired projection or a subscription origin as a permanent right', async () => {
    const db = {
      commerceOrder: {
        findMany: jest.fn().mockResolvedValue([
          { kind: 'membership', paidUntil: new Date(1), versionId: 9 },
          { kind: 'edition', versionId: 4 },
        ]),
      },
    };
    const reader = await rights(db as never, 'me');
    expect(reader.activeUntil).toBeNull();
    expect(reader.owns(9)).toBe(false);
    expect(reader.owns(4)).toBe(true);
    expect(db.commerceOrder.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { customer: { userId: 'me', realm: 'test' }, state: 'paid' },
      }),
    );
  });
  it('releases expired sessions and rejects foreign customers and changed totals', async () => {
    const order = {
      id: 'a',
      kind: 'edition',
      sessionId: 'cs',
      amount: 300,
      priceId: 'edition',
    } as CommerceOrder;
    const data = {
      client_reference_id: 'a',
      customer: 'other',
      livemode: false,
      mode: 'payment',
      metadata: { realm: 'test' },
      status: 'expired',
      line_items: { data: [{ price: { id: 'edition' }, quantity: 1 }] },
      amount_total: 1,
      currency: 'eur',
    };
    const provider = {
      stripe: { checkout: { sessions: { retrieve: () => data } } },
      config: commerceSettings(),
    } as unknown as StripeService;
    await expect(snapshot(provider, order, 'mine')).rejects.toThrow();
    data.customer = 'mine';
    await expect(snapshot(provider, order, 'mine')).resolves.toEqual({
      state: 'expired',
      release: true,
    });
    data.status = 'complete';
    await expect(snapshot(provider, order, 'mine')).rejects.toThrow();
  });
  it('sends notices only on transitions and recognises a recovered payment', () => {
    const order = { state: 'paid', paidUntil: new Date(300) } as CommerceOrder;
    expect(changes(order, { state: 'paid', paidUntil: new Date(300) })).toEqual([]);
    expect(changes(order, { state: 'paid', paidUntil: new Date(500) })).toEqual(['renewed']);
    expect(changes({ ...order, state: 'failed' }, { state: 'paid' })).toEqual(['recovered']);
    expect(
      changes({ ...order, state: 'disputed', paidUntil: null, kind: 'edition' }, { state: 'paid' }),
    ).toEqual(['recovered']);
    expect(changes({ ...order, cancelling: true }, { state: 'paid', cancelling: false })).toEqual([
      'resumed',
    ]);
  });
  it('rejects invalid limits and leaves Free uncapped until configured', () => {
    expect(commerceSettings().saves).toBeNull();
    process.env.JANO_FREE_SAVES = '-1';
    expect(() => commerceSettings()).toThrow();
  });
});
