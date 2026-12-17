import Stripe from 'stripe';
import { Catch, UseFilters, type ArgumentsHost, type ExceptionFilter } from '@nestjs/common';
import type { Response } from 'express';
import {
  Injectable,
  Body,
  Controller,
  Get,
  Header,
  Headers,
  HttpCode,
  Param,
  Post,
  Req,
  UseGuards,
  type RawBodyRequest,
  BadRequestException,
  NotFoundException,
  ParseUUIDPipe,
} from '@nestjs/common';
import type { Request } from 'express';
import {
  IsIn,
  IsInt,
  IsString,
  Min,
  Equals,
  IsUUID,
  IsUrl,
  IsBoolean,
  IsDateString,
  Length,
  Matches,
  ValidateIf,
} from 'class-validator';
import { ThrottlerGuard, Throttle } from '@nestjs/throttler';
import { Public } from '../auth/public.decorator';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';
import type { AuthenticatedRequest } from '../auth/authenticated-user.type';
import { PrismaService } from '../prisma/prisma.service';
import { prices } from './catalog';
import { StripeService } from './stripe.service';
import { ReconciliationService } from './reconciliation.service';
import { offer, rights } from './entitlements';
import { affiliateRecommendation } from '../entities/reading-paths';

@Catch(Stripe.errors.StripeError)
class ProviderErrorFilter implements ExceptionFilter {
  catch(_: unknown, host: ArgumentsHost) {
    host
      .switchToHttp()
      .getResponse<Response>()
      .status(502)
      .json({ message: 'Provider unavailable' });
  }
}

@Injectable()
class AccountRateGuard extends ThrottlerGuard {
  protected override getTracker(req: AuthenticatedRequest) {
    return Promise.resolve(req.user.userId);
  }
}

class CheckoutDto {
  @IsIn(['edition', 'membership']) kind!: 'edition' | 'membership';
  @ValidateIf((dto: CheckoutDto) => dto.kind === 'edition' || dto.versionId !== undefined)
  @IsInt()
  @Min(1)
  versionId?: number;
  @IsIn(['es', 'en']) locale!: 'es' | 'en';
  @Equals(true) consent!: unknown;
  @Equals(true) immediateAccess!: unknown;
  @IsString() terms!: string;
}

const metrics = [
  'landing',
  'explore',
  'publication',
  'preview',
  'register_start',
  'register_complete',
  'edition',
  'membership',
  'read',
  'return',
  'related',
  'affiliate',
];
class MetricDto {
  @IsUUID() id!: string;
  @IsIn(metrics) name!: string;
}

class AlertsDto {
  @IsBoolean() enabled!: unknown;
  @IsIn(['es', 'en']) locale!: 'es' | 'en';
}
class AffiliateDto {
  @Matches(/^[a-z0-9-]{1,160}$/) slug!: string;
  @IsString() @Length(1, 150) es!: string;
  @IsString() @Length(1, 150) en!: string;
  @IsUrl({ protocols: ['https'], require_protocol: true, disallow_auth: true }) url!: string;
  @IsBoolean() enabled!: unknown;
  @IsDateString() expiresAt!: string;
}

@UseFilters(ProviderErrorFilter)
@Controller('commerce')
export class CommerceController {
  constructor(
    private db: PrismaService,
    private provider: StripeService,
  ) {}

  @Public()
  @Get('public-paths')
  async paths() {
    const entities = await this.db.entity.findMany({
      where: { status: 'PUBLISHED' },
      select: { slug: true },
    });
    const articles = await this.db.researchProject.findMany({
      where: { status: 'PUBLISHED', publicationVersions: { some: {} } },
      select: { id: true },
    });
    return [
      '/jano',
      '/home',
      '/entities',
      '/research',
      ...entities.map((e) => '/entity/' + encodeURIComponent(e.slug)),
      ...articles.map((a) => '/research/' + encodeURIComponent(a.id)),
    ];
  }
  @Public()
  @Get('catalog')
  catalog() {
    const { sales, production, collections, saves, legal, contact } = this.provider.config;
    return {
      ...prices,
      sales,
      sandbox: !production,
      collections,
      saves,
      legal,
      contact,
      analytics: process.env.JANO_ANALYTICS === 'true',
    };
  }

