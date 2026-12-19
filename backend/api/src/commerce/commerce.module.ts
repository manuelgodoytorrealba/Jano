import { EditorialAlertsService } from './editorial-alerts.service';
import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { AuthModule } from '../auth/auth.module';
import { CommerceController, CommerceAdminController } from './commerce.controller';
import { StripeService } from './stripe.service';
import { ReconciliationService } from './reconciliation.service';
import { EntityShopController } from './entity-shop.controller';
import { EntityShopAdminController } from './entity-shop-admin.controller';

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [
    CommerceController,
    CommerceAdminController,
    EntityShopController,
    EntityShopAdminController,
  ],
  providers: [EditorialAlertsService, StripeService, ReconciliationService],
})
export class CommerceModule {}
