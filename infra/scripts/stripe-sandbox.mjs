import { spawn, spawnSync } from 'node:child_process';
import { parseEnv } from 'node:util';
import { createRequire } from 'node:module';
import { lstatSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
const root = fileURLToPath(new URL('../..', import.meta.url));
const file = root + '/infra/.env';
const Stripe = createRequire(root + '/backend/api/package.json')('stripe');
const events = [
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
];
let stage = 'archivo infra/.env privado (chmod 600) y excluido de Git';
function check(ok) {
  if (!ok) throw new Error();
}
async function run() {
  const stat = lstatSync(file);
  check(stat.isFile() && !(stat.mode & 0o077) && stat.uid === process.getuid());
  check(spawnSync('git', ['check-ignore', '-q', 'infra/.env'], { cwd: root }).status === 0);
  const source = readFileSync(file, 'utf8');
  const env = parseEnv(source);
  stage = 'entorno de desarrollo aislado';
  check(
    env.JANO_REALM === 'development' &&
      env.JANO_LIVE_AUTHORIZED === 'false' &&
      env.JANO_TEST_CHECKOUT === 'false' &&
      env.APP_PUBLIC_URL === 'http://localhost:4200',
  );
  const shell = { ...process.env };
  for (const k of Object.keys(shell))
    if (
      /^(STRIPE_|JANO_|COMPOSE_|DOCKER_|APP_PUBLIC_URL|FRONTEND_ORIGIN|BACKEND_PORT|POSTGRES_)/.test(
        k,
      )
    )
      delete shell[k];
  const cli = { ...shell, PATH: process.env.HOME + '/bin:' + shell.PATH };
  stage = 'Stripe CLI';
  check(spawnSync('stripe', ['version'], { env: cli, stdio: 'ignore' }).status === 0);
  check(
    /^price_\w+$/.test(env.STRIPE_EDITION_PRICE) && /^price_\w+$/.test(env.STRIPE_MEMBERSHIP_PRICE),
  );
  if (process.argv[2] === '--check') {
    console.log(
      'CLI, permisos, entorno y formato de los dos Price ID correctos. Clave de pruebas ' +
        (env.STRIPE_SECRET_KEY?.startsWith('sk_test_') ? 'presente' : 'pendiente') +
        '. Sin conexión a Stripe.',
    );
    return;
  }
  stage = 'STRIPE_SECRET_KEY del sandbox de JANO';
  check(/^sk_test_[A-Za-z0-9]{12,}$/.test(env.STRIPE_SECRET_KEY));
  cli.STRIPE_API_KEY = env.STRIPE_SECRET_KEY;
  const stripe = new Stripe(env.STRIPE_SECRET_KEY, { timeout: 10000, maxNetworkRetries: 1 });
  stage = 'precios y productos del sandbox';
  for (const kind of ['EDITION', 'MEMBERSHIP']) {
    const p = await stripe.prices.retrieve(env['STRIPE_' + kind + '_PRICE'], {
      expand: ['product'],
    });
    check(!p.product.metadata.jano_realm || p.product.metadata.jano_realm === 'development');
    check(!p.product.metadata.jano_kind || p.product.metadata.jano_kind === kind.toLowerCase());
    check(
      !p.livemode &&
        p.active &&
        p.currency === 'eur' &&
        p.product.active &&
        p.billing_scheme === 'per_unit' &&
        !p.transform_quantity,
    );
    check(
      kind === 'EDITION'
        ? p.unit_amount === 300 && p.type === 'one_time'
        : p.unit_amount === 800 &&
            p.recurring?.interval === 'month' &&
            p.recurring.interval_count === 1 &&
            p.recurring.usage_type === 'licensed' &&
            !p.recurring.trial_period_days,
    );
    if (env.JANO_STRIPE_TAX === 'true') check(p.tax_behavior === 'inclusive');
  }
  console.log('Precios verificados en el sandbox de Stripe.');
  stage = 'firma de stripe listen';
  const command = spawnSync('stripe', ['listen', '--print-secret'], {
    env: cli,
    encoding: 'utf8',
    timeout: 30000,
  });
  const secret = command.stdout?.trim();
  check(command.status === 0 && /^whsec_[A-Za-z0-9]+$/.test(secret));
  stage = 'Customer Portal del sandbox';
  const portal = env.STRIPE_PORTAL_CONFIG
    ? await stripe.billingPortal.configurations.retrieve(env.STRIPE_PORTAL_CONFIG)
    : await stripe.billingPortal.configurations.create(
        {
          name: 'JANO sandbox',
          metadata: { jano_realm: 'development' },
          features: {
            invoice_history: { enabled: true },
            payment_method_update: { enabled: true },
            subscription_cancel: { enabled: true, mode: 'at_period_end' },
            subscription_update: { enabled: false },
          },
        },
        { idempotencyKey: 'jano-sandbox-portal-v1' },
      );
  const f = portal.features;
  check(
    !portal.livemode &&
      portal.active &&
      f.subscription_cancel.enabled &&
      f.subscription_cancel.mode === 'at_period_end' &&
      !f.subscription_update.enabled &&
      f.invoice_history.enabled &&
      f.payment_method_update.enabled,
  );
  stage = 'actualización privada de infra/.env';
  let output = source;
  for (const [key, value] of Object.entries({
    STRIPE_WEBHOOK_SECRET: secret,
    STRIPE_PORTAL_CONFIG: portal.id,
    JANO_STRIPE: 'true',
    JANO_CHECKOUT: 'true',
  })) {
    const re = new RegExp('^' + key + '=.*$', 'gm');
    check(output.match(re)?.length === 1);
    output = output.replace(re, key + '=' + value);
  }
  check(readFileSync(file, 'utf8') === source);
  const tmp = file + '.stripe-' + process.pid;
  writeFileSync(tmp, output, { mode: 0o600, flag: 'wx' });
  renameSync(tmp, file);
  stage = 'backend de Docker local';
  const compose = ['compose', '--env-file', 'infra/.env', '-f', 'infra/docker-compose.yml'];
  const args = { cwd: root, env: shell, stdio: 'ignore' };
  check(
    spawnSync('docker', ['context', 'show'], {
      ...args,
      encoding: 'utf8',
      stdio: 'pipe',
    }).stdout.trim() === 'default',
  );
  check(
    spawnSync('docker', [...compose, 'up', '-d', '--no-deps', '--force-recreate', 'backend'], args)
      .status === 0,
  );
  let ready = false;
  for (let i = 0; i < 80; i++) {
    await delay(1000);
    try {
      const response = await fetch('http://127.0.0.1:3000/api/commerce/catalog', {
        signal: AbortSignal.timeout(2000),
      });
      const status = await response.json();
      if (status.sales && status.sandbox) {
        ready = true;
        break;
      }
    } catch {
      continue;
    }
  }
  check(ready);
  stage = 'reenvío local de webhooks';
  const listener = spawn(
    'stripe',
    [
      'listen',
      '--events',
      events.join(','),
      '--forward-to',
      'http://127.0.0.1:3000/api/commerce/stripe',
    ],
    { env: cli, stdio: ['ignore', 'pipe', 'pipe'] },
  );
  let notified = false;
  function report(chunk) {
    const text = chunk.toString();
    if (!notified && text.includes('Ready!')) {
      notified = true;
      console.log(
        'Escuchando el sandbox de JANO. Mantén esta terminal abierta durante las pruebas.',
      );
    }
    for (const hit of text.matchAll(/\[(\d{3})\]/g)) console.log('Webhook HTTP ' + hit[1]);
  }
  listener.stdout.on('data', report);
  listener.stderr.on('data', report);
  let stopping = false;
  for (const signal of ['SIGINT', 'SIGTERM'])
    process.on(signal, () => {
      stopping = true;
      listener.kill(signal);
    });
  await new Promise((resolve, reject) => {
    listener.once('error', reject);
    listener.once('exit', (code) => (code === 0 || stopping ? resolve() : reject(new Error())));
  });
}
run().catch(() => {
  console.error('No se pudo completar el paso de ' + stage + '. No se han mostrado credenciales.');
  process.exitCode = 1;
});
