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
let idReserva;
let token;

before(async () => {
  servidor = app.listen(0, '127.0.0.1');
  await once(servidor, 'listening');
  url = `http://127.0.0.1:${servidor.address().port}/api/reservas`;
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

test('las operaciones administrativas rechazan sesiones ausentes o inválidas', async () => {
  for (const [ruta, opciones] of [
    [url, {}],
    [url, { headers: { Authorization: 'Bearer invalido' } }],
    [`${url}/${idReserva}`, { method: 'DELETE' }],
    [`${url}/${idReserva}/estado`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ estado: 'confirmada' }) }],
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
