import {
  Component,
  DestroyRef,
  ElementRef,
  NgZone,
  afterNextRender,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { AppAppearanceService } from '../core/app-appearance.service';
import type { Background } from '../core/background';
import type { Sample, start } from './engine';

@Component({
  selector: 'app-ambient',
  host: { 'aria-hidden': 'true', '[class.ready]': 'ready()' },
  template: '<canvas [style.opacity]="config().opacity / 100"></canvas>',
  styles: `
    :host {
      display: block;
      position: absolute;
      inset: 0;
      pointer-events: none;
      overflow: hidden;
    }
    :host.ready {
      background: var(--color-bg);
    }
    canvas {
      display: block;
      width: 100%;
      height: 100%;
    }
  `,
})
export class LayerComponent {
  readonly config = input.required<Background>();
  readonly diagnostics = input(false);
  readonly sample = output<Sample | null>();
  readonly ready = signal(false);
  private readonly appearance = inject(AppAppearanceService);
  private readonly zone = inject(NgZone);
  private engine?: ReturnType<typeof start>;

  constructor() {
    const host = inject(ElementRef<HTMLElement>);
    const destroy = inject(DestroyRef);
    effect(() => {
      this.appearance.resolvedTheme();
      const next = this.config();
      this.zone.runOutsideAngular(() => this.engine?.update(next, this.appearance.monarch()));
    });
    afterNextRender(
      () =>
        void this.zone.runOutsideAngular(async () => {
          try {
            const { start } = await import('./engine');
            if (destroy.destroyed) return;
            const canvas = host.nativeElement.querySelector('canvas')!;
            this.engine = start(
              canvas,
              this.config(),
              this.appearance.monarch(),
              this.diagnostics() ? (s) => this.zone.run(() => this.sample.emit(s)) : undefined,
            );
            canvas.addEventListener(
              'webglcontextlost',
              () => this.zone.run(() => this.ready.set(false)),
              { once: true },
            );
            this.zone.run(() => this.ready.set(true));
          } catch {
            if (!destroy.destroyed) this.zone.run(() => this.sample.emit(null));
          }
        }),
    );
    destroy.onDestroy(() => this.engine?.destroy());
  }
}
