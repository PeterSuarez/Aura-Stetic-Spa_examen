import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';

export type EstadoReserva =
  | 'pendiente'
  | 'confirmada'
  | 'atendida'
  | 'cancelada';

export interface Reserva {
  id: number;
  nombre: string;
  telefono: string | null;
  servicio: string;
  fecha: string | null;
  hora: string | null;
  notas: string | null;
  numeroComprobante: string | null;
  banco: string | null;
  fechaDeposito: string | null;
  estado: EstadoReserva;
}

export interface NuevaReserva {
  nombre: string;
  telefono: string;
  servicio: string;
  fecha: string;
  hora: string;
  notas: string;
  numeroComprobante: string;
  banco: string;
  fechaDeposito: string;
}

@Injectable({ providedIn: 'root' })
export class ReservaApi {
  private readonly http = inject(HttpClient);
  private readonly url = 'https://aura-stetic-spa-examen.onrender.com/api/reservas';

  listar() {
    return this.http.get<Reserva[]>(this.url);
  }

  agregar(reserva: NuevaReserva) {
    return this.http.post<Reserva>(this.url, reserva);
  }

  // Horarios ya reservados (no cancelados) en una fecha AAAA-MM-DD.
  disponibilidad(fecha: string) {
    return this.http.get<{ ocupados: string[] }>(`${this.url}/disponibilidad`, {
      params: { fecha },
    });
  }

  eliminar(id: number) {
    return this.http.delete<void>(`${this.url}/${id}`);
  }

  cambiarEstado(id: number, estado: EstadoReserva) {
    return this.http.put<{ mensaje: string }>(
      `${this.url}/${id}/estado`,
      { estado },
    );
  }
}
