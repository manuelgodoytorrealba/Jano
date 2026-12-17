import { HttpClient } from '@angular/common/http';
import {
  Injectable,
  InjectionToken,
  PLATFORM_ID,
  REQUEST,
  TransferState,
  makeStateKey,
  computed,
  inject,
  signal,
} from '@angular/core';
import { DOCUMENT, isPlatformBrowser, isPlatformServer } from '@angular/common';
import { catchError, forkJoin, map, of, tap } from 'rxjs';
import { I18N_RELEASE } from './i18n-release';

export type AppLocale = 'es' | 'en';

const SUPPORTED_LOCALES: AppLocale[] = ['es', 'en'];
const DEFAULT_LOCALE: AppLocale = 'es';
const STORAGE_KEY = 'jano.locale';

type TranslationMap = Record<string, string>;
const DICTIONARIES_STATE = makeStateKey<Record<AppLocale, TranslationMap>>(
  `jano-i18n:${I18N_RELEASE}`,
);

export const SSR_ASSET_ORIGIN = new InjectionToken<string>('SSR_ASSET_ORIGIN', {
  providedIn: 'root',
  factory: () => '',
});

@Injectable({ providedIn: 'root' })
export class I18nService {
  private readonly http = inject(HttpClient);
  private readonly transferState = inject(TransferState);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly request = inject(REQUEST, { optional: true });
  private readonly assetOrigin = inject(SSR_ASSET_ORIGIN);
  private readonly dictionaries = signal<Record<AppLocale, TranslationMap>>({ es: {}, en: {} });
  readonly locale = signal<AppLocale>(this.readInitialLocale());
  readonly ready = signal(false);
  readonly supportedLocales = SUPPORTED_LOCALES;
  private readonly missingKeys = new Set<string>();
  readonly localeLabel = computed(() => (this.locale() === 'es' ? 'Español' : 'English'));
  readonly fallbackLabel = computed(() =>
    this.locale() === 'es' ? 'Texto editorial disponible pronto.' : 'Editorial text coming soon.',
  );

  private document = inject(DOCUMENT);
  load() {
    this.document.documentElement.lang = this.locale();
    if (isPlatformBrowser(this.platformId) && this.transferState.hasKey(DICTIONARIES_STATE)) {
      this.dictionaries.set(this.transferState.get(DICTIONARIES_STATE, { es: {}, en: {} }));
      this.transferState.remove(DICTIONARIES_STATE);
      this.ready.set(true);
      return of(true);
    }
    return forkJoin({
      es: this.loadDictionary('es'),
      en: this.loadDictionary('en'),
    }).pipe(
      tap((dictionaries) => {
        this.dictionaries.set(dictionaries);
        if (
          isPlatformServer(this.platformId) &&
          Object.keys(dictionaries.es).length &&
          Object.keys(dictionaries.en).length
        ) {
          this.transferState.set(DICTIONARIES_STATE, dictionaries);
        }
        this.ready.set(true);
      }),
      map(() => true),
    );
  }

  setLocale(locale: string): void {
    const normalized = this.normalizeLocale(locale);
    this.locale.set(normalized);
    if (isPlatformBrowser(this.platformId)) {
      window.localStorage.setItem(STORAGE_KEY, normalized);
      document.documentElement.lang = normalized;
    }
  }

  t(key: string): string {
    const dictionaries = this.dictionaries();
    const locale = this.locale();
    const translated = dictionaries[locale]?.[key];
    const shouldWarnForMissingTranslation = isPlatformBrowser(this.platformId) && this.ready();

    if (
      shouldWarnForMissingTranslation &&
      translated === undefined &&
      !this.missingKeys.has(`${locale}:${key}`)
    ) {
      this.missingKeys.add(`${locale}:${key}`);
      console.warn(`[i18n] Missing translation for ${locale}:${key}`);
    }

    // Keep missing UI visible in every environment. Falling back to the other
    // language silently mixes locales and makes incomplete dictionaries harder to find.
    return translated ?? `[${key}]`;
  }

  normalizeLocale(locale: string | null | undefined): AppLocale {
    const normalized = (locale ?? DEFAULT_LOCALE).trim().toLowerCase().split('-')[0];
    return SUPPORTED_LOCALES.includes(normalized as AppLocale)
      ? (normalized as AppLocale)
      : DEFAULT_LOCALE;
  }

  private loadDictionary(locale: AppLocale) {
    return this.http.get<TranslationMap>(this.dictionaryUrl(locale), { transferCache: false }).pipe(
      catchError((error: unknown) => {
        console.error(`[i18n] Failed to load dictionary for ${locale}`, error);
        return of({} as TranslationMap);
      }),
    );
  }

  private dictionaryUrl(locale: AppLocale): string {
    const assetPath = `/assets/i18n/${locale}.json?v=${encodeURIComponent(I18N_RELEASE)}`;
    if (!isPlatformServer(this.platformId) || !this.request?.url) return assetPath;
    return new URL(assetPath, this.assetOrigin || this.request.url).toString();
  }

  private readInitialLocale(): AppLocale {
    const url = isPlatformBrowser(this.platformId) ? window.location.href : this.request?.url;
    const requested = url ? new URL(url, 'http://localhost').searchParams.get('lang') : null;
    if (requested === 'es' || requested === 'en') {
      if (isPlatformBrowser(this.platformId)) {
        document.documentElement.lang = requested;
        window.localStorage.setItem(STORAGE_KEY, requested);
      }
      return requested;
    }
    if (!isPlatformBrowser(this.platformId)) {
      const language = this.request?.headers.get('accept-language')?.split(',')[0];
      return this.normalizeLocale(language);
    }

    const stored = window.localStorage.getItem(STORAGE_KEY);
    const browser = window.navigator.language;
    const locale = this.normalizeLocale(stored ?? browser);
    document.documentElement.lang = locale;
    return locale;
  }
}
