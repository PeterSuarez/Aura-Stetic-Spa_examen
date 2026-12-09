import { useState } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ESTADOS, NOMBRES_ESTADO } from '../datos';
import { fechaBonita, horaBonita } from '../fechas';
import type { EstadoReserva, Reserva, Servicio } from '../types';

const formatoPrecio = new Intl.NumberFormat('es-EC', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 2,
});

type Props = {
  styles: Record<string, any>;
  servicios: Servicio[];
  citas: Reserva[];
  citasVisibles: Reserva[];
  filtroEstado: EstadoReserva | 'todas';
  cargandoCitas: boolean;
  errorCitas: string;
  onFiltro: (estado: EstadoReserva | 'todas') => void;
  onCargar: () => void;
  onCargarPrecios: () => Promise<boolean>;
  onCambiarEstado: (cita: Reserva, estado: EstadoReserva) => void;
  onAbrirWhatsApp: (cita: Reserva) => void;
  onEliminar: (cita: Reserva) => void;
  actualizandoPrecio: string;
  actualizandoDisponibilidad: string;
  onActualizarPrecio: (nombre: string, precio: number) => void;
  onActualizarDisponibilidad: (nombre: string, activo: boolean) => void;
  onCerrarSesion: () => void;
  soloLectura: boolean;
};

