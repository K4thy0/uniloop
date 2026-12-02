require('dotenv').config();
const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');
const fs = require('fs');
const path = require('path');

const db = new Database(process.env.DB_PATH || path.join(__dirname, 'uniloop.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.exec(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));

const PERMISOS = [
  ['admin.ver', 'Ver el panel administrativo y estadísticas'],
  ['admin.moderar', 'Revisar reportes y eliminar publicaciones'],
  ['admin.usuarios', 'Suspender y reactivar cuentas']
];
const CATEGORIAS = [
  ['Libros', 'libros'], ['Calculadoras', 'calculadoras'], ['Útiles escolares', 'utiles'],
  ['Tecnología', 'tecnologia'], ['Uniformes', 'uniformes'], ['Ropa y accesorios', 'ropa'],
  ['Mochilas', 'mochilas'], ['Otros', 'otros']
];

db.transaction(() => {
  for (const r of ['estudiante', 'moderador', 'admin']) db.prepare('INSERT OR IGNORE INTO roles(nombre) VALUES (?)').run(r);
  for (const [c, d] of PERMISOS) db.prepare('INSERT OR IGNORE INTO permisos(clave, descripcion) VALUES (?,?)').run(c, d);
  const grant = (rol, claves) => {
    const rid = db.prepare('SELECT id FROM roles WHERE nombre=?').get(rol).id;
    for (const c of claves) {
      const pid = db.prepare('SELECT id FROM permisos WHERE clave=?').get(c).id;
      db.prepare('INSERT OR IGNORE INTO roles_permisos(rol_id, permiso_id) VALUES (?,?)').run(rid, pid);
    }
  };
  grant('admin', PERMISOS.map(p => p[0]));
  grant('moderador', ['admin.ver', 'admin.moderar']);
  for (const [n, i] of CATEGORIAS) db.prepare('INSERT OR IGNORE INTO categorias(nombre, icono) VALUES (?,?)').run(n, i);

  const hayAdmin = db.prepare("SELECT 1 FROM usuarios u JOIN roles r ON r.id=u.rol_id WHERE r.nombre='admin'").get();
  if (!hayAdmin) {
    const correo = (process.env.ADMIN_EMAIL || 'admin@unah.hn').toLowerCase();
    const pass = process.env.ADMIN_PASSWORD || 'Admin12345!';
    const rid = db.prepare("SELECT id FROM roles WHERE nombre='admin'").get().id;
    db.prepare(`INSERT INTO usuarios(nombre, correo, password_hash, carrera, whatsapp, sede, rol_id)
                VALUES (?,?,?,?,?,?,?)`)
      .run(process.env.ADMIN_NAME || 'Administrador UNILOOP', correo, bcrypt.hashSync(pass, 10),
        'Administración', '+50400000000', 'Ciudad Universitaria (Tegucigalpa)', rid);
    console.log(`[UNILOOP] Cuenta administradora creada: ${correo}`);
  }
})();

module.exports = db;
