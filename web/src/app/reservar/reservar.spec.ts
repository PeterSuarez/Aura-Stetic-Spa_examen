import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ReservarComponent } from './reservar';

describe('ReservarComponent', () => {
  it('accepts a suggested bank or a custom institution in the reservation summary', async () => {
    TestBed.configureTestingModule({
      imports: [ReservarComponent],
      providers: [provideHttpClient(), provideRouter([])],
    });
    const fixture = TestBed.createComponent(ReservarComponent);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    const nombre = root.querySelector<HTMLInputElement>('#nombre')!;
    const banco = root.querySelector<HTMLInputElement>('#banco')!;
    const sugerido = root.querySelector<HTMLOptionElement>('#bancos-ecuador option')!;

    expect(banco.getAttribute('list')).toBe('bancos-ecuador');
    nombre.value = 'Ana Pérez';
    nombre.dispatchEvent(new Event('input'));
    banco.value = sugerido.value;
    banco.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(root.querySelector('.resumen')?.textContent).toContain(`Banco: ${sugerido.value}`);

    banco.value = 'Cooperativa local';
    banco.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(root.querySelector('.resumen')?.textContent).toContain('Banco: Cooperativa local');
  });
});
