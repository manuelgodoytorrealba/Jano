import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subject } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { ResearchApi } from '../../core/api/research.api';
import { I18nService } from '../../core/i18n/i18n.service';
import { TestCheckoutComponent } from './test-checkout.component';

describe('development reading offers', () => {
  it('preserves the edition, ignores double clicks and offers cancellation to subscribers', () => {
    const result = new Subject<void>();
    const testCheckout = vi.fn(() => result);
    TestBed.configureTestingModule({
      imports: [TestCheckoutComponent],
      providers: [
        provideRouter([]),
        { provide: ResearchApi, useValue: { testCheckout } },
        { provide: I18nService, useValue: { locale: () => 'es', t: (key: string) => key } },
      ],
    });
    const fixture = TestBed.createComponent(TestCheckoutComponent);
    const access = {
      versionId: 4,
      purchaseCents: 300,
      monthlyCents: 800,
      authenticated: true,
      ownedVersion: null,
      activeUntil: null,
    };
    fixture.componentRef.setInput('projectId', 'atlas');
    fixture.componentRef.setInput('access', access);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    expect(host.textContent).toMatch(/3\s*€/);
    expect(host.textContent).toMatch(/8\s*€/);
    const buy = host.querySelector('button')!;
    buy.click();
    buy.click();
    expect(testCheckout).toHaveBeenCalledOnce();
    expect(testCheckout).toHaveBeenCalledWith('atlas', 4, 'purchase');
    result.error(new Error('retry'));
    fixture.detectChanges();
    expect(host.querySelector('[role=alert]')).toBeTruthy();
    expect(buy.disabled).toBe(false);
    fixture.componentRef.setInput('access', { ...access, activeUntil: '2027-01-19T10:00:00Z' });
    fixture.detectChanges();
    expect(host.querySelectorAll('button')).toHaveLength(1);
    expect(host.querySelector('button')?.textContent).toContain('pilot.cancel');
    fixture.destroy();
  });
});
