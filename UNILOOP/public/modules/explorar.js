(function () {
  const U = window.UL, e = U.esc;
  const opts = (arr, all) => `<option value="">${all}</option>` + arr.map(x => `<option value="${e(x.v ?? x)}">${e(x.t ?? x)}</option>`).join('');

  U.modules.explorar = {
    async lista(view, ctx) {
      const c = U.config;
      view.innerHTML = `<div class="container explore-page"><h1>Explorar artículos</h1><p>Encuentra lo que necesitas y ofrece lo que puedes intercambiar.</p>
      <form class="card filters" id="f" style="margin:18px 0" onsubmit="return false">
        <label class="f grow">Buscar<input name="q" type="search" placeholder="Ej. calculadora, Física II" maxlength="60"></label>
        <label class="f">Categoría<select name="categoria">${opts(c.categorias.map(x => ({ v: x.id, t: x.nombre })), 'Todas')}</select></label>
        <label class="f">Estado<select name="estado">${opts(c.estados, 'Todos')}</select></label>
        <label class="f">Sede<select name="sede">${opts(c.sedes, 'Todas')}</select></label>
        <label class="f" style="flex:0 0 auto;flex-direction:row;align-items:center;min-height:44px"><input type="checkbox" name="disponibles" value="1" checked> Solo disponibles</label>
        <button class="btn o" type="reset" id="clr" style="flex:0 0 auto">Limpiar</button></form>
      <div class="filter-chips" id="chips"></div>
      <div class="small mute" id="count" style="margin-bottom:12px"></div><div id="res"></div></div>`;
      const f = view.querySelector('#f'), res = view.querySelector('#res'), count = view.querySelector('#count');
      if (ctx.query.categoria) f.categoria.value = ctx.query.categoria;
      const chips = view.querySelector('#chips');
      chips.innerHTML = `<button type="button" data-category="" class="${ctx.query.categoria ? '' : 'on'}">Todos</button>` +
        c.categorias.map(x => `<button type="button" data-category="${e(x.id)}" class="${ctx.query.categoria === x.id ? 'on' : ''}">${e(x.nombre)}</button>`).join('');
      chips.addEventListener('click', ev => {
        const button = ev.target.closest('[data-category]');
        if (!button) return;
        chips.querySelectorAll('button').forEach(b => b.classList.remove('on'));
        button.classList.add('on');
        f.categoria.value = button.dataset.category;
        load();
      });
      let t, seq = 0;
      const load = async () => {
        const my = ++seq; res.innerHTML = U.spinner();
        const p = new URLSearchParams(); new FormData(f).forEach((v, k) => v && p.set(k, v));
        try {
          const list = await U.api('/articulos?' + p); if (my !== seq) return;
          count.textContent = `${list.length} artículo${list.length === 1 ? '' : 's'} encontrado${list.length === 1 ? '' : 's'}`;
          res.innerHTML = list.length ? `<div class="grid">${list.map(a => U.card(a)).join('')}</div>` :
            U.empty('No encontramos artículos', 'Prueba con otros filtros o publica el artículo que otros estudiantes podrían estar buscando.', '<a class="btn" href="#/publicar">Publicar un artículo</a>');
          U.bindPropose(res);
        } catch (err) { res.innerHTML = U.empty('Error al cargar', err.message); }
      };
      f.addEventListener('input', () => { clearTimeout(t); t = setTimeout(load, 250); });
      f.addEventListener('reset', () => setTimeout(load, 0));
      load();
    },

    async detalle(view, ctx) {
      const a = await U.api('/articulos/' + encodeURIComponent(ctx.param)), disp = a.disponibilidad === 'disponible';
      view.innerHTML = `<div class="container"><a href="#/explorar" class="mute">← Volver a explorar</a><div class="detail" style="margin-top:14px">
      <img class="big" src="${e(a.foto)}" alt="${e(a.nombre)}"><div><div class="eyebrow">${U.icon(a.icono, 16)} ${e(a.categoria)}</div><h1 style="margin:6px 0 10px">${e(a.nombre)}</h1>
      <span class="pill ${disp ? 'ok' : 'warn'}">${disp ? 'Disponible' : 'No disponible'}</span><p style="white-space:pre-wrap;margin-top:14px">${e(a.descripcion)}</p>
      <div class="kv"><b>Estado</b><span>${e(a.estado_conservacion)}</span><b>Busca a cambio</b><span>${e(a.desea_recibir)}</span><b>Sede</b><span>${e(a.sede)}</span><b>Publicado por</b><span>${e(a.propietario)}</span><b>Fecha</b><span>${U.fecha(a.creado_en)}</span></div>
      <div class="row">${a.es_mio ? `<a class="btn" href="#/publicar/${a.id}">Editar publicación</a>` :
        `${disp ? `<button class="btn" id="prop">Proponer intercambio</button>` : ''}<button class="btn od" id="rep">Reportar publicación</button>`}</div></div></div></div>`;
      const p = view.querySelector('#prop'); if (p) p.onclick = () => this.proponer(a.id);
      const r = view.querySelector('#rep'); if (r) r.onclick = () => this.reportar(a.id);
    },

    async proponer(id) {
      let mios; try { mios = await U.api('/articulos/mios?disponibles=1'); } catch (err) { return U.toast(err.message, 'err'); }
      if (!mios.length) { const m = U.modal(`<h3>Primero publica un artículo</h3><p>Para proponer un intercambio necesitas tener al menos un artículo disponible.</p><div class="row" style="justify-content:flex-end"><button class="btn o" data-c>Cerrar</button><a class="btn" href="#/publicar" data-c>Publicar artículo</a></div>`); m.querySelectorAll('[data-c]').forEach(b => b.addEventListener('click', m.close)); return; }
      const m = U.modal(`<h3 style="margin-bottom:12px">Proponer intercambio</h3><form class="form" id="pf"><div class="alert err" id="pm" hidden></div>
        <label class="f">¿Qué artículo ofreces?<select name="articulo_ofrecido_id">${mios.map(a => `<option value="${a.id}">${e(a.nombre)}</option>`).join('')}</select></label>
        <label class="f">Mensaje (opcional)<textarea name="mensaje" maxlength="300" placeholder="Cuéntale por qué te interesa…"></textarea></label>
        <div class="row" style="justify-content:flex-end"><button type="button" class="btn o" data-c>Cancelar</button><button class="btn" type="submit">Enviar propuesta</button></div></form>`);
      m.querySelector('[data-c]').onclick = m.close;
      const f = m.querySelector('#pf');
      f.onsubmit = async ev => {
        ev.preventDefault(); const d = Object.fromEntries(new FormData(f)); d.articulo_solicitado_id = id;
        try { await U.busy(f.querySelector('[type=submit]'), () => U.api('/propuestas', { method: 'POST', body: d })); m.close(); U.toast('Propuesta enviada. El propietario fue notificado.', 'ok'); }
        catch (err) { const box = m.querySelector('#pm'); box.textContent = err.message; box.hidden = false; }
      };
    },

    reportar(id) {
      const m = U.modal(`<h3 style="margin-bottom:12px">Reportar publicación</h3><form class="form" id="rf"><div class="alert err" id="rm" hidden></div>
        <label class="f">Motivo del reporte<textarea name="motivo" maxlength="300" required placeholder="Describe por qué esta publicación es inapropiada"></textarea></label>
        <div class="row" style="justify-content:flex-end"><button type="button" class="btn o" data-c>Cancelar</button><button class="btn d" type="submit">Enviar reporte</button></div></form>`);
      m.querySelector('[data-c]').onclick = m.close; const f = m.querySelector('#rf');
      f.onsubmit = async ev => {
        ev.preventDefault();
        try { await U.api(`/articulos/${id}/reportar`, { method: 'POST', body: Object.fromEntries(new FormData(f)) }); m.close(); U.toast('Gracias. Revisaremos tu reporte.', 'ok'); }
        catch (err) { const b = m.querySelector('#rm'); b.textContent = err.message; b.hidden = false; }
      };
    }
  };
})();
