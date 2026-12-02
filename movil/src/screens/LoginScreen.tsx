import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import {
  ImageBackground,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

type Props = {
  onIniciarSesion: (
    rol: 'cliente' | 'administrador',
    usuario: string,
    contraseña: string,
  ) => boolean;
  onCancelar: () => void;
};

export function LoginScreen({ onIniciarSesion, onCancelar }: Props) {
  const [rol, setRol] = useState<'cliente' | 'administrador'>('cliente');
  const [usuario, setUsuario] = useState('');
  const [contraseña, setContraseña] = useState('');
  const [error, setError] = useState('');

  const telefonoValido = rol === 'cliente' && /^0\d{9}$/.test(usuario.trim());

  const iniciarSesion = () => {
    if (!onIniciarSesion(rol, usuario.trim(), contraseña)) {
      setError(
        rol === 'administrador'
          ? 'Usuario o contraseña incorrectos.'
          : 'El teléfono debe tener 10 dígitos y coincidir con una reserva.',
      );
      return;
    }
    setError('');
  };

  return (
    <View style={styles.contenedor}>
      <ImageBackground
        source={require('../../assets/img/facial-renueva-tu-luminosidad.webp')}
        style={styles.hero}
        imageStyle={styles.heroImagen}
      >
        <LinearGradient
          colors={['rgba(58, 38, 32, 0.72)', 'rgba(84, 54, 45, 0.90)']}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={styles.heroOverlay}
        >
          <View style={styles.heroPill}>
            <Text style={styles.heroPillTexto}>AURA STETIC SPA · CITAS</Text>
          </View>
          <Text style={styles.heroScript}>Tu espacio personal</Text>
          <Text style={styles.heroTitulo}>
            {rol === 'cliente' ? 'Consulta tu cita' : 'Panel administrativo'}
          </Text>
          <Text style={styles.heroSubtitulo}>
            {rol === 'cliente'
              ? 'Revisa el estado y horario de tus reservas con tu número de teléfono.'
              : 'Gestiona la agenda, confirma solicitudes y verifica comprobantes.'}
          </Text>
        </LinearGradient>
      </ImageBackground>

      <View style={styles.card}>
        <Text style={styles.rolesEtiqueta}>TIPO DE ACCESO</Text>
        <View style={styles.roles}>
          <Pressable
            style={({ pressed }) => [
              styles.rol,
              rol === 'cliente' && styles.rolActivo,
              pressed && styles.presionado,
            ]}
            onPress={() => {
              setRol('cliente');
              setError('');
            }}
          >
            <Text style={[styles.rolTexto, rol === 'cliente' && styles.rolTextoActivo]}>
              Soy cliente
            </Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [
              styles.rol,
              rol === 'administrador' && styles.rolActivo,
              pressed && styles.presionado,
            ]}
            onPress={() => {
              setRol('administrador');
              setError('');
            }}
          >
            <Text
              style={[
                styles.rolTexto,
                rol === 'administrador' && styles.rolTextoActivo,
              ]}
            >
              Administrador
            </Text>
          </Pressable>
        </View>

        <Text style={styles.etiqueta}>
          {rol === 'cliente' ? 'Teléfono registrado' : 'Usuario'}
        </Text>
        <TextInput
          value={usuario}
          onChangeText={(valor) =>
            setUsuario(
              rol === 'cliente'
                ? valor.replace(/\D/g, '').slice(0, 10)
                : valor,
            )
          }
          placeholder={rol === 'cliente' ? '0990000000' : 'Escribe tu usuario'}
          placeholderTextColor="#a3968c"
          autoCapitalize="none"
          keyboardType={rol === 'cliente' ? 'phone-pad' : 'default'}
          style={[styles.input, telefonoValido && styles.inputValido]}
        />

        {rol === 'administrador' ? (
          <>
            <Text style={styles.etiqueta}>Contraseña</Text>
            <TextInput
              value={contraseña}
              onChangeText={setContraseña}
              placeholder="Escribe tu contraseña"
              placeholderTextColor="#a3968c"
              secureTextEntry
              style={styles.input}
            />
          </>
        ) : null}

        {error ? (
          <View style={styles.errorCaja}>
            <Text style={styles.error}>{error}</Text>
          </View>
        ) : null}

        <Pressable
          accessibilityRole="button"
          style={({ pressed }) => [styles.botonContenedor, pressed && styles.presionado]}
          onPress={iniciarSesion}
        >
          <LinearGradient
            colors={['#9e6e5c', '#7c4f42']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.boton}
          >
            <Text style={styles.botonTexto}>
              {rol === 'cliente' ? 'Ver mis citas' : 'Iniciar sesión'}
            </Text>
          </LinearGradient>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          style={({ pressed }) => [styles.botonSecundario, pressed && styles.presionado]}
          onPress={onCancelar}
        >
          <Text style={styles.botonSecundarioTexto}>Volver al catálogo</Text>
        </Pressable>

        {rol === 'administrador' ? (
          <View style={styles.demoCaja}>
            <Text style={styles.demoTitulo}>CREDENCIALES DEMO</Text>
            <Text style={styles.demo}>
              Usuario: admin · Contraseña: aura2026
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    paddingTop: 4,
  },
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
    fontSize: 28,
    fontWeight: '700',
    marginTop: 4,
    textAlign: 'center',
  },
  heroSubtitulo: {
    color: 'rgba(255, 248, 243, 0.88)',
    fontSize: 13,
    lineHeight: 19,
    marginTop: 8,
    textAlign: 'center',
  },
  card: {
    backgroundColor: '#ffffff',
    borderColor: '#efe5dc',
    borderRadius: 22,
    borderWidth: 1,
    padding: 20,
    shadowColor: '#5c4037',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 18,
    elevation: 3,
  },
  rolesEtiqueta: {
    color: '#8e7f77',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
    marginBottom: 8,
  },
  roles: {
    backgroundColor: '#f5ede6',
    borderColor: '#eadfd6',
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 6,
    marginBottom: 8,
    padding: 4,
  },
  rol: {
    alignItems: 'center',
    borderRadius: 10,
    flex: 1,
    paddingVertical: 11,
  },
  rolActivo: {
    backgroundColor: '#8a5d50',
    shadowColor: '#5c4037',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.18,
    shadowRadius: 6,
    elevation: 2,
  },
  rolTexto: { color: '#75665f', fontSize: 13, fontWeight: '700' },
  rolTextoActivo: { color: '#ffffff' },
  etiqueta: {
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
  errorCaja: {
    backgroundColor: '#fdf0ef',
    borderLeftColor: '#b5413b',
    borderLeftWidth: 3,
    borderRadius: 10,
    marginTop: 14,
    padding: 12,
  },
  error: {
    color: '#b5413b',
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
  botonContenedor: {
    borderRadius: 14,
    marginTop: 18,
    shadowColor: '#5c4037',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 12,
    elevation: 4,
  },
  boton: {
    alignItems: 'center',
    borderRadius: 14,
    justifyContent: 'center',
    minHeight: 52,
    paddingHorizontal: 16,
  },
  botonTexto: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  botonSecundario: {
    alignItems: 'center',
    backgroundColor: '#fbf6f1',
    borderColor: '#e4d7cc',
    borderRadius: 14,
    borderWidth: 1,
    justifyContent: 'center',
    marginTop: 10,
    minHeight: 48,
  },
  botonSecundarioTexto: {
    color: '#8a5d50',
    fontSize: 14,
    fontWeight: '700',
  },
  presionado: { opacity: 0.84 },
  demoCaja: {
    alignItems: 'center',
    backgroundColor: '#fbf6f1',
    borderColor: '#eadfd6',
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  demoTitulo: {
    color: '#b48a78',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 2,
  },
  demo: {
    color: '#75665f',
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
});
