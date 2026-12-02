const router = require('express').Router();
const db = require('../database/database');
const { SEDES, ESTADOS } = require('../config');
const { requireAuth } = require('../middleware/auth');
const { httpErr, clean, text, notify, upload, guardarImagen, borrarImagen } = require('../middleware/utils');

const BASE = `SELECT a.id, a.nombre, a.descripcion, a.estado_conservacion, a.foto, a.sede, a.desea_recibir, a.disponibilidad,
  a.creado_en, a.usuario_id, c.id AS categoria_id, c.nombre AS categoria, c.icono, u.nombre AS propietario
  FROM articulos a JOIN categorias c ON c.id = a.categoria_id JOIN usuarios u ON u.id = a.usuario_id
  WHERE a.eliminado = 0 AND u.estado = 'activo'`;

router.get('/config', (req, res) => {
  res.json({ sedes: SEDES, estados: ESTADOS, categorias: db.prepare('SELECT id, nombre, icono FROM categorias ORDER BY id').all() });
});

// Público: solo para la página de inicio (sin datos de contacto)
router.get('/recientes', (req, res) => {
  res.json(db.prepare(BASE + " AND a.disponibilidad='disponible' ORDER BY a.id DESC LIMIT 6").all());
});

router.use(requireAuth);

router.get('/', (req, res) => {
  const { q, categoria, estado, sede, disponibles } = req.query;
  let sql = BASE; const p = [];
  if (q) { const t = `%${clean(q, 60)}%`; sql += ' AND (a.nombre LIKE ? OR a.descripcion LIKE ? OR a.desea_recibir LIKE ?)'; p.push(t, t, t); }
  if (categoria && /^\d+$/.test(categoria)) { sql += ' AND a.categoria_id = ?'; p.push(+categoria); }
  if (estado && ESTADOS.includes(estado)) { sql += ' AND a.estado_conservacion = ?'; p.push(estado); }
  if (sede && SEDES.includes(sede)) { sql += ' AND a.sede = ?'; p.push(sede); }
  if (disponibles === '1') sql += " AND a.disponibilidad = 'disponible'";
  res.json(db.prepare(sql + ' ORDER BY a.id DESC LIMIT 200').all(...p));
});

router.get('/mios', (req, res) => {
  let sql = `SELECT a.id, a.nombre, a.descripcion, a.estado_conservacion, a.foto, a.sede, a.desea_recibir, a.disponibilidad, a.creado_en,
    a.usuario_id, c.nombre AS categoria, c.icono, u.nombre AS propietario,
    (SELECT COUNT(*) FROM propuestas p WHERE p.estado='pendiente' AND (p.articulo_solicitado_id=a.id OR p.articulo_ofrecido_id=a.id)) AS pendientes
    FROM articulos a JOIN categorias c ON c.id=a.categoria_id JOIN usuarios u ON u.id=a.usuario_id
    WHERE a.eliminado=0 AND a.usuario_id=?`;
  if (req.query.disponibles === '1') sql += " AND a.disponibilidad='disponible'";
  res.json(db.prepare(sql + ' ORDER BY a.id DESC').all(req.user.id));
});

router.get('/:id', (req, res) => {
  const a = db.prepare(BASE + ' AND a.id = ?').get(+req.params.id);
  if (!a) throw httpErr(404, 'Artículo no encontrado.');
  a.es_mio = a.usuario_id === req.user.id;
  res.json(a);
});

function validar(b, fotoRequerida, file) {
  const d = { nombre: clean(b.nombre, 80), descripcion: text(b.descripcion, 600), categoria_id: +b.categoria_id,
    estado_conservacion: clean(b.estado_conservacion, 20), sede: clean(b.sede, 80), desea_recibir: clean(b.desea_recibir, 120) };
  if (d.nombre.length < 3) throw httpErr(400, 'El nombre del artículo debe tener al menos 3 caracteres.');
  if (d.descripcion.length < 10) throw httpErr(400, 'La descripción debe tener al menos 10 caracteres.');
  if (!db.prepare('SELECT 1 FROM categorias WHERE id=?').get(d.categoria_id)) throw httpErr(400, 'Selecciona una categoría válida.');
  if (!ESTADOS.includes(d.estado_conservacion)) throw httpErr(400, 'Selecciona el estado del artículo.');
  if (!SEDES.includes(d.sede)) throw httpErr(400, 'Selecciona una sede válida.');
  if (d.desea_recibir.length < 3) throw httpErr(400, 'Indica qué artículo deseas recibir a cambio.');
  if (fotoRequerida && !file) throw httpErr(400, 'Debes subir una fotografía del artículo.');
  return d;
}

