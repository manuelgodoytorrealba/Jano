import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, it, expect, vi } from 'vitest';
import { Subject } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { CommerceApi, hosted } from '../../core/api/commerce.api';
import { I18nService } from '../../core/i18n/i18n.service';
import { OfferComponent } from './offer.component';

describe('Editorial checkout', () => {
  it.each(['es', 'en'])(
    'requires consent, locks the submit button and sends no prices (%s)',
    (locale) => {
      const response = new Subject();
      const checkout = vi.fn(() => response);
      TestBed.configureTestingModule({
        imports: [OfferComponent],
        providers: [
          provideRouter([]),
          { provide: AuthService, useValue: { currentUser: { emailVerifiedAt: 'verified' } } },
          { provide: I18nService, useValue: { t: (key: string) => key, locale: () => locale } },
          { provide: CommerceApi, useValue: { checkout } },
        ],
      });
      const fixture = TestBed.createComponent(OfferComponent);
      fixture.componentRef.setInput('offer', {
        enabled: true,
        authenticated: true,
        sandbox: true,
        purchaseCents: 300,
        monthlyCents: 800,
        versionId: 3,
        terms: 'qa-v2',
        legal: 'https://example.test/terms',
      });
      fixture.detectChanges();
      const host = fixture.nativeElement as HTMLElement;
      expect(host.querySelector('button')).toBeNull();
      const modes = host.querySelectorAll<HTMLInputElement>('[type=radio]');
      modes[0].click();
      fixture.detectChanges();
      const checks = host.querySelectorAll<HTMLInputElement>('[type=checkbox]');
      expect(host.querySelector('a')?.href).toBe('https://example.test/terms');
      expect(host.textContent).toContain('shop.requestEdition');
      checks[0].click();
      fixture.detectChanges();
      expect(host.querySelector('button')!.disabled).toBe(true);
      checks[1].click();
      fixture.detectChanges();
      expect(host.querySelector('button')!.disabled).toBe(false);
      modes[1].click();
      fixture.detectChanges();
      expect(host.textContent).toContain('shop.requestMembership');
      expect(Array.from(checks, (c) => c.checked)).toEqual([false, false]);
      for (const check of Array.from(checks)) check.click();
      fixture.detectChanges();
      const submit = host.querySelector('button')!;
      submit.click();
      submit.click();
      expect(checkout).toHaveBeenCalledTimes(1);
      expect(checkout).toHaveBeenCalledWith('membership', 3, locale, 'qa-v2', true, true);
      response.error(new Error('retry'));
      fixture.detectChanges();
      expect(host.querySelector('[role=alert]')).toBeTruthy();
    },
  );
  it('shows both options to guests and carries their choice to the publication without submitting', () => {
    const checkout = vi.fn();
    TestBed.configureTestingModule({
      imports: [OfferComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { currentUser: null } },
        { provide: I18nService, useValue: { t: (key: string) => key } },
        { provide: CommerceApi, useValue: { checkout } },
      ],
    });
    const fixture = TestBed.createComponent(OfferComponent);
    fixture.componentRef.setInput('publicationId', 'new-publication');
    fixture.componentRef.setInput('offer', {
      enabled: true,
      authenticated: false,
      locked: true,
      purchaseCents: 300,
      monthlyCents: 800,
      versionId: 7,
    });
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    expect(host.textContent).toContain('shop.singleText');
    expect(host.textContent).toContain('shop.memberText');
    for (const kind of ['edition', 'membership']) {
      host.querySelector<HTMLInputElement>(`[value="${kind}"]`)!.click();
      fixture.detectChanges();
      const url = new URL(host.querySelector('a')!.href);
      expect(url.pathname).toBe('/login');
      expect(url.searchParams.get('redirectTo')).toBe('/research/new-publication?access=' + kind);
    }
    expect(host.querySelector('[type=checkbox]')).toBeNull();
    expect(checkout).not.toHaveBeenCalled();
  });

  it('offers only membership from the library, still requiring both consents', () => {
    const checkout = vi.fn(() => new Subject());
    TestBed.configureTestingModule({
      imports: [OfferComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { currentUser: { emailVerifiedAt: 'verified' } } },
        { provide: I18nService, useValue: { t: (key: string) => key, locale: () => 'es' } },
        { provide: CommerceApi, useValue: { checkout } },
      ],
    });
    const fixture = TestBed.createComponent(OfferComponent);
    fixture.componentRef.setInput('offer', {
      enabled: true,
      authenticated: true,
      sandbox: true,
      monthlyCents: 800,
      versionId: null,
      terms: 'qa-v2',
    });
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('[type=radio]')).toBeNull();
    expect(host.textContent).toContain('shop.requestMembership');
    const submit = host.querySelector('button')!;
    for (const check of Array.from(host.querySelectorAll<HTMLInputElement>('[type=checkbox]'))) {
      expect(submit.disabled).toBe(true);
      check.click();
      fixture.detectChanges();
    }
    submit.click();
    expect(checkout).toHaveBeenCalledWith('membership', null, 'es', 'qa-v2', true, true);
  });

  it('rejects foreign payment destinations', () => {
    expect(() => hosted('https://checkout.stripe.com.invalid/')).toThrow();
    expect(() => hosted('http://billing.stripe.com/')).toThrow();
  });
});
