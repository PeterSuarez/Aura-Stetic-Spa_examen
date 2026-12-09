const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');

process.env.ADMIN_USERNAME = 'test-admin';
process.env.ADMIN_PASSWORD = 'test-password-123456';

const db = require('../src/db');
db.iniciar(':memory:');

const app = require('../src/app');

let servidor;
let url;
let urlServicios;
let idReserva;
let token;

before(async () => {
  servidor = app.listen(0, '127.0.0.1');
  await once(servidor, 'listening');
  url = `http://127.0.0.1:${servidor.address().port}/api/reservas`;
  urlServicios = `http://127.0.0.1:${servidor.address().port}/api/servicios`;
  const respuesta = await fetch(url.replace('/reservas', '/admin/sesion'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ usuario: 'test-admin', contraseña: 'test-password-123456' }),
  });
  assert.equal(respuesta.status, 200);
  token = (await respuesta.json()).token;
});

after(async () => {
  if (servidor?.listening) {
    await new Promise((resolver) => servidor.close(resolver));
  }

  db.cerrar();
});

const enviar = (datos) =>
  fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(datos),
  });

test('POST crea una reserva y responde 201', async () => {
  const respuesta = await enviar({
    nombre: 'Ana Pérez',
    telefono: '0991234567',
    servicio: 'Limpieza básica',
    fecha: '2099-12-31',
    hora: '14:00',
    notas: 'Prueba de integración',
    numeroComprobante: '123456789',
    banco: 'Banco Pichincha',
    fechaDeposito: '2099-12-30',
  });

  assert.equal(respuesta.status, 201);

  const reserva = await respuesta.json();
  assert.equal(reserva.nombre, 'Ana Pérez');
  assert.equal(reserva.numeroComprobante, '123456789');
  assert.equal(reserva.banco, 'Banco Pichincha');
  assert.equal(reserva.fechaDeposito, '2099-12-30');
  idReserva = reserva.id;
});

test('GET devuelve las reservas guardadas', async () => {
  const respuesta = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(respuesta.status, 200);

  const reservas = await respuesta.json();
  assert.equal(reservas.length, 1);
  assert.equal(reservas[0].id, idReserva);
});

test('GET /api/servicios devuelve el tarifario', async () => {
  const respuesta = await fetch(urlServicios);
  assert.equal(respuesta.status, 200);
  assert.equal(respuesta.headers.get('cache-control'), 'no-store');
  const servicios = await respuesta.json();
  assert.ok(Array.isArray(servicios));
  assert.ok(servicios.length > 0);
  const limpieza = servicios.find((servicio) => servicio.nombre === 'Limpieza básica');
  assert.equal(limpieza.precio, 25);
});

test('PUT /api/servicios/:nombre/precio actualiza el precio con sesión admin', async () => {
  const nombreServicio = encodeURIComponent('Limpieza básica');
  const respuesta = await fetch(`${urlServicios}/${nombreServicio}/precio`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ precio: 33 }),
  });
  assert.equal(respuesta.status, 200);

  const servicios = await (await fetch(urlServicios)).json();
  const limpieza = servicios.find((servicio) => servicio.nombre === 'Limpieza básica');
  assert.equal(limpieza.precio, 33);
});

test('cada reserva conserva el precio vigente y rechaza precios desactualizados', async () => {
  const datos = {
    nombre: 'Ana Pérez',
    telefono: '0991234567',
    servicio: 'Tratamiento despigmentante',
    fecha: '2099-12-30',
    hora: '08:00',
    numeroComprobante: '123456789',
    banco: 'Banco Pichincha',
    fechaDeposito: '2099-12-29',
    precioEsperado: 40,
    precio: 1,
  };
  const primera = await enviar(datos);
  assert.equal(primera.status, 201);
  const reservaAnterior = await primera.json();
  assert.equal(reservaAnterior.precio, 40);

  const cambiar = await fetch(`${urlServicios}/${encodeURIComponent(datos.servicio)}/precio`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ precio: 45.50 }),
  });
  assert.equal(cambiar.status, 200);

  const desactualizada = await enviar({ ...datos, hora: '09:00' });
  assert.equal(desactualizada.status, 409);
  assert.equal((await desactualizada.json()).codigo, 'PRECIO_CAMBIO');
  const segunda = await enviar({ ...datos, hora: '09:00', precioEsperado: 45.50 });
  assert.equal(segunda.status, 201);
  const reservaNueva = await segunda.json();
  assert.equal(reservaNueva.precio, 45.50);

  const admin = await (await fetch(url, { headers: { Authorization: `Bearer ${token}` } })).json();
  const cliente = await (await fetch(`${url}/consulta`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ telefono: datos.telefono }),
  })).json();
  for (const reservas of [admin, cliente]) {
    assert.equal(reservas.find((r) => r.id === reservaAnterior.id).precio, 40);
    assert.equal(reservas.find((r) => r.id === reservaNueva.id).precio, 45.50);
  }
  for (const reserva of [reservaAnterior, reservaNueva]) {
    assert.equal((await fetch(`${url}/${reserva.id}`, {
      method: 'DELETE', headers: { Authorization: `Bearer ${token}` },
    })).status, 204);
  }
});

