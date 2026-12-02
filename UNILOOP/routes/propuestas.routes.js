const router = require('express').Router();
const db = require('../database/database');
const { requireAuth } = require('../middleware/auth');
const { httpErr, text, notify } = require('../middleware/utils');
router.use(requireAuth);

const LIST = `SELECT p.id, p.estado, p.mensaje, p.creado_en, p.respondido_en, p.solicitante_id, p.propietario_id,
  s.id AS sol_id, s.nombre AS sol_nombre, s.foto AS sol_foto, o.id AS of_id, o.nombre AS of_nombre, o.foto AS of_foto,
  us.nombre AS solicitante, up.nombre AS propietario,
  i.id AS intercambio_id, i.estado AS intercambio_estado, cv.id AS conversacion_id
  FROM propuestas p
  JOIN articulos s ON s.id = p.articulo_solicitado_id JOIN articulos o ON o.id = p.articulo_ofrecido_id
  JOIN usuarios us ON us.id = p.solicitante_id JOIN usuarios up ON up.id = p.propietario_id
  LEFT JOIN intercambios i ON i.propuesta_id = p.id LEFT JOIN conversaciones cv ON cv.intercambio_id = i.id`;

router.get('/', (req, res) => {
  const { tipo, estado } = req.query, u = req.user.id;
  let where = '(p.propietario_id = ? OR p.solicitante_id = ?)', params = [u, u];
  if (tipo === 'recibidas') { where = 'p.propietario_id = ?'; params = [u]; }
  if (tipo === 'enviadas') { where = 'p.solicitante_id = ?'; params = [u]; }
  if (['pendiente', 'aceptada', 'rechazada', 'cancelada'].includes(estado)) { where += ' AND p.estado = ?'; params.push(estado); }
  res.json(db.prepare(`${LIST} WHERE ${where} ORDER BY p.id DESC LIMIT 200`).all(...params));
});

router.get('/historial', (req, res) => {
  res.json(db.prepare(`${LIST} WHERE i.id IS NOT NULL AND (p.propietario_id = ? OR p.solicitante_id = ?) ORDER BY i.id DESC`).all(req.user.id, req.user.id));
});

router.post('/', (req, res) => {
  const solId = +req.body?.articulo_solicitado_id, ofId = +req.body?.articulo_ofrecido_id, mensaje = text(req.body?.mensaje, 300);
  const crear = db.transaction(() => {
    const sol = db.prepare('SELECT * FROM articulos WHERE id=? AND eliminado=0').get(solId);
    const of = db.prepare('SELECT * FROM articulos WHERE id=? AND eliminado=0').get(ofId);
    if (!sol || !of) throw httpErr(404, 'Artículo no encontrado.');
    if (sol.usuario_id === req.user.id) throw httpErr(400, 'No puedes proponer un intercambio por tu propio artículo.');
    if (of.usuario_id !== req.user.id) throw httpErr(403, 'Solo puedes ofrecer artículos tuyos.');
    if (sol.disponibilidad !== 'disponible') throw httpErr(409, 'El artículo solicitado ya no está disponible.');
    if (of.disponibilidad !== 'disponible') throw httpErr(409, 'El artículo que ofreces no está disponible.');
    if (db.prepare("SELECT 1 FROM propuestas WHERE articulo_solicitado_id=? AND articulo_ofrecido_id=? AND estado='pendiente'").get(solId, ofId))
      throw httpErr(409, 'Ya enviaste esta propuesta y está pendiente.');
    const r = db.prepare('INSERT INTO propuestas(articulo_solicitado_id,articulo_ofrecido_id,solicitante_id,propietario_id,mensaje) VALUES (?,?,?,?,?)')
      .run(solId, ofId, req.user.id, sol.usuario_id, mensaje || null);
    notify(sol.usuario_id, 'propuesta', `${req.user.nombre} te propone cambiar "${of.nombre}" por tu "${sol.nombre}".`, '#/propuestas');
    return r.lastInsertRowid;
  });
  res.status(201).json({ id: crear.immediate() });
});

