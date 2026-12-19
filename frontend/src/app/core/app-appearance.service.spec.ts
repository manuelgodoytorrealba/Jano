import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Subject } from 'rxjs';
import { AppAppearanceService } from './app-appearance.service';
import { AppSettingsApi, PublicAppSettings } from './api/app-settings.api';

describe('background loading state', () => {
  let response: Subject<PublicAppSettings>;
  let service: AppAppearanceService;
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => undefined }));
    response = new Subject<PublicAppSettings>();
    TestBed.configureTestingModule({
      providers: [{ provide: AppSettingsApi, useValue: { getPublicSettings: () => response } }],
    });
    service = TestBed.inject(AppAppearanceService);
  });
  afterEach(() => {
    TestBed.resetTestingModule();
    vi.unstubAllGlobals();
  });
  it('never paints the retired global image during personal background restoration', () => {
    service.load().subscribe();
    response.next({
      backgroundImageUrl:
        '/uploads/app-backgrounds/optimized-34202682896a76b22a6ee43452a392928e5e4a76171baec02919c60209f2cf58.webp?v=2',
    });
    expect(service.currentBackgroundImageUrl()).toBeNull();
    service.personalBackgroundImageUrl.set('blob:photo');
    expect(service.currentBackgroundImageUrl()).toBe('blob:photo');
    service.background.set({ ...service.background(), model: 'Flow' });
    expect(service.currentBackgroundImageUrl()).toBeNull();
  });
  it('waits for settings and then keeps the configured background', () => {
    service.load().subscribe();
    expect(service.backgroundSettingsLoaded()).toBe(false);
    response.next({ backgroundImageUrl: '/uploads/app-backgrounds/custom.webp' });
    expect(service.backgroundSettingsLoaded()).toBe(true);
    expect(service.currentBackgroundImageUrl()).toBe('/uploads/app-backgrounds/custom.webp');
    response.complete();
  });
  it('keeps the last configured background if reloading settings fails', () => {
    service.setBackgroundImageUrl('/uploads/app-backgrounds/definitive.webp');
    service.load().subscribe();
    response.error(new Error('offline'));
    expect(service.currentBackgroundImageUrl()).toBe('/uploads/app-backgrounds/definitive.webp');
  });
  it('does not use a trial background when settings fail', () => {
    service.load().subscribe();
    response.error(new Error('offline'));
    expect(service.backgroundSettingsLoaded()).toBe(true);
    expect(service.currentBackgroundImageUrl()).toBeNull();
  });
});
