import { SimpleChange } from '@angular/core';
import { describe, expect, it, vi } from 'vitest';
import { EntityDetailViewComponent } from './entity-detail-view.component';

describe('entity information tabs', () => {
  it('only adds Shop when offers are present', () => {
    const getter = Object.getOwnPropertyDescriptor(
      EntityDetailViewComponent.prototype,
      'informationTabs',
    )!.get!;
    const state = {
      baseInformationTabs: ['context', 'sheet', 'relations', 'sources'].map((id) => ({ id })),
      entity: { shopOffers: [] as object[] },
    };
    expect(getter.call(state).map((tab: { id: string }) => tab.id)).toEqual([
      'context',
      'sheet',
      'relations',
      'sources',
    ]);
    state.entity.shopOffers.push({});
    expect(getter.call(state).map((tab: { id: string }) => tab.id)).toEqual([
      'context',
      'sheet',
      'relations',
      'sources',
      'shop',
    ]);
  });
  it('keeps the reading state when the same entity receives a translated response', () => {
    const state = {
      informationTab: 'sheet',
      informationTabs: ['context', 'sheet', 'relations', 'sources'].map((id) => ({ id })),
      workspaceMode: 'graph',
      workspaceFocused: true,
      clearTransitionTimer: vi.fn(),
      resetRelationLimits: vi.fn(),
      syncImmersiveBodyState: vi.fn(),
      restoreNavigationState: vi.fn(),
    };
    const update = (slug: string) =>
      EntityDetailViewComponent.prototype.ngOnChanges.call(
        state as unknown as EntityDetailViewComponent,
        { entity: new SimpleChange({ slug: 'same' }, { slug }, false) },
      );
    update('same');
    expect(state.informationTab).toBe('sheet');
    expect(state.workspaceMode).toBe('graph');
    expect(state.workspaceFocused).toBe(true);
    update('different');
    expect(state.informationTab).toBe('context');
    expect(state.workspaceMode).toBe('split');
  });
  it('falls back to context if a selected Shop becomes unavailable', () => {
    const state = {
      informationTab: 'shop',
      informationTabs: ['context', 'sheet', 'relations', 'sources'].map((id) => ({ id })),
      restoreNavigationState: vi.fn(),
    };
    EntityDetailViewComponent.prototype.ngOnChanges.call(
      state as unknown as EntityDetailViewComponent,
      {},
    );
    expect(state.informationTab).toBe('context');
  });
  it('cycles tabs with the keyboard, moves focus and leaves other keys alone', () => {
    const tablist = document.createElement('div');
    tablist.setAttribute('role', 'tablist');
    const ids = ['context', 'sheet', 'relations', 'sources'];
    for (const id of ids) {
      const button = document.createElement('button');
      button.setAttribute('role', 'tab');
      button.textContent = id;
      tablist.append(button);
    }
    document.body.append(tablist);
    const state = {
      informationTabs: ids.map((id) => ({ id })),
      informationTab: 'context',
    } as unknown as EntityDetailViewComponent;
    const press = (key: string) => {
      const event = new KeyboardEvent('keydown', { key, cancelable: true });
      Object.defineProperty(event, 'currentTarget', { value: tablist.firstElementChild });
      EntityDetailViewComponent.prototype.onInformationTabKeydown.call(state, event);
      return event;
    };
    expect(press('ArrowLeft').defaultPrevented).toBe(true);
    expect(state.informationTab).toBe('sources');
    expect(document.activeElement).toBe(tablist.lastElementChild);
    press('ArrowRight');
    expect(state.informationTab).toBe('context');
    press('End');
    expect(state.informationTab).toBe('sources');
    press('Home');
    expect(state.informationTab).toBe('context');
    expect(press('Tab').defaultPrevented).toBe(false);
    tablist.remove();
  });
  it('uses the available fifth tab for keyboard navigation', () => {
    const tablist = document.createElement('div');
    tablist.setAttribute('role', 'tablist');
    const ids = ['context', 'sheet', 'relations', 'sources', 'shop'];
    ids.forEach(() => {
      const button = document.createElement('button');
      button.setAttribute('role', 'tab');
      tablist.append(button);
    });
    document.body.append(tablist);
    const state = { informationTabs: ids.map((id) => ({ id })), informationTab: 'context' };
    const event = new KeyboardEvent('keydown', { key: 'End', cancelable: true });
    Object.defineProperty(event, 'currentTarget', { value: tablist.firstElementChild });
    EntityDetailViewComponent.prototype.onInformationTabKeydown.call(
      state as unknown as EntityDetailViewComponent,
      event,
    );
    expect(state.informationTab).toBe('shop');
    expect(document.activeElement).toBe(tablist.lastElementChild);
    tablist.remove();
  });
});

describe('mobile entity workspace', () => {
  it('opens the requested viewer and only enters focus once', () => {
    const state = {
      workspaceFocused: false,
      setWorkspaceMode: vi.fn(),
      toggleWorkspaceFocus: vi.fn(function () {
        state.workspaceFocused = true;
      }),
    };
    const open = (mode: 'image' | 'graph') =>
      EntityDetailViewComponent.prototype.openMobileWorkspace.call(
        state as unknown as EntityDetailViewComponent,
        mode,
      );
    open('image');
    expect(state.setWorkspaceMode).toHaveBeenLastCalledWith('image');
    expect(state.toggleWorkspaceFocus).toHaveBeenCalledTimes(1);
    open('graph');
    expect(state.setWorkspaceMode).toHaveBeenLastCalledWith('graph');
    expect(state.toggleWorkspaceFocus).toHaveBeenCalledTimes(1);
  });
});
