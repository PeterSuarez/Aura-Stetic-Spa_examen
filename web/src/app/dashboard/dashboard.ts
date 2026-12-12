import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { EstadoReserva, Reserva, ReservaApi } from '../reserva-api';
import { AdminAuth } from '../admin-auth';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
})
export class DashboardComponent implements OnInit {
  private readonly api = inject(ReservaApi);
  protected readonly auth = inject(AdminAuth);

  reservas = signal<Reserva[]>([]);
  cargando = signal<boolean>(true);
  error = signal<string | null>(null);
  filtroEstado = signal<string>('todas');

  totalReservas = computed(() => this.reservas().length);
  pendientes = computed(() => this.reservas().filter((r) => r.estado === 'pendiente').length);
  confirmadas = computed(() => this.reservas().filter((r) => r.estado === 'confirmada').length);
  atendidas = computed(() => this.reservas().filter((r) => r.estado === 'atendida').length);
  canceladas = computed(() => this.reservas().filter((r) => r.estado === 'cancelada').length);

  porcentajeEfectividad = computed(() => {
    const total = this.totalReservas();
    if (total === 0) return 0;
    const validas = this.confirmadas() + this.atendidas();
    return Math.round((validas / total) * 100);
  });

  // Gradiente dinámico para el gráfico de dona CSS
  graficoDonaEstilo = computed(() => {
    const total = this.totalReservas();
    if (total === 0) return 'conic-gradient(#e9e4de 0% 100%)';

    const pPend = (this.pendientes() / total) * 100;
    const pConf = pPend + (this.confirmadas() / total) * 100;
    const pAten = pConf + (this.atendidas() / total) * 100;

    return `conic-gradient(
      #e09f3e 0% ${pPend}%,
      #3d7ea6 ${pPend}% ${pConf}%,
      #4a7c59 ${pConf}% ${pAten}%,
      #c85a53 ${pAten}% 100%
    )`;
  });

  topServicios = computed(() => {
    const conteo = new Map<string, number>();
    const activas = this.reservas().filter((r) => r.estado !== 'cancelada');

    for (const r of activas) {
      conteo.set(r.servicio, (conteo.get(r.servicio) ?? 0) + 1);
    }

    const lista = Array.from(conteo.entries())
      .map(([nombre, cantidad]) => ({
        nombre,
        cantidad,
        imagen: this.obtenerImagenServicio(nombre),
      }))
      .sort((a, b) => b.cantidad - a.cantidad)
      .slice(0, 5);

    const max = lista.length > 0 ? lista[0].cantidad : 1;
    return lista.map((item) => ({
      ...item,
      porcentaje: Math.round((item.cantidad / max) * 100),
    }));
  });

  reservasFiltradas = computed(() => {
    const filtro = this.filtroEstado();
    const lista = [...this.reservas()].sort((a, b) => b.id - a.id);
    if (filtro === 'todas') return lista;
    return lista.filter((r) => r.estado === filtro);
  });

  ngOnInit(): void {
    this.cargarDatos();
  }

  cargarDatos(): void {
    this.cargando.set(true);
    this.error.set(null);
    this.api.listar().subscribe({
      next: (data) => {
        this.reservas.set(data);
        this.cargando.set(false);
      },
      error: () => {
        this.error.set('No se pudieron cargar los datos del servidor.');
        this.cargando.set(false);
      },
    });
  }

  actualizarEstado(id: number, nuevoEstado: EstadoReserva): void {
    this.api.cambiarEstado(id, nuevoEstado).subscribe({
      next: () => {
        this.reservas.update((lista) =>
          lista.map((r) => (r.id === id ? { ...r, estado: nuevoEstado } : r))
        );
      },
      error: () => {
        alert('Error al actualizar el estado de la reserva.');
      },
    });
  }

  obtenerImagenServicio(servicio: string): string {
    const s = servicio.toLowerCase();
    if (s.includes('masaje')) return 'img/masaje-relajante-cuerpo-completo.webp';
    if (s.includes('ceja') || s.includes('pestaña') || s.includes('laminado')) {
      return 'img/cejas-y-pestanas-aura-stetic-spa.webp';
    }
    if (s.includes('drenaje') || s.includes('moldeo') || s.includes('maderoterapia') || s.includes('corporal')) {
      return 'img/tratamientos-corporales-aura-stetic-spa.webp';
    }
    if (s.includes('limpieza')) return 'img/limpieza-basica.webp';
    return 'img/faciales-aura-stetic-spa.webp';
  }
}
