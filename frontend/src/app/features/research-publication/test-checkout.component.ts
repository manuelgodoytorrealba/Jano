import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  Output,
  inject,
  signal,
  DestroyRef,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { I18nService } from '../../core/i18n/i18n.service';
import { ResearchApi } from '../../core/api/research.api';
import type { TestAccess, TestCheckoutAction } from '../../core/api/research.models';

@Component({
  selector: 'app-test-checkout',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <section [attr.aria-busy]="busy()">
      <h3>{{ t('pilot.title') }}</h3>
      <p>{{ t('pilot.test') }}</p>
      @if (access.descriptionKey && !access.activeUntil && !access.ownedVersion) {
        <p>{{ t(access.descriptionKey) }}</p>
      }
      @if (access.ownedVersion) {
        <p class="status">{{ t('pilot.owned') }}</p>
      }
      @if (access.activeUntil) {
        <p class="status">{{ t('pilot.active') }} {{ endDate(access.activeUntil) }}</p>
        <p>{{ t('pilot.cancelHint') }}</p>
      }
      @if (!access.activeUntil && !access.ownedVersion) {
        <p>{{ t('pilot.keep') }}</p>
      }
      @if (!access.activeUntil) {
        <p>{{ t('pilot.all') }}</p>
      }
      @if (error()) {
        <p role="alert">{{ t('pilot.error') }}</p>
      }
      @if (access.authenticated) {
        <div>
          @if (access.activeUntil) {
            <button type="button" [disabled]="busy()" (click)="checkout('cancel')">
              {{ t('pilot.cancel') }}
            </button>
          } @else {
            @if (!access.ownedVersion) {
              <button type="button" [disabled]="busy()" (click)="checkout('purchase')">
                {{ t('pilot.buy') }} · {{ price(access.purchaseCents) }}
              </button>
            }
            <button type="button" [disabled]="busy()" (click)="checkout('subscribe')">
              {{ t('pilot.subscribe') }} · {{ price(access.monthlyCents) }}{{ t('pilot.month') }}
            </button>
          }
        </div>
      } @else {
        <p>
          {{ t('pilot.buy') }} · {{ price(access.purchaseCents) }} &nbsp; / &nbsp;
          {{ t('pilot.subscribe') }} · {{ price(access.monthlyCents) }}{{ t('pilot.month') }}
        </p>
        <a routerLink="/login" [queryParams]="{ redirectTo: router.url }"
          >{{ t('pilot.login') }} →</a
        >
      }
    </section>
  `,
  styles: `
    :host {
      display: block;
      max-width: 68ch;
    }
    section {
      margin: 1.75rem 0;
      padding: 1.35rem 0;
      border-block: 1px solid var(--color-border);
      line-height: 1.55;
    }
    h3 {
      margin: 0 0 0.85rem;
      font-size: 1.12rem;
      font-weight: 600;
    }
    p {
      margin: 0.5rem 0;
      font-size: 0.96rem;
    }
    p:first-of-type {
      color: var(--color-text-soft);
    }
    .status {
      font-weight: 600;
    }
    div {
      display: flex;
      gap: 0.75rem;
      flex-wrap: wrap;
      margin-top: 1.2rem;
    }
    button,
    a {
      display: inline-block;
      font: inherit;
      font-weight: 500;
      cursor: pointer;
      background: transparent;
      color: inherit;
      border: 1px solid var(--research-border, var(--color-border));
      border-radius: 1.5rem;
      padding: 0.65rem 1rem;
      text-decoration: none;
    }
    button:first-child,
    a {
      background: var(--color-text);
      color: var(--color-surface-strong);
    }
    a {
      margin-top: 0.65rem;
    }
    button:focus-visible,
    a:focus-visible {
      outline: 2px solid var(--color-text);
      outline-offset: 3px;
    }
    button[disabled] {
      opacity: 0.6;
      cursor: progress;
    }
  `,
})
export class TestCheckoutComponent {
  @Input({ required: true }) access!: TestAccess;
  @Input({ required: true }) projectId!: string;
  @Output() changed = new EventEmitter<void>();
  readonly router = inject(Router);
  private readonly api = inject(ResearchApi);
  private readonly destroy = inject(DestroyRef);
  private readonly i18n = inject(I18nService);
  readonly error = signal(false);
  readonly busy = signal(false);
  t(key: string) {
    return this.i18n.t(key);
  }
  price(cents: number) {
    return new Intl.NumberFormat(this.i18n.locale(), {
      style: 'currency',
      currency: 'EUR',
      minimumFractionDigits: 0,
    }).format(cents / 100);
  }
  endDate(value: string) {
    return new Date(value).toLocaleDateString(this.i18n.locale(), { dateStyle: 'long' });
  }
  checkout(action: TestCheckoutAction) {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set(false);
    this.api
      .testCheckout(this.projectId, this.access.versionId, action)
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: () => this.changed.emit(),
        error: () => {
          this.busy.set(false);
          this.error.set(true);
        },
      });
  }
}
