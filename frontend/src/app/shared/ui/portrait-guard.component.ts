import {
  Component,
  DestroyRef,
  ElementRef,
  ViewChild,
  afterNextRender,
  inject,
} from '@angular/core';
import { I18nService } from '../../core/i18n/i18n.service';

export function needsPortrait(
  screen: { width: number; height: number; orientation?: { type: string } },
  coarse: boolean,
  angle?: number,
): boolean {
  const phone =
    coarse &&
    Math.min(screen.width, screen.height) <= 600 &&
    Math.max(screen.width, screen.height) <= 1100;
  const landscape = screen.orientation?.type
    ? screen.orientation.type.startsWith('landscape')
    : typeof angle === 'number'
      ? Math.abs(angle) === 90
      : screen.width > screen.height;
  return phone && landscape;
}

@Component({
  selector: 'app-portrait-guard',
  standalone: true,
  template: `
    <dialog
      #guard
      [attr.aria-label]="i18n.t('mobile.portraitTitle')"
      (cancel)="$event.preventDefault()"
    >
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <rect x="20" y="8" width="24" height="48" rx="6" />
        <path d="M29 49h6M12 21a23 23 0 0 0-2 25m0-8v8h8M52 43a23 23 0 0 0 2-25m0 8v-8h-8" />
      </svg>
      <h1>{{ i18n.t('mobile.portraitTitle') }}</h1>
      <p>{{ i18n.t('mobile.portraitHint') }}</p>
    </dialog>
  `,
  styles: `
    dialog:not([open]) {
      display: none;
    }
    dialog[open] {
      position: fixed;
      inset: 0;
      width: 100%;
      height: 100dvh;
      max-width: none;
      max-height: none;
      box-sizing: border-box;
      margin: 0;
      border: 0;
      padding: 24px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      background: var(--color-surface-strong);
      color: var(--color-text);
      text-align: center;
    }
    dialog::backdrop {
      background: var(--color-surface-strong);
    }
    svg {
      width: 64px;
      height: 64px;
      fill: none;
      stroke: currentColor;
      stroke-width: 2;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    h1 {
      font-size: 26px;
      font-weight: 500;
      letter-spacing: -0.03em;
      margin: 18px 0 10px;
    }
    p {
      margin: 0;
      max-width: 34ch;
      font-size: 16px;
      line-height: 1.5;
      color: var(--color-text-muted);
    }
  `,
})
export class PortraitGuardComponent {
  @ViewChild('guard', { static: true }) guard!: ElementRef<HTMLDialogElement>;
  readonly i18n = inject(I18nService);

  constructor() {
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      const dialog = this.guard.nativeElement;
      const sync = () => {
        const angle = (window as Window & { orientation?: number }).orientation;
        if (needsPortrait(window.screen, window.matchMedia('(pointer: coarse)').matches, angle)) {
          if (!dialog.open) {
            (document.activeElement as HTMLElement | null)?.blur();
            dialog.showModal();
          }
        } else if (dialog.open) dialog.close();
      };
      sync();
      window.addEventListener('orientationchange', sync);
      window.screen.orientation?.addEventListener('change', sync);
      window.addEventListener('resize', sync);
      destroy.onDestroy(() => {
        window.removeEventListener('orientationchange', sync);
        window.screen.orientation?.removeEventListener('change', sync);
        window.removeEventListener('resize', sync);
        dialog.close();
      });
    });
  }
}
