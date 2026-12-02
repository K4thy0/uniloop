const router = require('express').Router();
const db = require('../database/database');
const { requireAuth } = require('../middleware/auth');
router.use(requireAuth);

router.get('/', (req, res) => res.json(db.prepare('SELECT id,tipo,descripcion,enlace,leida,creado_en FROM notificaciones WHERE usuario_id=? ORDER BY id DESC LIMIT 100').all(req.user.id)));
router.get('/conteo', (req, res) => res.json({ pendientes: db.prepare('SELECT COUNT(*) n FROM notificaciones WHERE usuario_id=? AND leida=0').get(req.user.id).n }));
router.post('/leer-todas', (req, res) => { db.prepare('UPDATE notificaciones SET leida=1 WHERE usuario_id=?').run(req.user.id); res.json({ ok: true }); });
router.post('/:id/leer', (req, res) => { db.prepare('UPDATE notificaciones SET leida=1 WHERE id=? AND usuario_id=?').run(+req.params.id, req.user.id); res.json({ ok: true }); });

module.exports = router;
