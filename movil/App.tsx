import { StatusBar } from 'expo-status-bar';
import Constants from 'expo-constants';
import { useEffect, useMemo, useRef, useState, type ComponentProps, type Ref } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { NOMBRES_ESTADO, SERVICIOS as SERVICIOS_BASE } from './src/datos';
import {
  fechaBonita,
  fechaDesdeTexto,
  fechaMinimaReserva,
  horaBonita,
  horaYaPaso,
} from './src/fechas';
import { CatalogoScreen } from './src/screens/CatalogoScreen';
import { CitasScreen } from './src/screens/CitasScreen';
import { ReservarScreen } from './src/screens/ReservarScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import {
  crearErrorRespuesta,
  ErrorApi,
  mensajeErrorConexion,
} from './src/api-errores';
import type {
  EstadoReserva,
  Formulario,
  Pestana,
  Reserva,
  RolSesion,
  Servicio,
  ServicioBase,
} from './src/types';

const URL_CONFIGURADA = process.env.EXPO_PUBLIC_API_URL?.trim();
const HOST_EXPO = Constants.expoConfig?.hostUri;
const HOST_API = HOST_EXPO
  ? new URL(`http://${HOST_EXPO}`).hostname
  : 'localhost';
const API_URL = URL_CONFIGURADA
  ? URL_CONFIGURADA.replace(/\/clientes\/?$/, '/reservas')
  : `http://${Platform.OS === 'web' ? 'localhost' : HOST_API}:3000/api/reservas`;
const BASE_API_URL = API_URL.replace(/\/reservas\/?$/, '');
const ADMIN_URL = API_URL.replace(/\/reservas\/?$/, '/admin/sesion');

function fechaCita(cita: Reserva): number {
  if (!cita.fecha) return Number.POSITIVE_INFINITY;
  const hora = cita.hora || '23:59';
  const fecha = new Date(`${cita.fecha}T${hora}:00`);
  return Number.isNaN(fecha.getTime()) ? Number.POSITIVE_INFINITY : fecha.getTime();
}

function ordenarCitas(a: Reserva, b: Reserva): number {
  const ahora = Date.now();
  const fechaA = fechaCita(a);
  const fechaB = fechaCita(b);
  const pasadaA = fechaA < ahora;
  const pasadaB = fechaB < ahora;

  if (pasadaA !== pasadaB) return pasadaA ? 1 : -1;
  if (pasadaA) return fechaB - fechaA;
  return fechaA - fechaB;
}

function aplicarPreciosServicios(
  serviciosBase: ServicioBase[],
  serviciosApi: Array<{ nombre: string; precio: number; activo: boolean }>,
): Servicio[] {
  const servicios = new Map(
    serviciosApi
      .filter((servicio) => typeof servicio?.nombre === 'string'
        && typeof servicio?.precio === 'number'
        && Number.isFinite(servicio.precio)
        && typeof servicio.activo === 'boolean')
      .map((servicio) => [servicio.nombre, servicio]),
  );
  return serviciosBase.map((servicio) => {
    const actualizado = servicios.get(servicio.nombre);
    if (!actualizado) throw new Error('La API devolvió un catálogo incompleto.');
    return { ...servicio, precio: actualizado.precio, activo: actualizado.activo };
  });
}

type ScrollViewMetodos = NonNullable<ComponentProps<typeof ScrollView>['ref']> extends Ref<infer T> ? T : never;

