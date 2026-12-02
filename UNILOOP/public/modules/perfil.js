(function () {
  const U = window.UL, e = U.esc;
  U.modules.perfil = {
    async render(view) {
      const { user: u, stats } = await U.api('/perfil');
      const av = u.foto ? `<img class="avatar" src="${e(u.foto)}" alt="Foto de perfil">` : `<div class="avatar" aria-hidden="true">${e(u.nombre[0])}</div>`;
      view.innerHTML = `<div class="container"><h1 style="margin-bottom:18px">Mi perfil</h1>
      <div class="card panel row" style="gap:22px;margin-bottom:20px">${av}<div style="flex:1;min-width:220px"><h2>${e(u.nombre)}</h2><div class="mute">${e(u.carrera)} · ${e(u.sede)}</div>
        <div class="small mute">${e(u.correo)}</div><div class="small mute">Miembro desde ${new Date(u.creado_en).toLocaleDateString('es-HN', { dateStyle: 'long' })}</div>
        <label class="btn o sm" style="margin-top:10px;cursor:pointer">Cambiar fotografía<input type="file" id="ph" accept="image/jpeg,image/png,image/webp" hidden></label></div></div>
      <p class="small mute">Tu correo y WhatsApp solo se muestran al estudiante con quien tengas un intercambio aceptado.</p>
      <div class="stats" style="margin-bottom:24px"><a class="card hover stat" href="#/mis-publicaciones"><b>${stats.publicaciones}</b>Publicaciones</a><a class="card hover stat" href="#/propuestas?tab=enviadas"><b>${stats.enviadas}</b>Propuestas enviadas</a>
        <a class="card hover stat" href="#/propuestas?tab=recibidas"><b>${stats.recibidas}</b>Propuestas recibidas</a><a class="card hover stat" href="#/propuestas?tab=historial"><b>${stats.intercambios}</b>Intercambios</a></div>
      <div class="detail" style="align-items:start"><form class="card panel form" id="pf"><h3>Editar información</h3><div class="alert err" id="pm" hidden></div>
        <label class="f">Nombre completo<input name="nombre" value="${e(u.nombre)}" maxlength="80" required></label>        <label class="f">Carrera<input name="carrera" value="${e(u.carrera)}" maxlength="80" required></label>
        <label class="f">Sede<select name="sede">${U.config.sedes.map(s => `<option ${s === u.sede ? 'selected' : ''}>${e(s)}</option>`).join('')}</select></label>
        <button class="btn" type="submit">Guardar cambios</button></form>
        <form class="card panel form" id="wf"><h3>Cambiar contraseña</h3><div class="alert err" id="wm" hidden></div>
        <label class="f">Contraseña actual<input name="actual" type="password" autocomplete="current-password" required></label><label class="f">Nueva contraseña<input name="nueva" type="password" autocomplete="new-password" required></label>
        <button class="btn o" type="submit">Actualizar contraseña</button></form></div>
      <div style="margin-top:24px"><button class="btn od" id="out">Cerrar sesión</button></div></div>`;
      view.querySelector('#ph').onchange = async ev => {
        const f = ev.target.files[0]; if (!f) return;
        if (f.size > 3 * 1024 * 1024) return U.toast('La imagen supera los 3 MB.', 'err');
        const fd = new FormData(); fd.append('foto', f);
        try { const { foto } = await U.api('/perfil/foto', { method: 'POST', body: fd }); U.user.foto = foto; U.refreshHeader(); U.toast('Fotografía actualizada.', 'ok'); this.render(view); } catch (err) { U.toast(err.message, 'err'); }
      };
      const bind = (id, mid, fn) => { const f = view.querySelector(id), m = view.querySelector(mid); f.onsubmit = async ev => { ev.preventDefault(); m.hidden = true; try { await U.busy(f.querySelector('[type=submit]'), () => fn(Object.fromEntries(new FormData(f)))); } catch (err) { m.textContent = err.message; m.hidden = false; } }; };
      bind('#pf', '#pm', async d => { await U.api('/perfil', { method: 'PUT', body: d }); U.user = (await U.api('/auth/me')).user; U.refreshHeader(); U.toast('Perfil actualizado.', 'ok'); this.render(view); });
      bind('#wf', '#wm', async d => { await U.api('/perfil/password', { method: 'PUT', body: d }); U.toast('Contraseña actualizada.', 'ok'); view.querySelector('#wf').reset(); });
      view.querySelector('#out').onclick = () => document.getElementById('logout').click();
    }
  };
})();