export function CitasScreen({
  servicios,
  citas,
  citasVisibles,
  filtroEstado,
  cargandoCitas,
  errorCitas,
  onFiltro,
  onCargar,
  onCargarPrecios,
  onCambiarEstado,
  onAbrirWhatsApp,
  onEliminar,
  actualizandoPrecio,
  actualizandoDisponibilidad,
  onActualizarPrecio,
  onActualizarDisponibilidad,
  onCerrarSesion,
  soloLectura,
}: Props) {
  const [preciosEditables, setPreciosEditables] = useState<Record<string, string>>({});
  const [apartadoAdmin, setApartadoAdmin] = useState<'citas' | 'precios' | 'tratamientos'>('citas');
  const [cargandoPrecios, setCargandoPrecios] = useState(false);
  const [mensajePrecios, setMensajePrecios] = useState('');

  const actualizarListaPrecios = async () => {
    setCargandoPrecios(true);
    setMensajePrecios('');
    try {
      const actualizado = await onCargarPrecios();
      if (!actualizado) {
        setMensajePrecios('No se pudieron actualizar los tratamientos. Intenta de nuevo.');
        return;
      }
      setPreciosEditables((actuales) => Object.fromEntries(
        Object.entries(actuales).filter(([nombre, valor]) => {
          const anterior = servicios.find((servicio) => servicio.nombre === nombre);
          return !anterior || !/^\d+(\.\d{1,2})?$/.test(valor) || Number(valor) !== anterior.precio;
        }),
      ));
      setMensajePrecios(apartadoAdmin === 'precios'
        ? 'Precios actualizados. Los cambios sin guardar se conservan.'
        : 'Disponibilidad actualizada.');
    } finally {
      setCargandoPrecios(false);
    }
  };

  const conteos: Record<EstadoReserva | 'todas', number> = {
    todas: citas.length,
    pendiente: citas.filter((c) => (c.estado || 'pendiente') === 'pendiente').length,
    confirmada: citas.filter((c) => c.estado === 'confirmada').length,
    atendida: citas.filter((c) => c.estado === 'atendida').length,
    cancelada: citas.filter((c) => c.estado === 'cancelada').length,
  };

  return (
    <>
      {/* CABECERA HERO */}
      <LinearGradient
        colors={['#6e473d', '#8a5d50', '#a97964']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={e.hero}
      >
        <View style={e.heroTop}>
          <View style={e.heroMarcaPill}>
            <Text style={e.heroMarca}>AURA STETIC SPA</Text>
          </View>
          <View style={e.heroAcciones}>
            <Pressable
              accessibilityRole="button"
              disabled={!soloLectura && apartadoAdmin !== 'citas'
                && (cargandoPrecios || !!actualizandoPrecio || !!actualizandoDisponibilidad)}
              style={({ pressed }) => [e.heroBtn, pressed && e.presionado]}
              onPress={soloLectura || apartadoAdmin === 'citas'
                ? onCargar
                : () => void actualizarListaPrecios()}
            >
              <Text style={e.heroBtnTexto}>
                {!soloLectura && apartadoAdmin !== 'citas' && cargandoPrecios
                  ? 'Actualizando…' : 'Actualizar'}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              style={({ pressed }) => [e.heroBtnSec, pressed && e.presionado]}
              onPress={onCerrarSesion}
            >
              <Text style={e.heroBtnSecTexto}>Salir</Text>
            </Pressable>
          </View>
        </View>

        <Text style={e.heroTitulo}>
          {soloLectura ? 'Mis citas' : 'Agenda de citas'}
        </Text>
        <Text style={e.heroSubtitulo}>
          {soloLectura
            ? 'Consulta el estado y los detalles de tus reservas.'
            : 'Administra las solicitudes, confirma horarios y revisa depósitos.'}
        </Text>

        <View style={e.statsFila}>
          <View style={e.statBox}>
            <Text style={e.statNumero}>{conteos.pendiente}</Text>
            <Text style={e.statEtiqueta}>Pendientes</Text>
          </View>
          <View style={e.statDivisor} />
          <View style={e.statBox}>
            <Text style={e.statNumero}>{conteos.confirmada}</Text>
            <Text style={e.statEtiqueta}>Confirmadas</Text>
          </View>
          <View style={e.statDivisor} />
          <View style={e.statBox}>
            <Text style={e.statNumero}>{conteos.atendida}</Text>
            <Text style={e.statEtiqueta}>Atendidas</Text>
          </View>
        </View>
      </LinearGradient>

      {!soloLectura ? (
        <View style={e.apartadoAdminFila}>
          <Pressable
            accessibilityRole="button"
            style={({ pressed }) => [
              e.apartadoAdminBtn,
              apartadoAdmin === 'citas' && e.apartadoAdminBtnActivo,
              pressed && e.presionado,
            ]}
            onPress={() => setApartadoAdmin('citas')}
          >
            <Text
              style={[
                e.apartadoAdminBtnTexto,
                apartadoAdmin === 'citas' && e.apartadoAdminBtnTextoActivo,
              ]}
            >
              Citas agendadas
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            style={({ pressed }) => [
              e.apartadoAdminBtn,
              apartadoAdmin === 'precios' && e.apartadoAdminBtnActivo,
              pressed && e.presionado,
            ]}
            onPress={() => setApartadoAdmin('precios')}
          >
            <Text
              style={[
                e.apartadoAdminBtnTexto,
                apartadoAdmin === 'precios' && e.apartadoAdminBtnTextoActivo,
              ]}
            >
              Precios
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            style={({ pressed }) => [
              e.apartadoAdminBtn,
              apartadoAdmin === 'tratamientos' && e.apartadoAdminBtnActivo,
              pressed && e.presionado,
            ]}
            onPress={() => setApartadoAdmin('tratamientos')}
          >
            <Text style={[
              e.apartadoAdminBtnTexto,
              apartadoAdmin === 'tratamientos' && e.apartadoAdminBtnTextoActivo,
            ]}>
              Tratamientos
            </Text>
          </Pressable>
        </View>
      ) : null}

      {!soloLectura && apartadoAdmin === 'precios' ? (
        <View style={e.preciosPanel}>
          <Text style={e.preciosTitulo}>Precios de tratamientos</Text>
          <Text style={e.preciosSubtitulo}>
            Este apartado es exclusivo de administrador.
          </Text>
          {mensajePrecios ? <Text style={e.preciosSubtitulo}>{mensajePrecios}</Text> : null}

          {servicios.map((servicio) => {
            const valor = preciosEditables[servicio.nombre] ?? String(servicio.precio);
            const numero = Number(valor);
            const cambioValido = /^\d+(\.\d{1,2})?$/.test(valor) && Number.isFinite(numero) && numero >= 0;
            const cambioPendiente = cambioValido && numero !== servicio.precio;
            const guardando = actualizandoPrecio === servicio.nombre;
            return (
              <View key={servicio.nombre} style={e.precioFila}>
                <View style={e.precioInfo}>
                  <Text style={e.precioNombre} numberOfLines={2}>{servicio.nombre}</Text>
                  <Text style={e.precioActual}>
                    Actual: {formatoPrecio.format(servicio.precio)}
                  </Text>
                </View>

                <TextInput
                  value={valor}
                  editable={!cargandoPrecios && !guardando}
                  onChangeText={(texto) => {
                    const limpio = texto.replace(',', '.').replace(/[^\d.]/g, '');
                    setPreciosEditables((actual) => ({ ...actual, [servicio.nombre]: limpio }));
                  }}
                  style={e.precioInput}
                  keyboardType="decimal-pad"
                  placeholder="0"
                  placeholderTextColor="#a3948d"
                />
                <Pressable
                  accessibilityRole="button"
                  disabled={!cambioPendiente || cargandoPrecios || !!actualizandoPrecio || !!actualizandoDisponibilidad}
                  style={({ pressed }) => [
                    e.precioGuardarBtn,
                    (!cambioPendiente || cargandoPrecios || !!actualizandoPrecio || !!actualizandoDisponibilidad) && e.precioGuardarBtnDeshabilitado,
                    pressed && cambioPendiente && !cargandoPrecios && !actualizandoPrecio && !actualizandoDisponibilidad && e.presionado,
                  ]}
                  onPress={() => onActualizarPrecio(servicio.nombre, numero)}
                >
                  <Text style={e.precioGuardarTexto}>
                    {guardando ? 'Guardando…' : 'Guardar'}
                  </Text>
                </Pressable>
              </View>
            );
          })}
        </View>
      ) : null}

      {!soloLectura && apartadoAdmin === 'tratamientos' ? (
        <View style={e.preciosPanel}>
          <Text style={e.preciosTitulo}>Disponibilidad de tratamientos</Text>
          <Text style={e.preciosSubtitulo}>
            Los tratamientos deshabilitados no se pueden reservar. Las citas existentes se conservan.
          </Text>
          {mensajePrecios ? <Text style={e.preciosSubtitulo}>{mensajePrecios}</Text> : null}
          {servicios.map((servicio) => (
            <View key={servicio.nombre} style={e.precioFila}>
              <View style={e.precioInfo}>
                <Text style={e.precioNombre}>{servicio.nombre}</Text>
                <Text style={e.precioActual}>{servicio.activo ? 'Habilitado' : 'Deshabilitado'}</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${servicio.activo ? 'Deshabilitar' : 'Habilitar'} ${servicio.nombre}`}
                disabled={cargandoPrecios || !!actualizandoPrecio || !!actualizandoDisponibilidad}
                style={({ pressed }) => [
                  e.precioGuardarBtn,
                  (cargandoPrecios || !!actualizandoPrecio || !!actualizandoDisponibilidad)
                    && e.precioGuardarBtnDeshabilitado,
                  pressed && e.presionado,
                ]}
                onPress={() => onActualizarDisponibilidad(servicio.nombre, !servicio.activo)}
              >
                <Text style={e.precioGuardarTexto}>
                  {actualizandoDisponibilidad === servicio.nombre
                    ? 'Guardando…' : servicio.activo ? 'Deshabilitar' : 'Habilitar'}
                </Text>
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}

      {/* FILTROS */}
      {soloLectura || apartadoAdmin === 'citas' ? (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={e.filtros}
        style={e.filtrosScroll}
      >
        {(['todas', ...ESTADOS] as const).map((estado) => {
          const activo = filtroEstado === estado;
          const etiqueta = estado === 'todas' ? 'Todas' : NOMBRES_ESTADO[estado];
          return (
            <Pressable
              key={estado}
              style={({ pressed }) => [
                e.filtro,
                activo && e.filtroActivo,
                pressed && e.presionado,
              ]}
              onPress={() => onFiltro(estado)}
            >
              <Text style={[e.filtroTexto, activo && e.filtroTextoActivo]}>
                {etiqueta} ({conteos[estado]})
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
      ) : null}

      {/* LISTA */}
      {!soloLectura && apartadoAdmin !== 'citas' ? null : cargandoCitas ? (
        <View style={e.estadoCaja}>
          <ActivityIndicator size="small" color="#8a5d50" />
          <Text style={e.estadoLista}>Cargando citas…</Text>
        </View>
      ) : errorCitas ? (
        <View style={e.errorLista}>
          <Text style={e.errorTitulo}>No pudimos cargar las citas</Text>
          <Text style={e.errorTexto}>{errorCitas}</Text>
          <Pressable
            accessibilityRole="button"
            style={({ pressed }) => [e.botonReintentar, pressed && e.presionado]}
            onPress={onCargar}
          >
            <Text style={e.botonReintentarTexto}>Intentar de nuevo</Text>
          </Pressable>
        </View>
      ) : citasVisibles.length === 0 ? (
        <View style={e.estadoCaja}>
          <Text style={e.estadoTitulo}>
            {citas.length ? 'Sin resultados en este filtro' : 'Aún no hay citas'}
          </Text>
          <Text style={e.estadoLista}>
            {citas.length
              ? 'Prueba seleccionando otro estado arriba.'
              : 'Cuando se registre una reserva aparecerá aquí.'}
          </Text>
        </View>
      ) : (
        citasVisibles.map((cita) => {
          const estadoActual = (cita.estado || 'pendiente') as EstadoReserva;
          const color = COLOR_ESTADO[estadoActual] ?? COLOR_ESTADO_DEFECTO;
          const servicioInfo = servicios.find((s) => s.nombre === cita.servicio);
          const fechaTexto = cita.fecha ? fechaBonita(cita.fecha) : 'Fecha pendiente';

          return (
            <View key={cita.id} style={e.citaCard}>
              <View style={[e.citaBarra, { backgroundColor: color.texto }]} />

              <View style={e.citaContenido}>
                {/* Cabecera: Nombre, ID y Estado */}
                <View style={e.citaCabecera}>
                  <View style={e.citaTituloGrupo}>
                    <Text style={e.citaNombre} numberOfLines={2}>
                      {cita.nombre}
                    </Text>
                    <Text style={e.citaId}>Reserva #{cita.id}</Text>
                  </View>
                  <View style={[e.insignia, { backgroundColor: color.fondo }]}>
                    <View
                      style={[e.insigniaPunto, { backgroundColor: color.texto }]}
                    />
                    <Text style={[e.insigniaTexto, { color: color.texto }]}>
                      {NOMBRES_ESTADO[estadoActual]}
                    </Text>
                  </View>
                </View>

                {/* Tratamiento */}
                <View style={e.servicioBox}>
                  {servicioInfo ? (
                    <Image
                      source={servicioInfo.imagen}
                      style={e.servicioImg}
                      resizeMode="cover"
                    />
                  ) : null}
                  <View style={e.servicioTextoBox}>
                    <Text style={e.servicioLabel}>TRATAMIENTO</Text>
                    <Text style={e.citaServicio}>{cita.servicio}</Text>
                  </View>
                  {cita.precio != null ? (
                    <Text style={e.servicioPrecio}>
                      {formatoPrecio.format(cita.precio)}
                    </Text>
                  ) : (
                    <Text style={e.servicioPrecio}>Precio no registrado</Text>
                  )}
                </View>

                {/* Fecha, hora y teléfono */}
                <View style={e.detallesGrid}>
                  <View style={e.detalleItem}>
                    <Text style={e.detalleEtiqueta}>FECHA Y HORA</Text>
                    <Text style={e.detalleValor}>
                      {fechaTexto}
                      {cita.hora ? ` · ${horaBonita(cita.hora)}` : ''}
                    </Text>
                  </View>
                  {!soloLectura && cita.telefono ? (
                    <View style={e.detalleItem}>
                      <Text style={e.detalleEtiqueta}>TELÉFONO</Text>
                      <Text style={e.detalleValor}>{cita.telefono}</Text>
                    </View>
                  ) : null}
                </View>

                {/* Notas */}
                {!soloLectura && cita.notas ? (
                  <View style={e.citaNotaCaja}>
                    <Text style={e.notaEtiqueta}>NOTA DEL CLIENTE</Text>
                    <Text style={e.citaNota}>{cita.notas}</Text>
                  </View>
                ) : null}

                {/* Comprobante de depósito */}
                {!soloLectura &&
                (cita.numeroComprobante || cita.banco || cita.fechaDeposito) ? (
                  <View style={e.comprobanteCaja}>
                    <Text style={e.comprobanteTitulo}>DATOS DEL DEPÓSITO</Text>
                    {cita.banco ? (
                      <View style={e.comprobanteFila}>
                        <Text style={e.comprobanteClave}>Banco</Text>
                        <Text style={e.comprobanteValor}>{cita.banco}</Text>
                      </View>
                    ) : null}
                    {cita.numeroComprobante ? (
                      <View style={e.comprobanteFila}>
                        <Text style={e.comprobanteClave}>Comprobante</Text>
                        <Text style={e.comprobanteValor}>
                          {cita.numeroComprobante}
                        </Text>
                      </View>
                    ) : null}
                    {cita.fechaDeposito ? (
                      <View style={e.comprobanteFila}>
                        <Text style={e.comprobanteClave}>Fecha depósito</Text>
                        <Text style={e.comprobanteValor}>
                          {fechaBonita(cita.fechaDeposito)}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                ) : null}

                {/* Acciones admin */}
                {!soloLectura ? (
                  <View style={e.adminSeccion}>
                    <Text style={e.etiquetaEstado}>ACTUALIZAR ESTADO</Text>
                    <View style={e.estadosFila}>
                      {ESTADOS.map((estado) => {
                        const activo = estadoActual === estado;
                        return (
                          <Pressable
                            key={estado}
                            disabled={activo}
                            style={({ pressed }) => [
                              e.estadoBoton,
                              activo && e.estadoBotonActivo,
                              pressed && !activo && e.presionado,
                            ]}
                            onPress={() => onCambiarEstado(cita, estado)}
                          >
                            <Text
                              style={[
                                e.estadoBotonTexto,
                                activo && e.estadoBotonTextoActivo,
                              ]}
                            >
                              {NOMBRES_ESTADO[estado]}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>

                    {cita.telefono ? (
                      <Pressable
                        accessibilityRole="button"
                        style={({ pressed }) => [
                          e.whatsappBoton,
                          pressed && e.presionado,
                        ]}
                        onPress={() => onAbrirWhatsApp(cita)}
                      >
                        <Text style={e.whatsappTexto}>◉ WhatsApp</Text>
                      </Pressable>
                    ) : null}

                    <Pressable
                      accessibilityRole="button"
                      style={({ pressed }) => [
                        e.eliminarBoton,
                        pressed && e.presionado,
                      ]}
                      onPress={() => onEliminar(cita)}
                    >
                      <Text style={e.eliminarTexto}>Eliminar cita</Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>
            </View>
          );
        })
      )}
    </>
  );
}

const COLOR = {
  fondo: '#f7f1eb',
  fondoSuave: '#fbf6f1',
  tarjeta: '#ffffff',
  principal: '#8a5d50',
  principalOscuro: '#5e4038',
  principalSuave: '#f4e8de',
  acento: '#b48a78',
  texto: '#46372f',
  textoSuave: '#8e7f77',
  borde: '#eadfd6',
  peligro: '#b5413b',
  peligroSuave: '#fdf0ef',
};

const COLOR_ESTADO_DEFECTO = { fondo: '#f4e8de', texto: '#8a5d50' };
const COLOR_ESTADO: Record<EstadoReserva, { fondo: string; texto: string }> = {
  pendiente: { fondo: '#fdf3dc', texto: '#a36a19' },
  confirmada: { fondo: '#e5f2e6', texto: '#2f6f44' },
  atendida: { fondo: '#e6eff8', texto: '#2d5f8b' },
  cancelada: { fondo: '#fcedec', texto: '#b5413b' },
};

const e = StyleSheet.create({
  presionado: { opacity: 0.84 },

  // Hero cabecera
  hero: {
    borderRadius: 22,
    marginBottom: 16,
    padding: 20,
    shadowColor: '#5c4037',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 16,
    elevation: 4,
  },
  heroTop: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  heroMarcaPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderColor: 'rgba(255, 255, 255, 0.25)',
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 11,
    paddingVertical: 4,
  },
  heroMarca: {
    color: '#faefe7',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.3,
  },
  heroAcciones: {
    flexDirection: 'row',
    gap: 8,
  },
  heroBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  heroBtnTexto: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  heroBtnSec: {
    borderColor: 'rgba(255, 255, 255, 0.35)',
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  heroBtnSecTexto: {
    color: '#faefe7',
    fontSize: 12,
    fontWeight: '600',
  },
  heroTitulo: {
    color: '#ffffff',
    fontFamily: 'serif',
    fontSize: 28,
    fontWeight: '700',
  },
  heroSubtitulo: {
    color: 'rgba(255, 246, 240, 0.88)',
    fontSize: 13,
    lineHeight: 19,
    marginTop: 4,
  },
  statsFila: {
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderRadius: 14,
    flexDirection: 'row',
    marginTop: 16,
    paddingVertical: 10,
  },
  statBox: {
    alignItems: 'center',
    flex: 1,
  },
  statNumero: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '800',
  },
  statEtiqueta: {
    color: '#f5e4da',
    fontSize: 11,
    marginTop: 2,
  },
  statDivisor: {
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    height: 24,
    width: 1,
  },

  // Filtros
  filtrosScroll: { flexGrow: 0, marginBottom: 16 },
  filtros: { gap: 8, paddingRight: 8 },
  filtro: {
    backgroundColor: COLOR.tarjeta,
    borderColor: COLOR.borde,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  filtroActivo: {
    backgroundColor: COLOR.principal,
    borderColor: COLOR.principal,
  },
  filtroTexto: { color: COLOR.textoSuave, fontSize: 13, fontWeight: '600' },
  filtroTextoActivo: { color: '#ffffff', fontWeight: '700' },

  // Apartados admin
  apartadoAdminFila: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  apartadoAdminBtn: {
    backgroundColor: COLOR.tarjeta,
    borderColor: COLOR.borde,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  apartadoAdminBtnActivo: {
    backgroundColor: COLOR.principal,
    borderColor: COLOR.principal,
  },
  apartadoAdminBtnTexto: {
    color: COLOR.textoSuave,
    fontSize: 13,
    fontWeight: '700',
  },
  apartadoAdminBtnTextoActivo: {
    color: '#ffffff',
  },

  // Precios admin
  preciosPanel: {
    backgroundColor: COLOR.tarjeta,
    borderColor: COLOR.borde,
    borderRadius: 16,
    borderWidth: 1,
    gap: 10,
    marginBottom: 16,
    padding: 14,
  },
  preciosTitulo: {
    color: COLOR.principalOscuro,
    fontSize: 16,
    fontWeight: '800',
  },
  preciosSubtitulo: {
    color: COLOR.textoSuave,
    fontSize: 12,
    lineHeight: 17,
    marginBottom: 2,
  },
  precioFila: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  precioInfo: {
    flex: 1,
    minWidth: 0,
  },
  precioNombre: {
    color: COLOR.texto,
    fontSize: 13,
    fontWeight: '700',
  },
  precioActual: {
    color: COLOR.textoSuave,
    fontSize: 11,
    marginTop: 1,
  },
  precioInput: {
    backgroundColor: COLOR.fondoSuave,
    borderColor: COLOR.borde,
    borderRadius: 10,
    borderWidth: 1,
    color: COLOR.texto,
    fontSize: 13,
    minWidth: 72,
    paddingHorizontal: 10,
    paddingVertical: 8,
    textAlign: 'right',
  },
  precioGuardarBtn: {
    backgroundColor: COLOR.principal,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  precioGuardarBtnDeshabilitado: {
    backgroundColor: '#ccb3a9',
  },
  precioGuardarTexto: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },

  // Estados de lista
  estadoCaja: {
    alignItems: 'center',
    backgroundColor: COLOR.tarjeta,
    borderColor: COLOR.borde,
    borderRadius: 20,
    borderWidth: 1,
    gap: 8,
    padding: 28,
  },
  estadoTitulo: {
    color: COLOR.principalOscuro,
    fontFamily: 'serif',
    fontSize: 17,
    fontWeight: '700',
  },
  estadoLista: {
    color: COLOR.textoSuave,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  errorLista: {
    alignItems: 'center',
    backgroundColor: COLOR.peligroSuave,
    borderColor: '#f1cbc8',
    borderRadius: 20,
    borderWidth: 1,
    padding: 22,
  },
  errorTitulo: {
    color: COLOR.peligro,
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 4,
  },
  errorTexto: {
    color: COLOR.peligro,
    fontSize: 13,
    marginBottom: 14,
    textAlign: 'center',
  },
  botonReintentar: {
    backgroundColor: COLOR.peligro,
    borderRadius: 999,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  botonReintentarTexto: { color: '#ffffff', fontSize: 13, fontWeight: '700' },

  // Tarjeta de cita
  citaCard: {
    backgroundColor: COLOR.tarjeta,
    borderColor: COLOR.borde,
    borderRadius: 20,
    borderWidth: 1,
    flexDirection: 'row',
    marginBottom: 14,
    overflow: 'hidden',
    shadowColor: '#5c4037',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 14,
    elevation: 2,
  },
  citaBarra: { width: 5 },
  citaContenido: { flex: 1, padding: 16 },
  citaCabecera: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: 10,
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  citaTituloGrupo: { flex: 1 },
  citaNombre: {
    color: COLOR.principalOscuro,
    fontFamily: 'serif',
    fontSize: 19,
    fontWeight: '700',
  },
  citaId: {
    color: COLOR.textoSuave,
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  insignia: {
    alignItems: 'center',
    borderRadius: 999,
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  insigniaPunto: {
    borderRadius: 3,
    height: 6,
    width: 6,
  },
  insigniaTexto: { fontSize: 11, fontWeight: '800' },

  // Tratamiento dentro de la cita
  servicioBox: {
    alignItems: 'center',
    backgroundColor: COLOR.fondoSuave,
    borderColor: '#ede0d5',
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
    padding: 10,
  },
  servicioImg: {
    borderRadius: 10,
    height: 44,
    width: 44,
  },
  servicioTextoBox: { flex: 1 },
  servicioLabel: {
    color: COLOR.acento,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.9,
  },
  citaServicio: {
    color: COLOR.principalOscuro,
    fontSize: 14,
    fontWeight: '700',
    marginTop: 1,
  },
  servicioPrecio: {
    color: COLOR.principal,
    fontSize: 14,
    fontWeight: '800',
  },

  // Detalles fecha y teléfono
  detallesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  detalleItem: {
    flexGrow: 1,
    minWidth: '45%',
  },
  detalleEtiqueta: {
    color: COLOR.textoSuave,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginBottom: 2,
  },
  detalleValor: {
    color: COLOR.texto,
    fontSize: 13,
    fontWeight: '600',
  },

  // Nota
  citaNotaCaja: {
    backgroundColor: COLOR.fondoSuave,
    borderLeftColor: COLOR.acento,
    borderLeftWidth: 3,
    borderRadius: 10,
    marginTop: 12,
    padding: 10,
  },
  notaEtiqueta: {
    color: COLOR.acento,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginBottom: 3,
  },
  citaNota: {
    color: COLOR.texto,
    fontSize: 13,
    lineHeight: 18,
  },

  // Comprobante
  comprobanteCaja: {
    backgroundColor: '#fcf9f6',
    borderColor: COLOR.borde,
    borderRadius: 12,
    borderWidth: 1,
    gap: 5,
    marginTop: 12,
    padding: 12,
  },
  comprobanteTitulo: {
    color: COLOR.principal,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 3,
  },
  comprobanteFila: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  comprobanteClave: {
    color: COLOR.textoSuave,
    fontSize: 12,
  },
  comprobanteValor: {
    color: COLOR.texto,
    fontSize: 12,
    fontWeight: '700',
  },

  // Admin acciones
  adminSeccion: {
    borderTopColor: '#f0e7df',
    borderTopWidth: 1,
    marginTop: 14,
    paddingTop: 12,
  },
  etiquetaEstado: {
    color: COLOR.textoSuave,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.1,
    marginBottom: 8,
  },
  estadosFila: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  estadoBoton: {
    backgroundColor: COLOR.tarjeta,
    borderColor: COLOR.borde,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  estadoBotonActivo: {
    backgroundColor: COLOR.principal,
    borderColor: COLOR.principal,
  },
  estadoBotonTexto: { color: COLOR.textoSuave, fontSize: 12, fontWeight: '600' },
  estadoBotonTextoActivo: { color: '#ffffff', fontWeight: '700' },
  whatsappBoton: {
    alignItems: 'center',
    backgroundColor: '#e5f5e9',
    borderColor: '#b8ddc0',
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 12,
    paddingVertical: 10,
  },
  whatsappTexto: { color: '#1b7a3a', fontSize: 13, fontWeight: '700' },
  eliminarBoton: {
    alignItems: 'center',
    backgroundColor: COLOR.peligroSuave,
    borderColor: '#f1cbc8',
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 12,
    paddingVertical: 10,
  },
  eliminarTexto: { color: COLOR.peligro, fontSize: 13, fontWeight: '700' },
});