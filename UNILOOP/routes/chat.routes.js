const router = require('express').Router();
const db = require('../database/database');
const { requireAuth } = require('../middleware/auth');
const { httpErr, text, notify } = require('../middleware/utils');
router.use(requireAuth);

// La conversación existe solo si hay un intercambio aceptado y el usuario participa en él
function acceso(convId, uid) {
  const c = db.prepare(`SELECT cv.id, i.id AS intercambio_id, i.usuario_a_id, i.usuario_b_id FROM conversaciones cv
    JOIN intercambios i ON i.id = cv.intercambio_id WHERE cv.id = ?`).get(convId);
  if (!c || (c.usuario_a_id !== uid && c.usuario_b_id !== uid)) throw httpErr(404, 'Conversación no encontrada.');
  return c;
}

router.get('/conversaciones', (req, res) => {
  const u = req.user.id;
  const rows = db.prepare(`SELECT cv.id, i.id AS intercambio_id, i.estado, ua.id AS a_id, ua.nombre AS a_nombre, ua.whatsapp AS a_wa, ua.correo AS a_correo, ua.foto AS a_foto,
    ub.id AS b_id, ub.nombre AS b_nombre, ub.whatsapp AS b_wa, ub.correo AS b_correo, ub.foto AS b_foto,
    s.nombre AS sol_nombre, o.nombre AS of_nombre,
    (SELECT contenido FROM mensajes WHERE conversacion_id = cv.id ORDER BY id DESC LIMIT 1) AS ultimo,
    (SELECT creado_en FROM mensajes WHERE conversacion_id = cv.id ORDER BY id DESC LIMIT 1) AS ultimo_en, i.creado_en
    FROM conversaciones cv JOIN intercambios i ON i.id = cv.intercambio_id
    JOIN propuestas p ON p.id = i.propuesta_id JOIN articulos s ON s.id = p.articulo_solicitado_id JOIN articulos o ON o.id = p.articulo_ofrecido_id
    JOIN usuarios ua ON ua.id = i.usuario_a_id JOIN usuarios ub ON ub.id = i.usuario_b_id
    WHERE i.usuario_a_id = ? OR i.usuario_b_id = ? ORDER BY COALESCE(ultimo_en, i.creado_en) DESC`).all(u, u);
  res.json(rows.map(r => {
    const yoA = r.a_id === u, p = k => r[(yoA ? 'b_' : 'a_') + k];
    return { id: r.id, intercambio_id: r.intercambio_id, estado: r.estado, articulos: `${r.sol_nombre} ⇄ ${r.of_nombre}`,
      ultimo: r.ultimo, ultimo_en: r.ultimo_en || r.creado_en,
      otro: { id: p('id'), nombre: p('nombre'), whatsapp: p('wa'), correo: p('correo'), foto: p('foto') } };
  }));
});

router.get('/:id/mensajes', (req, res) => {
  acceso(+req.params.id, req.user.id);
  const despues = /^\d+$/.test(req.query.despues || '') ? +req.query.despues : 0;
  const rows = db.prepare(`SELECT m.id, m.contenido, m.creado_en, m.remitente_id, u.nombre AS remitente
    FROM mensajes m JOIN usuarios u ON u.id = m.remitente_id WHERE m.conversacion_id = ? AND m.id > ? ORDER BY m.id LIMIT 300`).all(+req.params.id, despues);
  res.json(rows.map(m => ({ ...m, mio: m.remitente_id === req.user.id })));
});

router.post('/:id/mensajes', (req, res) => {
  const c = acceso(+req.params.id, req.user.id);
  const contenido = text(req.body?.contenido, 500);
  if (!contenido) throw httpErr(400, 'Escribe un mensaje.');
  const r = db.prepare('INSERT INTO mensajes(conversacion_id,remitente_id,contenido) VALUES (?,?,?)').run(c.id, req.user.id, contenido);
  const otro = c.usuario_a_id === req.user.id ? c.usuario_b_id : c.usuario_a_id;
  const enlace = '#/chat/' + c.id;
  if (!db.prepare("SELECT 1 FROM notificaciones WHERE usuario_id=? AND tipo='mensaje' AND enlace=? AND leida=0").get(otro, enlace))
    notify(otro, 'mensaje', `Tienes mensajes nuevos de ${req.user.nombre}.`, enlace);
  res.status(201).json({ id: r.lastInsertRowid });
});

module.exports = router;
