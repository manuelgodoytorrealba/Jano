import { Component, computed, inject, signal, afterNextRender } from '@angular/core';
import { RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, of, tap } from 'rxjs';
import { CommerceApi, record } from '../../core/api/commerce.api';
import { ResearchApi } from '../../core/api/research.api';
import { EntitiesApi } from '../../core/api/entities.api';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/i18n.pipe';
import { SeoService } from '../../core/seo/seo.service';

@Component({
  imports: [RouterLink, TranslatePipe],
  templateUrl: './landing.component.html',
  styleUrls: ['./commerce.scss', './landing.component.scss'],
})
export class LandingComponent {
  readonly i18n = inject(I18nService);
  private seo = inject(SeoService);
  readonly settings = toSignal(inject(CommerceApi).catalog());
  readonly publications = toSignal(inject(ResearchApi).listPublished(), { initialValue: [] });
  readonly work = toSignal(
    inject(EntitiesApi)
      .get('andy-goldsworthy-ice-arch')
      .pipe(
        catchError(() => of(null)),
        tap((work) =>
          this.seo.setPageMeta({
            title: 'JANO · ' + this.i18n.t('shop.about'),
            description: this.i18n.t('shop.intro'),
            path: '/jano',
            image: work?.resolvedMedia?.detail?.url,
          }),
        ),
      ),
  );
  readonly selected = signal(0);
  readonly paths = computed(() => {
    const work = this.work();
    if (!work) return [];
    const relations = [...(work.outgoing ?? []), ...(work.incoming ?? [])];
    return ['agua', 'lucifer-en-dante', 'conservacion', 'andy-goldsworthy'].flatMap((slug) => {
      const link = relations.find((r) => r.to?.slug === slug || r.from?.slug === slug);
      const target = link?.from?.slug === slug ? link.from : link?.to;
      return link?.justification && target
        ? [{ slug, title: target.title, reason: link.justification }]
        : [];
    });
  });
  readonly track = record;
  readonly questions = [1, 2, 3, 4, 5, 6, 7, 8];
  readonly consent = signal(false);
  constructor() {
    afterNextRender(() => {
      try {
        this.consent.set(localStorage.getItem('jano.analytics') === 'yes');
      } catch {
        return;
      }
      record('landing');
    });
  }
  consentChange(choice: boolean) {
    try {
      localStorage.setItem('jano.analytics', choice ? 'yes' : 'no');
      this.consent.set(choice);
      if (choice) record('landing');
    } catch {
      this.consent.set(false);
    }
  }
}
