import {
  Directive,
  ViewRef,
  TemplateRef,
  ViewContainerRef,
  inject,
  Input,
  OnDestroy,
} from '@angular/core';

// Rebuilding the SVG on every switch retains detached event targets in Angular event replay.
// Keep one detached view per scene, outside change detection while WebGL is active.
@Directive({ selector: '[appGraphSvgActive]', standalone: true })
export class GraphSvgActive implements OnDestroy {
  private readonly container = inject(ViewContainerRef);
  private readonly template = inject(TemplateRef);
  private parked: ViewRef | null = null;

  @Input() set appGraphSvgActive(active: boolean) {
    if (active && !this.container.length) {
      if (this.parked) this.container.insert(this.parked);
      else this.container.createEmbeddedView(this.template);
      this.parked = null;
    } else if (!active && this.container.length) {
      this.parked = this.container.detach();
    }
  }

  ngOnDestroy() {
    this.parked?.destroy();
  }
}
