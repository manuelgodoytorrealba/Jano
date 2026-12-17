import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  output,
  viewChild,
} from '@angular/core';
import type { ResearchPublicPublication } from '../../core/api/research.models';
import { TranslatePipe } from '../../core/i18n/i18n.pipe';
import { OfferComponent } from './offer.component';
import { PublicationLockComponent } from './publication-lock.component';

@Component({
  selector: 'app-publication-access',
  imports: [OfferComponent, PublicationLockComponent, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let p = publication();
    @if (detail()) {
      <section class="teaser paid-section">
        <button
          class="cover"
          aria-haspopup="dialog"
          (click)="show()"
          [attr.aria-label]="'shop.unlock' | t"
        >
          @if (p.coverImageUrl) {
            <img [src]="p.coverImageUrl" alt="" />
          }
          <app-publication-lock />
        </button>
        <div>
          <p>{{ p.objective }}</p>
          <button class="ds-btn publication__access" aria-haspopup="dialog" (click)="show()">
            {{ 'shop.choose' | t }} →
          </button>
        </div>
      </section>
    }
    <dialog
      #panel
      tabindex="-1"
      aria-labelledby="publication-title"
      (close)="dismissed.emit()"
      (keydown)="$event.stopPropagation()"
      (pointerdown)="$event.target === panel && panel.close()"
    >
      <div class="content">
        <button
          type="button"
          class="close"
          (click)="panel.close()"
          [attr.aria-label]="'button.close' | t"
        >
          ×
        </button>
        <header>
          @if (p.coverImageUrl) {
            <img [src]="p.coverImageUrl" alt="" />
          }
          <div>
            <small>JANO &nbsp; / &nbsp; {{ 'shop.issue' | t }} {{ p.offer?.versionId }}</small>
            <h2 id="publication-title">{{ p.title }}</h2>
          </div>
        </header>
        @if (p.objective) {
          <p>{{ p.objective }}</p>
        }
        @if (p.offer; as offer) {
          <app-offer [offer]="offer" [publicationId]="p.id" />
        }
      </div>
    </dialog>
  `,
  styles: `
    :host {
      color: var(--color-text);
      font-family: var(--font-sans);
    }
    dialog {
      margin: auto;
      width: min(36rem, calc(100vw - 1.5rem));
      max-width: none;
      max-height: 92dvh;
      overflow: auto;
      overscroll-behavior: contain;
      background: var(--color-surface-solid);
      color: inherit;
      padding: 0;
      border-radius: 22px;
      border: 1px solid var(--color-border-strong);
      box-shadow: 0 20px 70px #0004;
    }
    dialog::backdrop {
      background: rgba(6, 7, 6, 0.72);
    }
    .content {
      padding: clamp(18px, 4vw, 32px);
      overflow-wrap: anywhere;
    }
    .close {
      position: absolute;
      right: 10px;
      top: 10px;
      width: 40px;
      height: 40px;
      font: 400 26px/1 var(--font-sans);
      background: none;
      border: none;
      border-radius: 50%;
      color: inherit;
      cursor: pointer;
    }
    .close:hover {
      background: var(--color-border);
    }
    header,
    .teaser {
      display: flex;
      gap: 1rem;
      align-items: center;
    }
    header {
      padding-right: 1.6rem;
    }
    header img {
      width: clamp(50px, 13vw, 74px);
      aspect-ratio: 4/5;
      object-fit: cover;
      border-radius: 6px;
    }
    small {
      font-size: 0.68rem;
      text-transform: uppercase;
      letter-spacing: 0.14em;
      color: var(--color-text-muted);
    }
    h2 {
      font-size: clamp(1.15rem, 3vw, 1.5rem);
      font-weight: 550;
      line-height: 1.16;
      letter-spacing: -0.025em;
      margin: 0.45rem 0 0;
    }
    p {
      font: 400 0.93rem/1.55 var(--font-sans);
      color: var(--color-text-soft);
      margin: 1rem 0;
    }
    .teaser {
      justify-content: center;
      gap: 4vw;
      margin: 5vh auto;
      flex-wrap: wrap;
    }
    .teaser div {
      width: min(100%, 28rem);
    }
    .teaser p {
      font-size: clamp(1.1rem, 2vw, 1.45rem);
    }
    .cover {
      display: block;
      position: relative;
      width: min(100%, 44vh, 23rem);
      aspect-ratio: 4/5;
      border: 0;
      padding: 0;
      cursor: pointer;
      border-radius: 18px;
    }
    .cover img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      border-radius: inherit;
    }
  `,
})
export class PublicationAccessComponent {
  readonly publication =
    input.required<
      Pick<ResearchPublicPublication, 'id' | 'title' | 'objective' | 'coverImageUrl' | 'offer'>
    >();
  readonly detail = input(false);
  readonly dismissed = output<void>();
  private panel = viewChild.required<ElementRef<HTMLDialogElement>>('panel');

  constructor() {
    afterNextRender(() => this.show());
  }

  show() {
    this.panel().nativeElement.showModal();
  }
}
