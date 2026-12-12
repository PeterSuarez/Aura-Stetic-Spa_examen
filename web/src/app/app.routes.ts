import { Routes } from '@angular/router';
import { InicioComponent } from './index/index.component';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { AdminAuth } from './admin-auth';

const accesoAdmin = (_route: unknown, state: { url: string }) =>
  inject(AdminAuth).token
    ? true
    : inject(Router).createUrlTree(['/admin'], { queryParams: { destino: state.url } });

export const routes: Routes = [
  { path: '', component: InicioComponent },
  { path: 'admin', loadComponent: () => import('./admin-login').then((module) => module.AdminLogin) },
  {
    path: 'reservar',
    loadComponent: () =>
      import('./reservar/reservar').then((module) => module.ReservarComponent),
  },
  {
    path: 'citas',
    canActivate: [accesoAdmin],
    loadComponent: () =>
      import('./citas/citas').then((module) => module.CitasComponent),
  },
  {
    path: 'dashboard',
    canActivate: [accesoAdmin],
    loadComponent: () =>
      import('./dashboard/dashboard').then((module) => module.DashboardComponent),
  },
  { path: '**', redirectTo: '' },
];
