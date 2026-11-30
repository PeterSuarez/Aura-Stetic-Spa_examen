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
