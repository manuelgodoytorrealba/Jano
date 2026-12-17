import { applyTestCheckout, monthEnd, testCheckoutEnabled, testAccess } from './test-checkout';

describe('development checkout', () => {
  const id = 'dt26-research-dante-madrid';
  const original = process.env;
  beforeEach(() => {
    process.env = { ...original, NODE_ENV: 'development', JANO_TEST_CHECKOUT: 'true' };
  });
  afterEach(() => {
    process.env = original;
  });
  it('never activates in production, outside the pilot or without the switch', async () => {
    expect(testCheckoutEnabled('other')).toBe(false);
    process.env.NODE_ENV = 'production';
    await expect(applyTestCheckout({} as never, 'me', id, 'purchase', 1)).rejects.toThrow();
    process.env.NODE_ENV = 'development';
    delete process.env.JANO_TEST_CHECKOUT;
    expect(await testAccess({} as never, id)).toBeNull();
  });
  it('handles month ends and leap years', () => {
    expect(monthEnd(new Date('2028-01-31T11:00Z')).toISOString()).toBe('2028-02-29T11:00:00.000Z');
    expect(monthEnd(new Date('2026-12-16T11:00Z')).toISOString()).toBe('2027-01-16T11:00:00.000Z');
  });
  it('rejects a stale purchase before storing it and uses server-side prices', async () => {
    const upsert = jest.fn();
    const db = {
      publicationVersion: { findFirst: jest.fn().mockResolvedValue({ id: 4 }) },
      testPurchase: { upsert },
    } as never;
    await expect(applyTestCheckout(db, 'alice', id, 'purchase', 3)).rejects.toThrow();
    expect(upsert).not.toHaveBeenCalled();
    await applyTestCheckout(db, 'alice', id, 'purchase', 4);
    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({ create: { userId: 'alice', versionId: 4, amountCents: 300 } }),
    );
  });
});
