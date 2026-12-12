const path = require('node:path');
const Database = require('better-sqlite3');
const { SERVICIOS_BASE } = require('./servicios');

let db;

// Estados posibles de una cita (pantalla citas.html)
const ESTADOS = ['pendiente', 'confirmada', 'atendida', 'cancelada'];
const COLUMNA_ESTADO = `estado TEXT NOT NULL DEFAULT 'pendiente'
      CHECK (estado IN ('pendiente','confirmada','atendida','cancelada'))`;

function iniciar(
  ruta = process.env.DB_ARCHIVO ?? path.join(__dirname, '..', 'spa.db'),
) {
  db = new Database(ruta, { timeout: 5000 });

  try {
    db.pragma('journal_mode = WAL');
    db.pragma('synchronous = NORMAL');
  } catch (error) {
    if (error.code !== 'SQLITE_BUSY' && !/database is locked/i.test(error.message)) {
      cerrar();
      throw error;
    }

    console.warn(
      'SQLite está ocupado; se mantendrá el modo de diario actual:',
      error.message,
    );
  }

  const tabla = db.prepare(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'reservas'",
  ).get();

  if (!tabla) {
    crearTablaReservas();
    crearTablaPreciosServicios();
    sembrarPreciosServicios();
    return;
  }

  const columnas = db.pragma('table_info(reservas)');
  const nombres = new Set(columnas.map(({ name }) => name));

  const esquemaActual = [
    'id',
    'nombre',
    'telefono',
    'servicio',
    'fecha',
    'hora',
    'notas',
  ].every((nombre) => nombres.has(nombre))
    && columnas.find(({ name }) => name === 'nombre').notnull
    && !columnas.find(({ name }) => name === 'telefono').notnull
    && columnas.find(({ name }) => name === 'servicio').notnull
    && !columnas.find(({ name }) => name === 'fecha').notnull
    && !columnas.find(({ name }) => name === 'hora').notnull
    && !columnas.find(({ name }) => name === 'notas').notnull;

  if (esquemaActual) {
    // Bases creadas antes de la pantalla de citas: agrega la columna estado.
    if (!nombres.has('estado')) {
      try {
        db.exec(`ALTER TABLE reservas ADD COLUMN ${COLUMNA_ESTADO}`);
      } catch (error) {
        if (error.code !== 'SQLITE_BUSY' && !/database is locked/i.test(error.message)) {
          throw error;
        }

        console.warn(
          'SQLite está ocupado; la columna estado se agregará en el próximo inicio:',
          error.message,
        );
      }
    }
    if (!nombres.has('numeroComprobante')) db.exec('ALTER TABLE reservas ADD COLUMN numeroComprobante TEXT');
    if (!nombres.has('banco')) db.exec('ALTER TABLE reservas ADD COLUMN banco TEXT');
    if (!nombres.has('fechaDeposito')) db.exec('ALTER TABLE reservas ADD COLUMN fechaDeposito TEXT');
    if (!nombres.has('precio')) db.exec('ALTER TABLE reservas ADD COLUMN precio REAL');
    crearTablaPreciosServicios();
    sembrarPreciosServicios();

    return;
  }

  const servicio = nombres.has('servicio')
    ? 'servicio'
    : nombres.has('servicios')
      ? 'servicios'
      : "''";

  const expresion = (nombre, fallback = 'NULL') =>
    nombres.has(nombre) ? nombre : fallback;

  db.transaction(() => {
    db.exec(`CREATE TABLE reservas_nueva (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL,
      telefono TEXT,
      servicio TEXT NOT NULL,
      fecha TEXT,
      hora TEXT,
      notas TEXT,
      comprobante TEXT,
      numeroComprobante TEXT,
      banco TEXT,
      fechaDeposito TEXT,
      precio REAL,
      ${COLUMNA_ESTADO}
    )`);

    const estado = nombres.has('estado')
      ? `CASE
          WHEN estado IN ('pendiente','confirmada','atendida','cancelada')
          THEN estado
          ELSE 'pendiente'
        END`
      : "'pendiente'";

    db.exec(`INSERT INTO reservas_nueva
      (id, nombre, telefono, servicio, fecha, hora, notas, comprobante, numeroComprobante, banco, fechaDeposito, precio, estado)
      SELECT
        id,
        COALESCE(nombre, ''),
        ${expresion('telefono')},
        ${servicio},
        ${expresion('fecha')},
        ${expresion('hora')},
        ${expresion('notas')},
        ${expresion('comprobante')},
        ${expresion('numeroComprobante')},
        ${expresion('banco')},
        ${expresion('fechaDeposito')},
        ${expresion('precio')},
        ${estado}
      FROM reservas`);

    db.exec('DROP TABLE reservas');
    db.exec('ALTER TABLE reservas_nueva RENAME TO reservas');
  })();
  crearTablaPreciosServicios();
  sembrarPreciosServicios();
}

