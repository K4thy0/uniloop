require('dotenv').config();
const express = require('express');
const session = require('express-session');
const path = require('path');
const multer = require('multer');
const db = require('./database/database'); // inicializa la base de datos automáticamente
const { UPLOAD_DIR } = require('./config');
const { loadUser } = require('./middleware/auth');

const app = express();
const prod = process.env.NODE_ENV === 'production';
app.disable('x-powered-by');
if (prod) app.set('trust proxy', 1);

app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin',
    'Content-Security-Policy': "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; script-src 'self'; frame-ancestors 'none'"
  });
  next();
});
app.use(express.json({ limit: '50kb' }));
app.use(session({
  name: 'uniloop.sid', secret: process.env.SESSION_SECRET || 'dev-secret-uniloop', resave: false, saveUninitialized: false,
  store: new (require('./middleware/sessionStore')(session))(),
  cookie: { httpOnly: true, sameSite: 'lax', secure: prod, maxAge: 7 * 864e5 }
}));
// Protección contra peticiones de otros orígenes (CSRF)
app.use('/api', (req, res, next) => {
  const o = req.headers.origin;
  if (req.method !== 'GET' && o) { try { if (new URL(o).host !== req.headers.host) return res.status(403).json({ error: 'Origen no permitido.' }); } catch { return res.status(403).json({ error: 'Origen no permitido.' }); } }
  next();
});
app.use('/api', loadUser);

app.use('/api/auth', require('./routes/auth.routes'));
app.use('/api/articulos', require('./routes/articulos.routes'));
app.use('/api/propuestas', require('./routes/propuestas.routes'));
app.use('/api/chat', require('./routes/chat.routes'));
app.use('/api/perfil', require('./routes/perfil.routes'));
app.use('/api/notificaciones', require('./routes/notificaciones.routes'));
app.use('/api/admin', require('./routes/admin.routes'));
app.use('/api', (req, res) => res.status(404).json({ error: 'Ruta no encontrada.' }));

app.use('/uploads', express.static(UPLOAD_DIR, { dotfiles: 'deny', index: false, setHeaders: r => r.setHeader('Content-Disposition', 'inline') }));
app.use(express.static(path.join(__dirname, 'public')));

app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) return res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'La imagen supera el tamaño máximo de 3 MB.' : 'Archivo no válido.' });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Datos no válidos.' });
  if (!err.status) console.error(err);
  res.status(err.status || 500).json({ error: err.status ? err.message : 'Error interno del servidor.' });
});

if (require.main === module) {
  const port = process.env.PORT || 3000;
  app.listen(port, () => console.log(`\n  UNILOOP en marcha → http://localhost:${port}\n  Panel administrativo → http://localhost:${port}/admin.html\n`));
}
module.exports = app;
