import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { MailService } from '../auth/mail.service';
import { commerceSettings } from './catalog';

@Injectable()
export class EditorialAlertsService implements OnModuleInit, OnModuleDestroy {
  private timer?: NodeJS.Timeout;
  constructor(
    private db: PrismaService,
    private mail: MailService,
  ) {}
  onModuleInit() {
    if (process.env.JANO_EDITORIAL_MAIL !== 'true' || process.env.NODE_ENV === 'test') return;
    if (
      process.env.NODE_ENV === 'production' &&
      (!process.env.JANO_LEGAL_URL?.startsWith('https://') ||
        !process.env.APP_PUBLIC_URL?.startsWith('https://'))
    )
      throw new Error('Review editorial mail configuration');
    this.timer = setInterval(() => {
      void this.sendUpdates().catch(() => Logger.error('editorial_alert_failed'));
    }, 60000);
    this.timer.unref();
  }
  onModuleDestroy() {
    clearInterval(this.timer);
  }
  async sendUpdates() {
    const { origin, realm } = commerceSettings();
    const subscriptions = await this.db.editorialAlert.findMany({
      where: {
        realm,
        enabled: true,
        nextCheck: { lte: new Date() },
        user: { emailVerifiedAt: { not: null }, accountStatus: 'ACTIVE' },
      },
      include: { user: { select: { email: true } } },
      orderBy: { nextCheck: 'asc' },
      take: 25,
    });
    for (const sub of subscriptions) {
      const key = {
        userId: sub.userId,
        realm,
        enabled: true,
        lastEdition: sub.lastEdition,
        consentAt: sub.consentAt,
      };
      const claimed = await this.db.editorialAlert.updateMany({
        where: { ...key, nextCheck: sub.nextCheck },
        data: { nextCheck: new Date(Date.now() + 3600000) },
      });
      if (!claimed.count) continue;
      const edition = await this.db.publicationVersion.findFirst({
        where: { id: { gt: sub.lastEdition }, project: { status: 'PUBLISHED' } },
        orderBy: { id: 'asc' },
        select: { id: true, projectId: true, title: true },
      });
      if (!edition) continue;
      await this.mail.editorial(
        'edition-' + sub.userId + '-' + edition.id,
        sub.user.email,
        sub.locale,
        origin,
        edition.projectId,
        edition.title,
      );
      await this.db.editorialAlert.updateMany({ where: key, data: { lastEdition: edition.id } });
    }
  }
}
