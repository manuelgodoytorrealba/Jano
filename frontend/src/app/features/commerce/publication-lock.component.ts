import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TranslatePipe } from '../../core/i18n/i18n.pipe';

@Component({
  selector: 'app-publication-lock',
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true' },
  template: `
    <svg
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      stroke-width="1.6"
      stroke-linecap="round"
    >
      <path d="M9.5 14V9a6.5 6.5 0 0 1 13 0v5" />
      <rect x="5.5" y="13.5" width="21" height="16" rx="4" />
      <circle cx="16" cy="20.5" r="1.2" fill="currentColor" />
      <path d="M16 21v3" />
    </svg>
    <span>{{ 'shop.unlock' | t }}</span>
  `,
  styles: `
    :host {
      position: absolute;
      inset: 0;
      border-radius: inherit;
      pointer-events: none;
      overflow: hidden;
      display: grid;
      place-content: center;
      justify-items: center;
      gap: 12px;
      color: #fffef5;
      background: rgba(8, 10, 9, 0.53);
      backdrop-filter: grayscale(92%);
      text-shadow: 0 1px 5px #000;
      font: 600 11px/1.35 var(--font-sans);
      letter-spacing: 0.14em;
      text-transform: uppercase;
      container-type: size;
    }
    svg {
      width: 32px;
      padding: 18px;
      box-sizing: content-box;
      border-radius: 50%;
      background: #10110f80;
      border: 1px solid #fff9;
    }
    @container (height < 220px) or (width < 200px) {
      svg {
        width: 22px;
        padding: 11px;
      }
      span {
        display: none;
      }
    }
  `,
})
export class PublicationLockComponent {}
