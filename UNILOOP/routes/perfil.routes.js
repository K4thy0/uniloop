const router = require('express').Router();
const bcrypt = require('bcryptjs');
const db = require('../database/database');
const { SEDES } = require('../config');
const { requireAuth, publicUser } = require('../middleware/auth');
const { httpErr, clean, upload, guardarImagen, borrarImagen } = require('../middleware/utils');
router.use(requireAuth);

router.get('/', (req, res) => {
  const u = req.user.id, n = (sql, ...p) => db.prepare(sql).get(...p).n;
  res.json({ user: publicUser(req.user), stats: {
    publicaciones: n('SELECT COUNT(*) n FROM articulos WHERE usuario_id=? AND eliminado=0', u),
    enviadas: n('SELECT COUNT(*) n FROM propuestas WHERE solicitante_id=?', u),
    recibidas: n('SELECT COUNT(*) n FROM propuestas WHERE propietario_id=?', u),
    intercambios: n('SELECT COUNT(*) n FROM intercambios WHERE usuario_a_id=? OR usuario_b_id=?', u, u) } });
});

router.put('/', (req, res) => {
  const b = req.body || {}, nombre = clean(b.nombre, 80), carrera = clean(b.carrera, 80), sede = clean(b.sede, 80);
  if (nombre.length < 5 || !nombre.includes(' ')) throw httpErr(400, 'Ingresa tu nombre completo.');
  if (carrera.length < 3) throw httpErr(400, 'Indica tu carrera.');
  if (!SEDES.includes(sede)) throw httpErr(400, 'Selecciona una sede válida.');
  db.prepare('UPDATE usuarios SET nombre=?, carrera=?, sede=? WHERE id=?').run(nombre, carrera, sede, req.user.id);
  res.json({ ok: true });
});

router.post('/foto', upload.single('foto'), (req, res) => {
  const foto = guardarImagen(req.file, 'perfiles');
  db.prepare('UPDATE usuarios SET foto=? WHERE id=?').run(foto, req.user.id);
  borrarImagen(req.user.foto);
  res.json({ foto });
});

router.put('/whatsapp', (req, res) => {
  const wa = clean(req.body?.whatsapp, 20);
  if (!/^\+?[0-9][0-9\s-]{7,16}$/.test(wa)) throw httpErr(400, 'Ingresa un número de WhatsApp válido.');
  db.prepare('UPDATE usuarios SET whatsapp=? WHERE id=?').run(wa, req.user.id);
  req.user.whatsapp = wa;
  res.json({ whatsapp: wa });
});

router.put('/password', (req, res) => {
  const { actual, nueva } = req.body || {};
  if (!bcrypt.compareSync(String(actual || ''), req.user.password_hash)) throw httpErr(400, 'La contraseña actual no es correcta.');
  if (String(nueva).length < 8 || String(nueva).length > 72 || !/[A-Za-z]/.test(nueva) || !/\d/.test(nueva)) throw httpErr(400, 'La nueva contraseña debe tener 8 caracteres o más, con letras y números.');
  db.prepare('UPDATE usuarios SET password_hash=? WHERE id=?').run(bcrypt.hashSync(String(nueva), 10), req.user.id);
  res.json({ ok: true });
});

module.exports = router;
