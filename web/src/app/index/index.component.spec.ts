import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { InicioComponent } from './index.component';

describe('InicioComponent', () => {
  it('opens and closes the mobile navigation, including with Escape', async () => {
    const fixture = TestBed.createComponent(InicioComponent);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    const button = root.querySelector<HTMLButtonElement>('.menu-toggle')!;
    const nav = root.querySelector<HTMLElement>('#navLinks')!;
    const focus = vi.spyOn(button, 'focus');

    expect(button.getAttribute('aria-expanded')).toBe('false');
    button.click();
    await fixture.whenStable();
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(nav.classList.contains('is-open')).toBe(true);

    nav.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await fixture.whenStable();
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(nav.classList.contains('is-open')).toBe(false);
    expect(focus).toHaveBeenCalledOnce();

    button.click();
    await fixture.whenStable();
    nav.querySelector<HTMLAnchorElement>('a')!.click();
    await fixture.whenStable();
    expect(button.getAttribute('aria-expanded')).toBe('false');
  });

  it('filters cards and exposes the selected filter', async () => {
    const fixture = TestBed.createComponent(InicioComponent);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    const all = root.querySelector<HTMLButtonElement>('[data-target="faciales-grid"] [data-filter="all"]')!;
    const limpieza = root.querySelector<HTMLButtonElement>('[data-target="faciales-grid"] [data-filter="limpieza"]')!;
    const cards = Array.from(root.querySelectorAll<HTMLElement>('#faciales-grid .card'));

    limpieza.click();
    expect(limpieza.getAttribute('aria-pressed')).toBe('true');
    expect(all.getAttribute('aria-pressed')).toBe('false');
    expect(cards.some(card => card.hidden)).toBe(true);
    expect(cards.every(card => card.hidden === (card.dataset['cat'] !== 'limpieza'))).toBe(true);

    all.click();
    expect(all.getAttribute('aria-pressed')).toBe('true');
    expect(cards.every(card => !card.hidden)).toBe(true);
  });
});