test('rechaza reservar un tratamiento inexistente', async () => {
  const respuesta = await enviar({
    nombre: 'Ana Pérez', telefono: '0991234567', servicio: 'Inexistente',
    fecha: '2099-12-30', hora: '10:00', numeroComprobante: '123',
    banco: 'Banco Pichincha', fechaDeposito: '2099-12-29',
  });
  assert.equal(respuesta.status, 400);
});

test('el administrador puede deshabilitar y habilitar tratamientos sin alterar citas existentes', async () => {
  const nombre = 'Limpieza básica';
  const ruta = `${urlServicios}/${encodeURIComponent(nombre)}/disponibilidad`;
  const cambiar = (activo, autenticado = true) => fetch(ruta, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      ...(autenticado ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ activo }),
  });
  assert.equal((await cambiar(false, false)).status, 401);
  assert.equal((await cambiar('false')).status, 400);
  assert.equal((await cambiar(false)).status, 200);
  let servicios = await (await fetch(urlServicios)).json();
  assert.equal(servicios.find((servicio) => servicio.nombre === nombre).activo, false);
  const existente = await (await fetch(url, { headers: { Authorization: `Bearer ${token}` } })).json();
  assert.equal(existente.find((reserva) => reserva.id === idReserva).precio, 25);
  const datos = {
    nombre: 'Ana Pérez', telefono: '0991234567', servicio: nombre,
    fecha: '2099-12-30', hora: '10:00', numeroComprobante: '123',
    banco: 'Banco Pichincha', fechaDeposito: '2099-12-29',
  };
  const rechazada = await enviar(datos);
  assert.equal(rechazada.status, 400);
  assert.equal((await rechazada.json()).codigo, 'SERVICIO_NO_ENCONTRADO');
  assert.equal((await cambiar(true)).status, 200);
  servicios = await (await fetch(urlServicios)).json();
  assert.equal(servicios.find((servicio) => servicio.nombre === nombre).activo, true);
  const creada = await enviar(datos);
  assert.equal(creada.status, 201);
  assert.equal((await creada.json()).precio, 33);
  const reservas = await (await fetch(url, { headers: { Authorization: `Bearer ${token}` } })).json();
  const nueva = reservas.find((reserva) => reserva.fecha === datos.fecha && reserva.hora === datos.hora);
  assert.equal((await fetch(`${url}/${nueva.id}`, {
    method: 'DELETE', headers: { Authorization: `Bearer ${token}` },
  })).status, 204);
  const inexistente = await fetch(`${urlServicios}/Inexistente/disponibilidad`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ activo: true }),
  });
  assert.equal(inexistente.status, 404);
});

test('las operaciones administrativas rechazan sesiones ausentes o inválidas', async () => {
  for (const [ruta, opciones] of [
    [url, {}],
    [url, { headers: { Authorization: 'Bearer invalido' } }],
    [`${url}/${idReserva}`, { method: 'DELETE' }],
    [`${url}/${idReserva}/estado`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ estado: 'confirmada' }) }],
    [`${urlServicios}/${encodeURIComponent('Limpieza básica')}/precio`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ precio: 20 }) }],
  ]) {
    assert.equal((await fetch(ruta, opciones)).status, 401);
  }
});

