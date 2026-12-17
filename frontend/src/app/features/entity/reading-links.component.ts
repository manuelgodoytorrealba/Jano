import { record } from '../../core/api/commerce.api';
import { ChangeDetectionStrategy, Component, Input, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PublicEntity } from '../../core/api/entities.models';
import { I18nService } from '../../core/i18n/i18n.service';

@Component({
  selector: 'app-reading-links',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (entity.continuation; as next) {
      <section>
        <h3>{{ i18n.t('reading.chapter') }}</h3>
        <p>{{ next.question }}</p>
        <a [routerLink]="['/research', next.projectId]" [queryParams]="{ chapter: next.chapterId }"
          >{{ next.title }} <span aria-hidden="true">→</span></a
        >
      </section>
    }
    @if (comparisons.length) {
      <section>
        <h3>{{ i18n.t('reading.compare') }}</h3>
        @for (link of comparisons; track link.slug) {
          <p>{{ link.question }}</p>
          <a [routerLink]="['/entity', link.slug]"
            >{{ link.title }} <span aria-hidden="true">→</span></a
          >
        }
      </section>
    }
    @if (entity.affiliate; as offer) {
      <aside>
        <h3>{{ i18n.t('reading.recommendation') }}</h3>
        <p>{{ offer.title }}</p>
        <small>{{ i18n.t('reading.disclosure') }}</small>
        <a
          (click)="track('affiliate')"
          [href]="offer.url"
          rel="sponsored nofollow noopener noreferrer"
          target="_blank"
          >{{ offer.merchant }} <span aria-hidden="true">↗</span></a
        >
      </aside>
    }
  `,
  styles: `
    :host {
      display: contents;
    }
    section,
    aside {
      margin: 2rem auto 0;
      padding: 1.5rem 0 0.25rem;
      border-top: 1px solid var(--color-border);
      max-width: 76ch;
      line-height: 1.6;
      overflow-wrap: anywhere;
    }
    h3,
    small {
      display: block;
      color: var(--color-text-soft);
      font: inherit;
      font-size: 0.86rem;
    }
    h3 {
      margin: 0;
      font-weight: 600;
      letter-spacing: 0.04em;
    }
    p {
      margin: 1rem 0 0.4rem;
    }
    a {
      display: inline-block;
      padding: 0.4rem 0;
      color: inherit;
      text-underline-offset: 0.25em;
      text-decoration: underline;
    }
    a:focus-visible {
      outline: 2px solid currentColor;
      outline-offset: 3px;
    }
  `,
})
export class ReadingLinksComponent {
  readonly track = record;
  readonly i18n = inject(I18nService);
  @Input({ required: true }) entity!: PublicEntity;
  get comparisons() {
    return [...(this.entity.outgoing ?? []), ...(this.entity.incoming ?? [])]
      .flatMap((link) => {
        if (link.type !== 'CURATED_WITH' || !link.justification) return [];
        const target = link.from?.slug === this.entity.slug ? link.to : (link.from ?? link.to);
        return target && target.slug !== this.entity.slug
          ? [{ slug: target.slug, title: target.title, question: link.justification }]
          : [];
      })
      .slice(0, 3);
  }
}
