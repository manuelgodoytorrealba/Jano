import { SpaceIconComponent } from './space-icon.component';
import { NgTemplateOutlet } from '@angular/common';
import { detailHeroSubtitle } from '../entity/entity-detail.presenter';
import type { PublicEntity } from '../../core/api/entities.models';
import {
  Component,
  Signal,
  computed,
  input,
  output,
  inject,
  signal,
  HostListener,
  ElementRef,
  viewChild,
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { DestroyRef, OnChanges } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  catchError,
  map,
  combineLatest,
  of,
  startWith,
  switchMap,
  Subject,
  firstValueFrom,
  shareReplay,
} from 'rxjs';
import { FormsModule } from '@angular/forms';
import { SavedApi, SavedItem } from '../../core/api/saved.api';
import { Collection } from '../../core/api/collections.api';
import { EntitiesApi } from '../../core/api/entities.api';
import { I18nService } from '../../core/i18n/i18n.service';
import { JanoMediaComponent } from '../../shared/media/jano-media.component';
import { GraphComponent } from '../graph/graph.component';
import { EntityDetailViewComponent } from '../entity/entity-detail-view.component';
import { Notebook, NotebookNote, NotebooksApi, PersonalLink } from './notebooks.api';
export type SpaceTab = 'summary' | 'notebooks' | 'saved' | 'collections' | 'notes' | 'graph';
@Component({
  selector: 'app-notebook-workspace',
  standalone: true,
  imports: [
    SpaceIconComponent,
    NgTemplateOutlet,
    JanoMediaComponent,
    FormsModule,
    RouterLink,
    GraphComponent,
    EntityDetailViewComponent,
  ],
  templateUrl: './notebook-workspace.component.html',
  styleUrl: './notebook-workspace.component.scss',
})
export class NotebookWorkspaceComponent implements OnChanges {
  tab = input.required<SpaceTab>();
  ngOnChanges() {
    if (this.origin()) this.cancel();
  }
  saved = input.required<SavedItem[]>();
  collections = input.required<Collection[]>();
  navigate = output<SpaceTab>();
  savedChanged = output<void>();
  private savedApi = inject(SavedApi);
  savedIds = computed(() => new Set(this.saved().map((row) => row.entity.id)));
  async toggleSaved(id: string) {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    const remove = this.savedIds().has(id);
    try {
      if (remove) await firstValueFrom(this.savedApi.remove(id));
      else await firstValueFrom(this.savedApi.save(id));
      if (!this.destroy.destroyed) this.savedChanged.emit();
    } catch {
      this.error.set(this.i18n.t(remove ? 'error.removeFailed' : 'error.saveFailed'));
    } finally {
      this.busy.set(false);
    }
  }
  i18n = inject(I18nService);
  private api = inject(NotebooksApi);
  private entities = inject(EntitiesApi);
  private destroy = inject(DestroyRef);
  refresh = new Subject<void>();
  error = signal('');
  busy = signal(false);
  books = toSignal(
    this.refresh.pipe(
      startWith(null),
      switchMap(() =>
        this.api.list().pipe(
          catchError(() => {
            this.fail();
            return of([]);
          }),
        ),
      ),
    ),
    { initialValue: [] },
  );
  comparing = signal(false);
  collapsed = signal(false);
  onlySelection = signal(false);
  general = signal(false);
  query = signal('');
  grouping = signal('all');
  renaming = false;
  editedTitle = '';
  readonly previewCamera = {};
  readonly cameras = new Map<string, { state?: string }>();
  camera = computed(() => {
    const key = this.scope();
    if (!this.cameras.has(key)) this.cameras.set(key, {});
    return this.cameras.get(key)!;
  });
  recentNotes = computed(() =>
    this.books()
      .flatMap((book) => book.notes.map((note) => ({ book, note })))
      .sort((a, b) => (b.note.updatedAt ?? '').localeCompare(a.note.updatedAt ?? '')),
  );
  noteGroups = computed(() => {
    const groups = new Map<string, { book: Notebook; note: NotebookNote }[]>();
    for (const row of this.recentNotes()) {
      const { book, note } = row;
      if (
        ![book.title, note.body, this.noteTitle(book, note)]
          .join(' ')
          .toLowerCase()
          .includes(this.query().trim().toLowerCase())
      )
        continue;
      const key =
        this.grouping() === 'all'
          ? 'all'
          : this.grouping() === 'book'
            ? row.book.id
            : (row.note.entityId ?? '');
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(row);
    }
    return [...groups.values()];
  });
  panelNotes = computed(() => {
    const all = this.book()?.notes ?? [];
    if (!this.onlySelection()) return all;
    const ids = [this.first()?.id, this.comparing() ? this.second()?.id : undefined];
    return all.filter((n) => ids.includes(n.entityId ?? '') || ids.includes(n.comparedId ?? ''));
  });
  linked(b: Notebook, id: string | null) {
    return b.items.find((i) => i.entity.id === id)?.entity;
  }
  noteTitle(b: Notebook, n: NotebookNote) {
    return (
      [this.linked(b, n.entityId)?.title, this.linked(b, n.comparedId)?.title]
        .filter(Boolean)
        .join(' ↔ ') || this.i18n.t('nb.general')
    );
  }
  count(value: number, key: string) {
    return (
      value +
      ' ' +
      this.i18n.t(
        (['saved', 'edge', 'item'].includes(key) ? 'space.' : 'nb.') +
          key +
          (value === 1 ? 'One' : 'Many'),
      )
    );
  }
  activity(value: string) {
    const seconds = (Date.parse(value) - Date.now()) / 1000;
    const unit = Math.abs(seconds) < 3600 ? 'minute' : Math.abs(seconds) < 86400 ? 'hour' : 'day';
    return Math.abs(seconds) > 604800
      ? this.date(value)
      : new Intl.RelativeTimeFormat(this.i18n.locale(), { numeric: 'auto' }).format(
          Math.trunc(seconds / { minute: 60, hour: 3600, day: 86400 }[unit]),
          unit,
        );
  }
  date(value: string) {
    return new Intl.DateTimeFormat(this.i18n.locale(), {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(value));
  }
  rename() {
    if (this.editedTitle.trim())
      void this.mutate(
        () => firstValueFrom(this.api.rename(this.bookId(), this.editedTitle.trim())),
        () => (this.renaming = false),
      );
  }
  setMode(mode: string) {
    this.cancel();
    this.graphMode.set(mode === 'graph');
    if (mode === 'graph') return;
    this.comparing.set(mode === 'compare');
    if (this.comparing() && (!this.secondary() || this.secondary() === this.primary()))
      this.secondary.set(
        this.book()?.items.find((i) => i.entity.slug !== this.primary())?.entity.slug ?? '',
      );
    this.persistSelection();
  }
  clearEditor() {
    this.editingNotes.delete(this.selectionKey());
    this.marking = false;
  }
  bookId = signal('');
  book = computed(() => this.books().find((b) => b.id === this.bookId()));
  graphMode = signal(false);
  scope = computed(() => (this.tab() === 'notebooks' && this.book() ? this.bookId() : 'general'));
  private graphResult = toSignal(
    combineLatest([
      toObservable(this.scope),
      toObservable(this.saved),
      toObservable(this.collections),
      this.refresh.pipe(startWith(null)),
    ]).pipe(
      switchMap(([scope]) =>
        this.api.graph(scope).pipe(
          map((data) => ({ scope, data })),
          catchError(() => {
            this.fail();
            return of(null);
          }),
        ),
      ),
    ),
  );
  graph = computed(() => {
    const result = this.graphResult();
    return result?.scope === this.scope() ? result.data : null;
  });
  baseCount = computed(() => this.graph()?.nodes.filter((n) => n.layer === 'base').length ?? 0);
  filter = signal('all');
  catalog = computed(() => this.filter() !== 'mine');
  personal = computed(() => this.filter() !== 'catalog');
  extras = signal(true);
  drawing = computed(() => {
    const g = this.graph();
    return (
      g && {
        ...g,
        nodes: g.nodes
          .filter(
            (n) => n.layer === 'base' || (n.layer === 'catalog' ? this.catalog() : this.extras()),
          )
          .map((n) =>
            this.origin() && n.layer === 'base'
              ? {
                  ...n,
                  label:
                    (n.id === this.origin() ? '● ' : n.id === this.target() ? '✓ ' : '○ ') +
                    n.label,
                }
              : n,
          ),
        edges: g.edges.filter((e) =>
          e.relationType === 'Personal'
            ? this.personal()
            : ['Note', 'Collection'].includes(e.relationType)
              ? this.extras()
              : this.catalog(),
        ),
      }
    );
  });
  creating = false;
  title = '';
  picks = new Set<string>();
  primary = signal('');
  secondary = signal('');
  sheet = signal('');
  notesPanel = signal(true);
  private details = new Map<string, ReturnType<EntitiesApi['get']>>();
  private detail(slug: Signal<string>) {
    const changes = combineLatest([toObservable(slug), toObservable(this.i18n.locale)]);
    return toSignal(
      changes.pipe(
        switchMap(([value, locale]) => {
          if (!value) return of(null);
          const key = locale + '/' + value;
          const detail =
            this.details.get(key) ??
            this.entities.get(value).pipe(shareReplay({ bufferSize: 1, refCount: true }));
          this.details.set(key, detail);
          return detail.pipe(
            startWith(null),
            catchError(() => {
              this.fail();
              return of(null);
            }),
          );
        }),
      ),
    );
  }
  first = this.detail(this.primary);
  second = this.detail(this.secondary);
  info = this.detail(this.sheet);
  drafts = new Map<string, string>();
  marks = new Map<string, { x: number; y: number }>();
  marking = false;
  editingNotes = new Map<string, string>();
  key() {
    const selection = this.selectionKey();
    const id = this.editingNotes.get(selection);
    return id ? this.bookId() + '/edit/' + id : selection;
  }
  selectionKey() {
    return this.general()
      ? this.bookId() + '/general'
      : [this.bookId(), this.primary(), this.comparing() ? this.secondary() : ''].join('/');
  }
  selected = signal('');
  origin = signal('');
  target = signal('');
  search = signal('');
  reason = '';
  editingLink = '';
  selectedNode = computed(() => {
    const nodes = this.drawing()?.nodes;
    return nodes?.find((n) => n.id === this.selected()) ?? nodes?.find((n) => n.layer === 'base');
  });
  nodeDetail = this.detail(
    computed(() => {
      const n = this.selectedNode();
      return (this.tab() === 'graph' || (this.tab() === 'notebooks' && this.graphMode())) &&
        (n?.layer === 'base' || n?.layer === 'catalog')
        ? n.slug
        : '';
    }),
  );
  coverDetail = this.detail(
    computed(() =>
      this.tab() === 'summary' && this.books().length
        ? (this.coverImages(this.books()[0])[0]?.slug ?? '')
        : '',
    ),
  );
  neighbours = computed(() => {
    const id = this.selectedNode()?.id;
    return (
      this.drawing()
        ?.edges.filter((e) => e.source === id || e.target === id)
        .map((e) => ({ edge: e, id: e.source === id ? e.target : e.source })) ?? []
    );
  });
  sheetOpen = false;
  fullscreen(el: HTMLElement) {
    if (document.fullscreenElement) void document.exitFullscreen();
    else el.requestFullscreen?.().catch(() => this.fail());
  }
  destinations = computed(
    () =>
      this.graph()?.nodes.filter(
        (n) =>
          n.id !== this.origin() &&
          n.layer === 'base' &&
          n.label.toLowerCase().includes(this.search().trim().toLowerCase()),
      ) ?? [],
  );
  async mutate(action: () => Promise<unknown>, done: () => void) {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await action();
      if (!this.destroy.destroyed) {
        done();
        this.refresh.next();
      }
    } catch {
      this.fail();
    } finally {
      this.busy.set(false);
    }
  }
  emptyGraph = { centerId: '', nodes: [], edges: [] };