function cerrar() {
  if (db && db.open) db.close();
  db = undefined;
}

function crearTablaReservas() {
  db.exec(`CREATE TABLE reservas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    telefono TEXT,
    servicio TEXT NOT NULL,
    fecha TEXT,
    hora TEXT,
    notas TEXT,
    comprobante TEXT,
    numeroComprobante TEXT,
    banco TEXT,
    fechaDeposito TEXT,
    precio REAL,
    ${COLUMNA_ESTADO}
  )`);
}

function crearTablaPreciosServicios() {
  db.exec(`CREATE TABLE IF NOT EXISTS servicios (
    nombre TEXT PRIMARY KEY,
    precio REAL NOT NULL CHECK (precio >= 0),
    activo INTEGER NOT NULL DEFAULT 1 CHECK (activo IN (0, 1))
  )`);
  if (!db.pragma('table_info(servicios)').some(({ name }) => name === 'activo')) {
    db.exec('ALTER TABLE servicios ADD COLUMN activo INTEGER NOT NULL DEFAULT 1 CHECK (activo IN (0, 1))');
  }
}

function sembrarPreciosServicios() {
  const insertar = db.prepare(`
    INSERT OR IGNORE INTO servicios (nombre, precio)
    VALUES (?, ?)
  `);
  const transaccion = db.transaction((servicios) => {
    for (const servicio of servicios) {
      insertar.run(servicio.nombre, servicio.precio);
    }
  });
  transaccion(SERVICIOS_BASE);
}

const listar = () =>
  db.prepare('SELECT * FROM reservas ORDER BY fecha, hora').all();

const listarPorTelefono = (telefono) =>
  db.prepare('SELECT id, nombre, telefono, servicio, fecha, hora, precio, estado FROM reservas WHERE telefono = ? ORDER BY fecha, hora').all(telefono);

const agregar = ({ nombre, telefono, servicio, fecha, hora, notas, numeroComprobante, banco, fechaDeposito }, precioEsperado) =>
  db.transaction(() => {
    const ocupada = db.prepare(`
      SELECT id FROM reservas
      WHERE fecha = ? AND hora = ? AND estado != 'cancelada'
      LIMIT 1
    `).get(fecha, hora);
    if (ocupada) {
      const error = new Error('El horario seleccionado ya está ocupado.');
      error.code = 'HORARIO_OCUPADO';
      throw error;
    }

    const servicioActual = db.prepare('SELECT precio, activo FROM servicios WHERE nombre = ?').get(servicio);
    if (!servicioActual || !servicioActual.activo) {
      const error = new Error('El tratamiento seleccionado no está disponible.');
      error.code = 'SERVICIO_NO_ENCONTRADO';
      throw error;
    }
    if (precioEsperado !== undefined && precioEsperado !== servicioActual.precio) {
      const error = new Error('El precio del tratamiento cambió. Revisa el precio actualizado antes de reservar.');
      error.code = 'PRECIO_CAMBIO';
      throw error;
    }

    const id = db.prepare(`INSERT INTO reservas
      (nombre, telefono, servicio, fecha, hora, notas, numeroComprobante, banco, fechaDeposito, precio)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(
        nombre,
        telefono || null,
        servicio,
        fecha,
        hora,
        notas || null,
        numeroComprobante,
        banco,
        fechaDeposito,
        servicioActual.precio,
      ).lastInsertRowid;
    return { id: Number(id), precio: servicioActual.precio };
  }).immediate();

const horariosOcupados = (fecha) =>
  db.prepare(`
    SELECT hora FROM reservas
    WHERE fecha = ? AND estado != 'cancelada'
  `).all(fecha).map(({ hora }) => hora);

const eliminar = (id) =>
  db.prepare('DELETE FROM reservas WHERE id = ?').run(id).changes;

function cambiarEstado(id, estado) {
  if (!ESTADOS.includes(estado)) {
    throw new Error('Estado no válido');
  }

  return db.prepare('UPDATE reservas SET estado = ? WHERE id = ?')
    .run(estado, id).changes;
}

const listarServicios = () =>
  db.prepare('SELECT nombre, precio, activo FROM servicios ORDER BY nombre COLLATE NOCASE')
    .all().map((servicio) => ({ ...servicio, activo: Boolean(servicio.activo) }));

const actualizarPrecioServicio = (nombre, precio) =>
  db.prepare('UPDATE servicios SET precio = ? WHERE nombre = ?').run(precio, nombre).changes;

const actualizarDisponibilidadServicio = (nombre, activo) =>
  db.prepare('UPDATE servicios SET activo = ? WHERE nombre = ?').run(Number(activo), nombre).changes;

module.exports = {
  ESTADOS,
  iniciar,
  cerrar,
  listar,
  listarPorTelefono,
  agregar,
  eliminar,
  cambiarEstado,
  horariosOcupados,
  listarServicios,
  actualizarPrecioServicio,
  actualizarDisponibilidadServicio,
};