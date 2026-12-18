import {
  Component,
  afterRenderEffect,
  afterNextRender,
  inject,
  signal,
  computed,
  viewChild,
  ElementRef,
  DestroyRef,
} from '@angular/core';
import { ActivatedRoute, RouterLink, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EntitiesApi } from '../core/api/entities.api';
import { GraphComponent } from '../features/graph/graph.component';
import { toGraphData } from '../features/graph/graph-setup';
import { mergeExplorationGraph } from '../features/graph/graph-exploration';
import type { GraphData } from '../features/graph/graph.models';
import type { spatial } from './spatial';

@Component({
  selector: 'app-graph-lab',
  imports: [GraphComponent, RouterLink],
  templateUrl: './lab.component.html',
  styleUrl: './lab.component.scss',
})
export class LabComponent {
  private api = inject(EntitiesApi);
  private destroy = inject(DestroyRef);
  private slug = encodeURIComponent(inject(ActivatedRoute).snapshot.paramMap.get('slug')!);
  private saved = inject(Router).currentNavigation()?.extras.state?.['atlas'];
  private expansions: string[] = [];
  private create?: typeof spatial;
  private scene?: ReturnType<typeof spatial>;
  host = viewChild.required<ElementRef<HTMLElement>>('host');
  planar = viewChild(GraphComponent);
  panel = viewChild.required<ElementRef<HTMLElement>>('panel');
  activeEdge = computed(() =>
    this.edge() ? this.neighbors().find((item) => item.e.id === this.edge()) : undefined,
  );
  engine = signal('A');
  data = signal<GraphData | null>(null);
  selected = signal('');
  edge = signal('');
  filter = signal('');
  light = signal(false);
  names = signal(true);
  images = signal(true);
  limit = signal(50);
  message = signal('');
  busy = signal(false);
  previous: GraphData[] = [];
  graph = computed(() => {
    const d = this.data();
    if (!d || !this.filter()) return d;
    const edges = d.edges.filter((e) => e.relationType === this.filter());
    const ids = new Set([d.centerId, ...edges.flatMap((e) => [e.source, e.target])]);
    return { ...d, edges, nodes: d.nodes.filter((n) => ids.has(n.id)) };
  });
  node = computed(() => this.graph()?.nodes.find((n) => n.id === this.selected()));
  neighbors = computed(() => {
    const d = this.graph();
    if (!d) return [];
    const nodes = new Map(d.nodes.map((n) => [n.id, n]));
    return d.edges
      .filter((e) => e.source === this.selected() || e.target === this.selected())
      .map((e) => ({ e, other: nodes.get(e.source === this.selected() ? e.target : e.source)! }));
  });
  constructor() {
    afterRenderEffect(() => {
      const a = this.planar();
      if (a) a.relationshipLimit.set(this.graph()?.edges.length ?? 0);
    });
    afterNextRender(() => void this.initialize());
    this.destroy.onDestroy(() => this.scene?.destroy());
  }

  private async initialize() {
    try {
      this.create = (await import('./spatial')).spatial;
    } catch {
      this.message.set('No se pudo cargar WebGL. Vista plana disponible.');
    }
    if (!this.destroy.destroyed) this.load(this.slug);
  }

  load(slug: string) {
    if (this.busy()) return;
    this.busy.set(true);
    this.api
      .graph(slug)
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: (r) => {
          const old = this.data();
          if (old) {
            this.previous.push(old);
            this.expansions.push(slug);
          }
          this.data.set(old ? mergeExplorationGraph(old, r) : toGraphData(r));
          this.changeFilter('');
          this.busy.set(false);
          const saved = this.saved;
          if (saved) {
            const next = saved.expansions[this.expansions.length];
            if (next && this.data()!.nodes.some((n) => encodeURIComponent(n.slug) === next)) {
              this.load(next);
              return;
            }
            this.saved = null;
            this.light.set(saved.light);
            this.selected.set(saved.selected);
            this.changeFilter(
              this.data()!.relationTypes.includes(saved.filter) ? saved.filter : '',
            );
            this.switchEngine(saved.engine);
            if (saved.camera) this.scene?.restore(saved.camera);
          }
        },
        error: () => {
          this.message.set('No se pudo cargar el grafo.');
          this.busy.set(false);
        },
      });
  }
  remember() {
    history.replaceState(
      {
        ...history.state,
        atlas: {
          expansions: this.expansions,
          engine: this.engine(),
          selected: this.selected(),
          light: this.light(),
          filter: this.filter(),
          camera: this.scene?.snapshot(),
        },
      },
      '',
    );
  }
  expand(slug: string) {
    const key = encodeURIComponent(slug);
    if (key !== this.slug && !this.expansions.includes(key)) this.load(key);
  }
  collapse() {
    this.expansions.pop();
    this.data.set(this.previous.pop()!);
    this.changeFilter('');
  }
  changeFilter(value: string) {
    this.filter.set(value);
    this.edge.set('');
    if (!this.node()) this.selected.set(this.data()!.centerId);
    this.render();
  }
  chooseSlug(slug: string) {
    const n = this.graph()?.nodes.find((n) => n.slug === slug);
    if (n) this.choose(n.id);
  }
  choose(id: string) {
    const d = this.graph()!;
    const edge = d.edges.find((e) => e.id === id);
    if (!edge) this.limit.set(50);
    this.edge.set(this.edge() === edge?.id ? '' : (edge?.id ?? ''));
    if (!edge || this.edge()) this.panel().nativeElement.scrollTop = 0;
    if (!edge) this.selected.set(id);
    else if (![edge.source, edge.target].includes(this.selected())) this.selected.set(edge.source);
    this.render();
    if (!edge) this.scene?.focus(id);
  }
  switchEngine(key: string) {
    this.scene?.destroy();
    this.scene = undefined;
    this.engine.set(key);
    this.message.set('');
    if (key === 'A') return;
    try {
      if (!this.create) throw Error('WebGL');
      this.scene = this.create(
        this.host().nativeElement,
        key,
        (id) => this.choose(id),
        () => this.fail(),
      );
      this.render();
    } catch (error) {
      console.warn(error);
      this.fail();
    }
  }
  private fail() {
    this.switchEngine('A');
    this.message.set('WebGL no disponible. Vista plana activa.');
  }
  render() {
    this.scene?.update(
      this.data()!,
      this.graph()!,
      this.selected(),
      this.edge(),
      this.light(),
      this.names(),
    );
  }
  reset() {
    this.scene?.reset();
    this.planar()?.resetGraphView();
  }
  async fullscreen(el: HTMLElement) {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await el.requestFullscreen();
    } catch {
      this.message.set('Pantalla completa no disponible.');
    }
  }
}
