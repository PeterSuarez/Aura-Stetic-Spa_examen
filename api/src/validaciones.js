// Reglas de validación de una reserva.
const PATRON_TELEFONO = /^09\d{8}$/;             // 10 dígitos, inicia con 09
const PATRON_NOMBRE = /^\p{L}+(?: \p{L}+)*$/u;   // Solo letras y espacios
const PATRON_COMPROBANTE = /^\d+$/;              // Solo números
const PATRON_FECHA = /^\d{4}-\d{2}-\d{2}$/;      // AAAA-MM-DD
const PATRON_HORA = /^([01]\d|2[0-3]):[0-5]\d$/; // HH:MM (00:00 a 23:59)
const HORARIOS = ['08:00','09:00','10:00','11:00','12:00','14:00','15:00','16:00','17:00'];
const BANCOS_ECUADOR = [
  'Banco Pichincha',
  'Banco de Guayaquil',
];

const RELOJ_SPA = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Guayaquil',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function fechaYHoraSpa(ahora) {
  const partes = Object.fromEntries(
    RELOJ_SPA.formatToParts(ahora).map(({ type, value }) => [type, value]),
  );
  return {
    fecha: `${partes.year}-${partes.month}-${partes.day}`,
    hora: `${partes.hour}:${partes.minute}`,
  };
}

// Comprueba que la fecha exista de verdad (rechaza 2026-02-30).
function fechaExiste(texto) {
  if (!PATRON_FECHA.test(texto)) return false;
  const [anio, mes, dia] = texto.split('-').map(Number);
  const f = new Date(anio, mes - 1, dia);
  return f.getFullYear() === anio && f.getMonth() === mes - 1 && f.getDate() === dia;
}

function horaYaPaso(fecha, hora, ahoraSpa) {
  if (fecha !== ahoraSpa.fecha) return false;
  if (!PATRON_HORA.test(hora)) return false;

  return hora <= ahoraSpa.hora;
}

// El parámetro "hoy" permite probar la regla con una fecha fija.
function validarReserva(reserva = {}, hoy = new Date()) {
  const ahoraSpa = fechaYHoraSpa(hoy);
  const datos = {
    nombre: String(reserva.nombre ?? '').trim(),
    telefono: String(reserva.telefono ?? '').trim(),
    servicio: String(reserva.servicio ?? '').trim(),
    fecha: String(reserva.fecha ?? '').trim(),
    hora: String(reserva.hora ?? '').trim(),
    notas: String(reserva.notas ?? '').trim(),
    numeroComprobante: String(reserva.numeroComprobante ?? '').trim(),
    banco: String(reserva.banco ?? '').trim(),
    fechaDeposito: String(reserva.fechaDeposito ?? '').trim(),
  };
  const errores = [];

  if (datos.nombre.length < 3) {
    errores.push('El nombre debe tener al menos 3 caracteres.');
  } else if (datos.nombre.length > 25) {
    errores.push('El nombre no puede superar 25 caracteres.');
  } else if (!PATRON_NOMBRE.test(datos.nombre)) {
    errores.push('El nombre solo puede contener letras y espacios.');
  }
  if (datos.telefono && !PATRON_TELEFONO.test(datos.telefono)) {
    errores.push('El teléfono debe tener 10 dígitos y empezar con 09.');
  }
  if (!datos.servicio) {
    errores.push('Debe elegir un servicio.');
  }
  if (datos.fecha && !fechaExiste(datos.fecha)) {
    errores.push('La fecha no es válida.');
  } else if (datos.fecha && datos.fecha < ahoraSpa.fecha) {
    errores.push('La fecha no puede estar en el pasado.');
  } else if (datos.fecha === ahoraSpa.fecha && ahoraSpa.hora >= '17:00') {
    errores.push('Después de las 5:00 p. m., las reservas deben ser para otro día.');
  }
  if (!datos.fecha) {
    errores.push('Debe elegir una fecha.');
  }
  if (!HORARIOS.includes(datos.hora)) {
    errores.push('Debe elegir uno de los horarios disponibles.');
  } else if (datos.fecha && horaYaPaso(datos.fecha, datos.hora, ahoraSpa)) {
    errores.push('La hora seleccionada ya pasó.');
  }
  if (!datos.numeroComprobante) {
    errores.push('Debe indicar el número de comprobante.');
  } else if (datos.numeroComprobante.length > 10) {
    errores.push('El número de comprobante no puede superar 10 dígitos.');
  } else if (!PATRON_COMPROBANTE.test(datos.numeroComprobante)) {
    errores.push('El número de comprobante solo puede contener números.');
  }
  if (!datos.banco) {
    errores.push('Debe indicar el banco del depósito.');
  } else if (!BANCOS_ECUADOR.includes(datos.banco)) {
    errores.push('Debe elegir uno de los bancos disponibles.');
  }
  if (!PATRON_FECHA.test(datos.fechaDeposito) || !fechaExiste(datos.fechaDeposito)) {
    errores.push('La fecha del depósito no es válida.');
  }
  if (datos.notas.length > 200) {
    errores.push('Las notas no pueden superar los 200 caracteres.');
  }

  return { valido: errores.length === 0, errores, datos };
}

module.exports = { validarReserva };