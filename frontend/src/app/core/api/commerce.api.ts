import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { apiUrl } from './api-base';

export type Prices = { purchaseCents: number; monthlyCents: number };
export type Catalog = Prices & {
  sales: boolean;
  sandbox: boolean;
  collections: number | null;
  saves: number | null;
  legal: string | null;
  contact: string | null;
  analytics: boolean;
};
export type Offer = Prices & {
  terms: string;
  legal: string | null;
  versionId: number | null;
  owned: boolean;
  locked: boolean;
  activeUntil: string | null;
  authenticated: boolean;
  enabled: boolean;
  sandbox: boolean;
};
export type Kind = 'edition' | 'membership';
export type Order = {
  id: string;
  kind: Kind;
  amount: number;
  state: string;
  cancelling: boolean;
  consentAt: string;
  paidUntil: string | null;
  version: { projectId: string; id: number; title: string } | null;
  payments: {
    invoice: string | null;
    receipt: string | null;
    paidAt: string;
    gross: number;
    refunded: number;
    disputed: boolean;
  }[];
};
export type Library = {
  sandbox: boolean;
  membershipOffer: Offer;
  membershipProcessing: boolean;
  renewalFailed: boolean;
  alerts: boolean;
  alertsAvailable: boolean;
  activeUntil: string | null;
  portal: boolean;
  orders: Order[];
};
export type Affiliate = {
  slug: string;
  es: string;
  en: string;
  url: string;
  expiresAt: string;
  enabled: boolean;
};
export type Report = {
  enabled: boolean;
  realm: string;
  sales: boolean;
  failedMail: number;
  prices: Prices;
  products: (string | null)[];
  included: string[];
  customers: { id: string; stripeId: string | null; createdAt: string }[];
  orders: (Omit<Order, 'version' | 'payments'> & {
    customerId: string;
    version: { title: string } | null;
    syncedAt: string | null;
    syncFailed: boolean;
    payments: { gross: number; refunded: number; disputed: boolean }[];
  })[];
  events: {
    type: string;
    id: string;
    receivedAt: string;
    processedAt: string | null;
    error: string | null;
    attempts: number;
  }[];
  totals: Record<string, number | null>;
  links: Affiliate[];
  metrics: { name: string; _count: number }[];
};
const headers = { 'X-Jano-Request': '1' };
@Injectable({ providedIn: 'root' })
export class CommerceApi {
  private http = inject(HttpClient);
  catalog() {
    return this.http.get<Catalog>(apiUrl('/commerce/catalog'));
  }
  library() {
    return this.http.get<Library>(apiUrl('/commerce/library'), { transferCache: false });
  }
  checkout(
    kind: Kind,
    versionId: number | null,
    locale: string,
    terms: string,
    consent: boolean,
    immediateAccess: boolean,
  ) {
    return this.http.post<{ url: string }>(
      apiUrl('/commerce/checkout'),
      { kind, versionId: versionId ?? undefined, locale, terms, consent, immediateAccess },
      { headers },
    );
  }
  alerts(enabled: boolean, locale: string) {
    return this.http.post<{ enabled: boolean }>(
      apiUrl('/commerce/alerts'),
      { enabled, locale },
      { headers },
    );
  }
  portal() {
    return this.http.post<{ url: string }>(apiUrl('/commerce/portal'), {}, { headers });
  }
  report() {
    return this.http.get<Report>(apiUrl('/admin/commerce'), { transferCache: false });
  }
  sync(id: string) {
    return this.http.post(apiUrl('/admin/commerce/sync/' + id), {}, { headers });
  }
  affiliate(link: Affiliate) {
    return this.http.post(apiUrl('/admin/commerce/affiliate'), link, { headers });
  }
}
export function hosted(url: string) {
  const target = new URL(url);
  if (!['https://checkout.stripe.com', 'https://billing.stripe.com'].includes(target.origin))
    throw new Error('Invalid payment host');
  window.location.assign(target.href);
}

export function record(name: string) {
  if (typeof window === 'undefined') return;
  try {
    if (window.localStorage.getItem('jano.analytics') !== 'yes' || navigator.doNotTrack === '1')
      return;
    void fetch(apiUrl('/commerce/metric'), {
      method: 'POST',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      keepalive: true,
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, id: crypto.randomUUID() }),
    }).catch(() => undefined);
  } catch {
    /* Storage disabled. */
  }
}
