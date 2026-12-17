// Read-only operator command. Only fixed labels, Stripe enum values and HTTP statuses leave this process.
import Stripe from 'stripe';
import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import {
  portalProblems,
  priceProblems,
  stripeEvents,
  stripeKeyMatches,
} from '../src/commerce/stripe-policy';

type Env = Record<string, string | undefined>;
const target = 'https://janoarchive.com/api/commerce/stripe';

export function coverage(events: string[]) {
  const selected = new Set(events);
  const missing = stripeEvents.filter((event) => !selected.has(event));
  return {
    missing,
    count: selected.size,
    extra: selected.size - (stripeEvents.length - missing.length),
  };
}

export function credentials(source: string, mode: string) {
  const env = parseEnv(source);
  const names = source
    .trim()
    .split('\n')
    .map((line) => line.split('=')[0].trim());
  const live = mode === 'production';
  if (
    !['production', 'sandbox'].includes(mode) ||
    new Set(names).size !== names.length ||
    !env.STRIPE_SECRET_KEY ||
    !stripeKeyMatches(env.STRIPE_SECRET_KEY, live) ||
    (live &&
      (!env.STRIPE_SECRET_KEY.startsWith('rk_live_') ||
        env.JANO_CHECKOUT !== 'false' ||
        env.JANO_LIVE_AUTHORIZED !== 'false' ||
        (env.JANO_REALM && env.JANO_REALM !== 'production') ||
        env.APP_PUBLIC_URL !== 'https://janoarchive.com')) ||
    (!live && env.JANO_REALM !== 'development') ||
    env.JANO_TEST_CHECKOUT === 'true'
  )
    throw Error('Configuration');
  return { ...env, STRIPE_SECRET_KEY: env.STRIPE_SECRET_KEY };
}

