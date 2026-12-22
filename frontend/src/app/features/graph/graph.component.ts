import { createCircularGraphLayout } from './graph-primitives';
import {
  AfterViewInit,
  afterNextRender,
  Injector,
  HostListener,
  ChangeDetectionStrategy,
  Component,
  PLATFORM_ID,
  ElementRef,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  Output,
  SimpleChanges,
  ViewChild,
  computed,
  inject,
  signal,
} from '@angular/core';
import type { GraphEngine } from './graph.models';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Router } from '@angular/router';
import { EMPTY, Subscription, catchError, skip, switchMap, forkJoin, map } from 'rxjs';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { toGraphData } from './graph-setup';
import { EntitiesApi } from '../../core/api/entities.api';
import { EntityRouteArtworkTransitionService } from '../../core/entity-route-artwork-transition.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { MediaLike, resolveMediaPresentation } from '../../shared/media/media.utils';
import { GraphStageRect } from './graph-interaction';
import { graphViewportTransform } from './graph-viewport';
import { imageViewportTransform, ImageAssetSize, ImageViewport } from './image-viewport';
import {
  GraphData,
  GraphEdge,
  GraphPoint,
  GraphRenderedEdge,
  GraphRenderedNode,
  GraphTooltip,
  GraphViewport,
  graphNodeTypeKey,
} from './graph.models';
import {
  mergeExplorationGraph,
  availableNeighbors,
  ConnectionStep,
  ExplorationBatch,
  expansionDelta,
  undoExpansion,
  seedMobileExploration,
  mobileExplorationCenter,
  placeExplorationNodes,
} from './graph-exploration';
import { selectProgressiveRelationships } from './graph-progressive-disclosure';
import { GraphResponseDto } from '../../core/api/graph.models';
import {
  ExplorerPersistedState,
  loadGraphImagesPreference,
  loadGraphEnvironmentPreference,
  loadExplorerState,
  saveGraphImagesPreference,
  saveGraphEnvironmentPreference,
  saveExplorerState,
} from './graph-persistence';
import type { GraphEnvironmentPreference } from './graph-environment-preference';
import { ImageControlsComponent } from './image-controls.component';
import { GraphConnectionPickerComponent } from './graph-connection-picker.component';
import { GraphControlsBarComponent } from './graph-controls-bar.component';
import { GraphInspectorPanelComponent } from './graph-inspector-panel.component';
import { GraphSceneComponent } from './graph-scene.component';
import {
  DEFAULT_GRAPH_VIEWPORT_ANIMATION,
  graphLabelScaleBucket,
  GraphViewportAnimationConfig,
  shouldEnsureInitialGraphFit,
} from './graph-camera';
import {
  createCenterSelectionPlan,
  createCurrentEntityFocusPlan,
  createNodeFocusPlan,
  GraphSelectionSource,
  GraphViewportFocusPlan,
} from './graph-focus';
import { buildGraphDerivedState, ensureGraphSelectionVisible } from './graph-derived';
import {
  buildGraphAmbientFields,
  buildRenderedGraphEdges,
  buildRenderedGraphNodes,
  graphImageBackdrop,
  graphNodeHaloSize,
  graphNodeSize,
} from './graph-render';
import {
  resolveEdgeLabelOcclusion,
  resolveNodeLabelOcclusion,
  visibleLabelBoxes,
} from './graph-label-layout';
import {
  createGraphFocusedViewport,
  createGraphNodePosition,
  createGraphViewportFromPoint,
} from './graph-geometry';
import { GraphCameraRuntime } from './graph-camera-runtime';
import {
  initializeLoadedGraphState,
  pinGraphCenter,
  reconcileGraphFilters,
  reuseGraphPositions,
  stopGraphMotion,
  warmupPreparedGraphLayout,
} from './graph-setup';
import { createExplorerPersistedState, resolveLiveStageSize } from './graph-state';
import { advanceExplorerLoop } from './graph-loop';
import {
  createImageWheelAnchor,
  createResetImageViewport,
  syncGraphImageViewport,
  zoomGraphImageViewport,
} from './graph-image';
import { buildLoadedGraphRuntime, resolveGraphInputChangesRuntime } from './graph-load';
import {
  measureGraphStageRuntime,
  measureImageStageRuntime,
  setupResizeObserverRuntime,
} from './graph-stage';
import { setAllGraphFilters, toggleGraphFilter } from './graph-filters';
import {
  canHandleHover,
  createEdgeHoverTooltip,
  createGraphWheelViewport,
  graphWheelFactor,
  createGraphZoomViewport,
  createNodeHoverTooltip,
} from './graph-stage-interactions';
import { GraphInteractionRuntime } from './graph-interaction-runtime';
import {
  initialRelationshipLimit,
  nextRelationshipLimit,
  previousRelationshipLimit,
  relationshipBatchSize,
} from './graph-progressive-disclosure';

type ImageMeta = {
  source?: string | null;
  photoBy?: string | null;
  license?: string | null;
};

type GraphWorkspaceMode = 'split' | 'image' | 'graph';
type GraphEntityInfo = {
  title: string;
  subtitle: string | null;
  summary: string | null;
  badges: string[];
};

@Component({
  standalone: true,
  selector: 'app-graph',
  host: { '[class.graph-detail-layout]': 'detailLayout' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    GraphControlsBarComponent,
    GraphConnectionPickerComponent,
    ImageControlsComponent,
    GraphSceneComponent,
    GraphInspectorPanelComponent,
  ],
  templateUrl: './graph.component.html',
  styleUrls: ['./graph.component.scss'],
})
export class GraphComponent implements OnChanges, OnInit, AfterViewInit, OnDestroy {
  private static readonly NODE_DOUBLE_ACTIVATION_MS = 320;
  private static readonly EDGE_DOUBLE_ACTIVATION_MS = 320;

  private readonly api = inject(EntitiesApi);
  readonly artworkTransition = inject(EntityRouteArtworkTransitionService);
  readonly i18n = inject(I18nService);
  private readonly injector = inject(Injector);
  private readonly router = inject(Router);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  @ViewChild(GraphSceneComponent) scene?: GraphSceneComponent;
  readonly engine = signal<GraphEngine>('SVG');
  readonly spatialPercent = signal(100);
  readonly scalePercent = computed(() =>
    this.engine() === 'SVG' ? Math.round(this.graphScale() * 100) : this.spatialPercent(),
  );
  changeEngine(engine: GraphEngine) {
    this.dismissTooltip();
    this.interruptGraphViewportAutomation();
    this.engine.set(engine);
  }
  spatialActivate(id: string | null) {
    if (id) this.handleNodeActivation(id);
    else this.clearCanvasSelection();
    this.persistExplorerState();
  }
  spatialDrag({ id, x, y }: { id: string; x: number; y: number }) {
    this.stabilizeGraphLayout();
    this.positions[id] = { x, y };
    this.renderTick.update((v) => v + 1);
  }

  @Input() privateCamera?: { state?: string };
  @Input() imageOnly = false;
  @Input() markingImage = false;
  @Input() imageMark: { x: number; y: number } | null = null;
  @Output() imageMarked = new EventEmitter<{ x: number; y: number }>();
  placeImageMark(event: MouseEvent) {
    const bounds = (event.currentTarget as HTMLElement).getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    this.imageMarked.emit(
      event.detail === 0
        ? { x: 0.5, y: 0.5 }
        : {
            x: Math.min(1, Math.max(0, (event.clientX - bounds.left) / bounds.width)),
            y: Math.min(1, Math.max(0, (event.clientY - bounds.top) / bounds.height)),
          },
    );
  }
  @Input() slug = '';
  @Input() graphData: GraphResponseDto | null = null;
  @Input() detailLayout = false;
  @Input() workspaceMode: GraphWorkspaceMode = 'split';
  @Input() imageMedia: MediaLike | null = null;
  @Input() imageUrl: string | null = null;
  @Input() imageAlt = '';
  @Input() entityTitle = '';
  @Input() entityType = '';
  @Input() imageMeta: ImageMeta | null = null;
  @Input() workspaceFocused = false;
  @Input() workspaceTransitioning = false;
  @Input() isMobileViewport = false;
  @Input() entityInfo: GraphEntityInfo | null = null;
  @Input() overviewMode = false;
  @Input() ambientMotion = false;
  @Input() allowNodeOpen = true;
  @Input() openNodeOnSelect = false;
  @Input() showControls = true;
  @Input() showGraphFullscreen = true;
  @Input() showInspector = true;
  @Input() hideImagePane = false;
  @Input() disableSelectionZoom = true;
  @Input() preserveRuntimeOnGraphChange = false;
  @Input() showAllOverviewRelations = false;
  @Input() requestedNodeId: string | null = null;
  @Output() workspaceFocusToggle = new EventEmitter<void>();
  @Output() nodeSelect = new EventEmitter<string>();
  @Output() nodeOpen = new EventEmitter<string>();

  private graphStage?: ElementRef<HTMLDivElement>;
  private imageStage?: ElementRef<HTMLDivElement>;

  @ViewChild('graphStage')
  set graphStageRef(value: ElementRef<HTMLDivElement> | undefined) {
    this.graphStage = value;
    this.setupGraphStage();
  }

  @ViewChild('imageStage')
  set imageStageRef(value: ElementRef<HTMLDivElement> | undefined) {
    this.imageStage = value;
    this.setupImageStage();
  }

