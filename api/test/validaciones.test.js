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
  const ahora = new Date('2026-11-30T10:30:00-05:00');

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
  const ahora = new Date('2026-11-30T10:30:00-05:00');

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
  const ahora = new Date('2026-11-30T17:00:00-05:00');

  const resultado = validarReserva(reserva, ahora);

  assert.equal(resultado.valido, false);
  assert.ok(resultado.errores.includes('Después de las 5:00 p. m., las reservas deben ser para otro día.'));
});

test('usa la hora de Portoviejo aunque en UTC ya sean más de las 5 p. m.', () => {
  const reserva = {
    nombre: 'Ana Pérez',
    telefono: '0991234567',
    servicio: 'Limpieza básica',
    fecha: '2026-12-03',
    hora: '15:00',
    numeroComprobante: '123456789',
    banco: 'Banco Pichincha',
    fechaDeposito: '2026-12-03',
  };
  const ahora = new Date('2026-12-03T19:34:00Z');

  assert.equal(validarReserva(reserva, ahora).valido, true);
  assert.ok(validarReserva({ ...reserva, hora: '14:00' }, ahora).errores.includes('La hora seleccionada ya pasó.'));
  assert.ok(validarReserva(reserva, new Date('2026-12-03T20:00:00Z')).errores.includes('La hora seleccionada ya pasó.'));
  assert.equal(validarReserva({ ...reserva, hora: '17:00' }, new Date('2026-12-03T21:59:00Z')).valido, true);
});

test('usa la fecha de Portoviejo cuando UTC ya cambió de día', () => {
  const reserva = {
    nombre: 'Ana Pérez',
    telefono: '0991234567',
    servicio: 'Limpieza básica',
    fecha: '2026-12-03',
    hora: '17:00',
    numeroComprobante: '123456789',
    banco: 'Banco Pichincha',
    fechaDeposito: '2026-12-03',
  };
  const ahora = new Date('2026-12-04T02:00:00Z');

  const resultado = validarReserva(reserva, ahora);
  assert.ok(resultado.errores.includes('Después de las 5:00 p. m., las reservas deben ser para otro día.'));
  assert.ok(!resultado.errores.includes('La fecha no puede estar en el pasado.'));
  assert.equal(validarReserva({ ...reserva, fecha: '2026-12-04', hora: '08:00' }, ahora).valido, true);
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
  const ahora = new Date('2026-11-30T10:30:00-05:00');

  for (const banco of ['Banco Pichincha', 'Banco de Guayaquil']) {
    assert.equal(validarReserva({ ...reserva, banco }, ahora).valido, true);
  }
  const resultado = validarReserva({ ...reserva, banco: 'Banco del Pacífico' }, ahora);
  assert.equal(resultado.valido, false);
  assert.ok(resultado.errores.includes('Debe elegir uno de los bancos disponibles.'));
});

test('rechaza teléfonos que no empiezan con 09', () => {
  const reserva = {
    nombre: 'Ana Pérez',
    telefono: '0891234567',
    servicio: 'Limpieza básica',
    fecha: '2099-12-31',
    hora: '14:00',
    numeroComprobante: '123456789',
    banco: 'Banco Pichincha',
    fechaDeposito: '2026-11-29',
  };

  const resultado = validarReserva(reserva);

  assert.equal(resultado.valido, false);
  assert.ok(resultado.errores.includes('El teléfono debe tener 10 dígitos y empezar con 09.'));
});

test('rechaza nombres que contienen números', () => {
  const reserva = {
    nombre: 'Ana 2érez',
    telefono: '0991234567',
    servicio: 'Limpieza básica',
    fecha: '2099-12-31',
    hora: '14:00',
    numeroComprobante: '123456789',
    banco: 'Banco Pichincha',
    fechaDeposito: '2026-11-29',
  };

  const resultado = validarReserva(reserva);

  assert.equal(resultado.valido, false);
  assert.ok(resultado.errores.includes('El nombre solo puede contener letras y espacios.'));
});

test('rechaza comprobantes que contienen letras', () => {
  const reserva = {
    nombre: 'Ana Pérez',
    telefono: '0991234567',
    servicio: 'Limpieza básica',
    fecha: '2099-12-31',
    hora: '14:00',
    numeroComprobante: '123ABC',
    banco: 'Banco Pichincha',
    fechaDeposito: '2026-11-29',
  };

  const resultado = validarReserva(reserva);

  assert.equal(resultado.valido, false);
  assert.ok(resultado.errores.includes('El número de comprobante solo puede contener números.'));
});

test('rechaza comprobantes de más de 10 dígitos', () => {
  const reserva = {
    nombre: 'Ana Pérez',
    telefono: '0991234567',
    servicio: 'Limpieza básica',
    fecha: '2099-12-31',
    hora: '14:00',
    numeroComprobante: '12345678901',
    banco: 'Banco Pichincha',
    fechaDeposito: '2026-11-29',
  };

  const resultado = validarReserva(reserva);

  assert.equal(resultado.valido, false);
  assert.ok(resultado.errores.includes('El número de comprobante no puede superar 10 dígitos.'));
});

test('rechaza nombres de más de 25 caracteres', () => {
  const reserva = {
    nombre: 'Ana Pérez Nombre Demasiado Largo',
    telefono: '0991234567',
    servicio: 'Limpieza básica',
    fecha: '2099-12-31',
    hora: '14:00',
    numeroComprobante: '123456789',
    banco: 'Banco Pichincha',
    fechaDeposito: '2026-11-29',
  };

  const resultado = validarReserva(reserva);

  assert.equal(resultado.valido, false);
  assert.ok(resultado.errores.includes('El nombre no puede superar 25 caracteres.'));
});
