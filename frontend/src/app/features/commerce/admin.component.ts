import { EntityShopAdminComponent } from './entity-shop-admin.component';
import { Component, inject, signal, afterNextRender } from '@angular/core';
import { DatePipe, KeyValuePipe, PercentPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CommerceApi, type Affiliate, type Report } from '../../core/api/commerce.api';
import { TranslatePipe } from '../../core/i18n/i18n.pipe';

@Component({
  imports: [
    DatePipe,
    KeyValuePipe,
    PercentPipe,
    FormsModule,
    TranslatePipe,
    EntityShopAdminComponent,
  ],
  styleUrl: './commerce.scss',
  styles: `
    .metrics {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr));
      gap: 1.5rem;
      margin-top: 2rem;
    }
    .metrics strong {
      display: block;
      font: 500 1.65rem var(--font-sans);
    }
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
    }
    label {
      display: grid;
      gap: 0.3rem;
      max-width: 100%;
    }
  `,
  template: ` <div class="sheet">
    <small>JANO / Studio</small>
    <h1>{{ 'shop.admin' | t }}</h1>
    @if (error()) {
      <p role="alert">{{ 'shop.error' | t }}</p>
    }
    <app-entity-shop-admin />
    @if (report(); as r) {
      <p>
        {{ r.realm }} · Stripe {{ r.enabled ? '✓' : '—' }} ·
        {{ (r.sales ? 'shop.sales' : 'shop.closed') | t }}
      </p>
      <button (click)="load()">{{ 'shop.refresh' | t }}</button>
      <div class="metrics">
        @for (item of r.totals | keyvalue; track item.key) {
          <div>
            {{ 'shop.' + item.key | t
            }}<strong>
              @if (item.value === null) {
                —
              } @else if (item.key === 'conversion') {
                {{ item.value | percent: '1.0-2' }}
              } @else if (money.includes(item.key)) {
                {{ item.value / 100 }} €
              } @else {
                {{ item.value }}
              }
            </strong>
          </div>
        }
      </div>
      <section>
        <h2>{{ 'shop.products' | t }}</h2>
        <p>
          {{ 'shop.single' | t }} · {{ r.prices.purchaseCents / 100 }} € · {{ r.products[0] || '—'
          }}<br />JANO Membership · {{ r.prices.monthlyCents / 100 }} €{{ 'shop.month' | t }} ·
          {{ r.products[1] || '—' }}
        </p>
        <p>{{ r.included.join(' · ') }}</p>
        <details>
          <summary>{{ 'shop.customers' | t }} · {{ r.customers.length }}</summary>
          @for (c of r.customers; track c.id) {
            <p>{{ c.createdAt | date: 'dd/MM/yyyy' }} · {{ c.id }} · {{ c.stripeId }}</p>
          }
        </details>
        <details>
          <summary>{{ 'shop.history' | t }} · {{ r.orders.length }}</summary>
          @for (o of r.orders; track o.id) {
            <article>
              <h3>{{ o.kind === 'membership' ? 'JANO Membership' : o.version?.title }}</h3>
              <p>
                {{ o.customerId }} · {{ o.amount / 100 }} € · {{ 'shop.' + o.state | t }}
                @if (o.cancelling) {
                  · {{ 'shop.cancelled' | t }}
                }
              </p>
              <p>
                {{ o.id }} · {{ o.syncedAt | date: 'dd/MM/yyyy HH:mm:ss' }}
                @if (o.syncFailed) {
                  · {{ 'shop.syncError' | t }}
                }
              </p>
              @for (p of o.payments; track $index) {
                <p>
                  {{ p.gross / 100 }} € · {{ 'shop.refunded' | t }} {{ p.refunded / 100 }} €
                  @if (p.disputed) {
                    · {{ 'shop.disputed' | t }}
                  }
                </p>
              }
              <button [disabled]="!r.enabled" (click)="sync(o.id)">{{ 'shop.sync' | t }}</button>
            </article>
          }
        </details>
        <details>
          <summary>
            Webhooks · {{ r.events.length }} / {{ 'shop.mailErrors' | t }} · {{ r.failedMail }}
          </summary>
          @for (e of r.events; track e.id) {
            <p>
              {{ e.receivedAt | date: 'dd/MM/yyyy HH:mm' }} · {{ e.type }} · {{ e.id }} ·
              {{ e.attempts }} · {{ e.error || (e.processedAt ? '✓' : '…') }}
            </p>
          }
        </details>
        <details>
          <summary>{{ 'shop.funnel' | t }}</summary>
          @for (m of r.metrics; track m.name) {
            <p>{{ m.name }} · {{ m._count }}</p>
          }
        </details>
      </section>
      <section>
        <h2>{{ 'shop.affiliate' | t }}</h2>
        @for (link of r.links; track link.slug) {
          <p>
            <button (click)="edit(link)">{{ link.slug }}</button> · {{ link.enabled ? '✓' : '—' }} ·
            {{ link.expiresAt | date: 'dd/MM/yyyy' }}
          </p>
        }
        <p>{{ 'shop.independent' | t }}</p>
        <form #form="ngForm" (ngSubmit)="save()">
          <label>Slug<input name="slug" required [(ngModel)]="draft.slug" /></label>
          <label>ES<input name="es" required [(ngModel)]="draft.es" /></label>
          <label>EN<input name="en" required [(ngModel)]="draft.en" /></label>
          <label>URL<input name="url" required type="url" [(ngModel)]="draft.url" /></label>
          <label
            >{{ 'shop.expires' | t
            }}<input name="date" type="date" required [(ngModel)]="draft.expiresAt"
          /></label>
          <label
            >{{ 'shop.enable' | t
            }}<input name="enabled" type="checkbox" [(ngModel)]="draft.enabled"
          /></label>
          <button [disabled]="form.invalid">{{ 'shop.save' | t }}</button>
        </form>
      </section>
    }
  </div>`,
})
export class CommerceAdminComponent {
  private api = inject(CommerceApi);
  readonly report = signal<Report | null>(null);
  readonly error = signal(false);
  readonly money = ['gross', 'fees', 'refunded', 'net', 'mrr', 'tax'];
  draft: Affiliate = { slug: '', es: '', en: '', url: '', enabled: false, expiresAt: '' };
  constructor() {
    afterNextRender(() => this.load());
  }
  load() {
    this.error.set(false);
    this.api
      .report()
      .subscribe({ next: (r) => this.report.set(r), error: () => this.error.set(true) });
  }
  sync(id: string) {
    this.api.sync(id).subscribe({ next: () => this.load(), error: () => this.error.set(true) });
  }
  edit(link: Affiliate) {
    this.draft = { ...link, expiresAt: link.expiresAt.slice(0, 10) };
  }
  save() {
    this.api
      .affiliate(this.draft)
      .subscribe({ next: () => this.load(), error: () => this.error.set(true) });
  }
}
