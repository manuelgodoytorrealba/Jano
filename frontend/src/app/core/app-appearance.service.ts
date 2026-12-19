import { classic, parseBackground, type Background } from './background';
import { backgroundsEnabled } from '../lab.routes';
import { AuthService } from './auth/auth.service';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { afterNextRender, DestroyRef, Injectable, inject, signal } from '@angular/core';
import { catchError, distinctUntilChanged, of, tap, switchMap } from 'rxjs';
import { AppSettingsApi, type Monarch } from './api/app-settings.api';

export type AppThemePreference = 'system' | 'dark' | 'light';
export type AppResolvedTheme = 'dark' | 'light';

@Injectable({ providedIn: 'root' })
export class AppAppearanceService {
  private readonly api = inject(AppSettingsApi);
  private readonly themeStorageKey = 'jano.theme';
  private readonly legacyImageKey = 'jano.personal-background';
  private get personalBackgroundStorageKey() {
    return backgroundsEnabled ? this.backgroundKey + '.image' : this.legacyImageKey;
  }
  private personalBackgroundObjectUrl: string | null = null;
  private readonly systemThemeQuery =
    typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: light)') : null;

  readonly personalBackgroundImageUrl = signal<string | null>(null);
  readonly backgroundImageUrl = signal<string | null>(null);
  readonly backgroundSettingsLoaded = signal(false);
  readonly backgroundLoadError = signal<string | null>(null);
  readonly themePreference = signal<AppThemePreference>(this.readStoredThemePreference());
  readonly resolvedTheme = signal<AppResolvedTheme>(this.resolveTheme(this.themePreference()));

  readonly monarch = signal<Monarch | null>(null);
  readonly background = signal(classic);
  private backgroundKey = 'jano.background.guest';

  private readBackground(allowMonarch: boolean) {
    try {
      return parseBackground(
        JSON.parse(localStorage.getItem(this.backgroundKey) ?? 'null'),
        allowMonarch,
      );
    } catch {
      return classic;
    }
  }

  saveBackground(value: Background): boolean {
    const next = parseBackground(value, !!this.monarch());
    this.background.set(next);
    try {
      localStorage.setItem(this.backgroundKey, JSON.stringify(next));
      return true;
    } catch {
      return false;
    }
  }

  constructor() {
    if (backgroundsEnabled) {
      const auth = inject(AuthService, { optional: true });
      const destroy = inject(DestroyRef);
      afterNextRender(() => {
        auth?.user$
          .pipe(
            distinctUntilChanged((a, b) => a?.id === b?.id && a?.role === b?.role),
            switchMap((user) => {
              this.revokePersonalBackgroundObjectUrl();
              this.personalBackgroundImageUrl.set(null);
              this.backgroundKey = user
                ? 'jano.background.user.' + user.id
                : 'jano.background.guest';
              void this.restorePersonalBackground().catch(() =>
                this.backgroundLoadError.set('IndexedDB unavailable'),
              );
              this.monarch.set(null);
              const admin = user?.role === 'ADMIN';
              const saved = this.readBackground(admin);
              this.background.set(saved.model === 'Monarch' ? classic : saved);
              if (!admin) return of(null);
              return this.api.getMonarch().pipe(
                catchError(() => of(null)),
                tap((art) => {
                  this.monarch.set(art);
                  if (art && saved.model === 'Monarch' && this.background() === classic) {
                    this.background.set(saved);
                  }
                }),
              );
            }),
            takeUntilDestroyed(destroy),
          )
          .subscribe();
      });
    }
    this.applyResolvedTheme();
    if (!backgroundsEnabled) void this.restorePersonalBackground();
    this.systemThemeQuery?.addEventListener('change', () => {
      if (this.themePreference() === 'system') {
        this.applyResolvedTheme();
      }
    });
  }

  setThemePreference(preference: AppThemePreference): void {
    this.themePreference.set(preference);

    if (typeof window !== 'undefined') {
      window.localStorage.setItem(this.themeStorageKey, preference);
    }

    this.applyResolvedTheme();
  }

  private applyResolvedTheme(): void {
    const nextTheme = this.resolveTheme(this.themePreference());
    this.resolvedTheme.set(nextTheme);

    if (typeof document !== 'undefined') {
      document.documentElement.dataset['theme'] = nextTheme;
      document.documentElement.style.colorScheme = nextTheme;
    }
  }

  private resolveTheme(preference: AppThemePreference): AppResolvedTheme {
    if (preference === 'light' || preference === 'dark') {
      return preference;
    }

    return this.systemThemeQuery?.matches ? 'light' : 'dark';
  }

  private readStoredThemePreference(): AppThemePreference {
    if (typeof window === 'undefined') {
      return 'dark';
    }

    const stored = window.localStorage.getItem(this.themeStorageKey);
    return stored === 'light' || stored === 'dark' || stored === 'system' ? stored : 'dark';
  }

  load() {
    return this.api.getPublicSettings().pipe(
      tap((settings) => {
        this.setBackgroundImageUrl(settings.backgroundImageUrl);
        this.backgroundSettingsLoaded.set(true);
        this.backgroundLoadError.set(null);
      }),
      catchError(() => {
        this.backgroundLoadError.set('No se pudo cargar el background global.');
        this.backgroundSettingsLoaded.set(true);
        return of({ backgroundImageUrl: null });
      }),
    );
  }

  setBackgroundImageUrl(backgroundImageUrl: string | null): void {
    // Retire only the original green artwork. Keep later administrator uploads available.
    const retired =
      'optimized-34202682896a76b22a6ee43452a392928e5e4a76171baec02919c60209f2cf58.webp';
    this.backgroundImageUrl.set(
      backgroundImageUrl?.split(/[?#]/)[0].endsWith('/' + retired) ? null : backgroundImageUrl,
    );
    this.backgroundLoadError.set(null);
  }

  async setPersonalBackground(file: File | null): Promise<void> {
    if (!file) {
      await this.clearPersonalBackground();
      return;
    }

    const key = this.personalBackgroundStorageKey;
    await this.writePersonalBackgroundRecord(file, key);
    if (key !== this.personalBackgroundStorageKey) return;
    await this.restorePersonalBackground();
  }

  async clearPersonalBackground(): Promise<void> {
    const key = this.personalBackgroundStorageKey;
    await this.writePersonalBackgroundRecord(null, key);
    if (key !== this.personalBackgroundStorageKey) return;
    this.revokePersonalBackgroundObjectUrl();
    this.personalBackgroundImageUrl.set(null);
  }

  currentBackgroundImageUrl(): string | null {
    if (this.background().model !== 'Classic') return null;
    return this.personalBackgroundImageUrl() ?? this.backgroundImageUrl();
  }

  private async restorePersonalBackground(): Promise<void> {
    if (typeof window === 'undefined') {
      return;
    }

    const key = this.personalBackgroundStorageKey;
    const saved = await this.readPersonalBackgroundRecord(key);
    // Older versions kept one browser-wide image. An explicit removal must not revive it.
    const record =
      saved === undefined && backgroundsEnabled
        ? await this.readPersonalBackgroundRecord(this.legacyImageKey)
        : saved;
    if (key !== this.personalBackgroundStorageKey) return;
    if (!record) {
      this.revokePersonalBackgroundObjectUrl();
      this.personalBackgroundImageUrl.set(null);
      return;
    }

    const objectUrl = URL.createObjectURL(record);
    this.revokePersonalBackgroundObjectUrl();
    this.personalBackgroundObjectUrl = objectUrl;
    this.personalBackgroundImageUrl.set(objectUrl);
  }

  private revokePersonalBackgroundObjectUrl(): void {
    if (this.personalBackgroundObjectUrl) {
      URL.revokeObjectURL(this.personalBackgroundObjectUrl);
      this.personalBackgroundObjectUrl = null;
    }
  }

  private openBackgroundDb(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open('jano-appearance', 1);

      request.onupgradeneeded = () => {
        request.result.createObjectStore('settings');
      };

      request.onerror = () => reject(request.error ?? new Error('IndexedDB unavailable'));
      request.onsuccess = () => resolve(request.result);
    });
  }

  private async readPersonalBackgroundRecord(key: string): Promise<Blob | null | undefined> {
    if (typeof window === 'undefined' || typeof indexedDB === 'undefined') {
      return null;
    }

    const db = await this.openBackgroundDb();
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction('settings', 'readonly');
        const store = tx.objectStore('settings');
        const request = store.get(key);

        request.onsuccess = () => resolve(request.result);
        request.onerror = () =>
          reject(request.error ?? new Error('Could not read personal background'));
      });
    } finally {
      db.close();
    }
  }

  private async writePersonalBackgroundRecord(file: File | null, key: string): Promise<void> {
    if (typeof window === 'undefined' || typeof indexedDB === 'undefined') {
      throw new Error('IndexedDB unavailable');
    }

    const db = await this.openBackgroundDb();
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction('settings', 'readwrite');
        const store = tx.objectStore('settings');
        if (file || backgroundsEnabled) store.put(file, key);
        else store.delete(key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('Could not save personal background'));
      });
    } finally {
      db.close();
    }
  }
}
