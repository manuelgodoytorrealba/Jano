import { PrismaService } from '../src/prisma/prisma.service';
import { safeShopUrl } from '../src/commerce/entity-shop.controller';

async function main() {
  const apply = process.argv.includes('--apply');
  const database = new URL(process.env.DATABASE_URL ?? '');
  if (
    apply &&
    (process.env.NODE_ENV !== 'development' ||
      !['localhost', '127.0.0.1', 'db'].includes(database.hostname))
  )
    throw new Error('Apply requires a local development database');
  const db = new PrismaService();
  try {
    const rows = await db.affiliateLink.findMany();
    const links = new Map(rows.map((row) => [row.slug, row]));
    const configSlugs = new Set<string>();
    if (process.env.JANO_AFFILIATES) {
      const config: unknown = JSON.parse(process.env.JANO_AFFILIATES);
      if (!config || typeof config !== 'object' || Array.isArray(config))
        throw new Error('Invalid JANO_AFFILIATES');
      for (const [slug, value] of Object.entries(config)) {
        if (links.has(slug) || !value || typeof value !== 'object' || Array.isArray(value))
          continue;
        const item = value as Record<string, unknown>;
        configSlugs.add(slug);
        links.set(slug, {
          slug,
          url: String(item.url ?? ''),
          es: String(item.es ?? ''),
          en: String(item.en ?? ''),
          enabled: false,
          expiresAt: new Date(0),
        });
      }
    }
    const result = { total: links.size, eligible: 0, missingEntity: 0, invalid: 0, migrated: 0 };
    const review: Array<{
      slug: string;
      source: string;
      state: string;
      expired: boolean | null;
      outcome: string;
    }> = [];
    for (const [slug, link] of links) {
      const source = configSlugs.has(slug) ? 'config' : 'database';
      const state =
        source === 'config'
          ? 'unknown'
          : !link.enabled
            ? 'disabled'
            : link.expiresAt <= new Date()
              ? 'expired'
              : 'active';
      const expired = source === 'config' ? null : link.expiresAt <= new Date();
      const url = safeShopUrl(link.url);
      if (!url || !link.es.trim() || !link.en.trim()) {
        result.invalid++;
        review.push({ slug, source, state, expired, outcome: 'invalid' });
        continue;
      }
      const entity = await db.entity.findUnique({ where: { slug }, select: { id: true } });
      if (!entity) {
        result.missingEntity++;
        review.push({ slug, source, state, expired, outcome: 'missing_entity' });
        continue;
      }
      result.eligible++;
      review.push({ slug, source, state, expired, outcome: 'draft_review' });
      if (!apply) continue;
      const domain = new URL(url).hostname.toLowerCase();
      await db.$transaction(async (tx) => {
        const provider = await tx.commerceProvider.upsert({
          where: { domain },
          create: { domain, name: domain, enabled: false },
          update: {},
        });
        const offer = await tx.commercialOffer.upsert({
          where: { providerId_destinationUrl: { providerId: provider.id, destinationUrl: url } },
          create: {
            providerId: provider.id,
            externalId: url,
            titleEs: link.es,
            titleEn: link.en,
            category: 'OTHER',
            destinationUrl: url,
            affiliateUrl: url,
            expiresAt: link.expiresAt.getTime() > 0 ? link.expiresAt : null,
            status: 'DRAFT',
          },
          update: {},
        });
        await tx.entityCommercialOffer.upsert({
          where: { entityId_offerId: { entityId: entity.id, offerId: offer.id } },
          create: {
            entityId: entity.id,
            offerId: offer.id,
            association: 'LEGACY_REVIEW',
            relevanceNote:
              'Legacy affiliate: verify provider, category, destination and eligibility before publication.',
            status: 'DRAFT',
          },
          update: {},
        });
      });
      result.migrated++;
    }
    console.log(JSON.stringify({ mode: apply ? 'apply' : 'dry-run', ...result, review }));
  } finally {
    await db.onModuleDestroy();
  }
}
void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Migration failed');
  process.exitCode = 1;
});
