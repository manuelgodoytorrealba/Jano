import { EntityShopController, safeShopImageUrl, safeShopUrl } from './entity-shop.controller';
import { PrismaService } from '../prisma/prisma.service';

describe('entity shop public boundary', () => {
  const findMany = jest.fn();
  const controller = new EntityShopController({
    entityCommercialOffer: { findMany },
  } as unknown as PrismaService);
  const original = process.env.ENTITY_SHOP_ENABLED;

  afterEach(() => {
    if (original === undefined) delete process.env.ENTITY_SHOP_ENABLED;
    else process.env.ENTITY_SHOP_ENABLED = original;
    findMany.mockReset();
  });

  it('does not query or expose offers when disabled', async () => {
    delete process.env.ENTITY_SHOP_ENABLED;
    expect(await controller.offers('test')).toEqual([]);
    expect(findMany).not.toHaveBeenCalled();
  });

  it('rejects unsafe URLs', () => {
    expect(safeShopUrl('javascript:alert(1)')).toBeNull();
    expect(safeShopUrl('https://user:pass@example.com/')).toBeNull();
    expect(safeShopUrl('http://example.com/')).toBeNull();
    expect(safeShopUrl('https://example.com/')).toBe('https://example.com/');
  });

  it('only serves images from the local uploads origin', () => {
    const originalSite = process.env.APP_PUBLIC_URL;
    process.env.APP_PUBLIC_URL = 'https://jano.example';
    try {
      expect(safeShopImageUrl('https://provider.example/image.jpg')).toBeNull();
      expect(safeShopImageUrl('https://jano.example/uploads/image.jpg')).toBe(
        'https://jano.example/uploads/image.jpg',
      );
      expect(safeShopImageUrl('https://jano.example/other/image.jpg')).toBeNull();
      expect(safeShopImageUrl('https://jano.example/uploads/research/private.jpg')).toBeNull();
      expect(safeShopImageUrl('https://jano.example/uploads/%72esearch/private.jpg')).toBeNull();
      expect(safeShopImageUrl('https://jano.example/uploads/%252e%252e/image.jpg')).toBeNull();
    } finally {
      if (originalSite === undefined) delete process.env.APP_PUBLIC_URL;
      else process.env.APP_PUBLIC_URL = originalSite;
    }
  });

  it('filters published associations, offers and providers and excludes invalid destinations', async () => {
    process.env.ENTITY_SHOP_ENABLED = 'true';
    findMany.mockResolvedValue([{ offer: { destinationUrl: 'javascript:alert(1)' } }]);
    expect(await controller.offers('test')).toEqual([]);
    expect(findMany.mock.calls[0][0].where).toMatchObject({
      entity: { slug: 'test', status: 'PUBLISHED' },
      status: 'PUBLISHED',
      offer: { status: 'PUBLISHED', provider: { enabled: true } },
    });
  });

  it('uses a strict expiration boundary', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-12-19T12:00:00.000Z'));
    try {
      process.env.ENTITY_SHOP_ENABLED = 'true';
      findMany.mockResolvedValue([]);
      await controller.offers('test');
      expect(findMany.mock.calls[0][0].where.offer.OR).toEqual([
        { expiresAt: null },
        { expiresAt: { gt: new Date('2026-12-19T12:00:00.000Z') } },
      ]);
    } finally {
      jest.useRealTimers();
    }
  });
});
