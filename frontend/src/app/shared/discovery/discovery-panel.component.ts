import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  EventEmitter,
  Output,
  ViewChild,
  afterNextRender,
  inject,
} from '@angular/core';
import { I18nService } from '../../core/i18n/i18n.service';

@Component({
  selector: 'app-discovery-panel',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog
      #panel
      tabindex="-1"
      [attr.aria-label]="i18n.t('discovery.filters')"
      (cancel)="$event.preventDefault(); dismiss()"
      (keydown.escape)="$event.stopPropagation()"
      (click)="backdrop($event)"
    >
      <header>
        <span class="handle" aria-hidden="true"></span>
        <button type="button" (click)="dismiss()" [attr.aria-label]="i18n.t('discovery.close')">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>
        </button>
      </header>
      <div class="content"><ng-content /></div>
      <footer>
        <button type="button" (click)="dismiss()">{{ i18n.t('discovery.showResults') }}</button>
      </footer>
    </dialog>
  `,
  styles: `
    :host,
    dialog,
    .content {
      display: contents;
    }
    dialog:not([open]) {
      display: none;
    }
    header,
    footer {
      display: none;
    }
    @media (max-width: 720px) {
      dialog[open] {
        display: grid;
        grid-template-rows: auto minmax(0, 1fr) auto;
        position: fixed;
        inset: auto 0 0;
        box-sizing: border-box;
        width: 100%;
        max-width: 100%;
        height: min(88dvh, 900px);
        max-height: calc(100dvh - env(safe-area-inset-top) - 12px);
        margin: 0;
        padding: 0;
        border: 1px solid var(--color-border);
        border-bottom: 0;
        border-radius: 28px 28px 0 0;
        background: var(--color-surface-strong);
        color: var(--color-text);
        box-shadow: 0 -16px 64px #0004;
        overflow: hidden;
      }
      dialog::backdrop {
        background: #0007;
        backdrop-filter: blur(5px);
      }
      header {
        display: flex;
        position: relative;
        justify-content: flex-end;
        align-items: center;
        min-height: 52px;
        padding: 4px 16px 0;
      }
      .handle {
        position: absolute;
        left: calc(50% - 20px);
        top: 12px;
        width: 40px;
        height: 4px;
        border-radius: 4px;
        background: var(--color-text-muted);
        opacity: 0.4;
      }
      header button {
        width: 44px;
        height: 44px;
        border: 0;
        border-radius: 50%;
        background: color-mix(in srgb, var(--color-text) 6%, transparent);
        color: inherit;
      }
      svg {
        width: 20px;
        height: 20px;
        stroke: currentColor;
        stroke-width: 2;
        stroke-linecap: round;
      }
      .content {
        display: block;
        min-height: 0;
        overflow: auto;
        overscroll-behavior: contain;
        padding: 0 22px 20px;
        scrollbar-width: thin;
      }
      footer {
        display: block;
        padding: 14px 22px max(16px, env(safe-area-inset-bottom));
        border-top: 1px solid var(--color-border);
      }
      footer button {
        width: 100%;
        min-height: 48px;
        border: 0;
        border-radius: 999px;
        background: var(--color-text);
        color: var(--color-surface-strong);
        font: inherit;
        font-weight: 600;
      }
      button {
        cursor: pointer;
      }
      button:focus-visible {
        outline: 2px solid var(--color-text-muted);
        outline-offset: 3px;
      }
    }
  `,
})
export class DiscoveryPanelComponent {
  @ViewChild('panel', { static: true }) panel!: ElementRef<HTMLDialogElement>;
  @Output() closed = new EventEmitter<void>();
  readonly i18n = inject(I18nService);
  private restoreScroll?: () => void;

  constructor() {
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      const media = window.matchMedia('(max-width: 720px)');
      const sync = () => {
        const dialog = this.panel.nativeElement;
        dialog.close();
        this.restoreScroll?.();
        this.restoreScroll = undefined;
        if (media.matches) {
          const previous = document.body.style.overflow;
          document.body.style.overflow = 'hidden';
          this.restoreScroll = () => {
            document.body.style.overflow = previous;
          };
          dialog.showModal();
        } else {
          dialog.show();
        }
      };
      sync();
      media.addEventListener('change', sync);
      destroy.onDestroy(() => {
        media.removeEventListener('change', sync);
        this.restoreScroll?.();
      });
    });
  }

  dismiss() {
    this.panel.nativeElement.close();
    this.closed.emit();
  }

  backdrop(event: MouseEvent) {
    const dialog = this.panel.nativeElement;
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientY < bounds.top || event.clientX < bounds.left || event.clientX > bounds.right)
      this.dismiss();
  }
}
