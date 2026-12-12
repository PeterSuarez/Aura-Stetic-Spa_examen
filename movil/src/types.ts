export type Pestana = 'catalogo' | 'reservar' | 'citas' | 'login';

export type RolSesion = 'cliente' | 'administrador';

export type EstadoReserva =
  | 'pendiente'
  | 'confirmada'
  | 'atendida'
  | 'cancelada';

export type Reserva = {
  id: number;
  nombre: string;
  telefono: string | null;
  servicio: string;
  precio: number | null;
  fecha: string | null;
  hora: string | null;
  notas?: string | null;
  numeroComprobante?: string | null;
  banco?: string | null;
  fechaDeposito?: string | null;
  estado: EstadoReserva;
};

export type Servicio = {
  nombre: string;
  categoria: 'Faciales' | 'Corporales' | 'Cejas y pestañas';
  descripcion: string;
  precio: number;
  activo: boolean;
  imagen: number;
};

export type ServicioBase = Omit<Servicio, 'activo'>;

export type Formulario = {
  nombre: string;
  telefono: string;
  servicio: string;
  fecha: string;
  hora: string;
  notas: string;
  numeroComprobante: string;
  banco: string;
  fechaDeposito: string;
};