  readonly graph = signal<GraphData | null>(null);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly selectedNodeId = signal<string | null>(null);
  readonly hoveredNodeId = signal<string | null>(null);
  readonly hoveredEdgeId = signal<string | null>(null);
  readonly tooltip = signal<GraphTooltip | null>(null);
  readonly imagesEnabled = signal(this.isBrowser ? loadGraphImagesPreference() : true);
  readonly environment = signal(loadGraphEnvironmentPreference());
  readonly labelsMode = signal<'auto' | 'always' | 'hidden'>('auto');
  readonly graphViewport = signal<GraphViewport>({ x: 0, y: 0, scale: 0.82 });
  readonly graphScale = computed(() => this.graphViewport().scale);
  readonly graphNodeFitScale = signal<number | null>(null);
  readonly imageViewport = signal<ImageViewport>({ x: 0, y: 0, scale: 1, fitScale: 1 });
  readonly imageZoomPercent = computed(() => {
    const viewport = this.imageViewport();
    return Math.round((viewport.scale / viewport.fitScale) * 100);
  });
  readonly graphSize = signal({ width: 0, height: 0 });
  readonly imageSize = signal({ width: 0, height: 0 });
  readonly imageAsset = signal<ImageAssetSize | null>(null);
  readonly imageLoading = signal(false);
  readonly entityTypeFilters = signal<Record<string, boolean>>({});
  readonly relationTypeFilters = signal<Record<string, boolean>>({});
  readonly relationshipLimit = signal(0);
  readonly revealedNodeIds = signal<Set<string> | null>(null);
  readonly explorationBatches = signal<ExplorationBatch[]>([]);
  readonly expandingNodeId = signal<string | null>(null);
  readonly expansionError = signal(false);
  readonly contextVisible = signal(false);
  readonly arrivalNodeIds = signal<ReadonlySet<string>>(new Set());
  readonly explorationDepths = signal<Record<string, number>>({});
  readonly hiddenDepths = signal<Set<number>>(new Set());
  readonly explorationParents = signal<Record<string, string>>({});
  private expandedNodeIds = new Set<string>();
  private expansionSub?: Subscription;
  readonly visibleExplorationIds = computed(() => {
    const ids = this.revealedNodeIds();
    return ids
      ? new Set(
          [...ids].filter((id) => !this.hiddenDepths().has(this.explorationDepths()[id] ?? 0)),
        )
      : null;
  });
  readonly explorationLayers = computed(() =>
    [...new Set(Object.values(this.explorationDepths()))].filter((depth) => depth > 0).sort(),
  );
  readonly contextOriginNode = computed(() => {
    const id = this.selectedNodeId();
    return (
      this.graphDerived().nodeMap.get(id ? this.explorationParents()[id] : '') ??
      this.graphDerived().centerNode
    );
  });
  readonly renderTick = signal(0);
  readonly initialGraphViewportReady = signal(true);
  readonly graphViewportAnimating = signal(false);
  readonly inspectorVisible = signal(false);
  readonly imageInfoOpen = signal(false);
  readonly graphInteractionActive = signal(false);
  readonly artworkRouteArrivalActive = computed(() => this.artworkTransition.isForSlug(this.slug));

  private loadSub?: Subscription;
  private graphResizeObserver?: ResizeObserver;
  private imageResizeObserver?: ResizeObserver;
  private imageTapStart: { x: number; y: number; time: number; id: number } | null = null;
  private lastImageTap: { x: number; y: number; time: number } | null = null;
  private graphStageRectCache: GraphStageRect | null = null;
  private hoverClearTimer: ReturnType<typeof setTimeout> | null = null;
  private graphInteractionSettleTimer: ReturnType<typeof setTimeout> | null = null;
  private workspaceTransitionSettleTimer: ReturnType<typeof setTimeout> | null = null;
  private workspaceResizePaused = false;
  private pendingGraphMeasure = false;
  private pendingImageMeasure = false;
  private targetImageViewport: ImageViewport | null = null;
  private positions: Record<string, GraphPoint> = {};
  private velocities: Record<string, GraphPoint> = {};
  private lastNodeActivation: { nodeId: string; at: number } | null = null;
  private lastEdgeActivation: { edgeId: string; at: number } | null = null;
  private imageViewportReady = false;
  private graphViewportReady = false;
  private persistedState: ExplorerPersistedState | null = null;
  private pendingInitialEntityFocus = false;
  private appliedGraphData: GraphResponseDto | null = null;
  private selectedNodeSource: GraphSelectionSource = 'center';
  private hasUserAdjustedGraphView = false;
  private graphLayoutActive = false;
  private graphLayoutFrames = 0;
  private graphSettledFrames = 0;
  private readonly camera = new GraphCameraRuntime();
  private readonly interactions = new GraphInteractionRuntime();
  readonly graphDerived = computed(() =>
    buildGraphDerivedState({
      graph: this.graph(),
      entityTypeFilters: this.entityTypeFilters(),
      relationTypeFilters: this.relationTypeFilters(),
      selectedNodeId: this.selectedNodeId(),
      hoveredNodeId: this.hoveredNodeId(),
      hoveredEdgeId: this.hoveredEdgeId(),
      labelsMode: this.labelsMode(),
      labelScaleBucket: this.labelScaleBucket(),
      viewportScale: this.graphScale(),
      overviewMode: this.overviewMode,
      showAllOverviewRelations: this.showAllOverviewRelations,
      relationshipLimit: this.relationshipLimit(),
      includeDisconnected: !!this.privateCamera,
      revealedNodeIds: this.visibleExplorationIds(),
    }),
  );
  readonly layoutGraph = computed<GraphData | null>(() => {
    const graph = this.graph();
    const derived = this.graphDerived();
    return graph ? { ...graph, nodes: derived.filteredNodes, edges: derived.filteredEdges } : null;
  });

  readonly renderedEdges = computed<GraphRenderedEdge[]>(() => {
    this.renderTick();
    return buildRenderedGraphEdges({
      edges: this.graphDerived().filteredEdges,
      positions: this.positions,
      centerId: this.graph()?.centerId ?? null,
      selectedNodeId: this.selectedNodeId(),
    });
  });

  readonly renderedNodes = computed<GraphRenderedNode[]>(() => {
    this.renderTick();

    const graph = this.graph();
    const selectedNodeId = this.selectedNodeId();
    const selectedNeighbors = this.graphDerived().selectedNeighbors;
    const centerId = graph?.centerId ?? null;

    // Spatial cameras project and size their own sprites, even before SVG is ready.
    const spatial = this.engine() !== 'SVG';
    return buildRenderedGraphNodes({
      nodes: this.graphDerived().filteredNodes,
      positions: this.positions,
      centerId,
      selectedNodeId,
      selectedNeighbors,
      imagesEnabled: this.imagesEnabled(),
      spatialNodes: !this.isMobileViewport,
      viewportScale: spatial ? 1 : this.graphViewportReady ? this.graphScale() : 0,
      fitScale: spatial ? 1 : (this.graphNodeFitScale() ?? this.graphScale()),
      compactLabels: this.detailLayout && this.isMobileViewport,
      readableScale:
        this.detailLayout && (graph?.nodes.length ?? 0) <= 12
          ? Math.min(1, this.graphScale())
          : undefined,
    });
  });
  readonly ambientFields = computed(() =>
    buildGraphAmbientFields({
      nodes: this.graphDerived().filteredNodes,
      positions: this.positions,
      centerId: this.graph()?.centerId ?? null,
      selectedNodeId: this.selectedNodeId(),
      selectedNeighbors: this.graphDerived().selectedNeighbors,
    }),
  );

  readonly labelScaleBucket = computed(() =>
    graphLabelScaleBucket(
      this.engine() === 'SVG' ? this.graphScale() : this.spatialPercent() / 100,
    ),
  );
  readonly imagePresentation = computed(() => resolveMediaPresentation(this.imageMedia));
  readonly inspectorFocusedNodeIsCenter = computed(() => {
    const derived = this.graphDerived();
    const centerId = this.graph()?.centerId ?? null;
    return !derived.selectedNode || derived.selectedNode.id === centerId;
  });
  readonly hasImageSource = computed(() => !!(this.imagePresentation().src || this.imageUrl));
  readonly resolvedNodeLabelVisibility = computed(() =>
    resolveNodeLabelOcclusion({
      nodes: this.renderedNodes(),
      requestedVisibility:
        this.isMobileViewport && this.labelsMode() !== 'hidden'
          ? Object.fromEntries(this.graphDerived().filteredNodes.map((node) => [node.id, true]))
          : this.graphDerived().nodeLabelVisibility,
      centerId: this.graph()?.centerId ?? null,
      selectedNodeId: this.selectedNodeId(),
      hoveredNodeId: this.hoveredNodeId(),
      scale: this.graphScale(),
    }),
  );
  readonly resolvedEdgeLabelVisibility = computed(() =>
    resolveEdgeLabelOcclusion({
      edges: this.renderedEdges(),
      requestedVisibility: this.graphDerived().edgeLabelVisibility,
      centerId: this.graph()?.centerId ?? null,
      selectedNodeId: this.selectedNodeId(),
      hoveredEdgeId: this.hoveredEdgeId(),
      scale: this.graphScale(),
      occupiedBoxes: visibleLabelBoxes({
        nodes: this.renderedNodes(),
        nodeVisibility: this.resolvedNodeLabelVisibility(),
      }),
    }),
  );
  readonly activeEdgeLabelVisibility = computed(() => {
    if (this.isMobileViewport) {
      return {};
    }

    return this.graphInteractionActive() ? {} : this.resolvedEdgeLabelVisibility();
  });
  readonly activeNodeLabelVisibility = computed(() => {
    const derived = this.graphDerived();
    if (!this.graphInteractionActive()) {
      return this.resolvedNodeLabelVisibility();
    }

    const visible: Record<string, boolean> = {};
    if (derived.centerNode) {
      visible[derived.centerNode.id] = true;
    }
    if (derived.selectedNode) {
      visible[derived.selectedNode.id] = true;
    }
    return visible;
  });

