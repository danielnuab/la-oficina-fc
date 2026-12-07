/* =========================================================
   Noticias del club: homenajes (día del abogado, del
   ingeniero…), cumpleaños, comunicados y actividades.
   Un administrador cuelga la foto desde el panel y la web
   la muestra bajo el próximo evento.

   Dónde vive cada cosa:
   - la ficha (título, fecha, tipo, texto) va en club/datos y
     se publica en publico/noticias, que la web lee sin sesión;
   - cada imagen va sola en publico/noticia-{id} y la web la
     baja únicamente cuando su tarjeta entra en pantalla.
   Mientras no haya nada publicado se usan las de contenido.js
   (LO.NOTICIAS, con la imagen en assets/noticias).
   ========================================================= */
(function () {
  const { U, Store, Auth } = LO;
  const ico = LO.ico, esc = U.esc;
  const N = LO.Noti = {};
  const LADO = 1280;      // lado mayor de la imagen guardada
  const TOPE = 900000;    // un documento de Firestore admite 1 MB
  const EN_WEB = 6;       // cuántas se muestran en la página
  const cache = new Map();  // id → dataURL (o null si no hay imagen)

  N.TIPOS = {
    homenaje: { t: "Homenaje", ico: "trophy" },
    cumpleanos: { t: "Cumpleaños", ico: "gift" },
    comunicado: { t: "Comunicado", ico: "broadcast" },
    actividad: { t: "Actividad", ico: "calendar" },
    logro: { t: "Reconocimiento", ico: "star" }
  };
  const tipo = x => N.TIPOS[x] || N.TIPOS.comunicado;
  const limpia = n => n && n.id && n.t && /^\d{4}-\d{2}-\d{2}$/.test(n.fecha || "");
  const orden = (a, b) => b.fecha.localeCompare(a.fecha) || String(b.creado || "").localeCompare(String(a.creado || ""));

  /* ---------------- de dónde sale la lista ---------------- */
  N.publicas = null;  // publico/noticias (web sin sesión)
  N.propias = () => (Store.data.noticias || []).filter(limpia);
  N.lista = () => {
    // con sesión de administrador manda lo que diga el panel, al instante
    if (Auth.esAdmin() && LO.Nube && LO.Nube.perfil) return N.propias().slice().sort(orden);
    const nube = N.publicas;
    return (nube && nube.length ? nube : (LO.NOTICIAS || []).filter(limpia)).slice().sort(orden);
  };
  N.cargar = async () => {
    if (Auth.esAdmin() && LO.Nube && LO.Nube.perfil) return true;
    const d = await LO.Agenda.leerPublico("noticias");
    if (!d || !Array.isArray(d.lista)) return false;
    N.publicas = d.lista.filter(limpia);
    return true;
  };
  // la imagen: la del código si la noticia viene de contenido.js, si no la de la nube
  N.imagen = async n => {
    if (n.url) return n.url;
    if (cache.has(n.id)) return cache.get(n.id);
    const d = await LO.Agenda.leerDoc("publico/noticia-" + n.id);
    const img = d && typeof d.img === "string" && /^data:image\//.test(d.img) ? d.img : null;
    cache.set(n.id, img);
    return img;
  };

  /* ---------------- la tira de la página web ---------------- */
  const cuenta = n => {
    const d = U.diasEntre(U.hoy(), n.fecha);
    return d > 1 ? `Faltan ${d} días` : d === 1 ? "Es mañana" : d === 0 ? "¡Es hoy!" : "";
  };
  const lupa = `<span class="cw-lupa">${ico("search")}Ampliar</span>`;
  const tarjeta = (n, i) => {
    const tp = tipo(n.tipo), falta = cuenta(n);
    return `<article class="noti rv" style="--d:${(i % 3) * 90}ms">
      <button class="noti-marco cargando" data-noti="${esc(n.id)}" aria-label="Ampliar: ${esc(n.t)}">
        <img alt="${esc(n.t)}"><span class="giro" aria-hidden="true"></span>${lupa}
      </button>
      <div class="noti-txt">
        <span class="noti-chip">${ico(tp.ico)}${esc(tp.t)}</span>
        <h3>${esc(n.t)}</h3>
        <p class="noti-fecha">${ico("calendar")}<span>${esc(U.cap(U.fechaLarga(n.fecha)))}</span>${falta ? `<em>${falta}</em>` : ""}</p>
        ${n.d ? `<p class="noti-bajada">${esc(n.d)}</p>` : ""}
      </div></article>`;
  };

  let mirar = null;
  N.pintar = cont => {
    if (!cont) return;
    const lista = N.lista().slice(0, EN_WEB);
    cont.hidden = !lista.length;
    if (!lista.length) { cont.innerHTML = ""; return; }
    cont.innerHTML = `<div class="noti-bloque">
      <div class="noti-cab rv">
        <div><p class="ceja">Del club</p><h2 class="titulo">Noticias y <span class="rojo">homenajes</span></h2></div>
        <p class="bajada">Los saludos, comunicados y actividades que publica la directiva de La Oficina FC.</p>
      </div>
      <div class="noti-grid">${lista.map(tarjeta).join("")}</div></div>`;

    // cada imagen se baja recién cuando su tarjeta se acerca a la pantalla
    if (mirar) mirar.disconnect();
    mirar = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { mirar.unobserve(e.target); pintarImagen(e.target, lista); } }), { rootMargin: "300px" });
    U.$$("[data-noti]", cont).forEach(b => mirar.observe(b));

    cont.onclick = async e => {
      const b = e.target.closest("[data-noti]");
      if (!b) return;
      const n = lista.find(x => x.id === b.dataset.noti);
      const src = n && await N.imagen(n);
      if (src) visor(src, n.t);
    };
  };
  async function pintarImagen(b, lista) {
    const n = lista.find(x => x.id === b.dataset.noti);
    if (!n) return;
    const src = await N.imagen(n);
    const art = b.closest(".noti");
    if (!src) { if (art) art.remove(); return; }   // sin imagen la tarjeta no aporta nada
    const im = b.querySelector("img");
    im.onload = () => b.classList.remove("cargando");
    im.src = src;
    if (im.complete) b.classList.remove("cargando");
  }
  function visor(src, etiqueta) {
    const v = document.createElement("div");
    v.className = "cw-visor"; v.setAttribute("role", "dialog"); v.setAttribute("aria-label", etiqueta || "Imagen ampliada");
    v.innerHTML = `<img src="${src}" alt=""><button class="btn-icono cw-cerrar" aria-label="Cerrar">${ico("x")}</button>`;
    const cerrar = () => { v.remove(); removeEventListener("keydown", tecla); document.body.classList.remove("sin-scroll"); };
    const tecla = ev => { if (ev.key === "Escape") cerrar(); };
    v.addEventListener("click", cerrar); addEventListener("keydown", tecla);
    document.body.append(v); document.body.classList.add("sin-scroll");
  }

  /* ---------------- preparar la imagen que se sube ---------------- */
  async function abrirImagen(file) {
    if ("createImageBitmap" in window) { try { return await createImageBitmap(file, { imageOrientation: "from-image" }); } catch { } }
    return new Promise((ok, mal) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => mal(new Error("No se pudo leer la imagen")); im.src = URL.createObjectURL(file); });
  }
  async function prepararImagen(file) {
    const img = await abrirImagen(file);
    const k = Math.min(1, LADO / Math.max(img.width, img.height));
    const W = Math.round(img.width * k), H = Math.round(img.height * k);
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const x = cv.getContext("2d");
    x.fillStyle = "#ffffff"; x.fillRect(0, 0, W, H);   // los PNG con transparencia no salen negros
    x.drawImage(img, 0, 0, W, H);
    if (img.close) img.close();
    let q = .86, url = cv.toDataURL("image/jpeg", q);
    while (url.length > TOPE && q > .42) { q -= .08; url = cv.toDataURL("image/jpeg", q); }
    if (url.length > TOPE) {
      const c2 = document.createElement("canvas"); c2.width = Math.round(W * .72); c2.height = Math.round(H * .72);
      c2.getContext("2d").drawImage(cv, 0, 0, c2.width, c2.height);
      url = c2.toDataURL("image/jpeg", .7);
    }
    if (url.length > TOPE) throw new Error("La imagen pesa demasiado, incluso reducida");
    return url;
  }

  /* ---------------- panel: publicar, editar y quitar ---------------- */
  const enNube = () => LO.Nube && LO.Nube.perfil;
  async function guardarImagen(n, img) {
    cache.set(n.id, img);
    if (enNube()) await LO.Nube.noticiaPublicar(n.id, { img, t: n.t, fecha: n.fecha, tipo: n.tipo || "comunicado" });
  }

  async function editar(n) {
    const nueva = !n;
    let img = null;   // dataURL nuevo, si el administrador elige una imagen
    const base = n || { id: U.uid(), t: "", d: "", tipo: "homenaje", fecha: U.hoy() };
    const opciones = Object.entries(N.TIPOS).map(([k, v]) => `<option value="${k}" ${base.tipo === k ? "selected" : ""}>${esc(v.t)}</option>`).join("");
    const res = await LO.modal({
      titulo: nueva ? "Publicar noticia" : "Editar noticia",
      ancho: "modal-ancho",
      html: `<form class="form-grid" onsubmit="return false">
        <div class="col-2">
          <p class="etiqueta">Foto o arte ${nueva ? "" : "<small>(déjala como está si no la vas a cambiar)</small>"}</p>
          <label class="noti-subir" data-subir>
            <input type="file" accept="image/*" hidden>
            <span class="ns-vacio">${ico("upload")}<b>Elige la imagen</b><small>El arte del homenaje, el comunicado o la foto de la actividad. Se guarda reducida (lado mayor ${LADO} px).</small></span>
            <span class="ns-lleno" hidden><img alt="Vista previa"><span class="ns-cambiar">${ico("refresh")} Cambiar imagen</span></span>
          </label>
        </div>
        <label class="campo col-2"><span>Título</span><input name="t" maxlength="80" value="${esc(base.t)}" placeholder="Ej.: Homenaje por el Día del Odontólogo" required></label>
        <label class="campo"><span>Tipo</span><select name="tipo">${opciones}</select></label>
        <label class="campo"><span>Fecha</span><input type="date" name="fecha" value="${esc(base.fecha)}"></label>
        <label class="campo col-2"><span>Texto <small>(opcional)</small></span><textarea name="d" rows="3" maxlength="260" placeholder="Una o dos líneas: a quiénes se saluda, dónde y cuándo es la actividad…">${esc(base.d || "")}</textarea></label>
        <p class="mini col-2">Sale en la sección <b>Noticias</b> de laoficinafc.org.pe, ordenada por fecha. Si la fecha es futura, la tarjeta muestra cuántos días faltan.</p>
      </form>`,
      alAbrir: async m => {
        const lab = m.querySelector("[data-subir]"), inp = lab.querySelector("input[type=file]");
        const vacio = lab.querySelector(".ns-vacio"), lleno = lab.querySelector(".ns-lleno"), prev = lleno.querySelector("img");
        const ver = src => { prev.src = src; vacio.hidden = true; lleno.hidden = false; };
        if (!nueva) { const ya = await N.imagen(base); if (ya) ver(ya); }
        inp.onchange = async () => {
          const file = inp.files && inp.files[0];
          inp.value = "";
          if (!file) return;
          if (!/^image\//.test(file.type)) return LO.toast("Ese archivo no es una imagen", "error");
          lab.classList.add("ocupado");
          try { img = await prepararImagen(file); ver(img); }
          catch (e) { console.error(e); LO.toast(e.message || "No se pudo preparar la imagen", "error"); }
          lab.classList.remove("ocupado");
        };
      },
      acciones: [{ t: "Cancelar", v: null, clase: "btn-suave" }, {
        t: nueva ? "Publicar" : "Guardar cambios",
        antes: m => {
          if (!m.querySelector("[name=t]").value.trim()) { LO.toast("Ponle un título a la noticia", "error"); return false; }
          if (nueva && !img) { LO.toast("Elige la imagen que se va a ver en la web", "error"); return false; }
        },
        v: m => ({
          t: m.querySelector("[name=t]").value.trim(), d: m.querySelector("[name=d]").value.trim(),
          tipo: m.querySelector("[name=tipo]").value, fecha: m.querySelector("[name=fecha]").value || base.fecha
        })
      }]
    });
    if (!res) return;
    const ficha = n || { id: base.id, creado: new Date().toISOString() };
    Object.assign(ficha, res);
    try { if (img) await guardarImagen(ficha, img); }
    catch (e) { console.error(e); return LO.toast("No se pudo subir la imagen: " + (e.code === "permission-denied" ? "sin permiso" : e.message), "error"); }
    if (nueva) (Store.data.noticias ||= []).push(ficha);
    Store.registrar(`${nueva ? "Publicó" : "Editó"} la noticia "${ficha.t}"`);
    Store.guardar();
    LO.toast(nueva ? "Noticia publicada: ya se ve en la web" : "Noticia actualizada");
  }

  async function quitar(n) {
    if (!(await LO.confirmar("Quitar la noticia", `<b>${esc(n.t)}</b> desaparecerá de la página web y se borrará su imagen.`, "Quitar"))) return;
    Store.data.noticias = N.propias().filter(x => x.id !== n.id);
    cache.delete(n.id);
    if (enNube()) LO.Nube.noticiaBorrar(n.id).catch(e => console.warn(e));
    Store.registrar(`Quitó la noticia "${n.t}"`);
    Store.guardar();
    LO.toast("Noticia quitada de la web");
  }

  /* ---------------- panel: la vista ---------------- */
  LO.vistas.noticias = cont => {
    const lista = N.propias().slice().sort(orden);
    const ficha = n => {
      const tp = tipo(n.tipo), falta = cuenta(n);
      return `<article class="np-card">
        <div class="np-marco cargando" data-ver="${esc(n.id)}" role="button" tabindex="0" aria-label="Ampliar: ${esc(n.t)}"><img alt=""><span class="giro" aria-hidden="true"></span></div>
        <div class="np-txt">
          <span class="noti-chip">${ico(tp.ico)}${esc(tp.t)}</span>
          <h3>${esc(n.t)}</h3>
          <p class="mini">${esc(U.cap(U.fechaLarga(n.fecha)))}${falta ? ` · ${falta}` : ""}</p>
          ${n.d ? `<p class="np-bajada">${esc(n.d)}</p>` : ""}
          <div class="np-acc">
            <button class="btn btn-suave btn-sm" data-editar="${esc(n.id)}">${ico("edit")}<span>Editar</span></button>
            <button class="btn btn-suave btn-sm" data-quitar="${esc(n.id)}">${ico("trash")}<span>Quitar</span></button>
          </div>
        </div></article>`;
    };
    cont.innerHTML = `
      <div class="vista-cab"><div><p class="ceja">Página web</p><h1>Noticias</h1></div>
        <div class="acciones-cab"><button class="btn btn-rojo" data-nueva>${ico("plus")}<span>Publicar noticia</span></button></div></div>
      <p class="bajada">Los homenajes (día del abogado, del ingeniero, del odontólogo…), los saludos de cumpleaños, los comunicados y las fotos de las actividades del club. Lo que publiques aquí se ve en la sección <b>Noticias</b> de laoficinafc.org.pe.</p>
      ${lista.length ? `<div class="np-grid">${lista.map(ficha).join("")}</div>`
        : `<div class="vacio">${ico("image")}<p>Todavía no hay noticias publicadas.</p><button class="btn btn-rojo" data-nueva>${ico("plus")}<span>Publicar la primera</span></button></div>`}
      <p class="mini">Las imágenes se guardan reducidas en la nube del club. Se ven en la web las ${EN_WEB} más recientes, de la más nueva a la más antigua.</p>`;

    U.$$(".np-marco", cont).forEach(async m => {
      const n = lista.find(x => x.id === m.dataset.ver);
      const src = n && await N.imagen(n);
      if (!src) { m.classList.remove("cargando"); m.classList.add("sin-foto"); m.innerHTML = ico("image"); return; }
      const im = m.querySelector("img");
      im.onload = () => m.classList.remove("cargando");
      im.src = src; im.alt = n.t;
      if (im.complete) m.classList.remove("cargando");
    });

    cont.onclick = async e => {
      const b = e.target.closest("[data-nueva],[data-editar],[data-quitar],[data-ver]");
      if (!b) return;
      if (b.dataset.nueva !== undefined) return editar(null);
      if (b.dataset.editar) return editar(lista.find(x => x.id === b.dataset.editar));
      if (b.dataset.quitar) return quitar(lista.find(x => x.id === b.dataset.quitar));
      if (b.dataset.ver) { const n = lista.find(x => x.id === b.dataset.ver); const src = n && await N.imagen(n); if (src) visor(src, n.t); }
    };
  };

  /* ---------------- las que vienen en el código ----------------
     La primera vez que entra un administrador, las noticias escritas en
     contenido.js pasan a la nube (imagen incluida) para que después se
     puedan editar o quitar desde el panel. Igual que con los eventos. */
  N.importarSemilla = async () => {
    if (!Auth.esAdmin() || !enNube()) return;
    const c = Store.data.club;
    if (!Array.isArray(c.noticiasImportadas)) c.noticiasImportadas = [];
    let cambio = false;
    for (const s of (LO.NOTICIAS || []).filter(limpia)) {
      if (c.noticiasImportadas.includes(s.id)) continue;
      if (N.propias().some(x => x.id === s.id)) { c.noticiasImportadas.push(s.id); cambio = true; continue; }
      let img;
      try {
        const r = await fetch(s.url, { cache: "force-cache" });
        if (!r.ok) continue;                       // sin red se reintenta la próxima vez
        img = await prepararImagen(await r.blob());
      } catch (e) { console.warn("noticia", s.id, e); continue; }
      const ficha = { id: s.id, t: s.t, d: s.d || "", tipo: s.tipo || "comunicado", fecha: s.fecha, creado: new Date().toISOString() };
      try { await guardarImagen(ficha, img); } catch (e) { console.warn("noticia", s.id, e); continue; }
      (Store.data.noticias ||= []).push(ficha);
      c.noticiasImportadas.push(s.id);
      cambio = true;
      Store.registrar(`Pasó a Noticias "${s.t}" (venía en la página web)`);
    }
    if (cambio) Store.guardar(true);
  };
})();
