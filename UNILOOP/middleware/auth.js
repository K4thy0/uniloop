const db = require('../database/database');

function loadUser(req, res, next) {
  if (!req.session || !req.session.uid) return next();
  const u = db.prepare(`SELECT u.*, r.nombre AS rol FROM usuarios u JOIN roles r ON r.id = u.rol_id WHERE u.id = ?`).get(req.session.uid);
  if (!u || u.estado !== 'activo') {
    return req.session.destroy(() => res.status(401).json({ error: 'Tu sesión no es válida o tu cuenta fue suspendida.' }));
  }
  req.user = u;
  next();
}
function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Debes iniciar sesión.' });
  next();
}
const tienePermiso = (rolId, clave) => !!db.prepare(
  `SELECT 1 FROM roles_permisos rp JOIN permisos p ON p.id = rp.permiso_id WHERE rp.rol_id = ? AND p.clave = ?`).get(rolId, clave);
const requirePerm = clave => (req, res, next) => {
  if (!req.user) return res.status(401).json({ error: 'Debes iniciar sesión.' });
  if (!tienePermiso(req.user.rol_id, clave)) return res.status(403).json({ error: 'No tienes permiso para esta acción.' });
  next();
};
const publicUser = u => ({ id: u.id, nombre: u.nombre, correo: u.correo, carrera: u.carrera, whatsapp: u.whatsapp,
  sede: u.sede, foto: u.foto, rol: u.rol, creado_en: u.creado_en });

module.exports = { loadUser, requireAuth, requirePerm, publicUser };
