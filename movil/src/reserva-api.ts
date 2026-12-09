// movil/src/reserva-api.ts
const API_URL =
  process.env.EXPO_PUBLIC_API_URL ??
  'https://aura-stetic-spa-examen.onrender.com/api/reservas';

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
  precio: number | null;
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

export async function listarReservas(token: string): Promise<Reserva[]> {
  const res = await fetch(API_URL, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error('No se pudieron cargar las reservas');
  return res.json();
}

export async function agregarReserva(datos: NuevaReserva): Promise<Reserva> {
  const res = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(datos),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.errores?.join(', ') ?? 'No se pudo guardar la reserva');
  }
  return res.json();
}

export async function eliminarReserva(id: number, token: string): Promise<void> {
  const res = await fetch(`${API_URL}/${id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok && res.status !== 204) throw new Error('No se pudo eliminar');
}

export async function cambiarEstadoReserva(
  id: number,
  estado: EstadoReserva,
  token: string,
): Promise<void> {
  const res = await fetch(`${API_URL}/${id}/estado`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ estado }),
  });
  if (!res.ok) throw new Error('No se pudo cambiar el estado');
}