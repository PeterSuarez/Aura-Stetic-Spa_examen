const express = require('express');
const cors = require('cors');
const db = require('./db');
const { validarReserva } = require('./validaciones');
const auth = require('./auth');

const app = express();
if (process.env.RENDER === 'true') app.set('trust proxy', 1);
const origenesPermitidos = process.env.CORS_ORIGINS
  ? process.env.CORS_ORIGINS.split(',').map((origen) => origen.trim()).filter(Boolean)
  : ['http://localhost:4200', 'http://localhost:8081', 'http://localhost:8082'];

app.use(cors({
  origin: origenesPermitidos,
}));

app.use(express.json({ limit: '1mb' }));

app.post('/api/admin/sesion', auth.iniciarSesion);
app.delete('/api/admin/sesion', auth.exigirAdministrador, auth.cerrarSesion);

app.get('/api/servicios', async (_req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    const servicios = await db.listarServicios();
    return res.json(servicios);
  } catch (error) {
    console.error('Error al listar servicios:', error);
    return res.status(500).json({ errores: ['No se pudieron cargar los servicios.'] });
  }
});

app.put('/api/servicios/:nombre/precio', auth.exigirAdministrador, async (req, res) => {
  const nombre = String(req.params.nombre ?? '').trim();
  const precio = req.body?.precio;

  if (!nombre) {
    return res.status(400).json({ errores: ['El nombre del servicio no es válido.'] });
  }
  if (typeof precio !== 'number' || !Number.isFinite(precio) || precio < 0 || precio > 10000
      || Math.abs(precio * 100 - Math.round(precio * 100)) > 1e-8) {
    return res.status(400).json({ errores: ['El precio no es válido.'] });
  }

  try {
    const actualizadas = await db.actualizarPrecioServicio(nombre, precio);
    if (actualizadas === 0) {
      return res.status(404).json({ errores: ['Servicio no encontrado.'] });
    }

    return res.json({
      mensaje: 'Precio actualizado correctamente.',
      servicio: { nombre, precio },
    });
  } catch (error) {
    console.error('Error al actualizar precio:', error);
    return res.status(500).json({ errores: ['No se pudo actualizar el precio.'] });
  }
});

app.put('/api/servicios/:nombre/disponibilidad', auth.exigirAdministrador, async (req, res) => {
  const nombre = String(req.params.nombre ?? '').trim();
  const activo = req.body?.activo;
  if (!nombre || typeof activo !== 'boolean') {
    return res.status(400).json({ errores: ['La disponibilidad no es válida.'] });
  }
  try {
    if (!await db.actualizarDisponibilidadServicio(nombre, activo)) {
      return res.status(404).json({ errores: ['Servicio no encontrado.'] });
    }
    return res.json({ servicio: { nombre, activo } });
  } catch (error) {
    console.error('Error al actualizar disponibilidad del servicio:', error);
    return res.status(500).json({ errores: ['No se pudo actualizar la disponibilidad.'] });
  }
});

app.get('/api/reservas/disponibilidad', async (req, res) => {
  const fecha = String(req.query.fecha ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
    return res.status(400).json({ errores: ['La fecha no es válida.'] });
  }

  try {
    const ocupados = await db.horariosOcupados(fecha);
    return res.json({ ocupados });
  } catch (error) {
    console.error('Error al consultar disponibilidad:', error);
    return res.status(500).json({ errores: ['No se pudo consultar la disponibilidad.'] });
  }
});

app.post('/api/reservas/consulta', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const telefono = req.body?.telefono;
  if (typeof telefono !== 'string' || !/^09\d{8}$/.test(telefono)) {
    return res.status(400).json({ errores: ['El teléfono no es válido.'] });
  }
  try {
    return res.json(await db.listarPorTelefono(telefono));
  } catch (error) {
    console.error('Error al consultar citas:', error);
    return res.status(500).json({ errores: ['No se pudieron cargar las citas.'] });
  }
});

app.get('/api/reservas', auth.exigirAdministrador, async (_req, res) => {
  try {
    res.json(await db.listar());
  } catch (error) {
    console.error('Error al listar reservas:', error);
    res.status(500).json({ errores: ['No se pudieron cargar las reservas.'] });
  }
});

app.post('/api/reservas', async (req, res) => {
  const { valido, errores, datos } = validarReserva(req.body);

  if (!valido) {
    return res.status(400).json({ errores });
  }
  const precioEsperado = req.body?.precioEsperado;
  if (precioEsperado !== undefined && (typeof precioEsperado !== 'number'
      || !Number.isFinite(precioEsperado) || precioEsperado < 0)) {
    return res.status(400).json({ errores: ['El precio indicado no es válido.'] });
  }

  try {
    const { id, precio } = await db.agregar(datos, precioEsperado);
    return res.status(201).json({
      id,
      ...datos,
      precio,
      estado: 'pendiente',
    });
  } catch (error) {
    if (error.code === 'HORARIO_OCUPADO') {
      return res.status(409).json({ errores: [error.message] });
    }
    if (error.code === 'PRECIO_CAMBIO') {
      return res.status(409).json({ codigo: error.code, errores: [error.message] });
    }
    if (error.code === 'SERVICIO_NO_ENCONTRADO') {
      return res.status(400).json({ codigo: error.code, errores: [error.message] });
    }
    console.error('Error al guardar reserva:', error);
    return res.status(500).json({ errores: ['No se pudo guardar la reserva.'] });
  }
});

app.delete('/api/reservas/:id', auth.exigirAdministrador, async (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id < 1) {
    return res.status(400).json({ errores: ['El ID no es válido.'] });
  }

  try {
    const eliminadas = await db.eliminar(id);

    if (eliminadas === 0) {
      return res.status(404).json({ errores: ['Reserva no encontrada.'] });
    }

    return res.status(204).end();
  } catch (error) {
    console.error('Error al eliminar reserva:', error);
    return res.status(500).json({ errores: ['No se pudo eliminar la reserva.'] });
  }
});

app.put('/api/reservas/:id/estado', auth.exigirAdministrador, async (req, res) => {
  const id = Number(req.params.id);
  const { estado } = req.body;

  if (!Number.isInteger(id) || id < 1) {
    return res.status(400).json({ errores: ['El ID no es válido.'] });
  }

  if (!db.ESTADOS.includes(estado)) {
    return res.status(400).json({ errores: ['Estado no válido.'] });
  }

  try {
    const actualizadas = await db.cambiarEstado(id, estado);

    if (actualizadas === 0) {
      return res.status(404).json({ errores: ['Reserva no encontrada.'] });
    }

    return res.json({ mensaje: 'Estado actualizado correctamente.' });
  } catch (error) {
    console.error('Error al cambiar estado:', error);
    return res.status(500).json({ errores: ['No se pudo cambiar el estado.'] });
  }
});
// GET /api/salud → Render comprueba que la API está activa (Health Check Path)
app.get('/api/salud', (_req, res) => {
  res.status(200).json({ estado: 'ok', version: '1.1' });
});

module.exports = app;