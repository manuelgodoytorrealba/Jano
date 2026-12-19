import { EntityShopOffersComponent } from '../entity/entity-shop-offers.component';
import { EntityShopOffer } from '../../core/api/entities.models';
import { I18nService } from '../../core/i18n/i18n.service';
import { DOCUMENT } from '@angular/common';
import { Component, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { apiUrl } from '../../core/api/api-base';

type Provider = { id: string; name: string; domain: string; enabled: boolean };
type Association = {
  entityId: string;
  offerId: string;
  association: string;
  sortOrder: number;
  status: string;
  relevanceNote: string | null;
  entity: { title: string; slug: string };
};
type Offer = {
  id: string;
  titleEs: string;
  titleEn: string;
  descriptionEs: string | null;
  descriptionEn: string | null;
  category: string;
  providerId: string;
  destinationUrl: string;
  affiliateUrl: string | null;
  imageUrl: string | null;
  externalId: string | null;
  price: string | null;
  currency: string | null;
  priceVerifiedAt: string | null;
  lastVerifiedAt: string | null;
  expiresAt: string | null;
  status: string;
  entities: Association[];
};
const headers = { 'X-Jano-Request': '1' };
@Component({
  selector: 'app-entity-shop-admin',
  imports: [FormsModule, EntityShopOffersComponent],
  styleUrl: './commerce.scss',
  styles: `
    details {
      padding: 1rem 0;
      border-bottom: 1px solid var(--color-border-strong);
    }
    summary {
      font-size: 1.15rem;
    }
    form {
      display: flex;
      flex-wrap: wrap;
      gap: 1rem;
      align-items: end;
      margin: 1rem 0;
    }
    label {
      display: grid;
      gap: 0.3rem;
      max-width: 100%;
    }
    select {
      background: var(--color-surface-solid);
      color: inherit;
      padding: 0.6rem;
      border: 1px solid var(--color-border-strong);
    }
  `,
  template: ` <section>
    <h2>{{ i18n.t('entityShopAdmin.heading') }}</h2>
    @if (error) {
      <p role="alert">{{ i18n.t(error) }}</p>
    }
    <details>
      <summary>{{ i18n.t('entityShopAdmin.providers') }}</summary>
      @for (p of providers; track p.id) {
        <p>
          <button type="button" (click)="provider = { ...p }">{{ p.name }}</button> ·
          {{ p.domain }} ·
          {{ i18n.t(p.enabled ? 'entityShopAdmin.enabled' : 'entityShopAdmin.disabled') }}
        </p>
      }
      @if (!providers.length) {
        <p>{{ i18n.t('entityShopAdmin.noProviders') }}</p>
      }
      <form #providerForm="ngForm" (ngSubmit)="saveProvider()">
        <label
          >{{ i18n.t('entityShopAdmin.name')
          }}<input name="name" [(ngModel)]="provider.name" required
        /></label>
        <label
          >{{ i18n.t('entityShopAdmin.domain')
          }}<input name="domain" [(ngModel)]="provider.domain" required
        /></label>
        <label
          >{{ i18n.t('entityShopAdmin.enabled')
          }}<input type="checkbox" name="enabled" [(ngModel)]="provider.enabled"
        /></label>
        <button [disabled]="providerForm.invalid">
          {{ i18n.t('entityShopAdmin.saveProvider') }}
        </button>
        <button type="button" (click)="newProvider()">
          {{ i18n.t('entityShopAdmin.newProvider') }}
        </button>
      </form>
    </details>
    <details>
      <summary>{{ i18n.t('entityShopAdmin.offers') }}</summary>
      <form (ngSubmit)="loadOffers()">
        <label>{{ i18n.t('entityShopAdmin.search') }}<input name="q" [(ngModel)]="query" /></label
        ><button>{{ i18n.t('entityShopAdmin.search') }}</button>
      </form>
      @for (o of offers; track o.id) {
        <p>
          <button type="button" (click)="edit(o)">
            {{ i18n.locale() === 'es' ? o.titleEs : o.titleEn }}
          </button>
          ·
          {{ i18n.t('entityShopAdmin.state.' + o.status) }}
        </p>
      }
      @if (!offers.length) {
        <p>{{ i18n.t('entityShopAdmin.noOffers') }}</p>
      }
      <form #offerForm="ngForm" (ngSubmit)="saveOffer()">
        <label
          >{{ i18n.t('entityShopAdmin.titleEs')
          }}<input name="titleEs" [(ngModel)]="offer.titleEs" required
        /></label>
        <label
          >{{ i18n.t('entityShopAdmin.titleEn')
          }}<input name="titleEn" [(ngModel)]="offer.titleEn" required
        /></label>
        <label
          >{{ i18n.t('entityShopAdmin.descriptionEs')
          }}<input name="descriptionEs" [(ngModel)]="offer.descriptionEs"
        /></label>
        <label
          >{{ i18n.t('entityShopAdmin.descriptionEn')
          }}<input name="descriptionEn" [(ngModel)]="offer.descriptionEn"
        /></label>
        <label
          >{{ i18n.t('entityShopAdmin.provider')
          }}<select name="providerId" [(ngModel)]="offer.providerId" required>
            <option value="">—</option>
            @for (p of providers; track p.id) {
              <option [value]="p.id">{{ p.name }}</option>
            }
          </select></label
        >
        <label
          >{{ i18n.t('entityShopAdmin.category')
          }}<select name="category" [(ngModel)]="offer.category">
            @for (c of categories; track c) {
              <option [value]="c">{{ i18n.t('entityShop.category.' + c) }}</option>
            }
          </select></label
        >
        <label
          >{{ i18n.t('entityShopAdmin.destination')
          }}<input name="destinationUrl" type="url" [(ngModel)]="offer.destinationUrl" required
        /></label>
        <label
          >{{ i18n.t('entityShopAdmin.affiliateUrl')
          }}<input name="affiliateUrl" type="url" [(ngModel)]="offer.affiliateUrl"
        /></label>
        <label
          >{{ i18n.t('entityShopAdmin.imageUrl')
          }}<input name="imageUrl" type="url" [(ngModel)]="offer.imageUrl"
        /></label>
        <label
          >{{ i18n.t('entityShopAdmin.externalId')
          }}<input name="externalId" [(ngModel)]="offer.externalId"
        /></label>
        <label
          >{{ i18n.t('entityShopAdmin.price')
          }}<input name="price" type="number" min="0" step="0.01" [(ngModel)]="offer.price"
        /></label>
        <label
          >{{ i18n.t('entityShopAdmin.currency')
          }}<input name="currency" [(ngModel)]="offer.currency"
        /></label>
        <label
          >{{ i18n.t('entityShopAdmin.priceVerified')
          }}<input name="priceVerifiedAt" type="date" [(ngModel)]="offer.priceVerifiedAt"
        /></label>
        <label
          >{{ i18n.t('entityShopAdmin.expires')
          }}<input name="expiresAt" type="date" [(ngModel)]="offer.expiresAt"
        /></label>
        <label
          >{{ i18n.t('entityShopAdmin.status')
          }}<select name="status" [(ngModel)]="offer.status">
            @for (s of states; track s) {
              <option [value]="s">{{ i18n.t('entityShopAdmin.state.' + s) }}</option>
            }
          </select></label
        >
        <button [disabled]="offerForm.invalid">{{ i18n.t('entityShopAdmin.saveOffer') }}</button
        ><button type="button" (click)="newOffer()">
          {{ i18n.t('entityShopAdmin.newOffer') }}
        </button>
      </form>
      @if (selectedId) {
        <h3>{{ i18n.t('entityShopAdmin.associations') }}</h3>
        <form (ngSubmit)="searchEntities()">
          <label
            >{{ i18n.t('entityShopAdmin.searchEntity')
            }}<input name="entityQuery" [(ngModel)]="entityQuery" /></label
          ><button>{{ i18n.t('entityShopAdmin.search') }}</button>
        </form>
        @for (entity of entityResults; track entity.id) {
          <p>
            <button type="button" (click)="association.entityId = entity.id">
              {{ entity.title }}
            </button>
            · {{ entity.slug }}
          </p>
        }
        @for (a of associations; track a.entityId) {
          <p>
            {{ a.entity.title }} · {{ i18n.t('entityShopAdmin.state.' + a.status) }} ·
            {{ a.sortOrder }}
            <button type="button" (click)="editAssociation(a)">
              {{ i18n.t('entityShopAdmin.edit') }}
            </button>
            <button type="button" (click)="remove(a)">
              {{ i18n.t('entityShopAdmin.remove') }}
            </button>
          </p>
        }
        @if (!associations.length) {
          <p>{{ i18n.t('entityShopAdmin.noAssociations') }}</p>
        }
        <form #associationForm="ngForm" (ngSubmit)="associate()">
          <label
            >{{ i18n.t('entityShopAdmin.entityId')
            }}<input name="entityId" [(ngModel)]="association.entityId" required
          /></label>
          <label
            >{{ i18n.t('entityShopAdmin.associationType')
            }}<input name="association" [(ngModel)]="association.association" required
          /></label>
          <label
            >{{ i18n.t('entityShopAdmin.sortOrder')
            }}<input
              type="number"
              min="0"
              name="sortOrder"
              [(ngModel)]="association.sortOrder"
              required
          /></label>
          <label
            >{{ i18n.t('entityShopAdmin.status')
            }}<select name="status" [(ngModel)]="association.status">
              @for (s of states; track s) {
                <option [value]="s">{{ i18n.t('entityShopAdmin.state.' + s) }}</option>
              }
            </select></label
          >
          <label
            >{{ i18n.t('entityShopAdmin.relevance')
            }}<input name="relevanceNote" [(ngModel)]="association.relevanceNote"
          /></label>
          <button [disabled]="associationForm.invalid">
            {{ i18n.t('entityShopAdmin.saveAssociation') }}
          </button>
        </form>
        <h3>{{ i18n.t('entityShopAdmin.preview') }}</h3>
        <app-entity-shop-offers [offers]="previewOffers" [preview]="true" />
      }
    </details>
  </section>`,
})
export class EntityShopAdminComponent {
  private http = inject(HttpClient);
  private document = inject(DOCUMENT);
  readonly i18n = inject(I18nService);
  get previewOffers(): EntityShopOffer[] {
    const o = this.offer;
    return [
      {
        id: this.selectedId || 'preview',
        titleEs: o.titleEs,
        titleEn: o.titleEn,
        descriptionEs: o.descriptionEs,
        descriptionEn: o.descriptionEn,
        category: o.category,
        provider: this.providers.find((p) => p.id === o.providerId)?.name ?? '',
        url: o.affiliateUrl || o.destinationUrl,
        affiliate: !!o.affiliateUrl,
        imageUrl: this.previewImage(o.imageUrl),
        price: o.price === null ? null : String(o.price),
        currency: o.currency || null,
        priceVerifiedAt: o.priceVerifiedAt || null,
      },
    ];
  }
  private previewImage(value: string): string | null {
    try {
      const url = new URL(value);
      return url.protocol === 'https:' &&
        url.origin === this.document.location?.origin &&
        url.pathname.startsWith('/uploads/')
        ? url.href
        : null;
    } catch {
      return null;
    }
  }
  private base = '/admin/commerce/entity-shop';
  providers: Provider[] = [];
  offers: Offer[] = [];
  associations: Association[] = [];
  error = '';
  query = '';
  entityQuery = '';
  entityResults: { id: string; title: string; slug: string }[] = [];
  selectedId = '';
  readonly states = ['DRAFT', 'PUBLISHED', 'DISABLED'];
  readonly categories = [
    'BOOK',
    'ART_PRINT',
    'REPRODUCTION',
    'CATALOGUE',
    'TICKET',
    'EXPERIENCE',
    'COURSE',
    'ART_MATERIAL',
    'DESIGN_OBJECT',
    'PHOTOGRAPHIC_PRINT',
    'OTHER',
  ];
  provider = { id: '', name: '', domain: '', enabled: false };
  offer = this.emptyOffer();
  association = {
    entityId: '',
    association: 'RELATED',
    sortOrder: 0,
    status: 'DRAFT',
    relevanceNote: '',
  };
  constructor() {
    this.loadProviders();
    this.loadOffers();
  }
  emptyOffer() {
    return {
      titleEs: '',
      titleEn: '',
      descriptionEs: '',
      descriptionEn: '',
      category: 'BOOK',
      providerId: '',
      destinationUrl: '',
      affiliateUrl: '',
      imageUrl: '',
      externalId: '',
      price: null as number | null,
      currency: '',
      priceVerifiedAt: '',
      lastVerifiedAt: '',
      expiresAt: '',
      status: 'DRAFT',
    };
  }
  fail() {
    this.error = 'entityShopAdmin.error';
  }
  loadProviders() {
    this.http
      .get<Provider[]>(apiUrl(this.base + '/providers'))
      .subscribe({ next: (p) => (this.providers = p), error: () => this.fail() });
  }
  loadOffers() {
    this.http.get<Offer[]>(apiUrl(this.base + '/offers'), { params: { q: this.query } }).subscribe({
      next: (o) => {
        this.offers = o;
        this.associations = o.find((x) => x.id === this.selectedId)?.entities ?? [];
      },
      error: () => this.fail(),
    });
  }
  newProvider() {
    this.provider = { id: '', name: '', domain: '', enabled: false };
  }
  saveProvider() {
    const { id, ...body } = this.provider;
    const req = id
      ? this.http.put(apiUrl(this.base + '/providers/' + id), body, { headers })
      : this.http.post(apiUrl(this.base + '/providers'), body, { headers });
    req.subscribe({
      next: () => {
        this.error = '';
        this.loadProviders();
        this.newProvider();
      },
      error: () => this.fail(),
    });
  }
  newOffer() {
    this.selectedId = '';
    this.offer = this.emptyOffer();
    this.associations = [];
  }
  edit(o: Offer) {
    this.selectedId = o.id;
    this.associations = o.entities;
    this.offer = {
      titleEs: o.titleEs,
      titleEn: o.titleEn,
      descriptionEs: o.descriptionEs ?? '',
      descriptionEn: o.descriptionEn ?? '',
      category: o.category,
      providerId: o.providerId,
      destinationUrl: o.destinationUrl,
      affiliateUrl: o.affiliateUrl ?? '',
      imageUrl: o.imageUrl ?? '',
      externalId: o.externalId ?? '',
      price: o.price === null ? null : Number(o.price),
      currency: o.currency ?? '',
      priceVerifiedAt: o.priceVerifiedAt?.slice(0, 10) ?? '',
      lastVerifiedAt: o.lastVerifiedAt?.slice(0, 10) ?? '',
      expiresAt: o.expiresAt?.slice(0, 10) ?? '',
      status: o.status,
    };
  }
  saveOffer() {
    const o = this.offer;
    for (const value of [o.destinationUrl, o.affiliateUrl, o.imageUrl].filter(Boolean)) {
      try {
        const url = new URL(value);
        if (url.protocol !== 'https:' || url.username || url.password) throw new Error('URL');
      } catch {
        this.error = 'entityShopAdmin.urlError';
        return;
      }
    }
    const body = {
      ...o,
      descriptionEs: o.descriptionEs || null,
      descriptionEn: o.descriptionEn || null,
      affiliateUrl: o.affiliateUrl || null,
      imageUrl: o.imageUrl || null,
      externalId: o.externalId || null,
      currency: o.currency || null,
      priceVerifiedAt: o.priceVerifiedAt || null,
      lastVerifiedAt: o.lastVerifiedAt || null,
      expiresAt: o.expiresAt || null,
    };
    const req = this.selectedId
      ? this.http.put<{ id: string }>(apiUrl(this.base + '/offers/' + this.selectedId), body, {
          headers,
        })
      : this.http.post<{ id: string }>(apiUrl(this.base + '/offers'), body, { headers });
    req.subscribe({
      next: (r) => {
        this.error = '';
        this.selectedId = r.id;
        this.loadOffers();
      },
      error: () => this.fail(),
    });
  }
  searchEntities() {
    this.http
      .get<{ id: string; title: string; slug: string }[]>(apiUrl(this.base + '/entities'), {
        params: { q: this.entityQuery },
      })
      .subscribe({ next: (rows) => (this.entityResults = rows), error: () => this.fail() });
  }
  editAssociation(a: Association) {
    this.association = {
      entityId: a.entityId,
      association: a.association,
      sortOrder: a.sortOrder,
      status: a.status,
      relevanceNote: a.relevanceNote ?? '',
    };
  }
  associate() {
    this.http
      .put(
        apiUrl(this.base + '/associations'),
        {
          ...this.association,
          offerId: this.selectedId,
          relevanceNote: this.association.relevanceNote || null,
        },
        { headers },
      )
      .subscribe({
        next: () => {
          this.error = '';
          this.loadOffers();
        },
        error: () => this.fail(),
      });
  }
  remove(a: Association) {
    this.http
      .delete(
        apiUrl(
          this.base +
            '/associations/' +
            encodeURIComponent(a.entityId) +
            '/' +
            encodeURIComponent(a.offerId),
        ),
        { headers },
      )
      .subscribe({ next: () => this.loadOffers(), error: () => this.fail() });
  }
}
