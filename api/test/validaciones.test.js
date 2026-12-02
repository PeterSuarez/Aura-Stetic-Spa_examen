const test = require('node:test');
const assert = require('node:assert/strict');
const { validarReserva } = require('../src/validaciones');

test('rechaza una hora que ya pasó hoy', () => {
  const reserva = {
    nombre: 'Ana Pérez',
    telefono: '0991234567',
    servicio: 'Limpieza básica',
    fecha: '2026-11-30',
    hora: '10:00',
    numeroComprobante: '123456789',
    banco: 'Banco Pichincha',
    fechaDeposito: '2026-11-29',
  };
  const ahora = new Date(2026, 10, 30, 10, 30);

  const resultado = validarReserva(reserva, ahora);

  assert.equal(resultado.valido, false);
  assert.ok(resultado.errores.includes('La hora seleccionada ya pasó.'));
});

test('permite una hora futura hoy', () => {
  const reserva = {
    nombre: 'Ana Pérez',
    telefono: '0991234567',
    servicio: 'Limpieza básica',
    fecha: '2026-11-30',
    hora: '11:00',
    numeroComprobante: '123456789',
    banco: 'Banco Pichincha',
    fechaDeposito: '2026-11-29',
  };
  const ahora = new Date(2026, 10, 30, 10, 30);

  const resultado = validarReserva(reserva, ahora);

  assert.equal(resultado.valido, true);
});

test('rechaza reservas para hoy desde las 5:00 p. m.', () => {
  const reserva = {
    nombre: 'Ana Pérez',
    telefono: '0991234567',
    servicio: 'Limpieza básica',
    fecha: '2026-11-30',
    hora: '17:00',
    numeroComprobante: '123456789',
    banco: 'Banco Pichincha',
    fechaDeposito: '2026-11-29',
  };
  const ahora = new Date(2026, 10, 30, 17, 0);

  const resultado = validarReserva(reserva, ahora);

  assert.equal(resultado.valido, false);
  assert.ok(resultado.errores.includes('Después de las 5:00 p. m., las reservas deben ser para otro día.'));
});

test('rechaza una reserva sin datos del depósito', () => {
  const reserva = {
    nombre: 'Ana Pérez',
    telefono: '0991234567',
    servicio: 'Limpieza básica',
    fecha: '2099-12-31',
    hora: '14:00',
  };

  const resultado = validarReserva(reserva);

  assert.equal(resultado.valido, false);
  assert.ok(resultado.errores.includes('Debe indicar el número de comprobante.'));
  assert.ok(resultado.errores.includes('Debe indicar el banco del depósito.'));
  assert.ok(resultado.errores.includes('La fecha del depósito no es válida.'));
});

test('acepta solo los bancos permitidos', () => {
  const reserva = {
    nombre: 'Ana Pérez',
    telefono: '0991234567',
    servicio: 'Limpieza básica',
    fecha: '2099-12-31',
    hora: '14:00',
    numeroComprobante: '123456789',
    fechaDeposito: '2026-11-29',
  };
  const ahora = new Date(2026, 10, 30, 10, 30);

  for (const banco of ['Banco Pichincha', 'Banco de Guayaquil']) {
    assert.equal(validarReserva({ ...reserva, banco }, ahora).valido, true);
  }
  const resultado = validarReserva({ ...reserva, banco: 'Banco del Pacífico' }, ahora);
  assert.equal(resultado.valido, false);
  assert.ok(resultado.errores.includes('Debe elegir uno de los bancos disponibles.'));
});
