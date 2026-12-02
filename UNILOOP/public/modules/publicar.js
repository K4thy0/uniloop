(function () {
  const U = window.UL, e = U.esc;
  const sel = (arr, cur) => arr.map(x => `<option value="${e(x.v ?? x)}" ${(x.v ?? x) == cur ? 'selected' : ''}>${e(x.t ?? x)}</option>`).join('');

  U.modules.publicar = {
    async form(view, ctx) {
      const id = ctx.param, c = U.config; let a = {};
      if (id) { a = await U.api('/articulos/' + encodeURIComponent(id)); if (!a.es_mio) throw new Error('Solo el propietario puede editar esta publicación.'); if (a.disponibilidad !== 'disponible') throw new Error('Este artículo ya está en un intercambio y no se puede editar.'); }
      view.innerHTML = `<div class="container"><h1>${id ? 'Editar publicación' : 'Publicar un artículo'}</h1><p class="mute">Los demás estudiantes verán esta información en Explorar.</p>
      <div class="detail" style="margin-top:20px;align-items:start"><form class="card panel form" id="f" novalidate><div class="alert err" id="m" hidden role="alert"></div>
        <label class="f">Nombre del artículo<input name="nombre" maxlength="80" required value="${e(a.nombre || '')}"></label>
        <div class="cols"><label class="f">Categoría<select name="categoria_id">${sel(c.categorias.map(x => ({ v: x.id, t: x.nombre })), a.categoria_id)}</select></label>
        <label class="f">Estado<select name="estado_conservacion">${sel(c.estados, a.estado_conservacion)}</select></label></div>
        <label class="f">Fotografía ${id ? '(deja vacío para conservar la actual)' : ''}<input type="file" name="foto" accept="image/jpeg,image/png,image/webp" ${id ? '' : 'required'}></label><small class="mute">JPG, PNG o WEBP · máximo 3 MB.</small>
        <label class="f">Descripción<textarea name="descripcion" maxlength="600" required>${e(a.descripcion || '')}</textarea></label>
        <label class="f">Sede universitaria<select name="sede">${sel(c.sedes, a.sede || U.user.sede)}</select></label>
        <label class="f">Artículo que deseas recibir a cambio<input name="desea_recibir" maxlength="120" required value="${e(a.desea_recibir || '')}"></label>
        <div class="row"><button class="btn" type="submit">${id ? 'Guardar cambios' : 'Publicar artículo'}</button><a class="btn o" href="#/mis-publicaciones">Cancelar</a></div></form>
        <div class="preview"><h3 style="margin-bottom:10px">Vista previa</h3><div id="pv" style="pointer-events:none"></div></div></div></div>`;
      const f = view.querySelector('#f'), m = view.querySelector('#m'), pv = view.querySelector('#pv'); let url = a.foto || '';
      const cat = () => c.categorias.find(x => x.id == f.categoria_id.value) || {};
      const draw = () => { pv.innerHTML = U.card({ id: 0, nombre: f.nombre.value || 'Nombre del artículo', categoria: cat().nombre || '', icono: cat().icono, estado_conservacion: f.estado_conservacion.value,
        descripcion: f.descripcion.value || 'La descripción aparecerá aquí.', desea_recibir: f.desea_recibir.value || '—', sede: f.sede.value, propietario: U.user.nombre, disponibilidad: 'disponible', foto: url || 'data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22/>', usuario_id: U.user.id }, true); };
      f.addEventListener('input', draw);
      f.foto.addEventListener('change', () => {
        const file = f.foto.files[0]; if (!file) return;
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { f.foto.value = ''; return U.toast('Formato no permitido. Usa JPG, PNG o WEBP.', 'err'); }
        if (file.size > 3 * 1024 * 1024) { f.foto.value = ''; return U.toast('La imagen supera los 3 MB.', 'err'); }
        if (url.startsWith('blob:')) URL.revokeObjectURL(url); url = URL.createObjectURL(file); draw();
      });
      draw();
      f.onsubmit = async ev => {
        ev.preventDefault(); m.hidden = true;
        try { await U.busy(f.querySelector('[type=submit]'), () => U.api(id ? '/articulos/' + id : '/articulos', { method: id ? 'PUT' : 'POST', body: new FormData(f) }));
          U.toast(id ? 'Publicación actualizada.' : '¡Artículo publicado! Ya aparece en Explorar.', 'ok'); U.go('#/mis-publicaciones'); }
        catch (err) { m.textContent = err.message; m.hidden = false; m.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
      };
    },

    async mias(view) {
      const list = await U.api('/articulos/mios');
      view.innerHTML = `<div class="container"><div class="row spread"><h1>Mis publicaciones</h1><a class="btn" href="#/publicar">+ Publicar artículo</a></div><div id="res" style="margin-top:20px"></div></div>`;
      const res = view.querySelector('#res');
      if (!list.length) { res.innerHTML = U.empty('Aún no has publicado nada', 'Publica un artículo que ya no uses para que otros estudiantes puedan proponerte un intercambio.', '<a class="btn" href="#/publicar">Publicar mi primer artículo</a>'); return; }
      res.innerHTML = `<div class="grid">${list.map(a => `<div>${U.card(a, true)}<div class="row" style="padding:10px 4px">
        <span class="pill ${a.disponibilidad === 'disponible' ? 'ok' : 'warn'}">${a.disponibilidad === 'disponible' ? 'Publicado y disponible' : 'En intercambio'}</span>
        ${a.pendientes ? `<a class="pill warn" href="#/propuestas">${a.pendientes} propuesta${a.pendientes > 1 ? 's' : ''} pendiente${a.pendientes > 1 ? 's' : ''}</a>` : ''}
        <span style="flex:1"></span>${a.disponibilidad === 'disponible' ? `<a class="btn o sm" href="#/publicar/${a.id}">Editar</a>` : ''}<button class="btn od sm" data-del="${a.id}">Eliminar</button></div></div>`).join('')}</div>`;
      res.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
        if (!await U.confirm('Esta publicación dejará de mostrarse y se cancelarán sus propuestas pendientes.', 'Eliminar')) return;
        try { await U.api('/articulos/' + b.dataset.del, { method: 'DELETE' }); U.toast('Publicación eliminada.', 'ok'); this.mias(view); } catch (err) { U.toast(err.message, 'err'); }
      });
    }
  };
})();
