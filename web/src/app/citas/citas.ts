import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { EstadoReserva, Reserva, ReservaApi } from '../reserva-api';
import { AdminAuth } from '../admin-auth';

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

@Component({
  selector: 'app-citas',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './citas.html',
  styleUrl: './citas.css',
})
export class CitasComponent implements OnInit {
  private readonly api = inject(ReservaApi);
  protected readonly auth = inject(AdminAuth);

  protected readonly estados: EstadoReserva[] = ['pendiente', 'confirmada', 'atendida', 'cancelada'];

  protected readonly opciones: { valor: EstadoReserva | ''; etiqueta: string }[] = [
    { valor: '', etiqueta: 'Todas' },
    { valor: 'pendiente', etiqueta: 'Pendientes' },
    { valor: 'confirmada', etiqueta: 'Confirmadas' },
    { valor: 'atendida', etiqueta: 'Atendidas' },
    { valor: 'cancelada', etiqueta: 'Canceladas' },
  ];

  protected readonly citas = signal<Reserva[]>([]);
  protected readonly filtro = signal<EstadoReserva | ''>('');
  protected readonly mensaje = signal('');

  protected readonly citasFiltradas = computed(() => {
    const estado = this.filtro();
    return estado
      ? this.citas().filter((cita) => (cita.estado || 'pendiente') === estado)
      : this.citas();
  });

  protected readonly conteos = computed(() => {
    const total: Record<string, number> = { '': this.citas().length };
    for (const e of this.estados) total[e] = 0;
    for (const cita of this.citas()) total[cita.estado || 'pendiente']++;
    return total;
  });

  ngOnInit(): void {
    this.cargar();
  }

  protected obtenerIniciales(nombre: string): string {
    if (!nombre) return '';
    return nombre
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0].toUpperCase())
      .join('');
  }

  /** Día del mes a partir de una fecha 'YYYY-MM-DD'. */
  protected diaDe(fecha?: string | null): string {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(fecha ?? '');
    return m ? String(Number(m[3])) : '—';
  }

  /** Mes abreviado a partir de una fecha 'YYYY-MM-DD'. */
  protected mesDe(fecha?: string | null): string {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(fecha ?? '');
    return m ? MESES[Number(m[2]) - 1] : '';
  }

  protected cargar(): void {
    this.api.listar().subscribe({
      next: (datos) => {
        this.citas.set(datos);
        this.mensaje.set('');
      },
      error: (error: unknown) => this.mostrarError(error),
    });
  }

  protected cambiarEstado(cita: Reserva, valor: string): void {
    if (!this.estados.includes(valor as EstadoReserva)) return;

    this.api.cambiarEstado(cita.id, valor as EstadoReserva).subscribe({
      next: () => this.cargar(),
      error: (error: unknown) => this.mostrarError(error),
    });
  }

  protected eliminar(cita: Reserva): void {
    if (!window.confirm(`¿Eliminar la cita #${cita.id} de ${cita.nombre}?`)) {
      return;
    }

    this.api.eliminar(cita.id).subscribe({
      next: () => this.cargar(),
      error: (error: unknown) => this.mostrarError(error),
    });
  }

  private mostrarError(error: unknown): void {
    const mensaje =
      error instanceof Error ? error.message : 'Ocurrió un error al cargar las citas.';
    this.mensaje.set(`Error con la base de datos: ${mensaje}`);
  }
}