export default function App() {
  const [pestana, setPestana] = useState<Pestana>('catalogo');
  const [sesionActiva, setSesionActiva] = useState(false);
  const [rolSesion, setRolSesion] = useState<RolSesion>('cliente');
  const [telefonoCliente, setTelefonoCliente] = useState('');
  const [tokenAdmin, setTokenAdmin] = useState('');
  const [servicios, setServicios] = useState<Servicio[]>([]);
  const [errorServicios, setErrorServicios] = useState('');
  const [cargandoServicios, setCargandoServicios] = useState(true);
  const [actualizandoPrecio, setActualizandoPrecio] = useState('');
  const [actualizandoDisponibilidad, setActualizandoDisponibilidad] = useState('');
  const solicitudPrecios = useRef(0);
  const scrollRef = useRef<ScrollViewMetodos>(null);
  const posicionesPasos = useRef<Record<number, number>>({});
  const [errorPaso, setErrorPaso] = useState<{ paso: number; id: number } | null>(null);
  const [formulario, setFormulario] = useState<Formulario>({
    nombre: '',
    telefono: '',
    servicio: '',
    fecha: '',
    hora: '',
    notas: '',
    numeroComprobante: '',
    banco: '',
    fechaDeposito: '',
  });
  const [mostrarServicios, setMostrarServicios] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [mostrarFecha, setMostrarFecha] = useState(false);
  const [mostrarFechaDeposito, setMostrarFechaDeposito] = useState(false);
  const [mostrarHora, setMostrarHora] = useState(false);
  const [mostrarBancos, setMostrarBancos] = useState(false);
  const [citas, setCitas] = useState<Reserva[]>([]);
  const solicitudCitas = useRef(0);
  const solicitudSesion = useRef(0);
  const [filtroEstado, setFiltroEstado] = useState<EstadoReserva | 'todas'>('todas');
  const [cargandoCitas, setCargandoCitas] = useState(false);
  const [errorCitas, setErrorCitas] = useState('');
  const [horariosOcupados, setHorariosOcupados] = useState<string[]>([]);

  const minimo = fechaMinimaReserva();

  const cargarServicios = async () => {
    const solicitud = ++solicitudPrecios.current;
    setCargandoServicios(true);
    try {
      const respuesta = await fetch(`${BASE_API_URL}/servicios`);
      const contenido = await respuesta.json().catch(() => null);
      if (!respuesta.ok || !Array.isArray(contenido)) {
        throw new Error('No se pudieron cargar los precios.');
      }
      const actualizados = aplicarPreciosServicios(SERVICIOS_BASE, contenido);
      if (solicitud !== solicitudPrecios.current) return false;
      setServicios(actualizados);
      setErrorServicios('');
      return true;
    } catch (error) {
      console.error('Error al cargar tratamientos:', error);
      if (solicitud === solicitudPrecios.current) {
        setServicios([]);
        setErrorServicios('No se pudieron cargar los tratamientos actualizados.');
      }
      return false;
    } finally {
      if (solicitud === solicitudPrecios.current) setCargandoServicios(false);
    }
  };

  useEffect(() => {
    void cargarServicios();
  }, []);

  const resumen = useMemo(() => {
    const lineas = ['Hola Aura Stetic Spa, quisiera reservar una cita.', ''];
    if (formulario.nombre.trim()) lineas.push(`Nombre: ${formulario.nombre.trim()}`);
    if (formulario.servicio) lineas.push(`Tratamiento: ${formulario.servicio}`);
    const cuando: string[] = [];
    if (formulario.fecha) cuando.push(fechaBonita(formulario.fecha));
    if (formulario.hora) cuando.push(`a las ${horaBonita(formulario.hora)}`);
    if (cuando.length) lineas.push(`Preferiría: ${cuando.join(' ')}`);
    if (formulario.telefono.trim()) lineas.push(`Teléfono: ${formulario.telefono.trim()}`);
    if (formulario.numeroComprobante.trim()) lineas.push(`Comprobante: ${formulario.numeroComprobante.trim()}`);
    if (formulario.banco.trim()) lineas.push(`Banco: ${formulario.banco.trim()}`);
    if (formulario.fechaDeposito) lineas.push(`Fecha del depósito: ${formulario.fechaDeposito}`);
    if (formulario.notas.trim()) lineas.push(`Nota: ${formulario.notas.trim()}`);
    return lineas.join('\n');
  }, [formulario]);

  const cambiar = (campo: keyof Formulario, valor: string) => {
    setFormulario((actual) => ({ ...actual, [campo]: valor }));
    if (campo === 'fecha') {
      setFormulario((actual) => ({ ...actual, hora: '' }));
      void cargarHorariosDisponibles(valor);
    }
  };

  const cargarHorariosDisponibles = async (fecha: string) => {
    if (!fechaDesdeTexto(fecha)) {
      setHorariosOcupados([]);
      return;
    }
    try {
      const respuesta = await fetch(
        `${API_URL}/disponibilidad?fecha=${encodeURIComponent(fecha)}`,
      );
      const contenido = await respuesta.json().catch(() => null);
      if (!respuesta.ok) throw new Error('No se pudo consultar la disponibilidad.');
      setHorariosOcupados(Array.isArray(contenido?.ocupados) ? contenido.ocupados : []);
    } catch {
      setHorariosOcupados([]);
      Alert.alert(
        'Disponibilidad no confirmada',
        'No se pudo verificar los horarios. Intenta nuevamente antes de enviar.',
      );
    }
  };

  const cargarCitas = async (
    rol = rolSesion,
    telefono = telefonoCliente,
    token = tokenAdmin,
  ) => {
    const solicitud = ++solicitudCitas.current;
    setCargandoCitas(true);
    setErrorCitas('');
    try {
      const respuesta = rol === 'administrador'
        ? await fetch(API_URL, { headers: { Authorization: `Bearer ${token}` } })
        : await fetch(`${API_URL}/consulta`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ telefono }),
          });
      const contenido = await respuesta.json().catch(() => null);
      if (!respuesta.ok) {
        throw crearErrorRespuesta(
          respuesta.status,
          contenido,
          'No se pudieron cargar las citas.',
        );
      }
      if (!Array.isArray(contenido)) {
        throw new Error('La API devolvió una respuesta de citas inválida.');
      }
      if (solicitud === solicitudCitas.current) setCitas(contenido);
    } catch (e) {
      if (solicitud === solicitudCitas.current) setErrorCitas(
        e instanceof ErrorApi
          ? (e.status === 400 || e.status === 409
              ? `Error ${e.status}: ${e.message}`
              : e.message)
          : mensajeErrorConexion(e),
      );
    } finally {
      if (solicitud === solicitudCitas.current) setCargandoCitas(false);
    }
  };

  const abrirPestana = (siguiente: Pestana) => {
    solicitudSesion.current++;
    if (siguiente === 'citas' && !sesionActiva) {
      setPestana('login');
      return;
    }
    setPestana(siguiente);
    if (siguiente === 'citas') void cargarCitas();
    if (siguiente === 'catalogo' || siguiente === 'reservar') void cargarServicios();
  };

  const actualizarPrecioServicio = async (nombre: string, precio: number) => {
    if (!tokenAdmin) {
      Alert.alert('Sesión requerida', 'Inicia sesión como administrador para cambiar precios.');
      return;
    }

    solicitudPrecios.current++;
    setActualizandoPrecio(nombre);
    try {
      const respuesta = await fetch(
        `${BASE_API_URL}/servicios/${encodeURIComponent(nombre)}/precio`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${tokenAdmin}`,
          },
          body: JSON.stringify({ precio }),
        },
      );
      const contenido = await respuesta.json().catch(() => null);
      if (!respuesta.ok) {
        throw crearErrorRespuesta(
          respuesta.status,
          contenido,
          'No se pudo actualizar el precio.',
        );
      }
      solicitudPrecios.current++;
      setServicios((actuales) =>
        actuales.map((servicio) => (
          servicio.nombre === nombre ? { ...servicio, precio } : servicio
        )));
      Alert.alert('Precio actualizado', `Se guardó el nuevo precio de "${nombre}".`);
    } catch (e) {
      const detalle = mensajeErrorConexion(e);
      const estado = e instanceof ErrorApi ? e.status : 0;
      Alert.alert(
        'No se pudo actualizar',
        estado === 400 || estado === 401 || estado === 404
          ? `Error ${estado}: ${detalle}`
          : detalle,
      );
    } finally {
      setActualizandoPrecio('');
    }
  };

  const actualizarDisponibilidadServicio = async (nombre: string, activo: boolean) => {
    if (!tokenAdmin) {
      Alert.alert('Sesión requerida', 'Inicia sesión como administrador para cambiar la disponibilidad.');
      return;
    }
    solicitudPrecios.current++;
    setActualizandoDisponibilidad(nombre);
    try {
      const respuesta = await fetch(
        `${BASE_API_URL}/servicios/${encodeURIComponent(nombre)}/disponibilidad`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenAdmin}` },
          body: JSON.stringify({ activo }),
        },
      );
      const contenido = await respuesta.json().catch(() => null);
      if (!respuesta.ok) {
        throw crearErrorRespuesta(respuesta.status, contenido, 'No se pudo actualizar el tratamiento.');
      }
      solicitudPrecios.current++;
      setServicios((actuales) =>
        actuales.map((servicio) => servicio.nombre === nombre ? { ...servicio, activo } : servicio));
    } catch (error) {
      Alert.alert('No se pudo actualizar', mensajeErrorConexion(error));
    } finally {
      setActualizandoDisponibilidad('');
    }
  };

  const iniciarSesion = async (
    rol: RolSesion,
    usuario: string,
    contraseña: string,
  ) => {
    const solicitud = ++solicitudSesion.current;
    if (rol === 'administrador') {
      try {
        const respuesta = await fetch(ADMIN_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ usuario, contraseña }),
        });
        const contenido = await respuesta.json();
        if (!respuesta.ok) {
          return crearErrorRespuesta(respuesta.status, contenido, 'No se pudo iniciar sesión.').message;
        }
        if (typeof contenido?.token !== 'string' || !contenido.token) {
          return 'La API devolvió una sesión inválida.';
        }
        if (solicitud !== solicitudSesion.current) {
          const cierre = await fetch(ADMIN_URL, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${contenido.token}` },
          });
          if (!cierre.ok && cierre.status !== 401) {
            throw new Error('No se pudo cancelar la sesión en el servidor.');
          }
          return null;
        }
        setTokenAdmin(contenido.token);
        setRolSesion('administrador');
        setTelefonoCliente('');
        setSesionActiva(true);
        setPestana('citas');
        void cargarCitas('administrador', '', contenido.token);
        return null;
      } catch (error) {
        console.error('Error al iniciar o cancelar la sesión:', error);
        return 'No se pudo conectar con la API.';
      }
    }

    if (!/^09\d{8}$/.test(usuario)) return 'El teléfono debe tener 10 dígitos y empezar con 09.';
    setTokenAdmin('');
    setRolSesion('cliente');
    setTelefonoCliente(usuario);
    setSesionActiva(true);
    setPestana('citas');
    void cargarCitas('cliente', usuario, '');
    return null;
  };

  const cerrarSesion = () => {
    solicitudSesion.current++;
    solicitudCitas.current++;
    setCitas([]);
    setCargandoCitas(false);
    setErrorCitas('');
    if (tokenAdmin) {
      void fetch(ADMIN_URL, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${tokenAdmin}` },
      }).then((respuesta) => {
        if (!respuesta.ok && respuesta.status !== 401) {
          throw new Error('No se pudo cerrar la sesión en el servidor.');
        }
      }).catch((error: unknown) => {
        console.error('Error al cerrar sesión:', error);
        Alert.alert('Aviso', 'No se pudo cerrar la sesión en el servidor; caducará automáticamente.');
      });
    }
    setTokenAdmin('');
    setSesionActiva(false);
    setRolSesion('cliente');
    setTelefonoCliente('');
    setPestana('catalogo');
  };

  const reservarServicio = (servicio: string) => {
    cambiar('servicio', servicio);
    abrirPestana('reservar');
  };

  const abrirEnlace = async (url: string) => {
    try {
      await Linking.openURL(url);
    } catch (e) {
      Alert.alert(
        'No se pudo abrir el enlace',
        e instanceof Error ? e.message : 'Intenta nuevamente.',
      );
    }
  };

  const abrirWhatsAppCliente = (cita: Reserva) => {
    if (!cita.telefono) return;
    const telefono = cita.telefono.replace(/\D/g, '');
    const internacional = telefono.startsWith('0')
      ? `593${telefono.slice(1)}`
      : telefono;
    const mensaje = `Hola ${cita.nombre}, te contactamos de Aura Stetic Spa sobre tu reserva #${cita.id}.`;
    void abrirEnlace(
      `https://wa.me/${internacional}?text=${encodeURIComponent(mensaje)}`,
    );
  };

  const cambiarEstadoCita = async (cita: Reserva, estado: EstadoReserva) => {
    const estadoActual = (cita.estado || 'pendiente') as EstadoReserva;
    if (estadoActual === estado) return;

    const nombreEstado = NOMBRES_ESTADO[estado];
    const mensaje = `¿Cambiar el estado de la cita de ${cita.nombre} a "${nombreEstado}"?`;

    const actualizar = async () => {
      try {
        const respuesta = await fetch(`${API_URL}/${cita.id}/estado`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenAdmin}` },
          body: JSON.stringify({ estado }),
        });
        const contenido = await respuesta.json().catch(() => null);
        if (!respuesta.ok) {
          throw crearErrorRespuesta(
            respuesta.status,
            contenido,
            'No se pudo actualizar el estado de la cita.',
          );
        }
        setCitas((actuales) =>
          actuales.map((item) => item.id === cita.id ? { ...item, estado } : item),
        );
      } catch (e) {
        const detalle = mensajeErrorConexion(e);
        const codigo = e instanceof ErrorApi ? e.status : 0;
        Alert.alert(
          'No se pudo actualizar',
          codigo === 400 || codigo === 409
            ? `Error ${codigo}: ${detalle}`
            : detalle,
        );
      }
    };

    if (Platform.OS === 'web') {
      if (window.confirm(mensaje)) await actualizar();
      return;
    }

    Alert.alert('Confirmar cambio de estado', mensaje, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Confirmar', onPress: () => void actualizar() },
    ]);
  };

  const eliminarCita = async (cita: Reserva) => {
    const eliminar = async () => {
      try {
        const respuesta = await fetch(`${API_URL}/${cita.id}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${tokenAdmin}` },
        });
        if (!respuesta.ok) {
          const contenido = await respuesta.json().catch(() => null);
          throw crearErrorRespuesta(
            respuesta.status,
            contenido,
            'No se pudo eliminar la cita.',
          );
        }
        setCitas((actuales) => actuales.filter((item) => item.id !== cita.id));
      } catch (e) {
        const detalle = mensajeErrorConexion(e);
        const estado = e instanceof ErrorApi ? e.status : 0;
        Alert.alert(
          'No se pudo eliminar',
          estado === 400 || estado === 409
            ? `Error ${estado}: ${detalle}`
            : detalle,
        );
      }
    };

    if (Platform.OS === 'web') {
      if (window.confirm(`¿Eliminar la cita de ${cita.nombre}?`)) await eliminar();
      return;
    }
    Alert.alert('Eliminar cita', `¿Eliminar la cita de ${cita.nombre}?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: () => void eliminar() },
    ]);
  };

  // `paso` es la tarjeta del formulario (1-5) donde está el campo con problema.
  const validar = (): { mensaje: string; paso: number } | null => {
    const falla = (mensaje: string, paso: number) => ({ mensaje, paso });
    if (formulario.nombre.trim().length < 3) return falla('Escribe al menos 3 caracteres para tu nombre.', 1);
    if (formulario.nombre.trim().length > 25) return falla('El nombre no puede superar 25 caracteres.', 1);
    if (!/^\p{L}+(?: \p{L}+)*$/u.test(formulario.nombre.trim())) return falla('El nombre solo puede contener letras y espacios.', 1);
    if (!/^09\d{8}$/.test(formulario.telefono)) return falla('El teléfono debe tener 10 dígitos y empezar con 09.', 1);
    if (!formulario.servicio) return falla('Por favor elige un tratamiento.', 2);
    if (!servicios.some((servicio) => servicio.nombre === formulario.servicio && servicio.activo)) {
      return falla('El tratamiento seleccionado ya no está disponible.', 2);
    }
    if (!formulario.fecha) return falla('Elige el día de tu cita.', 3);
    if (!fechaDesdeTexto(formulario.fecha)) return falla('Elige una fecha válida.', 3);
    if (formulario.fecha < minimo) return falla('La fecha no puede estar en el pasado.', 3);
    if (!formulario.hora) return falla('Elige un horario para tu cita.', 3);
    if (horaYaPaso(formulario.fecha, formulario.hora)) return falla('La hora seleccionada ya pasó.', 3);
    if (!['08:00','09:00','10:00','11:00','12:00','14:00','15:00','16:00','17:00'].includes(formulario.hora)) return falla('Elige una hora disponible.', 3);
    if (horariosOcupados.includes(formulario.hora)) return falla('Ese horario acaba de ser ocupado. Elige otro.', 3);
    if (!formulario.banco.trim()) return falla('Selecciona el banco del depósito.', 4);
    if (!formulario.numeroComprobante.trim()) return falla('Escribe el número de comprobante.', 4);
    if (!/^\d+$/.test(formulario.numeroComprobante.trim())) return falla('Escribe solo números en el comprobante.', 4);
    if (!formulario.fechaDeposito) return falla('Elige la fecha del depósito.', 4);
    if (formulario.notas.length > 200) return falla('Las notas no pueden superar los 200 caracteres.', 5);
    return null;
  };

  const enviar = async () => {
    const error = validar();
    if (error) {
      const y = posicionesPasos.current[error.paso];
      if (y !== undefined) scrollRef.current?.scrollTo({ y: Math.max(y - 12, 0), animated: true });
      setErrorPaso({ paso: error.paso, id: Date.now() });
      Alert.alert('Revisa tu reserva', error.mensaje);
      return;
    }
    const servicio = servicios.find((item) => item.nombre === formulario.servicio);
    if (!servicio) {
      Alert.alert('Revisa tu reserva', 'El tratamiento seleccionado ya no está disponible.');
      return;
    }

    setGuardando(true);
    try {
      const respuesta = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombre: formulario.nombre.trim(),
          telefono: formulario.telefono.trim(),
          servicio: formulario.servicio,
          precioEsperado: servicio.precio,
          fecha: formulario.fecha,
          hora: formulario.hora,
          notas: formulario.notas.trim(),
          numeroComprobante: formulario.numeroComprobante.trim(),
          banco: formulario.banco.trim(),
          fechaDeposito: formulario.fechaDeposito,
        }),
      });
      const contenido = await respuesta.json().catch(() => null);
      if (!respuesta.ok) {
        if (respuesta.status === 409 && contenido?.codigo === 'PRECIO_CAMBIO') {
          const actualizado = await cargarServicios();
          Alert.alert(
            'El precio cambió',
            actualizado
              ? 'Revisa el nuevo precio del tratamiento antes de volver a reservar.'
              : 'No se pudo cargar el nuevo precio. Intenta nuevamente cuando tengas conexión.',
          );
          return;
        }
        if (respuesta.status === 400 && contenido?.codigo === 'SERVICIO_NO_ENCONTRADO') {
          await cargarServicios();
          Alert.alert('Tratamiento no disponible', 'El tratamiento seleccionado ya no está disponible. Elige otro.');
          return;
        }
        throw crearErrorRespuesta(
          respuesta.status,
          contenido,
          'No se pudo guardar la reserva.',
        );
      }

      Alert.alert('Reserva generada', 'La reserva fue generada correctamente.');
      setFormulario({
        nombre: '',
        telefono: '',
        servicio: '',
        fecha: '',
        hora: '',
        notas: '',
        numeroComprobante: '',
        banco: '',
        fechaDeposito: '',
      });
      setHorariosOcupados([]);
    } catch (e) {
      const detalle = mensajeErrorConexion(e);
      const estado = e instanceof ErrorApi ? e.status : 0;
      const titulo =
        estado === 400
          ? 'Datos de reserva inválidos'
          : estado === 409
            ? 'La reserva no pudo completarse'
            : 'No se pudo generar la reserva';
      Alert.alert(
        titulo,
        estado === 400 || estado === 409
          ? `Error ${estado}: ${detalle}`
          : detalle,
      );
    } finally {
      setGuardando(false);
    }
  };

  const citasDelRol = [
    ...(rolSesion === 'administrador'
      ? citas
      : citas.filter((cita) => cita.telefono === telefonoCliente)),
  ].sort(ordenarCitas);

  const citasVisibles = filtroEstado === 'todas'
    ? citasDelRol
    : citasDelRol.filter((cita) => (cita.estado || 'pendiente') === filtroEstado);

  const avisoServicios = cargandoServicios && servicios.length === 0 ? (
    <Text style={styles.errorTexto}>Cargando tratamientos…</Text>
  ) : errorServicios ? (
    <View style={styles.errorLista}>
      <Text style={styles.errorTexto}>{errorServicios}</Text>
      <Pressable accessibilityRole="button" style={styles.botonSecundario} onPress={() => void cargarServicios()}>
        <Text style={styles.botonSecundarioTexto}>Reintentar</Text>
      </Pressable>
    </View>
  ) : null;

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safe}>
        <StatusBar style="dark" />
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            ref={scrollRef}
            contentContainerStyle={styles.contenido}
            keyboardShouldPersistTaps="handled"
          >
            {pestana !== 'catalogo' && avisoServicios}
            {pestana === 'catalogo' ? (
              <CatalogoScreen
                styles={styles}
                servicios={servicios.filter((servicio) => servicio.activo)}
                cargando={cargandoServicios && servicios.length === 0}
                avisoServicios={avisoServicios}
                onReservarPestana={() => abrirPestana('reservar')}
                onReservarServicio={reservarServicio}
                onAbrirEnlace={abrirEnlace}
              />
            ) : pestana === 'citas' ? (
              <CitasScreen
                styles={styles}
                servicios={servicios}
                citas={citasDelRol}
                citasVisibles={citasVisibles}
                filtroEstado={filtroEstado}
                cargandoCitas={cargandoCitas}
                errorCitas={errorCitas}
                onFiltro={setFiltroEstado}
                onCargar={() => void cargarCitas()}
                onCargarPrecios={cargarServicios}
                onCambiarEstado={(cita, estado) => void cambiarEstadoCita(cita, estado)}
                onAbrirWhatsApp={abrirWhatsAppCliente}
                onEliminar={(cita) => void eliminarCita(cita)}
                actualizandoPrecio={actualizandoPrecio}
                actualizandoDisponibilidad={actualizandoDisponibilidad}
                onActualizarPrecio={(nombre, precio) => void actualizarPrecioServicio(nombre, precio)}
                onActualizarDisponibilidad={(nombre, activo) => void actualizarDisponibilidadServicio(nombre, activo)}
                onCerrarSesion={cerrarSesion}
                soloLectura={rolSesion === 'cliente'}
              />
            ) : pestana === 'login' ? (
              <LoginScreen
                onIniciarSesion={iniciarSesion}
                onCancelar={() => abrirPestana('catalogo')}
              />
            ) : (
              <ReservarScreen
                styles={styles}
                servicios={servicios.filter((servicio) => servicio.activo)}
                formulario={formulario}
                minimo={minimo}
                guardando={guardando}
                resumen={resumen}
                mostrarServicios={mostrarServicios}
                mostrarFecha={mostrarFecha}
                mostrarFechaDeposito={mostrarFechaDeposito}
                mostrarHora={mostrarHora}
                mostrarBancos={mostrarBancos}
                onCambiar={cambiar}
                onMostrarServicios={setMostrarServicios}
                onMostrarFecha={setMostrarFecha}
                onMostrarFechaDeposito={setMostrarFechaDeposito}
                onMostrarHora={setMostrarHora}
                onMostrarBancos={setMostrarBancos}
                horariosOcupados={horariosOcupados}
                onPosicionPaso={(paso, y) => { posicionesPasos.current[paso] = y; }}
                errorPaso={errorPaso}
                onEnviar={() => void enviar()}
              />
            )}
          </ScrollView>
        </KeyboardAvoidingView>

        <View style={styles.navInferior}>
          {([
            ['catalogo', 'Inicio'],
            ['reservar', 'Reservar'],
            ['citas', 'Citas'],
          ] as const).map(([destino, etiqueta]) => (
            <Pressable
              key={destino}
              style={styles.navPestana}
              onPress={() => abrirPestana(destino)}
            >
              <Text
                style={[styles.navTexto, pestana === destino && styles.navTextoActivo]}
              >
                {etiqueta}
              </Text>
            </Pressable>
          ))}
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f7f1eb' },
  flex: { flex: 1 },
  contenido: { padding: 20, paddingBottom: 36 },
  catalogoHero: { alignItems: 'center', backgroundColor: '#f0e2d7', borderRadius: 20, marginBottom: 22, overflow: 'hidden', padding: 22 },
  heroImagen: { borderRadius: 14, height: 190, marginBottom: 4, width: '100%' },
  encabezado: { alignItems: 'center', marginBottom: 20 },
  marca: { color: '#774c43', fontFamily: Platform.select({ ios: 'Georgia', default: 'serif' }), fontSize: 18, fontWeight: '700' },
  script: { color: '#b48a78', fontFamily: Platform.select({ ios: 'Georgia', default: 'serif' }), fontSize: 18, fontStyle: 'italic', marginTop: 18 },
  titulo: { color: '#5e4038', fontFamily: Platform.select({ ios: 'Georgia', default: 'serif' }), fontSize: 34, fontWeight: '700' },
  subtitulo: { color: '#75665f', fontSize: 14, lineHeight: 21, marginTop: 8, textAlign: 'center' },
  heroBoton: { alignSelf: 'stretch' },
  seccionTitulo: { color: '#5e4038', fontFamily: Platform.select({ ios: 'Georgia', default: 'serif' }), fontSize: 26, fontWeight: '700', marginBottom: 12, marginTop: 10 },
  categoriaImagen: { borderRadius: 14, height: 140, marginBottom: 12, width: '100%' },
  servicioCard: { backgroundColor: '#fff', borderRadius: 14, marginBottom: 12, overflow: 'hidden', paddingBottom: 15, shadowColor: '#5c4037', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.06, shadowRadius: 10, elevation: 2 },
  servicioImagen: { height: 180, marginBottom: 14, width: '100%' },
  servicioContenido: { paddingHorizontal: 15 },
  servicioCardCabecera: { alignItems: 'flex-start', flexDirection: 'row', gap: 8, justifyContent: 'space-between' },
  servicioNombre: { color: '#5e4038', flex: 1, fontSize: 16, fontWeight: '700' },
  servicioPrecio: { color: '#8a5d50', fontSize: 15, fontWeight: '700' },
  servicioDescripcion: { color: '#75665f', fontSize: 13, lineHeight: 19, marginTop: 8 },
  ubicacionCard: { backgroundColor: '#fff', borderRadius: 16, marginTop: 12, padding: 17 },
  ubicacionEtiqueta: { color: '#5e4038', fontSize: 14, fontWeight: '700', marginTop: 10 },
  ubicacionDireccion: { color: '#75665f', fontSize: 14, lineHeight: 21, marginTop: 4 },
  botonInstagram: { alignItems: 'center', marginTop: 13, padding: 8 },
  botonInstagramTexto: { color: '#8a5d50', fontSize: 14, fontWeight: '700' },
  botonSecundario: { alignItems: 'center', borderColor: '#8a5d50', borderRadius: 9, borderWidth: 1, marginTop: 12, minHeight: 40, justifyContent: 'center', paddingHorizontal: 10 },
  botonSecundarioTexto: { color: '#8a5d50', fontSize: 14, fontWeight: '700' },
  citasCabecera: { alignItems: 'center', flexDirection: 'row', gap: 12, marginBottom: 16 },
  tituloSeccion: { color: '#5e4038', fontFamily: Platform.select({ ios: 'Georgia', default: 'serif' }), fontSize: 27, fontWeight: '700', marginTop: 8 },
  recargar: { borderColor: '#8a5d50', borderRadius: 9, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 9 },
  recargarTexto: { color: '#8a5d50', fontSize: 13, fontWeight: '700' },
  filtros: { gap: 8, paddingBottom: 14 },
  filtro: { borderColor: '#dccfc5', borderRadius: 20, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 9 },
  filtroActivo: { backgroundColor: '#8a5d50', borderColor: '#8a5d50' },
  filtroTexto: { color: '#75665f', fontSize: 13 },
  filtroTextoActivo: { color: '#fff', fontWeight: '700' },
  estadoLista: { color: '#75665f', backgroundColor: '#fff', borderRadius: 12, fontSize: 15, marginTop: 6, padding: 20, textAlign: 'center' },
  errorLista: { backgroundColor: '#fff', borderRadius: 12, padding: 16 },
  errorTexto: { color: '#a43e3e', fontSize: 14, lineHeight: 20 },
  citaCard: { backgroundColor: '#fff', borderRadius: 14, marginBottom: 12, padding: 15 },
  citaId: { color: '#9a8d82', fontSize: 13, fontWeight: '700' },
  citaServicio: { color: '#8a5d50', fontSize: 14, fontWeight: '700', marginTop: 8 },
  citaDetalle: { color: '#75665f', fontSize: 13, marginTop: 5 },
  citaNota: { backgroundColor: '#f7f1eb', borderRadius: 8, color: '#68574f', fontSize: 13, lineHeight: 19, marginTop: 9, padding: 10 },
  etiquetaEstado: { color: '#5e4038', fontSize: 13, fontWeight: '700', marginTop: 14 },
  estadosFila: { flexDirection: 'row', gap: 7, paddingTop: 8 },
  estadoBoton: { borderColor: '#dccfc5', borderRadius: 18, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 7 },
  estadoBotonActivo: { backgroundColor: '#8a5d50', borderColor: '#8a5d50' },
  estadoBotonTexto: { color: '#75665f', fontSize: 12 },
  estadoBotonTextoActivo: { color: '#fff', fontWeight: '700' },
  eliminarBoton: { alignSelf: 'flex-end', marginTop: 14, paddingVertical: 6 },
  eliminarTexto: { color: '#a43e3e', fontSize: 13, fontWeight: '700' },
  navInferior: { backgroundColor: '#fff', borderTopColor: '#e8ddd5', borderTopWidth: StyleSheet.hairlineWidth, flexDirection: 'row', paddingHorizontal: 10, paddingTop: 8 },
  navPestana: { alignItems: 'center', flex: 1, justifyContent: 'center', minHeight: 48 },
  navTexto: { color: '#91847c', fontSize: 14, fontWeight: '600' },
  navTextoActivo: { color: '#8a5d50', fontWeight: '800' },
  tarjeta: { backgroundColor: '#fff', borderRadius: 18, padding: 16, shadowColor: '#5c4037', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.08, shadowRadius: 18, elevation: 3 },
  etiqueta: { color: '#5e4038', fontSize: 14, fontWeight: '700', marginBottom: 7, marginTop: 10 },
  input: { borderColor: '#dccfc5', borderRadius: 10, borderWidth: 1, color: '#46372f', fontSize: 15, minHeight: 48, paddingHorizontal: 13 },
  selector: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  selectorTexto: { color: '#46372f', flex: 1 },
  placeholder: { color: '#9a8d82', flex: 1 },
  chevron: { color: '#b48a78', fontSize: 22 },
  fila: { flexDirection: 'row', gap: 10 },
  campoMitad: { flex: 1 },
  ayuda: { color: '#94877f', fontSize: 12, marginTop: 6 },
  opcional: { color: '#9a8d82', fontWeight: '400' },
  textarea: { height: 92, paddingTop: 12 },
  resumenTitulo: { color: '#5e4038', fontSize: 14, fontWeight: '700', marginBottom: 7, marginTop: 16 },
  resumen: { backgroundColor: '#f4e9df', borderRadius: 10, minHeight: 72, padding: 12 },
  resumenTexto: { color: '#68574f', fontSize: 13, lineHeight: 20 },
  boton: { alignItems: 'center', backgroundColor: '#8a5d50', borderRadius: 12, marginTop: 16, minHeight: 52, justifyContent: 'center' },
  botonPresionado: { opacity: 0.82 },
  botonDeshabilitado: { opacity: 0.55 },
  botonTexto: { color: '#fff', fontSize: 16, fontWeight: '700' },
  ubicacion: { color: '#9a8d82', fontSize: 12, marginTop: 14, textAlign: 'center' },
  modalCapa: { backgroundColor: 'rgba(45, 35, 31, 0.42)', flex: 1, justifyContent: 'flex-end' },
  modalLista: { backgroundColor: '#fff', borderTopLeftRadius: 22, borderTopRightRadius: 22, maxHeight: '78%', paddingBottom: 24 },
  modalCabecera: { alignItems: 'center', borderBottomColor: '#eee5de', borderBottomWidth: 1, flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 18, paddingVertical: 16 },
  modalTitulo: { color: '#5e4038', fontSize: 17, fontWeight: '700' },
  modalCerrar: { color: '#8a5d50', fontWeight: '700' },
  opcion: { borderBottomColor: '#f1ebe6', borderBottomWidth: 1, paddingHorizontal: 18, paddingVertical: 15 },
  opcionActiva: { backgroundColor: '#f7eee7' },
  opcionTexto: { color: '#554740', fontSize: 15 },
  opcionTextoActiva: { color: '#8a5d50', fontWeight: '700' },
});