// Aceptar: transacción inmediata para que un artículo no pueda cambiarse con dos estudiantes a la vez
const aceptar = db.transaction((id, uid) => {
  const p = db.prepare('SELECT * FROM propuestas WHERE id=?').get(id);
  if (!p || p.propietario_id !== uid) throw httpErr(404, 'Propuesta no encontrada.');
  if (p.estado !== 'pendiente') throw httpErr(409, 'Esta propuesta ya fue respondida.');
  const sol = db.prepare('SELECT * FROM articulos WHERE id=?').get(p.articulo_solicitado_id);
  const of = db.prepare('SELECT * FROM articulos WHERE id=?').get(p.articulo_ofrecido_id);
  if (sol.eliminado || of.eliminado || sol.disponibilidad !== 'disponible' || of.disponibilidad !== 'disponible')
    throw httpErr(409, 'Alguno de los artículos ya no está disponible.');
  const ahora = "strftime('%Y-%m-%dT%H:%M:%SZ','now')";
  db.prepare(`UPDATE propuestas SET estado='aceptada', respondido_en=${ahora} WHERE id=?`).run(id);
  db.prepare("UPDATE articulos SET disponibilidad='no_disponible' WHERE id IN (?,?)").run(sol.id, of.id);
  const otras = db.prepare("SELECT * FROM propuestas WHERE estado='pendiente' AND id<>? AND (articulo_solicitado_id IN (?,?) OR articulo_ofrecido_id IN (?,?))")
    .all(id, sol.id, of.id, sol.id, of.id);
  for (const o of otras) {
    db.prepare(`UPDATE propuestas SET estado='cancelada', respondido_en=${ahora} WHERE id=?`).run(o.id);
    for (const uidN of new Set([o.solicitante_id, o.propietario_id]))
      notify(uidN, 'propuesta', 'Una propuesta fue cancelada porque uno de los artículos ya fue intercambiado.', '#/propuestas');
  }
  const ix = db.prepare('INSERT INTO intercambios(propuesta_id,usuario_a_id,usuario_b_id) VALUES (?,?,?)').run(id, p.solicitante_id, p.propietario_id);
  const cv = db.prepare('INSERT INTO conversaciones(intercambio_id) VALUES (?)').run(ix.lastInsertRowid);
  const yo = db.prepare('SELECT nombre FROM usuarios WHERE id=?').get(uid).nombre;
  notify(p.solicitante_id, 'aceptada', `${yo} aceptó tu propuesta por "${sol.nombre}". Ya pueden coordinar por chat.`, '#/chat/' + cv.lastInsertRowid);
  return cv.lastInsertRowid;
});
router.post('/:id/aceptar', (req, res) => res.json({ ok: true, conversacion_id: aceptar.immediate(+req.params.id, req.user.id) }));

router.post('/:id/rechazar', (req, res) => {
  const p = db.prepare('SELECT * FROM propuestas WHERE id=?').get(+req.params.id);
  if (!p || p.propietario_id !== req.user.id) throw httpErr(404, 'Propuesta no encontrada.');
  if (p.estado !== 'pendiente') throw httpErr(409, 'Esta propuesta ya fue respondida.');
  db.prepare("UPDATE propuestas SET estado='rechazada', respondido_en=strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE id=?").run(p.id);
  const sol = db.prepare('SELECT nombre FROM articulos WHERE id=?').get(p.articulo_solicitado_id);
  notify(p.solicitante_id, 'rechazada', `${req.user.nombre} rechazó tu propuesta por "${sol.nombre}".`, '#/propuestas');
  res.json({ ok: true });
});

router.delete('/:id', (req, res) => {
  const p = db.prepare('SELECT * FROM propuestas WHERE id=?').get(+req.params.id);
  if (!p || p.solicitante_id !== req.user.id) throw httpErr(404, 'Propuesta no encontrada.');
  if (p.estado !== 'pendiente') throw httpErr(409, 'Solo se pueden cancelar propuestas pendientes.');
  db.prepare("UPDATE propuestas SET estado='cancelada', respondido_en=strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE id=?").run(p.id);
  res.json({ ok: true });
});

router.post('/intercambios/:id/completar', (req, res) => {
  const i = db.prepare('SELECT * FROM intercambios WHERE id=?').get(+req.params.id);
  if (!i || ![i.usuario_a_id, i.usuario_b_id].includes(req.user.id)) throw httpErr(404, 'Intercambio no encontrado.');
  if (i.estado === 'completado') throw httpErr(409, 'Este intercambio ya fue marcado como completado.');
  db.prepare("UPDATE intercambios SET estado='completado', completado_en=strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE id=?").run(i.id);
  const otro = i.usuario_a_id === req.user.id ? i.usuario_b_id : i.usuario_a_id;
  notify(otro, 'intercambio', `${req.user.nombre} marcó el intercambio como completado.`, '#/propuestas?tab=historial');
  res.json({ ok: true });
});

module.exports = router;