  constructor() {
    toObservable(this.i18n.locale)
      .pipe(
        skip(1),
        switchMap(() =>
          this.isBrowser && this.graph() && !this.graphData
            ? forkJoin(
                [...new Set([this.graph()!.centerId, ...this.expandedNodeIds])].map((id) =>
                  this.api.graph(this.graphDerived().nodeMap.get(id)!.slug),
                ),
              ).pipe(
                map((responses) =>
                  responses.reduce(
                    (graph, response) => mergeExplorationGraph(graph, response),
                    this.graph()!,
                  ),
                ),
                catchError(() => EMPTY),
              )
            : EMPTY,
        ),
        takeUntilDestroyed(),
      )
      .subscribe((response) => {
        if (response.centerId !== this.graph()?.centerId) return;
        this.graph.update((current) =>
          current && this.revealedNodeIds()
            ? mergeExplorationGraph(current, response)
            : toGraphData(response),
        );
        this.tooltip.set(null);
      });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (
      (changes['workspaceMode'] && changes['workspaceMode'].currentValue !== 'image') ||
      (changes['isMobileViewport'] && changes['isMobileViewport'].currentValue === false)
    ) {
      this.imageInfoOpen.set(false);
    }

    if (
      (changes['workspaceMode'] && !changes['workspaceMode'].firstChange) ||
      (changes['workspaceFocused'] && !changes['workspaceFocused'].firstChange) ||
      changes['workspaceTransitioning']?.currentValue === true
    ) {
      this.beginWorkspaceTransitionSettle();
    }

    const next = resolveGraphInputChangesRuntime({
      changes,
      slug: this.slug,
      persistedState: this.persistedState,
    });

    if (next.slugState) {
      const nextState = next.slugState;
      this.persistedState = nextState.persistedState;
      this.graphViewportReady = nextState.graphViewportReady;
      this.imageViewportReady = nextState.imageViewportReady;
      this.camera.clearViewportTarget();
      this.targetImageViewport = nextState.targetImageViewport;
      this.imageAsset.set(null);
      this.imageLoading.set(this.hasImageSource());
      this.imageViewport.set(nextState.imageViewport);
      this.selectedNodeSource = nextState.selectedNodeSource;
      this.hasUserAdjustedGraphView = nextState.hasUserAdjustedGraphView;
      this.pendingInitialEntityFocus = nextState.pendingInitialEntityFocus;
    }

    if (next.imageState) {
      const nextState = next.imageState;
      this.persistedState = nextState.persistedState;
      this.imageAsset.set(null);
      this.imageLoading.set(this.hasImageSource());
      this.imageViewportReady = nextState.imageViewportReady;
      this.targetImageViewport = nextState.targetImageViewport;
      this.imageViewport.set(nextState.imageViewport);
    }

    const incomingGraphData = changes['graphData']?.currentValue as
      GraphResponseDto | null | undefined;
    if (incomingGraphData && incomingGraphData !== this.appliedGraphData) {
      this.appliedGraphData = incomingGraphData;
      this.applyGraphResponse(incomingGraphData);
      return;
    }

    if (changes['requestedNodeId'] && this.requestedNodeId) {
      this.selectNodeWithoutViewportChange(this.requestedNodeId);
    }

    if (next.shouldLoadGraph && !this.graphData) {
      this.loadGraph();
    }
  }

  ngOnInit(): void {
    if (this.privateCamera) this.environment.set(loadGraphEnvironmentPreference(true));
    if (
      this.isBrowser &&
      (this.privateCamera ||
        (this.slug && this.showControls && !this.overviewMode && !this.imageOnly))
    ) {
      this.engine.set('Spatial Orbit');
    }
  }

  ngAfterViewInit(): void {
    if (!this.isBrowser) {
      return;
    }

    if (this.graph()) {
      this.pinCenterNode();
      this.pendingInitialEntityFocus = true;
      this.startAnimationLoop();
      this.scheduleInitialEntityFocus();
    }
  }

  ngOnDestroy(): void {
    this.flushPendingGraphViewport();
    this.persistExplorerState();
    this.loadSub?.unsubscribe();
    this.expansionSub?.unsubscribe();
    this.graphResizeObserver?.disconnect();
    this.imageResizeObserver?.disconnect();

    this.camera.destroy(this.isBrowser);
    this.interactions.destroy(this.isBrowser);
    this.clearHoverClearTimer();
    this.clearGraphInteractionSettleTimer();
    this.clearWorkspaceTransitionSettleTimer();
  }

  private loadGraph(): void {
    if (!this.slug) {
      return;
    }

    this.expansionSub?.unsubscribe();
    this.expansionNotice.set('');
    this.expandingNodeId.set(null);
    this.contextVisible.set(false);
    this.loading.set(true);
    this.initialGraphViewportReady.set(false);
    this.graph.set(null);
    this.error.set(null);
    this.clearHoverClearTimer();
    this.hoveredNodeId.set(null);
    this.hoveredEdgeId.set(null);
    this.tooltip.set(null);
    this.loadSub?.unsubscribe();

    this.loadSub = this.api.graph(this.slug).subscribe({
      next: (response) => this.applyGraphResponse(response),
      error: () => {
        this.loading.set(false);
        this.error.set('graph.loadError');
      },
    });
  }

  private applyGraphResponse(response: GraphResponseDto): void {
    const previousGraph = this.graph();
    const previousSelectedNodeId = this.selectedNodeId();
    const shouldPreserveRuntime = this.preserveRuntimeOnGraphChange && !!previousGraph;
    if (!shouldPreserveRuntime) this.graphNodeFitScale.set(null);
    const loadedState = buildLoadedGraphRuntime({
      initialized: initializeLoadedGraphState(response, this.persistedState?.graph),
    });

    this.graph.set(loadedState.graph);
    this.relationshipLimit.set(
      initialRelationshipLimit(loadedState.graph.edges.length, this.isMobileViewport),
    );
    if (
      !this.privateCamera &&
      (!this.graphData || this.detailLayout) &&
      !this.overviewMode &&
      !shouldPreserveRuntime
    ) {
      const edges = selectProgressiveRelationships({
        graph: loadedState.graph,
        edges: loadedState.graph.edges.filter(
          (edge) =>
            edge.source === loadedState.graph.centerId ||
            edge.target === loadedState.graph.centerId,
        ),
        limit: this.relationshipLimit(),
      });
      const ids = new Set([
        loadedState.graph.centerId,
        ...edges.flatMap((edge) => [edge.source, edge.target]),
      ]);
      this.revealedNodeIds.set(ids);
      this.explorationBatches.set([]);
      this.expansionNotice.set('');
      this.explorationDepths.set(
        Object.fromEntries([...ids].map((id) => [id, id === loadedState.graph.centerId ? 0 : 1])),
      );
      this.explorationParents.set(
        Object.fromEntries(
          [...ids]
            .filter((id) => id !== loadedState.graph.centerId)
            .map((id) => [id, loadedState.graph.centerId]),
        ),
      );
      this.hiddenDepths.set(new Set());
      this.expandedNodeIds = new Set([loadedState.graph.centerId]);
    } else if (this.graphData || this.overviewMode) this.revealedNodeIds.set(null);
    this.positions = shouldPreserveRuntime
      ? reuseGraphPositions(loadedState.graph, this.positions, loadedState.positions)
      : loadedState.positions;
    this.velocities = {};
    this.pinCenterNode();
    const { nodes, centerId } = loadedState.graph;
    if (this.privateCamera) {
      // Dense libraries need more slots on each outer ring so isolated nodes
      // don't force the connected core into a tiny part of the viewport.
      if (!shouldPreserveRuntime || nodes.length !== previousGraph?.nodes.length) {
        const rest = nodes.filter((n) => n.id !== centerId).sort((a, b) => b.degree - a.degree);
        if (rest.length === 1) this.positions[rest[0].id] = { x: 145, y: 0 };
        else
          for (let start = 0, level = 1; start < rest.length; level++) {
            const ring = rest.slice(start, start + (nodes.length <= 20 ? rest.length : level * 8));
            Object.assign(
              this.positions,
              createCircularGraphLayout(ring, Math.max(145 * level, ring.length * 22)),
            );
            start += ring.length;
          }
      }
    } else this.warmupGraphLayout(shouldPreserveRuntime ? 10 : undefined);
    if (
      !this.privateCamera &&
      !this.isMobileViewport &&
      this.detailLayout &&
      !shouldPreserveRuntime
    ) {
      for (const point of Object.values(this.positions)) {
        point.x *= 0.7;
        point.y *= 0.7;
      }
      stopGraphMotion(this.graph(), this.positions, this.velocities);
    }

    this.entityTypeFilters.set(
      shouldPreserveRuntime
        ? reconcileGraphFilters(loadedState.graph.entityTypes, this.entityTypeFilters())
        : loadedState.entityTypeFilters,
    );
    this.relationTypeFilters.set(
      shouldPreserveRuntime
        ? reconcileGraphFilters(loadedState.graph.relationTypes, this.relationTypeFilters())
        : loadedState.relationTypeFilters,
    );
    this.labelsMode.set(loadedState.labelsMode);

    const requestedNodeId = loadedState.graph.nodes.some((node) => node.id === this.requestedNodeId)
      ? this.requestedNodeId
      : null;
    const nextSelectedNodeId = requestedNodeId
      ? requestedNodeId
      : shouldPreserveRuntime &&
          previousSelectedNodeId &&
          loadedState.graph.nodes.some((node) => node.id === previousSelectedNodeId)
        ? previousSelectedNodeId
        : loadedState.selectedNodeId;

    this.selectedNodeSource =
      nextSelectedNodeId === loadedState.graph.centerId ? 'center' : 'explicit';
    this.selectedNodeId.set(nextSelectedNodeId);
    this.hoveredNodeId.set(null);
    this.hoveredEdgeId.set(null);
    this.tooltip.set(null);

    this.pendingInitialEntityFocus = shouldPreserveRuntime
      ? false
      : loadedState.pendingInitialEntityFocus;
    this.hasUserAdjustedGraphView = shouldPreserveRuntime
      ? true
      : loadedState.hasUserAdjustedGraphView;
    this.camera.clearViewportTarget();
    this.graphViewportReady = shouldPreserveRuntime
      ? this.graphViewportReady
      : loadedState.graphViewportReady;
    this.initialGraphViewportReady.set(shouldPreserveRuntime);
    this.graphLayoutActive =
      !this.privateCamera &&
      !(this.detailLayout && (!this.isMobileViewport || this.revealedNodeIds())) &&
      loadedState.graphLayoutActive;
    this.graphLayoutFrames = loadedState.graphLayoutFrames;
    this.graphSettledFrames = loadedState.graphSettledFrames;

    if (!shouldPreserveRuntime) {
      const restore =
        this.engine() !== 'SVG' && !this.graphData && this.detailLayout
          ? loadExplorerState(this.slug)?.graph
          : null;
      this.focusCurrentEntity(false);
      if (restore) {
        this.cancelPendingInitialGraphFocus(true);
        const id = restore.selectedNodeId;
        if (id && this.graphDerived().visibleNodeIds.has(id))
          this.selectNodeWithoutViewportChange(id);
      }
    }

    this.loading.set(false);
    this.error.set(null);
    this.startAnimationLoop();

    if (shouldPreserveRuntime) {
      this.renderTick.update((value) => value + 1);
      this.persistExplorerState();
      return;
    }

    this.scheduleInitialEntityFocus();
    this.ensureInitialGraphFit();
  }

  private pinCenterNode(): void {
    const graph = this.graph();
    if (!graph) {
      return;
    }

    this.pinGraphCenterNode(graph);
  }

