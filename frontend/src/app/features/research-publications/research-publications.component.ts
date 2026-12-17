import { I18nService } from '../../core/i18n/i18n.service';
import { SeoService } from '../../core/seo/seo.service';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  HostListener,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { PublicationLockComponent } from '../commerce/publication-lock.component';
import { PublicationAccessComponent } from '../commerce/publication-access.component';
import { record } from '../../core/api/commerce.api';
import { PublicEntityListItem } from '../../core/api/entities.models';
import { ResearchApi, ResearchProjectSummary } from '../../core/api/research.api';
import { JanoMediaComponent } from '../../shared/media/jano-media.component';
import { EntitiesExplorer3dComponent } from '../entities-explorer-3d/entities-explorer-3d.component';
import { EntitiesExplorerTotemComponent } from '../entities-explorer-totem/entities-explorer-totem.component';
import { EntityArtworkTransitionPayload } from '../../core/entity-route-artwork-transition.service';
import { EntitiesListFilterRailVm, Sort } from '../entities/entities-list.facade';
import { EntitiesListFilterRailComponent } from '../entities/entities-list-filter-rail.component';

type ViewMode = 'explore' | 'list';

@Component({
  standalone: true,
  imports: [
    EntitiesExplorer3dComponent,
    EntitiesExplorerTotemComponent,
    EntitiesListFilterRailComponent,
    JanoMediaComponent,
    PublicationLockComponent,
    PublicationAccessComponent,
  ],
  templateUrl: './research-publications.component.html',
  styleUrl: './research-publications.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResearchPublicationsComponent {
  readonly i18n = inject(I18nService);
  private readonly router = inject(Router);
  constructor() {
    inject(SeoService).setPageMeta({
      title: this.i18n.t('shop.editorial') + ' | JANO',
      description: this.i18n.t('shop.a7'),
      path: '/research',
    });
  }
  private readonly publications = toSignal(inject(ResearchApi).listPublished(), {
    initialValue: null,
  });
  readonly selected = signal<ResearchProjectSummary | null>(null);
  readonly activeIndex = signal(0);
  readonly filtersOpen = signal(false);
  readonly infoOpen = signal(false);
  readonly query = signal('');
  readonly sort = signal<Sort>('recent');
  readonly isMobile = signal(typeof window !== 'undefined' && window.innerWidth <= 720);
  readonly items = computed(() => {
    const publications = this.publications();
    return publications ? this.filtered(publications.map((p) => this.toExplorerItem(p))) : null;
  });
  viewMode: ViewMode = 'explore';

  @HostListener('window:resize')
  onWindowResize(): void {
    this.isMobile.set(window.innerWidth <= 720);
  }

  filtered(items: PublicEntityListItem[]): PublicEntityListItem[] {
    const query = this.query().trim().toLocaleLowerCase();
    const filtered = query
      ? items.filter((item) =>
          `${item.title} ${item.summary ?? ''}`.toLocaleLowerCase().includes(query),
        )
      : items;
    return [...filtered].sort((a, b) =>
      this.sort() === 'title'
        ? a.title.localeCompare(b.title)
        : (b.createdAt ?? '').localeCompare(a.createdAt ?? ''),
    );
  }

  filter(value: string): void {
    this.query.set(value);
    this.activeIndex.set(0);
  }

  setSort(sort: Sort): void {
    if (sort === 'relevance') return;
    this.sort.set(sort);
    this.activeIndex.set(0);
  }

  setView(viewMode: ViewMode): void {
    this.viewMode = viewMode;
  }

  select(index: number): void {
    this.activeIndex.set(index);
    this.infoOpen.set(true);
    this.viewMode = 'explore';
  }

  open(publication: PublicEntityListItem | string | EntityArtworkTransitionPayload): void {
    const id =
      typeof publication === 'string'
        ? publication
        : 'id' in publication
          ? publication.id
          : publication.slug;
    const project = this.publications()?.find((p) => p.id === id);
    if (project?.offer?.locked) {
      this.selected.set(project);
      record('preview');
      return;
    }
    void this.router.navigate(['/research', id]);
  }

  filterRailVm(resultsTotal: number): EntitiesListFilterRailVm {
    return {
      searchQuery: this.query(),
      hasActiveFilters: !!this.query(),
      hasVisibleFilterChips: false,
      hasAdvancedFilters: false,
      activeFilterChips: [],
      selects: [],
      sort: this.sort(),
      canSortByRelevance: false,
      status: '',
      contentLevel: '',
      resultsTotal,
      page: 1,
      totalPages: 1,
    };
  }

  private toExplorerItem(publication: ResearchProjectSummary): PublicEntityListItem {
    const media = publication.coverImageUrl
      ? { url: publication.coverImageUrl, alt: publication.title, isPrimary: true }
      : null;
    return {
      id: publication.id,
      slug: publication.id,
      title: publication.title,
      type: 'RESEARCH',
      locked: publication.offer?.locked,
      kind: 'WORK',
      summary: publication.objective,
      status: 'PUBLISHED',
      createdAt: publication.publishedAt ?? publication.updatedAt,
      resolvedMedia: media
        ? { explorer3d: media, card: media, primary: media, thumbnail: media }
        : null,
    };
  }
}