router.post('/', upload.single('foto'), (req, res) => {
  const d = validar(req.body, true, req.file);
  const foto = guardarImagen(req.file, 'articulos');
  const r = db.prepare(`INSERT INTO articulos(usuario_id,categoria_id,nombre,descripcion,estado_conservacion,foto,sede,desea_recibir)
    VALUES (?,?,?,?,?,?,?,?)`).run(req.user.id, d.categoria_id, d.nombre, d.descripcion, d.estado_conservacion, foto, d.sede, d.desea_recibir);
  res.status(201).json({ id: r.lastInsertRowid });
});

router.put('/:id', upload.single('foto'), (req, res) => {
  const a = db.prepare('SELECT * FROM articulos WHERE id=? AND eliminado=0').get(+req.params.id);
  if (!a) throw httpErr(404, 'Artículo no encontrado.');
  if (a.usuario_id !== req.user.id) throw httpErr(403, 'Solo el propietario puede modificar esta publicación.');
  if (a.disponibilidad !== 'disponible') throw httpErr(409, 'No puedes editar un artículo que ya está en un intercambio.');
  const d = validar(req.body, false, req.file);
  let foto = a.foto;
  if (req.file) foto = guardarImagen(req.file, 'articulos');
  db.prepare(`UPDATE articulos SET categoria_id=?,nombre=?,descripcion=?,estado_conservacion=?,foto=?,sede=?,desea_recibir=? WHERE id=?`)
    .run(d.categoria_id, d.nombre, d.descripcion, d.estado_conservacion, foto, d.sede, d.desea_recibir, a.id);
  if (req.file) borrarImagen(a.foto);
  res.json({ ok: true });
});

router.delete('/:id', (req, res) => {
  const a = db.prepare('SELECT * FROM articulos WHERE id=? AND eliminado=0').get(+req.params.id);
  if (!a) throw httpErr(404, 'Artículo no encontrado.');
  if (a.usuario_id !== req.user.id) throw httpErr(403, 'Solo el propietario puede eliminar esta publicación.');
  db.transaction(() => {
    db.prepare('UPDATE articulos SET eliminado=1 WHERE id=?').run(a.id);
    const ps = db.prepare("SELECT * FROM propuestas WHERE estado='pendiente' AND (articulo_solicitado_id=? OR articulo_ofrecido_id=?)").all(a.id, a.id);
    for (const p of ps) {
      db.prepare("UPDATE propuestas SET estado='cancelada', respondido_en=strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE id=?").run(p.id);
      const otro = p.solicitante_id === req.user.id ? p.propietario_id : p.solicitante_id;
      notify(otro, 'propuesta', `Una propuesta fue cancelada porque se eliminó la publicación "${a.nombre}".`, '#/propuestas');
    }
  })();
  res.json({ ok: true });
});

router.post('/:id/reportar', (req, res) => {
  const a = db.prepare('SELECT * FROM articulos WHERE id=? AND eliminado=0').get(+req.params.id);
  if (!a) throw httpErr(404, 'Artículo no encontrado.');
  if (a.usuario_id === req.user.id) throw httpErr(400, 'No puedes reportar tu propia publicación.');
  const motivo = text(req.body?.motivo, 300);
  if (motivo.length < 5) throw httpErr(400, 'Describe brevemente el motivo del reporte.');
  try { db.prepare('INSERT INTO reportes(articulo_id,usuario_id,motivo) VALUES (?,?,?)').run(a.id, req.user.id, motivo); }
  catch (e) { throw httpErr(409, 'Ya reportaste esta publicación.'); }
  res.status(201).json({ ok: true });
});

module.exports = router;
