const router = require('express').Router();
const db = require('../database/database');
const { requirePerm } = require('../middleware/auth');
const { httpErr, notify } = require('../middleware/utils');

const n = (sql, ...p) => db.prepare(sql).get(...p).n;

router.get('/estadisticas', requirePerm('admin.ver'), (req, res) => res.json({
  estudiantes: n("SELECT COUNT(*) n FROM usuarios u JOIN roles r ON r.id=u.rol_id WHERE r.nombre='estudiante'"),
  articulos: n('SELECT COUNT(*) n FROM articulos WHERE eliminado=0'),
  disponibles: n("SELECT COUNT(*) n FROM articulos WHERE eliminado=0 AND disponibilidad='disponible'"),
  intercambios: n('SELECT COUNT(*) n FROM intercambios'),
  propuestasPendientes: n("SELECT COUNT(*) n FROM propuestas WHERE estado='pendiente'"),
  reportesPendientes: n("SELECT COUNT(*) n FROM reportes WHERE estado='pendiente'"),
  categorias: db.prepare(`SELECT c.nombre, COUNT(a.id) total FROM categorias c LEFT JOIN articulos a ON a.categoria_id=c.id AND a.eliminado=0
    GROUP BY c.id ORDER BY total DESC, c.nombre`).all()
}));

router.get('/usuarios', requirePerm('admin.ver'), (req, res) => res.json(db.prepare(
  `SELECT u.id,u.nombre,u.correo,u.carrera,u.whatsapp,u.sede,u.estado,u.creado_en,r.nombre rol,
   (SELECT COUNT(*) FROM articulos a WHERE a.usuario_id=u.id AND a.eliminado=0) publicaciones
   FROM usuarios u JOIN roles r ON r.id=u.rol_id ORDER BY u.id DESC`).all()));

function cambiarEstado(estado) {
  return (req, res) => {
    const u = db.prepare('SELECT u.*, r.nombre rol FROM usuarios u JOIN roles r ON r.id=u.rol_id WHERE u.id=?').get(+req.params.id);
    if (!u) throw httpErr(404, 'Usuario no encontrado.');
    if (u.id === req.user.id || u.rol !== 'estudiante') throw httpErr(400, 'Solo se pueden suspender cuentas de estudiantes.');
    db.prepare('UPDATE usuarios SET estado=? WHERE id=?').run(estado, u.id);
    if (estado === 'suspendido') db.prepare('DELETE FROM sesiones WHERE data LIKE ?').run(`%"uid":${u.id}%`);
    res.json({ ok: true });
  };
}
router.post('/usuarios/:id/suspender', requirePerm('admin.usuarios'), cambiarEstado('suspendido'));
router.post('/usuarios/:id/activar', requirePerm('admin.usuarios'), cambiarEstado('activo'));

router.get('/articulos', requirePerm('admin.ver'), (req, res) => res.json(db.prepare(
  `SELECT a.id,a.nombre,a.disponibilidad,a.sede,a.creado_en,c.nombre categoria,u.nombre propietario,u.correo,
   (SELECT COUNT(*) FROM reportes r WHERE r.articulo_id=a.id AND r.estado='pendiente') reportes
   FROM articulos a JOIN categorias c ON c.id=a.categoria_id JOIN usuarios u ON u.id=a.usuario_id WHERE a.eliminado=0 ORDER BY a.id DESC LIMIT 300`).all()));

router.delete('/articulos/:id', requirePerm('admin.moderar'), (req, res) => {
  const a = db.prepare('SELECT * FROM articulos WHERE id=? AND eliminado=0').get(+req.params.id);
  if (!a) throw httpErr(404, 'Artículo no encontrado.');
  db.transaction(() => {
    db.prepare('UPDATE articulos SET eliminado=1 WHERE id=?').run(a.id);
    db.prepare("UPDATE reportes SET estado='resuelto' WHERE articulo_id=?").run(a.id);
    db.prepare("UPDATE propuestas SET estado='cancelada', respondido_en=strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE estado='pendiente' AND (articulo_solicitado_id=? OR articulo_ofrecido_id=?)").run(a.id, a.id);
    notify(a.usuario_id, 'moderacion', `Tu publicación "${a.nombre}" fue retirada por incumplir las normas de la comunidad.`, '#/mis-publicaciones');
  })();
  res.json({ ok: true });
});

router.get('/intercambios', requirePerm('admin.ver'), (req, res) => res.json(db.prepare(
  `SELECT i.id,i.estado,i.creado_en,i.completado_en,ua.nombre solicitante,ub.nombre propietario,s.nombre solicitado,o.nombre ofrecido
   FROM intercambios i JOIN propuestas p ON p.id=i.propuesta_id JOIN articulos s ON s.id=p.articulo_solicitado_id JOIN articulos o ON o.id=p.articulo_ofrecido_id
   JOIN usuarios ua ON ua.id=i.usuario_a_id JOIN usuarios ub ON ub.id=i.usuario_b_id ORDER BY i.id DESC LIMIT 300`).all()));

router.get('/reportes', requirePerm('admin.ver'), (req, res) => res.json(db.prepare(
  `SELECT r.id,r.motivo,r.estado,r.creado_en,r.articulo_id,a.nombre articulo,a.eliminado,u.nombre reportante,pu.nombre propietario
   FROM reportes r JOIN articulos a ON a.id=r.articulo_id JOIN usuarios u ON u.id=r.usuario_id JOIN usuarios pu ON pu.id=a.usuario_id
   ORDER BY (r.estado='pendiente') DESC, r.id DESC LIMIT 300`).all()));

router.post('/reportes/:id/resolver', requirePerm('admin.moderar'), (req, res) => {
  db.prepare("UPDATE reportes SET estado='resuelto' WHERE id=?").run(+req.params.id);
  res.json({ ok: true });
});

module.exports = router;