  @Public()
  @Post('stripe')
  @HttpCode(200)
  async webhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('stripe-signature') signature?: string,
  ) {
    await this.provider.webhook(req.rawBody, signature);
    return { received: true };
  }

  @Public()
  @Post('metric')
  @HttpCode(204)
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 120, ttl: 60000 } })
  async metric(@Body() input: MetricDto) {
    if (process.env.JANO_ANALYTICS !== 'true') return;
    await this.db.commerceMetric.createMany({
      data: [{ ...input, realm: this.provider.config.realm }],
      skipDuplicates: true,
    });
  }

  @Post('checkout')
  @UseGuards(AccountRateGuard)
  @Throttle({ default: { limit: 6, ttl: 60000 } })
  checkout(@Req() req: AuthenticatedRequest, @Body() dto: CheckoutDto) {
    return this.provider.checkout(req.user.userId, dto);
  }

  @Post('portal')
  @UseGuards(AccountRateGuard)
  portal(@Req() req: AuthenticatedRequest) {
    return this.provider.portal(req.user.userId);
  }

  @Post('alerts')
  @UseGuards(AccountRateGuard)
  async alerts(@Req() req: AuthenticatedRequest, @Body() dto: AlertsDto) {
    const { realm } = this.provider.config;
    const userId = req.user.userId;
    const where = { realm_userId: { realm, userId } };
    if (!dto.enabled) {
      await this.db.editorialAlert.updateMany({
        where: { userId, realm },
        data: { enabled: false },
      });
      return { enabled: false };
    }
    const user = await this.db.user.findUniqueOrThrow({
      where: { id: userId },
      select: { emailVerifiedAt: true },
    });
    if (!user.emailVerifiedAt || process.env.JANO_EDITORIAL_MAIL !== 'true')
      throw new BadRequestException();
    const last = await this.db.publicationVersion.aggregate({ _max: { id: true } });
    const data = {
      locale: dto.locale,
      lastEdition: last._max.id ?? 0,
      enabled: true,
      consentAt: new Date(),
    };
    await this.db.editorialAlert.upsert({
      where,
      create: { realm, userId, ...data },
      update: data,
    });
    return { enabled: true };
  }

  @Get('library')
  @Header('Cache-Control', 'private, no-store')
  async library(@Req() req: AuthenticatedRequest) {
    const { userId } = req.user;
    const { realm, enabled } = this.provider.config;
    const account = await this.db.commerceCustomer.findUnique({
      where: { realm_userId: { realm, userId } },
      select: {
        stripeId: true,
        orders: {
          orderBy: { consentAt: 'desc' },
          select: {
            id: true,
            kind: true,
            state: true,
            amount: true,
            paidUntil: true,
            subscriptionId: true,
            cancelling: true,
            consentAt: true,
            version: { select: { title: true, projectId: true, id: true } },
            payments: {
              orderBy: { paidAt: 'desc' },
              select: {
                paidAt: true,
                invoice: true,
                receipt: true,
                gross: true,
                refunded: true,
                disputed: true,
              },
            },
          },
        },
      },
    });
    const access = await rights(this.db, userId);
    const { activeUntil } = access;
    const membership = account?.orders.find((o) => o.kind === 'membership');
    const renewalFailed =
      !activeUntil && membership?.state === 'failed' && membership.payments.length > 0;
    const membershipOffer = offer(null, access, true);
    const alerts = await this.db.editorialAlert.findUnique({
      where: { realm_userId: { realm, userId } },
      select: { enabled: true },
    });
    return {
      sandbox: !this.provider.config.production,
      renewalFailed,
      membershipOffer,
      membershipProcessing: membership?.state === 'pending' && !!membership.subscriptionId,
      alerts: alerts?.enabled || false,
      alertsAvailable: process.env.JANO_EDITORIAL_MAIL === 'true',
      activeUntil,
      portal: enabled && !!account?.stripeId,
      orders: account?.orders.map(({ subscriptionId: _subscriptionId, ...order }) => order) ?? [],
    };
  }
}

