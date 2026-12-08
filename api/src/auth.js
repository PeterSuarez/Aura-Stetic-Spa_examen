const { createHash, randomBytes, timingSafeEqual } = require('node:crypto');

const sesiones = new Map();
const intentos = new Map();
const DURACION_SESION = 8 * 60 * 60 * 1000;
const VENTANA_INTENTOS = 15 * 60 * 1000;
const MAX_INTENTOS = 10;

function iguales(a, b) {
  const hash = (valor) => createHash('sha256').update(valor).digest();
  return timingSafeEqual(hash(a), hash(b));
}

function limpiar(mapa, ahora) {
  for (const [clave, valor] of mapa) {
    if (valor.expira <= ahora) mapa.delete(clave);
  }
}

function iniciarSesion(req, res) {
  res.set('Cache-Control', 'no-store');
  const usuarioConfigurado = process.env.ADMIN_USERNAME;
  const contraseñaConfigurada = process.env.ADMIN_PASSWORD;
  if (!usuarioConfigurado || !contraseñaConfigurada || contraseñaConfigurada.length < 16) {
    return res.status(503).json({ errores: ['Acceso de administrador no configurado.'] });
  }

  const ahora = Date.now();
  limpiar(intentos, ahora);
  limpiar(sesiones, ahora);
  const ip = req.ip;
  const intento = intentos.get(ip) || { cantidad: 0, expira: ahora + VENTANA_INTENTOS };
  if (intento.cantidad >= MAX_INTENTOS) {
    return res.status(429).json({ errores: ['Demasiados intentos. Intenta de nuevo más tarde.'] });
  }
  intento.cantidad++;
  intentos.set(ip, intento);

  const { usuario, contraseña } = req.body || {};
  if (typeof usuario !== 'string' || typeof contraseña !== 'string'
      || usuario.length > 256 || contraseña.length > 256
      || !iguales(usuario, usuarioConfigurado) || !iguales(contraseña, contraseñaConfigurada)) {
    return res.status(401).json({ errores: ['Usuario o contraseña incorrectos.'] });
  }

  intentos.delete(ip);
  const token = randomBytes(32).toString('base64url');
  sesiones.set(token, { expira: ahora + DURACION_SESION });
  return res.json({ token });
}

function tokenDe(req) {
  const coincidencia = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.get('Authorization') || '');
  return coincidencia ? coincidencia[1] : '';
}

function exigirAdministrador(req, res, next) {
  res.set('Cache-Control', 'no-store');
  const token = tokenDe(req);
  const sesion = sesiones.get(token);
  if (!sesion || sesion.expira <= Date.now()) {
    if (sesion) sesiones.delete(token);
    return res.status(401).json({ errores: ['Inicia sesión como administrador.'] });
  }
  next();
}

function cerrarSesion(req, res) {
  sesiones.delete(tokenDe(req));
  res.status(204).end();
}

module.exports = { iniciarSesion, exigirAdministrador, cerrarSesion };
