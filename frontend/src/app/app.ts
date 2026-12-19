import { supportsBackground } from './core/background';
import { backgroundsEnabled } from './lab.routes';
import { LayerComponent } from './background/layer.component';
import { PortraitGuardComponent } from './shared/ui/portrait-guard.component';
import { VisualSearchInputComponent } from './shared/discovery/visual-search-input.component';
import { DOCUMENT } from '@angular/common';
import { Component, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  NavigationStart,
  Router,
  RouterOutlet,
} from '@angular/router';
import { AppChromeComponent } from './shared/ui/app-chrome/app-chrome.component';
import { AppAppearanceService } from './core/app-appearance.service';
import { EntityRouteArtworkTransitionService } from './core/entity-route-artwork-transition.service';
import { CommonModule } from '@angular/common';
import { ViewportService } from './core/viewport.service';
import { filter } from 'rxjs';
import { NavigationMemoryService } from './core/navigation-memory.service';

@Component({
  selector: 'app-root',
  imports: [
    LayerComponent,
    CommonModule,
    RouterOutlet,
    AppChromeComponent,
    VisualSearchInputComponent,
    PortraitGuardComponent,
  ],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  protected readonly navigationMemory = inject(NavigationMemoryService);
  private readonly router = inject(Router);
  readonly backgroundsEnabled = backgroundsEnabled;
  readonly appearance = inject(AppAppearanceService);
  protected readonly artworkTransition = inject(EntityRouteArtworkTransitionService);
  private readonly viewport = inject(ViewportService);
  private readonly document = inject(DOCUMENT);
  protected readonly title = signal('jano-web-app');
  protected readonly routeTransitioning = signal(false);
  private readonly schedulePostNavigation =
    typeof globalThis.requestAnimationFrame === 'function'
      ? globalThis.requestAnimationFrame.bind(globalThis)
      : (callback: FrameRequestCallback) => setTimeout(() => callback(0), 0);

  constructor() {
    this.viewport.start();
    this.appearance.load().subscribe();
    this.router.events
      .pipe(
        filter(
          (event) =>
            event instanceof NavigationStart ||
            event instanceof NavigationEnd ||
            event instanceof NavigationCancel ||
            event instanceof NavigationError,
        ),
        takeUntilDestroyed(),
      )
      .subscribe((event) => {
        if (event instanceof NavigationStart) {
          this.routeTransitioning.set(true);
          return;
        }

        if (event instanceof NavigationCancel || event instanceof NavigationError) {
          this.artworkTransition.cancel();
        }

        this.schedulePostNavigation(() => {
          this.routeTransitioning.set(false);

          if (!this.isEntityDetailRoute() && this.artworkTransition.isActive()) {
            this.artworkTransition.cancel();
          }
        });
      });

    effect(() => {
      this.routeTransitioning();
      const light = this.appearance.resolvedTheme() === 'light';
      const isDetail = this.isPublicDetailRoute();
      const isMobile =
        typeof window !== 'undefined' && window.matchMedia('(max-width: 860px)').matches;
      const themeColor = isMobile
        ? light
          ? '#e7e2d8'
          : isDetail
            ? '#222222'
            : '#0d0d0d'
        : '#0a0a0a';
      this.setThemeColor(themeColor);
    });
  }

  hasCustomBackground() {
    return (
      this.backgroundsEnabled &&
      supportsBackground(this.routeUrl()) &&
      (this.appearance.background().model !== 'Classic' ||
        !!this.appearance.personalBackgroundImageUrl())
    );
  }

  isImmersiveRoute(): boolean {
    const url = this.routeUrl().split('?')[0];
    return url === '/entities' && !this.routeUrl().includes('?');
  }

  isEntitiesRoute(): boolean {
    const url = this.routeUrl().split('?')[0];
    return (
      url === '/home' || url === '/research' || url === '/entities' || url.startsWith('/entities/')
    );
  }

  isPublicDetailRoute(): boolean {
    const url = this.routeUrl().split(/[?#]/)[0];
    return this.isEntityDetailRoute() || /^\/research\/[^/]+$/.test(url);
  }

  isEntityDetailRoute(): boolean {
    return this.routeUrl().split('?')[0].startsWith('/entity/');
  }

  backgroundImageStyle(): string | null {
    if (!this.appearance.backgroundSettingsLoaded()) return 'none';
    const url = this.appearance.currentBackgroundImageUrl();
    return url ? `url("${url.replace(/"/g, '%22')}")` : null;
  }
  isAuthRoute(): boolean {
    return this.routeUrl().startsWith('/login') || this.routeUrl().startsWith('/register');
  }

  private routeUrl(): string {
    const url = this.router.url;
    const location = this.document.location;
    if (url === '/' && !this.router.navigated && location) {
      return `${location.pathname}${location.search}`;
    }
    return url;
  }

  private setThemeColor(color: string): void {
    const existing = this.document.querySelectorAll('meta[name="theme-color"]');

    if (existing.length) {
      existing.forEach((meta) => meta.setAttribute('content', color));
      return;
    }

    const meta = this.document.createElement('meta');
    meta.name = 'theme-color';
    meta.content = color;
    this.document.head.appendChild(meta);
  }
}
