(function () {
  const U = window.UL, e = U.esc;
  const sedeOpts = () => U.config.sedes.map(s => `<option>${e(s)}</option>`).join('');
  const msg = (el, t, ok) => { el.className = 'alert ' + (ok ? 'okk' : 'err'); el.textContent = t; el.hidden = false; };

  U.modules.auth = {
    async landing(view) {
      const cats = U.config.categorias.map(c => `<a class="card hover cat" href="#/explorar?categoria=${c.id}"><span>${U.icon(c.icono, 26)}</span>${e(c.nombre)}</a>`).join('');
      const logged = !!U.user;
      view.innerHTML = `
      <section class="hero"><div class="form" style="gap:20px"><span class="pill ok" style="align-self:flex-start;padding:6px 14px">Comunidad estudiantil UNAH</span>
        <h1>Dale una segunda vuelta a lo que ya no usas.</h1>
        <p>Publica, propón y coordina intercambios de libros, calculadoras, uniformes y más con otros estudiantes de la UNAH.</p>
        <div class="row"><a class="btn" href="#/explorar">Explorar artículos</a><a class="btn a" href="#/publicar">Publicar un artículo</a>${logged ? '' : '<a class="btn o" href="#/login">Iniciar sesión</a>'}</div></div>
        <div class="hero-art">
          <div class="hero-items left" aria-hidden="true">
            <div class="hero-item">${U.icon('libros', 26)}<span>Libros</span></div>
            <div class="hero-item">${U.icon('calculadoras', 26)}<span>Calculadoras</span></div>
          </div>
          <img src="/assets/logo-home.png" alt="Logotipo de UNILOOP">
          <div class="hero-items right" aria-hidden="true">
            <div class="hero-item">${U.icon('mochilas', 26)}<span>Mochilas</span></div>
            <div class="hero-item">${U.icon('utiles', 26)}<span>Útiles</span></div>
          </div>
        </div></section>
      <section class="container"><h2 style="margin-bottom:18px">Categorías</h2><div class="cats">${cats}</div></section>
      <section class="container"><div class="row spread" style="margin-bottom:18px"><h2>Artículos recientes</h2><a class="btn o sm" href="#/explorar">Ver todos</a></div><div id="rec">${U.spinner()}</div></section>
      <section class="band"><div class="in"><div><h3>Ahorro</h3><span>Consigue materiales sin comprarlos nuevos.</span></div><div><h3>Sostenibilidad</h3><span>Cada artículo reutilizado evita un desecho.</span></div><div><h3>Confianza</h3><span>Solo correos @unah.hn y @unah.edu.hn.</span></div><div><h3>Privacidad</h3><span>Tu contacto solo se comparte al aceptar un intercambio.</span></div></div></section>`;
      const r = await U.api('/articulos/recientes'), box = view.querySelector('#rec');
      box.innerHTML = r.length ? `<div class="grid">${r.map(a => U.card(a)).join('')}</div>` : U.empty('Aún no hay artículos', 'Sé el primero en publicar uno.', '<a class="btn" href="#/publicar">Publicar artículo</a>');
      U.bindPropose(box);
    },

    login(view) {
      view.innerHTML = `<div class="auth"><aside><h1>Bienvenido de vuelta.</h1><p>Inicia sesión con tu correo institucional para ver, publicar e intercambiar.</p><img class="auth-logo" src="/assets/logo-home.png" alt="Logotipo de UNILOOP"></aside>
      <main><form class="form" id="f" novalidate><h2>Iniciar sesión</h2><div class="alert err" id="m" hidden role="alert"></div>
      <label class="f">Correo institucional<input name="correo" type="email" autocomplete="username" placeholder="usuario@unah.hn" required></label>
      <label class="f">Contraseña<input name="password" type="password" autocomplete="current-password" required></label>
      <button class="btn" type="submit">Entrar</button><p class="mute" style="text-align:center;margin:0">¿Aún no tienes cuenta? <a href="#/registro" style="color:var(--brand);font-weight:600">Regístrate</a></p></form></main></div>`;
      const f = view.querySelector('#f'), m = view.querySelector('#m');
      if (U.flash) { msg(m, U.flash, false); U.flash = null; }
      if (U.info) { msg(m, U.info, true); U.info = null; }
      f.onsubmit = async ev => {
        ev.preventDefault(); m.hidden = true; const d = Object.fromEntries(new FormData(f));
        if (!d.correo || !d.password) return msg(m, 'Ingresa tu correo y contraseña.', false);
        try { const r = await U.busy(f.querySelector('button'), () => U.api('/auth/login', { method: 'POST', body: d })); U.user = r.user; U.toast(`¡Hola, ${r.user.nombre.split(' ')[0]}!`, 'ok'); U.go('#/explorar'); }
        catch (err) { msg(m, err.message, false); }
      };
    },

    registro(view) {
      view.innerHTML = `<div class="auth"><aside><h1>Intercambia con tu comunidad UNAH.</h1><p>Regístrate con tu correo institucional (@unah.hn o @unah.edu.hn) y empieza a publicar o encontrar lo que necesitas.</p><img class="auth-logo" src="/assets/logo-home.png" alt="Logotipo de UNILOOP"></aside>
      <main><form class="form" id="f" novalidate><h2>Crear cuenta</h2><div class="alert err" id="m" hidden role="alert"></div>
      <label class="f">Nombre completo<input name="nombre" autocomplete="name" required maxlength="80"></label>
      <label class="f">Correo institucional<input name="correo" type="email" autocomplete="username" placeholder="usuario@unah.hn" required></label>
      <div class="cols"><label class="f">Contraseña<input name="password" type="password" autocomplete="new-password" required></label><label class="f">Confirmar contraseña<input name="confirmar" type="password" autocomplete="new-password" required></label></div>
      <small class="mute">Mínimo 8 caracteres, con letras y números.</small>
      <label class="f">Carrera universitaria<input name="carrera" required maxlength="80"></label>
      <label class="f">Sede universitaria<select name="sede" required>${sedeOpts()}</select></label>
      <button class="btn" type="submit">Crear mi cuenta</button><p class="mute" style="text-align:center;margin:0">¿Ya tienes cuenta? <a href="#/login" style="color:var(--brand);font-weight:600">Inicia sesión</a></p></form></main></div>`;
      const f = view.querySelector('#f'), m = view.querySelector('#m');
      f.onsubmit = async ev => {
        ev.preventDefault(); m.hidden = true; const d = Object.fromEntries(new FormData(f));
        if (!/^[^@\s]+@(unah\.hn|unah\.edu\.hn)$/i.test(d.correo)) return msg(m, 'Solo se permiten correos institucionales @unah.hn o @unah.edu.hn.', false);
        if (d.password !== d.confirmar) return msg(m, 'Las contraseñas no coinciden.', false);
        try { const r = await U.busy(f.querySelector('button'), () => U.api('/auth/registro', { method: 'POST', body: d })); U.info = r.mensaje; U.go('#/login'); }
        catch (err) { msg(m, err.message, false); }
      };
    }
  };
})();
