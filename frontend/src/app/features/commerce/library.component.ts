import { catchError, of } from 'rxjs';
import { OfferComponent } from './offer.component';
import { AuthService } from '../../core/auth/auth.service';
import { Component, computed, DestroyRef, afterNextRender, inject, signal } from '@angular/core';
import { ResearchApi } from '../../core/api/research.api';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommerceApi, hosted, record, type Library } from '../../core/api/commerce.api';
import { TranslatePipe } from '../../core/i18n/i18n.pipe';
import { I18nService } from '../../core/i18n/i18n.service';
import { SeoService } from '../../core/seo/seo.service';

@Component({
  imports: [RouterLink, TranslatePipe, DatePipe, OfferComponent],
  styleUrls: ['./commerce.scss', './library.component.scss'],
  templateUrl: './library.component.html',
})
export class LibraryComponent {
  private api = inject(CommerceApi);
  readonly auth = inject(AuthService);
  private i18n = inject(I18nService);
  alerts(box: HTMLInputElement) {
    this.api.alerts(box.checked, this.i18n.locale()).subscribe({
      next: () => this.load(),
      error: () => {
        box.checked = !box.checked;
        this.error.set(true);
      },
    });
  }
  readonly editions = toSignal(
    inject(ResearchApi)
      .listPublished()
      .pipe(catchError(() => of([]))),
    { initialValue: [] },
  );
  private destroy = inject(DestroyRef);
  private params = inject(ActivatedRoute).snapshot.queryParamMap;
  readonly orderId = this.params.get('order');
  private timer?: ReturnType<typeof setTimeout>;
  readonly data = signal<Library | null>(null);
  readonly error = signal(false);
  readonly returned = computed(() => this.data()?.orders.find((o) => o.id === this.orderId));
  readonly message = computed(() => {
    if (!this.orderId) return '';
    const o = this.returned();
    if (!o) return 'shop.error';
    if (o.kind === 'membership' && o.state !== 'paid') return '';
    return 'shop.' + (o.state === 'pending' && this.params.has('back') ? 'back' : o.state);
  });
  readonly membership = computed(() => this.data()?.orders.find((o) => o.kind === 'membership'));
  readonly joining = signal(false);
  readonly checking = computed(() => {
    const order = this.membership();
    return (
      this.data()?.membershipProcessing ||
      (order?.state === 'pending' && this.orderId === order.id && !this.params.has('back'))
    );
  });
  readonly loading = signal(false);
  constructor() {
    inject(SeoService).setPageMeta({
      title: inject(I18nService).t('shop.library') + ' | JANO',
      description: 'JANO',
      robots: 'noindex,nofollow',
      path: '/membership',
    });
    this.destroy.onDestroy(() => clearTimeout(this.timer));
    afterNextRender(() => {
      record('return');
      this.load(this.params.get('portal') === 'return' ? 5 : 12);
    });
  }
  load(retries = 0) {
    clearTimeout(this.timer);
    this.error.set(false);
    this.loading.set(true);
    this.api
      .library()
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: (info) => {
          this.loading.set(false);
          this.data.set(info);
          const id = this.orderId;
          if (!id) {
            if ((this.params.get('portal') === 'return' || info.membershipProcessing) && retries)
              this.timer = setTimeout(() => this.load(retries - 1), 3000);
            return;
          }
          const o = this.returned();
          if (o?.state === 'pending' && !this.params.has('back') && retries)
            this.timer = setTimeout(() => this.load(retries - 1), 2500);
        },
        error: () => {
          this.loading.set(false);
          this.error.set(true);
        },
      });
  }
  portal() {
    this.api.portal().subscribe({ next: (r) => hosted(r.url), error: () => this.error.set(true) });
  }
}
