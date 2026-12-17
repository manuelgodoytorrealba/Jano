import { AuthService } from '../../core/auth/auth.service';
import { Component, inject, input, linkedSignal, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CommerceApi, hosted, record, type Kind, type Offer } from '../../core/api/commerce.api';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/i18n.pipe';

@Component({
  selector: 'app-offer',
  imports: [RouterLink, TranslatePipe],
  template: `
    @let o = offer();
    <section [class.inline]="o.owned || o.activeUntil">
      @if (o.owned || o.activeUntil) {
        <h3>
          {{ (o.owned ? 'shop.owned' : 'shop.included') | t }} · {{ 'shop.issue' | t }}
          {{ o.versionId }}
        </h3>
        <a routerLink="/membership">{{ 'shop.library' | t }} ↗</a>
      }
      @if (!o.owned) {
        @if (o.versionId !== null) {
          <fieldset [disabled]="busy() || !o.enabled">
            <legend>{{ 'shop.choose' | t }}</legend>
            <label class="choice">
              <input
                type="radio"
                name="access"
                value="edition"
                [checked]="kind() === 'edition'"
                (change)="kind.set('edition')"
              />
              <span>
                <strong
                  >{{ 'shop.buy' | t }} <b>{{ o.purchaseCents / 100 }} €</b></strong
                >
                {{ 'shop.singleText' | t }}
              </span>
            </label>
            @if (!o.activeUntil) {
              <label class="choice">
                <input
                  type="radio"
                  name="access"
                  value="membership"
                  [checked]="kind() === 'membership'"
                  (change)="kind.set('membership')"
                />
                <span>
                  <strong
                    >{{ 'shop.join' | t }}
                    <b>{{ o.monthlyCents / 100 }} €{{ 'shop.month' | t }}</b></strong
                  >
                  {{ 'shop.memberText' | t }}
                </span>
              </label>
            }
          </fieldset>
        }
        @if (!o.enabled) {
          <p>{{ 'shop.closed' | t }}</p>
        } @else if (o.sandbox) {
          <small>{{ 'shop.test' | t }}</small>
        }
        @if (!o.authenticated) {
          <a class="action" routerLink="/login" [queryParams]="{ redirectTo: destination() }"
            >{{ 'shop.login' | t }} →</a
          >
        } @else if (o.enabled) {
          @if (!auth.currentUser?.emailVerifiedAt) {
            <p>{{ 'shop.verify' | t }}</p>
            <button class="action" [disabled]="sent()" (click)="verify()">
              {{ (sent() ? 'shop.sent' : 'shop.resend') | t }}
            </button>
            <a [href]="destination()">{{ 'shop.refresh' | t }}</a>
          } @else if (kind(); as selection) {
            <a [href]="o.legal || '/jano#legal'" target="_blank" rel="noopener noreferrer"
              >{{ 'shop.terms' | t }} ↗</a
            >
            <label>
              <input
                type="checkbox"
                [checked]="agreed()"
                [disabled]="busy()"
                (change)="agreed.set($any($event.target).checked)"
              />
              {{ 'shop.agree' | t }}
            </label>
            <label>
              <input
                type="checkbox"
                [checked]="immediate()"
                [disabled]="busy()"
                (change)="immediate.set($any($event.target).checked)"
              />
              {{ (selection === 'edition' ? 'shop.requestEdition' : 'shop.requestMembership') | t }}
            </label>
            <button
              class="action"
              [disabled]="!agreed() || !immediate() || busy()"
              (click)="start()"
            >
              @if (selection === 'edition') {
                {{ 'shop.buy' | t }} · {{ o.purchaseCents / 100 }} €
              } @else {
                {{ 'shop.join' | t }} · {{ o.monthlyCents / 100 }} €{{ 'shop.month' | t }}
              }
            </button>
          }
          @if (error()) {
            <p role="alert">
              {{ 'shop.error' | t }} <a routerLink="/membership">{{ 'shop.library' | t }}</a>
            </p>
          }
        }
      }
    </section>
  `,
  styles: `
    :host {
      display: block;
      scroll-margin: 8rem 0;
    }
    section {
      color: var(--color-text);
      font: 400 0.88rem/1.5 var(--font-sans);
    }
    .inline {
      border-block: 1px solid var(--color-border-strong);
      padding: 1.75rem 0;
      margin-top: 2rem;
    }
    h3,
    legend {
      font-weight: 550;
      font-size: 1rem;
      margin: 0;
      padding: 0;
    }
    fieldset {
      border: 0;
      padding: 0;
      margin: 0;
      min-width: 0;
    }
    a {
      display: block;
      margin-top: 0.75rem;
      color: inherit;
      text-underline-offset: 0.25em;
    }
    label {
      display: flex;
      align-items: flex-start;
      gap: 0.7rem;
      margin-top: 0.65rem;
      color: var(--color-text-soft);
      cursor: pointer;
    }
    input {
      flex-shrink: 0;
      width: 1rem;
      height: 1rem;
      margin: 0.22em 0;
      accent-color: var(--color-text);
    }
    .choice {
      padding: 0.85rem;
      border: 1px solid var(--color-border-strong);
      border-radius: 13px;
    }
    .choice:has(:checked),
    .choice:hover {
      border-color: var(--color-text);
      background: var(--color-surface-muted);
    }
    fieldset:disabled label {
      cursor: default;
    }
    span {
      flex: 1;
    }
    strong {
      display: flex;
      justify-content: space-between;
      gap: 0.4rem;
      flex-wrap: wrap;
      font-size: 1rem;
      color: var(--color-text);
      margin-bottom: 0.28rem;
    }
    strong,
    b {
      font-weight: 600;
    }
    b {
      white-space: nowrap;
    }
    small {
      display: block;
      font-size: 0.79rem;
      text-align: center;
      margin-top: 0.85rem;
      color: var(--color-text-muted);
    }
    .action {
      width: 100%;
      box-sizing: border-box;
      text-align: center;
      text-decoration: none;
      border: none;
      border-radius: 999px;
      padding: 0.85rem;
      cursor: pointer;
      background: var(--color-text);
      color: var(--color-bg);
      margin-top: 0.85rem;
      font: 550 0.94rem/1.4 var(--font-sans);
    }
    button:disabled {
      opacity: 0.55;
      cursor: default;
    }
  `,
})
export class OfferComponent {
  readonly offer = input.required<Offer>();
  readonly publicationId = input<string>();
  private readonly route = inject(ActivatedRoute);
  readonly router = inject(Router);
  readonly i18n = inject(I18nService);
  private api = inject(CommerceApi);
  readonly auth = inject(AuthService);
  readonly sent = signal(false);
  verify() {
    this.auth
      .resendVerification(this.destination())
      .subscribe({ next: () => this.sent.set(true), error: () => this.error.set(true) });
  }
  readonly busy = signal(false);
  readonly error = signal(false);
  readonly kind = linkedSignal<Kind | null>(() => {
    if (this.offer().versionId === null) return 'membership';
    if (this.offer().activeUntil) return 'edition';
    const selected = this.route.snapshot.queryParamMap.get('access');
    return selected === 'edition' || selected === 'membership' ? selected : null;
  });
  destination() {
    const id = this.publicationId();
    if (!id) return this.router.url;
    const params = this.route.snapshot.queryParamMap;
    return this.router.serializeUrl(
      this.router.createUrlTree(['/research', id], {
        queryParams: {
          lang: params.get('lang'),
          chapter: params.get('chapter'),
          access: this.kind(),
        },
      }),
    );
  }
  readonly agreed = linkedSignal({
    source: () => [this.offer(), this.kind()],
    computation: () => false,
  });
  readonly immediate = linkedSignal({
    source: () => [this.offer(), this.kind()],
    computation: () => false,
  });
  start() {
    const kind = this.kind();
    if (!kind || this.busy() || !this.agreed() || !this.immediate()) return;
    record(kind);
    this.busy.set(true);
    this.error.set(false);
    this.api
      .checkout(
        kind,
        this.offer().versionId,
        this.i18n.locale(),
        this.offer().terms,
        this.agreed(),
        this.immediate(),
      )
      .subscribe({
        next: (r) => hosted(r.url),
        error: () => {
          this.busy.set(false);
          this.error.set(true);
        },
      });
  }
}
