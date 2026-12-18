import type { Routes } from '@angular/router';

export const labRoutes: Routes = [
  {
    path: 'lab/graph/:slug',
    loadComponent: () => import('./lab.component').then((m) => m.LabComponent),
  },
];
