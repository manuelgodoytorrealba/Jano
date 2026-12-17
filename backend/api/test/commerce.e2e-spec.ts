import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import type Stripe from 'stripe';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { StripeService } from '../src/commerce/stripe.service';
import { ReconciliationService } from '../src/commerce/reconciliation.service';
import { EditorialAlertsService } from '../src/commerce/editorial-alerts.service';
import { MailService } from '../src/auth/mail.service';

// Real Nest guards, cookies, DTOs, SDK signatures and PostgreSQL. Only the Stripe network is replaced.
describe('Commerce with simulated provider responses', () => {
  let app: INestApplication;
  let db: PrismaService;
  let worker: ReconciliationService;
  let agent: ReturnType<typeof request.agent>;
  let visitor: ReturnType<typeof request.agent>;
  let stripe: StripeService;
  const key = randomUUID();
  const email = key + '@example.test';
  const visitorEmail = 'other-' + email;
  const customer = 'cus_' + key;
  const project = 'qa-' + key;
  const path = '/api/public/research/' + project;
  const api = '/api/commerce/';
  const original = process.env;
  const secret = 'whsec_' + key;
  let versionId: number;
  let userId: string;
  const state = {
    failed: false,
    complete: false,
    refund: 0,
    dispute: false,
    cancel: false,
    status: 'active',
    renew: false,
    offline: false,
  };
  const until = Math.floor(Date.now() / 1000) + 3600;
  const sessions = new Map<string, Stripe.Checkout.SessionCreateParams>();
  const price = (monthly: boolean) => (monthly ? 'price_month' : 'price_edition');
  const create = jest.fn((input: Stripe.Checkout.SessionCreateParams) => {
    const id = 'cs_' + input.client_reference_id;
    sessions.set(id, input);
    return {
      id,
      status: 'open',
      customer,
      livemode: false,
      url: 'https://checkout.stripe.com/' + id,
    };
  });
  const provider = {
    prices: {
      retrieve: (id: string) => ({
        id,
        livemode: false,
        active: true,
        unit_amount: id === price(true) ? 800 : 300,
        currency: 'eur',
        tax_behavior: 'inclusive',
        billing_scheme: 'per_unit',
        type: id === price(true) ? 'recurring' : 'one_time',
        recurring:
          id === price(true)
            ? { interval: 'month', interval_count: 1, usage_type: 'licensed' }
            : null,
        product: {
          livemode: false,
          active: true,
          metadata: {
            jano_realm: 'test',
            jano_kind: id === price(true) ? 'membership' : 'edition',
          },
        },
      }),
    },
    customers: { create: () => ({ id: customer, livemode: false }) },
    checkout: {
      sessions: {
        create,
        retrieve: (id: string) => {
          if (state.offline) throw new Error('test network');
          const data = sessions.get(id)!;
          const monthly = data.mode === 'subscription';
          return {
            ...data,
            id,
            url: 'https://checkout.stripe.com/' + id,
            livemode: false,
            currency: 'eur',
            status: state.complete ? 'complete' : 'open',
            payment_status: state.complete ? 'paid' : 'unpaid',
            payment_intent: state.failed ? { last_payment_error: {} } : 'pi_edition',
            subscription: 'sub_' + key,
            line_items: { data: [{ price: { id: price(monthly) }, quantity: 1 }] },
            amount_total: monthly ? 800 : 300,
          };
        },
      },
    },
    paymentIntents: {
      retrieve: (id: string) => ({
        status: 'succeeded',
        latest_charge: {
          id: 'ch_' + key + id,
          paid: true,
          captured: true,
          currency: 'eur',
          customer,
          created: until - 3600,
          amount_captured: id === 'pi_edition' ? 300 : 800,
          amount_refunded: id === 'pi_edition' ? state.refund : 0,
          disputed: state.dispute,
          receipt_url: 'https://pay.stripe.com/test',
        },
      }),
    },
    disputes: { list: () => ({ data: [{ status: 'under_review' }] }) },
    subscriptions: {
      retrieve: () => ({
        id: 'sub_' + key,
        customer,
        metadata: {
          order: [...sessions.values()].find((s) => s.mode === 'subscription')?.client_reference_id,
        },
        items: { data: [{ price: { id: price(true) }, quantity: 1 }] },
        status: state.status,
        cancel_at_period_end: state.cancel,
      }),
    },
    invoices: {
      list: () =>
        [0, ...(state.renew ? [1] : [])].map((n) => ({
          id: 'in_' + n,
          amount_paid: 800,
          currency: 'eur',
          customer,
          lines: {
            data: [
              {
                pricing: { price_details: { price: price(true) } },
                period: { end: until + n * 3600 },
              },
            ],
          },
          payments: { data: [{ status: 'paid', payment: { payment_intent: 'pi_sub_' + n } }] },
        })),
    },
  };
  const checkout = (kind = 'edition', extra = {}, account = agent) =>
    account.post(api + 'checkout').send({
      versionId,
      kind,
      locale: 'es',
      consent: true,
      immediateAccess: true,
      terms: 'qa-v2',
      ...extra,
    });
  const library = async () => (await agent.get(api + 'library').expect(200)).body;
  const event = async (type = 'checkout.session.completed', id = 'evt_' + randomUUID()) => {
    const payload = JSON.stringify({
      id,
      livemode: false,
      type,
      created: 1,
      data: {
        object:
          type.startsWith('refund.') || type === 'charge.refund.updated'
            ? { id: 're_' + key, charge: 'ch_' + key + 'pi_edition' }
            : { id: customer, customer },
      },
    });
    const signature = stripe.stripe.webhooks.generateTestHeaderString({ payload, secret });
    await request(app.getHttpServer())
      .post(api + 'stripe')
      .set('Content-Type', 'application/json')
      .set('Stripe-Signature', signature)
      .send(payload)
      .expect(200);
    await worker.process(await db.commerceEvent.findUniqueOrThrow({ where: { id } }));
    return id;
  };
  beforeAll(async () => {
    process.env = {
      ...original,
      NODE_ENV: 'test',
      JANO_TEST_CHECKOUT: 'false',
      JANO_REALM: 'test',
      JANO_STRIPE: 'true',
      JANO_CHECKOUT: 'true',
      JANO_FREE_COLLECTIONS: '1',
      JANO_TERMS_VERSION: 'qa-v2',
      STRIPE_SECRET_KEY: 'rk_test_fixture',
      STRIPE_WEBHOOK_SECRET: secret,
      STRIPE_PORTAL_CONFIG: 'bpc_fixture',
      STRIPE_EDITION_PRICE: price(false),
      STRIPE_MEMBERSHIP_PRICE: price(true),
    };
    const fixture = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = fixture.createNestApplication({ rawBody: true });
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: { enableImplicitConversion: true },
      }),
    );
    await app.init();
    db = app.get(PrismaService);
    stripe = app.get(StripeService);
    worker = app.get(ReconciliationService);
    const webhooks = stripe.stripe.webhooks;
    jest
      .spyOn(stripe, 'stripe', 'get')
      .mockReturnValue({ ...provider, webhooks } as unknown as Stripe);
    agent = request.agent(app.getHttpServer());
    await agent
      .post('/api/auth/register')
      .send({ email, password: 'password-test-123', name: 'QA' })
      .expect(201);
    userId = (await db.user.findUniqueOrThrow({ where: { email } })).id;
    visitor = request.agent(app.getHttpServer());
    await visitor
      .post('/api/auth/register')
      .send({ email: visitorEmail, password: 'password-test-456', name: 'Visitor' })
      .expect(201);
    await db.researchProject.create({
      data: {
        id: project,
        ownerId: userId,
        title: 'Research',
        objective: 'Overview',
        status: 'PUBLISHED',
        publishedAt: new Date(),
      },
    });
    const data = {
      projectId: project,
      title: 'Edition',
      publishedAt: new Date(),
      sections: [
        { id: 'one', title: 'One', content: 'Preview' },
        { id: 'two', title: 'Two', content: 'Locked-' + key },
      ],
      bibliography: [],
      relations: [],
      entities: [],
    };
    versionId = (await db.publicationVersion.create({ data })).id;
  });
  afterAll(async () => {
    process.env = original;
    if (db && userId) {
      const owner = { customer: { userId } };
      await db.commerceEvent.deleteMany({
        where: { OR: [{ stripeCustomer: customer }, { resource: 'ch_' + key + 'pi_edition' }] },
      });
      await db.commerceNotice.deleteMany({ where: { order: owner } });
      await db.commercePayment.deleteMany({ where: { order: owner } });
      await db.commerceOrder.deleteMany({ where: owner });
      await db.commerceCustomer.deleteMany({ where: { userId } });
      await db.researchProject.deleteMany({ where: { id: project } });
      await db.user.deleteMany({ where: { email: { in: [email, visitorEmail] } } });
    }
    await app?.close();
  });
  it('guards private routes, price, consent, direct edition and unsigned events', async () => {
    await request(app.getHttpServer())
      .get(api + 'library')
      .expect(401);
    await agent.get('/api/admin/commerce').expect(403);
    await checkout('edition', {}, visitor).expect(403);
    await db.user.update({ where: { id: userId }, data: { emailVerifiedAt: new Date() } });
    await checkout('edition', { amount: 1 }, visitor).expect(400);
    await checkout('edition', { consent: 'false' }, visitor).expect(400);
    await checkout('edition', { immediateAccess: false }, visitor).expect(400);
    await checkout('edition', { immediateAccess: 'true' }, visitor).expect(400);
    await checkout('edition', { terms: 'qa-v1' }, visitor).expect(409);
    await checkout('edition', {}, visitor).expect(429);
    expect(await db.commerceOrder.count({ where: { customer: { userId } } })).toBe(0);
    await agent.get(path + '?edition=' + versionId).expect(404);
    await request(app.getHttpServer())
      .post(api + 'stripe')
      .set('Stripe-Signature', 'invalid')
      .send({})
      .expect(400);
    const preview = await agent.get(path).expect(200);
    expect(preview.text).not.toContain('Locked-');
    expect(preview.body.offer.terms).toBe('qa-v2');
    expect(preview.body.offer.locked).toBe(true);
    expect(preview.body.outlineSections).toEqual([]);
    const anonymous = request(app.getHttpServer());
    const publicPage = await anonymous.get(path).expect(200);
    expect(publicPage.text).not.toMatch(/Preview|Locked-/);
    expect(publicPage.body).toMatchObject({
      title: 'Edition',
      scope: null,
      outlineSections: [],
      entities: [],
      relations: [],
      sources: [],
      related: [],
      offer: { locked: true, authenticated: false },
    });
    const list = await anonymous.get('/api/public/research').expect(200);
    expect(list.headers['cache-control']).toContain('no-store');
    expect(list.body).toContainEqual(
      expect.objectContaining({ id: project, offer: expect.objectContaining({ locked: true }) }),
    );
  });
  it('enables optional alerts only by explicit opt-in and stops on withdrawal', async () => {
    const subscribe = () => agent.post(api + 'alerts').send({ enabled: true, locale: 'es' });
    await subscribe().expect(400);
    process.env.JANO_EDITORIAL_MAIL = 'true';
    await subscribe().expect(201);
    const sender = jest.spyOn(app.get(MailService), 'editorial');
    const alerts = app.get(EditorialAlertsService);
    await db.editorialAlert.update({
      where: { realm_userId: { realm: 'test', userId } },
      data: { lastEdition: versionId - 1 },
    });
    await alerts.sendUpdates();
    await alerts.sendUpdates();
    expect(sender).toHaveBeenCalledTimes(1);
    await agent
      .post(api + 'alerts')
      .send({ enabled: false, locale: 'es' })
      .expect(201);
    expect((await library()).alerts).toBe(false);
    delete process.env.JANO_EDITORIAL_MAIL;
  });
  it('retains the pending reservation, recovers a failed payment and deduplicates events', async () => {
    expect((await library()).sandbox).toBe(true);
    await checkout().expect(201);
    expect(create.mock.calls[0][0].line_items).toEqual([{ price: price(false), quantity: 1 }]);
    await event();
    expect((await library()).orders[0].state).toBe('pending');
    state.failed = true;
    await event('payment_intent.payment_failed');
    expect((await library()).orders[0].state).toBe('failed');
    state.failed = false;
    state.complete = true;
    const id = await event();
    await event('checkout.session.completed', id);
    await event('payment_intent.payment_failed');
    expect((await library()).orders[0].payments).toHaveLength(1);
    expect((await library()).orders[0].payments[0].receipt).toBe('https://pay.stripe.com/test');
    expect((await library()).orders[0].payments[0]).not.toHaveProperty('id');
    expect((await db.commerceEvent.findUniqueOrThrow({ where: { id } })).attempts).toBe(1);
    expect((await agent.get(path)).text).toContain('Locked-' + key);
    const list = await agent.get('/api/public/research').expect(200);
    expect(list.body).toContainEqual(
      expect.objectContaining({
        id: project,
        offer: expect.objectContaining({ locked: false, owned: true }),
      }),
    );
    await visitor.get(path + '?edition=' + versionId).expect(404);
    expect((await visitor.get(path)).text).not.toContain('Locked-');
    expect((await visitor.get(api + 'library')).body.orders).toEqual([]);
    await checkout().expect(409);
    expect(create).toHaveBeenCalledTimes(1);
  });
  it('refreshes an order once per batch of notifications and independently records each delivery', async () => {
    const ids = [randomUUID(), randomUUID()];
    await db.commerceEvent.createMany({
      data: ids.map((id) => ({
        id,
        type: 'charge.refunded',
        resource: 'ch_' + key + 'pi_edition',
        realm: 'test',
        stripeCustomer: customer,
      })),
    });
    const sync = jest.spyOn(worker, 'sync');
    try {
      await worker.tick();
      expect(sync).toHaveBeenCalledTimes(1);
      expect(
        await db.commerceEvent.count({ where: { id: { in: ids }, processedAt: { not: null } } }),
      ).toBe(2);
      await event();
      expect(sync).toHaveBeenCalledTimes(2);
    } finally {
      sync.mockRestore();
    }
  });
  it('recovers after transport failure and blocks disputed rights', async () => {
    state.offline = true;
    const id = await event('charge.dispute.created');
    expect((await db.commerceEvent.findUniqueOrThrow({ where: { id } })).error).toBeTruthy();
    state.offline = false;
    state.dispute = true;
    await worker.process(await db.commerceEvent.findUniqueOrThrow({ where: { id } }));
    expect((await agent.get(path)).text).not.toContain('Locked-');
    state.dispute = false;
    await event('charge.dispute.closed');
    expect((await agent.get(path)).text).toContain('Locked-');
  });
  it('starts membership from the library and reuses the same checkout from a publication', async () => {
    await checkout('edition', { versionId: undefined }).expect(400);
    state.complete = false;
    const direct = await checkout('membership', { locale: 'en', versionId: undefined }).expect(201);
    const info = await library();
    expect(info.membershipOffer).toMatchObject({
      versionId: null,
      monthlyCents: 800,
      purchaseCents: 300,
      terms: 'qa-v2',
      enabled: true,
    });
    expect(info.orders[0]).toMatchObject({ version: null, state: 'pending', kind: 'membership' });
    expect(info.activeUntil).toBeNull();
    expect(info.membershipProcessing).toBe(false);
    const resumed = await checkout('membership', { locale: 'en' }).expect(201);
    expect(resumed.body.url).toBe(direct.body.url);
    expect(create).toHaveBeenCalledTimes(2);
  });
  it('renews, cancels and resumes without destroying collections or edition rights', async () => {
    const createCollection = (name: string) => agent.post('/api/me/collections').send({ name });
    const attempts = await Promise.all([createCollection('one'), createCollection('two')]);
    expect(attempts.map((r) => r.status).sort()).toEqual([201, 403]);
    state.complete = true;
    state.status = 'incomplete';
    await event();
    const processing = await library();
    expect(processing.membershipProcessing).toBe(true);
    expect(processing.orders[0]).not.toHaveProperty('subscriptionId');
    expect(processing.activeUntil).toBeNull();
    state.status = 'active';
    await event('invoice.paid');
    await createCollection('third').expect(201);
    const list = await agent.get('/api/public/research').expect(200);
    for (const publication of list.body) expect(publication.offer.locked).toBe(false);
    const previous = (await library()).activeUntil;
    expect(previous).toBeTruthy();
    state.renew = true;
    await event('invoice.paid');
    expect((await library()).activeUntil > previous).toBe(true);
    state.status = 'past_due';
    await event('invoice.payment_failed');
    expect((await library()).activeUntil).toBeNull();
    expect((await library()).renewalFailed).toBe(true);
    expect((await library()).orders[0].state).toBe('failed');
    await createCollection('unpaid').expect(403);
    state.status = 'active';
    await event('invoice.paid');
    expect((await library()).renewalFailed).toBe(false);
    expect((await library()).activeUntil).toBeTruthy();
    state.cancel = true;
    await event('customer.subscription.updated');
    expect((await library()).orders[0].cancelling).toBe(true);
    expect((await library()).activeUntil).toBeTruthy();
    state.cancel = false;
    await event('customer.subscription.updated');
    expect((await library()).orders[0].cancelling).toBe(false);
    state.status = 'canceled';
    await event('customer.subscription.deleted');
    expect((await library()).activeUntil).toBeNull();
    await createCollection('fourth').expect(403);
    expect(await db.collection.count({ where: { userId } })).toBe(2);
    expect((await agent.get(path)).text).toContain('Locked-');
  });
  it('pins historical access, hides drafts and revokes refunded charges', async () => {
    await db.researchProject.update({ where: { id: project }, data: { title: 'Private change' } });
    expect((await agent.get(path)).text).not.toContain('Private change');
    const search = await request(app.getHttpServer())
      .get('/api/search?q=Private%20change')
      .expect(200);
    expect(JSON.stringify(search.body.sections)).not.toContain(project);
    await db.researchProject.update({
      where: { id: project },
      data: { publishedAt: new Date(Date.now() + 3000) },
    });
    expect((await agent.get(path)).body.offer.owned).toBe(false);
    expect((await agent.get(path + '?edition=' + versionId)).text).toContain('Locked-' + key);
    await request(app.getHttpServer())
      .get(path + '?edition=' + versionId)
      .expect(404);
    state.refund = 100;
    await event('refund.created');
    await event('charge.refund.updated');
    await event('charge.refunded');
    await agent.get(path + '?edition=' + versionId).expect(200);
    state.refund = 300;
    const updated = await event('refund.updated');
    expect((await db.commerceEvent.findUniqueOrThrow({ where: { id: updated } })).resource).toBe(
      'ch_' + key + 'pi_edition',
    );

    await agent.get(path + '?edition=' + versionId).expect(404);
  });
});
