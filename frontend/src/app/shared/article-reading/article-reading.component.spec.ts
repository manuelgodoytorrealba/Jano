import { TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { I18nService } from '../../core/i18n/i18n.service';
import { ArticleReadingComponent } from './article-reading.component';

describe('inline article image enlargement', () => {
  afterEach(() => TestBed.resetTestingModule());
  it('opens the selected image and retains its caption in the viewer', () => {
    TestBed.configureTestingModule({
      imports: [ArticleReadingComponent],
      providers: [{ provide: I18nService, useValue: { t: (key: string) => key } }],
    }).overrideComponent(ArticleReadingComponent, {
      set: { imports: [], schemas: [NO_ERRORS_SCHEMA] },
    });
    const fixture = TestBed.createComponent(ArticleReadingComponent);
    fixture.componentRef.setInput(
      'content',
      'Texto.\n\n![Dor%C3%A9%20%C2%B7%20canto%20V](</uploads/minos.jpg>)',
    );
    fixture.detectChanges();
    const dialog = fixture.nativeElement.querySelector('dialog') as HTMLDialogElement;
    Object.defineProperty(dialog, 'showModal', { value: vi.fn(), configurable: true });
    const button = fixture.nativeElement.querySelector('.image-button') as HTMLButtonElement;
    expect(button.querySelector('.image-expand')).not.toBeNull();
    button.click();
    expect(dialog.showModal).toHaveBeenCalledOnce();
    expect(dialog.querySelector('img')?.getAttribute('src')).toBe('/uploads/minos.jpg');
    expect(dialog.textContent).toContain('Doré · canto V');
  });
});
