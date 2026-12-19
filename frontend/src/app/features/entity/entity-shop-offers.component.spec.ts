import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { I18nService } from '../../core/i18n/i18n.service';
import { EntityShopOffersComponent } from './entity-shop-offers.component';

describe('entity shop presentation', () => {
  it.each(['es', 'en'])('shares the presentation with a non-navigable preview (%s)', (locale) => {
    TestBed.configureTestingModule({
      imports: [EntityShopOffersComponent],
      providers: [
        { provide: I18nService, useValue: { t: (key: string) => key, locale: () => locale } },
      ],
    });
    const fixture = TestBed.createComponent(EntityShopOffersComponent);
    fixture.componentRef.setInput('offers', [
      {
        id: '1',
        titleEs: 'Libro',
        titleEn: 'Book',
        descriptionEs: 'Descripción',
        descriptionEn: 'Description',
        category: 'BOOK',
        provider: 'Museum',
        url: 'https://example.test/book',
        affiliate: true,
        imageUrl: null,
        price: '5.00',
        currency: 'EUR',
        priceVerifiedAt: '2026-01-01',
      },
    ]);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    const link = host.querySelector('a')!;
    expect(link.rel).toContain('sponsored');
    expect(link.rel).toContain('noopener');
    expect(host.textContent).toContain(locale === 'es' ? 'Libro' : 'Book');
    expect(host.textContent).toContain('entityShop.disclosure');
    const publicText = host.textContent?.replace(/\s+/g, ' ').trim();
    fixture.componentRef.setInput('preview', true);
    fixture.detectChanges();
    expect(host.querySelector('a')).toBeNull();
    expect(host.textContent?.replace(/\s+/g, ' ').trim()).toBe(publicText);
  });
  it('hides an image that fails to load', () => {
    TestBed.configureTestingModule({
      imports: [EntityShopOffersComponent],
      providers: [
        { provide: I18nService, useValue: { t: (key: string) => key, locale: () => 'en' } },
      ],
    });
    const fixture = TestBed.createComponent(EntityShopOffersComponent);
    fixture.componentRef.setInput('offers', [
      { id: '1', imageUrl: 'https://example.test/missing', url: '', category: 'OTHER' },
    ]);
    fixture.detectChanges();
    const image = fixture.nativeElement.querySelector('img') as HTMLImageElement;
    image.dispatchEvent(new Event('error'));
    expect(image.hidden).toBe(true);
    image.dispatchEvent(new Event('load'));
    expect(image.hidden).toBe(false);
  });
});
