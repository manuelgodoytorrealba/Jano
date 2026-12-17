import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { ArchiveSelectionService } from './archive-selection.service';

describe('archive selection shared with Home', () => {
  afterEach(() => localStorage.removeItem('jano.archive.types'));
  it('distinguishes all types by default from an explicitly empty selection', () => {
    localStorage.removeItem('jano.archive.types');
    const service = TestBed.inject(ArchiveSelectionService);
    expect(service.selected()).toBeNull();
    service.set([]);
    expect(service.selected()).toEqual([]);
    expect(localStorage.getItem('jano.archive.types')).toBe('[]');
    service.set(null);
    expect(service.selected()).toBeNull();
    expect(localStorage.getItem('jano.archive.types')).toBeNull();
  });
  it('restores custom types and responds to changes in another tab', () => {
    localStorage.setItem('jano.archive.types', '["FASHION_PIECE","CONCEPT","CONCEPT"]');
    const service = TestBed.inject(ArchiveSelectionService);
    expect(service.selected()).toEqual(['FASHION_PIECE', 'CONCEPT']);
    localStorage.setItem('jano.archive.types', '["ARTWORK"]');
    window.dispatchEvent(new StorageEvent('storage', { key: 'jano.archive.types' }));
    expect(service.selected()).toEqual(['ARTWORK']);
  });
});
