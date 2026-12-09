const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const Database = require('better-sqlite3');
const db = require('../src/db-sqlite');

for (const nombreNotNull of [true, false]) {
  test(`conserva comprobantes al migrar el esquema ${nombreNotNull ? 'actual' : 'antiguo'}`, () => {
    const directorio = fs.mkdtempSync(path.join(os.tmpdir(), 'spa-migracion-'));
    const archivo = path.join(directorio, 'spa.db');
    let original;
    try {
      original = new Database(archivo);
      original.exec(`CREATE TABLE reservas (
        id INTEGER PRIMARY KEY,
        nombre TEXT ${nombreNotNull ? 'NOT NULL' : ''},
        telefono TEXT,
        servicio TEXT NOT NULL,
        fecha TEXT,
        hora TEXT,
        notas TEXT,
        comprobante TEXT,
        estado TEXT NOT NULL DEFAULT 'pendiente'
      )`);
      original.exec(`CREATE TABLE servicios (nombre TEXT PRIMARY KEY, precio REAL NOT NULL)`);
      original.prepare('INSERT INTO servicios (nombre, precio) VALUES (?, ?)').run('Limpieza básica', 25);
      original.prepare(`INSERT INTO reservas
        (id, nombre, servicio, fecha, hora, comprobante)
        VALUES (?, ?, ?, ?, ?, ?)`)
        .run(1, 'Ana', 'Facial', '2099-12-30', '08:00', 'imagen-antigua');
      original.close();
      original = undefined;

      db.iniciar(archivo);
      assert.equal(db.listarServicios().find((servicio) => servicio.nombre === 'Limpieza básica').activo, true);
      const [reserva] = db.listar();
      assert.equal(reserva.comprobante, 'imagen-antigua');
      assert.equal(reserva.numeroComprobante, null);
      assert.equal(reserva.precio, null);
      db.agregar({
        nombre: 'Luis',
        servicio: 'Limpieza básica',
        fecha: '2099-12-31',
        hora: '09:00',
        numeroComprobante: '00123',
        banco: 'Banco Pichincha',
        fechaDeposito: '2099-12-29',
      });
      assert.equal(db.listar()[1].numeroComprobante, '00123');
      assert.equal(db.listar()[1].precio, 25);
      db.actualizarPrecioServicio('Limpieza básica', 50);
      db.actualizarDisponibilidadServicio('Limpieza básica', false);
      db.cerrar();
      db.iniciar(archivo);
      assert.equal(db.listar()[0].precio, null);
      assert.equal(db.listar()[1].precio, 25);
      assert.equal(db.listarServicios().find((servicio) => servicio.nombre === 'Limpieza básica').precio, 50);
      assert.equal(db.listarServicios().find((servicio) => servicio.nombre === 'Limpieza básica').activo, false);
    } finally {
      if (original?.open) original.close();
      db.cerrar();
      for (const sufijo of ['', '-wal', '-shm']) {
        fs.rmSync(archivo + sufijo, { force: true });
      }
      fs.rmdirSync(directorio);
    }
  });
}
