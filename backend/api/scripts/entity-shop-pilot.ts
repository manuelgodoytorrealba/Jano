import assert from 'node:assert/strict';
import { safeShopUrl } from '../src/commerce/entity-shop.controller';
import { PrismaService } from '../src/prisma/prisma.service';

const offers = [
  {
    slug: 'canon',
    name: 'Marcial Pons',
    category: 'BOOK',
    destinationUrl: 'https://www.marcialpons.es/libros/el-canon-occidental/9788433966841/',
    titleEs: 'El canon occidental',
    titleEn: 'The Western Canon (Spanish edition)',
    descriptionEs:
      'Harold Bloom propone su propia selección de autores de la tradición literaria occidental. Edición en español de Anagrama.',
    descriptionEn:
      'Harold Bloom presents his selection of authors from the Western literary tradition. Spanish edition published by Anagrama.',
  },
  {
    slug: 'las-meninas',
    name: 'Tienda Prado',
    category: 'REPRODUCTION',
    destinationUrl:
      'https://tiendaprado.com/es/impresion-a-la-carta/1515-la-familia-de-felipe-iv-o-las-meninas-290121.html',
    titleEs: 'Las Meninas · Reproducción a la carta',
    titleEn: 'Las Meninas · Print to order',
    descriptionEs:
      'Reproducción de la obra de Velázquez. El proveedor permite elegir soporte, tamaño y acabado.',
    descriptionEn:
      'A reproduction of Velázquez’s painting. Choose the material, size and finish on the provider’s site.',
  },
];

async function seedPilot() {
  const target = new URL(process.env.DATABASE_URL ?? '');
  assert(
    process.env.NODE_ENV === 'development' &&
      ['postgres:', 'postgresql:'].includes(target.protocol) &&
      ['localhost', '127.0.0.1'].includes(target.hostname) &&
      target.pathname === '/jano_shop_browser_test',
    'Requires the isolated local jano_shop_browser_test database',
  );
  const db = new PrismaService();
  try {
    await db.$transaction(async (tx) => {
      for (const { slug, name, ...data } of offers) {
        const { destinationUrl } = data;
        assert.equal(safeShopUrl(destinationUrl), destinationUrl);
        const { hostname: domain } = new URL(destinationUrl);
        const entity = await tx.entity.findUniqueOrThrow({
          where: { slug, status: 'PUBLISHED' },
          select: { id: true },
        });
        const provider = await tx.commerceProvider.upsert({
          where: { domain },
          create: { domain, name, enabled: true },
          update: {},
        });
        const providerId = provider.id;
        const offer = await tx.commercialOffer.upsert({
          where: { providerId_destinationUrl: { providerId, destinationUrl } },
          create: { ...data, providerId, status: 'PUBLISHED' },
          update: {},
        });
        const entityId = entity.id;
        const offerId = offer.id;
        await tx.entityCommercialOffer.upsert({
          where: { entityId_offerId: { entityId, offerId } },
          create: { entityId, offerId, association: 'RELATED', status: 'PUBLISHED' },
          update: {},
        });
      }
    });
    console.log('Shop pilot available for canon and las-meninas in jano_shop_browser_test');
  } finally {
    await db.onModuleDestroy();
  }
}

seedPilot().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Shop pilot failed');
  process.exitCode = 1;
});
