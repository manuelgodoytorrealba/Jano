import { ApplicationRef, ElementRef, signal } from '@angular/core';
import { afterEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { BehaviorSubject, firstValueFrom, map, of } from 'rxjs';
import { ArchiveSelectionService } from '../../core/archive-selection.service';
import { EntitiesApi, EntitiesListParams } from '../../core/api/entities.api';
import { EntityRouteArtworkTransitionService } from '../../core/entity-route-artwork-transition.service';
import { HomeDecksApi } from '../../core/api/home-decks.api';
import { I18nService } from '../../core/i18n/i18n.service';
import { SeoService } from '../../core/seo/seo.service';
import { SearchApi } from '../../core/api/search.api';
import { TagsApi } from '../../core/api/tags.api';
import { AuthService } from '../../core/auth/auth.service';
import { NavigationMemoryService } from '../../core/navigation-memory.service';
import { EntitiesListComponent } from './entities-list.component';
import { EntitiesListFacade, EntitiesListPageVm } from './entities-list.facade';

describe('EntitiesListComponent filters', () => {
  const paramMap$ = new BehaviorSubject(convertToParamMap({ type: 'artwork' }));
  const queryParamMap$ = new BehaviorSubject(
    convertToParamMap({
      movement: 'surrealismo',
      period: 'siglo-xx',
      institution: 'Museo del Prado, Madrid',
      status: 'PUBLISHED',
      contentLevel: 'INTERMEDIATE',
    }),
  );

  let navigateCalls: Parameters<Router['navigate']>[] = [];
  let listCalls: EntitiesListParams[] = [];
  let archiveRecommendationCalls = 0;
  let archiveRecommendationParams: Array<{ page?: number }> = [];

  const routeStub = {
    paramMap: paramMap$.asObservable(),
    queryParamMap: queryParamMap$.asObservable(),
    snapshot: {
      data: {} as Record<string, unknown>,
      get queryParamMap() {
        return queryParamMap$.value;
      },
    },
  };

  const typeDefinitions = [
    ['ARTWORK', 'Obra', 'WORK'],
    ['ARTIST', 'Artista', 'PERSON'],
    ['ARTICLE', 'Artículo', 'WORK'],
    ['CONCEPT', 'Concepto', 'ABSTRACTION'],
    ['MOVEMENT', 'Movimiento', 'ABSTRACTION'],
    ['PERIOD', 'Periodo', 'ABSTRACTION'],
    ['PLACE', 'Lugar', 'PLACE'],
    ['TEXT', 'Texto', 'WORK'],
    ['EVENT', 'Evento', 'EVENT'],
    ['ORGANIZATION', 'Organización', 'ORGANIZATION'],
    ['MEME', 'Meme', 'ABSTRACTION'],
  ].map(([key, singularName, baseKind]) => ({
    id: `type-${key.toLowerCase()}`,
    key,
    singularName,
    pluralName: `${singularName}s`,
    icon: singularName.charAt(0),
    colorToken: 'blue',
    baseKind,
    systemType: key !== 'MEME',
  }));

  const apiStub = {
    list: (params: EntitiesListParams) => {
      listCalls.push(params);

      if (params?.type === 'MOVEMENT') {
        return of({
          items: [{ slug: 'surrealismo', title: 'Surrealismo' }],
          page: 1,
          limit: 60,
          total: 1,
          totalPages: 1,
        });
      }

      if (params?.type === 'PERIOD') {
        return of({
          items: [{ slug: 'siglo-xx', title: 'Siglo XX' }],
          page: 1,
          limit: 60,
          total: 1,
          totalPages: 1,
        });
      }

      const items =
        params?.movement === 'cubismo'
          ? [{ slug: 'guernica' }]
          : [{ slug: 'persistencia-1' }, { slug: 'persistencia-2' }, { slug: 'persistencia-3' }];

      return of({
        items,
        page: params?.page ?? 1,
        limit: params?.limit ?? 24,
        total: items.length,
        totalPages: 1,
      });
    },
    institutions: () => of(['Museo del Prado, Madrid', 'MoMA, New York']),
    nationalities: () => of(['España', 'México', 'Francia / Estados Unidos']),
    types: () => of(typeDefinitions),
  };

  const routerStub = {
    navigate: (...args: Parameters<Router['navigate']>) => {
      navigateCalls.push(args);
      return Promise.resolve(true);
    },
  };

  const tagsApiStub = {
    list: () =>
      of([
        {
          id: 'tag-1',
          slug: 'escultura',
          label: 'Escultura',
          category: 'medium',
          isActive: true,
        },
      ]),
  };

  const homeDecksApiStub = {
    listPublic: () => of([]),
  };

  const searchApiStub = {
    archiveRecommendations: (params: { page?: number }) => {
      archiveRecommendationParams.push(params);
      archiveRecommendationCalls += 1;
      return of({ items: [], page: 1, limit: 24, total: 0, totalPages: 1, personalized: false });
    },
  };

  const authStub = {
    user$: new BehaviorSubject<{ id: string; role: string } | null>(null),
  };

  const seoStub = {
    setPageMeta: () => undefined,
  };

  const artworkTransitionStub = {
    startNavigation: <T>(payload: T) => payload,
  };

  const i18nStub = {
    locale: signal('en'),
    t: (key: string) =>
      (
        ({
          'status.inReview': 'In review',
          'level.advanced': 'Advanced',
          'entities.type.artwork': 'Artworks',
          'entities.type.artist': 'Artists',
          'entities.type.movement': 'Movements',
          'entities.type.period': 'Periods',
          'entities.type.concept': 'Concepts',
          'search.kind.works': 'Works',
          'explorer.status': 'Status',
          'explorer.level': 'Level',
          'explorer.movement': 'Movement',
          'explorer.period': 'Period',
          'explorer.institution': 'Institution',
          'explorer.nationality': 'Nationality',
          'explorer.tag': 'Tag',
          'explorer.filterByTag': 'Filter by tag',
          'explorer.tagOptions': 'Tag options',
          'explorer.allTags': 'All tags',
          'explorer.filterByMovement': 'Filter by movement',
          'explorer.movementOptions': 'Movement options',
          'explorer.allMovements': 'All movements',
          'explorer.filterByPeriod': 'Filter by period',
          'explorer.periodOptions': 'Period options',
          'explorer.allPeriods': 'All periods',
          'explorer.filterByInstitution': 'Filter by institution',
          'explorer.institutionOptions': 'Institution options',
          'explorer.allInstitutions': 'All institutions',
          'explorer.filterByNationality': 'Filter by nationality',
          'explorer.nationalityOptions': 'Nationality options',
          'explorer.allNationalities': 'All nationalities',
        }) as Record<string, string>
      )[key] ?? key,
  };

  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.removeItem('jano.home.view');
    window.localStorage.removeItem('jano.archive.types');
  });

  beforeEach(async () => {
    window.localStorage.removeItem('jano.home.view');
    window.localStorage.removeItem('jano.archive.types');
    routeStub.snapshot.data = {};
    i18nStub.locale.set('en');
    authStub.user$.next(null);
    paramMap$.next(convertToParamMap({ type: 'artwork' }));
    queryParamMap$.next(
      convertToParamMap({
        movement: 'surrealismo',
        period: 'siglo-xx',
        institution: 'Museo del Prado, Madrid',
        status: 'PUBLISHED',
        contentLevel: 'INTERMEDIATE',
      }),
    );

    navigateCalls = [];
    listCalls = [];
    archiveRecommendationCalls = 0;
    archiveRecommendationParams = [];

    await TestBed.configureTestingModule({
      imports: [EntitiesListComponent],
      providers: [
        { provide: EntitiesApi, useValue: apiStub },
        { provide: ActivatedRoute, useValue: routeStub },
        { provide: Router, useValue: routerStub },
        { provide: TagsApi, useValue: tagsApiStub },
        { provide: HomeDecksApi, useValue: homeDecksApiStub },
        { provide: SearchApi, useValue: searchApiStub },
        { provide: AuthService, useValue: authStub },
        { provide: SeoService, useValue: seoStub },
        { provide: EntityRouteArtworkTransitionService, useValue: artworkTransitionStub },
        { provide: I18nService, useValue: i18nStub },
      ],
    })
      .overrideComponent(EntitiesListComponent, {
        set: { template: '' },
      })
      .compileComponents();
  });

  it('keeps the carousel interactive when rotating a tablet into portrait', () => {
    const component = TestBed.createComponent(EntitiesListComponent).componentInstance;
    vi.stubGlobal('innerWidth', 800);
    vi.stubGlobal('innerHeight', 1280);
    try {
      component.onWindowResize();
      expect(component.infoPanelOpen()).toBe(false);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('limits Home to selected active custom types, preserves an empty selection and restores all types', async () => {
    routeStub.snapshot.data = { discoveryFeed: true };
    paramMap$.next(convertToParamMap({}));
    queryParamMap$.next(convertToParamMap({}));
    const selection = TestBed.inject(ArchiveSelectionService);
    selection.set(['MEME', 'CONCEPT', 'REMOVED_TYPE']);
    const fixture = TestBed.createComponent(EntitiesListComponent);
    let latest: EntitiesListPageVm | null = null;
    const subscription = fixture.componentInstance.pageVm$.subscribe((vm) => (latest = vm));
    fixture.detectChanges();
    await fixture.whenStable();
    expect(listCalls.filter((x) => x.view === 'card').at(-1)?.types).toBe('MEME,CONCEPT');
    const count = listCalls.length;
    selection.set([]);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(listCalls.length).toBe(count);
    expect(latest!.noSelectedTypes).toBe(true);
    expect(latest!.results.items).toEqual([]);
    selection.set(null);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(
      listCalls
        .filter((x) => x.view === 'card')
        .at(-1)
        ?.types?.split(','),
    ).toContain('MEME');
    subscription.unsubscribe();
    fixture.destroy();
  });

  it('starts an empty-query feed immediately and sends only the latest debounced search', async () => {
    vi.useFakeTimers();
    const fixture = TestBed.createComponent(EntitiesListComponent);
    const facade = fixture.debugElement.injector.get(EntitiesListFacade);
    const subscription = facade.results$.subscribe();
    try {
      fixture.detectChanges();
      await vi.advanceTimersByTimeAsync(0);
      expect(listCalls.some((call) => call.view === 'card' && !call.q)).toBe(true);
      const initialCalls = listCalls.length;
      queryParamMap$.next(convertToParamMap({ q: 'pic' }));
      queryParamMap$.next(convertToParamMap({ q: 'picasso' }));
      expect(listCalls.length).toBe(initialCalls);
      await vi.advanceTimersByTimeAsync(299);
      expect(listCalls.length).toBe(initialCalls);
      await vi.advanceTimersByTimeAsync(1);
      expect(listCalls.at(-1)?.q).toBe('picasso');
      expect(listCalls.some((call) => call.q === 'pic')).toBe(false);
    } finally {
      subscription.unsubscribe();
      fixture.destroy();
      vi.useRealTimers();
    }
  });

  it('starts the home feed in Explorer and renews without dropping filters', async () => {
    routeStub.snapshot.data = { discoveryFeed: true };
    queryParamMap$.next(
      convertToParamMap({ movement: 'surrealismo', page: '2', seed: 'saved-visit' }),
    );
    const fixture = TestBed.createComponent(EntitiesListComponent);
    const component = fixture.componentInstance;
    await firstValueFrom(component.pageVm$);
    expect(component.viewMode).toBe('explore');
    expect(
      listCalls.some(
        (params) =>
          params.seed === 'saved-visit' && params.page === 2 && params.movement === 'surrealismo',
      ),
    ).toBe(true);
    component.activeIndex.set(2);
    component.renewSelection();
    expect(component.activeIndex()).toBe(0);
    const options = navigateCalls.at(-1)?.[1];
    expect(options?.queryParamsHandling).toBe('merge');
    expect(options?.queryParams?.['page']).toBe(1);
    expect(options?.queryParams?.['seed']).toMatch(/^[a-zA-Z0-9-]{1,64}$/);
    expect(options?.queryParams?.['seed']).not.toBe('saved-visit');
    fixture.destroy();
  });

  it('remembers the chosen home view across new visits and keeps it when renewing', () => {
    routeStub.snapshot.data = { discoveryFeed: true };
    const first = TestBed.createComponent(EntitiesListComponent);
    first.componentInstance.setView('list');
    expect(window.localStorage.getItem('jano.home.view')).toBe('list');
    first.destroy();
    const next = TestBed.createComponent(EntitiesListComponent);
    expect(next.componentInstance.viewMode).toBe('list');
    next.componentInstance.renewSelection();
    expect(next.componentInstance.viewMode).toBe('list');
    next.componentInstance.setView('explore');
    expect(window.localStorage.getItem('jano.home.view')).toBe('explore');
    next.destroy();
    const returned = TestBed.createComponent(EntitiesListComponent);
    expect(returned.componentInstance.viewMode).toBe('explore');
    returned.destroy();
  });

  it('restores the original visit view ahead of the saved home preference', () => {
    routeStub.snapshot.data = { discoveryFeed: true };
    window.localStorage.setItem('jano.home.view', 'explore');
    TestBed.overrideProvider(NavigationMemoryService, {
      useValue: {
        visit: () => ({ key: 'returning-home' }),
        read: (slot: string) => (slot === 'archive' ? { viewMode: 'list' } : null),
        write: () => undefined,
        register: () => undefined,
      },
    });
    const fixture = TestBed.createComponent(EntitiesListComponent);
    expect(fixture.componentInstance.viewMode).toBe('list');
    fixture.destroy();
  });

  it('keeps home preferences separate from category catalogs', () => {
    window.localStorage.setItem('jano.home.view', 'list');
    const fixture = TestBed.createComponent(EntitiesListComponent);
    expect(fixture.componentInstance.viewMode).toBe('explore');
    fixture.componentInstance.setView('explore');
    expect(window.localStorage.getItem('jano.home.view')).toBe('list');
    fixture.destroy();
  });

  it('falls back to Explorer and still switches views when storage is blocked', () => {
    routeStub.snapshot.data = { discoveryFeed: true };
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const fixture = TestBed.createComponent(EntitiesListComponent);
    expect(fixture.componentInstance.viewMode).toBe('explore');
    expect(() => fixture.componentInstance.setView('list')).not.toThrow();
    expect(fixture.componentInstance.viewMode).toBe('list');
    fixture.destroy();
  });

  it('reuses the exact catalog snapshot when rebuilding a visited page', async () => {
    const snapshots: Record<string, unknown> = {};
    TestBed.overrideProvider(NavigationMemoryService, {
      useValue: {
        visit: () => ({ key: 'original-page' }),
        read: (slot: string) => snapshots[slot] ?? null,
        write: (slot: string, value: unknown) => {
          snapshots[slot] = value;
        },
        register: () => undefined,
      },
    });
    const first = TestBed.createComponent(EntitiesListComponent);
    first.componentInstance.pageVm$.subscribe();
    first.detectChanges();
    await new Promise((resolve) => setTimeout(resolve, 350));
    const requests = listCalls.filter((params) => params.limit === 24).length;
    first.destroy();
    const returned = TestBed.createComponent(EntitiesListComponent);
    returned.componentInstance.pageVm$.subscribe();
    returned.detectChanges();
    await new Promise((resolve) => setTimeout(resolve, 350));
    expect(listCalls.filter((params) => params.limit === 24)).toHaveLength(requests);
    returned.destroy();
  });

  it('reloads localized content without resetting the page or explorer selection', async () => {
    queryParamMap$.next(convertToParamMap({ page: '3' }));
    const fixture = TestBed.createComponent(EntitiesListComponent);
    const component = fixture.componentInstance;
    const subscription = component.pageVm$.subscribe();
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve, 350));
    component.activeIndex.set(2);
    const previousCalls = listCalls.filter((params) => params.limit === 24).length;

    i18nStub.locale.set('es');
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve, 350));

    const requests = listCalls.filter((params) => params.limit === 24);
    expect(requests.length).toBeGreaterThan(previousCalls);
    expect(requests.at(-1)?.page).toBe(3);
    expect(component.activeIndex()).toBe(2);
    expect(navigateCalls).toEqual([]);
    subscription.unsubscribe();
  });

  it('loads the canonical kind catalog without applying a legacy type', async () => {
    paramMap$.next(convertToParamMap({}));
    queryParamMap$.next(convertToParamMap({ kind: 'WORK' }));

    const fixture = TestBed.createComponent(EntitiesListComponent);
    const component = fixture.componentInstance;
    let latest: EntitiesListPageVm | null = null;
    component.pageVm$.subscribe((value) => (latest = value));

    await new Promise((resolve) => setTimeout(resolve, 350));

    expect(latest).toBeTruthy();
    expect(listCalls.some((params) => params?.kind === 'WORK' && !params?.type)).toBe(true);
    fixture.destroy();
  });

  it('applies an active custom type from the route', async () => {
    paramMap$.next(convertToParamMap({ type: 'meme' }));
    queryParamMap$.next(convertToParamMap({}));

    const fixture = TestBed.createComponent(EntitiesListComponent);
    const component = fixture.componentInstance;
    const pageVm = await firstValueFrom(component.pageVm$);

    expect(pageVm.title).toBe('Meme');
    expect(listCalls.some((params) => params?.type === 'MEME')).toBe(true);
    fixture.destroy();
  });

  it('uses the public catalog instead of personalized archive recommendations anonymously', async () => {
    paramMap$.next(convertToParamMap({}));
    queryParamMap$.next(convertToParamMap({}));
    const fixture = TestBed.createComponent(EntitiesListComponent);
    const component = fixture.componentInstance;
    await firstValueFrom(component.pageVm$);

    expect(archiveRecommendationCalls).toBe(0);
    expect(listCalls.some((params) => !params.type && !params.q)).toBe(true);
    fixture.destroy();
  });

  it('continues personalized archive recommendations on subsequent pages', async () => {
    paramMap$.next(convertToParamMap({}));
    queryParamMap$.next(convertToParamMap({}));
    authStub.user$.next({ id: 'sister', role: 'USER' });
    const fixture = TestBed.createComponent(EntitiesListComponent);
    const subscription = fixture.componentInstance.pageVm$.subscribe();
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve, 350));
    expect(archiveRecommendationCalls).toBeGreaterThan(0);
    const initialCalls = archiveRecommendationCalls;

    queryParamMap$.next(convertToParamMap({ page: '2' }));
    await new Promise((resolve) => setTimeout(resolve, 350));
    expect(archiveRecommendationCalls).toBeGreaterThan(initialCalls);
    expect(archiveRecommendationParams.at(-1)?.page).toBe(2);
    subscription.unsubscribe();
    fixture.destroy();
  });

  it('reads movement and period from query params when loading the catalog vm', async () => {
    const fixture = TestBed.createComponent(EntitiesListComponent);
    const component = fixture.componentInstance;
    let latest: EntitiesListPageVm | null = null;

    component.pageVm$.subscribe((value) => {
      latest = value;
    });

    await new Promise((resolve) => setTimeout(resolve, 350));

    expect(latest).toBeTruthy();
    expect(
      listCalls.some(
        (params) =>
          params?.type === 'ARTWORK' &&
          params?.movement === 'surrealismo' &&
          params?.period === 'siglo-xx' &&
          params?.institution === 'Museo del Prado, Madrid' &&
          params?.nationality === undefined &&
          params?.status === 'PUBLISHED' &&
          params?.contentLevel === 'INTERMEDIATE',
      ),
    ).toBe(true);
  });

  it('reacts to query param changes and reissues the catalog request with the new movement slug', async () => {
    const fixture = TestBed.createComponent(EntitiesListComponent);
    const component = fixture.componentInstance;
    const emitted: EntitiesListPageVm[] = [];

    component.pageVm$.subscribe((value) => {
      emitted.push(value);
    });

    await new Promise((resolve) => setTimeout(resolve, 350));

    queryParamMap$.next(
      convertToParamMap({
        movement: 'cubismo',
        period: 'siglo-xx',
        institution: 'MoMA, New York',
        status: 'PUBLISHED',
        contentLevel: 'INTERMEDIATE',
      }),
    );

    await new Promise((resolve) => setTimeout(resolve, 350));

    expect(emitted.at(-1)?.results.items).toEqual([{ slug: 'guernica' }]);
    expect(
      listCalls.some((params) => params?.type === 'ARTWORK' && params?.movement === 'cubismo'),
    ).toBe(true);
    expect(
      listCalls.some(
        (params) => params?.type === 'ARTWORK' && params?.institution === 'MoMA, New York',
      ),
    ).toBe(true);
  });

  it('keeps institution combined with q and title sort for artwork catalogs', async () => {
    queryParamMap$.next(
      convertToParamMap({
        q: 'maman',
        movement: 'surrealismo',
        period: 'siglo-xx',
        institution: 'MoMA, New York',
        sort: 'title',
        status: 'PUBLISHED',
        contentLevel: 'INTERMEDIATE',
      }),
    );

    const fixture = TestBed.createComponent(EntitiesListComponent);
    const component = fixture.componentInstance;

    component.pageVm$.subscribe();

    await new Promise((resolve) => setTimeout(resolve, 350));

    expect(
      listCalls.some(
        (params) =>
          params?.type === 'ARTWORK' &&
          params?.q === 'maman' &&
          params?.sort === 'title' &&
          params?.movement === 'surrealismo' &&
          params?.period === 'siglo-xx' &&
          params?.institution === 'MoMA, New York',
      ),
    ).toBe(true);
  });

  it('re-centers the active explorer index when a new result set arrives', async () => {
    const fixture = TestBed.createComponent(EntitiesListComponent);
    const component = fixture.componentInstance;

    component.pageVm$.subscribe();

    await new Promise((resolve) => setTimeout(resolve, 350));
    expect(component.activeIndex()).toBe(0);

    component.activeIndex.set(2);

    queryParamMap$.next(
      convertToParamMap({
        movement: 'cubismo',
        period: 'siglo-xx',
        institution: 'MoMA, New York',
        status: 'PUBLISHED',
        contentLevel: 'INTERMEDIATE',
      }),
    );

    await new Promise((resolve) => setTimeout(resolve, 350));

    expect(component.activeIndex()).toBe(0);
  });

  it('continues to the next result page at its first entity and preserves the selection on duplicate emissions', async () => {
    const component = TestBed.createComponent(EntitiesListComponent).componentInstance;
    await new Promise((resolve) => setTimeout(resolve, 350));
    component.changeExplorerPage(1, 3);
    queryParamMap$.next(convertToParamMap({ page: '2' }));
    await new Promise((resolve) => setTimeout(resolve, 350));
    expect(component.activeIndex()).toBe(0);
    component.activeIndex.set(2);
    queryParamMap$.next(convertToParamMap({ page: '2' }));
    await new Promise((resolve) => setTimeout(resolve, 350));
    expect(component.activeIndex()).toBe(2);
    component.changeExplorerPage(-1, 3);
    queryParamMap$.next(convertToParamMap({ page: '1' }));
    await new Promise((resolve) => setTimeout(resolve, 350));
    expect(component.activeIndex()).toBe(2);
  });

  it('reuses a prefetched page and invalidates it when the filters change', async () => {
    queryParamMap$.next(convertToParamMap({}));
    const fetchPage = vi.fn(apiStub.list);
    TestBed.overrideProvider(EntitiesApi, { useValue: { ...apiStub, list: fetchPage } });
    const fixture = TestBed.createComponent(EntitiesListComponent);
    const facade = fixture.debugElement.injector.get(EntitiesListFacade);
    await new Promise((resolve) => setTimeout(resolve, 350));
    let ready!: () => void;
    vi.spyOn(TestBed.inject(ApplicationRef), 'whenStable').mockReturnValue(
      new Promise<void>((resolve) => {
        ready = resolve;
      }),
    );
    facade.prepareExplorerPages({ items: [], page: 1, limit: 24, total: 72, totalPages: 3 });
    expect(facade.explorerNextItems()).toEqual([]);
    expect(fetchPage.mock.calls.some(([params]) => params.page === 2)).toBe(false);
    ready();
    await Promise.resolve();
    expect(facade.explorerNextItems().map((item) => item.slug)).toEqual([
      'persistencia-1',
      'persistencia-2',
    ]);
    expect(
      fetchPage.mock.calls
        .map(([params]) => params)
        .filter((params) => params.page === 2 && params.limit === 24),
    ).toHaveLength(1);
    queryParamMap$.next(convertToParamMap({ page: '2' }));
    await new Promise((resolve) => setTimeout(resolve, 350));
    expect(
      fetchPage.mock.calls
        .map(([params]) => params)
        .filter((params) => params.page === 2 && params.limit === 24),
    ).toHaveLength(1);
    queryParamMap$.next(convertToParamMap({ page: '2', movement: 'cubismo' }));
    await new Promise((resolve) => setTimeout(resolve, 350));
    expect(
      fetchPage.mock.calls
        .map(([params]) => params)
        .filter((params) => params.page === 2 && params.movement === 'cubismo'),
    ).toHaveLength(1);
    expect(facade.explorerNextItems()).toEqual([]);
    fixture.destroy();
  });

  it('does not start a pending prefetch after leaving the explorer', async () => {
    const fixture = TestBed.createComponent(EntitiesListComponent);
    const facade = fixture.debugElement.injector.get(EntitiesListFacade);
    fixture.componentInstance.pageVm$.subscribe();
    await new Promise((resolve) => setTimeout(resolve, 350));
    let ready!: () => void;
    vi.spyOn(TestBed.inject(ApplicationRef), 'whenStable').mockReturnValue(
      new Promise<void>((resolve) => {
        ready = resolve;
      }),
    );
    const fetchPage = vi.spyOn(apiStub, 'list');
    facade.prepareExplorerPages({ items: [], page: 1, limit: 24, total: 72, totalPages: 3 });
    fixture.destroy();
    ready();
    await Promise.resolve();
    expect(fetchPage).not.toHaveBeenCalled();
  });

  it('scrolls to the start after the next list page arrives', async () => {
    const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    const component = TestBed.createComponent(EntitiesListComponent).componentInstance;
    await new Promise((resolve) => setTimeout(resolve, 350));
    const stage = document.createElement('div');
    stage.scrollTop = 900;
    component.listStage = new ElementRef(stage);
    component.nextPage(3);
    expect(scroll).not.toHaveBeenCalled();
    queryParamMap$.next(convertToParamMap({ page: '2' }));
    await new Promise((resolve) => setTimeout(resolve, 350));
    expect(scroll).toHaveBeenCalledWith({ top: 0, behavior: 'instant' });
    expect(stage.scrollTop).toBe(0);
    scroll.mockRestore();
  });

  it('resetFilters clears layers, movement and period along with the existing filter params', () => {
    const fixture = TestBed.createComponent(EntitiesListComponent);
    const component = fixture.componentInstance;

    component.resetFilters();

    expect(navigateCalls).toHaveLength(1);
    expect(navigateCalls[0][1]?.queryParams).toEqual({
      q: null,
      type: null,
      status: null,
      contentLevel: null,
      layers: null,
      movement: null,
      period: null,
      institution: null,
      nationality: null,
      tag: null,
      sort: null,
      page: 1,
    });
  });

  it('exposes readable labels for active status and content level filters', () => {
    const fixture = TestBed.createComponent(EntitiesListComponent);
    const component = fixture.componentInstance;

    expect(component.statusLabel('IN_REVIEW')).toBe('In review');
    expect(component.contentLevelLabel('ADVANCED')).toBe('Advanced');
  });

  it('setInstitution resets pagination and merges the institution query param', () => {
    const fixture = TestBed.createComponent(EntitiesListComponent);
    const component = fixture.componentInstance;

    component.setInstitution('MoMA, New York');

    expect(navigateCalls).toHaveLength(1);
    expect(navigateCalls[0][1]?.queryParams).toEqual({
      institution: 'MoMA, New York',
      page: 1,
    });
  });

  it('treats institution as an active visible filter only for artwork catalogs', async () => {
    queryParamMap$.next(
      convertToParamMap({
        institution: 'Museo del Prado, Madrid',
      }),
    );

    const fixture = TestBed.createComponent(EntitiesListComponent);
    const component = fixture.componentInstance;
    const visibleStates: boolean[] = [];

    component.pageVm$
      .pipe(map((value) => value.filterRail.hasVisibleFilterChips))
      .subscribe((value) => {
        visibleStates.push(value);
      });

    await new Promise((resolve) => setTimeout(resolve, 350));
    expect(visibleStates.at(-1)).toBe(true);

    paramMap$.next(convertToParamMap({ type: 'movement' }));

    await new Promise((resolve) => setTimeout(resolve, 350));
    expect(visibleStates.at(-1)).toBe(true);
  });

  it('keeps nationality combined with q, sort, movement and period for artist catalogs', async () => {
    paramMap$.next(convertToParamMap({ type: 'artist' }));
    queryParamMap$.next(
      convertToParamMap({
        q: 'louise',
        nationality: 'Francia / Estados Unidos',
        movement: 'arte-contemporaneo',
        period: 'siglo-xx',
        sort: 'title',
        status: 'PUBLISHED',
        contentLevel: 'INTERMEDIATE',
      }),
    );

    const fixture = TestBed.createComponent(EntitiesListComponent);
    const component = fixture.componentInstance;

    component.pageVm$.subscribe();

    await new Promise((resolve) => setTimeout(resolve, 350));

    expect(
      listCalls.some(
        (params) =>
          params?.type === 'ARTIST' &&
          params?.q === 'louise' &&
          params?.sort === 'title' &&
          params?.movement === 'arte-contemporaneo' &&
          params?.period === 'siglo-xx' &&
          params?.nationality === 'Francia / Estados Unidos' &&
          params?.institution === undefined,
      ),
    ).toBe(true);
  });

  it('setNationality resets pagination and merges the nationality query param', () => {
    paramMap$.next(convertToParamMap({ type: 'artist' }));
    const fixture = TestBed.createComponent(EntitiesListComponent);
    const component = fixture.componentInstance;

    navigateCalls = [];
    component.setNationality('México');

    expect(navigateCalls).toHaveLength(1);
    expect(navigateCalls[0][1]?.queryParams).toEqual({
      nationality: 'México',
      page: 1,
    });
  });

  it('treats nationality as an active visible filter only for artist catalogs', async () => {
    paramMap$.next(convertToParamMap({ type: 'artist' }));
    queryParamMap$.next(
      convertToParamMap({
        nationality: 'España',
      }),
    );

    const fixture = TestBed.createComponent(EntitiesListComponent);
    const component = fixture.componentInstance;
    const visibleStates: boolean[] = [];

    component.pageVm$
      .pipe(map((value) => value.filterRail.hasVisibleFilterChips))
      .subscribe((value) => {
        visibleStates.push(value);
      });

    await new Promise((resolve) => setTimeout(resolve, 350));
    expect(visibleStates.at(-1)).toBe(true);

    paramMap$.next(convertToParamMap({ type: 'artwork' }));

    await new Promise((resolve) => setTimeout(resolve, 350));
    expect(visibleStates.at(-1)).toBe(true);
  });

  it('ignores institution when the catalog type is not artwork', async () => {
    paramMap$.next(convertToParamMap({ type: 'artist' }));
    queryParamMap$.next(
      convertToParamMap({
        institution: 'Museo del Prado, Madrid',
        movement: 'surrealismo',
        period: 'siglo-xx',
      }),
    );

    const fixture = TestBed.createComponent(EntitiesListComponent);
    const component = fixture.componentInstance;

    component.pageVm$.subscribe();

    await new Promise((resolve) => setTimeout(resolve, 350));

    expect(
      listCalls.some(
        (params) =>
          params?.type === 'ARTIST' &&
          params?.movement === 'surrealismo' &&
          params?.period === 'siglo-xx' &&
          params?.institution === undefined,
      ),
    ).toBe(true);
  });

  it('cleans obsolete institution when switching from artwork to artist', async () => {
    queryParamMap$.next(
      convertToParamMap({
        movement: 'surrealismo',
        period: 'siglo-xx',
        institution: 'Museo del Prado, Madrid',
        status: 'PUBLISHED',
      }),
    );

    const fixture = TestBed.createComponent(EntitiesListComponent);
    fixture.componentInstance.pageVm$.subscribe();

    await new Promise((resolve) => setTimeout(resolve, 50));

    navigateCalls = [];
    paramMap$.next(convertToParamMap({ type: 'artist' }));

    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(
      navigateCalls.some(
        (call) =>
          call[1]?.queryParams?.['institution'] === null &&
          call[1]?.queryParamsHandling === 'merge' &&
          call[1]?.replaceUrl === true,
      ),
    ).toBe(true);
  });

  it('cleans all contextual params when switching to movement', async () => {
    queryParamMap$.next(
      convertToParamMap({
        movement: 'surrealismo',
        period: 'siglo-xx',
        institution: 'Museo del Prado, Madrid',
        nationality: 'España',
        status: 'PUBLISHED',
      }),
    );

    const fixture = TestBed.createComponent(EntitiesListComponent);
    fixture.componentInstance.pageVm$.subscribe();

    await new Promise((resolve) => setTimeout(resolve, 50));

    navigateCalls = [];
    paramMap$.next(convertToParamMap({ type: 'movement' }));

    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(
      navigateCalls.some(
        (call) =>
          call[1]?.queryParams?.['movement'] === null &&
          call[1]?.queryParams?.['period'] === null &&
          call[1]?.queryParams?.['institution'] === null &&
          call[1]?.queryParams?.['nationality'] === null &&
          call[1]?.queryParamsHandling === 'merge' &&
          call[1]?.replaceUrl === true,
      ),
    ).toBe(true);
  });

  it('keeps movement and period active for artist catalogs', async () => {
    paramMap$.next(convertToParamMap({ type: 'artist' }));
    queryParamMap$.next(
      convertToParamMap({
        movement: 'surrealismo',
        period: 'siglo-xx',
        institution: 'Museo del Prado, Madrid',
        nationality: 'España',
      }),
    );

    const fixture = TestBed.createComponent(EntitiesListComponent);
    const component = fixture.componentInstance;

    component.pageVm$.subscribe();

    await new Promise((resolve) => setTimeout(resolve, 350));

    expect(
      listCalls.some(
        (params) =>
          params?.type === 'ARTIST' &&
          params?.movement === 'surrealismo' &&
          params?.period === 'siglo-xx' &&
          params?.nationality === 'España' &&
          params?.institution === undefined,
      ),
    ).toBe(true);
  });

  it('ignores movement, period and institution for concept catalogs', async () => {
    paramMap$.next(convertToParamMap({ type: 'concept' }));
    queryParamMap$.next(
      convertToParamMap({
        movement: 'surrealismo',
        period: 'siglo-xx',
        institution: 'Museo del Prado, Madrid',
        nationality: 'España',
        status: 'PUBLISHED',
        contentLevel: 'INTERMEDIATE',
      }),
    );

    const fixture = TestBed.createComponent(EntitiesListComponent);
    const component = fixture.componentInstance;

    component.pageVm$.subscribe();

    await new Promise((resolve) => setTimeout(resolve, 350));

    expect(
      listCalls.some(
        (params) =>
          params?.type === 'CONCEPT' &&
          params?.movement === undefined &&
          params?.period === undefined &&
          params?.institution === undefined &&
          params?.nationality === undefined &&
          params?.status === 'PUBLISHED' &&
          params?.contentLevel === 'INTERMEDIATE',
      ),
    ).toBe(true);
  });

  it('ignores institution and nationality for movement and period catalogs', async () => {
    paramMap$.next(convertToParamMap({ type: 'movement' }));
    queryParamMap$.next(
      convertToParamMap({
        institution: 'Museo del Prado, Madrid',
        nationality: 'España',
        status: 'PUBLISHED',
      }),
    );

    const movementFixture = TestBed.createComponent(EntitiesListComponent);
    movementFixture.componentInstance.pageVm$.subscribe();

    await new Promise((resolve) => setTimeout(resolve, 350));

    expect(
      listCalls.some(
        (params) =>
          params?.type === 'MOVEMENT' &&
          params?.institution === undefined &&
          params?.nationality === undefined &&
          params?.status === 'PUBLISHED',
      ),
    ).toBe(true);

    listCalls = [];
    paramMap$.next(convertToParamMap({ type: 'period' }));

    const periodFixture = TestBed.createComponent(EntitiesListComponent);
    periodFixture.componentInstance.pageVm$.subscribe();

    await new Promise((resolve) => setTimeout(resolve, 350));

    expect(
      listCalls.some(
        (params) =>
          params?.type === 'PERIOD' &&
          params?.institution === undefined &&
          params?.nationality === undefined &&
          params?.status === 'PUBLISHED',
      ),
    ).toBe(true);
  });
});
