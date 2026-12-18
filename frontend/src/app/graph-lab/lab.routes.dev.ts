import type { Routes } from '@angular/router';

export const labRoutes: Routes = [
  {
    path: 'lab/background',
    loadComponent: () => import('../background/lab.component').then((m) => m.BackgroundLab),
  },
  {
    path: 'lab/graph/:slug',
    loadComponent: () => import('./lab.component').then((m) => m.LabComponent),
  },
];
export const backgroundsEnabled = true;