@Roles('ADMIN')
@UseGuards(RolesGuard, AccountRateGuard)
@UseFilters(ProviderErrorFilter)
@Controller('admin/commerce')
export class CommerceAdminController {
  constructor(
    private db: PrismaService,
    private provider: StripeService,
    private reconciliation: ReconciliationService,
  ) {}
  private audit(req: AuthenticatedRequest, action: string) {
    return this.db.commerceAudit.create({
      data: { actor: req.user.userId, realm: this.provider.config.realm, action },
    });
  }
  @Get()
  async overview(@Req() req: AuthenticatedRequest) {
    await this.audit(req, 'overview');
    const { realm, sales, enabled } = this.provider.config;
    const filter = { customer: { realm } };
    const [customers, orders, events, metrics, links, failedMail, publications] = await Promise.all(
      [
        this.db.commerceCustomer.findMany({
          where: { realm },
          select: { id: true, stripeId: true, createdAt: true },
        }),
        this.db.commerceOrder.findMany({
          where: filter,
          orderBy: { consentAt: 'desc' },
          include: {
            version: { select: { title: true } },
            payments: {
              select: {
                gross: true,
                tax: true,
                fees: true,
                refunded: true,
                disputed: true,
                paidAt: true,
              },
            },
          },
        }),
        this.db.commerceEvent.findMany({
          where: { realm },
          take: 100,
          orderBy: { receivedAt: 'desc' },
        }),
        this.db.commerceMetric.groupBy({ by: ['name'], where: { realm }, _count: true }),
        this.db.affiliateLink.findMany(),
        this.db.commerceNotice.count({
          where: { order: filter, sentAt: null, attempts: { gt: 0 } },
        }),
        this.db.researchProject.findMany({
          where: { status: 'PUBLISHED', publicationVersions: { some: {} } },
          select: { id: true },
        }),
      ],
    );
    const payments = orders.flatMap((o) => o.payments);
    const sum = (field: 'gross' | 'refunded' | 'tax' | 'fees') =>
      payments.reduce((n, p) => n + (p[field] ?? 0), 0);
    const gross = sum('gross'),
      refunded = sum('refunded');
    const fees = payments.every((p) => p.fees !== null) ? sum('fees') : null;
    const tax = payments.every((p) => p.tax !== null) ? sum('tax') : null;
    const net =
      fees === null || tax === null || refunded || payments.some((p) => p.disputed)
        ? null
        : gross - fees - tax;
    const mrr = orders
      .filter(
        (o) =>
          o.kind === 'membership' &&
          !o.cancelling &&
          o.state === 'paid' &&
          o.paidUntil &&
          o.paidUntil > new Date(),
      )
      .reduce((n, o) => n + o.amount, 0);
    const confirmed = orders.filter((o) => o.sessionId && o.payments.length);
    const started = orders.filter((o) => o.sessionId).length;
    return {
      realm,
      sales,
      enabled,
      customers,
      orders,
      events,
      metrics,
      links,
      failedMail,
      prices,
      products: [process.env.STRIPE_EDITION_PRICE, process.env.STRIPE_MEMBERSHIP_PRICE],
      included: publications.map((p) => p.id),
      totals: {
        gross,
        refunded,
        fees,
        tax,
        net,
        mrr,
        started,
        confirmed: confirmed.length,
        conversion: started ? confirmed.length / started : null,
        cancellations: orders.filter(
          (o) =>
            o.cancelling || (o.kind === 'membership' && o.state === 'expired' && o.payments.length),
        ).length,
      },
    };
  }

  @Post('sync/:id')
  async sync(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) {
    await this.audit(req, 'sync:' + id);
    await this.reconciliation.sync(id);
    return { ok: true };
  }

  @Post('affiliate')
  async affiliate(@Req() req: AuthenticatedRequest, @Body() dto: AffiliateDto) {
    if (!affiliateRecommendation(dto.slug, 'es', JSON.stringify({ [dto.slug]: dto })))
      throw new BadRequestException();
    if (
      !(await this.db.entity.findFirst({
        where: { slug: dto.slug, status: 'PUBLISHED' },
        select: { id: true },
      }))
    )
      throw new NotFoundException();
    const data = { ...dto, enabled: dto.enabled === true, expiresAt: new Date(dto.expiresAt) };
    await this.db.$transaction([
      this.audit(req, 'affiliate:' + dto.slug + ':' + data.enabled),
      this.db.affiliateLink.upsert({ where: { slug: dto.slug }, create: data, update: data }),
    ]);
    return { ok: true };
  }
}