  private selectionWrite = Promise.resolve();
  subtitle(e: PublicEntity) {
    return detailHeroSubtitle(e, { locale: this.i18n.locale(), t: (k) => this.i18n.t(k) });
  }
  private creators = computed(() => {
    const graph = this.graph();
    const names = new Map(graph?.nodes.map((n) => [n.id, n.label]));
    const creators = new Map<string, string>();
    for (const edge of graph?.edges ?? []) {
      const title = names.get(edge.target);
      if (edge.relationType === 'CREATED_BY' && title) creators.set(edge.source, title);
    }
    return creators;
  });
  savedSubtitle(e: PublicEntity) {
    const author = this.creators().get(e.id);
    return author
      ? [author, [...new Set([e.startYear, e.endYear].filter((year) => year != null))].join('–')]
          .filter(Boolean)
          .join(' · ')
      : this.subtitle(e);
  }
  choosingCover = signal<Notebook | null>(null);
  chosenCover = '';
  chooseCover(book: Notebook, dialog: HTMLDialogElement) {
    this.error.set('');
    this.chosenCover = book.coverEntityId ?? '';
    this.choosingCover.set(book);
    dialog.showModal();
  }
  saveCover(book: Notebook, dialog: HTMLDialogElement) {
    void this.mutate(
      () => firstValueFrom(this.api.setCover(book.id, this.chosenCover || null)),
      () => dialog.close(),
    );
  }
  coverImages(b: Notebook) {
    const preferred = b.coverEntityId ?? b.activeEntityId;
    const images = b.items.map((i) => i.entity).filter((e) => e.resolvedMedia?.card?.url);
    const index = images.findIndex((e) => e.id === preferred);
    if (index > 0) images.unshift(...images.splice(index, 1));
    return images;
  }
  coverItem(b: Notebook) {
    return b.items.find((i) => i.entity.id === this.cover) ?? this.activeItem(b);
  }
  activeItem(b: Notebook): Notebook['items'][number] | undefined {
    return b.items.find((i) => i.entity.id === b.activeEntityId) ?? b.items[0];
  }
  persistSelection() {
    const b = this.book();
    if (!b) return;
    const find = (slug: string) => b.items.find((i) => i.entity.slug === slug)?.entity.id ?? null;
    const first = find(this.primary()),
      second = this.comparing() ? find(this.secondary()) : null;
    this.selectionWrite = this.selectionWrite
      .then(async () => {
        await firstValueFrom(this.api.selection(b.id, first, second));
        if (!this.destroy.destroyed) this.refresh.next();
      })
      .catch(() => this.fail());
  }
  changeSelection(slot: number, slug: string) {
    (slot ? this.secondary : this.primary).set(slug);
    this.persistSelection();
    this.marking = false;
  }
  fail() {
    this.error.set(this.i18n.t('notebook.error'));
  }
  open(b: Notebook) {
    this.bookId.set(b.id);
    this.comparing.set(!!b.comparedEntityId);
    this.general.set(!b.items.length);
    this.onlySelection.set(false);
    this.collapsed.set(false);
    this.renaming = false;
    this.primary.set(this.activeItem(b)?.entity.slug ?? '');
    this.secondary.set(b.items.find((i) => i.entity.id === b.comparedEntityId)?.entity.slug ?? '');
    this.persistSelection();
    this.sheet.set('');
    this.cover = this.activeItem(b)?.entity.id ?? '';

    this.graphMode.set(false);
    this.notesPanel.set(true);
    this.marking = false;
    this.cancel();
    this.selected.set('');
    this.creating = false;
    this.navigate.emit('notebooks');
  }
  newBook(ids: string[] = [], title = '') {
    this.bookId.set('');
    this.creating = true;
    this.picks = new Set(ids);
    this.title = title;
    this.navigate.emit('notebooks');
  }
  addItem(id: string) {
    if (id)
      void this.mutate(
        () => firstValueFrom(this.api.addItem(this.bookId(), id)),
        () => {
          if (!this.primary())
            this.primary.set(this.choices().find((e) => e.id === id)?.slug ?? '');
        },
      );
  }
  create() {
    let result: Notebook;
    void this.mutate(
      async () => {
        result = await firstValueFrom(this.api.create(this.title, [...this.picks]));
      },
      () => this.open(result),
    );
  }
  togglePick(id: string) {
    if (this.picks.has(id)) this.picks.delete(id);
    else this.picks.add(id);
  }
  choices = computed(() =>
    Array.from(
      new Map(
        [
          ...this.saved().map((s) => s.entity),
          ...this.collections().flatMap((c) => c.items.map((i) => i.entity)),
        ].map((e) => [e.id, e]),
      ).values(),
    ),
  );
  showOnDesk(slug: string) {
    if (slug === this.secondary()) this.secondary.set(this.primary());
    this.changeSelection(0, slug);
    this.notesPanel.set(true);
    this.graphMode.set(false);
  }
  private inspector = viewChild<ElementRef<HTMLElement>>('inspector');
  private revealPanel() {
    requestAnimationFrame(() => {
      const panel = this.inspector()?.nativeElement;
      if (!panel) return;
      if (this.notesPanel()) panel.querySelector('.note-body')?.scrollTo(0, 0);
      if (window.matchMedia('(max-width:900px)').matches) panel.scrollIntoView({ block: 'start' });
    });
  }
  see(slug: string) {
    this.collapsed.set(false);
    this.sheet.set(slug);
    this.notesPanel.set(false);
    this.revealPanel();
  }
  editNote(b: Notebook, n: NotebookNote) {
    if (this.bookId() !== b.id || this.tab() !== 'notebooks') this.open(b);
    this.notesPanel.set(true);
    this.collapsed.set(false);
    this.graphMode.set(false);
    this.general.set(!n.entityId);
    if (n.entityId) {
      this.comparing.set(!!n.comparedId);
      this.primary.set(b.items.find((i) => i.entity.id === n.entityId)?.entity.slug ?? '');
      this.secondary.set(b.items.find((i) => i.entity.id === n.comparedId)?.entity.slug ?? '');
    }
    this.marking = false;
    this.editingNotes.set(this.selectionKey(), n.id);
    this.revealPanel();
    this.persistSelection();
    if (this.drafts.has(this.key())) return;
    if (n.x != null && n.y != null) this.marks.set(this.key(), { x: n.x, y: n.y });
    else this.marks.delete(this.key());
    this.drafts.set(this.key(), n.body);
  }
  saveNote() {
    const body = this.drafts.get(this.key())?.trim(),
      entity = this.first(),
      key = this.key(),
      selection = this.selectionKey(),
      editing = this.editingNotes.get(selection);
    if (!body) return;
    if (
      !this.general() &&
      (!entity ||
        entity.slug !== this.primary() ||
        (this.comparing() && this.second()?.slug !== this.secondary()))
    )
      return;
    void this.mutate(
      () =>
        firstValueFrom(
          this.api.note(
            this.bookId(),
            {
              entityId: this.general() ? null : entity!.id,
              comparedId: !this.general() && this.comparing() ? (this.second()?.id ?? null) : null,
              body,
              x: this.marks.get(key)?.x ?? null,
              y: this.marks.get(key)?.y ?? null,
            },
            editing,
          ),
        ),
      () => {
        if (this.editingNotes.get(selection) === editing) this.editingNotes.delete(selection);
        this.drafts.delete(key);
        this.marks.delete(key);
        this.marking = false;
      },
    );
  }
  deleteNote(b: Notebook, id: string) {
    if (confirm(this.i18n.t('notebook.confirmNote')))
      void this.mutate(
        () => firstValueFrom(this.api.deleteNote(b.id, id)),
        () => {
          this.drafts.delete(b.id + '/edit/' + id);
          this.marks.delete(b.id + '/edit/' + id);
          for (const [key, noteId] of this.editingNotes)
            if (noteId === id) {
              this.editingNotes.delete(key);
            }
        },
      );
  }
  pick(slug: string) {
    const node = this.graph()?.nodes.find((n) => n.slug === slug);
    if (!node) return;
    if (this.origin()) {
      if (!this.editingLink && node.layer === 'base' && node.id !== this.origin())
        this.target.set(node.id);
    } else this.selected.set(node.id);
  }
  connect() {
    this.cancel();
    const id = this.selectedNode()?.id ?? '';
    this.selected.set(id);
    this.filter.set('all');
    this.origin.set(id);
  }
  @HostListener('document:keydown.escape') cancel() {
    this.origin.set('');
    this.target.set('');
    this.reason = '';
    this.search.set('');
    this.editingLink = '';
  }
  saveLink() {
    if (!this.reason.trim() || !this.target() || !this.origin()) return;
    void this.mutate(
      () =>
        firstValueFrom(
          this.editingLink
            ? this.api.editLink(this.editingLink, this.reason)
            : this.api.connect(
                this.origin(),
                this.target(),
                this.reason,
                this.scope() === 'general' ? undefined : this.scope(),
              ),
        ),
      () => this.cancel(),
    );
  }
  relatedSaved(id: string) {
    const ids =
      this.graph()
        ?.edges.filter((e) => e.source === id || e.target === id)
        .map((e) => (e.source === id ? e.target : e.source)) ?? [];
    return [...new Set(ids.filter((id) => this.saved().some((s) => s.entity.id === id)))];
  }
  fromReference(id: string) {
    const ids = this.relatedSaved(id);
    if (this.saved().some((s) => s.entity.id === id)) ids.unshift(id);
    this.newBook(ids, this.label(id));
  }
  openNote(id: string) {
    const b = this.book(),
      n = b?.notes.find((note) => 'note-' + note.id === id);
    if (b && n) this.editNote(b, n);
  }
  editLink(l: PersonalLink) {
    this.origin.set(l.fromId);
    this.target.set(l.toId);
    this.reason = l.reason;
    this.editingLink = l.id;
  }
  deleteLink(l: PersonalLink) {
    if (confirm(this.i18n.t('notebook.confirmLink')))
      void this.mutate(
        () => firstValueFrom(this.api.deleteLink(l.id)),
        () => this.cancel(),
      );
  }
  node(id: string) {
    return this.graph()?.nodes.find((n) => n.id === id);
  }
  label(id: string) {
    return this.node(id)?.label;
  }

