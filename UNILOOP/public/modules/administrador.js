(function () {
  const U = window.UL, e = U.esc, view = document.getElementById('view');
  const headerArt = document.getElementById('admin-header-art');
  if (headerArt) headerArt.innerHTML = [['libros', 'Libros'], ['calculadoras', 'Calculadoras'], ['mochilas', 'Mochilas'], ['utiles', 'Útiles']]
    .map(([icon, label]) => `<div class="admin-header-item">${U.icon(icon, 24, 'var(--celeste)')}<span>${label}</span></div>`).join('');
  const tabs = [['stats', 'Estadísticas'], ['usuarios', 'Usuarios'], ['articulos', 'Publicaciones'], ['intercambios', 'Intercambios'], ['reportes', 'Reportes']];
  const table = (cols, rows) => rows.length ? `<div class="table-wrap"><table><thead><tr>${cols.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : U.empty('Sin registros', 'Todavía no hay datos en esta sección.');
  let cur = 'stats';

  function login(msg) {
    if (headerArt) headerArt.hidden = false;
    view.innerHTML = `<div class="container" style="max-width:460px"><form class="card panel form" id="f"><h2>Acceso administrativo</h2><img class="admin-login-logo" src="/assets/logo-home.png" alt="Logotipo de UNILOOP"><div class="alert err" id="m" ${msg ? '' : 'hidden'}>${e(msg || '')}</div>
      <label class="f">Correo<input name="correo" type="email" required></label><label class="f">Contraseña<input name="password" type="password" required></label><button class="btn" type="submit">Entrar</button><a class="small mute" href="/">← Volver a UNILOOP</a></form></div>`;
    const f = view.querySelector('#f'), m = view.querySelector('#m');
    f.onsubmit = async ev => { ev.preventDefault(); try { const r = await U.api('/auth/login', { method: 'POST', body: Object.fromEntries(new FormData(f)) }); U.user = r.user; start(); } catch (err) { m.textContent = err.message; m.hidden = false; } };
  }
  const sections = {
    async stats() {
      const s = await U.api('/admin/estadisticas'), max = Math.max(1, ...s.categorias.map(c => c.total));
      const k = [['Estudiantes registrados', s.estudiantes], ['Artículos publicados', s.articulos], ['Artículos disponibles', s.disponibles], ['Intercambios realizados', s.intercambios], ['Propuestas pendientes', s.propuestasPendientes], ['Reportes pendientes', s.reportesPendientes]];
      return `<div class="stats">${k.map(([t, v]) => `<div class="card stat"><b>${v}</b>${t}</div>`).join('')}</div><h3 style="margin:26px 0 12px">Categorías más utilizadas</h3><div class="card panel form">${s.categorias.map(c => `<div class="row" style="flex-wrap:nowrap"><span style="width:150px">${e(c.nombre)}</span><div style="flex:1"><div class="bar" style="width:${c.total / max * 100}%;min-width:4px"></div></div><b>${c.total}</b></div>`).join('')}</div>`;
    },
    async usuarios() {
      const l = await U.api('/admin/usuarios');
      return table(['Nombre', 'Correo', 'Carrera', 'Sede', 'Rol', 'Publicaciones', 'Registro', 'Estado', 'Acción'], l.map(u => [e(u.nombre), e(u.correo), e(u.carrera), e(u.sede), e(u.rol), u.publicaciones, U.fecha(u.creado_en),
        `<span class="pill ${u.estado === 'activo' ? 'ok' : 'bad'}">${u.estado}</span>`,
        u.rol === 'estudiante' ? (u.estado === 'activo' ? `<button class="btn od sm" data-act="suspender" data-id="${u.id}">Suspender</button>` : `<button class="btn sm" data-act="activar" data-id="${u.id}">Reactivar</button>`) : '—']));
    },
    async articulos() {
      const l = await U.api('/admin/articulos');
      return table(['Artículo', 'Categoría', 'Propietario', 'Sede', 'Disponibilidad', 'Reportes', 'Fecha', 'Acción'], l.map(a => [e(a.nombre), e(a.categoria), e(a.propietario), e(a.sede), a.disponibilidad === 'disponible' ? 'Disponible' : 'No disponible', a.reportes ? `<span class="pill bad">${a.reportes}</span>` : '0', U.fecha(a.creado_en), `<button class="btn od sm" data-del="${a.id}">Eliminar</button>`]));
    },
    async intercambios() {
      const l = await U.api('/admin/intercambios');
      return table(['#', 'Solicita', 'Propietario', 'Artículo solicitado', 'Artículo ofrecido', 'Estado', 'Fecha'], l.map(i => [i.id, e(i.solicitante), e(i.propietario), e(i.solicitado), e(i.ofrecido), U.pill(i.estado), U.fecha(i.creado_en)]));
    },
    async reportes() {
      const l = await U.api('/admin/reportes');
      return table(['Publicación', 'Propietario', 'Reportado por', 'Motivo', 'Fecha', 'Estado', 'Acciones'], l.map(r => [e(r.articulo), e(r.propietario), e(r.reportante), e(r.motivo), U.fecha(r.creado_en), `<span class="pill ${r.estado === 'pendiente' ? 'warn' : 'ok'}">${r.estado}</span>`,
        r.estado === 'pendiente' ? `<div class="row">${r.eliminado ? '' : `<button class="btn od sm" data-del="${r.articulo_id}">Eliminar publicación</button>`}<button class="btn o sm" data-res="${r.id}">Descartar</button></div>` : '—']));
    }
  };
  async function show() {
    if (headerArt) headerArt.hidden = true;
    document.getElementById('anav').innerHTML = tabs.map(t => `<button class="link ${t[0] === cur ? 'on' : ''}" data-t="${t[0]}" style="${t[0] === cur ? 'background:var(--soft);color:var(--brand-d)' : ''}">${t[1]}</button>`).join('') + '<a href="/">Ir a UNILOOP</a><button class="link" id="out">Salir</button>';
    document.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { cur = b.dataset.t; show(); });
    document.getElementById('out').onclick = async () => { await U.api('/auth/logout', { method: 'POST' }); U.user = null; login(); document.getElementById('anav').innerHTML = ''; };
    view.innerHTML = `<div class="container"><h1 style="margin-bottom:18px">${tabs.find(t => t[0] === cur)[1]}</h1><div id="c">${U.spinner()}</div></div>`;
    const c = view.querySelector('#c');
    try { c.innerHTML = await sections[cur](); } catch (err) { c.innerHTML = U.empty('No se pudo cargar', err.message); return; }
    const call = async (url, method, ok, conf) => { if (conf && !await U.confirm(conf.msg, conf.label)) return; try { await U.api(url, { method }); U.toast(ok, 'ok'); show(); } catch (err) { U.toast(err.message, 'err'); } };
    c.querySelectorAll('[data-act]').forEach(b => b.onclick = () => call(`/admin/usuarios/${b.dataset.id}/${b.dataset.act}`, 'POST', 'Cuenta actualizada.', b.dataset.act === 'suspender' ? { msg: 'El estudiante no podrá iniciar sesión.', label: 'Suspender' } : null));
    c.querySelectorAll('[data-del]').forEach(b => b.onclick = () => call(`/admin/articulos/${b.dataset.del}`, 'DELETE', 'Publicación eliminada.', { msg: 'La publicación se retirará y se notificará al propietario.', label: 'Eliminar' }));
    c.querySelectorAll('[data-res]').forEach(b => b.onclick = () => call(`/admin/reportes/${b.dataset.res}/resolver`, 'POST', 'Reporte descartado.'));
  }
  const start = () => (U.user && ['admin', 'moderador'].includes(U.user.rol)) ? show() : login(U.user ? 'Tu cuenta no tiene permisos de administración.' : '');
  U.api('/auth/me').then(r => { U.user = r.user; start(); }).catch(() => login());
})();
