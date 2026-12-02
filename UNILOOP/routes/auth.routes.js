const router = require('express').Router();
const bcrypt = require('bcryptjs');
const db = require('../database/database');
const { SEDES, EMAIL_RE } = require('../config');
const { clean } = require('../middleware/utils');
const { publicUser } = require('../middleware/auth');

const intentos = new Map(); // limitador simple de intentos de inicio de sesión
function limitado(key) {
  const now = Date.now(), r = intentos.get(key) || { n: 0, t: now };
  if (now - r.t > 15 * 60000) { r.n = 0; r.t = now; }
  intentos.set(key, r);
  return r.n >= 10;
}

router.get('/me', (req, res) => {
  if (!req.user) return res.json({ user: null });
  res.json({ user: publicUser(req.user) });
});

router.post('/registro', (req, res) => {
  const b = req.body || {};
  const nombre = clean(b.nombre, 80), correo = clean(b.correo, 120).toLowerCase(), carrera = clean(b.carrera, 80);
  const whatsapp = clean(b.whatsapp, 20) || '', sede = clean(b.sede, 80);
  const password = String(b.password || ''), confirmar = String(b.confirmar || '');
  const e = [];
  if (nombre.length < 5 || !nombre.includes(' ')) e.push('Ingresa tu nombre completo (nombre y apellido).');
  if (!EMAIL_RE.test(correo)) e.push('Solo se permiten correos institucionales @unah.hn o @unah.edu.hn.');
  if (password.length < 8 || password.length > 72 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) e.push('La contraseña debe tener entre 8 y 72 caracteres, con letras y números.');
  if (password !== confirmar) e.push('Las contraseñas no coinciden.');
  if (carrera.length < 3) e.push('Indica tu carrera universitaria.');
  if (!SEDES.includes(sede)) e.push('Selecciona una sede universitaria válida.');
  if (e.length) return res.status(400).json({ error: e[0], errores: e });
  if (db.prepare('SELECT 1 FROM usuarios WHERE correo = ?').get(correo)) return res.status(409).json({ error: 'Este correo ya está registrado.' });
  const rol = db.prepare("SELECT id FROM roles WHERE nombre='estudiante'").get().id;
  db.prepare('INSERT INTO usuarios(nombre,correo,password_hash,carrera,whatsapp,sede,rol_id) VALUES (?,?,?,?,?,?,?)')
    .run(nombre, correo, bcrypt.hashSync(password, 10), carrera, whatsapp, sede, rol);
  res.status(201).json({ ok: true, mensaje: 'Cuenta creada correctamente. Ya puedes iniciar sesión.' });
});

router.post('/login', (req, res, next) => {
  const correo = clean(req.body?.correo, 120).toLowerCase(), password = String(req.body?.password || '');
  const key = req.ip + '|' + correo;
  if (limitado(key)) return res.status(429).json({ error: 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.' });
  const u = db.prepare('SELECT u.*, r.nombre AS rol FROM usuarios u JOIN roles r ON r.id=u.rol_id WHERE u.correo = ?').get(correo);
  const valido = u && bcrypt.compareSync(password, u.password_hash);
  if (!valido) { intentos.get(key).n++; return res.status(401).json({ error: 'Correo o contraseña incorrectos.' }); }
  if (u.estado !== 'activo') return res.status(403).json({ error: 'Tu cuenta está suspendida. Contacta al administrador.' });
  intentos.delete(key);
  req.session.regenerate(err => {
    if (err) return next(err);
    req.session.uid = u.id;
    res.json({ user: publicUser(u) });
  });
});

router.post('/logout', (req, res) => {
  req.session.destroy(() => { res.clearCookie('uniloop.sid'); res.json({ ok: true }); });
});

module.exports = router;
