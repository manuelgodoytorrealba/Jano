import { ApplicationRef, DestroyRef, Injectable, NgZone, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import {
  combineLatest,
  catchError,
  debounce,
  timer,
  filter,
  distinctUntilChanged,
  map,
  shareReplay,
  of,
  switchMap,
  tap,
  finalize,
  throwError,
  Observable,
} from 'rxjs';
import { EntitiesApi } from '../../core/api/entities.api';
import {
  PublicEntityListItem,
  PublicEntityListResponse,
  PublicEntityTypeDefinition,
} from '../../core/api/entities.models';
import {
  EntityArtworkTransitionPayload,
  EntityRouteArtworkTransitionService,
} from '../../core/entity-route-artwork-transition.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { SeoService } from '../../core/seo/seo.service';
import { ArchiveSelectionService } from '../../core/archive-selection.service';
import { SearchApi } from '../../core/api/search.api';
import { Tag, TagsApi } from '../../core/api/tags.api';
import { AuthService } from '../../core/auth/auth.service';
import { NavigationMemoryService } from '../../core/navigation-memory.service';

export type Sort = 'recent' | 'title' | 'relevance';
export type Status = 'DRAFT' | 'IN_REVIEW' | 'PUBLISHED' | '';
export type Level = 'BASIC' | 'INTERMEDIATE' | 'ADVANCED' | '';
export type FilterMenuKey = 'type' | 'movement' | 'period' | 'institution' | 'nationality' | 'tag';
export type EntityListVm = PublicEntityListResponse<PublicEntityListItem>;
export type TagFilterOption = Pick<Tag, 'slug' | 'label' | 'category'>;
export type EntitiesListActiveFilterKey =
  | 'status'
  | 'contentLevel'
  | 'type'
  | 'movement'
  | 'period'
  | 'institution'
  | 'nationality'
  | 'tag';

type FilterOption = { slug: string; title: string };
type FilterSupport = {
  movement: boolean;
  period: boolean;
  institution: boolean;
  nationality: boolean;
};
type EntitiesListFilterOptionVm = { slug: string; label: string };
type EntitiesListQueryState = {
  types: string[] | null;
  layers: string;
  seed: string;
  title: string;
  type: string;
  typeLabel: string;
  typeOptions: FilterOption[];
  kind: EntitiesListKind;
  q: string;
  page: number;
  status: Status;
  contentLevel: Level;
  movement: string;
  period: string;
  institution: string;
  nationality: string;
  tag: string;
  sort: Sort;
  filterSupport: FilterSupport;
};

export type EntitiesListActiveFilterChipVm = {
  key: EntitiesListActiveFilterKey;
  label: string;
  value: string;
  advanced?: boolean;
};

export type EntitiesListSelectFilterVm = {
  key: FilterMenuKey;
  label: string;
  ariaLabel: string;
  optionsLabel: string;
  allLabel: string;
  selectedValue: string;
  selectedLabel: string;
  options: EntitiesListFilterOptionVm[];
};

export type EntitiesListFilterRailVm = {
  searchQuery: string;
  hasActiveFilters: boolean;
  hasVisibleFilterChips: boolean;
  hasAdvancedFilters: boolean;
  activeFilterChips: EntitiesListActiveFilterChipVm[];
  selects: EntitiesListSelectFilterVm[];
  sort: Sort;
  canSortByRelevance: boolean;
  status: Status;
  contentLevel: Level;
  resultsTotal: number;
  page: number;
  totalPages: number;
};

export type EntitiesListPageVm = {
  title: string;
  type: string;
  query: string;
  recommendationsActive: boolean;
  noSelectedTypes: boolean;
  homeTypesLabel: string;
  results: EntityListVm;
  filterRail: EntitiesListFilterRailVm;
};

const STATUS_KEYS: Record<Exclude<Status, ''>, string> = {
  DRAFT: 'status.draft',
  IN_REVIEW: 'status.inReview',
  PUBLISHED: 'status.published',
};

const CONTENT_LEVEL_KEYS: Record<Exclude<Level, ''>, string> = {
  BASIC: 'level.basic',
  INTERMEDIATE: 'level.intermediate',
  ADVANCED: 'level.advanced',
};

const FILTER_SUPPORT_BY_TYPE: Record<string, FilterSupport> = {
  ARTIST: { movement: true, period: true, institution: false, nationality: true },
  ARTICLE: { movement: false, period: false, institution: false, nationality: false },
  ARTWORK: { movement: true, period: true, institution: true, nationality: false },
  MOVEMENT: { movement: false, period: false, institution: false, nationality: false },
  PERIOD: { movement: false, period: false, institution: false, nationality: false },
  CONCEPT: { movement: false, period: false, institution: false, nationality: false },
};

const TYPE_ROUTE_LABELS: Record<string, string> = {
  artwork: 'entities.type.artwork',
  article: 'entities.type.article',
  artist: 'entities.type.artist',
  movement: 'entities.type.movement',
  period: 'entities.type.period',
  concept: 'entities.type.concept',
  place: 'entities.type.place',
  text: 'entities.type.text',
  event: 'search.kind.events',
  organization: 'search.kind.organizations',
};
const KNOWLEDGE_KINDS = [
  'PERSON',
  'WORK',
  'ABSTRACTION',
  'EVENT',
  'PLACE',
  'ORGANIZATION',
] as const;
type EntitiesListKind = (typeof KNOWLEDGE_KINDS)[number] | '';
const KIND_LABEL_KEYS: Record<Exclude<EntitiesListKind, ''>, string> = {
  PERSON: 'search.kind.people',
  WORK: 'search.kind.works',
  ABSTRACTION: 'search.kind.abstractions',
  EVENT: 'search.kind.events',
  PLACE: 'search.kind.places',
  ORGANIZATION: 'search.kind.organizations',
};

@Injectable()
export class EntitiesListFacade {
  private readonly api = inject(EntitiesApi);
  private readonly searchApi = inject(SearchApi);
  private readonly tagsApi = inject(TagsApi);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly artworkTransition = inject(EntityRouteArtworkTransitionService);
  private readonly seo = inject(SeoService);
  private readonly i18n = inject(I18nService);

  private readonly locale$ = toObservable(this.i18n.locale);

  private readonly navigation = inject(NavigationMemoryService);
  readonly isDiscoveryFeed = this.route.snapshot.data?.['discoveryFeed'] === true;
  readonly feedLoading = signal(false);
  readonly feedError = signal(false);
  private readonly initialFeedSeed = this.isDiscoveryFeed
    ? (this.navigation.read<string>('feed-seed') ?? crypto.randomUUID())
    : '';
  private lastFeedResults: EntityListVm | null = null;

  private readonly destroyRef = inject(DestroyRef);
  private readonly zone = inject(NgZone);
  private readonly appRef = inject(ApplicationRef);
  private explorerQueryKey = '';
  private explorerQuery: {
    state: EntitiesListQueryState;
    query: string;
    personalized: boolean;
  } | null = null;
  private readonly explorerPages = new Map<number, Observable<EntityListVm>>();
  readonly explorerPreviousItems = signal<PublicEntityListItem[]>([]);
  readonly explorerNextItems = signal<PublicEntityListItem[]>([]);
  private explorerPage = 0;
  private explorerResults: EntityListVm | null = null;

  private readonly limit = 24;
  private readonly contextualFilterKeys = [
    'movement',
    'period',
    'institution',
    'nationality',
  ] as const;

  readonly movementOptions$ = this.api
    .list({
      view: 'options',
      type: 'MOVEMENT',
      limit: 60,
      page: 1,
      sort: 'title',
      status: 'PUBLISHED',
    })
    .pipe(
      map((result) => this.toFilterOptions(result.items ?? [])),
      shareReplay({ bufferSize: 1, refCount: true }),
    );

  readonly periodOptions$ = this.api
    .list({
      view: 'options',
      type: 'PERIOD',
      limit: 60,
      page: 1,
      sort: 'title',
      status: 'PUBLISHED',
    })
    .pipe(
      map((result) => this.toFilterOptions(result.items ?? [])),
      shareReplay({ bufferSize: 1, refCount: true }),
    );

  readonly institutionOptions$ = this.api.institutions().pipe(
    map((items) => (items ?? []).map((item) => ({ slug: item, title: item }))),
    shareReplay({ bufferSize: 1, refCount: true }),
  );

  readonly nationalityOptions$ = this.api.nationalities().pipe(
    map((items) => (items ?? []).map((item) => ({ slug: item, title: item }))),
    shareReplay({ bufferSize: 1, refCount: true }),
  );

  readonly tagOptions$ = this.tagsApi.list().pipe(
    map((items) =>
      (items ?? [])
        .filter((item) => item.isActive !== false)
        .map((item) => ({
          slug: item.slug,
          label: item.label,
          category: item.category,
        })),
    ),
    shareReplay({ bufferSize: 1, refCount: true }),
  );

  readonly typeDefinitions$ = this.api.types().pipe(shareReplay({ bufferSize: 1, refCount: true }));

  private readonly selection = inject(ArchiveSelectionService);

  readonly queryState$ = combineLatest([
    this.route.paramMap,
    this.route.queryParamMap,
    this.typeDefinitions$,
    this.locale$,
    this.selection.changes$,
  ]).pipe(
    map(([paramMap, queryParamMap, typeDefinitions, _locale, selectedTypes]) => {
      const routeTypeSlug = (paramMap.get('type') ?? '').toLowerCase();
      const queryTypeSlug = (queryParamMap.get('type') ?? '').toLowerCase();
      const typesBySlug = new Map(
        typeDefinitions.map((definition) => [definition.key.toLowerCase(), definition]),
      );
      const typeDefinition = typesBySlug.get(routeTypeSlug) ?? typesBySlug.get(queryTypeSlug);
      const type = typeDefinition?.key ?? '';
      const typeLabel = this.typeLabel(typeDefinition);
      const requestedKind = (queryParamMap.get('kind') ?? '').trim().toUpperCase();
      const kind =
        !type && KNOWLEDGE_KINDS.includes(requestedKind as (typeof KNOWLEDGE_KINDS)[number])
          ? (requestedKind as EntitiesListKind)
          : '';

      return {
        types: this.isDiscoveryFeed
          ? (selectedTypes ?? typeDefinitions.map((type) => type.key)).filter((key) =>
              typeDefinitions.some((type) => type.key === key),
            )
          : null,
        seed: this.isDiscoveryFeed
          ? /^[a-zA-Z0-9-]{1,64}$/.test(queryParamMap.get('seed') ?? '')
            ? queryParamMap.get('seed')!
            : this.initialFeedSeed
          : '',
        title: type ? typeLabel : kind ? this.i18n.t(KIND_LABEL_KEYS[kind]) : 'Explorar',
        type,
        typeLabel,
        typeOptions: typeDefinitions.map((definition) => ({
          slug: definition.key.toLowerCase(),
          title: this.typeLabel(definition),
        })),
        kind,
        q: (queryParamMap.get('q') ?? '').trim(),
        page: this.toPositiveInt(queryParamMap.get('page')),
        status: this.normalizeStatus(queryParamMap.get('status')),
        contentLevel: this.normalizeContentLevel(queryParamMap.get('contentLevel')),
        movement: (queryParamMap.get('movement') ?? '').trim(),
        period: (queryParamMap.get('period') ?? '').trim(),
        institution: (queryParamMap.get('institution') ?? '').trim(),
        nationality: (queryParamMap.get('nationality') ?? '').trim(),
        tag: (queryParamMap.get('tag') ?? '').trim(),
        layers: queryParamMap.get('layers') ?? '',
        sort: this.normalizeSort(queryParamMap.get('sort'), queryParamMap.get('q')),
        filterSupport: this.filterSupportForType(type),
      } satisfies EntitiesListQueryState;
    }),
    distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
    shareReplay({ bufferSize: 1, refCount: true }),
  );

  readonly results$ = combineLatest([
    this.queryState$.pipe(
      map((state) => state.q),
      distinctUntilChanged(),
      debounce((query) => (query ? timer(300) : of(0))),
    ),
    this.queryState$,
    this.auth.user$,
    this.locale$,
  ]).pipe(
    filter(([debouncedQuery, state]) => debouncedQuery === state.q),
    switchMap(([debouncedQuery, state, user]) => {
      const signature = JSON.stringify({
        state,
        query: debouncedQuery,
        locale: this.i18n.locale(),
        user: user?.id,
      });
      const queryKey = JSON.stringify({
        state: { ...state, page: 0 },
        query: debouncedQuery,
        locale: this.i18n.locale(),
        user: user?.id,
      });
      if (queryKey !== this.explorerQueryKey) {
        this.explorerQueryKey = queryKey;
        this.explorerPages.clear();
        this.explorerResults = null;
        this.explorerPreviousItems.set([]);
        this.explorerNextItems.set([]);
      }
      for (const page of this.explorerPages.keys()) {
        if (Math.abs(page - state.page) > 1) this.explorerPages.delete(page);
      }
      if (
        this.isDiscoveryFeed &&
        this.explorerQuery &&
        JSON.stringify({ ...this.explorerQuery.state, seed: '', page: 0 }) !==
          JSON.stringify({ ...state, seed: '', page: 0 })
      )
        this.lastFeedResults = null;
      this.explorerQuery = {
        state,
        query: debouncedQuery,
        personalized:
          !!user && !this.isDiscoveryFeed && this.shouldUseArchiveRecommendations(state),
      };
      const cached = this.navigation.read<{ signature: string; results: EntityListVm }>('catalog');
      if (cached?.signature === signature) {
        this.explorerPages.set(state.page, of(cached.results));
        this.explorerResults = cached.results;
        if (this.isDiscoveryFeed) this.lastFeedResults = cached.results;
        return of(cached.results);
      }
      const key = this.navigation.visit().key;
      const request = this.explorerPageRequest(state.page);
      if (this.isDiscoveryFeed) {
        this.feedLoading.set(true);
        this.feedError.set(false);
      }
      return request.pipe(
        tap((results) => {
          this.explorerResults = results;
          if (this.isDiscoveryFeed) this.lastFeedResults = results;
          this.navigation.write('catalog', { signature, results }, key);
        }),
        catchError((error: unknown) => {
          if (!this.isDiscoveryFeed) return throwError(() => error);
          this.feedError.set(true);
          return of(
            this.lastFeedResults ?? {
              items: [],
              page: 1,
              limit: this.limit,
              total: 0,
              totalPages: 1,
            },
          );
        }),
        finalize(() => this.feedLoading.set(false)),
      );
    }),
    shareReplay({ bufferSize: 1, refCount: true }),
  );

  readonly pageVm$ = combineLatest([
    this.queryState$,
    this.results$,
    this.auth.user$,
    this.movementOptions$,
    this.periodOptions$,
    this.institutionOptions$,
    this.nationalityOptions$,
    this.tagOptions$,
  ]).pipe(
    map(
      ([
        state,
        results,
        user,
        movementOptions,
        periodOptions,
        institutionOptions,
        nationalityOptions,
        tagOptions,
      ]) => {
        const movementLabel = this.findOptionLabel(movementOptions, state.movement);
        const periodLabel = this.findOptionLabel(periodOptions, state.period);
        const institutionLabel = this.findOptionLabel(institutionOptions, state.institution);
        const nationalityLabel = this.findOptionLabel(nationalityOptions, state.nationality);
        const tagLabel = tagOptions.find((item) => item.slug === state.tag)?.label ?? state.tag;

        const activeFilterChips: EntitiesListActiveFilterChipVm[] = [];

        if (state.type) {
          activeFilterChips.push({
            key: 'type',
            label: this.i18n.t('explorer.type'),
            value: state.typeLabel,
          });
        }

        if (user?.role === 'ADMIN' && state.status) {
          activeFilterChips.push({
            key: 'status',
            label: this.i18n.t('explorer.status'),
            value: this.statusLabel(state.status),
            advanced: true,
          });
        }

        if (user?.role === 'ADMIN' && state.contentLevel) {
          activeFilterChips.push({
            key: 'contentLevel',
            label: this.i18n.t('explorer.level'),
            value: this.contentLevelLabel(state.contentLevel),
            advanced: true,
          });
        }

        if (state.filterSupport.movement && state.movement) {
          activeFilterChips.push({
            key: 'movement',
            label: this.i18n.t('explorer.movement'),
            value: movementLabel,
          });
        }

        if (state.filterSupport.period && state.period) {
          activeFilterChips.push({
            key: 'period',
            label: this.i18n.t('explorer.period'),
            value: periodLabel,
          });
        }

        if (state.filterSupport.institution && state.institution) {
          activeFilterChips.push({
            key: 'institution',
            label: this.i18n.t('explorer.institution'),
            value: institutionLabel,
          });
        }

        if (state.filterSupport.nationality && state.nationality) {
          activeFilterChips.push({
            key: 'nationality',
            label: this.i18n.t('explorer.nationality'),
            value: nationalityLabel,
          });
        }

        if (state.tag) {
          activeFilterChips.push({
            key: 'tag',
            label: this.i18n.t('explorer.tag'),
            value: tagLabel,
          });
        }

        const selects: EntitiesListSelectFilterVm[] = [
          this.createSelectVm({
            key: 'type',
            label: this.i18n.t('explorer.type'),
            ariaLabel: this.i18n.t('explorer.filterByType'),
            optionsLabel: this.i18n.t('explorer.typeOptions'),
            allLabel: this.i18n.t('explorer.allTypes'),
            selectedValue: state.type.toLowerCase(),
            selectedLabel: state.type ? state.typeLabel : this.i18n.t('explorer.allTypes'),
            options: state.typeOptions,
          }),
          {
            key: 'tag',
            label: this.i18n.t('explorer.tag'),
            ariaLabel: this.i18n.t('explorer.filterByTag'),
            optionsLabel: this.i18n.t('explorer.tagOptions'),
            allLabel: this.i18n.t('explorer.allTags'),
            selectedValue: state.tag,
            selectedLabel: state.tag ? tagLabel : this.i18n.t('explorer.allTags'),
            options: tagOptions.map((item) => ({ slug: item.slug, label: item.label })),
          },
        ];

        if (state.filterSupport.movement) {
          selects.push(
            this.createSelectVm({
              key: 'movement',
              label: this.i18n.t('explorer.movement'),
              ariaLabel: this.i18n.t('explorer.filterByMovement'),
              optionsLabel: this.i18n.t('explorer.movementOptions'),
              allLabel: this.i18n.t('explorer.allMovements'),
              selectedValue: state.movement,
              selectedLabel: state.movement ? movementLabel : this.i18n.t('explorer.allMovements'),
              options: movementOptions,
            }),
          );
        }

        if (state.filterSupport.period) {
          selects.push(
            this.createSelectVm({
              key: 'period',
              label: this.i18n.t('explorer.period'),
              ariaLabel: this.i18n.t('explorer.filterByPeriod'),
              optionsLabel: this.i18n.t('explorer.periodOptions'),
              allLabel: this.i18n.t('explorer.allPeriods'),
              selectedValue: state.period,
              selectedLabel: state.period ? periodLabel : this.i18n.t('explorer.allPeriods'),
              options: periodOptions,
            }),
          );
        }

        if (state.filterSupport.institution) {
          selects.push(
            this.createSelectVm({
              key: 'institution',
              label: this.i18n.t('explorer.institution'),
              ariaLabel: this.i18n.t('explorer.filterByInstitution'),
              optionsLabel: this.i18n.t('explorer.institutionOptions'),
              allLabel: this.i18n.t('explorer.allInstitutions'),
              selectedValue: state.institution,
              selectedLabel: state.institution
                ? institutionLabel
                : this.i18n.t('explorer.allInstitutions'),
              options: institutionOptions,
            }),
          );
        }

        if (state.filterSupport.nationality) {
          selects.push(
            this.createSelectVm({
              key: 'nationality',
              label: this.i18n.t('explorer.nationality'),
              ariaLabel: this.i18n.t('explorer.filterByNationality'),
              optionsLabel: this.i18n.t('explorer.nationalityOptions'),
              allLabel: this.i18n.t('explorer.allNationalities'),
              selectedValue: state.nationality,
              selectedLabel: state.nationality
                ? nationalityLabel
                : this.i18n.t('explorer.allNationalities'),
              options: nationalityOptions,
            }),
          );
        }

        const filterRail: EntitiesListFilterRailVm = {
          searchQuery: state.q,
          hasActiveFilters: !!(
            state.q ||
            state.type ||
            state.status ||
            state.contentLevel ||
            (state.filterSupport.movement && state.movement) ||
            (state.filterSupport.period && state.period) ||
            (state.filterSupport.institution && state.institution) ||
            (state.filterSupport.nationality && state.nationality) ||
            state.tag
          ),
          hasVisibleFilterChips: activeFilterChips.length > 0,
          hasAdvancedFilters: user?.role === 'ADMIN' && !!(state.status || state.contentLevel),
          activeFilterChips,
          selects,
          sort: state.sort,
          canSortByRelevance: !!state.q,
          status: state.status,
          contentLevel: state.contentLevel,
          resultsTotal: results.total,
          page: results.page,
          totalPages: results.totalPages,
        };

        return {
          title: state.title,
          type: state.type,
          query: state.q,
          noSelectedTypes: state.types?.length === 0,
          homeTypesLabel:
            !this.isDiscoveryFeed || this.selection.selected() === null
              ? ''
              : state.typeOptions
                  .filter((option) => state.types!.includes(option.slug.toUpperCase()))
                  .map((option) => option.title)
                  .join(' · '),
          recommendationsActive: Boolean((results as { personalized?: boolean }).personalized),
          results,
          filterRail,
        } satisfies EntitiesListPageVm;
      },
    ),
    shareReplay({ bufferSize: 1, refCount: true }),
  );

  constructor() {
    if (this.isDiscoveryFeed) {
      this.navigation.write('feed-seed', this.initialFeedSeed);
      this.selection.changes$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((keys) => {
        const scope = JSON.stringify(keys);
        const previous = this.navigation.read<string>('feed-types');
        this.navigation.write('feed-types', scope);
        if (previous != null && previous !== scope)
          void this.navigateQuery({ seed: crypto.randomUUID(), page: 1 });
      });
    }
    combineLatest([this.queryState$, this.route.queryParamMap])
      .pipe(
        map(([state, queryParamMap]) => this.obsoleteQueryParamsForType(state.type, queryParamMap)),
        distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
        tap((obsolete) => {
          if (!obsolete) {
            return;
          }

          void this.router.navigate([], {
            relativeTo: this.route,
            queryParams: obsolete,
            queryParamsHandling: 'merge',
            replaceUrl: true,
          });
        }),
      )
      .subscribe();

    this.queryState$
      .pipe(
        tap((state) => {
          const normalizedTitle = state.title || 'Entities';
          const normalizedQuery = state.q.trim();
          const pageTitle = this.isDiscoveryFeed
            ? `${this.i18n.t('nav.discover')} | JANO`
            : normalizedQuery
              ? `Search ${normalizedTitle} for "${normalizedQuery}" | JANO`
              : `${normalizedTitle} | JANO`;
          const description = normalizedQuery
            ? `Browse JANO results for "${normalizedQuery}" inside ${normalizedTitle.toLowerCase()}.`
            : `Explore ${normalizedTitle.toLowerCase()} in JANO with visual browsing and editorial filters.`;
          const typeSlug = (state.type ?? '').trim().toLowerCase();
          const basePath = this.isDiscoveryFeed
            ? '/home'
            : typeSlug
              ? `/entities/${typeSlug}`
              : '/entities';
          const params = new URLSearchParams();
          if (state.kind) params.set('kind', state.kind);
          if (normalizedQuery) params.set('q', normalizedQuery);
          const path = params.size ? `${basePath}?${params}` : basePath;

          this.seo.setPageMeta({ title: pageTitle, description, path });
        }),
      )
      .subscribe();
  }

  prepareExplorerPages(results: EntityListVm | null = this.explorerResults): void {
    if (!results || !this.explorerQuery) return;
    this.explorerPage = results.page;
    const queryKey = this.explorerQueryKey;
    this.explorerPreviousItems.set([]);
    this.explorerNextItems.set([]);
    for (const page of this.explorerPages.keys()) {
      if (Math.abs(page - results.page) > 1) this.explorerPages.delete(page);
    }
    // Prefetch must not delay hydration's event replay while waiting for adjacent pages.
    this.zone.runOutsideAngular(() => {
      void this.appRef.whenStable().then(() => {
        if (
          this.destroyRef.destroyed ||
          queryKey !== this.explorerQueryKey ||
          this.explorerPage !== results.page
        )
          return;
        for (const direction of [-1, 1] as const) {
          const page = results.page + direction;
          if (page < 1 || page > results.totalPages) continue;
          this.explorerPageRequest(page)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
              next: (neighbor) => {
                if (queryKey !== this.explorerQueryKey || this.explorerPage !== results.page)
                  return;
                this.zone.run(() => {
                  if (direction === -1) this.explorerPreviousItems.set(neighbor.items.slice(-2));
                  else this.explorerNextItems.set(neighbor.items.slice(0, 2));
                });
              },
              // A failed prefetch must remain retryable through normal page navigation.
              error: () => undefined,
            });
        }
      });
    });
  }

  private explorerPageRequest(page: number): Observable<EntityListVm> {
    const cached = this.explorerPages.get(page);
    if (cached) return cached;
    const context = this.explorerQuery!;
    const state = { ...context.state, page };
    const query = context.query;
    const personalized = context.personalized;
    if (this.isDiscoveryFeed && state.types?.length === 0) {
      return of({ items: [], total: 0, page: 1, limit: this.limit, totalPages: 1 });
    }
    const request = personalized
      ? this.searchApi.archiveRecommendations({
          ...(state.type ? { type: state.type } : {}),
          limit: this.limit,
          page: state.page,
        })
      : this.api.list({
          view: 'card',
          types: state.types?.join(','),
          ...(this.isDiscoveryFeed && state.sort === 'recent' ? { seed: state.seed } : {}),
          type: state.type || undefined,
          kind: state.kind || undefined,
          q: query || undefined,
          page: state.page,
          limit: this.limit,
          sort: state.sort === 'relevance' && !query ? 'recent' : state.sort,
          status: state.status || undefined,
          contentLevel: state.contentLevel || undefined,
          movement: state.filterSupport.movement ? state.movement || undefined : undefined,
          period: state.filterSupport.period ? state.period || undefined : undefined,
          institution: state.filterSupport.institution ? state.institution || undefined : undefined,
          nationality: state.filterSupport.nationality ? state.nationality || undefined : undefined,
          tag: state.tag || undefined,
          layers: state.layers || undefined,
        });
    const pages = this.explorerPages;
    const queryKey = this.explorerQueryKey;
    const shared = request.pipe(
      catchError((error: unknown) => {
        if (queryKey === this.explorerQueryKey) pages.delete(page);
        return throwError(() => error);
      }),
      shareReplay({ bufferSize: 1, refCount: false }),
    );
    pages.set(page, shared);
    return shared;
  }

  clearSearch(): Promise<boolean> {
    return this.navigateQuery({ q: null, page: 1, sort: null });
  }

  setQuery(value: string): Promise<boolean> {
    const nextValue = (value ?? '').trim();
    const currentSort = (this.route.snapshot.queryParamMap.get('sort') ?? '').trim();
    const keepTitle = currentSort === 'title';

    return this.navigateQuery({
      q: nextValue || null,
      page: 1,
      sort: nextValue ? (keepTitle ? 'title' : 'relevance') : null,
    });
  }

  toggleSort(next: Sort): Promise<boolean> {
    const current = this.normalizeSort(
      this.route.snapshot.queryParamMap.get('sort'),
      this.route.snapshot.queryParamMap.get('q'),
    );
    const query = (this.route.snapshot.queryParamMap.get('q') ?? '').trim();

    if (next === 'relevance' && !query) {
      next = 'recent';
    }

    const value = next === current ? 'recent' : next;
    return this.navigateQuery({ sort: value === 'recent' ? null : value, page: 1 });
  }

  goToPreviousPage(): Promise<boolean> {
    const current = this.toPositiveInt(this.route.snapshot.queryParamMap.get('page'));
    return this.navigateQuery({ page: Math.max(1, current - 1) });
  }

  goToNextPage(totalPages: number): Promise<boolean> {
    const current = this.toPositiveInt(this.route.snapshot.queryParamMap.get('page'));
    return this.navigateQuery({ page: Math.min(totalPages, current + 1) });
  }

  toggleStatus(next: Status): Promise<boolean> {
    const current = this.normalizeStatus(this.route.snapshot.queryParamMap.get('status'));
    const value = next && next === current ? '' : next;
    return this.navigateQuery({ status: value || null, page: 1 });
  }

  toggleContentLevel(next: Level): Promise<boolean> {
    const current = this.normalizeContentLevel(
      this.route.snapshot.queryParamMap.get('contentLevel'),
    );
    const value = next && next === current ? '' : next;
    return this.navigateQuery({ contentLevel: value || null, page: 1 });
  }

  setMovement(next: string): Promise<boolean> {
    return this.navigateQuery({ movement: (next ?? '').trim() || null, page: 1 });
  }

  setType(next: string): Promise<boolean> {
    return this.router.navigate([this.isDiscoveryFeed ? '/home' : '/entities'], {
      queryParams: { type: (next ?? '').trim().toLowerCase() || null, page: 1 },
      queryParamsHandling: 'merge',
    });
  }

  setPeriod(next: string): Promise<boolean> {
    return this.navigateQuery({ period: (next ?? '').trim() || null, page: 1 });
  }

  setInstitution(next: string): Promise<boolean> {
    return this.navigateQuery({ institution: (next ?? '').trim() || null, page: 1 });
  }

  setNationality(next: string): Promise<boolean> {
    return this.navigateQuery({ nationality: (next ?? '').trim() || null, page: 1 });
  }

  setTag(next: string): Promise<boolean> {
    return this.navigateQuery({ tag: (next ?? '').trim() || null, page: 1 });
  }

  resetFilters(): Promise<boolean> {
    return this.navigateQuery({
      q: null,
      type: null,
      status: null,
      contentLevel: null,
      movement: null,
      period: null,
      institution: null,
      nationality: null,
      tag: null,
      layers: null,
      sort: null,
      page: 1,
    });
  }

  navigateToEntity(request: string | EntityArtworkTransitionPayload): Promise<boolean> {
    if (typeof request === 'string') {
      return this.router.navigate(['/entity', request]);
    }

    const payload = this.artworkTransition.startNavigation(request);
    return this.router.navigate(['/entity', request.slug], {
      state: { artworkTransition: payload },
    });
  }

  navigateArchive(): Promise<boolean> {
    return this.router.navigate(['/entities']);
  }

  navigateHome(): Promise<boolean> {
    return this.router.navigate(['/']);
  }

  renewSelection(): Promise<boolean> {
    return this.navigateQuery({ seed: crypto.randomUUID(), page: 1, sort: null });
  }

  private navigateQuery(queryParams: Record<string, string | number | null>): Promise<boolean> {
    return this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
      queryParamsHandling: 'merge',
    });
  }

  private normalizeSort(value: string | null, query: string | null): Sort {
    const normalized = (value ?? 'recent').trim();
    const sort = normalized === 'title' || normalized === 'relevance' ? normalized : 'recent';
    return sort === 'relevance' && !(query ?? '').trim() ? 'recent' : sort;
  }

  private typeLabel(type: PublicEntityTypeDefinition | undefined): string {
    if (!type) return '';
    const translationKey = TYPE_ROUTE_LABELS[type.key.toLowerCase()];
    return type.systemType && translationKey ? this.i18n.t(translationKey) : type.singularName;
  }

  private shouldUseArchiveRecommendations(state: EntitiesListQueryState): boolean {
    return (
      !state.type &&
      !state.kind &&
      !state.q &&
      !state.layers &&
      !state.tag &&
      !state.status &&
      !state.contentLevel &&
      !state.movement &&
      !state.period &&
      !state.institution &&
      !state.nationality &&
      state.sort === 'recent'
    );
  }

  private normalizeStatus(value: string | null): Status {
    const normalized = (value ?? '').trim();
    return normalized === 'DRAFT' || normalized === 'IN_REVIEW' || normalized === 'PUBLISHED'
      ? normalized
      : '';
  }

  private normalizeContentLevel(value: string | null): Level {
    const normalized = (value ?? '').trim();
    return normalized === 'BASIC' || normalized === 'INTERMEDIATE' || normalized === 'ADVANCED'
      ? normalized
      : '';
  }

  private toPositiveInt(value: string | null): number {
    const raw = Number(value ?? 1);
    return Number.isFinite(raw) && raw > 0 ? raw : 1;
  }

  private filterSupportForType(type: string | null | undefined): FilterSupport {
    return (
      FILTER_SUPPORT_BY_TYPE[(type ?? '').trim().toUpperCase()] ?? {
        movement: false,
        period: false,
        institution: false,
        nationality: false,
      }
    );
  }

  private obsoleteQueryParamsForType(
    type: string,
    queryParamMap: { get(key: string): string | null },
  ) {
    const support = this.filterSupportForType(type);
    const obsolete: Record<string, null> = {};

    if ((queryParamMap.get('deck') ?? '').trim()) {
      obsolete['deck'] = null;
    }

    for (const key of this.contextualFilterKeys) {
      const value = (queryParamMap.get(key) ?? '').trim();
      if (!value) {
        continue;
      }

      const isSupported =
        key === 'movement'
          ? support.movement
          : key === 'period'
            ? support.period
            : key === 'institution'
              ? support.institution
              : support.nationality;

      if (!isSupported) {
        obsolete[key] = null;
      }
    }

    return Object.keys(obsolete).length ? obsolete : null;
  }

  private toFilterOptions(items: Array<{ slug: string; title: string }>): FilterOption[] {
    return items.map((item) => ({ slug: item.slug, title: item.title }));
  }

  private findOptionLabel(options: FilterOption[], slug: string): string {
    return options.find((item) => item.slug === slug)?.title ?? slug;
  }

  private createSelectVm(
    config: Omit<EntitiesListSelectFilterVm, 'options'> & { options: FilterOption[] },
  ): EntitiesListSelectFilterVm {
    return {
      ...config,
      options: config.options.map((item) => ({ slug: item.slug, label: item.title })),
    };
  }

  private statusLabel(value: Status): string {
    return value ? this.i18n.t(STATUS_KEYS[value]) : '';
  }

  private contentLevelLabel(value: Level): string {
    return value ? this.i18n.t(CONTENT_LEVEL_KEYS[value]) : '';
  }
}
