import { ServiceUnavailableException } from '@nestjs/common';

export const prices = { purchaseCents: 300, monthlyCents: 800 } as const;

function publicLink(value?: string) {
  if (!value) return null;
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password)
    throw new Error('Invalid public commerce URL');
  return url.href;
}

export function commerceSettings(env = process.env) {
  const realm = env.JANO_REALM || env.NODE_ENV || 'development';
  const production = realm === 'production';
  if (!env.NODE_ENV && realm !== 'development') throw new Error('Missing NODE_ENV');
  const enabled = env.JANO_STRIPE === 'true';
  const sales = enabled && env.JANO_CHECKOUT === 'true';
  const limit = (key: string) => {
    if (!env[key]) return null;
    const value = Number(env[key]);
    if (!Number.isSafeInteger(value) || value < 0) throw new Error('Invalid ' + key);
    return value;
  };
  if (
    !['development', 'test', 'staging', 'production'].includes(realm) ||
    (realm !== env.NODE_ENV &&
      !(realm === 'staging' && env.NODE_ENV === 'production') &&
      env.NODE_ENV) ||
    (enabled && env.JANO_TEST_CHECKOUT === 'true')
  )
    throw new Error('Incompatible commerce environment');
  const origin = env.APP_PUBLIC_URL || 'http://localhost:4200';
  const legal = publicLink(env.JANO_LEGAL_URL);
  const contact = publicLink(env.JANO_CONTACT_URL);
  const terms = env.JANO_TERMS_VERSION?.trim();
  if (
    enabled &&
    (!env.STRIPE_SECRET_KEY?.startsWith(production ? 'sk_live_' : 'sk_test_') ||
      !env.STRIPE_WEBHOOK_SECRET?.startsWith('whsec_') ||
      !env.STRIPE_PORTAL_CONFIG?.startsWith('bpc_') ||
      !env.STRIPE_EDITION_PRICE?.startsWith('price_') ||
      !env.STRIPE_MEMBERSHIP_PRICE?.startsWith('price_') ||
      env.STRIPE_EDITION_PRICE === env.STRIPE_MEMBERSHIP_PRICE ||
      new URL(origin).origin !== origin ||
      (!origin.startsWith('https://') && !/^http:\/\/localhost(:\d+)?$/.test(origin)) ||
      (env.NODE_ENV === 'production' && !origin.startsWith('https://')) ||
      (production &&
        sales &&
        (env.JANO_LIVE_AUTHORIZED !== 'true' || !terms || !legal || !contact)))
  )
    throw new Error('Invalid Stripe configuration');
  return {
    realm,
    production,
    enabled,
    sales,
    origin,
    tax: production || env.JANO_STRIPE_TAX === 'true',
    terms: terms || 'sandbox-v2',
    legal,
    contact,
    collections: limit('JANO_FREE_COLLECTIONS'),
    saves: limit('JANO_FREE_SAVES'),
  };
}

export function priceFor(kind: string) {
  const membership = kind === 'membership';
  const id = membership ? process.env.STRIPE_MEMBERSHIP_PRICE : process.env.STRIPE_EDITION_PRICE;
  if (!id) throw new ServiceUnavailableException();
  return { id, amount: membership ? prices.monthlyCents : prices.purchaseCents };
}

export function publicByline(versionId: number) {
  try {
    const credits: unknown = JSON.parse(process.env.JANO_BYLINES || '{}');
    if (!credits || typeof credits !== 'object' || Array.isArray(credits)) return null;
    const label = (credits as Record<string, unknown>)[versionId];
    return typeof label === 'string' ? label.trim() || null : null;
  } catch {
    return null;
  }
}
