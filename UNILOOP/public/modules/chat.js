(function () {
  const U = window.UL, e = U.esc;
  const PUNTOS = ['Biblioteca', 'Cafetería', 'Entrada principal', 'Plaza central'];
  const hora = iso => new Date(iso).toLocaleString('es-HN', { dateStyle: 'short', timeStyle: 'short' });

  U.modules.chat = {
    async render(view, ctx) {
      const id = ctx.param ? +ctx.param : null;
      const convs = await U.api('/chat/conversaciones');
      view.innerHTML = `<div class="container"><h1 style="margin-bottom:14px">Chats</h1>${convs.length ? `<div class="card chat ${id ? 'open' : ''}"><div class="list">${convs.map(c => `<a class="conv ${c.id === id ? 'on' : ''}" href="#/chat/${c.id}"><b>${e(c.otro.nombre)}</b><span class="small">${e(c.articulos)}</span><span class="small mute">${e(c.ultimo || 'Sin mensajes todavía')}</span></a>`).join('')}</div><div class="thread" id="th"></div></div>` :
        U.empty('Aún no tienes chats', 'El chat se habilita cuando una propuesta de intercambio es aceptada.', '<a class="btn" href="#/propuestas">Ver mis propuestas</a>')}</div>`;
      if (!convs.length) return;
      const th = view.querySelector('#th'), c = convs.find(x => x.id === id);
      if (!c) { th.innerHTML = '<div class="empty" style="margin:auto"><h3>Selecciona una conversación</h3><p>Elige un chat de la lista para ver los mensajes.</p></div>'; return; }
      const wa = (c.otro.whatsapp || '').replace(/\D/g, '');
      th.innerHTML = `<div class="thread-head"><a href="#/chat" class="small mute" id="back">← Chats</a><div class="row spread"><div><b>${e(c.otro.nombre)}</b><div class="small mute">${e(c.articulos)} · ${U.pill(c.estado)}</div></div>
        <div class="small">${wa ? `Contacto: <a style="color:var(--brand);font-weight:600" href="https://wa.me/${wa}" target="_blank" rel="noopener noreferrer">WhatsApp ${e(c.otro.whatsapp)}</a><br>` : 'El usuario aún no agregó su WhatsApp.<br>'}<span class="mute">${e(c.otro.correo)}</span></div></div></div>
        <div class="msgs" id="msgs" aria-live="polite"></div>
        <div class="compose"><div class="meet"><span class="small mute" style="align-self:center">Puntos de encuentro:</span>${PUNTOS.map(p => `<button type="button" data-p="${p}">${p}</button>`).join('')}</div>
        <form class="row" id="cf" style="flex-wrap:nowrap"><textarea id="txt" maxlength="500" rows="1" placeholder="Escribe un mensaje…" aria-label="Mensaje"></textarea><button class="btn" type="submit">Enviar</button></form><div class="small mute" id="cnt" style="text-align:right;margin-top:4px">0/500</div></div>`;
      const box = th.querySelector('#msgs'), txt = th.querySelector('#txt'); let last = 0, first = true;
      const pull = async () => {
        try {
          const ms = await U.api(`/chat/${id}/mensajes?despues=${last}`); if (!ms.length) return;
          const bottom = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
          box.insertAdjacentHTML('beforeend', ms.map(m => `<div class="msg ${m.mio ? 'mine' : 'theirs'}"><b>${m.mio ? 'Tú' : e(m.remitente)}</b>${e(m.contenido)}<small>${hora(m.creado_en)}</small></div>`).join(''));
          last = ms[ms.length - 1].id; if (first || bottom) box.scrollTop = box.scrollHeight; first = false;
        } catch (err) { /* reintenta en el siguiente ciclo */ }
      };
      await pull(); if (!box.children.length) box.innerHTML = '<p class="mute small" style="margin:auto;text-align:center">Aún no hay mensajes. Saluda y coordina dónde y cuándo se encontrarán en Ciudad Universitaria.</p>';
      U.interval(async () => { const hadHint = !box.querySelector('.msg'); await pull(); if (hadHint && box.querySelector('.msg')) box.querySelector('p')?.remove(); }, 4000);
      th.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { txt.value = (txt.value ? txt.value + ' ' : '') + `Propongo vernos en: ${b.dataset.p}.`; txt.dispatchEvent(new Event('input')); txt.focus(); });
      txt.addEventListener('input', () => { th.querySelector('#cnt').textContent = `${txt.value.length}/500`; });
      txt.addEventListener('keydown', ev => { if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); th.querySelector('#cf').requestSubmit(); } });
      th.querySelector('#cf').onsubmit = async ev => {
        ev.preventDefault(); const contenido = txt.value.trim(); if (!contenido) return;
        try { await U.api(`/chat/${id}/mensajes`, { method: 'POST', body: { contenido } }); txt.value = ''; th.querySelector('#cnt').textContent = '0/500'; box.querySelector('p')?.remove(); first = true; await pull(); }
        catch (err) { U.toast(err.message, 'err'); }
      };
    }
  };
})();
