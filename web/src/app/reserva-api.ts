import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { HttpErrorResponse } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';
import { AdminAuth } from './admin-auth';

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
  numeroComprobante: string | null;
  banco: string | null;
  notas: string | null;
  estado: EstadoReserva;
}

export interface NuevaReserva {
  nombre: string;
  telefono: string;
  servicio: string;
  fecha: string;
  hora: string;
  numeroComprobante: string;
  banco: string;
  notas: string;
}

@Injectable({ providedIn: 'root' })
export class ReservaApi {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AdminAuth);
  private readonly url = 'https://aura-stetic-spa-examen.onrender.com/api/reservas';

  listar() {
    return this.http.get<Reserva[]>(this.url, { headers: this.auth.encabezados() })
      .pipe(catchError((error: HttpErrorResponse) => this.errorAdmin(error)));
  }

  disponibilidad(fecha: string) {
    return this.http.get<{ ocupados: string[] }>(`${this.url}/disponibilidad`, { params: { fecha } });
  }

  agregar(reserva: NuevaReserva) {
    return this.http.post<Reserva>(this.url, reserva);
  }

  eliminar(id: number) {
    return this.http.delete<void>(`${this.url}/${id}`, { headers: this.auth.encabezados() })
      .pipe(catchError((error: HttpErrorResponse) => this.errorAdmin(error)));
  }

  cambiarEstado(id: number, estado: EstadoReserva) {
    return this.http.put<{ mensaje: string }>(
      `${this.url}/${id}/estado`,
      { estado },
      { headers: this.auth.encabezados() },
    ).pipe(catchError((error: HttpErrorResponse) => this.errorAdmin(error)));
  }

  private errorAdmin(error: HttpErrorResponse) {
    if (error.status === 401) this.auth.sesionExpirada();
    return throwError(() => error);
  }
}