import { ChangeDetectionStrategy, Component, Input, inject } from '@angular/core';
import { EntityShopOffer } from '../../core/api/entities.models';
import { I18nService } from '../../core/i18n/i18n.service';

@Component({
  selector: 'app-entity-shop-offers',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (hasAffiliates) {
      <p>{{ i18n.t('entityShop.disclosure') }}</p>
    }
    @for (offer of offers; track offer.id) {
      <article class="entity-shop-offer">
        @if (offer.imageUrl && safeUrl(offer.imageUrl)) {
          <img
            [src]="offer.imageUrl"
            alt=""
            loading="lazy"
            (error)="setImageVisibility($event, false)"
            (load)="setImageVisibility($event, true)"
          />
        }
        <div>
          <small>{{ category(offer.category) }} · {{ offer.provider }}</small>
          <h3>{{ i18n.locale() === 'es' ? offer.titleEs : offer.titleEn }}</h3>
          <p>{{ i18n.locale() === 'es' ? offer.descriptionEs : offer.descriptionEn }}</p>
          @if (offer.price && offer.currency && offer.priceVerifiedAt) {
            <p>{{ offer.price }} {{ offer.currency }}</p>
          }
          @if (safeUrl(offer.url)) {
            @if (preview) {
              <span>{{ i18n.t('entityShop.action.' + action(offer.category)) }} ↗</span>
            } @else {
              <a
                [href]="offer.url"
                target="_blank"
                [attr.rel]="
                  offer.affiliate ? 'sponsored nofollow noopener noreferrer' : 'noopener noreferrer'
                "
                >{{ i18n.t('entityShop.action.' + action(offer.category)) }}
                <span aria-hidden="true">↗</span></a
              >
            }
          }
        </div>
      </article>
    }
  `,
  styles: `
    .entity-shop-offer {
      display: flex;
      gap: 1rem;
      padding: 1.25rem 0;
      border-bottom: 1px solid var(--color-border);
    }
    img {
      width: 72px;
      height: 88px;
      object-fit: cover;
    }
    h3,
    p {
      margin: 0 0 0.45rem;
    }
    small {
      color: var(--color-text-soft);
    }
    a {
      color: inherit;
      text-underline-offset: 0.25em;
    }
  `,
})
export class EntityShopOffersComponent {
  @Input() offers: EntityShopOffer[] = [];
  @Input() preview = false;
  readonly i18n = inject(I18nService);
  setImageVisibility(event: Event, visible: boolean): void {
    (event.target as HTMLImageElement).hidden = !visible;
  }
  get hasAffiliates() {
    return this.offers.some((offer) => offer.affiliate);
  }
  safeUrl(value: string): boolean {
    try {
      const url = new URL(value);
      return url.protocol === 'https:' && !url.username && !url.password;
    } catch {
      return false;
    }
  }
  category(value: string): string {
    const translated = this.i18n.t('entityShop.category.' + value);
    return translated.startsWith('[') ? this.i18n.t('entityShop.category.OTHER') : translated;
  }
  action(value: string): string {
    return (
      (
        {
          BOOK: 'book',
          CATALOGUE: 'book',
          ART_PRINT: 'print',
          PHOTOGRAPHIC_PRINT: 'print',
          REPRODUCTION: 'reproduction',
          TICKET: 'ticket',
          EXPERIENCE: 'experience',
        } as Record<string, string>
      )[value] ?? 'product'
    );
  }
}