  private pinGraphCenterNode(graph: GraphData): void {
    pinGraphCenter(graph, this.positions, this.velocities);
  }

  private warmupGraphLayout(passes?: number): void {
    const graph = this.layoutGraph();
    if (!graph) {
      return;
    }

    if (this.isMobileViewport && this.detailLayout && this.revealedNodeIds()) {
      this.seedMobileGraph();
      return;
    }
    warmupPreparedGraphLayout(
      graph,
      this.positions,
      this.velocities,
      (currentGraph) => this.pinGraphCenterNode(currentGraph),
      undefined,
      passes,
    );
  }

  private startAnimationLoop(): void {
    this.interactions.startLoop(this.isBrowser, () => this.advanceAnimationFrame());
  }

  private advanceAnimationFrame(): boolean {
    const loop = advanceExplorerLoop({
      graph: this.layoutGraph(),
      positions: this.positions,
      velocities: this.velocities,
      layoutScratch: undefined,
      pointerSession: this.interactions.pointerSession,
      ambientMotion: this.ambientMotion && !this.reducedMotion(),
      selectedNodeId: this.selectedNodeId(),
      loopState: {
        graphLayoutActive: this.graphLayoutActive,
        graphLayoutFrames: this.graphLayoutFrames,
        graphSettledFrames: this.graphSettledFrames,
      },
      pinCenterNode: () => this.pinCenterNode(),
      camera: this.camera,
      currentGraphViewport: this.graphViewport(),
      applyGraphViewport: (viewport) => this.graphViewport.set(viewport),
      onGraphViewportDone: () => {
        this.graphViewportReady = true;
        this.graphViewportAnimating.set(false);
        this.persistExplorerState();
      },
      currentImageViewport: this.imageViewport(),
      targetImageViewport: this.targetImageViewport,
    });

    this.graphLayoutActive = loop.graphLayoutActive;
    this.graphLayoutFrames = loop.graphLayoutFrames;
    this.graphSettledFrames = loop.graphSettledFrames;
    if (loop.nextImageViewport) this.imageViewport.set(loop.nextImageViewport);
    this.targetImageViewport = loop.nextImageTarget;
    if (loop.imageAnimationDone) {
      this.imageViewportReady = true;
      this.persistExplorerState();
    }
    if (loop.shouldRender) this.renderTick.update((value) => value + 1);
    return loop.shouldContinue;
  }

  private setupGraphStage(): void {
    const graphStage = this.graphStage?.nativeElement;
    this.graphResizeObserver = setupResizeObserverRuntime({
      isBrowser: this.isBrowser,
      observer: this.graphResizeObserver,
      host: graphStage,
      onMeasure: () => this.measureGraphStage(graphStage),
    });

    if (!graphStage) {
      return;
    }

    if (
      shouldEnsureInitialGraphFit({
        isBrowser: this.isBrowser,
        hasUserAdjustedGraphView: this.hasUserAdjustedGraphView,
      }) &&
      this.graph()
    ) {
      this.pendingInitialEntityFocus = true;
      this.scheduleInitialEntityFocus();
      this.ensureInitialGraphFit();
    }
  }

  private setupImageStage(): void {
    const imageStage = this.imageStage?.nativeElement;
    this.imageResizeObserver = setupResizeObserverRuntime({
      isBrowser: this.isBrowser,
      observer: this.imageResizeObserver,
      host: imageStage,
      onMeasure: () => this.measureImageStage(imageStage),
    });

    if (imageStage) {
      this.reportArtworkTransitionTarget(imageStage);
    }
  }
  private measureGraphStage(host = this.graphStage?.nativeElement, force = false): void {
    if (this.workspaceResizePaused && !force) {
      this.pendingGraphMeasure = true;
      return;
    }

    const measured = measureGraphStageRuntime({
      host,
      previousSize: this.graphSize(),
      graphViewportReady: this.graphViewportReady,
      currentViewport: this.graphViewport(),
      targetViewport: this.camera.viewportTarget,
    });
    const nextSize = measured.nextSize;
    if (!nextSize) {
      return;
    }

    this.graphSize.set(nextSize);
    this.graphStageRectCache = null;

    if (!this.graph()) {
      return;
    }

    if (
      this.detailLayout &&
      !this.hasUserAdjustedGraphView &&
      !this.pendingInitialEntityFocus &&
      !document.fullscreenElement
    ) {
      this.focusCurrentEntity(false);
      return;
    }

    if (this.pendingInitialEntityFocus) {
      this.scheduleInitialEntityFocus();
      return;
    }

    if (!measured.restored) {
      return;
    }

    const restored = measured.restored;
    this.graphViewport.set(restored.current);
    if (restored.target) {
      this.camera.restoreViewportTarget(restored.target);
      return;
    }

    this.camera.clearViewportTarget();
    if (restored.shouldMarkGraphViewportReady) {
      this.graphViewportReady = true;
    }
    if (restored.shouldMarkInitialGraphViewportReady) {
      this.initialGraphViewportReady.set(true);
    }
  }

  private measureImageStage(host = this.imageStage?.nativeElement, force = false): void {
    if (this.workspaceResizePaused && !force) {
      this.pendingImageMeasure = true;
      return;
    }

    const measured = measureImageStageRuntime({
      host,
      previousSize: this.imageSize(),
      imageViewportReady: this.imageViewportReady,
      viewport: this.imageViewport(),
      asset: this.imageAsset(),
      viewportOptions: this.imageViewportOptions(),
    });
    const nextSize = measured.nextSize;
    if (!nextSize) {
      return;
    }

    this.imageSize.set(nextSize);
    if (host) {
      this.reportArtworkTransitionTarget(host);
    }
    if (measured.shouldSyncViewport) {
      this.syncImageViewport(undefined, false);
      return;
    }

    if (!measured.nextViewport) {
      return;
    }

    this.targetImageViewport = null;
    this.imageViewport.set(measured.nextViewport);
    this.imageViewportReady = true;
  }

  private beginWorkspaceTransitionSettle(): void {
    if (!this.isBrowser) {
      return;
    }

    if (this.isMobileViewport) {
      this.workspaceResizePaused = false;
      this.clearWorkspaceTransitionSettleTimer();
      requestAnimationFrame(() => this.flushWorkspaceTransitionMeasurements());
      this.workspaceTransitionSettleTimer = setTimeout(() => {
        this.workspaceTransitionSettleTimer = null;
        this.flushWorkspaceTransitionMeasurements();
      }, 240);
      return;
    }

    this.workspaceResizePaused = true;
    this.clearWorkspaceTransitionSettleTimer();
    this.workspaceTransitionSettleTimer = setTimeout(() => {
      this.workspaceResizePaused = false;
      this.workspaceTransitionSettleTimer = null;
      this.flushWorkspaceTransitionMeasurements();
    }, 320);
  }

  private flushWorkspaceTransitionMeasurements(): void {
    if (this.pendingGraphMeasure || this.graphStage?.nativeElement) {
      this.pendingGraphMeasure = false;
      this.measureGraphStage(undefined, true);
    }

    if (this.pendingImageMeasure || this.imageStage?.nativeElement) {
      this.pendingImageMeasure = false;
      this.measureImageStage(undefined, true);
    }
  }

  private clearWorkspaceTransitionSettleTimer(): void {
    if (!this.workspaceTransitionSettleTimer) {
      return;
    }

    clearTimeout(this.workspaceTransitionSettleTimer);
    this.workspaceTransitionSettleTimer = null;
  }

  onImageLoaded(event: Event): void {
    const image = event.target as HTMLImageElement;
    this.imageAsset.set({
      width: image.naturalWidth || image.width,
      height: image.naturalHeight || image.height,
    });
    this.imageLoading.set(false);
    if (this.imageStage?.nativeElement) {
      this.reportArtworkTransitionTarget(this.imageStage.nativeElement);
    }
    this.targetImageViewport = null;
    this.imageViewportReady = false;
    this.syncImageViewport(undefined, false, true);
  }

  private reportArtworkTransitionTarget(host: HTMLDivElement): void {
    if (!this.artworkTransition.isForSlug(this.slug)) {
      return;
    }

    const rect = host.getBoundingClientRect();
    this.artworkTransition.reportDestinationFrame(this.slug, {
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
    });
  }

  graphViewportTransform(): string {
    return graphViewportTransform(this.graphViewport());
  }

  imageTransform(): string {
    return imageViewportTransform(this.imageViewport());
  }

  imageBackdrop(): string | null {
    return graphImageBackdrop(this.imagePresentation().src ?? this.imageUrl);
  }

  nodePosition(nodeId: string): GraphPoint {
    this.renderTick();
    return createGraphNodePosition(this.positions, nodeId);
  }

  nodeSize(nodeId: string): number {
    const node = this.graphDerived().nodeMap.get(nodeId);
    return node ? graphNodeSize(node, this.graph()?.centerId ?? null, this.selectedNodeId()) : 22;
  }

  nodeHaloSize(nodeId: string): number {
    const node = this.graphDerived().nodeMap.get(nodeId);
    return node
      ? graphNodeHaloSize(node, this.graph()?.centerId ?? null, this.selectedNodeId())
      : 34;
  }

  restartExploration(): void {
    if (!this.isMobileViewport && this.graph()) {
      this.cancelPendingInitialGraphFocus(true);
      this.stabilizeGraphLayout();
      this.inspectorVisible.set(false);
      this.hoveredNodeId.set(null);
      this.hoveredEdgeId.set(null);
      this.tooltip.set(null);
      this.resetGraphView();
      return;
    }
    if (this.graphData && this.detailLayout && !this.overviewMode) {
      this.applyGraphResponse(this.graphData);
      this.resetGraphView();
      return;
    }
    if (this.graphData || this.overviewMode) {
      this.resetGraphView();
      return;
    }
    this.persistedState = null;
    this.inspectorVisible.set(false);
    this.loadGraph();
  }

  resetGraphView(animate = true): void {
    if (animate) this.scene?.spatial?.reset();
    this.focusCurrentEntity(animate);
  }

  resetImageView(animate = true): void {
    const next = createResetImageViewport({
      size: this.currentImageStageSize(),
      asset: this.imageAsset(),
      viewportOptions: this.imageViewportOptions(),
    });
    if (!next) return;
    if (animate) {
      this.targetImageViewport = next;
      this.startAnimationLoop();
      this.persistExplorerState();
      return;
    }
    this.applyImageViewport(next);
  }

