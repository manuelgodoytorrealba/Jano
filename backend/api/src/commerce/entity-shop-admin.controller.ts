import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  Length,
  Matches,
  Max,
  Min,
} from 'class-validator';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';
import { PrismaService } from '../prisma/prisma.service';
import { safeShopImageUrl, safeShopUrl } from './entity-shop.controller';

const states = ['DRAFT', 'PUBLISHED', 'DISABLED'] as const;
const https = { protocols: ['https'], require_protocol: true, disallow_auth: true };
class ProviderDto {
  @IsString() @Length(1, 150) name!: string;
  @Matches(/^(?=.{1,253}$)[a-z0-9]+(?:[.-][a-z0-9]+)*$/) domain!: string;
  @IsBoolean() enabled!: boolean;
}
class OfferDto {
  @IsString() @Length(1, 200) titleEs!: string;
  @IsString() @Length(1, 200) titleEn!: string;
  @IsOptional() @IsString() @Length(0, 1000) descriptionEs?: string | null;
  @IsOptional() @IsString() @Length(0, 1000) descriptionEn?: string | null;
  @Matches(/^[A-Z][A-Z0-9_]{0,63}$/) category!: string;
  @IsString() @Length(1, 100) providerId!: string;
  @IsUrl(https) destinationUrl!: string;
  @IsOptional() @IsUrl(https) affiliateUrl?: string | null;
  @IsOptional() @IsUrl(https) imageUrl?: string | null;
  @IsOptional() @IsString() @Length(1, 200) externalId?: string | null;
  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(9999999999) price?: number | null;
  @IsOptional() @Matches(/^[A-Z]{3}$/) currency?: string | null;
  @IsOptional() @IsDateString() priceVerifiedAt?: string | null;
  @IsOptional() @IsDateString() lastVerifiedAt?: string | null;
  @IsOptional() @IsDateString() expiresAt?: string | null;
  @IsIn(states) status!: (typeof states)[number];
}
class AssociationDto {
  @IsString() @Length(1, 100) entityId!: string;
  @IsString() @Length(1, 100) offerId!: string;
  @IsString() @Length(1, 100) association!: string;
  @IsInt() @Min(0) @Max(100000) sortOrder!: number;
  @IsIn(states) status!: (typeof states)[number];
  @IsOptional() @IsString() @Length(0, 1000) relevanceNote?: string | null;
}

@Roles('ADMIN')
@UseGuards(RolesGuard)
@Controller('admin/commerce/entity-shop')
export class EntityShopAdminController {
  constructor(private readonly db: PrismaService) {}
  @Get('entities')
  entities(@Query('q') q = '') {
    if (q.trim().length < 2) return [];
    return this.db.entity.findMany({
      where: {
        OR: [
          { title: { contains: q, mode: 'insensitive' } },
          { slug: { contains: q, mode: 'insensitive' } },
        ],
      },
      select: { id: true, title: true, slug: true },
      orderBy: { title: 'asc' },
      take: 30,
    });
  }
  @Get('providers') providers() {
    return this.db.commerceProvider.findMany({ orderBy: { name: 'asc' } });
  }
  @Post('providers') createProvider(@Body() dto: ProviderDto) {
    return this.db.commerceProvider.create({ data: dto });
  }
  @Put('providers/:id') updateProvider(@Param('id') id: string, @Body() dto: ProviderDto) {
    return this.db.commerceProvider.update({ where: { id }, data: dto });
  }
  @Get('offers') offers(@Query('q') q = '') {
    return this.db.commercialOffer.findMany({
      where: {
        OR: [
          { titleEs: { contains: q, mode: 'insensitive' } },
          { titleEn: { contains: q, mode: 'insensitive' } },
        ],
      },
      include: {
        provider: true,
        entities: { include: { entity: { select: { id: true, slug: true, title: true } } } },
      },
      orderBy: { updatedAt: 'desc' },
      take: 100,
    });
  }
  private offerData(dto: OfferDto) {
    if (
      !safeShopUrl(dto.destinationUrl) ||
      (dto.affiliateUrl && !safeShopUrl(dto.affiliateUrl)) ||
      (dto.imageUrl && !safeShopImageUrl(dto.imageUrl))
    )
      throw new BadRequestException('Invalid URL');
    if (
      (dto.price != null || dto.currency || dto.priceVerifiedAt) &&
      (dto.price == null || !dto.currency || !dto.priceVerifiedAt)
    )
      throw new BadRequestException('Price requires currency and verification date');
    return {
      ...dto,
      priceVerifiedAt: dto.priceVerifiedAt ? new Date(dto.priceVerifiedAt) : null,
      lastVerifiedAt: dto.lastVerifiedAt ? new Date(dto.lastVerifiedAt) : null,
      expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null,
    };
  }
  @Post('offers') createOffer(@Body() dto: OfferDto) {
    return this.db.commercialOffer.create({ data: this.offerData(dto) });
  }
  @Put('offers/:id') updateOffer(@Param('id') id: string, @Body() dto: OfferDto) {
    return this.db.commercialOffer.update({ where: { id }, data: this.offerData(dto) });
  }
  @Put('associations') associate(@Body() dto: AssociationDto) {
    const { entityId, offerId, ...data } = dto;
    return this.db.entityCommercialOffer.upsert({
      where: { entityId_offerId: { entityId, offerId } },
      create: { entityId, offerId, ...data },
      update: data,
    });
  }
  @Delete('associations/:entityId/:offerId') remove(
    @Param('entityId') entityId: string,
    @Param('offerId') offerId: string,
  ) {
    return this.db.entityCommercialOffer.delete({
      where: { entityId_offerId: { entityId, offerId } },
    });
  }
}
