import { Controller, Get, Header, Param } from '@nestjs/common';
import { Public } from '../auth/public.decorator';
import { PrismaService } from '../prisma/prisma.service';

export function safeShopUrl(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

export function safeShopImageUrl(value: string | null): string | null {
  const image = safeShopUrl(value);
  const site = safeShopUrl(process.env.APP_PUBLIC_URL ?? null);
  if (!image || !site) return null;
  const url = new URL(image);
  if (url.origin !== new URL(site).origin || !url.pathname.startsWith('/uploads/')) return null;
  try {
    const path = decodeURIComponent(url.pathname);
    if (
      path.includes('\\') ||
      path.includes('%') ||
      path.includes('//') ||
      path.split('/').includes('..')
    )
      return null;
    if (path === '/uploads/research' || path.startsWith('/uploads/research/')) return null;
    return image;
  } catch {
    return null;
  }
}

export async function publicEntityOffers(db: PrismaService, slug: string) {
  if (process.env.ENTITY_SHOP_ENABLED !== 'true') return [];
  const rows = await db.entityCommercialOffer.findMany({
    where: {
      entity: { slug, status: 'PUBLISHED' },
      status: 'PUBLISHED',
      offer: {
        status: 'PUBLISHED',
        provider: { enabled: true },
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
    },
    orderBy: [{ sortOrder: 'asc' }, { offerId: 'asc' }],
    select: {
      offer: {
        select: {
          id: true,
          titleEs: true,
          titleEn: true,
          descriptionEs: true,
          descriptionEn: true,
          category: true,
          destinationUrl: true,
          affiliateUrl: true,
          imageUrl: true,
          price: true,
          currency: true,
          priceVerifiedAt: true,
          provider: { select: { name: true } },
        },
      },
    },
  });
  return rows.flatMap(({ offer }) => {
    const destination = safeShopUrl(offer.destinationUrl);
    const affiliate = safeShopUrl(offer.affiliateUrl);
    if (!destination || (offer.affiliateUrl && !affiliate)) return [];
    return [
      {
        id: offer.id,
        titleEs: offer.titleEs,
        titleEn: offer.titleEn,
        descriptionEs: offer.descriptionEs,
        descriptionEn: offer.descriptionEn,
        category: offer.category,
        provider: offer.provider.name,
        url: affiliate ?? destination,
        affiliate: !!affiliate,
        imageUrl: safeShopImageUrl(offer.imageUrl),
        price: offer.priceVerifiedAt && offer.currency ? offer.price : null,
        currency: offer.priceVerifiedAt && offer.price ? offer.currency : null,
        priceVerifiedAt: offer.priceVerifiedAt,
      },
    ];
  });
}

@Controller('entity-shop')
export class EntityShopController {
  constructor(private readonly db: PrismaService) {}

  @Public()
  @Get(':slug')
  @Header('Cache-Control', 'no-store')
  offers(@Param('slug') slug: string) {
    return publicEntityOffers(this.db, slug);
  }
}
