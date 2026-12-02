// Router, encabezado y arranque de la aplicación
(function () {
  const U = window.UL;
  const routes = {
    '': ['auth', 'landing'], login: ['auth', 'login'], registro: ['auth', 'registro'],
    explorar: ['explorar', 'lista'], articulo: ['explorar', 'detalle'],
    publicar: ['publicar', 'form'], 'mis-publicaciones': ['publicar', 'mias'],
    propuestas: ['propuestas', 'render'], chat: ['chat', 'render'], perfil: ['perfil', 'render'], notificaciones: ['notificaciones', 'render']
  };
  const publicas = new Set(['', 'login', 'registro']);
  U.go = h => { location.hash = h; };
  const parse = () => {
    const raw = location.hash.replace(/^#\/?/, ''), [path, qs] = raw.split('?'), [name, param] = path.split('/');
    return { name: name || '', param, query: Object.fromEntries(new URLSearchParams(qs || '')) };
  };

  function header(name) {
    const u = U.user, link = (n, t, h) => `<a href="${h}" class="${name === n ? 'on' : ''}">${t}</a>`;
    const userPhoto = u && u.foto
      ? `<img class="user-photo" src="${U.esc(u.foto)}" alt="">`
      : `<span class="user-photo user-photo-fallback" aria-hidden="true">${u ? U.esc(u.nombre.trim().charAt(0).toUpperCase()) : ''}</span>`;
    document.getElementById('hdr').innerHTML = `<header class="header"><div class="in">
      <a class="brand" href="#/">UniLoop</a>
      <button class="burger" id="burger" aria-label="Abrir menú" aria-expanded="false">☰</button>
      <nav class="nav" id="nav">${u ? [
        link('explorar', 'Explorar', '#/explorar'), link('publicar', 'Publicar', '#/publicar'), link('mis-publicaciones', 'Mis publicaciones', '#/mis-publicaciones'),
        link('propuestas', 'Propuestas', '#/propuestas'), link('chat', 'Chats', '#/chat'),
        `<a href="#/notificaciones" class="${name === 'notificaciones' ? 'on' : ''}">Notificaciones<span class="badge" id="badge" hidden></span></a>`,
        link('perfil', 'Mi perfil', '#/perfil'),
        (u.rol === 'admin' || u.rol === 'moderador') ? '<a href="/admin.html">Administración</a>' : '',
        `<div class="user-menu"><button class="user-name" id="user-menu-button" type="button" aria-haspopup="menu" aria-expanded="false" title="${U.esc(u.nombre)}">${userPhoto}<span class="user-name-text">Usuario: ${U.esc(u.nombre)}</span><span class="user-menu-caret" aria-hidden="true"></span></button><div class="user-menu-dropdown" id="user-menu-dropdown" role="menu" hidden><button class="user-menu-logout" id="logout" type="button" role="menuitem">Cerrar sesión</button></div></div>`
      ].join('') : `${link('', 'Inicio', '#/')}${link('login', 'Iniciar sesión', '#/login')}<a class="btn sm" href="#/registro">Registrarse</a>`}</nav></div></header>`;
    document.getElementById('burger').onclick = e => { const n = document.getElementById('nav'); n.classList.toggle('open'); e.currentTarget.setAttribute('aria-expanded', n.classList.contains('open')); };
    const lo = document.getElementById('logout');
    if (lo) lo.onclick = async () => { await U.api('/auth/logout', { method: 'POST' }); U.user = null; U.go('#/'); route(); U.toast('Sesión cerrada.', 'ok'); };
    refreshBadge();
  }
  function closeUserMenu(restoreFocus) {
    const menu = document.getElementById('user-menu-dropdown'), button = document.getElementById('user-menu-button');
    if (!menu || !button || menu.hidden) return;
    menu.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    if (restoreFocus) button.focus();
  }
  document.addEventListener('click', event => {
    const trigger = event.target.closest('#user-menu-button');
    if (trigger) {
      const menu = document.getElementById('user-menu-dropdown'), open = menu.hidden;
      menu.hidden = !open;
      trigger.setAttribute('aria-expanded', String(open));
      return;
    }
    if (!event.target.closest('.user-menu')) closeUserMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeUserMenu(true);
  });
  U.refreshHeader = () => header(parse().name);
  async function refreshBadge() {
    const b = document.getElementById('badge'); if (!b || !U.user) return;
    try { const { pendientes } = await U.api('/notificaciones/conteo'); b.hidden = !pendientes; b.textContent = pendientes > 9 ? '9+' : pendientes; } catch (e) {}
  }
  U.refreshBadge = refreshBadge;
  U.onUnauthorized = () => { if (U.user) { U.user = null; U.go('#/login'); U.toast('Tu sesión expiró. Inicia sesión de nuevo.', 'err'); } };

  async function route() {
    U.clearTimers();
    const ctx = parse(), view = document.getElementById('view');
    const def = routes[ctx.name];
    if (!def) { U.go('#/'); return; }
    if (!publicas.has(ctx.name) && !U.user) { U.flash = 'Inicia sesión para continuar.'; return U.go('#/login'); }
    if ((ctx.name === 'login' || ctx.name === 'registro') && U.user) return U.go('#/explorar');
    header(ctx.name);
    view.innerHTML = U.spinner(); window.scrollTo(0, 0);
    try { await U.modules[def[0]][def[1]](view, ctx); }
    catch (e) { view.innerHTML = `<div class="container">${U.empty('No pudimos cargar esta sección', e.message, '<a class="btn" href="#/explorar">Volver a explorar</a>')}</div>`; }
  }

  async function boot() {
    const redes = [
      ['Facebook', 'https://www.facebook.com/share/1DiCedFCw8/', '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13.4 21v-8h2.7l.4-3h-3.1V8.1c0-.9.3-1.5 1.6-1.5h1.7V3.9c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.1V10H7.2v3H10v8z"/></svg>'],
      ['Instagram', 'https://www.instagram.com/uni_loop10?utm_source=qr&amp;knvt=d3FrZjkwbDM1c3Rn', '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="18" cy="6" r="1.2" fill="currentColor"/></svg>'],
      ['TikTok', 'https://www.tiktok.com/@UniLoop?_r=1&amp;_t=ZS-9ASJlQitWRY', '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M19.6 8.3a7.1 7.1 0 0 1-4.1-1.3v8.4a5.4 5.4 0 1 1-4.7-5.3v3.2a2.3 2.3 0 1 0 1.6 2.2V2.5h3.1c.2 1.8 1.7 3.3 4.1 3.5z"/></svg>'],
      ['X', 'https://x.com/UniLoop', '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M18.9 2h3.4l-7.4 8.5 8.7 11.5h-6.8l-5.3-7-6.1 7H2l7.9-9.1L1.6 2h7l4.8 6.4zm-1.2 18h1.9L7.1 3.9H5.1z"/></svg>']
    ].map(([nombre, url, icono]) => `<a href="${url}" target="_blank" rel="noopener noreferrer" aria-label="${nombre}" title="${nombre}">${icono}</a>`).join('');
    document.getElementById('ftr').innerHTML = `<footer><div class="footer-about"><div><b>UNILOOP</b> · Comunidad de intercambio de la UNAH</div><small class="footer-copyright">© ${new Date().getFullYear()} UniLoop. Derechos de autor.</small></div><section class="footer-team" aria-label="Equipo de UniLoop"><div><b>GERENCIA GENERAL</b><span>Katherynne Johana Baca Montoya</span><small class="footer-role">Desarrolladora de la web</small></div><div><b>TECNOLOGÍA Y PLATAFORMA</b><span>Juan Daniel García Molina</span><span>José Roberto Zuniga Aguilera</span><span>Karen Noelia Cruz Jiménez</span></div><div><b>MARKETING Y PUBLICIDAD</b><span>Johana Melisa Oliva García</span><span>Juan Carlos Benitez Granados</span></div><div><b>ADMINISTRACIÓN Y FINANZAS</b><span>Heydy Julieth Paredes Monge</span><span>Jonathan Estiven Hernández Gomez</span></div><div><b>ATENCIÓN AL CLIENTE</b><span>Ivana Raquel Valle Baca</span><span>José Roberto Elvir Diaz</span></div></section><span class="footer-tagline">Reutiliza, ahorra y cuida el planeta.</span><nav class="social-links" aria-label="Nuestras redes sociales"><span class="social-links-label">NUESTRAS REDES SOCIALES</span>${redes}</nav></footer>`;
    try { U.config = await U.api('/articulos/config'); const me = await U.api('/auth/me'); U.user = me.user; }
    catch (e) { document.getElementById('view').innerHTML = `<div class="container">${U.empty('No hay conexión con el servidor', 'Verifica que el servidor esté en marcha e intenta de nuevo.')}</div>`; return; }
    window.addEventListener('hashchange', route);
    U.interval = U.interval; setInterval(refreshBadge, 15000);
    route();
  }
  boot();
})();
