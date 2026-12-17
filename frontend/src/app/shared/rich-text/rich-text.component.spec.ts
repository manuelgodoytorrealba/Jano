import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, it, expect } from 'vitest';
import { EntitiesApi } from '../../core/api/entities.api';
import { I18nService } from '../../core/i18n/i18n.service';
import { RichTextComponent } from './rich-text.component';

describe('reading links', () => {
  it('keeps internal navigation and only turns valid web references into external links', () => {
    TestBed.configureTestingModule({
      imports: [RichTextComponent],
      providers: [
        provideRouter([]),
        { provide: EntitiesApi, useValue: {} },
        { provide: I18nService, useValue: { locale: () => 'es', t: (key: string) => key } },
      ],
    });
    const fixture = TestBed.createComponent(RichTextComponent);
    fixture.componentRef.setInput(
      'text',
      '[[agua|Agua]] · [Yale](https://oyc.yale.edu/ital-310/lecture-1) [bad](javascript:void) [bad](https://secret@host.test/)',
    );
    fixture.detectChanges();
    const links = (fixture.nativeElement as HTMLElement).querySelectorAll('a');
    expect(links).toHaveLength(2);
    expect(links[0].getAttribute('href')).toContain('entity/agua');
    expect(links[1].href).toBe('https://oyc.yale.edu/ital-310/lecture-1');
    expect(links[1].rel).toContain('noopener');
    fixture.destroy();
  });
});
