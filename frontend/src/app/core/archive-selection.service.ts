import { isPlatformBrowser } from '@angular/common';
import { DestroyRef, Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';

const STORAGE_KEY = 'jano.archive.types';

@Injectable({ providedIn: 'root' })
export class ArchiveSelectionService {
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  readonly selected = signal<string[] | null>(this.read());
  readonly changes$ = toObservable(this.selected);

  constructor() {
    if (!this.browser) return;
    const update = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY || event.key === null) this.selected.set(this.read());
    };
    window.addEventListener('storage', update);
    inject(DestroyRef).onDestroy(() => window.removeEventListener('storage', update));
  }

  set(keys: string[] | null): void {
    const selected = keys === null ? null : [...new Set(keys)];
    this.selected.set(selected);
    if (!this.browser) return;
    try {
      if (selected === null) window.localStorage.removeItem(STORAGE_KEY);
      else window.localStorage.setItem(STORAGE_KEY, JSON.stringify(selected));
    } catch {
      /* The current visit still retains the selection when storage is unavailable. */
    }
  }

  private read(): string[] | null {
    if (!this.browser) return null;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw === null) return null;
      const keys: unknown = JSON.parse(raw);
      return Array.isArray(keys) && keys.every((key) => typeof key === 'string')
        ? [...new Set(keys)]
        : null;
    } catch {
      return null;
    }
  }
}
