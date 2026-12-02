// Utilidades compartidas por la app y el panel administrativo
(function () {
  const UL = window.UL = { user: null, config: null, modules: {}, timers: [] };
  UL.esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  UL.fecha = iso => iso ? new Date(iso).toLocaleString('es-HN', { dateStyle: 'medium', timeStyle: 'short' }) : '';
  UL.spinner = () => '<div class="spin" role="status" aria-label="Cargando"></div>';
  UL.api = async (url, opts = {}) => {
    const o = { credentials: 'same-origin', ...opts, headers: { ...(opts.headers || {}) } };
    if (o.body && !(o.body instanceof FormData) && typeof o.body !== 'string') { o.body = JSON.stringify(o.body); o.headers['Content-Type'] = 'application/json'; }
    const r = await fetch('/api' + url, o); let d = {};
    try { d = await r.json(); } catch (e) {}
    if (!r.ok) { const e = new Error(d.error || 'Ocurrió un error inesperado.'); e.status = r.status; if (r.status === 401 && UL.onUnauthorized) UL.onUnauthorized(); throw e; }
    return d;
  };
  UL.toast = (msg, type = '') => {
    let box = document.getElementById('toasts'); if (!box) { box = document.createElement('div'); box.id = 'toasts'; box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
    const t = document.createElement('div'); t.className = 'toast ' + type; t.textContent = msg; box.appendChild(t); setTimeout(() => t.remove(), 4200);
  };
  UL.modal = html => {
    const o = document.createElement('div'); o.className = 'overlay'; o.innerHTML = `<div class="modal" role="dialog" aria-modal="true">${html}</div>`;
    const close = () => o.remove(); o.addEventListener('click', e => { if (e.target === o) close(); });
    document.body.appendChild(o); o.close = close; return o;
  };
  UL.confirm = (msg, label = 'Confirmar', danger = true) => new Promise(res => {
    const m = UL.modal(`<h3 style="margin-bottom:10px">¿Estás seguro?</h3><p>${UL.esc(msg)}</p><div class="row" style="justify-content:flex-end;margin-top:18px"><button class="btn o" data-n>Cancelar</button><button class="btn ${danger ? 'd' : ''}" data-y>${UL.esc(label)}</button></div>`);
    m.querySelector('[data-n]').onclick = () => { m.close(); res(false); }; m.querySelector('[data-y]').onclick = () => { m.close(); res(true); };
  });
  UL.interval = (fn, ms) => UL.timers.push(setInterval(fn, ms));
  UL.clearTimers = () => { UL.timers.forEach(clearInterval); UL.timers = []; };
  UL.busy = async (btn, fn) => { const t = btn.textContent; btn.disabled = true; btn.textContent = 'Procesando…'; try { return await fn(); } finally { btn.disabled = false; btn.textContent = t; } };
  const P = {
    libros: '<path d="M5 4h10a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h10"/>',
    calculadoras: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h2M12 12h2M8 16h2M12 16h2"/>',
    utiles: '<path d="M4 20l1-4L17 4l3 3L8 19z"/>', tecnologia: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8"/>',
    uniformes: '<path d="M8 4l-5 4 3 3 2-1v10h8V10l2 1 3-3-5-4a4 4 0 0 1-8 0z"/>', ropa: '<path d="M12 3a2 2 0 0 1 2 2c0 1-2 2-2 3l9 6H3l9-6"/>',
    mochilas: '<rect x="5" y="7" width="14" height="14" rx="4"/><path d="M9 7V5a3 3 0 0 1 6 0v2M9 14h6"/>', otros: '<circle cx="6" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="18" cy="12" r="1.5"/>'
  };
  UL.icon = (n, s = 24, c = 'var(--brand)') => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || P.otros}</svg>`;
  UL.estadoBadge = { pendiente: ['warn', 'Pendiente'], aceptada: ['ok', 'Aceptada'], rechazada: ['bad', 'Rechazada'], cancelada: ['bad', 'Cancelada'], acordado: ['warn', 'Acordado'], completado: ['ok', 'Completado'] };
  UL.pill = e => { const [c, t] = UL.estadoBadge[e] || ['', e]; return `<span class="pill ${c}">${t}</span>`; };
  UL.card = (a, mine) => {
    const disp = a.disponibilidad === 'disponible';
    const acciones = mine ? '' : (disp && UL.user && a.usuario_id !== UL.user.id ? `<button class="btn sm" data-propose="${a.id}">Proponer intercambio</button>` : '');
    return `<article class="card item"><a class="item-img" href="#/articulo/${a.id}"><img src="${UL.esc(a.foto)}" alt="${UL.esc(a.nombre)}" loading="lazy"><span class="chip ${disp ? 'ok' : 'warn'}">${disp ? 'Disponible' : 'No disponible'}</span></a>
    <div class="item-body"><div class="eyebrow">${UL.icon(a.icono, 16)} ${UL.esc(a.categoria)} · ${UL.esc(a.estado_conservacion)}</div><h3>${UL.esc(a.nombre)}</h3>
    <p class="mute clamp">${UL.esc(a.descripcion)}</p><p class="small" style="margin:0"><b>Busca a cambio:</b> ${UL.esc(a.desea_recibir)}</p>
    <p class="small mute" style="margin:0">${UL.esc(a.sede)} · ${UL.esc(a.propietario)}</p>
    <div class="row"><a class="btn o sm" href="#/articulo/${a.id}">Ver detalles</a>${acciones}</div></div></article>`;
  };
  UL.bindPropose = root => root.querySelectorAll('[data-propose]').forEach(b => b.addEventListener('click', () => UL.modules.explorar.proponer(+b.dataset.propose)));
  UL.empty = (titulo, texto, accion = '') => `<div class="empty"><div>${UL.icon('otros', 44, 'var(--line)')}</div><h3>${UL.esc(titulo)}</h3><p>${UL.esc(texto)}</p>${accion}</div>`;
  UL.safeLink = l => (typeof l === 'string' && /^#\/[a-z0-9\-\/?=]*$/i.test(l)) ? l : '#/notificaciones';
})();