  centerSelection(): void {
    if (this.scene?.spatial && this.selectedNodeId())
      return this.scene.spatial.focus(this.selectedNodeId()!);
    const graph = this.layoutGraph();
    if (!graph) return;
    const plan = createCenterSelectionPlan({
      graph,
      currentScale: this.currentGraphViewportState().scale,
      getNodePoint: (nodeId) => this.nodePosition(nodeId),
      createViewportCenteredOnPoint: (point, scale) =>
        this.createViewportCenteredOnPoint(point, scale),
    });
    if (plan) this.applyGraphViewportFocusPlan(plan);
  }

  focusCurrentEntity(animate = false): void {
    const graph = this.graph();
    if (!graph) return;
    const plan = createCurrentEntityFocusPlan({
      graph,
      animate,
      pendingInitialEntityFocus: this.pendingInitialEntityFocus,
      createEntityFocusedGraphViewport: () => this.createEntityFocusedGraphViewport(),
    });
    if (plan) this.applyGraphViewportFocusPlan(plan);
  }

  focusNode(nodeId: string, offset?: GraphPoint): void {
    const graph = this.graph();
    if (!graph || !this.graphDerived().nodeMap.has(nodeId)) return;
    const plan = createNodeFocusPlan({
      graph,
      nodeId,
      currentScale: this.currentGraphViewportState().scale,
      getNodePoint: (targetNodeId) => this.nodePosition(targetNodeId),
      createViewportCenteredOnPoint: (point, scale) =>
        this.createViewportCenteredOnPoint(point, scale),
    });
    if (plan && offset) {
      const originId = this.contextOriginNode()?.id;
      if (originId) {
        const a = this.nodePosition(originId);
        const b = this.nodePosition(nodeId);
        const midpoint = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        const scale = this.disableSelectionZoom
          ? this.currentGraphViewportState().scale
          : plan.nextViewport.scale;
        plan.nextViewport =
          this.createViewportCenteredOnPoint(midpoint, scale) ?? plan.nextViewport;
      }
      plan.nextViewport.x += offset.x;
      plan.nextViewport.y += offset.y;
    }
    if (plan) this.applyGraphViewportFocusPlan(plan);
  }

  openSelectedEntity(): void {
    const node = this.graphDerived().contextualNode;
    if (node) void this.router.navigate(['/entity', node.slug]);
  }

  adjustGraphZoom(factor: number): void {
    if (this.scene?.spatial) return this.scene.spatial.zoom(factor);
    const rect = this.currentGraphStageRect();
    if (!rect) return;
    const next = createGraphZoomViewport({
      currentViewport: this.currentGraphViewportState(),
      factor,
      rect,
    });
    this.interruptGraphViewportAutomation();
    this.scheduleGraphViewportUpdate(next);
  }

  adjustImageZoom(factor: number): void {
    const stage = this.imageStage?.nativeElement;
    const asset = this.imageAsset();
    if (!stage || !asset) return;
    const rect = stage.getBoundingClientRect();
    const next = zoomGraphImageViewport({
      current: this.imageViewport(),
      factor,
      anchor: { x: rect.width / 2, y: rect.height / 2 },
      size: this.currentImageStageSize(),
      asset,
    });
    if (next) this.applyImageViewport(next);
  }

  onGraphWheel(event: WheelEvent): void {
    this.markGraphInteractionActive(180);
    event.preventDefault();
    const rect = this.currentGraphStageRect();
    if (!rect) return;
    this.interruptGraphViewportAutomation();
    this.scheduleGraphViewportUpdate(
      createGraphWheelViewport({
        currentViewport: this.currentGraphViewportState(),
        factor: graphWheelFactor(event.deltaY, event.deltaMode, rect.height),
        clientX: event.clientX,
        clientY: event.clientY,
        rect,
      }),
    );
  }

  onImageWheel(event: WheelEvent): void {
    event.preventDefault();
    const stage = this.imageStage?.nativeElement;
    const asset = this.imageAsset();
    if (!stage || !asset) return;
    const next = zoomGraphImageViewport({
      current: this.imageViewport(),
      factor: event.deltaY < 0 ? 1.08 : 0.92,
      anchor: createImageWheelAnchor(event, stage.getBoundingClientRect()),
      size: this.currentImageStageSize(),
      asset,
    });
    if (next) this.applyImageViewport(next);
  }

  onGraphStagePointerDown(event: PointerEvent): void {
    this.interactions.graphStagePointerDown({
      event,
      isMobile: this.isMobileViewport,
      stage: this.graphStage?.nativeElement,
      currentViewport: this.currentGraphViewportState(),
      cancelInitialFocus: () => this.cancelPendingInitialGraphFocus(true),
      clearViewportTarget: () => this.cancelGraphViewportTarget(),
      clearTooltip: () => this.clearHoverClearTimer(),
    });
    this.markGraphInteractionActive(240);
  }

  onGraphStagePointerMove(event: PointerEvent): void {
    const active = this.interactions.graphStagePointerMove({
      event,
      stage: this.graphStage?.nativeElement,
      currentViewport: this.currentGraphViewportState(),
      clearViewportTarget: () => this.cancelGraphViewportTarget(),
      setViewport: (viewport) => this.graphViewport.set(viewport),
      scheduleViewport: (viewport) => this.scheduleGraphViewportUpdate(viewport),
      markReady: () => {
        this.graphViewportReady = true;
        this.initialGraphViewportReady.set(true);
        this.hasUserAdjustedGraphView = true;
      },
    });
    if (active) {
      this.markGraphInteractionActive(180);
    }
  }

  private clearCanvasSelection() {
    this.selectedNodeId.set(null);
    this.selectedNodeSource = 'center';
    this.lastNodeActivation = null;
    this.dismissTooltip();
  }

  onGraphStagePointerUp(event: PointerEvent): void {
    const clickedCanvas = this.interactions.graphStagePointerUp({
      event,
      flushViewport: () => this.flushPendingGraphViewport(),
      persist: () => this.persistExplorerState(),
    });
    if (clickedCanvas) {
      this.clearCanvasSelection();
      this.persistExplorerState();
    }
    this.markGraphInteractionActive(120);
    if (
      this.tooltip() &&
      !(event.target as Element | null)?.closest(
        '.graph-node, .graph-edge-hit, .graph-edge-label, .graph-tooltip',
      )
    ) {
      this.clearHover();
    }
  }

  onNodePointerDown(event: PointerEvent, nodeId: string): void {
    this.markGraphInteractionActive(240);
    this.interactions.nodePointerDown({
      event,
      nodeId,
      stage: this.graphStage?.nativeElement,
      currentViewport: this.currentGraphViewportState(),
      nodePoint: this.nodePosition(nodeId),
      cancelInitialFocus: () => this.cancelPendingInitialGraphFocus(true),
      activateLayout: () => {
        this.graphLayoutActive = true;
        this.graphLayoutFrames = 0;
        this.graphSettledFrames = 0;
      },
      startLoop: () => this.startAnimationLoop(),
      clearTooltip: () => this.tooltip.set(null),
    });
  }

  onNodePointerMove(event: PointerEvent): void {
    if (this.interactions.pointerSession?.kind === 'node-drag') {
      this.markGraphInteractionActive(180);
    }
    this.interactions.nodePointerMove({
      event,
      graph: this.graph(),
      currentViewport: this.currentGraphViewportState(),
      pinCenterNode: () => this.pinCenterNode(),
      bumpRenderTick: () => this.renderTick.update((value) => value + 1),
      setNodePosition: (nodeId, point) => {
        this.positions[nodeId] = point;
      },
    });
  }

  onNodePointerUp(event: PointerEvent): void {
    this.interactions.nodePointerUp({
      event,
      focusNode: (targetNodeId) => this.handleNodeActivation(targetNodeId),
      activateLayout: () => {
        this.graphLayoutActive = true;
        this.graphLayoutFrames = 0;
        this.graphSettledFrames = 0;
      },
      startLoop: () => this.startAnimationLoop(),
      persist: () => this.persistExplorerState(),
    });
    this.markGraphInteractionActive(140);
  }

  onNodePointerCancel(event: PointerEvent): void {
    this.interactions.nodePointerCancel(event, () => this.persistExplorerState());
  }

  onImagePointerDown(event: PointerEvent): void {
    this.imageTapStart =
      event.isPrimary &&
      event.button === 0 &&
      !(event.target as Element | null)?.closest('button, a, input, textarea, select, label')
        ? { x: event.clientX, y: event.clientY, time: performance.now(), id: event.pointerId }
        : null;
    if (!event.isPrimary) this.lastImageTap = null;
    this.interactions.imagePointerDown({
      event,
      stage: this.imageStage?.nativeElement,
      asset: this.imageAsset(),
      currentViewport: this.imageViewport(),
      clearTarget: () => {
        this.targetImageViewport = null;
      },
    });
  }

  onImagePointerMove(event: PointerEvent): void {
    if (
      this.imageTapStart &&
      Math.hypot(event.clientX - this.imageTapStart.x, event.clientY - this.imageTapStart.y) > 12
    ) {
      this.imageTapStart = null;
      this.lastImageTap = null;
    }
    this.interactions.imagePointerMove({
      event,
      stage: this.imageStage?.nativeElement,
      currentViewport: this.imageViewport(),
      size: this.currentImageStageSize(),
      asset: this.imageAsset(),
      setTarget: (viewport) => {
        this.targetImageViewport = viewport;
      },
      setViewport: (viewport) => this.imageViewport.set(viewport),
      markReady: () => {
        this.imageViewportReady = true;
      },
    });
  }

  onImagePointerUp(event: PointerEvent): void {
    this.interactions.imagePointerEnd(event, () => this.persistExplorerState());
    const start = this.imageTapStart;
    this.imageTapStart = null;
    const now = performance.now();
    if (!start || start.id !== event.pointerId || now - start.time > 300) return;
    const last = this.lastImageTap;
    if (
      last &&
      now - last.time < 320 &&
      Math.hypot(event.clientX - last.x, event.clientY - last.y) < 24
    ) {
      this.lastImageTap = null;
      this.toggleImageZoom(event);
    } else {
      this.lastImageTap = { x: event.clientX, y: event.clientY, time: now };
    }
  }

