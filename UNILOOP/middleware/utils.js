const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const db = require('../database/database');
const { UPLOAD_DIR, MAX_IMG_BYTES } = require('../config');

const httpErr = (status, message) => Object.assign(new Error(message), { status });
const clean = (s, max) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const text = (s, max) => String(s ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim().slice(0, max);
const notify = (usuarioId, tipo, descripcion, enlace) =>
  db.prepare('INSERT INTO notificaciones(usuario_id,tipo,descripcion,enlace) VALUES (?,?,?,?)').run(usuarioId, tipo, descripcion, enlace || null);

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_IMG_BYTES, files: 1, fields: 20 } });

// Valida el contenido real del archivo (firma binaria), no solo la extensión
function detectarImagen(b) {
  if (b.length > 12 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
  if (b.length > 12 && b.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (b.length > 12 && b.slice(0, 4).toString() === 'RIFF' && b.slice(8, 12).toString() === 'WEBP') return 'webp';
  return null;
}
function guardarImagen(file, carpeta) {
  if (!file) throw httpErr(400, 'Debes subir una fotografía.');
  const ext = detectarImagen(file.buffer);
  if (!ext) throw httpErr(400, 'La fotografía debe ser una imagen JPG, PNG o WEBP válida.');
  const nombre = crypto.randomBytes(16).toString('hex') + '.' + ext;
  fs.mkdirSync(path.join(UPLOAD_DIR, carpeta), { recursive: true });
  fs.writeFileSync(path.join(UPLOAD_DIR, carpeta, nombre), file.buffer);
  return `/uploads/${carpeta}/${nombre}`;
}
function borrarImagen(url) {
  if (!url || !url.startsWith('/uploads/')) return;
  const p = path.join(UPLOAD_DIR, url.replace('/uploads/', ''));
  if (p.startsWith(UPLOAD_DIR)) fs.unlink(p, () => {});
}
module.exports = { httpErr, clean, text, notify, upload, guardarImagen, borrarImagen };
