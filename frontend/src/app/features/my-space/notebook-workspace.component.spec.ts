import { signal } from '@angular/core';
import { expect, it } from 'vitest';
import { NotebookWorkspaceComponent } from './notebook-workspace.component';

it('only changes the second node while creating a connection', () => {
  const target = signal('b');
  const state = {
    graph: () => ({
      nodes: ['a', 'b', 'c', 'd'].map((id) => ({
        id,
        slug: id,
        layer: id === 'd' ? 'catalog' : 'base',
      })),
    }),
    origin: signal('a'),
    editingLink: '',
    target,
  } as unknown as NotebookWorkspaceComponent;
  const pick = NotebookWorkspaceComponent.prototype.pick.bind(state);
  pick('a');
  pick('d');
  expect(target()).toBe('b');
  pick('c');
  expect(target()).toBe('c');
  state.editingLink = 'existing';
  pick('b');
  expect(target()).toBe('c');
});