  toggleImageZoom(event: PointerEvent): void {
    const stage = this.imageStage?.nativeElement;
    const asset = this.imageAsset();
    if (!stage || !asset) return;
    const current = this.imageViewport();
    if (current.scale > current.fitScale * 1.1) {
      this.resetImageView();
      return;
    }
    const rect = stage.getBoundingClientRect();
    const next = zoomGraphImageViewport({
      current,
      factor: 2,
      anchor: { x: event.clientX - rect.left, y: event.clientY - rect.top },
      size: this.currentImageStageSize(),
      asset,
    });
    if (next) this.applyImageViewport(next);
  }

  onImagePointerCancel(event: PointerEvent): void {
    this.imageTapStart = null;
    this.lastImageTap = null;
    this.interactions.imagePointerEnd(event, () => this.persistExplorerState());
  }

  onNodeHover(event: PointerEvent, nodeId: string): void {
    this.clearHoverClearTimer();
    const node = this.graphDerived().nodeMap.get(nodeId);
    if (!node || !canHandleHover(this.interactions.pointerSession)) return;
    if (this.hoveredNodeId() === node.id && this.tooltip()) {
      return;
    }
    this.interruptGraphViewportAutomation();
    this.hoveredNodeId.set(node.id);
    this.hoveredEdgeId.set(null);
    this.tooltip.set({
      ...createNodeHoverTooltip({
        event,
        title: node.label,
        type: graphNodeTypeKey(node),
        body: node.metadata?.summary ?? null,
      }),
      image: this.scene?.spatial
        ? this.renderedNodes().find((n) => n.node.id === node.id)?.imageUrl
        : null,
    });
  }

  onEdgeHover(event: PointerEvent, edge: GraphEdge): void {
    this.clearHoverClearTimer();
    this.applyEdgeHover(event, edge);
  }

  onEdgeActivate(event: PointerEvent, edge: GraphEdge): void {
    if (!this.isMobileViewport || event.pointerType === 'mouse') {
      return;
    }

    const now = Date.now();
    const isDoubleActivation =
      this.lastEdgeActivation?.edgeId === edge.id &&
      now - this.lastEdgeActivation.at <= GraphComponent.EDGE_DOUBLE_ACTIVATION_MS;

    if (!isDoubleActivation) {
      this.lastEdgeActivation = { edgeId: edge.id, at: now };
      return;
    }

    this.lastEdgeActivation = null;
    this.clearHoverClearTimer();
    this.applyEdgeHover(event, edge);
  }

  onTooltipMove(): void {
    this.clearHoverClearTimer();
    if (!canHandleHover(this.interactions.pointerSession) || !this.tooltip()) return;
    this.interruptGraphViewportAutomation();
  }

  clearHover(): void {
    if (
      this.graphStage?.nativeElement.querySelector(
        '.graph-tooltip:focus-visible, .graph-tooltip :focus-visible',
      )
    )
      return;
    this.clearHoverClearTimer();
    this.hoverClearTimer = setTimeout(() => {
      this.hoverClearTimer = null;
      if (!canHandleHover(this.interactions.pointerSession)) return;
      this.dismissTooltip();
    }, 200);
  }

  dismissTooltip(): void {
    this.clearHoverClearTimer();
    this.hoveredNodeId.set(null);
    this.hoveredEdgeId.set(null);
    this.camera.clearTooltip();
    this.tooltip.set(null);
  }

  toggleEntityType(type: string): void {
    this.entityTypeFilters.update((filters) => toggleGraphFilter(filters, type));
    this.ensureSelectionVisible();
    this.persistExplorerState();
  }

  toggleRelationType(type: string): void {
    this.relationTypeFilters.update((filters) => toggleGraphFilter(filters, type));
    this.persistExplorerState();
  }

  setAllEntityTypes(enabled: boolean): void {
    const nextFilters = setAllGraphFilters(this.graph(), 'entity', enabled);
    if (!nextFilters) {
      return;
    }

    this.entityTypeFilters.set(nextFilters);
    this.ensureSelectionVisible();
    this.persistExplorerState();
  }

  setAllRelationTypes(enabled: boolean): void {
    const nextFilters = setAllGraphFilters(this.graph(), 'relation', enabled);
    if (!nextFilters) {
      return;
    }

    this.relationTypeFilters.set(nextFilters);
    this.persistExplorerState();
  }

  readonly expansionNotice = signal('');
  private readonly pendingNeighbors = computed(() => {
    const revealed = this.revealedNodeIds();
    if (!revealed) return new Map<string, Set<string>>();
    const { eligibleEdges, visibleNodeIds } = this.graphDerived();
    return availableNeighbors(eligibleEdges, revealed, visibleNodeIds);
  });

  readonly connectionSteps = computed<ConnectionStep[]>(() => {
    const graph = this.graph();
    if (!graph) return [];
    const { hiddenRelationshipCount, centerNode } = this.graphDerived();
    const limit = relationshipBatchSize(this.isMobileViewport);
    if (!this.revealedNodeIds()) {
      return hiddenRelationshipCount && centerNode
        ? [
            {
              id: centerNode.id,
              label: centerNode.label,
              primary: true,
              count: Math.min(limit, hiddenRelationshipCount),
            },
          ]
        : [];
    }
    const steps: ConnectionStep[] = [];
    const pending = this.pendingNeighbors();
    for (const { node, imageUrl, typeLabel } of this.renderedNodes()) {
      if (this.hiddenDepths().has((this.explorationDepths()[node.id] ?? 0) + 1)) continue;
      const size = pending.get(node.id)?.size ?? 0;
      if (!size && (this.graphData || !node.slug || this.expandedNodeIds.has(node.id))) continue;
      const step = {
        id: node.id,
        label: node.label,
        image: imageUrl,
        typeLabel,
        primary: node.id === graph.centerId,
        count: size ? Math.min(size, limit) : null,
      };
      if (node.id === this.selectedNodeId()) steps.unshift(step);
      else if (node.id === graph.centerId)
        steps.splice(steps[0]?.id === this.selectedNodeId() ? 1 : 0, 0, step);
      else steps.push(step);
    }
    return steps;
  });

  showMoreRelationships(origin = this.connectionSteps()[0]?.id): void {
    if (!origin || this.expandingNodeId()) return;
    this.expansionNotice.set('');
    if (this.revealedNodeIds()) {
      if (this.pendingNeighbors().has(origin)) this.revealConnections(origin);
      else this.expandSelectedNode(origin);
      return;
    }
    const total = this.graphDerived().totalRelationshipCount;
    this.relationshipLimit.update((current) =>
      nextRelationshipLimit(current, total, this.isMobileViewport),
    );
    this.warmupGraphLayout(10);
    this.graphLayoutActive = true;
    this.graphLayoutFrames = 0;
    this.graphSettledFrames = 0;
    this.startAnimationLoop();
    this.renderTick.update((value) => value + 1);
  }

  showFewerRelationships(): void {
    if (this.expandingNodeId()) return;
    this.expansionNotice.set('');
    const visible = this.revealedNodeIds();
    const batches = this.explorationBatches();
    if (visible) {
      const last = batches.at(-1);
      if (!last) return;
      if (last.fetched) {
        this.expandedNodeIds.delete(last.origin);
        this.graph.set(undoExpansion(this.graph()!, last.fetched));
      }
      this.revealedNodeIds.set(new Set([...visible].filter((id) => !last.ids.includes(id))));
      this.explorationBatches.set(batches.slice(0, -1));
      this.explorationDepths.update((depths) => {
        const remaining = { ...depths };
        for (const id of last.ids) delete remaining[id];
        return remaining;
      });
      this.hiddenDepths.update(
        (hidden) => new Set(this.explorationLayers().filter((depth) => hidden.has(depth))),
      );
      this.explorationParents.update((parents) => {
        const remaining = { ...parents };
        for (const id of last.ids) delete remaining[id];
        return remaining;
      });
      this.contextVisible.set(false);
      this.ensureSelectionVisible();
      this.renderTick.update((value) => value + 1);
      return;
    }
    const total = this.graph()?.edges.length ?? 0;
    this.relationshipLimit.update((current) =>
      previousRelationshipLimit(current, total, this.isMobileViewport),
    );
    this.warmupGraphLayout(10);
    this.graphLayoutActive = true;
    this.graphLayoutFrames = 0;
    this.graphSettledFrames = 0;
    this.startAnimationLoop();
    this.renderTick.update((value) => value + 1);
  }

  canShowFewerRelationships(): boolean {
    if (this.revealedNodeIds()) return this.explorationBatches().length > 0;
    const total = this.graph()?.edges.length ?? 0;
    return (
      !this.revealedNodeIds() &&
      this.relationshipLimit() > initialRelationshipLimit(total, this.isMobileViewport)
    );
  }

  toggleGraphImages(): void {
    this.imagesEnabled.update((enabled) => !enabled);
    saveGraphImagesPreference(this.imagesEnabled());
  }

  setEnvironment(preference: GraphEnvironmentPreference): void {
    this.environment.set(preference);
    saveGraphEnvironmentPreference(preference);
  }

  setLabelsMode(mode: 'auto' | 'always' | 'hidden'): void {
    this.labelsMode.set(mode);
    this.persistExplorerState();
  }

  toggleInspector(): void {
    if (!this.showInspector) {
      return;
    }

    this.inspectorVisible.update((value) => !value);
  }

  openImageInfo(): void {
    if (!this.isMobileViewport || !this.entityInfo) {
      return;
    }

    this.imageInfoOpen.set(true);
  }

  closeImageInfo(): void {
    this.imageInfoOpen.set(false);
  }

  readonly fullscreenPanel = signal<'image' | 'graph' | null>(null);
  readonly fullscreenFailed = signal(false);

  @HostListener('document:keydown.escape', ['$event'])
  exitPanelFullscreen(event: Event): void {
    if (this.inspectorVisible()) {
      this.inspectorVisible.set(false);
      event.stopPropagation();
      return;
    }
    if (this.contextVisible() && this.selectedNodeId()) {
      this.contextVisible.set(false);
      event.stopPropagation();
      return;
    }
    if (!this.fullscreenPanel() || !document.fullscreenElement) return;
    event.stopPropagation();
    void document.exitFullscreen().catch(() => this.fullscreenFailed.set(true));
  }

  @HostListener('document:fullscreenchange')
  onFullscreenChange(): void {
    if (!document.fullscreenElement) this.fullscreenPanel.set(null);
  }