test('las credenciales incorrectas no permiten iniciar sesión', async () => {
  const respuesta = await fetch(url.replace('/reservas', '/admin/sesion'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ usuario: 'test-admin', contraseña: 'incorrecta' }),
  });
  assert.equal(respuesta.status, 401);
});

test('la consulta de cliente filtra por teléfono y omite datos administrativos', async () => {
  const consultar = (telefono) => fetch(`${url}/consulta`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ telefono }),
  });
  const respuesta = await consultar('0991234567');
  const reservas = await respuesta.json();
  assert.equal(reservas.length, 1);
  assert.equal(reservas[0].id, idReserva);
  assert.equal('notas' in reservas[0], false);
  assert.equal('numeroComprobante' in reservas[0], false);
  assert.deepEqual(await (await consultar('0990000000')).json(), []);
  assert.equal((await consultar('123')).status, 400);
});

test('POST rechaza una reserva inválida con 400', async () => {
  const respuesta = await enviar({
    nombre: 'Al',
    telefono: '123',
    servicio: '',
  });

  assert.equal(respuesta.status, 400);

  const cuerpo = await respuesta.json();
  assert.ok(cuerpo.errores.length > 0);
});

test('POST rechaza el mismo horario ocupado', async () => {
  const respuesta = await enviar({
    nombre: 'Otro Cliente',
    telefono: '0997654321',
    servicio: 'Masaje relajante',
    fecha: '2099-12-31',
    hora: '14:00',
    numeroComprobante: '987654321',
    banco: 'Banco de Guayaquil',
    fechaDeposito: '2099-12-30',
  });

  assert.equal(respuesta.status, 409);
  const cuerpo = await respuesta.json();
  assert.ok(cuerpo.errores[0].includes('ocupado'));
});

test('GET informa los horarios ocupados', async () => {
  const respuesta = await fetch(`${url}/disponibilidad?fecha=2099-12-31`);
  assert.equal(respuesta.status, 200);
  const cuerpo = await respuesta.json();
  assert.deepEqual(cuerpo.ocupados, ['14:00']);
});

test('PUT cambia el estado de la reserva', async () => {
  const respuesta = await fetch(`${url}/${idReserva}/estado`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ estado: 'confirmada' }),
  });

  assert.equal(respuesta.status, 200);

  const [reserva] = await (await fetch(url, { headers: { Authorization: `Bearer ${token}` } })).json();
  assert.equal(reserva.estado, 'confirmada');
});

test('DELETE elimina la reserva y responde 204', async () => {
  const respuesta = await fetch(`${url}/${idReserva}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });

  assert.equal(respuesta.status, 204);

  const reservas = await (await fetch(url, { headers: { Authorization: `Bearer ${token}` } })).json();
  assert.equal(reservas.length, 0);
});
test('cerrar sesión invalida el token', async () => {
  const respuesta = await fetch(url.replace('/reservas', '/admin/sesion'), {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(respuesta.status, 204);
  assert.equal((await fetch(url, { headers: { Authorization: `Bearer ${token}` } })).status, 401);
});
test('GET /api/salud responde 200 con estado ok', async () => {
  const respuesta = await fetch(url.replace('/reservas', '/salud'));
  assert.equal(respuesta.status, 200);
  const cuerpo = await respuesta.json();
  assert.equal(cuerpo.estado, 'ok');
});

test('el acceso administrativo falla de forma explícita sin configuración', async () => {
  const contraseña = process.env.ADMIN_PASSWORD;
  delete process.env.ADMIN_PASSWORD;
  try {
    const respuesta = await fetch(url.replace('/reservas', '/admin/sesion'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ usuario: 'test-admin', contraseña: 'incorrecta' }),
    });
    assert.equal(respuesta.status, 503);
  } finally {
    process.env.ADMIN_PASSWORD = contraseña;
  }
});

test('limita los intentos fallidos de inicio de sesión', async () => {
  const iniciar = () => fetch(url.replace('/reservas', '/admin/sesion'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ usuario: 'test-admin', contraseña: 'incorrecta' }),
  });
  for (let i = 0; i < 9; i++) {
    assert.equal((await iniciar()).status, 401);
  }
  assert.equal((await iniciar()).status, 429);
});
