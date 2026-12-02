PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS roles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS permisos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  clave TEXT NOT NULL UNIQUE,
  descripcion TEXT
);
CREATE TABLE IF NOT EXISTS roles_permisos (
  rol_id INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  permiso_id INTEGER NOT NULL REFERENCES permisos(id) ON DELETE CASCADE,
  PRIMARY KEY (rol_id, permiso_id)
);
CREATE TABLE IF NOT EXISTS usuarios (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  correo TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  carrera TEXT NOT NULL,
  whatsapp TEXT NOT NULL,
  sede TEXT NOT NULL,
  foto TEXT,
  rol_id INTEGER NOT NULL REFERENCES roles(id),
  estado TEXT NOT NULL DEFAULT 'activo' CHECK (estado IN ('activo','suspendido')),
  creado_en TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);
CREATE TABLE IF NOT EXISTS categorias (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL UNIQUE,
  icono TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS articulos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  categoria_id INTEGER NOT NULL REFERENCES categorias(id),
  nombre TEXT NOT NULL,
  descripcion TEXT NOT NULL,
  estado_conservacion TEXT NOT NULL CHECK (estado_conservacion IN ('Nuevo','Como nuevo','Usado')),
  foto TEXT NOT NULL,
  sede TEXT NOT NULL,
  desea_recibir TEXT NOT NULL,
  disponibilidad TEXT NOT NULL DEFAULT 'disponible' CHECK (disponibilidad IN ('disponible','no_disponible')),
  eliminado INTEGER NOT NULL DEFAULT 0 CHECK (eliminado IN (0,1)),
  creado_en TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_art_cat ON articulos(categoria_id);
CREATE INDEX IF NOT EXISTS idx_art_usr ON articulos(usuario_id);

CREATE TABLE IF NOT EXISTS propuestas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  articulo_solicitado_id INTEGER NOT NULL REFERENCES articulos(id) ON DELETE CASCADE,
  articulo_ofrecido_id INTEGER NOT NULL REFERENCES articulos(id) ON DELETE CASCADE,
  solicitante_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  propietario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  mensaje TEXT,
  estado TEXT NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente','aceptada','rechazada','cancelada')),
  creado_en TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  respondido_en TEXT,
  CHECK (articulo_solicitado_id <> articulo_ofrecido_id),
  CHECK (solicitante_id <> propietario_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_propuesta_pendiente
  ON propuestas(articulo_solicitado_id, articulo_ofrecido_id) WHERE estado = 'pendiente';

CREATE TABLE IF NOT EXISTS intercambios (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  propuesta_id INTEGER NOT NULL UNIQUE REFERENCES propuestas(id) ON DELETE CASCADE,
  usuario_a_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  usuario_b_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  estado TEXT NOT NULL DEFAULT 'acordado' CHECK (estado IN ('acordado','completado')),
  creado_en TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  completado_en TEXT
);
CREATE TABLE IF NOT EXISTS conversaciones (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  intercambio_id INTEGER NOT NULL UNIQUE REFERENCES intercambios(id) ON DELETE CASCADE,
  creado_en TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);
CREATE TABLE IF NOT EXISTS mensajes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  conversacion_id INTEGER NOT NULL REFERENCES conversaciones(id) ON DELETE CASCADE,
  remitente_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  contenido TEXT NOT NULL CHECK (length(contenido) BETWEEN 1 AND 500),
  creado_en TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_msg_conv ON mensajes(conversacion_id, id);

CREATE TABLE IF NOT EXISTS notificaciones (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL,
  descripcion TEXT NOT NULL,
  enlace TEXT,
  leida INTEGER NOT NULL DEFAULT 0 CHECK (leida IN (0,1)),
  creado_en TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_not_usr ON notificaciones(usuario_id, leida);

CREATE TABLE IF NOT EXISTS reportes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  articulo_id INTEGER NOT NULL REFERENCES articulos(id) ON DELETE CASCADE,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  motivo TEXT NOT NULL,
  estado TEXT NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente','resuelto')),
  creado_en TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  UNIQUE (articulo_id, usuario_id)
);
CREATE TABLE IF NOT EXISTS sesiones (
  sid TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  expira INTEGER NOT NULL
);
