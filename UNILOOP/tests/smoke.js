// Prueba de humo de extremo a extremo: usa una base de datos temporal y carpeta de subidas temporal
const os = require('os'), path = require('path'), fs = require('fs');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'uniloop-'));
process.env.DB_PATH = path.join(tmp, 'test.db'); process.env.UPLOAD_DIR = path.join(tmp, 'uploads');
process.env.ADMIN_EMAIL = 'admin@unah.hn'; process.env.ADMIN_PASSWORD = 'Admin12345!';
const app = require('../server');

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
let ok = 0, fail = 0;
const t = (name, cond, extra = '') => { cond ? ok++ : fail++; console.log(`${cond ? '  ✔' : '  ✘'} ${name}${cond ? '' : ' → ' + extra}`); };

(async () => {
  const srv = app.listen(0); const base = `http://127.0.0.1:${srv.address().port}`;
  class Client {
    constructor() { this.cookie = ''; }
    async req(method, url, body, form) {
      const h = { cookie: this.cookie }; let b;
      if (form) b = form; else if (body) { h['content-type'] = 'application/json'; b = JSON.stringify(body); }
      const r = await fetch(base + '/api' + url, { method, headers: h, body: b });
      const sc = r.headers.get('set-cookie'); if (sc) this.cookie = sc.split(';')[0];
      let d = {}; try { d = await r.json(); } catch (e) {}
      return { s: r.status, d };
    }
  }
  const reg = (n, c) => ({ nombre: n, correo: c, password: 'Clave12345', confirmar: 'Clave12345', carrera: 'Ingeniería en Sistemas', whatsapp: '+504 9999-0000', sede: 'Ciudad Universitaria (Tegucigalpa)' });
  const foto = (extra = {}) => { const f = new FormData(); Object.entries({ nombre: 'Libro de Cálculo', categoria_id: 1, estado_conservacion: 'Usado', descripcion: 'Libro en buen estado, sin hojas rotas.', sede: 'Ciudad Universitaria (Tegucigalpa)', desea_recibir: 'Calculadora científica', ...extra }).forEach(([k, v]) => f.append(k, v)); f.append('foto', new Blob([PNG], { type: 'image/png' }), 'x.png'); return f; };

  console.log('\nRegistro y acceso');
  const A = new Client(), B = new Client(), C = new Client(), ADM = new Client();
  t('Rechaza correo no institucional', (await A.req('POST', '/auth/registro', reg('Ana Maria Lopez', 'ana@gmail.com'))).s === 400);
  t('Rechaza contraseñas distintas', (await A.req('POST', '/auth/registro', { ...reg('Ana Maria Lopez', 'ana@unah.hn'), confirmar: 'otra' })).s === 400);
  t('Registra @unah.hn', (await A.req('POST', '/auth/registro', reg('Ana Maria Lopez', 'ana@unah.hn'))).s === 201);
  t('Registra @unah.edu.hn', (await B.req('POST', '/auth/registro', reg('Beto Carlos Perez', 'beto@unah.edu.hn'))).s === 201);
  await C.req('POST', '/auth/registro', reg('Carla Diaz Mejia', 'carla@unah.hn'));
  t('Evita correo duplicado', (await A.req('POST', '/auth/registro', reg('Ana Maria Lopez', 'ANA@unah.hn'))).s === 409);
  t('Ruta privada bloqueada sin sesión', (await new Client().req('GET', '/articulos')).s === 401);
  t('Login con clave incorrecta falla', (await A.req('POST', '/auth/login', { correo: 'ana@unah.hn', password: 'mala' })).s === 401);
  t('Login correcto', (await A.req('POST', '/auth/login', { correo: 'ana@unah.hn', password: 'Clave12345' })).s === 200);
  await B.req('POST', '/auth/login', { correo: 'beto@unah.edu.hn', password: 'Clave12345' });
  await C.req('POST', '/auth/login', { correo: 'carla@unah.hn', password: 'Clave12345' });
  t('Sesión conservada (/me)', (await A.req('GET', '/auth/me')).d.user?.correo === 'ana@unah.hn');

  console.log('\nArtículos');
  const a1 = await A.req('POST', '/articulos', null, foto());
  t('Publica artículo con foto', a1.s === 201, JSON.stringify(a1.d));
  const b1 = await B.req('POST', '/articulos', null, foto({ nombre: 'Calculadora Casio', categoria_id: 2, desea_recibir: 'Libro de Cálculo' }));
  const c1 = await C.req('POST', '/articulos', null, foto({ nombre: 'Mochila negra', categoria_id: 7 }));
  t('Foto guardada en disco', fs.readdirSync(path.join(process.env.UPLOAD_DIR, 'articulos')).length === 3);
  const bad = new FormData(); ['nombre:Falso artículo', 'categoria_id:1', 'estado_conservacion:Usado', 'descripcion:descripcion larga válida', 'sede:Ciudad Universitaria (Tegucigalpa)', 'desea_recibir:algo'].forEach(x => bad.append(...x.split(/:(.*)/s).slice(0, 2)));
  bad.append('foto', new Blob(['<script>alert(1)</script>'], { type: 'image/png' }), 'x.png');
  t('Rechaza archivo que no es imagen', (await A.req('POST', '/articulos', null, bad)).s === 400);
  const big = foto(); big.set('foto', new Blob([Buffer.alloc(4 * 1024 * 1024, 1)], { type: 'image/png' }), 'big.png');
  t('Rechaza imagen mayor a 3 MB', (await A.req('POST', '/articulos', null, big)).s === 400);
  t('Búsqueda por texto', (await B.req('GET', '/articulos?q=C%C3%A1lculo')).d.length === 2);
  t('Búsqueda por artículo deseado', (await B.req('GET', '/articulos?q=Calculadora%20cient')).d.some(x => x.nombre === 'Libro de Cálculo'));
  t('Filtro por categoría', (await B.req('GET', '/articulos?categoria=7')).d.length === 1);
  t('No expone correo ni WhatsApp en artículos', !JSON.stringify((await B.req('GET', '/articulos')).d).match(/unah|9999/));
  t('Otro usuario no puede editar', (await B.req('PUT', `/articulos/${a1.d.id}`, null, foto())).s === 403);
  t('Otro usuario no puede eliminar', (await B.req('DELETE', `/articulos/${a1.d.id}`)).s === 403);
  t('Propietario edita', (await A.req('PUT', `/articulos/${a1.d.id}`, null, foto({ nombre: 'Cálculo de Stewart' }))).s === 200);
  t('Reportar publicación', (await B.req('POST', `/articulos/${a1.d.id}/reportar`, { motivo: 'Contenido inapropiado de prueba' })).s === 201);
  t('No duplica reporte', (await B.req('POST', `/articulos/${a1.d.id}/reportar`, { motivo: 'Contenido inapropiado de prueba' })).s === 409);

  console.log('\nPropuestas y chat');
  t('No propone por su propio artículo', (await A.req('POST', '/propuestas', { articulo_solicitado_id: a1.d.id, articulo_ofrecido_id: b1.d.id })).s === 400);
  const p1 = await B.req('POST', '/propuestas', { articulo_solicitado_id: a1.d.id, articulo_ofrecido_id: b1.d.id, mensaje: 'Hola, me interesa' });
  t('Envía propuesta', p1.s === 201, JSON.stringify(p1.d));
  const p2 = await C.req('POST', '/propuestas', { articulo_solicitado_id: a1.d.id, articulo_ofrecido_id: c1.d.id });
  t('Segunda propuesta por el mismo artículo', p2.s === 201);
  t('Propietario recibe notificación', (await A.req('GET', '/notificaciones/conteo')).d.pendientes >= 2);
  t('Chat no existe antes de aceptar', (await B.req('GET', '/chat/1/mensajes')).s === 404);
  t('Solo el propietario acepta', (await B.req('POST', `/propuestas/${p1.d.id}/aceptar`)).s === 404);
  const acc = await A.req('POST', `/propuestas/${p1.d.id}/aceptar`);
  t('Propietario acepta', acc.s === 200, JSON.stringify(acc.d));
  t('Artículos pasan a no disponibles', (await A.req('GET', '/articulos/mios')).d.find(x => x.id === a1.d.id).disponibilidad === 'no_disponible');
  t('Propuesta competidora se cancela', (await C.req('GET', '/propuestas?tipo=enviadas')).d[0].estado === 'cancelada');
  t('No se acepta de nuevo', (await A.req('POST', `/propuestas/${p1.d.id}/aceptar`)).s === 409);
  t('No se puede ofrecer artículo no disponible', (await C.req('POST', '/propuestas', { articulo_solicitado_id: b1.d.id, articulo_ofrecido_id: c1.d.id })).s === 409);
  const cid = acc.d.conversacion_id;
  t('Tercero no accede al chat', (await C.req('GET', `/chat/${cid}/mensajes`)).s === 404);
  t('Envía mensaje', (await B.req('POST', `/chat/${cid}/mensajes`, { contenido: 'Nos vemos en la Biblioteca' })).s === 201);
  t('Rechaza mensaje vacío', (await B.req('POST', `/chat/${cid}/mensajes`, { contenido: '   ' })).s === 400);
  const ms = await A.req('GET', `/chat/${cid}/mensajes`);
  t('Recibe mensaje con remitente', ms.d.length === 1 && ms.d[0].remitente.startsWith('Beto') && !ms.d[0].mio);
  t('Mensaje largo se recorta a 500', (await A.req('POST', `/chat/${cid}/mensajes`, { contenido: 'x'.repeat(900) })).s === 201 && (await A.req('GET', `/chat/${cid}/mensajes`)).d[1].contenido.length === 500);
  const cv = await A.req('GET', '/chat/conversaciones');
  t('Contacto visible solo en intercambio aceptado', cv.d[0].otro.whatsapp === '+504 9999-0000');
  t('Rechazar propuesta (otro caso)', (await (async () => { const x = await C.req('POST', '/articulos', null, foto({ nombre: 'Regla' })); const y = await B.req('POST', '/articulos', null, foto({ nombre: 'Cuaderno' })); const p = await C.req('POST', '/propuestas', { articulo_solicitado_id: y.d.id, articulo_ofrecido_id: x.d.id }); return (await B.req('POST', `/propuestas/${p.d.id}/rechazar`)).s; })()) === 200);
  t('Marca intercambio completado', (await B.req('POST', `/propuestas/intercambios/1/completar`)).s === 200);
  t('Historial de intercambios', (await A.req('GET', '/propuestas/historial')).d.length === 1);

  console.log('\nPerfil y notificaciones');
  t('Edita perfil', (await A.req('PUT', '/perfil', { nombre: 'Ana María López', carrera: 'Medicina', whatsapp: '+504 8888-1111', sede: 'UNAH-VS (San Pedro Sula)' })).s === 200);
  const pf = new FormData(); pf.append('foto', new Blob([PNG], { type: 'image/png' }), 'p.png');
  t('Cambia foto de perfil', (await A.req('POST', '/perfil/foto', null, pf)).s === 200);
  t('Consulta perfil y estadísticas', (await A.req('GET', '/perfil')).d.stats.intercambios === 1);
  const ns = (await B.req('GET', '/notificaciones')).d;
  t('Lista notificaciones con enlace', ns.length > 0 && ns[0].enlace);
  await B.req('POST', `/notificaciones/${ns[0].id}/leer`);
  t('Marca como leída', (await B.req('GET', '/notificaciones')).d.find(n => n.id === ns[0].id).leida === 1);

  console.log('\nAdministración');
  t('Estudiante no accede al panel', (await A.req('GET', '/admin/estadisticas')).s === 403);
  t('Admin inicia sesión', (await ADM.req('POST', '/auth/login', { correo: 'admin@unah.hn', password: 'Admin12345!' })).s === 200);
  const st = (await ADM.req('GET', '/admin/estadisticas')).d;
  t('Estadísticas', st.estudiantes === 3 && st.intercambios === 1 && st.categorias.length === 8, JSON.stringify(st));
  t('Lista usuarios', (await ADM.req('GET', '/admin/usuarios')).d.length === 4);
  t('Lista reportes', (await ADM.req('GET', '/admin/reportes')).d.length === 1);
  t('Elimina publicación inapropiada', (await ADM.req('DELETE', `/admin/articulos/${c1.d.id}`)).s === 200);
  t('Suspende cuenta', (await ADM.req('POST', '/admin/usuarios/4/suspender')).s === 200);
  t('Cuenta suspendida no entra', (await new Client().req('POST', '/auth/login', { correo: 'carla@unah.hn', password: 'Clave12345' })).s === 403);
  t('Sesión de cuenta suspendida se invalida', (await C.req('GET', '/articulos')).s === 401);
  t('Cierre de sesión', (await A.req('POST', '/auth/logout')).s === 200 && (await A.req('GET', '/articulos')).s === 401);

  const html = await (await fetch(base + '/')).text();
  t('Sirve la página principal', html.includes('UNILOOP'));
  t('Sirve el panel admin', (await fetch(base + '/admin.html')).status === 200);
  srv.close(); fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`\nResultado: ${ok} correctas, ${fail} fallidas\n`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
