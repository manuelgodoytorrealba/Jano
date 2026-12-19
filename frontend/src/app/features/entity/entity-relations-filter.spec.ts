import { SimpleChange } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { PublicEntity, PublicEntityRelation } from '../../core/api/entities.models';
import { EntityDetailViewComponent } from './entity-detail-view.component';

const relation = (id: string, from: string, to: string) =>
  ({ id, from: { type: from }, to: { type: to } }) as PublicEntityRelation;
const entity = {
  outgoing: [relation('concept', 'ARTIST', 'CONCEPT'), relation('work-out', 'ARTIST', 'ARTWORK')],
  incoming: Array.from({ length: 5 }, (_, i) => relation(`work-${i}`, 'ARTWORK', 'ARTIST')),
} as PublicEntity;
const state = () =>
  Object.assign(Object.create(EntityDetailViewComponent.prototype), {
    relationTypeFilter: '',
    outgoingRelationLimit: 3,
    incomingRelationLimit: 3,
  }) as EntityDetailViewComponent;

describe('entity relationship filters', () => {
  it('counts only related endpoint types across both directions', () => {
    expect(state().relationTypeOptions(entity)).toEqual([
      { type: 'ARTWORK', count: 6 },
      { type: 'CONCEPT', count: 1 },
    ]);
    expect(state().relationTypeOptions(null)).toEqual([]);
  });
  it('filters before revealing more and resets disclosure when switching type', () => {
    const view = state();
    view.selectRelationType('ARTWORK');
    expect(view.visibleOutgoingRelations(entity).map((r) => r.id)).toEqual(['work-out']);
    expect(view.visibleIncomingRelations(entity)).toHaveLength(3);
    expect(view.hiddenIncomingRelations(entity)).toBe(2);
    view.toggleIncomingRelations(entity);
    expect(view.visibleIncomingRelations(entity)).toHaveLength(5);
    view.selectRelationType('CONCEPT');
    expect(view.incomingRelationLimit).toBe(3);
    expect(view.filteredIncomingRelations(entity)).toEqual([]);
    expect(view.visibleOutgoingRelations(entity).map((r) => r.id)).toEqual(['concept']);
    view.selectRelationType('');
    expect(view.filteredOutgoingRelations(entity)).toHaveLength(2);
    expect(entity.incoming).toHaveLength(5);
  });
  it('clears on a different entity but preserves the filter on translation refresh', () => {
    const view = Object.assign(state(), {
      relationTypeFilter: 'ARTWORK',
      baseInformationTabs: [{ id: 'context' }],
      clearTransitionTimer() {},
      syncImmersiveBodyState() {},
      restoreNavigationState() {},
    }) as unknown as EntityDetailViewComponent;
    view.ngOnChanges({ entity: new SimpleChange({ slug: 'a' }, { slug: 'a' }, false) });
    expect(view.relationTypeFilter).toBe('ARTWORK');
    view.ngOnChanges({ entity: new SimpleChange({ slug: 'a' }, { slug: 'b' }, false) });
    expect(view.relationTypeFilter).toBe('');
  });
});
