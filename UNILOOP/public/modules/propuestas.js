(function () {
  const U = window.UL, e = U.esc;
  const TABS = [['recibidas', 'Recibidas'], ['enviadas', 'Enviadas'], ['pendientes', 'Pendientes'], ['aceptadas', 'Aceptadas'], ['rechazadas', 'Rechazadas'], ['historial', 'Historial de intercambios']];
  const URLS = { recibidas: '?tipo=recibidas', enviadas: '?tipo=enviadas', pendientes: '?estado=pendiente', aceptadas: '?estado=aceptada', rechazadas: '?estado=rechazada', historial: '/historial' };
  const thumb = u => u ? `<img src="${e(u)}" alt="">` : '<span class="thumb"></span>';

  U.modules.propuestas = {
    async render(view, ctx) {
      const tab = TABS.some(t => t[0] === ctx.query.tab) ? ctx.query.tab : 'recibidas';
      view.innerHTML = `<div class="container"><h1>Propuestas de intercambio</h1><div class="tabs" role="tablist">${TABS.map(t => `<button role="tab" data-t="${t[0]}" class="${t[0] === tab ? 'on' : ''}">${t[1]}</button>`).join('')}</div><div id="res">${U.spinner()}</div></div>`;
      view.querySelectorAll('[data-t]').forEach(b => b.onclick = () => U.go('#/propuestas?tab=' + b.dataset.t));
      const res = view.querySelector('#res'), list = await U.api('/propuestas' + URLS[tab]), me = U.user.id;
      if (!list.length) { res.innerHTML = U.empty('Nada por aquí todavía', tab === 'enviadas' ? 'Cuando propongas un intercambio aparecerá en esta sección.' : 'Las propuestas aparecerán aquí cuando existan.', '<a class="btn" href="#/explorar">Explorar artículos</a>'); return; }
      res.innerHTML = list.map(p => {
        const soyProp = p.propietario_id === me, estado = tab === 'historial' ? p.intercambio_estado : p.estado;
        let acc = '';
        if (p.estado === 'pendiente' && soyProp) acc = `<button class="btn sm" data-ok="${p.id}">Aceptar</button><button class="btn od sm" data-no="${p.id}">Rechazar</button>`;
        else if (p.estado === 'pendiente') acc = `<button class="btn od sm" data-cancel="${p.id}">Cancelar propuesta</button>`;
        if (p.conversacion_id) acc += `<a class="btn o sm" href="#/chat/${p.conversacion_id}">Abrir chat</a>`;
        if (p.intercambio_estado === 'acordado') acc += `<button class="btn a sm" data-done="${p.intercambio_id}">Marcar como completado</button>`;
        return `<article class="card prop"><div class="row spread"><span class="small mute">${soyProp ? 'Recibida de' : 'Enviada a'} <b>${e(soyProp ? p.solicitante : p.propietario)}</b> · ${U.fecha(p.creado_en)}</span>${U.pill(estado)}</div>
        <div class="swap"><div class="a">${thumb(p.sol_foto)}<div><div class="small mute">Artículo solicitado</div><b>${e(p.sol_nombre)}</b><div class="small mute">de ${e(p.propietario)}</div></div></div><div class="arrow">⇄</div>
        <div class="a">${thumb(p.of_foto)}<div><div class="small mute">Artículo ofrecido</div><b>${e(p.of_nombre)}</b><div class="small mute">de ${e(p.solicitante)}</div></div></div></div>
        ${p.mensaje ? `<div class="small" style="background:var(--bg);padding:10px 14px;border-radius:12px">“${e(p.mensaje)}”</div>` : ''}${acc ? `<div class="row">${acc}</div>` : ''}</article>`;
      }).join('');
      const act = (sel, fn) => res.querySelectorAll(sel).forEach(b => b.onclick = () => fn(b));
      const run = async (fn, ok) => { try { await fn(); U.toast(ok, 'ok'); U.refreshBadge(); this.render(view, ctx); } catch (err) { U.toast(err.message, 'err'); this.render(view, ctx); } };
      act('[data-ok]', b => U.confirm('Ambos artículos pasarán a no disponibles y se habilitará el chat.', 'Aceptar', false).then(y => y && run(async () => { const r = await U.api(`/propuestas/${b.dataset.ok}/aceptar`, { method: 'POST' }); U.toast('Propuesta aceptada.', 'ok'); U.go('#/chat/' + r.conversacion_id); }, 'Listo')));
      act('[data-no]', b => U.confirm('El estudiante será notificado del rechazo.', 'Rechazar').then(y => y && run(() => U.api(`/propuestas/${b.dataset.no}/rechazar`, { method: 'POST' }), 'Propuesta rechazada.')));
      act('[data-cancel]', b => U.confirm('Se cancelará tu propuesta pendiente.', 'Cancelar propuesta').then(y => y && run(() => U.api(`/propuestas/${b.dataset.cancel}`, { method: 'DELETE' }), 'Propuesta cancelada.')));
      act('[data-done]', b => U.confirm('Confirma que el intercambio ya se realizó.', 'Sí, completado', false).then(y => y && run(() => U.api(`/propuestas/intercambios/${b.dataset.done}/completar`, { method: 'POST' }), 'Intercambio completado.')));
    }
  };
})();
