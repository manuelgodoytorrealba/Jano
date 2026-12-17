import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { DiscoveryPanelComponent } from './discovery-panel.component';
import { I18nService } from '../../core/i18n/i18n.service';

describe('responsive discovery panel', () => {
  it('contains mobile focus in a modal, closes explicitly and restores page scrolling', () => {
    let resize!: () => void;
    const media = {
      matches: true,
      addEventListener: vi.fn((_event, fn) => {
        resize = fn;
      }),
      removeEventListener: vi.fn(),
    };
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => media),
    );
    const methods = ['showModal', 'show', 'close'] as const;
    const original = methods.map((name) =>
      Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, name),
    );
    const modal = vi.fn(function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    });
    const show = vi.fn(function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    });
    const closeDialog = vi.fn(function (this: HTMLDialogElement) {
      this.removeAttribute('open');
    });
    [modal, show, closeDialog].forEach((method, index) =>
      Object.defineProperty(HTMLDialogElement.prototype, methods[index], {
        configurable: true,
        value: method,
      }),
    );
    TestBed.configureTestingModule({
      imports: [DiscoveryPanelComponent],
      providers: [{ provide: I18nService, useValue: { t: (key: string) => key } }],
    });
    const previous = document.body.style.overflow;
    const fixture = TestBed.createComponent(DiscoveryPanelComponent);
    fixture.detectChanges();
    TestBed.tick();
    expect(modal).toHaveBeenCalled();
    expect(document.body.style.overflow).toBe('hidden');
    media.matches = false;
    resize();
    expect(show).toHaveBeenCalled();
    expect(document.body.style.overflow).toBe(previous);
    media.matches = true;
    resize();
    const close = vi.fn();
    fixture.componentInstance.closed.subscribe(close);
    fixture.componentInstance.dismiss();
    expect(close).toHaveBeenCalledOnce();
    fixture.destroy();
    expect(media.removeEventListener).toHaveBeenCalled();
    expect(document.body.style.overflow).toBe(previous);
    methods.forEach((name, index) => {
      if (original[index])
        Object.defineProperty(HTMLDialogElement.prototype, name, original[index]);
      else Reflect.deleteProperty(HTMLDialogElement.prototype, name);
    });
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });
});
