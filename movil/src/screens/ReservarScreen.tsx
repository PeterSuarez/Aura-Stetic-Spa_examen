import DateTimePicker, {
  DateTimePickerAndroid,
  type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef } from 'react';
import {
  Animated,
  Image,
  ImageBackground,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { BANCOS_ECUADOR, HORARIOS } from '../datos';
import {
  fechaBonita,
  fechaDesdeTexto,
  horaBonita,
  horaYaPaso,
  textoFecha,
} from '../fechas';
import type { Formulario, Servicio } from '../types';

const formatoPrecio = new Intl.NumberFormat('es-EC', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 2,
});

type Props = {
  styles: Record<string, any>;
  servicios: Servicio[];
  formulario: Formulario;
  minimo: string;
  guardando: boolean;
  resumen: string;
  mostrarServicios: boolean;
  mostrarFecha: boolean;
  mostrarFechaDeposito: boolean;
  mostrarHora: boolean;
  mostrarBancos: boolean;
  horariosOcupados: string[];
  onCambiar: (campo: keyof Formulario, valor: string) => void;
  onMostrarServicios: (visible: boolean) => void;
  onMostrarFecha: (visible: boolean) => void;
  onMostrarFechaDeposito: (visible: boolean) => void;
  onMostrarHora: (visible: boolean) => void;
  onMostrarBancos: (visible: boolean) => void;
  onPosicionPaso: (paso: number, y: number) => void;
  errorPaso: { paso: number; id: number } | null;
  onEnviar: () => void;
};