export async function auditStripe(client: Stripe, env: Env, live: boolean, output = console.log) {
  let ok = true;
  function report(label: string, issues: string[] = []) {
    if (issues.length) ok = false;
    output(label + (issues.length ? ' — REVISAR ' + issues.join(', ') : ' — OK'));
  }
  async function get<T>(name: string, read: () => Promise<T>) {
    try {
      const result = await read();
      output('GET ' + name + ' — OK');
      return result;
    } catch (error) {
      const status = error instanceof Stripe.errors.StripeError ? error.statusCode : undefined;
      report(name, [status ? 'HTTP ' + status : 'sin respuesta válida']);
      return null;
    }
  }

  const context = {
    production: live,
    realm: live ? 'production' : 'development',
    tax: live || env.JANO_STRIPE_TAX === 'true',
  };
  output('Stripe ' + Stripe.API_VERSION + (live ? ' · Live' : ' · Sandbox') + ' · GET');
  report(
    'Formato del secreto (firma pendiente)',
    /^whsec_[A-Za-z0-9]+$/.test(env.STRIPE_WEBHOOK_SECRET || '') ? [] : ['whsec'],
  );
  const products = new Set<string>();
  for (const kind of ['edition', 'membership'] as const) {
    const id = kind === 'edition' ? env.STRIPE_EDITION_PRICE : env.STRIPE_MEMBERSHIP_PRICE;
    if (!id || !/^price_[A-Za-z0-9]+$/.test(id)) {
      report(kind, ['Price ID']);
      continue;
    }
    const p = await get(kind + ' + product', () =>
      client.prices.retrieve(id, { expand: ['product'] }),
    );
    if (!p) continue;
    const issues = priceProblems(p, kind, id, context);
    report(kind, issues);
    output(
      kind +
        ' · tax_behavior ' +
        (p.tax_behavior === 'exclusive'
          ? 'exclusive'
          : p.tax_behavior === 'inclusive'
            ? 'inclusive'
            : 'unspecified'),
    );

    if (typeof p.product === 'object' && p.product && !p.product.deleted) {
      products.add(p.product.id);
      for (const tag of ['jano_realm', 'jano_kind']) {
        if (issues.includes('product.metadata.' + tag))
          output(kind + ' · ' + tag + (p.product.metadata[tag] ? ' incorrecto' : ' ausente'));
      }
      if (p.metadata.jano_realm || p.metadata.jano_kind)
        output(kind + ' · etiquetas en Price (se leen en Product)');

      const code = p.product.tax_code;
      const taxCode = typeof code === 'string' ? code : code?.id;
      output(
        kind +
          ' · código fiscal ' +
          (taxCode && /^txcd_\d+$/.test(taxCode) ? taxCode : 'heredado, revisar clasificación'),
      );
    }
  }
  report('Productos distintos', products.size === 2 ? [] : ['productos o acceso']);
  const id = env.STRIPE_PORTAL_CONFIG;
  if (id && /^bpc_[A-Za-z0-9]+$/.test(id)) {
    const portal = await get('Portal', () => client.billingPortal.configurations.retrieve(id));
    if (portal) report('Portal', portalProblems(portal, id, live));
  } else report('Portal', ['configuración']);

  // Ask for an empty pre-Stripe date range. No need to fetch customer records.
  const range = { created: { lt: 946684800 }, limit: 1 };
  await get('Customers', () => client.customers.list(range));
  await get('Checkout Sessions', () => client.checkout.sessions.list(range));
  await get('Payment Intents', () => client.paymentIntents.list(range));
  await get('Charges', () => client.charges.list(range));
  await get('Balance Transactions', () => client.balanceTransactions.list(range));
  await get('Disputes', () => client.disputes.list(range));
  await get('Subscriptions', () => client.subscriptions.list(range));
  await get('Invoices', () => client.invoices.list(range));
  await get('Invoice Payments', () => client.invoicePayments.list(range));

  if (context.tax) {
    const tax = await get('Tax settings', () => client.tax.settings.retrieve());
    if (tax) {
      report(
        'Stripe Tax',
        tax.livemode === live && tax.status === 'active' ? [] : ['estado o entorno'],
      );
      const code = tax.defaults.tax_code;
      const behavior = tax.defaults.tax_behavior;
      output(
        'Comportamiento por defecto ' +
          (behavior === 'exclusive' ||
          behavior === 'inclusive' ||
          behavior === 'inferred_by_currency'
            ? behavior
            : 'sin definir'),
      );
      output(
        'Código fiscal por defecto ' + (code && /^txcd_\d+$/.test(code) ? code : 'sin confirmar'),
      );
    }
    const regs = await get('Tax registrations', () =>
      client.tax.registrations.list({ status: 'active', limit: 1 }),
    );
    if (regs)
      report(
        'Registro activo (revisar jurisdicciones)',
        regs.data.some((r) => r.livemode === live)
          ? []
          : [regs.data.length ? 'modo incorrecto' : 'ningún registro activo'],
      );
  }
  if (live) {
    const endpoints: {
      enabled: boolean;
      events: string[];
      version?: string | null;
      snapshot: boolean;
      self: boolean;
    }[] = [];
    try {
      for await (const d of client.v2.core.eventDestinations.list({
        include: ['webhook_endpoint.url'],
      })) {
        if (d.webhook_endpoint?.url !== target) continue;
        endpoints.push({
          enabled: d.livemode && d.status === 'enabled',
          events: d.enabled_events,
          version: d.snapshot_api_version,
          snapshot: d.event_payload === 'snapshot',
          self: d.events_from?.length === 1 && d.events_from[0] === '@self',
        });
      }
    } catch {
      output('Destinos v2 sin confirmar. Se comprobará la cobertura mediante v1.');
      endpoints.length = 0;
    }
    if (!endpoints.length) {
      const v1 = await get('Webhook endpoints v1', async () => {
        for await (const d of client.webhookEndpoints.list({ limit: 100 })) {
          if (d.url !== target) continue;
          endpoints.push({
            enabled: d.livemode && d.status === 'enabled',
            events: d.enabled_events,
            version: d.api_version,
            snapshot: true,
            self: false,
          });
        }
        return true;
      });
      if (v1) output('Confirmar el origen @self en Workbench. La lista v1 no lo acredita.');
    }
    report('Destino exacto y único', endpoints.length === 1 ? [] : ['URL, duplicado o lectura']);
    for (const d of endpoints) {
      report(
        'Live / enabled / Snapshot / @self / versión SDK',
        [
          !d.enabled && 'estado',
          !d.snapshot && 'formato',
          !d.self && 'origen',
          d.version !== Stripe.API_VERSION && 'versión',
        ].filter((s): s is string => !!s),
      );
      const { count, extra, missing } = coverage(d.events);
      for (const event of d.events) {
        if (
          !stripeEvents.some((expected) => event === expected) &&
          /^[a-z0-9._]{1,80}$/.test(event)
        )
          output('Evento adicional ' + event);
      }
      report(
        'Eventos ' + count + ', adicionales ' + extra,
        d.events.includes('*') ? ['selección global, confirmar explícitos'] : missing,
      );
    }
  }
  output(
    'Pendientes independientes de GET: escrituras, firma real y entrega, clasificación fiscal y validación legal.',
  );
  return ok;
}

if (require.main === module) {
  void (async () => {
    const mode = process.argv[2];
    const env = credentials(readFileSync(0, 'utf8'), mode);
    const client = new Stripe(env.STRIPE_SECRET_KEY, { timeout: 10000, maxNetworkRetries: 0 });
    if (!(await auditStripe(client, env, mode === 'production'))) process.exitCode = 1;
  })().catch(() => {
    console.error(
      'Auditoría detenida. Revisa archivo, modo, clave, interruptores y versión del SDK.',
    );
    process.exitCode = 2;
  });
}