  author = '';
  withNotes = true;
  withLinks = true;
  cover = '';
  exportStatus = '';
  private exportId = signal('');
  exportBook = computed(() => this.books().find((book) => book.id === this.exportId()));
  prepareExport(book: Notebook, dialog: HTMLDialogElement) {
    this.exportId.set(book.id);
    this.cover = this.coverImages(book)[0]?.id ?? this.activeItem(book)?.entity.id ?? '';
    this.exportStatus = '';
    this.error.set('');
    dialog.showModal();
  }
  hasDrafts(book: Notebook) {
    return [...this.drafts].some(([key, body]) => {
      if (!key.startsWith(book.id + '/')) return false;
      const note = book.notes.find((n) => key === book.id + '/edit/' + n.id);
      if (!note) return !!body.trim();
      const mark = this.marks.get(key);
      return note.body !== body || note.x !== (mark?.x ?? null) || note.y !== (mark?.y ?? null);
    });
  }
  async download(pdf: boolean) {
    const b = this.exportBook();
    if (!b) return;
    this.busy.set(true);
    this.exportStatus = this.i18n.t('notebook.exporting');
    try {
      const { downloadNotebook } = await import('./notebook-export');
      const snapshot = await firstValueFrom(this.api.snapshot(b.id));
      await downloadNotebook(
        snapshot,
        this.author,
        this.withNotes,
        this.withLinks,
        this.cover,
        pdf,
        this.i18n.locale(),
        (key) => this.i18n.t(key),
      );
      this.exportStatus = this.i18n.t('notebook.downloaded');
    } catch {
      this.fail();
      this.exportStatus = '';
    } finally {
      this.busy.set(false);
    }
  }
}
