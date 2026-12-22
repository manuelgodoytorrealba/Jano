import { Component, input } from '@angular/core';

const paths = {
  summary: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  notebooks: 'M12 6Q8 3 2 5v15q6-2 10 1 4-3 10-1V5q-6-2-10 1v15',
  saved: 'M5 21V4q0-2 2-2h10q2 0 2 2v17l-7-5z',
  collections: 'M2 6q0-2 2-2h5l3 3h8q2 0 2 2v9q0 2-2 2H4q-2 0-2-2z',
  notes: 'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2M8 3v18M12 8h5M12 12h3',
  graph:
    'M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0M6 4a2 2 0 1 1-4 0 2 2 0 1 1 4 0M22 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M8 20a2 2 0 1 1-4 0 2 2 0 1 1 4 0M22 20a2 2 0 1 1-4 0 2 2 0 1 1 4 0M6 6l4 4m4 0 4-3m-4 7 4 4m-8-4-3 4',
  expand: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  download: 'M12 2v14m-6-6 6 6 6-6M3 15v6h18v-6',
  clock: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',
  compare: 'M2 4h8v16H2zM14 4h8v16h-8z',
  link: 'M10 14l4-4M9 8l4-4a5 5 0 0 1 7 7l-4 4M8 9l-4 4a5 5 0 0 0 7 7l4-4',
  pin: 'M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13M15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  layers: 'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
};
@Component({
  selector: 'app-space-icon',
  standalone: true,
  template: `<svg
    aria-hidden="true"
    width="1.15em"
    height="1.15em"
    viewBox="0 0 24 24"
    stroke="currentColor"
    stroke-width="1.65"
    stroke-linecap="round"
    stroke-linejoin="round"
    [attr.fill]="filled() ? 'currentColor' : 'none'"
  >
    <path [attr.d]="paths[name()]" />
  </svg>`,
  styles: ':host{display:inline-flex;vertical-align:middle}',
})
export class SpaceIconComponent {
  readonly paths = paths;
  name = input.required<keyof typeof paths>();
  filled = input(false);
}