  async togglePanelFullscreen(panel: 'image' | 'graph', event: MouseEvent): Promise<void> {
    if (!this.detailLayout || (this.isMobileViewport && this.workspaceFocused)) {
      this.workspaceFocusToggle.emit();
      return;
    }
    const button = event.currentTarget as HTMLElement;
    const element = button.closest<HTMLElement>('.explorer-image-pane, .explorer-graph-pane');
    if (!element) return;
    this.fullscreenFailed.set(false);
    try {
      if (document.fullscreenElement === element) {
        await document.exitFullscreen();
      } else {
        await element.requestFullscreen();
        this.fullscreenPanel.set(panel);
      }
    } catch {
      this.fullscreenFailed.set(true);
    }
  }

  private ensureSelectionVisible(): void {
    const nextSelectedNodeId = ensureGraphSelectionVisible(
      this.graph(),
      this.selectedNodeId(),
      this.graphDerived().visibleNodeIds,
    );
    if (!nextSelectedNodeId || nextSelectedNodeId === this.selectedNodeId()) {
      return;
    }

    this.selectedNodeSource = 'center';
    this.selectedNodeId.set(nextSelectedNodeId);
  }

  private handleNodeActivation(nodeId: string): void {
    const now = Date.now();
    const isDoubleActivation =
      this.lastNodeActivation?.nodeId === nodeId &&
      now - this.lastNodeActivation.at <= GraphComponent.NODE_DOUBLE_ACTIVATION_MS;

    this.stabilizeGraphLayout();
    const showCard =
      this.detailLayout &&
      (!this.graphData || !!this.revealedNodeIds()) &&
      nodeId !== this.graph()?.centerId;
    this.contextVisible.set(showCard);
    if (showCard || this.disableSelectionZoom) this.selectNodeWithoutViewportChange(nodeId);
    else this.focusNode(nodeId);
    if (showCard) {
      this.dismissTooltip();
      afterNextRender(() => this.focusBesideCard(nodeId), { injector: this.injector });
    } else this.scene?.spatial?.focus(nodeId);
    this.emitNodeSelection(nodeId);

    if (this.openNodeOnSelect) {
      this.openNodeEntity(nodeId);
      return;
    }

    if (isDoubleActivation) {
      this.lastNodeActivation = null;
      this.nodeOpen.emit(nodeId);
      if (this.allowNodeOpen) {
        this.openNodeEntity(nodeId);
      }
      return;
    }

    this.lastNodeActivation = { nodeId, at: now };
  }

  private focusBesideCard(nodeId: string): void {
    if (!this.contextVisible() || this.selectedNodeId() !== nodeId) return;
    const stage = this.graphStage?.nativeElement;
    const card = stage?.parentElement?.querySelector<HTMLElement>('.graph-context-panel');
    if (!stage || !card) return;
    card.querySelector('.graph-context-body')?.scrollTo(0, 0);
    const bounds = stage.getBoundingClientRect();
    const panel = card.getBoundingClientRect();
    const left = panel.left - bounds.left;
    const above = panel.top - bounds.top;
    // Keep the selected node in the free part of the canvas, including on touch screens.
    const offset = { x: 0, y: 0 };
    if (left < bounds.width / 2 + 56 && above < bounds.height / 2 + 56) {
      if (left > above) offset.x = (left - bounds.width) / 2;
      else offset.y = (above - bounds.height) / 2;
    }
    if (this.scene?.spatial) this.scene.spatial.focus(nodeId, offset, this.contextOriginNode()?.id);
    else {
      if (this.disableSelectionZoom) {
        const node = stage
          .querySelector('[data-node-id="' + CSS.escape(nodeId) + '"]')
          ?.getBoundingClientRect();
        if (node && (node.right < panel.left || node.bottom < panel.top)) return;
      }
      this.focusNode(nodeId, offset);
    }
  }

  private emitNodeSelection(nodeId: string): void {
    const node = this.graphDerived().nodeMap.get(nodeId) ?? null;
    if (!node?.slug) {
      return;
    }

    this.nodeSelect.emit(node.slug);
  }

  private selectNodeWithoutViewportChange(nodeId: string): void {
    const graph = this.graph();
    if (!graph) {
      return;
    }

    this.selectedNodeSource = nodeId === graph.centerId ? 'center' : 'explicit';
    this.selectedNodeId.set(nodeId);
    this.renderTick.update((value) => value + 1);
  }

  private openNodeEntity(nodeId: string): void {
    const node = this.graphDerived().nodeMap.get(nodeId) ?? null;
    if (!node?.slug) {
      return;
    }

    void this.router.navigate(['/entity', node.slug]);
  }

  private stabilizeGraphLayout(): void {
    this.graphLayoutActive = false;
    this.graphLayoutFrames = 0;
    this.graphSettledFrames = 0;
    stopGraphMotion(this.graph(), this.positions, this.velocities);
  }

  private createFittedGraphViewport(): GraphViewport | null {
    const viewport = createGraphFocusedViewport({
      graph: this.graph(),
      size: this.currentGraphStageSize(),
      positions: this.positions,
      filteredNodeIds: this.graphDerived().filteredNodes.map((node) => node.id),
      haloSizeForNode: (nodeId) => this.nodeHaloSize(nodeId) + (this.overviewMode ? 92 : 56),
      preferBoundsCenter: true,
      spatialNodes: !this.isMobileViewport,
      padding: this.isMobileViewport
        ? 76
        : this.overviewMode
          ? this.overviewViewportPadding()
          : this.detailLayout
            ? 72
            : 108,
    });
    if (viewport && this.graphNodeFitScale() === null) {
      this.graphNodeFitScale.set(viewport.scale);
    }
    return viewport;
  }

  private overviewViewportPadding(): number {
    const size = this.currentGraphStageSize();
    const shortestSide = Math.max(0, Math.min(size.width, size.height));
    return Math.max(112, Math.min(168, Math.round(shortestSide * 0.18)));
  }

  private createViewportCenteredOnPoint(point: GraphPoint, scale: number): GraphViewport | null {
    return createGraphViewportFromPoint(point, this.currentGraphStageSize(), scale);
  }

  private createEntityFocusedGraphViewport(): GraphViewport | null {
    if (this.isMobileViewport && this.detailLayout && this.revealedNodeIds()) {
      if (!this.hasUserAdjustedGraphView) this.seedMobileGraph();
      const points = this.graphDerived()
        .filteredNodes.map((node) => this.positions[node.id])
        .filter((point): point is GraphPoint => !!point);
      return this.createViewportCenteredOnPoint(mobileExplorationCenter(points), 1);
    }
    return this.createFittedGraphViewport();
  }

  private seedMobileGraph(): void {
    const graph = this.graph();
    if (!graph) return;
    const size = this.currentGraphStageSize();
    const ids = this.graphDerived()
      .filteredNodes.map((node) => node.id)
      .filter((id) => id !== graph.centerId);
    this.positions = {
      ...this.positions,
      ...seedMobileExploration(ids.slice(0, 5), size.width || 350, size.height || 440),
      [graph.centerId]: { x: 0, y: 0 },
    };
    this.renderTick.update((value) => value + 1);
  }

  toggleExplorationLayer(depth: number): void {
    this.hiddenDepths.update((current) => {
      const next = new Set(current);
      if (next.has(depth)) next.delete(depth);
      else next.add(depth);
      return next;
    });
    this.ensureSelectionVisible();
  }

  remainingSelectedConnections(): number | null {
    const node = this.graphDerived().selectedNode;
    const graph = this.graph();
    if (!node || !graph || !this.expandedNodeIds.has(node.id)) return null;
    return this.pendingNeighbors().get(node.id)?.size ?? 0;
  }

  readonly selectedStep = computed(() => {
    const id = this.graphDerived().selectedNode?.id;
    return id ? this.connectionSteps().find((step) => step.id === id) : undefined;
  });

  canExpandSelectedNode(): boolean {
    return !!this.selectedStep() && !this.expandingNodeId() && !!this.revealedNodeIds();
  }

  expandSelectedNode(nodeId?: string): void {
    const node = nodeId
      ? this.graph()?.nodes.find((item) => item.id === nodeId)
      : this.graphDerived().selectedNode;
    const original = this.graph();
    if (!node || !original || this.expandingNodeId()) return;
    if (this.graphData) {
      this.expandedNodeIds.add(node.id);
      this.revealConnections(node.id);
      return;
    }
    if (!node.slug) return;
    this.expansionError.set(false);
    this.expansionNotice.set('');
    if (this.expandedNodeIds.has(node.id) || this.pendingNeighbors().has(node.id)) {
      this.revealConnections(node.id);
      return;
    }
    this.expandingNodeId.set(node.id);
    this.expansionSub?.unsubscribe();
    this.expansionSub = this.api.graph(node.slug).subscribe({
      next: (response) => {
        if (this.graph()?.centerId !== original.centerId) return;
        if (response.centerId !== node.id) {
          this.expandingNodeId.set(null);
          this.expansionError.set(true);
          this.expansionNotice.set('graph.expansionError');
          return;
        }
        const delta = expansionDelta(this.graph()!, response);
        const merged = mergeExplorationGraph(this.graph()!, response);
        this.graph.set(merged);
        this.entityTypeFilters.set(
          reconcileGraphFilters(merged.entityTypes, this.entityTypeFilters()),
        );
        this.relationTypeFilters.set(
          reconcileGraphFilters(merged.relationTypes, this.relationTypeFilters()),
        );
        this.expandedNodeIds.add(node.id);
        this.expandingNodeId.set(null);
        this.revealConnections(node.id, delta);
      },
      error: () => {
        this.expandingNodeId.set(null);
        this.expansionError.set(true);
        this.expansionNotice.set('graph.expansionError');
        if (!nodeId) this.contextVisible.set(true);
      },
    });
  }

