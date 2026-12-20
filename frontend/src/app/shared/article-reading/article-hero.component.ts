import { externalSourceLink } from '../knowledge-discovery/external-source-link';
import { Component, Input, inject } from '@angular/core';
import { I18nService } from '../../core/i18n/i18n.service';
import { JanoMediaComponent } from '../media/jano-media.component';
import { MediaLike, mediaDisplayUrl } from '../media/media.utils';
@Component({
  selector: 'app-article-hero',
  standalone: true,
  imports: [JanoMediaComponent],
  template: `<header>
    @if (media) {
      <figure>
        <button
          type="button"
          class="image-button"
          [disabled]="!imageUrl(media)"
          [attr.aria-label]="i18n.t('research.publication.enlargeImage')"
          (click)="coverViewer.showModal()"
        >
          <app-jano-media [media]="media" usage="hero" [lazy]="false" priority="high" />
          @if (imageUrl(media)) {
            <span class="image-expand" aria-hidden="true"
              ><svg viewBox="0 0 24 24"><path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5" /></svg
            ></span>
          }
        </button>
        <dialog
          #coverViewer
          tabindex="-1"
          class="image-viewer"
          [attr.aria-label]="media.alt || title"
          (keydown.escape)="$event.stopPropagation()"
        >
          <form method="dialog">
            <button type="submit">{{ i18n.t('research.publication.closeImage') }} ×</button>
          </form>
          <img [src]="imageUrl(media)" [alt]="media.alt || title" />
          <p>{{ media.alt }} {{ media.photoBy }} {{ media.license }}</p>
        </dialog>
        <figcaption>
          {{ media.alt }}
          @if (media.photoBy || media.license || media.sourcePageUrl) {
            <details>
              <summary>{{ i18n.t('detail.mobileCredits') }}</summary>
              <p>{{ media.photoBy }} {{ media.license }}</p>
              @if (externalSourceLink(media.sourcePageUrl); as origin) {
                <a [href]="origin.href" target="_blank" rel="noopener noreferrer">{{
                  i18n.t('entity.imageSource')
                }}</a>
              }
            </details>
          }
        </figcaption>
      </figure>
    }
    <div class="meta">
      <span>{{ i18n.t('entity.article') }}</span>
      @if (author) {
        <span>{{ author }}</span>
      }
      @if (date) {
        <span>{{ date }}</span>
      }
      @if (startYear || endYear) {
        <span>{{ startYear ?? '' }} {{ endYear ? '– ' + endYear : '' }}</span>
      }
    </div>
    <h1>{{ title }}</h1>
    @if (summary) {
      <p>{{ summary }}</p>
    }
  </header>`,
  styleUrls: ['./article-image-viewer.scss'],
  styles: [
    `
      :host {
        display: block;
      }
      header {
        padding: clamp(8px, 2vw, 24px);
      }
      figure {
        margin: 0 0 24px;
      }
      .image-button {
        width: 100%;
      }
      app-jano-media {
        aspect-ratio: 3 / 2;
        height: auto;
        border-radius: 12px;
      }
      figcaption {
        margin-top: 10px;
        color: var(--color-text-soft);
        font-size: 0.875rem;
        line-height: 1.5;
      }
      details p {
        font-size: inherit;
        overflow-wrap: anywhere;
      }
      .meta {
        display: flex;
        flex-wrap: wrap;
        gap: 16px;
        color: var(--color-text-soft);
        font-size: 13px;
      }
      h1 {
        max-width: 900px;
        margin: 20px 0;
        font-size: clamp(36px, 4.6vw, 64px);
        line-height: 1.1;
        letter-spacing: -0.035em;
        color: var(--color-text);
      }
      p {
        max-width: 65ch;
        margin: 0;
        font-size: 20px;
        line-height: 1.7;
        color: var(--color-text-soft);
      }
      @media (min-width: 761px) and (pointer: fine) {
        figure {
          max-width: clamp(420px, 78svh, 840px);
          margin-inline: auto;
        }
      }
      @media (max-width: 760px) {
        header {
          padding: 0;
        }
        .meta {
          gap: 8px 12px;
          font-size: 0.875rem;
          line-height: 1.5;
        }
        h1 {
          margin-block: 1rem;
          font-size: clamp(2rem, 8.5vw, 2.5rem);
          line-height: 1.15;
          text-wrap: balance;
        }
        p {
          font-size: 1.25rem;
          line-height: 1.6;
        }
      }
    `,
  ],
})
export class ArticleHeroComponent {
  readonly externalSourceLink = externalSourceLink;
  readonly i18n = inject(I18nService);
  readonly imageUrl = mediaDisplayUrl;
  @Input() title = '';
  @Input() media: MediaLike | null = null;
  @Input() summary: string | null | undefined;
  @Input() author: string | null | undefined;
  @Input() date: string | null | undefined;
  @Input() startYear: number | null | undefined;
  @Input() endYear: number | null | undefined;
}