export function ReservarScreen({
  styles,
  servicios,
  formulario,
  minimo,
  guardando,
  resumen,
  mostrarServicios,
  mostrarFecha,
  mostrarFechaDeposito,
  mostrarHora,
  mostrarBancos,
  onCambiar,
  onMostrarServicios,
  onMostrarFecha,
  onMostrarFechaDeposito,
  onMostrarHora,
  onMostrarBancos,
  horariosOcupados,
  onPosicionPaso,
  errorPaso,
  onEnviar,
}: Props) {
  const parpadeo = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!errorPaso) return;
    parpadeo.setValue(0);
    Animated.loop(
      Animated.sequence([
        Animated.timing(parpadeo, { toValue: 1, duration: 250, useNativeDriver: true }),
        Animated.timing(parpadeo, { toValue: 0, duration: 250, useNativeDriver: true }),
      ]),
      { iterations: 4 },
    ).start();
  }, [errorPaso, parpadeo]);

  const destello = (paso: number) =>
    errorPaso?.paso === paso ? (
      <Animated.View
        pointerEvents="none"
        style={[r.destello, { opacity: parpadeo }]}
      />
    ) : null;

  const servicioElegido = servicios.find((s) => s.nombre === formulario.servicio);

  const paso1Completo =
    formulario.nombre.trim().length >= 3 &&
    /^\p{L}+(?: \p{L}+)*$/u.test(formulario.nombre.trim()) &&
    /^09\d{8}$/.test(formulario.telefono);
  const paso2Completo = Boolean(formulario.servicio);
  const paso3Completo = Boolean(formulario.fecha && formulario.hora);
  const paso4Completo = Boolean(
    formulario.numeroComprobante.trim() &&
      formulario.banco.trim() &&
      formulario.fechaDeposito,
  );

  const pasosCompletados = [
    paso1Completo,
    paso2Completo,
    paso3Completo,
    paso4Completo,
  ].filter(Boolean).length;
  const porcentajeProgreso = (pasosCompletados / 4) * 100;

  const horariosDisponibles = HORARIOS.filter(
    (hora) => !horaYaPaso(formulario.fecha, hora),
  );

  const abrirFecha = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: fechaDesdeTexto(formulario.fecha) ?? new Date(),
        mode: 'date',
        minimumDate: fechaDesdeTexto(minimo) ?? new Date(),
        onChange: (_evento: DateTimePickerEvent, seleccionada?: Date) => {
          if (seleccionada) onCambiar('fecha', textoFecha(seleccionada));
        },
      });
      return;
    }
    onMostrarFecha(true);
  };

  const abrirFechaDeposito = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: fechaDesdeTexto(formulario.fechaDeposito) ?? fechaDesdeTexto(minimo) ?? new Date(),
        mode: 'date',
        maximumDate: new Date(),
        onChange: (_evento: DateTimePickerEvent, seleccionada?: Date) => {
          if (seleccionada) onCambiar('fechaDeposito', textoFecha(seleccionada));
        },
      });
      return;
    }
    onMostrarFechaDeposito(true);
  };

  return (
    <>
      <ImageBackground
        source={require('../../assets/img/facial-hidratante-relax.webp')}
        style={r.hero}
        imageStyle={r.heroImagen}
      >
        <LinearGradient
          colors={['rgba(58, 38, 32, 0.72)', 'rgba(84, 54, 45, 0.90)']}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={r.heroOverlay}
        >
          <View style={r.heroPill}>
            <Text style={r.heroPillTexto}>AURA STETIC SPA · RESERVA ONLINE</Text>
          </View>
          <Text style={r.heroScript}>Tu momento de bienestar</Text>
          <Text style={r.heroTitulo}>Agenda tu cita</Text>
          <Text style={r.heroSubtitulo}>
            Elige tu tratamiento, selecciona el horario ideal y registra tu comprobante en minutos.
          </Text>

          <View style={r.progresoContenedor}>
            <View style={r.progresoCabecera}>
              <Text style={r.progresoEtiqueta}>Progreso de tu reserva</Text>
              <Text style={r.progresoConteo}>{pasosCompletados} de 4 listos</Text>
            </View>
            <View style={r.progresoPista}>
              <View
                style={[r.progresoBarra, { width: `${porcentajeProgreso}%` }]}
              />
            </View>
          </View>
        </LinearGradient>
      </ImageBackground>

      {/* PASO 1: DATOS PERSONALES */}
      <View style={r.card} onLayout={(e) => onPosicionPaso(1, e.nativeEvent.layout.y)}>
        {destello(1)}
        <View style={r.cardCabecera}>
          <View style={r.pasoBadge}>
            <Text style={r.pasoBadgeTexto}>01</Text>
          </View>
          <View style={r.cardTitulos}>
            <Text style={r.cardTitulo}>Tus datos</Text>
            <Text style={r.cardSubtitulo}>Información para confirmar tu cita</Text>
          </View>
          {paso1Completo && (
            <View style={r.estadoListo}>
              <Text style={r.estadoListoTexto}>Listo</Text>
            </View>
          )}
        </View>

        <Text style={r.label}>Nombre completo</Text>
        <TextInput
          value={formulario.nombre}
          onChangeText={(valor) =>
            onCambiar('nombre', valor.replace(/[^\p{L} ]/gu, ''))
          }
          style={[
            r.input,
            formulario.nombre.trim().length >= 3 && r.inputValido,
          ]}
          placeholder="Ej. María José Alcívar"
          placeholderTextColor="#a3968c"
          autoCapitalize="words"
          maxLength={25}
        />

        <Text style={r.label}>Teléfono celular</Text>
        <TextInput
          value={formulario.telefono}
          onChangeText={(valor) =>
            onCambiar('telefono', valor.replace(/\D/g, '').slice(0, 10))
          }
          style={[
            r.input,
            /^09\d{8}$/.test(formulario.telefono) && r.inputValido,
          ]}
          placeholder="0990000000"
          placeholderTextColor="#a3968c"
          keyboardType="phone-pad"
          maxLength={10}
        />
      </View>

      {/* PASO 2: TRATAMIENTO */}
      <View style={r.card} onLayout={(e) => onPosicionPaso(2, e.nativeEvent.layout.y)}>
        {destello(2)}
        <View style={r.cardCabecera}>
          <View style={r.pasoBadge}>
            <Text style={r.pasoBadgeTexto}>02</Text>
          </View>
          <View style={r.cardTitulos}>
            <Text style={r.cardTitulo}>Tratamiento</Text>
            <Text style={r.cardSubtitulo}>Escoge el servicio que deseas realizarte</Text>
          </View>
          {paso2Completo && (
            <View style={r.estadoListo}>
              <Text style={r.estadoListoTexto}>Listo</Text>
            </View>
          )}
        </View>

        {servicioElegido ? (
          <View style={r.servicioSeleccionado}>
            <Image
              source={servicioElegido.imagen}
              style={r.servicioMiniatura}
              resizeMode="cover"
            />
            <View style={r.servicioInfo}>
              <View style={r.servicioTop}>
                <Text style={r.servicioCategoria}>
                  {servicioElegido.categoria.toUpperCase()}
                </Text>
                <Text style={r.servicioPrecio}>
                  {formatoPrecio.format(servicioElegido.precio)}
                </Text>
              </View>
              <Text style={r.servicioNombre}>{servicioElegido.nombre}</Text>
              <Text style={r.servicioDesc} numberOfLines={2}>
                {servicioElegido.descripcion}
              </Text>
              <Pressable
                style={({ pressed }) => [r.cambiarBtn, pressed && r.presionado]}
                onPress={() => onMostrarServicios(true)}
              >
                <Text style={r.cambiarBtnTexto}>Cambiar tratamiento</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <Pressable
            style={({ pressed }) => [r.selectorVacio, pressed && r.presionado]}
            onPress={() => onMostrarServicios(true)}
          >
            <View style={r.selectorVacioContenido}>
              <Text style={r.selectorVacioTitulo}>Elige un tratamiento</Text>
              <Text style={r.selectorVacioSub}>
                Faciales, corporales, cejas y pestañas
              </Text>
            </View>
            <View style={r.selectorFlechaCirculo}>
              <Text style={r.selectorFlecha}>›</Text>
            </View>
          </Pressable>
        )}
      </View>

      {/* PASO 3: FECHA Y HORA */}
      <View style={r.card} onLayout={(e) => onPosicionPaso(3, e.nativeEvent.layout.y)}>
        {destello(3)}
        <View style={r.cardCabecera}>
          <View style={r.pasoBadge}>
            <Text style={r.pasoBadgeTexto}>03</Text>
          </View>
          <View style={r.cardTitulos}>
            <Text style={r.cardTitulo}>Día y horario</Text>
            <Text style={r.cardSubtitulo}>Selecciona cuándo te gustaría asistir</Text>
          </View>
          {paso3Completo && (
            <View style={r.estadoListo}>
              <Text style={r.estadoListoTexto}>Listo</Text>
            </View>
          )}
        </View>

        <Text style={r.label}>Día preferido</Text>
        {Platform.OS === 'web' ? (
          <TextInput
            value={formulario.fecha}
            onChangeText={(valor) => onCambiar('fecha', valor)}
            style={[r.input, Boolean(formulario.fecha) && r.inputValido]}
            placeholder="AAAA-MM-DD"
            placeholderTextColor="#a3968c"
            autoCapitalize="none"
          />
        ) : (
          <Pressable
            style={[
              r.selectorInput,
              Boolean(formulario.fecha) && r.inputValido,
            ]}
            onPress={abrirFecha}
          >
            <Text
              style={formulario.fecha ? r.selectorTexto : r.selectorPlaceholder}
            >
              {formulario.fecha
                ? fechaBonita(formulario.fecha)
                : 'Seleccionar fecha en el calendario'}
            </Text>
            <Text style={r.selectorAccion}>
              {formulario.fecha ? 'Cambiar' : 'Elegir'}
            </Text>
          </Pressable>
        )}

        <Text style={r.label}>Horario disponible</Text>
        {!formulario.fecha ? (
          <View style={r.avisoHorario}>
            <Text style={r.avisoHorarioTexto}>
              Elige primero un día para ver los horarios disponibles.
            </Text>
          </View>
        ) : horariosDisponibles.length === 0 ? (
          <View style={r.avisoHorario}>
            <Text style={r.avisoHorarioTexto}>
              No quedan horarios disponibles para hoy. Prueba eligiendo otro día.
            </Text>
          </View>
        ) : (
          <View style={r.horariosGrid}>
            {horariosDisponibles.map((hora) => {
              const ocupada = horariosOcupados.includes(hora);
              const activa = formulario.hora === hora;
              return (
                <Pressable
                  key={hora}
                  disabled={ocupada}
                  onPress={() => onCambiar('hora', hora)}
                  style={({ pressed }) => [
                    r.horaChip,
                    activa && r.horaChipActiva,
                    ocupada && r.horaChipOcupada,
                    pressed && !ocupada && r.presionado,
                  ]}
                >
                  <Text
                    style={[
                      r.horaChipTexto,
                      activa && r.horaChipTextoActiva,
                      ocupada && r.horaChipTextoOcupada,
                    ]}
                  >
                    {horaBonita(hora)}
                  </Text>
                  {ocupada && <Text style={r.horaOcupadaEtiqueta}>Ocupada</Text>}
                </Pressable>
              );
            })}
          </View>
        )}

        {Platform.OS === 'web' && (
          <Text style={r.ayudaWeb}>
            Usa formato AAAA-MM-DD (por ejemplo 2026-12-15).
          </Text>
        )}
        {mostrarFecha && Platform.OS === 'ios' && (
          <DateTimePicker
            value={fechaDesdeTexto(formulario.fecha) ?? fechaDesdeTexto(minimo) ?? new Date()}
            mode="date"
            minimumDate={fechaDesdeTexto(minimo) ?? new Date()}
            display="spinner"
            onChange={(_evento, seleccionada) => {
              if (seleccionada) onCambiar('fecha', textoFecha(seleccionada));
              onMostrarFecha(false);
            }}
          />
        )}
      </View>

      {/* PASO 4: COMPROBANTE DE DEPÓSITO */}
      <View style={r.card} onLayout={(e) => onPosicionPaso(4, e.nativeEvent.layout.y)}>
        {destello(4)}
        <View style={r.cardCabecera}>
          <View style={r.pasoBadge}>
            <Text style={r.pasoBadgeTexto}>04</Text>
          </View>
          <View style={r.cardTitulos}>
            <Text style={r.cardTitulo}>Comprobante de depósito</Text>
            <Text style={r.cardSubtitulo}>Respalda tu reserva con los datos del pago</Text>
          </View>
          {paso4Completo && (
            <View style={r.estadoListo}>
              <Text style={r.estadoListoTexto}>Listo</Text>
            </View>
          )}
        </View>

        <Text style={r.label}>Banco</Text>
        <View style={r.bancosFila}>
          {BANCOS_ECUADOR.map((banco) => {
            const activo = formulario.banco === banco;
            return (
              <Pressable
                key={banco}
                onPress={() => onCambiar('banco', banco)}
                style={({ pressed }) => [
                  r.bancoCard,
                  activo && r.bancoCardActivo,
                  pressed && r.presionado,
                ]}
              >
                <View style={[r.bancoRadio, activo && r.bancoRadioActivo]}>
                  {activo && <View style={r.bancoRadioPunto} />}
                </View>
                <Text
                  style={[r.bancoTexto, activo && r.bancoTextoActivo]}
                  numberOfLines={2}
                >
                  {banco}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {formulario.banco === 'Banco Pichincha' && (
          <View style={r.datosCuenta}>
            <Text style={r.datosCuentaTitulo}>Datos para realizar el depósito</Text>
            <Text style={r.datosCuentaTexto}>Titular: Kelvin Peter Suarez Ortega</Text>
            <Text style={r.datosCuentaTexto}>N.º de cuenta: 2207261049</Text>
          </View>
        )}

        {formulario.banco === 'Banco de Guayaquil' && (
          <View style={r.datosCuenta}>
            <Text style={r.datosCuentaTitulo}>DATOS FICTICIOS - SOLO PARA PRUEBAS</Text>
            <Text style={r.datosCuentaTexto}>Titular: Maria Jose Sancan Suarez</Text>
            <Text style={r.datosCuentaTexto}>Cuenta ficticia: 0053926207</Text>
          </View>
        )}

        <View style={r.filaDoble}>
          <View style={r.columna}>
            <Text style={r.label}>N.º de comprobante</Text>
            <TextInput
              value={formulario.numeroComprobante}
              onChangeText={(valor) =>
                onCambiar('numeroComprobante', valor.replace(/\D/g, '').slice(0, 10))
              }
              style={[
                r.input,
                Boolean(formulario.numeroComprobante.trim()) && r.inputValido,
              ]}
              placeholder="Ej. 123456789"
              placeholderTextColor="#a3968c"
              keyboardType="number-pad"
              maxLength={10}
            />
          </View>
          <View style={r.columna}>
            <Text style={r.label}>Fecha del depósito</Text>
            <Pressable
              style={[
                r.selectorInput,
                Boolean(formulario.fechaDeposito) && r.inputValido,
              ]}
              onPress={abrirFechaDeposito}
            >
              <Text
                style={formulario.fechaDeposito ? r.selectorTexto : r.selectorPlaceholder}
                numberOfLines={1}
              >
                {formulario.fechaDeposito
                  ? fechaBonita(formulario.fechaDeposito)
                  : 'Seleccionar'}
              </Text>
            </Pressable>
          </View>
        </View>

        {mostrarFechaDeposito && Platform.OS === 'ios' && (
          <DateTimePicker
            value={fechaDesdeTexto(formulario.fechaDeposito) ?? new Date()}
            mode="date"
            maximumDate={new Date()}
            display="spinner"
            onChange={(_evento, seleccionada) => {
              if (seleccionada) onCambiar('fechaDeposito', textoFecha(seleccionada));
              onMostrarFechaDeposito(false);
            }}
          />
        )}
      </View>

      {/* NOTAS OPCIONALES */}
      <View style={r.card} onLayout={(e) => onPosicionPaso(5, e.nativeEvent.layout.y)}>
        {destello(5)}
        <View style={r.notasCabecera}>
          <Text style={r.cardTitulo}>Notas adicionales</Text>
          <Text style={r.opcionalTag}>Opcional</Text>
        </View>
        <Text style={r.cardSubtitulo}>
          Cuéntanos si tienes alergias, sensibilidad en la piel o alguna preferencia.
        </Text>
        <TextInput
          value={formulario.notas}
          onChangeText={(valor) => onCambiar('notas', valor.slice(0, 200))}
          style={[r.input, r.textarea]}
          placeholder="Ej. Es mi primera vez, tengo piel sensible…"
          placeholderTextColor="#a3968c"
          multiline
          maxLength={200}
          textAlignVertical="top"
        />
        <Text style={r.contador}>{formulario.notas.length}/200</Text>
      </View>

      {/* RESUMEN Y ENVÍO */}
      <View style={r.resumenCard}>
        <View style={r.resumenTop}>
          <Text style={r.resumenEtiqueta}>RESUMEN DE TU SOLICITUD</Text>
          {servicioElegido && (
            <Text style={r.resumenPrecio}>
              {formatoPrecio.format(servicioElegido.precio)}
            </Text>
          )}
        </View>

        <View style={r.resumenCaja}>
          <Text style={r.resumenTexto}>
            {formulario.nombre || formulario.servicio
              ? resumen
              : 'A medida que completes los pasos verás aquí el resumen listo para confirmar.'}
          </Text>
        </View>

        <Pressable
          style={({ pressed }) => [
            r.botonContenedor,
            guardando && styles.botonDeshabilitado,
            pressed && r.presionado,
          ]}
          onPress={onEnviar}
          disabled={guardando}
        >
          <LinearGradient
            colors={['#9e6e5c', '#7c4f42']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={r.botonGradiente}
          >
            <Text style={r.botonTexto}>
              {guardando ? 'Guardando tu reserva…' : 'Generar reserva'}
            </Text>
          </LinearGradient>
        </Pressable>

        <Text style={r.ubicacion}>
          Portoviejo · Ciudadela El Maestro · Manabí
        </Text>
      </View>

      {/* MODAL DE TRATAMIENTOS */}
      <Modal
        visible={mostrarServicios}
        transparent
        animationType="slide"
        onRequestClose={() => onMostrarServicios(false)}
      >
        <Pressable
          style={styles.modalCapa}
          onPress={() => onMostrarServicios(false)}
        >
          <View style={styles.modalLista}>
            <View style={styles.modalCabecera}>
              <Text style={styles.modalTitulo}>Elige un tratamiento</Text>
              <Pressable onPress={() => onMostrarServicios(false)}>
                <Text style={styles.modalCerrar}>Cerrar</Text>
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={r.modalScroll}>
              {servicios.map((servicio) => {
                const activo = formulario.servicio === servicio.nombre;
                return (
                  <Pressable
                    key={servicio.nombre}
                    style={[r.modalServicioItem, activo && r.modalServicioActivo]}
                    onPress={() => {
                      onCambiar('servicio', servicio.nombre);
                      onMostrarServicios(false);
                    }}
                  >
                    <Image
                      source={servicio.imagen}
                      style={r.modalServicioImagen}
                      resizeMode="cover"
                    />
                    <View style={r.modalServicioContenido}>
                      <View style={r.modalServicioTop}>
                        <Text style={r.modalServicioCat}>
                          {servicio.categoria.toUpperCase()}
                        </Text>
                        <Text style={r.modalServicioPrecio}>
                          {formatoPrecio.format(servicio.precio)}
                        </Text>
                      </View>
                      <Text
                        style={[
                          r.modalServicioNombre,
                          activo && r.modalServicioNombreActivo,
                        ]}
                      >
                        {servicio.nombre}
                      </Text>
                      <Text style={r.modalServicioDesc} numberOfLines={2}>
                        {servicio.descripcion}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>

      <Modal
        visible={mostrarHora}
        transparent
        animationType="slide"
        onRequestClose={() => onMostrarHora(false)}
      >
        <Pressable
          style={styles.modalCapa}
          onPress={() => onMostrarHora(false)}
        >
          <View style={styles.modalLista}>
            <View style={styles.modalCabecera}>
              <Text style={styles.modalTitulo}>Elige una hora disponible</Text>
              <Pressable onPress={() => onMostrarHora(false)}>
                <Text style={styles.modalCerrar}>Cerrar</Text>
              </Pressable>
            </View>
            <ScrollView>
              {horariosDisponibles.map((hora) => {
                const ocupada = horariosOcupados.includes(hora);
                return (
                  <Pressable
                    key={hora}
                    disabled={ocupada}
                    style={[
                      styles.opcion,
                      formulario.hora === hora && styles.opcionActiva,
                      ocupada && styles.botonDeshabilitado,
                    ]}
                    onPress={() => {
                      onCambiar('hora', hora);
                      onMostrarHora(false);
                    }}
                  >
                    <Text
                      style={[
                        styles.opcionTexto,
                        formulario.hora === hora && styles.opcionTextoActiva,
                        ocupada && styles.placeholder,
                      ]}
                    >
                      {horaBonita(hora)}{ocupada ? ' · Ocupada' : ''}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>

      <Modal
        visible={mostrarBancos}
        transparent
        animationType="slide"
        onRequestClose={() => onMostrarBancos(false)}
      >
        <Pressable
          style={styles.modalCapa}
          onPress={() => onMostrarBancos(false)}
        >
          <View style={styles.modalLista}>
            <View style={styles.modalCabecera}>
              <Text style={styles.modalTitulo}>Elige el banco</Text>
              <Pressable onPress={() => onMostrarBancos(false)}>
                <Text style={styles.modalCerrar}>Cerrar</Text>
              </Pressable>
            </View>
            <ScrollView>
              {BANCOS_ECUADOR.map((banco) => (
                <Pressable
                  key={banco}
                  style={[
                    styles.opcion,
                    formulario.banco === banco && styles.opcionActiva,
                  ]}
                  onPress={() => {
                    onCambiar('banco', banco);
                    onMostrarBancos(false);
                  }}
                >
                  <Text
                    style={[
                      styles.opcionTexto,
                      formulario.banco === banco && styles.opcionTextoActiva,
                    ]}
                  >
                    {banco}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

const r = StyleSheet.create({
  hero: {
    borderRadius: 22,
    marginBottom: 16,
    overflow: 'hidden',
    shadowColor: '#5c4037',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 16,
    elevation: 4,
  },
  heroImagen: {
    borderRadius: 22,
  },
  heroOverlay: {
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 24,
  },
  heroPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderColor: 'rgba(255, 255, 255, 0.28)',
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  heroPillTexto: {
    color: '#f8ece4',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.4,
  },
  heroScript: {
    color: '#eccfc0',
    fontFamily: Platform.select({ ios: 'Georgia', default: 'serif' }),
    fontSize: 17,
    fontStyle: 'italic',
    marginTop: 14,
  },
  heroTitulo: {
    color: '#ffffff',
    fontFamily: Platform.select({ ios: 'Georgia', default: 'serif' }),
    fontSize: 30,
    fontWeight: '700',
    marginTop: 4,
    textAlign: 'center',
  },
  heroSubtitulo: {
    color: 'rgba(255, 248, 243, 0.88)',
    fontSize: 13,
    lineHeight: 20,
    marginTop: 8,
    textAlign: 'center',
  },
  progresoContenedor: {
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderRadius: 14,
    marginTop: 18,
    padding: 12,
    width: '100%',
  },
  progresoCabecera: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  progresoEtiqueta: {
    color: '#f5e6dc',
    fontSize: 12,
    fontWeight: '600',
  },
  progresoConteo: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  progresoPista: {
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    borderRadius: 999,
    height: 6,
    overflow: 'hidden',
  },
  progresoBarra: {
    backgroundColor: '#f3d1be',
    borderRadius: 999,
    height: '100%',
  },
  card: {
    backgroundColor: '#ffffff',
    borderColor: '#efe5dc',
    borderRadius: 20,
    borderWidth: 1,
    marginBottom: 14,
    padding: 18,
    shadowColor: '#5c4037',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 14,
    elevation: 2,
  },
  destello: {
    backgroundColor: 'rgba(214, 69, 69, 0.14)',
    borderColor: '#d64545',
    borderRadius: 20,
    borderWidth: 2,
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  cardCabecera: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
    marginBottom: 6,
  },
  pasoBadge: {
    alignItems: 'center',
    backgroundColor: '#f4e8de',
    borderRadius: 12,
    height: 38,
    justifyContent: 'center',
    width: 38,
  },
  pasoBadgeTexto: {
    color: '#8a5d50',
    fontFamily: Platform.select({ ios: 'Georgia', default: 'serif' }),
    fontSize: 15,
    fontWeight: '700',
  },
  cardTitulos: {
    flex: 1,
  },
  cardTitulo: {
    color: '#5e4038',
    fontFamily: Platform.select({ ios: 'Georgia', default: 'serif' }),
    fontSize: 19,
    fontWeight: '700',
  },
  cardSubtitulo: {
    color: '#8e7f77',
    fontSize: 12,
    lineHeight: 17,
    marginTop: 2,
  },
  estadoListo: {
    backgroundColor: '#ebf3ea',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  estadoListoTexto: {
    color: '#3f6e3a',
    fontSize: 11,
    fontWeight: '700',
  },
  label: {
    color: '#5e4038',
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 7,
    marginTop: 14,
  },
  input: {
    backgroundColor: '#fcf9f6',
    borderColor: '#e4d7cc',
    borderRadius: 12,
    borderWidth: 1,
    color: '#46372f',
    fontSize: 15,
    minHeight: 50,
    paddingHorizontal: 14,
  },
  inputValido: {
    borderColor: '#b99382',
  },
  selectorInput: {
    alignItems: 'center',
    backgroundColor: '#fcf9f6',
    borderColor: '#e4d7cc',
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 50,
    paddingHorizontal: 14,
  },
  selectorTexto: {
    color: '#46372f',
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
  },
  selectorPlaceholder: {
    color: '#a3968c',
    flex: 1,
    fontSize: 14,
  },
  selectorAccion: {
    color: '#8a5d50',
    fontSize: 13,
    fontWeight: '700',
    marginLeft: 8,
  },
  selectorVacio: {
    alignItems: 'center',
    backgroundColor: '#fbf6f1',
    borderColor: '#dcc7b7',
    borderRadius: 16,
    borderStyle: 'dashed',
    borderWidth: 1.5,
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
    padding: 16,
  },
  selectorVacioContenido: {
    flex: 1,
  },
  selectorVacioTitulo: {
    color: '#5e4038',
    fontSize: 15,
    fontWeight: '700',
  },
  selectorVacioSub: {
    color: '#8e7f77',
    fontSize: 12,
    marginTop: 3,
  },
  selectorFlechaCirculo: {
    alignItems: 'center',
    backgroundColor: '#8a5d50',
    borderRadius: 16,
    height: 32,
    justifyContent: 'center',
    marginLeft: 12,
    width: 32,
  },
  selectorFlecha: {
    color: '#ffffff',
    fontSize: 20,
    fontWeight: '700',
    lineHeight: 22,
  },
  servicioSeleccionado: {
    backgroundColor: '#fbf6f1',
    borderColor: '#e7d7ca',
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 12,
    marginTop: 12,
    overflow: 'hidden',
    padding: 10,
  },
  servicioMiniatura: {
    borderRadius: 12,
    height: 98,
    width: 90,
  },
  servicioInfo: {
    flex: 1,
    justifyContent: 'space-between',
  },
  servicioTop: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  servicioCategoria: {
    color: '#b48a78',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  servicioPrecio: {
    color: '#8a5d50',
    fontSize: 15,
    fontWeight: '800',
  },
  servicioNombre: {
    color: '#5e4038',
    fontSize: 15,
    fontWeight: '700',
    marginTop: 2,
  },
  servicioDesc: {
    color: '#7a6c64',
    fontSize: 12,
    lineHeight: 16,
    marginTop: 2,
  },
  cambiarBtn: {
    alignSelf: 'flex-start',
    marginTop: 6,
    paddingVertical: 2,
  },
  cambiarBtnTexto: {
    color: '#8a5d50',
    fontSize: 12,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
  avisoHorario: {
    backgroundColor: '#fbf6f1',
    borderRadius: 12,
    padding: 14,
  },
  avisoHorarioTexto: {
    color: '#8e7f77',
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  horariosGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  horaChip: {
    alignItems: 'center',
    backgroundColor: '#fcf9f6',
    borderColor: '#e4d7cc',
    borderRadius: 12,
    borderWidth: 1,
    minWidth: '30.5%',
    flexGrow: 1,
    paddingHorizontal: 8,
    paddingVertical: 11,
  },
  horaChipActiva: {
    backgroundColor: '#8a5d50',
    borderColor: '#8a5d50',
    shadowColor: '#5c4037',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.18,
    shadowRadius: 6,
    elevation: 2,
  },
  horaChipOcupada: {
    backgroundColor: '#f3ece6',
    borderColor: '#ebe2da',
    opacity: 0.65,
  },
  horaChipTexto: {
    color: '#5e4038',
    fontSize: 13,
    fontWeight: '700',
  },
  horaChipTextoActiva: {
    color: '#ffffff',
  },
  horaChipTextoOcupada: {
    color: '#9a8d82',
    textDecorationLine: 'line-through',
  },
  horaOcupadaEtiqueta: {
    color: '#a3968c',
    fontSize: 10,
    marginTop: 2,
  },
  ayudaWeb: {
    color: '#94877f',
    fontSize: 12,
    marginTop: 8,
  },
  bancosFila: {
    flexDirection: 'row',
    gap: 10,
  },
  datosCuenta: {
    backgroundColor: '#fbf6f1',
    borderRadius: 12,
    marginTop: 12,
    padding: 14,
  },
  datosCuentaTitulo: {
    color: '#5e4038',
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 6,
  },
  datosCuentaTexto: {
    color: '#7a6c64',
    fontSize: 13,
    lineHeight: 19,
  },
  bancoCard: {
    alignItems: 'center',
    backgroundColor: '#fcf9f6',
    borderColor: '#e4d7cc',
    borderRadius: 12,
    borderWidth: 1,
    flex: 1,
    flexDirection: 'row',
    gap: 8,
    minHeight: 52,
    paddingHorizontal: 11,
    paddingVertical: 10,
  },
  bancoCardActivo: {
    backgroundColor: '#f7ece3',
    borderColor: '#8a5d50',
  },
  bancoRadio: {
    alignItems: 'center',
    borderColor: '#cbbab0',
    borderRadius: 9,
    borderWidth: 1.5,
    height: 18,
    justifyContent: 'center',
    width: 18,
  },
  bancoRadioActivo: {
    borderColor: '#8a5d50',
  },
  bancoRadioPunto: {
    backgroundColor: '#8a5d50',
    borderRadius: 5,
    height: 10,
    width: 10,
  },
  bancoTexto: {
    color: '#5e4038',
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
  },
  bancoTextoActivo: {
    fontWeight: '700',
  },
  filaDoble: {
    flexDirection: 'row',
    gap: 10,
  },
  columna: {
    flex: 1,
  },
  notasCabecera: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  opcionalTag: {
    backgroundColor: '#f4ece5',
    borderRadius: 999,
    color: '#8e7f77',
    fontSize: 11,
    fontWeight: '600',
    overflow: 'hidden',
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  textarea: {
    height: 92,
    marginTop: 12,
    paddingTop: 12,
  },
  contador: {
    color: '#9a8d82',
    fontSize: 11,
    marginTop: 6,
    textAlign: 'right',
  },
  resumenCard: {
    backgroundColor: '#ffffff',
    borderColor: '#e6d6c9',
    borderRadius: 22,
    borderWidth: 1,
    marginBottom: 8,
    padding: 18,
    shadowColor: '#5c4037',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 3,
  },
  resumenTop: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  resumenEtiqueta: {
    color: '#8a5d50',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  resumenPrecio: {
    color: '#5e4038',
    fontFamily: Platform.select({ ios: 'Georgia', default: 'serif' }),
    fontSize: 18,
    fontWeight: '700',
  },
  resumenCaja: {
    backgroundColor: '#fbf6f1',
    borderLeftColor: '#b48a78',
    borderLeftWidth: 3,
    borderRadius: 12,
    padding: 14,
  },
  resumenTexto: {
    color: '#68574f',
    fontSize: 13,
    lineHeight: 20,
  },
  botonContenedor: {
    borderRadius: 14,
    marginTop: 16,
    shadowColor: '#5c4037',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 12,
    elevation: 4,
  },
  botonGradiente: {
    alignItems: 'center',
    borderRadius: 14,
    justifyContent: 'center',
    minHeight: 54,
    paddingHorizontal: 16,
  },
  botonTexto: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  ubicacion: {
    color: '#9a8d82',
    fontSize: 12,
    marginTop: 14,
    textAlign: 'center',
  },
  presionado: {
    opacity: 0.84,
  },
  modalScroll: {
    paddingBottom: 12,
  },
  modalServicioItem: {
    borderBottomColor: '#f1ebe6',
    borderBottomWidth: 1,
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  modalServicioActivo: {
    backgroundColor: '#f7eee7',
  },
  modalServicioImagen: {
    borderRadius: 10,
    height: 68,
    width: 68,
  },
  modalServicioContenido: {
    flex: 1,
    justifyContent: 'center',
  },
  modalServicioTop: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  modalServicioCat: {
    color: '#b48a78',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  modalServicioPrecio: {
    color: '#8a5d50',
    fontSize: 14,
    fontWeight: '700',
  },
  modalServicioNombre: {
    color: '#554740',
    fontSize: 15,
    fontWeight: '700',
    marginTop: 2,
  },
  modalServicioNombreActivo: {
    color: '#8a5d50',
  },
  modalServicioDesc: {
    color: '#8e7f77',
    fontSize: 12,
    lineHeight: 16,
    marginTop: 3,
  },
});