  private revealConnections(parentId: string, fetched?: ExplorationBatch['fetched']): void {
    const graph = this.graph();
    const visible = this.revealedNodeIds();
    if (!graph || !visible) return;
    const candidates = this.pendingNeighbors().get(parentId);
    const ids = candidates
      ? [...candidates].slice(0, relationshipBatchSize(this.isMobileViewport))
      : [];
    if (!ids.length) {
      const connected =
        fetched && this.graphDerived().filteredEdges.some((edge) => fetched.edges.has(edge.id));
      if (connected)
        this.explorationBatches.update((batches) => [
          ...batches,
          { origin: parentId, ids, fetched },
        ]);
      this.expansionNotice.set(connected ? 'graph.connectedExisting' : 'graph.noNewConnections');
      return;
    }
    this.cancelPendingInitialGraphFocus(true);
    this.stabilizeGraphLayout();
    const parent = this.positions[parentId] ?? { x: 0, y: 0 };
    this.positions = placeExplorationNodes(ids, parent, this.positions, visible);
    this.revealedNodeIds.set(new Set([...visible, ...ids]));
    this.explorationBatches.update((batches) => [...batches, { origin: parentId, ids, fetched }]);
    this.arrivalNodeIds.set(new Set(ids));
    this.explorationDepths.update((depths) => ({
      ...depths,
      ...Object.fromEntries(ids.map((id) => [id, (depths[parentId] ?? 0) + 1])),
    }));
    this.explorationParents.update((parents) => ({
      ...parents,
      ...Object.fromEntries(ids.map((id) => [id, parentId])),
    }));
    this.renderTick.update((value) => value + 1);
    const points = [parent, ...ids.map((id) => this.positions[id])];
    const point = {
      x: (Math.min(...points.map((p) => p.x)) + Math.max(...points.map((p) => p.x))) / 2,
      y: (Math.min(...points.map((p) => p.y)) + Math.max(...points.map((p) => p.y))) / 2,
    };
    const viewport = this.createViewportCenteredOnPoint(
      point,
      this.currentGraphViewportState().scale,
    );
    if (viewport) {
      this.camera.clearViewportTarget();
      this.graphViewport.set(viewport);
    }
  }

  private scheduleInitialEntityFocus(): void {
    this.camera.scheduleInitialFocus({
      isBrowser: this.isBrowser,
      pendingInitialEntityFocus: this.pendingInitialEntityFocus,
      hasUserAdjustedGraphView: this.hasUserAdjustedGraphView,
      hasGraph: !!this.graph(),
      size: this.graphSize(),
      runFocusPass: () => {
        this.pinCenterNode();
        this.resetGraphView(false);
      },
      hasGraphNow: () => !!this.graph(),
      onComplete: () => {
        this.pinCenterNode();
        this.resetGraphView(false);
        this.pendingInitialEntityFocus = false;
        this.initialGraphViewportReady.set(true);
        this.ensureInitialGraphFit();
        this.renderTick.update((value) => value + 1);
        this.persistExplorerState();
      },
    });
  }

  private ensureInitialGraphFit(): void {
    this.camera.ensureInitialFit({
      isBrowser: this.isBrowser,
      hasUserAdjustedGraphView: this.hasUserAdjustedGraphView,
      hasGraphNow: () => !!this.graph(),
      pinCenterNode: () => this.pinCenterNode(),
      computeNextViewport: () => this.createEntityFocusedGraphViewport(),
      applyViewport: (next) => {
        this.camera.clearViewportTarget();
        this.graphViewport.set(next);
        this.graphViewportReady = true;
      },
      onApplied: () => {
        this.renderTick.update((value) => value + 1);
        this.persistExplorerState();
      },
    });
  }

  private cancelPendingInitialGraphFocus(markUserAdjusted = false): void {
    this.camera.cancelInitialFocus({
      isBrowser: this.isBrowser,
      markUserAdjusted,
      onMarkUserAdjusted: () => {
        this.hasUserAdjustedGraphView = true;
      },
      onCancelPending: () => {
        this.pendingInitialEntityFocus = false;
        this.initialGraphViewportReady.set(true);
      },
    });
  }

  private cancelGraphViewportTarget(): void {
    this.camera.cancelViewportTarget(
      (value) => this.graphViewportAnimating.set(value),
      (value) => {
        this.graphViewportReady = value;
      },
    );
  }

  private interruptGraphViewportAutomation(): void {
    this.cancelPendingInitialGraphFocus(true);
    this.cancelGraphViewportTarget();
  }

  private applyGraphViewportFocusPlan(plan: GraphViewportFocusPlan): void {
    this.camera.applyFocusPlan({
      plan:
        plan.animate && this.reducedMotion()
          ? {
              ...plan,
              animate: false,
              shouldClearViewportTarget: true,
              shouldMarkGraphViewportReady: true,
            }
          : plan,
      setSelectedNodeSource: () => {
        this.selectedNodeSource = plan.selectedNodeSource;
      },
      setSelectedNodeId: () => {
        this.selectedNodeId.set(plan.selectedNodeId);
      },
      pinCenterNode: () => this.pinCenterNode(),
      setViewport: (viewport) => this.graphViewport.set(viewport),
      setGraphViewportReady: (value) => {
        this.graphViewportReady = value;
      },
      setInitialGraphViewportReady: (value) => this.initialGraphViewportReady.set(value),
      bumpRenderTick: () => this.renderTick.update((value) => value + 1),
      cancelPendingInitialFocus: () => this.cancelPendingInitialGraphFocus(true),
      startAnimation: (next, config) => this.startGraphViewportAnimation(next, config),
      persist: () => this.persistExplorerState(),
    });
  }

  private reducedMotion(): boolean {
    return this.isBrowser && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  }

  private startGraphViewportAnimation(
    next: GraphViewport,
    config: GraphViewportAnimationConfig = DEFAULT_GRAPH_VIEWPORT_ANIMATION,
  ): void {
    this.camera.startViewportAnimation({
      viewport: next,
      config,
      apply: (viewport) => this.graphViewport.set(viewport),
      setAnimating: (value) => this.graphViewportAnimating.set(value),
      startLoop: () => this.startAnimationLoop(),
    });
  }

  private currentGraphViewportState(): GraphViewport {
    return this.camera.currentViewport(this.graphViewport());
  }

  private currentGraphStageRect(): GraphStageRect | null {
    if (this.graphStageRectCache) {
      return this.graphStageRectCache;
    }

    const rect = this.graphStage?.nativeElement.getBoundingClientRect();
    if (!rect) {
      return null;
    }

    this.graphStageRectCache = {
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
    };
    return this.graphStageRectCache;
  }

  private markGraphInteractionActive(settleMs: number): void {
    if (!this.isBrowser) {
      return;
    }

    if (!this.graphInteractionActive()) {
      this.graphInteractionActive.set(true);
    }

    this.clearGraphInteractionSettleTimer();
    this.graphInteractionSettleTimer = setTimeout(() => {
      this.graphInteractionActive.set(false);
      this.graphInteractionSettleTimer = null;
    }, settleMs);
  }

  private clearGraphInteractionSettleTimer(): void {
    if (this.graphInteractionSettleTimer) {
      clearTimeout(this.graphInteractionSettleTimer);
      this.graphInteractionSettleTimer = null;
    }
  }

  private clearHoverClearTimer(): void {
    if (this.hoverClearTimer) {
      clearTimeout(this.hoverClearTimer);
      this.hoverClearTimer = null;
    }
  }

  private applyEdgeHover(event: PointerEvent, edge: GraphEdge): void {
    if (!canHandleHover(this.interactions.pointerSession)) return;
    if (this.hoveredEdgeId() === edge.id && this.tooltip()) {
      return;
    }
    this.interruptGraphViewportAutomation();
    this.hoveredNodeId.set(null);
    this.hoveredEdgeId.set(edge.id);
    const tooltip = createEdgeHoverTooltip(event, edge);
    if (this.scene?.spatial) {
      const nodes = this.graphDerived().nodeMap;
      tooltip.subtitle = [nodes.get(edge.source)?.label, nodes.get(edge.target)?.label].join(
        edge.directed ? ' → ' : ' ↔ ',
      );
    }
    this.tooltip.set(tooltip);
  }

  private scheduleGraphViewportUpdate(next: GraphViewport): void {
    this.camera.scheduleViewport(next, this.isBrowser, (viewport) =>
      this.graphViewport.set(viewport),
    );
  }

  private flushPendingGraphViewport(): void {
    this.camera.flushViewport((viewport) => this.graphViewport.set(viewport));
  }

  private syncImageViewport(
    mapViewport?: (current: ImageViewport) => ImageViewport,
    animate = false,
    forceFit = false,
  ): void {
    const next = syncGraphImageViewport({
      asset: this.imageAsset(),
      size: this.currentImageStageSize(),
      current: this.imageViewport(),
      persistedImage: this.persistedState?.image,
      viewportOptions: this.imageViewportOptions(),
      imageViewportReady: this.imageViewportReady,
      forceFit,
      mapViewport,
    });
    if (!next) {
      return;
    }

    if (animate) {
      this.targetImageViewport = next;
    } else {
      this.targetImageViewport = null;
      this.imageViewport.set(next);
      this.persistExplorerState();
    }

    this.imageViewportReady = true;
  }

  private applyImageViewport(next: ImageViewport): void {
    this.targetImageViewport = null;
    this.imageViewport.set(next);
    this.imageViewportReady = true;
    this.persistExplorerState();
  }

  private currentGraphStageSize(): { width: number; height: number } {
    return resolveLiveStageSize(this.graphStage?.nativeElement, this.graphSize());
  }

  private currentImageStageSize(): { width: number; height: number } {
    return resolveLiveStageSize(this.imageStage?.nativeElement, this.imageSize());
  }

  private imageViewportOptions() {
    const presentation = this.imagePresentation();
    return {
      entityType: this.entityType,
      focusX: presentation.focusX,
      focusY: presentation.focusY,
      zoom: presentation.zoom,
    };
  }

  private persistExplorerState(): void {
    const state = createExplorerPersistedState({
      slug: this.slug,
      graph: this.graph(),
      graphSize: this.currentGraphStageSize(),
      graphViewport: this.camera.currentOrTargetViewport(this.graphViewport()),
      positions: this.positions,
      selectedNodeId: this.selectedNodeId(),
      labelsMode: this.labelsMode(),
      entityTypeFilters: this.entityTypeFilters(),
      relationTypeFilters: this.relationTypeFilters(),
      asset: this.imageAsset(),
      imageSize: this.currentImageStageSize(),
      imageViewport: this.imageViewport(),
      targetImageViewport: this.targetImageViewport,
      imageViewportReady: this.imageViewportReady,
    });
    if (!state) {
      return;
    }

    this.persistedState = state;
    saveExplorerState(this.slug, state);
  }
}
