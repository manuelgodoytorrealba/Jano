import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { I18nService } from '../../core/i18n/i18n.service';
import { GraphControlsBarComponent } from './graph-controls-bar.component';
import { GraphInspectorPanelComponent } from './graph-inspector-panel.component';
import { DEFAULT_GRAPH_ENVIRONMENT } from './graph-environment-preference';

describe('graph toolbar and layers', () => {
  it('only shows the selected environment settings and retains both configurations', () => {
    TestBed.configureTestingModule({
      imports: [GraphControlsBarComponent],
      providers: [{ provide: I18nService, useValue: { t: (key: string) => key } }],
    });
    const fixture = TestBed.createComponent(GraphControlsBarComponent);
    fixture.componentRef.setInput('labelsMode', 'auto');
    fixture.componentRef.setInput('environment', DEFAULT_GRAPH_ENVIRONMENT);
    fixture.componentInstance.environmentChange.subscribe((environment) => {
      fixture.componentRef.setInput('environment', environment);
    });
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('.graph-environment-trigger')!.click();
    fixture.detectChanges();
    const choose = (mode: string) => {
      root.querySelector<HTMLInputElement>(`input[value="${mode}"]`)!.click();
      fixture.detectChanges();
      expect(root.querySelector<HTMLInputElement>('input:checked')?.value).toBe(mode);
      expect(root.querySelectorAll('input:checked')).toHaveLength(1);
    };
    expect(root.querySelectorAll('input[type="radio"]')).toHaveLength(3);
    expect(root.querySelectorAll('input[type="range"]')).toHaveLength(0);
    choose('dust');
    const ranges = root.querySelectorAll<HTMLInputElement>('input[type="range"]');
    expect(ranges).toHaveLength(3);
    ranges[1].value = '80';
    ranges[1].dispatchEvent(new Event('input'));
    fixture.detectChanges();
    choose('grid');
    expect(root.textContent).toContain('graph.environment.fade');
    expect(root.textContent).not.toContain('graph.environment.density');
    choose('classic');
    expect(root.querySelectorAll('input[type="range"]')).toHaveLength(0);
    choose('dust');
    expect(root.querySelectorAll<HTMLInputElement>('input[type="range"]')[1].value).toBe('80');
  });
  it('selects all three label modes and dismisses the picker without cycling', () => {
    TestBed.configureTestingModule({
      imports: [GraphControlsBarComponent],
      providers: [{ provide: I18nService, useValue: { t: (key: string) => key } }],
    });
    const fixture = TestBed.createComponent(GraphControlsBarComponent);
    fixture.componentRef.setInput('labelsMode', 'auto');
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const trigger = root.querySelector<HTMLButtonElement>('.graph-utility-btn--mode')!;
    const change = vi.fn();
    fixture.componentInstance.labelsModeChange.subscribe(change);
    for (const mode of ['always', 'hidden', 'auto']) {
      trigger.click();
      fixture.detectChanges();
      expect(trigger.getAttribute('aria-expanded')).toBe('true');
      expect(root.querySelectorAll('input[type="radio"]')).toHaveLength(3);
      expect(root.querySelector<HTMLInputElement>('input:checked')!.value).toBe(
        fixture.componentInstance.labelsMode,
      );
      root.querySelector<HTMLInputElement>(`input[value="${mode}"]`)!.click();
      fixture.componentRef.setInput('labelsMode', mode);
      fixture.detectChanges();
      expect(change).toHaveBeenLastCalledWith(mode);
      expect(root.querySelector('.graph-label-menu')).toBeNull();
      expect(trigger.getAttribute('aria-label')).toBe(`graph.labels graph.labels.${mode}`);
    }
    trigger.click();
    fixture.detectChanges();
    trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    trigger.click();
    fixture.detectChanges();
    document.body.click();
    fixture.detectChanges();
    expect(root.querySelector('.graph-label-menu')).toBeNull();
    expect(change).toHaveBeenCalledTimes(3);
  });
  it('exposes an accessible image toggle with a stable icon in both states', () => {
    TestBed.configureTestingModule({
      imports: [GraphControlsBarComponent],
      providers: [{ provide: I18nService, useValue: { t: (key: string) => key } }],
    });
    const fixture = TestBed.createComponent(GraphControlsBarComponent);
    fixture.componentRef.setInput('labelsMode', 'auto');
    fixture.componentRef.setInput('graphReady', true);
    fixture.detectChanges();
    const button = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      '.graph-utility-btn--images',
    )!;
    const icon = button.querySelector('svg')!.innerHTML;
    const toggle = vi.fn();
    fixture.componentInstance.toggleImages.subscribe(toggle);
    expect(button.getAttribute('aria-pressed')).toBe('true');
    expect(button.getAttribute('aria-label')).toBe('graph.images.hide');
    button.click();
    expect(toggle).toHaveBeenCalledOnce();
    fixture.componentRef.setInput('imagesEnabled', false);
    fixture.detectChanges();
    expect(button.getAttribute('aria-pressed')).toBe('false');
    expect(button.getAttribute('aria-label')).toBe('graph.images.show');
    expect(button.querySelector('svg')!.innerHTML).toBe(icon);
  });
  it('separates layers from navigation and emits existing zoom actions', () => {
    TestBed.configureTestingModule({
      imports: [GraphControlsBarComponent],
      providers: [{ provide: I18nService, useValue: { t: (key: string) => key } }],
    });
    const fixture = TestBed.createComponent(GraphControlsBarComponent);
    fixture.componentRef.setInput('labelsMode', 'auto');
    fixture.componentRef.setInput('graphReady', true);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const toggle = vi.fn();
    fixture.componentInstance.toggleInspector.subscribe(toggle);
    root.querySelector<HTMLButtonElement>('.graph-utility-btn--layers')!.click();
    expect(toggle).toHaveBeenCalledOnce();
    expect(root.querySelector('.surface-controls')).toBeNull();
    fixture.componentRef.setInput('footerOnly', true);
    fixture.detectChanges();
    const zoom = vi.fn();
    fixture.componentInstance.graphZoom.subscribe(zoom);
    const buttons = root.querySelectorAll<HTMLButtonElement>('button');
    buttons[1].click();
    buttons[2].click();
    expect(zoom.mock.calls).toEqual([[0.88], [1.14]]);
    expect(root.querySelector('.graph-utility-btn--layers')).toBeNull();
  });
  it('keeps both kinds of filters and their actions in the compact panel', () => {
    TestBed.configureTestingModule({
      imports: [GraphInspectorPanelComponent],
      providers: [{ provide: I18nService, useValue: { t: (key: string) => key } }],
    });
    const fixture = TestBed.createComponent(GraphInspectorPanelComponent);
    fixture.componentRef.setInput('filtersOnly', true);
    fixture.componentRef.setInput('entityTypes', ['PERSON']);
    fixture.componentRef.setInput('relationTypes', ['CREATED_BY']);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const entity = vi.fn(),
      relation = vi.fn(),
      close = vi.fn();
    fixture.componentInstance.toggleEntityType.subscribe(entity);
    fixture.componentInstance.toggleRelationType.subscribe(relation);
    fixture.componentInstance.closeInspector.subscribe(close);
    root.querySelector<HTMLButtonElement>('.filter-chip')!.click();
    root.querySelector<HTMLButtonElement>('.filter-chip--relation')!.click();
    root.querySelector<HTMLButtonElement>('.graph-panel-footer__close')!.click();
    expect(entity).toHaveBeenCalledWith('PERSON');
    expect(relation).toHaveBeenCalledWith('CREATED_BY');
    expect(close).toHaveBeenCalledOnce();
    expect(root.querySelectorAll('.filter-action')).toHaveLength(2);
    expect(root.querySelector('.selection-card')).toBeNull();
  });
});
