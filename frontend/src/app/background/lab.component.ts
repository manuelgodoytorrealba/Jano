import { Component, inject } from '@angular/core';
import { AppAppearanceService } from '../core/app-appearance.service';
import { GraphComponent } from '../features/graph/graph.component';
import { BackgroundEditor } from './editor.component';

@Component({
  imports: [BackgroundEditor, GraphComponent],
  template: ` <header>
      <h1>Background Lab</h1>
      <button
        (click)="
          appearance.setThemePreference(appearance.resolvedTheme() === 'light' ? 'dark' : 'light')
        "
      >
        Cambiar tema
      </button>
      <label
        >Ancho
        <select #resolution (change)="width = +resolution.value">
          <option value="0">Disponible</option>
          <option>640</option>
          <option>390</option>
        </select></label
      >
      <button (click)="graph = !graph" [attr.aria-pressed]="graph">Las Meninas</button>
      <button (click)="lose(root)" [disabled]="!mounted">Perder contexto</button>
      <button (click)="mounted = !mounted">{{ mounted ? 'Liberar' : 'Montar' }}</button>
    </header>
    <div #root>
      @if (mounted) {
        <app-background-editor [lab]="true" [width]="width" />
      }
      @if (graph) {
        <app-graph slug="las-meninas" [hideImagePane]="true" />
      }
    </div>`,
  styles: `
    :host {
      display: block;
      background: var(--color-surface-solid);
      color: var(--color-text);
      border-radius: 20px;
      padding: clamp(12px, 2vw, 28px);
    }
    header {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
      margin-bottom: 20px;
    }
    h1 {
      font-size: var(--text-xl);
      margin: 0 auto 0 0;
    }
    button,
    select {
      border-radius: 10px;
      border: 1px solid var(--color-border-strong);
      padding: 8px;
      color: inherit;
      background: var(--color-surface-solid);
      cursor: pointer;
    }
    app-graph {
      height: 480px;
      margin-top: 16px;
      overflow: hidden;
    }
  `,
})
export class BackgroundLab {
  readonly appearance = inject(AppAppearanceService);
  graph = false;
  mounted = true;
  width = 0;
  lose(root: HTMLElement) {
    root
      .querySelector<HTMLCanvasElement>('app-ambient canvas')
      ?.getContext('webgl2')
      ?.getExtension('WEBGL_lose_context')
      ?.loseContext();
  }
}
