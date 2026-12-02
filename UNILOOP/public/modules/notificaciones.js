(function () {
  const U = window.UL, e = U.esc;
  U.modules.notificaciones = {
    async render(view) {
      const list = await U.api('/notificaciones'), unread = list.filter(n => !n.leida).length;
      view.innerHTML = `<div class="container"><div class="row spread"><h1>Notificaciones</h1>${unread ? '<button class="btn o sm" id="all">Marcar todas como leídas</button>' : ''}</div><div style="margin-top:20px">${list.length ? list.map(n => `
        <div class="card notif ${n.leida ? '' : 'unread'}"><div><div>${e(n.descripcion)}</div><div class="small mute">${U.fecha(n.creado_en)}</div></div>
        <div class="row"><button class="btn sm" data-go="${n.id}" data-l="${e(U.safeLink(n.enlace))}">Ver</button>${n.leida ? '' : `<button class="btn o sm" data-r="${n.id}">Marcar como leída</button>`}</div></div>`).join('') :
        U.empty('No tienes notificaciones', 'Te avisaremos cuando recibas propuestas, mensajes o actualizaciones de tus intercambios.')}</div></div>`;
      const reload = () => { U.refreshBadge(); this.render(view); };
      view.querySelectorAll('[data-r]').forEach(b => b.onclick = async () => { await U.api(`/notificaciones/${b.dataset.r}/leer`, { method: 'POST' }); reload(); });
      view.querySelectorAll('[data-go]').forEach(b => b.onclick = async () => { await U.api(`/notificaciones/${b.dataset.go}/leer`, { method: 'POST' }); U.refreshBadge(); U.go(b.dataset.l); });
      const all = view.querySelector('#all'); if (all) all.onclick = async () => { await U.api('/notificaciones/leer-todas', { method: 'POST' }); reload(); };
    }
  };
})();
