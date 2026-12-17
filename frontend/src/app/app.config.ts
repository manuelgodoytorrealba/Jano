import {
  APP_INITIALIZER,
  ApplicationConfig,
  provideBrowserGlobalErrorListeners,
  provideZoneChangeDetection,
} from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withInterceptors, withFetch } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import {
  provideClientHydration,
  withHttpTransferCacheOptions,
  withEventReplay,
} from '@angular/platform-browser';

import { routes } from './app.routes';
import { authInterceptor } from './core/auth/auth.interceptor';
import { ssrApiOriginInterceptor } from './core/api/ssr-api-origin.interceptor';
import { I18nService } from './core/i18n/i18n.service';
import { AuthService } from './core/auth/auth.service';
import { localeInterceptor } from './core/i18n/locale.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZoneChangeDetection({ eventCoalescing: true, runCoalescing: true }),
    provideClientHydration(
      withEventReplay(),
      withHttpTransferCacheOptions({
        filter: (req) =>
          !/(?:^|\/)api\/(?:me|admin|auth|commerce\/library|research|library|collections|saved)(?:\/|$|\?)/.test(
            req.url,
          ) && !req.url.includes('/api/public/research/'),
      }),
    ),
    provideRouter(routes),
    provideHttpClient(
      withFetch(),
      withInterceptors([ssrApiOriginInterceptor, authInterceptor, localeInterceptor]),
    ),
    {
      provide: APP_INITIALIZER,
      multi: true,
      deps: [I18nService],
      useFactory: (i18n: I18nService) => () => firstValueFrom(i18n.load()),
    },
    {
      provide: APP_INITIALIZER,
      multi: true,
      deps: [AuthService],
      useFactory: (auth: AuthService) => () => firstValueFrom(auth.restoreSession()),
    },
  ],
};
