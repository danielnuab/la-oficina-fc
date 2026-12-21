/* =========================================================
   Noticias del club: homenajes (día del abogado, del
   ingeniero…), cumpleaños, comunicados y actividades.
   Un administrador cuelga la foto desde el panel y la web
   la muestra bajo el próximo evento.

   Dónde vive cada cosa:
   - la ficha (título, fecha, tipo, texto) va en club/datos y
     se publica en publico/noticias, que la web lee sin sesión;
   - la portada va sola en publico/noticia-{id} y la web la
     baja únicamente cuando su tarjeta entra en pantalla;
   - el ÁLBUM (las fotos de la actividad: chocolatada, partido,
     cena…) va foto por foto en publico/album-{id}-{foto}, con
     la foto grande y su miniatura. La ficha solo guarda la
     lista g = [{i, r = ancho/alto, t = hora en que se tomó}].
   Mientras no haya nada publicado se usan las de contenido.js
   (LO.NOTICIAS, con la imagen en assets/noticias).
   ========================================================= */
(function () {
  const { U, Store, Auth } = LO;
  const ico = LO.ico, esc = U.esc;
  const N = LO.Noti = {};
  const LADO = 1280;      // lado mayor de la portada guardada
  const TOPE = 900000;    // un documento de Firestore admite 1 MB
  const EN_WEB = 6;       // cuántas se muestran en la página
  const cache = new Map();  // id → dataURL (o null si no hay imagen)

  // álbum: hasta 80 fotos por noticia; cada una ≤ 600 KB a 1600 px y su miniatura de 440 px de alto
  const MAX_FOTOS = 80, FOTO_LADO = 1600, FOTO_TOPE = 600 * 1024, MINI_ALTO = 440, MINI_ANCHO = 900;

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
  // las fotos del álbum en el orden en que se tomaron (las de igual hora, en el orden en que se subieron)
  const fotosDe = n => (Array.isArray(n && n.g) ? n.g : []).filter(f => f && f.i)
    .map((f, k) => ({ f, k })).sort((a, b) => (a.f.t || 0) - (b.f.t || 0) || a.k - b.k).map(x => x.f);
  N.fotosDe = fotosDe;
  const nFotos = c => c === 1 ? "1 foto" : `${c} fotos`;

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

  /* ---------------- fotos del álbum: se leen por REST sin sesión ----------------
     Cada foto es un documento con dos campos binarios (img y th). La API REST deja pedir
     solo un campo (mask.fieldPaths): la cuadrícula baja las miniaturas en lotes de hasta 20
     (documents:batchGet) y la foto grande se baja recién al abrirla en el visor. */
  const API = "https://firestore.googleapis.com/v1/";
  const raiz = () => `projects/${LO.FIREBASE.projectId}/databases/(default)/documents`;
  const nombreFoto = (nid, fid) => `${raiz()}/publico/album-${nid}-${fid}`;
  const b64 = s => s.replace(/-/g, "+").replace(/_/g, "/");
  const aBlob = s => { const t = atob(b64(s)), u = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) u[i] = t.charCodeAt(i); return new Blob([u], { type: "image/jpeg" }); };
  const minis = new Map();    // "noticia/foto" → Promise<src | null>
  const grandes = new Map();  // "noticia/foto" → Promise<{url, blob} | null>
  let cola = [], reloj = null;
  N.miniatura = (nid, fid) => {
    const k = nid + "/" + fid;
    if (!minis.has(k)) minis.set(k, new Promise(ok => { cola.push({ nid, fid, ok }); if (!reloj) reloj = setTimeout(vaciarCola, 30); }));
    return minis.get(k);
  };
  async function vaciarCola() {
    reloj = null;
    const lote = cola.splice(0, 20);
    if (cola.length) reloj = setTimeout(vaciarCola, 0);
    if (!lote.length) return;
    try {
      const r = await fetch(`${API}${raiz()}:batchGet?key=${LO.FIREBASE.apiKey}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documents: lote.map(x => nombreFoto(x.nid, x.fid)), mask: { fieldPaths: ["th"] } })
      });
      if (!r.ok) throw new Error("HTTP " + r.status);
      const por = new Map();
      (await r.json()).forEach(x => { const f = x.found && x.found.fields; if (f && f.th && f.th.bytesValue) por.set(x.found.name, "data:image/jpeg;base64," + b64(f.th.bytesValue)); });
      lote.forEach(x => x.ok(por.get(nombreFoto(x.nid, x.fid)) || null));
    } catch (e) {
      console.warn("miniaturas", e);
      lote.forEach(x => { minis.delete(x.nid + "/" + x.fid); x.ok(null); });   // sin señal: se reintenta la próxima vez
    }
  }
  N.fotoGrande = (nid, fid) => {
    const k = nid + "/" + fid;
    if (!grandes.has(k)) grandes.set(k, (async () => {
      const r = await fetch(`${API}${nombreFoto(nid, fid)}?key=${LO.FIREBASE.apiKey}&mask.fieldPaths=img`);
      if (!r.ok) throw new Error("HTTP " + r.status);
      const f = (await r.json()).fields || {};
      if (!f.img || !f.img.bytesValue) return null;
      const blob = aBlob(f.img.bytesValue);
      return { blob, url: URL.createObjectURL(blob) };
    })().catch(e => { grandes.delete(k); console.warn("foto", e); return null; }));
    return grandes.get(k);
  };

  /* ---------------- la tira de la página web ---------------- */
  const cuenta = n => {
    const d = U.diasEntre(U.hoy(), n.fecha);
    return d > 1 ? `Faltan ${d} días` : d === 1 ? "Es mañana" : d === 0 ? "¡Es hoy!" : "";
  };
  const lupa = `<span class="cw-lupa">${ico("search")}Ampliar</span>`;
  // con álbum: la cantidad sobre la portada y una tira con las primeras fotos que abre la galería
  const tiraAlbum = n => {
    const fotos = fotosDe(n);
    if (!fotos.length) return "";
    const vistas = fotos.slice(0, 4), resto = fotos.length - vistas.length;
    return `<button class="noti-album" data-album="${esc(n.id)}" aria-label="Ver el álbum de fotos: ${nFotos(fotos.length)}">
      <span class="na-minis">${vistas.map((f, j) => `<i data-mini="${esc(f.i)}"${j === 3 && resto > 0 ? ` data-mas="+${resto + 1}"` : ""}><img alt=""></i>`).join("")}</span>
      <span class="na-txt"><b>Ver álbum</b><small>${nFotos(fotos.length)}</small></span>${ico("der")}
    </button>`;
  };
  const tarjeta = (n, i) => {
    const tp = tipo(n.tipo), falta = cuenta(n), c = fotosDe(n).length;
    return `<article class="noti rv${c ? " con-album" : ""}" style="--d:${(i % 3) * 90}ms">
      <button class="noti-marco cargando" data-noti="${esc(n.id)}" aria-label="${c ? "Ver el álbum" : "Ampliar"}: ${esc(n.t)}">
        <img alt="${esc(n.t)}"><span class="giro" aria-hidden="true"></span>
        ${c ? `<span class="noti-nfotos">${ico("fotos")}${nFotos(c)}</span>` : lupa}
      </button>
      <div class="noti-txt">
        <span class="noti-chip">${ico(tp.ico)}${esc(tp.t)}</span>
        <h3>${esc(n.t)}</h3>
        <p class="noti-fecha">${ico("calendar")}<span>${esc(U.cap(U.fechaLarga(n.fecha)))}</span>${falta ? `<em>${falta}</em>` : ""}</p>
        ${n.d ? `<p class="noti-bajada">${esc(n.d)}</p>` : ""}
        ${tiraAlbum(n)}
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
        <p class="bajada">Los saludos, comunicados y las fotos de las actividades que publica la directiva de La Oficina FC.</p>
      </div>
      <div class="noti-grid">${lista.map(tarjeta).join("")}</div></div>`;

    // cada imagen se baja recién cuando su tarjeta se acerca a la pantalla
    if (mirar) mirar.disconnect();
    mirar = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { mirar.unobserve(e.target); pintarImagen(e.target, lista); } }), { rootMargin: "300px" });
    U.$$("[data-noti]", cont).forEach(b => mirar.observe(b));

    cont.onclick = async e => {
      const b = e.target.closest("[data-noti],[data-album]");
      if (!b) return;
      const n = lista.find(x => x.id === (b.dataset.noti || b.dataset.album));
      if (!n) return;
      if (fotosDe(n).length) return N.abrirAlbum(n, { desde: b });
      const src = await N.imagen(n);
      if (src) visor(src, n.t);
    };
  };
  async function pintarImagen(b, lista) {
    const n = lista.find(x => x.id === b.dataset.noti);
    if (!n) return;
    const art = b.closest(".noti");
    // las miniaturas de la tira del álbum, en el mismo momento que la portada
    if (art) U.$$("[data-mini]", art).forEach(i => N.miniatura(n.id, i.dataset.mini).then(src => {
      if (!src) return;
      const im = i.querySelector("img"); im.onload = () => i.classList.add("lista"); im.src = src;
    }));
    const src = await N.imagen(n);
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

  /* =========================================================
     ÁLBUM EN LA WEB: galería a pantalla completa y visor
     - la galería ordena las fotos en filas parejas (cada fila
       llena el ancho, sin recortar ninguna foto);
     - el visor pasa de una a otra con flechas, teclado o
       deslizando el dedo; deslizar hacia abajo lo cierra;
     - el botón "atrás" del celular cierra el visor y luego la
       galería (cada una deja su paso en el historial);
     - enlace directo: laoficinafc.org.pe/#album/{id} abre la
       galería y …/#album/{id}/3 la tercera foto.
     ========================================================= */
  let alb = null;   // { n, el, grid, diapos, io, vis, desde }
  const tactil = () => matchMedia("(hover: none) and (pointer: coarse)").matches;
  const slug = t => String(t || "album").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "album";
  N.enlaceAlbum = (n, numero) => `${location.origin}${location.pathname.replace(/index\.html$/, "")}#album/${encodeURIComponent(n.id)}${numero ? "/" + numero : ""}`;
  // diapositiva ↔ número de foto: con la portada delante, la diapositiva 0 es la portada y la 1 es la foto 1
  // si se entró por el enlace directo, la dirección sigue la foto que se ve (al recargar se vuelve a ella)
  const hashAlbum = (n, numero) => /^#album\//.test(location.hash) ? `#album/${encodeURIComponent(n.id)}${numero > 0 ? "/" + numero : ""}` : undefined;
  const desfase = () => alb && alb.diapos[0] && alb.diapos[0].portada ? 1 : 0;
  const numeroDe = k => k - desfase() + 1;
  const proporcion = src => new Promise(ok => { const im = new Image(); im.onload = () => ok(im.naturalWidth / im.naturalHeight || .8); im.onerror = () => ok(.8); im.src = src; });
  // las diapositivas: la portada (salvo que sea una de las fotos) y luego las fotos por hora
  async function armarDiapos(n) {
    const fotos = fotosDe(n).map(f => ({ fid: f.i, r: f.r > 0 ? f.r : 1.5 }));
    if (!(n.gp && fotos.some(f => f.fid === n.gp))) {
      const src = await N.imagen(n).catch(() => null);
      if (src) return [{ portada: true, src, r: await proporcion(src) }, ...fotos];
    }
    return fotos;
  }
  const miniDe = (n, s) => s.portada ? Promise.resolve(s.src) : N.miniatura(n.id, s.fid);
  const grandeDe = (n, s) => s.portada ? Promise.resolve(s.src) : N.fotoGrande(n.id, s.fid).then(g => g && g.url);
  const blobDe = async (n, s) => s.portada ? (await fetch(s.src)).blob() : ((await N.fotoGrande(n.id, s.fid)) || {}).blob;

  N.abrirAlbum = async (n, opc = {}) => {
    if (alb && alb.n.id === n.id) { if (opc.foto != null) abrirVisor(opc.foto, opc); return; }
    if (alb) cerrarAlbum();
    const tp = tipo(n.tipo), c = fotosDe(n).length;
    const el = document.createElement("div");
    el.className = "alb";
    el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "Álbum: " + n.t);
    el.innerHTML = `<div class="alb-caja">
      <header class="alb-cab">
        <div class="alb-tit">
          <span class="noti-chip">${ico(tp.ico)}${esc(tp.t)}</span>
          <h2>${esc(n.t)}</h2>
          <p class="alb-meta"><span>${ico("calendar")}${esc(U.cap(U.fechaLarga(n.fecha)))}</span><i aria-hidden="true"></i><span>${ico("fotos")}${nFotos(c)}</span></p>
        </div>
        <div class="alb-acc">
          <button class="alb-btn" data-alb-compartir>${ico("share")}<span>Compartir álbum</span></button>
          <button class="alb-x" data-alb-cerrar aria-label="Cerrar el álbum">${ico("x")}</button>
        </div>
      </header>
      ${n.d ? `<p class="alb-bajada">${esc(n.d)}</p>` : ""}
      <div class="alb-grid" data-grid><span class="giro" aria-hidden="true"></span></div>
      <footer class="alb-pie"><img src="assets/escudo-claro.png" alt=""><span>La Oficina Fútbol Club · Yurimaguas</span></footer>
    </div>`;
    document.body.append(el);
    document.body.classList.add("sin-scroll");
    requestAnimationFrame(() => el.classList.add("in"));
    alb = { n, el, diapos: [], vis: null, desde: opc.desde || document.activeElement };
    if (!opc.desdeHistoria) {
      if (opc.empujar === false) history.replaceState({ lofcAlbum: n.id, propio: false }, "");
      else history.pushState({ lofcAlbum: n.id, propio: true }, "");
    }
    el.addEventListener("click", e => {
      if (e.target.closest("[data-alb-cerrar]")) return pedirCerrarAlbum();
      if (e.target.closest("[data-alb-compartir]")) return compartirEnlace(n, null);
      const f = e.target.closest(".alb-foto");
      if (f) abrirVisor(+f.dataset.k);
    });
    if (!tactil()) setTimeout(() => { const x = el.querySelector("[data-alb-cerrar]"); x && x.focus({ preventScroll: true }); }, 60);

    const diapos = await armarDiapos(n);
    if (!alb || alb.el !== el) return;   // se cerró mientras cargaba
    alb.diapos = diapos;
    construirGrid();
    if (opc.numero != null) opc.foto = opc.numero - 1 + desfase();
    if (opc.foto != null) abrirVisor(Math.max(0, Math.min(opc.foto, diapos.length - 1)), opc);
  };

  function construirGrid() {
    const grid = alb.el.querySelector("[data-grid]");
    grid.innerHTML = alb.diapos.map((s, k) => `<button class="alb-foto${s.portada ? " es-portada" : ""}" data-k="${k}" style="--d:${Math.min(k, 14) * 35}ms" aria-label="${s.portada ? "Portada" : `Foto ${k + 1} de ${alb.diapos.length}`}"><img alt="" decoding="async"></button>`).join("");
    alb.grid = grid;
    maquetar();
    alb.io = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return;
      alb.io.unobserve(e.target);
      const b = e.target, s = alb.diapos[+b.dataset.k];
      miniDe(alb.n, s).then(src => {
        if (!src) { b.classList.add("sin"); return; }
        const im = b.querySelector("img"); im.onload = () => b.classList.add("lista"); im.src = src;
      });
    }), { root: alb.el, rootMargin: "700px 0px" });
    U.$$(".alb-foto", grid).forEach(b => alb.io.observe(b));
  }
  // filas parejas: se suman fotos hasta llenar el ancho y la fila toma la altura que las hace calzar
  function maquetar() {
    const grid = alb && alb.grid;
    if (!grid || !alb.diapos.length) return;
    const W = grid.clientWidth;
    if (!W) return;
    const gap = W < 600 ? 4 : 8, alto = W < 600 ? 124 : W < 1000 ? 180 : 224;
    const tiles = grid.children;
    let y = 0, fila = [], suma = 0;
    const poner = (h, llena) => {
      let x = 0;
      fila.forEach((k, j) => {
        let w = alb.diapos[k].r * h;
        if (llena && j === fila.length - 1) w = W - x;   // la última calza justo con el borde
        Object.assign(tiles[k].style, { left: x + "px", top: y + "px", width: w + "px", height: h + "px" });
        x += w + gap;
      });
      y += h + gap; fila = []; suma = 0;
    };
    alb.diapos.forEach((s, k) => {
      fila.push(k); suma += s.r;
      if (suma * alto + gap * (fila.length - 1) >= W) poner((W - gap * (fila.length - 1)) / suma, true);
    });
    if (fila.length) poner(Math.min(alto * 1.1, (W - gap * (fila.length - 1)) / suma), false);
    grid.style.height = Math.max(0, y - gap) + "px";
  }
  let tramo = null;
  addEventListener("resize", () => { clearTimeout(tramo); tramo = setTimeout(() => { maquetar(); if (alb && alb.vis) alb.vis.colocar(0, false); }, 90); });

  function cerrarAlbum() {
    if (!alb) return;
    const { el, io, desde } = alb;
    if (alb.vis) alb.vis.quitar();
    if (io) io.disconnect();
    alb = null;
    el.classList.remove("in"); el.classList.add("fuera");
    setTimeout(() => el.remove(), 260);
    document.body.classList.remove("sin-scroll");
    if (desde && desde.focus && document.contains(desde)) desde.focus({ preventScroll: true });
  }
  function pedirCerrarAlbum() {
    const st = history.state;
    if (st && st.lofcAlbum && st.propio) return history.back();   // el popstate la cierra
    // se entró con el enlace directo: no hay a dónde volver; se limpia la dirección y se va a Noticias
    const veniaDeEnlace = /^#album\//.test(location.hash);
    history.replaceState(null, "", location.pathname + location.search + (veniaDeEnlace ? "#noticias" : location.hash));
    cerrarAlbum();
    if (veniaDeEnlace) { const a = document.getElementById("noticias"); if (a) setTimeout(() => a.scrollIntoView({ behavior: "smooth" }), 80); }
  }

  async function compartirEnlace(n, numero) {
    const url = N.enlaceAlbum(n, numero);
    if (navigator.share && tactil()) { try { await navigator.share({ title: n.t, text: `${n.t} · Álbum de La Oficina FC`, url }); } catch { } return; }
    if (await U.copiar(url).catch(() => false)) LO.toast(numero ? "Enlace de esta foto copiado: pégalo en WhatsApp o Facebook" : "Enlace del álbum copiado: pégalo en WhatsApp o Facebook");
    else prompt("Copia el enlace del álbum:", url);   // el navegador no dejó copiar solo
  }

  /* ---------------- el visor ---------------- */
  function abrirVisor(k, opc = {}) {
    if (!alb || !alb.diapos.length) return;
    if (alb.vis) return alb.vis.saltar(k);
    const n = alb.n, total = alb.diapos.length;
    const v = document.createElement("div");
    v.className = "vis";
    v.setAttribute("role", "dialog"); v.setAttribute("aria-modal", "true"); v.setAttribute("aria-label", "Foto del álbum " + n.t);
    v.innerHTML = `
      <div class="vis-escena" data-escena><div class="vis-pista">${[0, 1, 2].map(() => `<figure class="vis-diapo"><div class="vis-marco"><img class="vis-mini" alt=""><img class="vis-grande" alt=""></div><span class="giro" aria-hidden="true"></span></figure>`).join("")}</div></div>
      <header class="vis-barra">
        <p class="vis-cont"><b data-num>1</b><span data-de></span></p>
        <p class="vis-tit">${esc(n.t)}</p>
        <div class="vis-acc">
          <button class="vis-btn" data-vis-bajar aria-label="Descargar esta foto" title="Descargar">${ico("download")}</button>
          <button class="vis-btn" data-vis-compartir aria-label="Compartir esta foto" title="Compartir">${ico("share")}</button>
          <button class="vis-btn" data-vis-cerrar aria-label="Cerrar la foto" title="Cerrar">${ico("x")}</button>
        </div>
      </header>
      <button class="vis-flecha vis-izq" data-paso="-1" aria-label="Foto anterior">${ico("izq")}</button>
      <button class="vis-flecha vis-der" data-paso="1" aria-label="Foto siguiente">${ico("der")}</button>`;
    document.body.append(v);
    requestAnimationFrame(() => v.classList.add("in"));
    const escena = v.querySelector("[data-escena]"), pista = v.querySelector(".vis-pista"), num = v.querySelector("[data-num]"), de = v.querySelector("[data-de]");
    const nf = total - desfase();
    const figs = [...pista.children];
    let actual = Math.max(0, Math.min(k, total - 1)), moviendo = false, terminar = null;

    const pintarDiapo = (fig, j) => {
      fig.dataset.j = j;
      const mi = fig.querySelector(".vis-mini"), gr = fig.querySelector(".vis-grande");
      fig.classList.remove("lista", "vacia");
      mi.removeAttribute("src"); gr.removeAttribute("src");
      if (j < 0 || j >= total) { fig.classList.add("vacia"); return; }
      const s = alb.diapos[j];
      fig.style.setProperty("--r", s.r);
      // primero la miniatura (desenfocada) y encima la foto grande cuando llega
      miniDe(n, s).then(src => { if (src && +fig.dataset.j === j) mi.src = src; });
      grandeDe(n, s).then(src => {
        if (!src || +fig.dataset.j !== j) return;
        gr.onload = () => { if (+fig.dataset.j === j) fig.classList.add("lista"); };
        gr.src = src;
      });
    };
    const colocar = (dx, anim) => {
      pista.style.transition = anim ? "transform .34s cubic-bezier(.2,.7,.2,1)" : "none";
      pista.style.transform = `translate3d(${-escena.clientWidth + dx}px,0,0)`;
    };
    const barra = () => {
      const nro = numeroDe(actual);
      num.textContent = nro < 1 ? "Portada" : nro;
      de.textContent = nro < 1 ? nFotos(nf) : `/ ${nf}`;
      v.classList.toggle("en-primera", actual === 0);
      v.classList.toggle("en-ultima", actual === total - 1);
      // la siguiente y la anterior se piden de antemano
      [actual + 1, actual - 1, actual + 2].forEach(j => { const s = alb && alb.diapos[j]; if (s && !s.portada) N.fotoGrande(n.id, s.fid); });
      const st = history.state;
      if (st && st.lofcAlbum === n.id && st.foto != null && st.foto !== actual) history.replaceState({ ...st, foto: actual }, "", hashAlbum(n, nro));
    };
    const pintarTodo = () => { pintarDiapo(figs[0], actual - 1); pintarDiapo(figs[1], actual); pintarDiapo(figs[2], actual + 1); colocar(0, false); barra(); };
    const ir = paso => {
      if (moviendo && terminar) terminar();   // toques seguidos: se completa el paso anterior y se sigue
      const dest = actual + paso;
      if (dest < 0 || dest >= total) { colocar(0, true); return; }
      moviendo = true;
      colocar(-paso * escena.clientWidth, true);
      let hecho = false;
      const fin = () => {
        if (hecho) return; hecho = true;
        actual = dest;
        if (paso > 0) { const f = figs.shift(); figs.push(f); pista.append(f); pintarDiapo(f, actual + 1); }
        else { const f = figs.pop(); figs.unshift(f); pista.prepend(f); pintarDiapo(f, actual - 1); }
        colocar(0, false); barra(); moviendo = false; terminar = null;
      };
      terminar = fin;
      pista.addEventListener("transitionend", fin, { once: true });
      setTimeout(fin, 420);
    };
    const saltar = j => { if (j === actual || j < 0 || j >= total) return; actual = j; pintarTodo(); };

    // deslizar: de lado cambia de foto; hacia abajo cierra
    let ini = null;
    const vv = window.visualViewport;
    const volverCentro = () => { const f = figs[1]; f.style.transition = "transform .3s cubic-bezier(.2,.7,.2,1)"; f.style.transform = ""; v.style.removeProperty("--velo"); setTimeout(() => { f.style.transition = ""; }, 320); };
    escena.addEventListener("pointerdown", e => {
      if ((e.pointerType === "mouse" && e.button !== 0) || moviendo || (vv && vv.scale > 1.02)) return;
      ini = { x: e.clientX, y: e.clientY, t: performance.now(), eje: null, id: e.pointerId, tipo: e.pointerType, blanco: e.target };
    });
    escena.addEventListener("pointermove", e => {
      if (!ini || e.pointerId !== ini.id) return;
      const dx = e.clientX - ini.x, dy = e.clientY - ini.y;
      if (!ini.eje) {
        if (Math.abs(dx) < 9 && Math.abs(dy) < 9) return;
        ini.eje = Math.abs(dx) > Math.abs(dy) ? "x" : dy > 0 ? "y" : "nada";
        try { escena.setPointerCapture(e.pointerId); } catch { }
      }
      if (ini.eje === "x") { const borde = (actual === 0 && dx > 0) || (actual === total - 1 && dx < 0); colocar(borde ? dx * .3 : dx, false); }
      else if (ini.eje === "y") {
        const d = Math.max(0, dy);
        figs[1].style.transform = `translate3d(0,${d}px,0) scale(${1 - Math.min(d / 1800, .1)})`;
        v.style.setProperty("--velo", Math.max(.25, 1 - d / 420).toFixed(3));
      }
    });
    const soltar = e => {
      if (!ini || e.pointerId !== ini.id) return;
      const dx = e.clientX - ini.x, dy = e.clientY - ini.y, dt = Math.max(1, performance.now() - ini.t), { eje, tipo: tp, blanco } = ini;
      ini = null;
      if (eje === "x") {
        if (Math.abs(dx) > escena.clientWidth * .18 || (Math.abs(dx) > 30 && Math.abs(dx) / dt > .45)) ir(dx < 0 ? 1 : -1);
        else colocar(0, true);
      } else if (eje === "y") {
        if (dy > 120 || (dy > 45 && dy / dt > .55)) pedirCerrarVisor(); else volverCentro();
      } else if (!eje) {
        // un toque: sobre la foto muestra/oculta los controles; con el mouse, fuera de la foto cierra
        const enFoto = blanco && blanco.closest && blanco.closest(".vis-marco");
        if (!enFoto && tp === "mouse") pedirCerrarVisor(); else v.classList.toggle("limpio");
      }
    };
    escena.addEventListener("pointerup", soltar);
    escena.addEventListener("pointercancel", () => { if (!ini) return; const eje = ini.eje; ini = null; if (eje === "x") colocar(0, true); else if (eje === "y") volverCentro(); });

    v.addEventListener("click", async e => {
      const b = e.target.closest("[data-paso],[data-vis-cerrar],[data-vis-bajar],[data-vis-compartir]");
      if (!b) return;
      if (b.dataset.paso) return ir(+b.dataset.paso);
      if (b.hasAttribute("data-vis-cerrar")) return pedirCerrarVisor();
      const s = alb.diapos[actual], nro = numeroDe(actual), nombre = `la-oficina-fc-${slug(n.t)}-${nro < 1 ? "portada" : String(nro).padStart(2, "0")}.jpg`;
      b.classList.add("ocupado");
      try {
        const blob = await blobDe(n, s);
        if (!blob) throw new Error("sin foto");
        if (b.hasAttribute("data-vis-bajar")) {
          const a = document.createElement("a");
          a.href = URL.createObjectURL(blob); a.download = nombre;
          document.body.append(a); a.click(); a.remove();
          setTimeout(() => URL.revokeObjectURL(a.href), 5000);
        } else {
          const file = new File([blob], nombre, { type: "image/jpeg" }), url = N.enlaceAlbum(n, Math.max(0, numeroDe(actual)));
          if (tactil() && navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: n.t, text: `${n.t} · La Oficina FC\nVe el álbum completo: ${url}` }); } catch { } }
          else await compartirEnlace(n, Math.max(0, numeroDe(actual)));
        }
      } catch (err) { console.warn(err); LO.toast("No se pudo bajar la foto. Revisa tu conexión", "error"); }
      b.classList.remove("ocupado");
    });

    const quitar = () => {
      v.classList.remove("in"); v.classList.add("fuera");
      setTimeout(() => v.remove(), 240);
      if (alb) {
        alb.vis = null;
        const t = alb.grid && alb.grid.querySelector(`[data-k="${actual}"]`);
        if (t) { t.scrollIntoView({ block: "nearest" }); t.focus({ preventScroll: true }); }
      }
    };
    alb.vis = { ir, saltar, colocar, quitar, get actual() { return actual; } };
    if (!opc.desdeHistoria) {
      if (opc.empujar === false) history.replaceState({ lofcAlbum: n.id, foto: actual, propio: false }, "");
      else history.pushState({ lofcAlbum: n.id, foto: actual, propio: true }, "");
    }
    pintarTodo();
    if (!tactil()) setTimeout(() => { const x = v.querySelector("[data-vis-cerrar]"); x && x.focus({ preventScroll: true }); }, 60);
  }
  function pedirCerrarVisor() {
    if (!alb || !alb.vis) return;
    const st = history.state;
    if (st && st.lofcAlbum && st.foto != null && st.propio) return history.back();
    history.replaceState({ lofcAlbum: alb.n.id, propio: false }, "", hashAlbum(alb.n, 0));   // vino por enlace directo: esa entrada es la del álbum
    alb.vis.quitar();
  }

  // el historial manda: "atrás" cierra el visor y luego la galería; "adelante" los vuelve a abrir
  addEventListener("popstate", () => {
    const st = history.state || {};
    if (!st.lofcAlbum) { if (alb) cerrarAlbum(); return; }
    if (!alb || alb.n.id !== st.lofcAlbum) {
      const n = N.lista().find(x => x.id === st.lofcAlbum) || (Store.data.noticias || []).find(x => x.id === st.lofcAlbum);
      if (n) N.abrirAlbum(n, { desdeHistoria: true, foto: st.foto });
      return;
    }
    if (st.foto == null) { if (alb.vis) alb.vis.quitar(); }
    else if (!alb.vis) abrirVisor(st.foto, { desdeHistoria: true });
    else alb.vis.saltar(st.foto);
  });
  addEventListener("keydown", e => {
    if (!alb || document.querySelector(".modal-fondo")) return;
    if (alb.vis) {
      if (e.key === "ArrowRight") alb.vis.ir(1);
      else if (e.key === "ArrowLeft") alb.vis.ir(-1);
      else if (e.key === "Escape") pedirCerrarVisor();
      else return;
      e.preventDefault();
    } else if (e.key === "Escape") { e.preventDefault(); pedirCerrarAlbum(); }
  });
  // enlace directo laoficinafc.org.pe/#album/{id}[/{foto}]: se abre cuando ya se sabe qué noticias hay
  addEventListener("hashchange", () => { if (/^#album\//.test(location.hash)) N.desdeEnlace(); });
  N.desdeEnlace = () => {
    const m = (location.hash || "").match(/^#album\/([^/]+)(?:\/(\d+))?/);
    if (!m || alb) return;
    const id = decodeURIComponent(m[1]), n = N.lista().find(x => x.id === id);
    if (!n || !fotosDe(n).length) return;
    N.abrirAlbum(n, { empujar: false, numero: m[2] ? +m[2] : null });
  };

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
  // una foto del álbum: la grande (lado mayor 1600 px, ≤ 600 KB) y su miniatura, en binario
  const lienzo = (fuente, W, H) => {
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const x = cv.getContext("2d");
    x.fillStyle = "#ffffff"; x.fillRect(0, 0, W, H);
    x.imageSmoothingQuality = "high";
    x.drawImage(fuente, 0, 0, W, H);
    return cv;
  };
  const aJpeg = (cv, q) => new Promise((ok, mal) => cv.toBlob(b => b ? ok(b) : mal(new Error("No se pudo comprimir la foto")), "image/jpeg", q));
  async function prepararFoto(file) {
    const hora = (LO.Foto && LO.Foto.horaExif && await LO.Foto.horaExif(file)) || new Date(file.lastModified || Date.now());
    const img = await abrirImagen(file);
    const k = Math.min(1, FOTO_LADO / Math.max(img.width, img.height));
    const W = Math.max(1, Math.round(img.width * k)), H = Math.max(1, Math.round(img.height * k));
    const cv = lienzo(img, W, H);
    if (img.close) img.close();
    let q = .84, grande = await aJpeg(cv, q);
    while (grande.size > FOTO_TOPE && q > .46) { q -= .08; grande = await aJpeg(cv, q); }
    if (grande.size > FOTO_TOPE) throw new Error("La foto pesa demasiado, incluso reducida");
    let hm = Math.min(MINI_ALTO, H), wm = Math.round(W * hm / H);
    if (wm > MINI_ANCHO) { wm = MINI_ANCHO; hm = Math.max(1, Math.round(H * wm / W)); }
    const mini = await aJpeg(lienzo(cv, Math.max(1, wm), hm), .74);
    return { t: hora.getTime(), w: W, h: H, r: +(W / H).toFixed(4), grande, mini, th: URL.createObjectURL(mini) };
  }
  const aDataURL = blob => new Promise((ok, mal) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => mal(r.error); r.readAsDataURL(blob); });
  const conTope = (p, ms) => Promise.race([p, new Promise((_, mal) => setTimeout(() => mal(new Error("La nube no respondió a tiempo")), ms))]);
  // sube varias a la vez (de a "cuantas"); sigue con las demás si una falla y al final avisa
  async function enParalelo(lista, cuantas, fn) {
    let i = 0, error = null;
    await Promise.all(Array.from({ length: Math.min(cuantas, lista.length) }, async () => {
      while (i < lista.length) { const x = lista[i++]; try { await fn(x); } catch (e) { error = error || e; } }
    }));
    if (error) throw error;
  }

  /* ---------------- panel: publicar, editar y quitar ---------------- */
  const enNube = () => LO.Nube && LO.Nube.perfil;
  async function guardarImagen(n, img) {
    cache.set(n.id, img);
    if (enNube()) await LO.Nube.noticiaPublicar(n.id, { img, t: n.t, fecha: n.fecha, tipo: n.tipo || "comunicado" });
  }

  async function editar(n, opc = {}) {
    const nueva = !n;
    let portada = null;         // dataURL de una portada elegida como archivo
    const base = n || { id: U.uid(), t: "", d: "", tipo: "homenaje", fecha: U.hoy() };
    let portadaFoto = base.gp || null;     // id de la foto del álbum que hace de portada
    let portadaCambio = false;
    // el álbum: las fotos que ya están en la nube y las nuevas (se preparan aquí y se suben al guardar)
    const fotos = fotosDe(base).map(f => ({ i: f.i, r: f.r, t: f.t, ya: true }));
    const quitadas = [];
    let preparando = Promise.resolve(), pendientes = 0;
    const opciones = Object.entries(N.TIPOS).map(([k, v]) => `<option value="${k}" ${base.tipo === k ? "selected" : ""}>${esc(v.t)}</option>`).join("");
    let m = null;   // la ventana

    const pintarFotos = () => {
      if (!m) return;
      const caja = m.querySelector("[data-fotos]");
      m.querySelector("[data-cuenta]").textContent = fotos.length ? `${nFotos(fotos.length)} · máximo ${MAX_FOTOS}` : `Hasta ${MAX_FOTOS} fotos`;
      caja.querySelectorAll(".ne-foto").forEach(x => x.remove());
      caja.insertAdjacentHTML("beforeend", fotos.map(f => {
        const esPortada = portadaFoto === f.i, estado = f.error ? " error" : (f.ya || f.listo) ? "" : " cargando";
        return `<div class="ne-foto${estado}${esPortada ? " es-portada" : ""}" data-id="${esc(f.i)}">
          <img alt="">
          <span class="giro" aria-hidden="true"></span>
          ${f.error ? `<span class="ne-error">${ico("alert")}<small>No se pudo leer</small></span>` : ""}
          ${f.error ? "" : `<button type="button" class="ne-btn ne-estrella" data-portada-foto="${esc(f.i)}" title="Usar de portada" aria-label="Usar de portada">${ico("star")}</button>`}
          <button type="button" class="ne-btn ne-quitar" data-quitar-foto="${esc(f.i)}" title="Quitar del álbum" aria-label="Quitar del álbum">${ico("x")}</button>
          ${esPortada ? `<span class="ne-sello">Portada</span>` : ""}
          ${f.subida ? `<span class="ne-ok">${ico("check")}</span>` : ""}
        </div>`;
      }).join(""));
      fotos.forEach(f => {
        const el = caja.querySelector(`.ne-foto[data-id="${CSS.escape(f.i)}"]`), im = el && el.querySelector("img");
        if (!im) return;
        if (f.th) im.src = f.th;
        else if (f.ya) N.miniatura(base.id, f.i).then(src => { if (src) im.src = src; });
      });
      caja.classList.toggle("con-fotos", fotos.length > 0);
    };
    const pintarUna = f => {
      const el = m && m.querySelector(`.ne-foto[data-id="${CSS.escape(f.i)}"]`);
      if (!el) return;
      el.classList.remove("cargando");
      if (f.error) { el.classList.add("error"); el.querySelector(".ne-estrella")?.remove(); el.insertAdjacentHTML("beforeend", `<span class="ne-error">${ico("alert")}<small>No se pudo leer</small></span>`); }
      else if (f.th) el.querySelector("img").src = f.th;
    };
    const verPortada = src => {
      const lab = m && m.querySelector("[data-subir]");
      if (!lab) return;
      lab.querySelector("img").src = src;
      lab.querySelector(".ns-vacio").hidden = true; lab.querySelector(".ns-lleno").hidden = false;
    };
    const agregar = archivos => {
      let lista = [...archivos].filter(f => /^image\//.test(f.type) || /\.(jpe?g|png|webp|heic|heif)$/i.test(f.name || ""));
      if (!lista.length) return LO.toast("Elige fotos (JPG, PNG o WEBP)", "error");
      const libres = MAX_FOTOS - fotos.length;
      if (libres <= 0) return LO.toast(`El álbum ya tiene ${MAX_FOTOS} fotos, el máximo por noticia`, "error");
      if (lista.length > libres) { LO.toast(`Solo caben ${libres} fotos más (máximo ${MAX_FOTOS} por noticia)`, "error"); lista = lista.slice(0, libres); }
      const nuevas = lista.map(file => ({ i: U.uid(), file, nueva: true, t: file.lastModified || Date.now() }));
      fotos.push(...nuevas);
      pendientes += nuevas.length;
      pintarFotos();
      preparando = preparando.then(async () => {
        for (const f of nuevas) {
          if (!f.quitada) {
            try { Object.assign(f, await prepararFoto(f.file)); f.listo = true; }
            catch (e) { console.warn("foto", f.file && f.file.name, e); f.error = true; }
          }
          delete f.file; pendientes--;
          pintarUna(f);
        }
        // ya con la hora de cada una: el álbum queda en el orden en que se tomaron las fotos
        const antes = fotos.map(f => f.i).join();
        fotos.sort((a, b) => (a.t || 0) - (b.t || 0));
        if (fotos.map(f => f.i).join() !== antes) pintarFotos();
      });
    };

    const res = await LO.modal({
      titulo: nueva ? "Publicar noticia" : "Editar noticia",
      ancho: "modal-ancho",
      html: `<form class="form-grid" onsubmit="return false">
        <div class="col-2">
          <p class="etiqueta">Portada ${nueva ? "<small>(el arte o la foto principal; si no eliges una, se usa la primera del álbum)</small>" : "<small>(déjala como está si no la vas a cambiar)</small>"}</p>
          <label class="noti-subir" data-subir>
            <input type="file" accept="image/*" hidden>
            <span class="ns-vacio">${ico("upload")}<b>Elige la imagen</b><small>El arte del homenaje, el comunicado o la foto de la actividad. Se guarda reducida (lado mayor ${LADO} px).</small></span>
            <span class="ns-lleno" hidden><img alt="Vista previa"><span class="ns-cambiar">${ico("refresh")} Cambiar imagen</span></span>
          </label>
        </div>
        <div class="col-2 ne-album" data-zona>
          <div class="ne-cab"><p class="etiqueta">${ico("fotos")} Álbum de fotos <small>(opcional)</small></p><span class="mini" data-cuenta></span></div>
          <div class="ne-fotos" data-fotos>
            <label class="ne-agregar">
              <input type="file" accept="image/*" multiple hidden data-agregar>
              ${ico("plus")}<b>Agregar fotos</b><small>Elige varias a la vez</small>
            </label>
          </div>
          <p class="mini ne-ayuda">Todas las fotos de la actividad (chocolatada, partido, cena…). Se ordenan solas por la hora en que se tomaron. Toca ${ico("star")} para usar una de portada.</p>
        </div>
        <label class="campo col-2"><span>Título</span><input name="t" maxlength="80" value="${esc(base.t)}" placeholder="Ej.: Chocolatada navideña 2026" required></label>
        <label class="campo"><span>Tipo</span><select name="tipo">${opciones}</select></label>
        <label class="campo"><span>Fecha</span><input type="date" name="fecha" value="${esc(base.fecha)}"></label>
        <label class="campo col-2"><span>Texto <small>(opcional)</small></span><textarea name="d" rows="3" maxlength="260" placeholder="Una o dos líneas: a quiénes se saluda, dónde y cuándo es la actividad…">${esc(base.d || "")}</textarea></label>
        <p class="mini col-2">Sale en la sección <b>Noticias</b> de laoficinafc.org.pe, ordenada por fecha. Si tiene álbum, la tarjeta abre la galería de fotos.</p>
      </form>`,
      alAbrir: async ventana => {
        m = ventana;
        if (opc.album) setTimeout(() => { const z = m.querySelector("[data-zona]"); z && z.scrollIntoView({ block: "start" }); }, 80);
        const lab = m.querySelector("[data-subir]"), inp = lab.querySelector("input[type=file]");
        pintarFotos();
        if (!nueva) { const ya = await N.imagen(base); if (ya) verPortada(ya); }
        inp.onchange = async () => {
          const file = inp.files && inp.files[0];
          inp.value = "";
          if (!file) return;
          if (!/^image\//.test(file.type)) return LO.toast("Ese archivo no es una imagen", "error");
          lab.classList.add("ocupado");
          try { portada = await prepararImagen(file); portadaFoto = null; portadaCambio = true; verPortada(portada); pintarFotos(); }
          catch (e) { console.error(e); LO.toast(e.message || "No se pudo preparar la imagen", "error"); }
          lab.classList.remove("ocupado");
        };
        const mas = m.querySelector("[data-agregar]");
        mas.onchange = () => { const fs = [...(mas.files || [])]; mas.value = ""; if (fs.length) agregar(fs); };
        // en la computadora también se pueden soltar las fotos encima
        const zona = m.querySelector("[data-zona]");
        zona.addEventListener("dragover", e => { e.preventDefault(); zona.classList.add("soltar"); });
        zona.addEventListener("dragleave", e => { if (!zona.contains(e.relatedTarget)) zona.classList.remove("soltar"); });
        zona.addEventListener("drop", e => { e.preventDefault(); zona.classList.remove("soltar"); if (e.dataTransfer && e.dataTransfer.files.length) agregar(e.dataTransfer.files); });
        zona.addEventListener("click", e => {
          const q = e.target.closest("[data-quitar-foto]"), p = e.target.closest("[data-portada-foto]");
          if (q) {
            const f = fotos.find(x => x.i === q.dataset.quitarFoto);
            if (!f) return;
            f.quitada = true;
            fotos.splice(fotos.indexOf(f), 1);
            if (f.ya) quitadas.push(f.i);
            if (portadaFoto === f.i) portadaFoto = null;
            pintarFotos();
          } else if (p) {
            const f = fotos.find(x => x.i === p.dataset.portadaFoto);
            if (!f || !(f.ya || f.listo)) return LO.toast("Espera a que termine de prepararse esa foto", "error");
            portadaFoto = f.i; portada = null; portadaCambio = true;
            if (f.th) verPortada(f.th); else N.miniatura(base.id, f.i).then(src => src && verPortada(src));
            pintarFotos();
          }
        });
      },
      acciones: [{ t: "Cancelar", v: null, clase: "btn-suave" }, {
        t: nueva ? "Publicar" : "Guardar cambios",
        antes: async ventana => {
          const campos = {
            t: ventana.querySelector("[name=t]").value.trim(), d: ventana.querySelector("[name=d]").value.trim(),
            tipo: ventana.querySelector("[name=tipo]").value, fecha: ventana.querySelector("[name=fecha]").value || base.fecha
          };
          if (!campos.t) { LO.toast("Ponle un título a la noticia", "error"); return false; }
          const boton = ventana.querySelector(".modal-pie [data-acc='1']"), pie = ventana.querySelector(".modal-pie");
          const textoBoton = boton.innerHTML;
          const estado = (txt, pct) => {
            boton.innerHTML = txt;
            let b = pie.querySelector(".ne-barra");
            if (pct == null) { if (b) b.remove(); return; }
            if (!b) { pie.insertAdjacentHTML("afterbegin", `<div class="ne-barra"><i></i></div>`); b = pie.querySelector(".ne-barra"); }
            b.firstElementChild.style.width = Math.round(pct * 100) + "%";
          };
          // mientras trabaja, la ventana no se cierra: ni Cancelar, ni la X, ni Escape
          const botones = [...ventana.querySelectorAll(".modal-pie button, .modal-cab [data-cerrar]")];
          ventana.bloqueado = true;
          botones.forEach(x => { x.disabled = true; });
          const soltar = () => { ventana.bloqueado = false; botones.forEach(x => { x.disabled = false; }); estado(textoBoton, null); };
          if (pendientes) estado("Preparando fotos…", 0);
          await preparando;
          const nuevas = fotos.filter(f => f.nueva && f.listo && !f.subida);
          const quedan = fotos.filter(f => f.ya || f.listo);
          if (nueva && !portada && !quedan.length) { soltar(); LO.toast("Elige la portada o agrega fotos al álbum", "error"); return false; }
          if ((nuevas.length || portada || portadaCambio) && !enNube()) { soltar(); LO.toast("Para subir fotos hace falta conexión con la nube del club", "error"); return false; }
          // 1) las fotos nuevas del álbum
          if (nuevas.length) {
            let hechas = 0;
            estado(`Subiendo 0 de ${nuevas.length} fotos…`, 0);
            try {
              await enParalelo(nuevas, 2, async f => {
                await conTope(LO.Nube.albumSubir(base.id, f.i, { img: new Uint8Array(await f.grande.arrayBuffer()), th: new Uint8Array(await f.mini.arrayBuffer()), w: f.w, h: f.h }), 120000);
                f.subida = true; hechas++;
                estado(`Subiendo ${hechas} de ${nuevas.length} fotos…`, hechas / nuevas.length);
              });
            } catch (e) {
              console.error(e);
              soltar(); pintarFotos();
              LO.toast(`Se subieron ${hechas} de ${nuevas.length} fotos. Revisa la señal y vuelve a tocar "${nueva ? "Publicar" : "Guardar cambios"}": seguirá con las que faltan.`, "error");
              return false;
            }
          }
          // 2) la portada: la elegida como archivo, la foto marcada con la estrella o, si es nueva, la primera del álbum
          if (nueva && !portada && !portadaFoto) { portadaFoto = fotos.filter(f => f.ya || f.listo)[0].i; portadaCambio = true; }
          if (portadaCambio) {
            estado("Guardando la portada…", 1);
            try {
              let img = portada;
              if (!img && portadaFoto) {
                const f = fotos.find(x => x.i === portadaFoto);
                const blob = f && f.grande ? f.grande : ((await N.fotoGrande(base.id, portadaFoto)) || {}).blob;
                if (!blob) throw new Error("No se pudo leer la foto elegida de portada");
                img = await aDataURL(blob);
              }
              if (img) await conTope(guardarImagen({ id: base.id, ...campos }, img), 120000);
            } catch (e) {
              console.error(e); soltar();
              LO.toast("No se pudo subir la portada: " + (e.code === "permission-denied" ? "sin permiso" : e.message), "error");
              return false;
            }
          }
          soltar();
          ventana._campos = campos;
        },
        v: ventana => ventana._campos
      }]
    });
    if (!res) {
      // se canceló después de un intento a medias: las fotos que alcanzaron a subir no quedan sueltas en la nube
      fotos.filter(f => f.nueva && f.subida).forEach(f => LO.Nube.albumBorrar(base.id, f.i).catch(e => console.warn(e)));
      return;
    }
    const ficha = n || { id: base.id, creado: new Date().toISOString() };
    Object.assign(ficha, res);
    const g = fotos.filter(f => f.ya || f.subida).map(f => ({ i: f.i, r: f.r, t: f.t }));
    if (g.length) ficha.g = g; else delete ficha.g;
    if (portadaFoto && g.some(f => f.i === portadaFoto)) ficha.gp = portadaFoto; else if (portadaCambio || !g.some(f => f.i === ficha.gp)) delete ficha.gp;
    // lo recién subido queda a mano para verlo sin volver a bajarlo
    fotos.filter(f => f.subida).forEach(f => {
      minis.set(base.id + "/" + f.i, Promise.resolve(f.th));
      grandes.set(base.id + "/" + f.i, Promise.resolve({ blob: f.grande, url: URL.createObjectURL(f.grande) }));
    });
    quitadas.forEach(fid => { minis.delete(base.id + "/" + fid); grandes.delete(base.id + "/" + fid); LO.Nube.albumBorrar(base.id, fid).catch(e => console.warn(e)); });
    if (nueva) (Store.data.noticias ||= []).push(ficha);
    const subidas = fotos.filter(f => f.nueva && f.subida).length;
    const detalle = [subidas ? `agregó ${nFotos(subidas)}` : "", quitadas.length ? `quitó ${nFotos(quitadas.length)}` : ""].filter(Boolean).join(" y ");
    Store.registrar(`${nueva ? "Publicó" : "Editó"} la noticia "${ficha.t}"${detalle ? ` (álbum: ${detalle})` : ""}`);
    Store.guardar();
    LO.toast(nueva ? "Noticia publicada: ya se ve en la web" : subidas ? `Listo: ${nFotos(subidas)} más en el álbum` : "Noticia actualizada");
  }

  async function quitar(n) {
    const c = fotosDe(n).length;
    if (!(await LO.confirmar("Quitar la noticia", `<b>${esc(n.t)}</b> desaparecerá de la página web y se borrará su imagen${c ? ` y las ${nFotos(c)} de su álbum` : ""}.`, "Quitar"))) return;
    Store.data.noticias = N.propias().filter(x => x.id !== n.id);
    cache.delete(n.id);
    if (enNube()) {
      LO.Nube.noticiaBorrar(n.id).catch(e => console.warn(e));
      fotosDe(n).forEach(f => LO.Nube.albumBorrar(n.id, f.i).catch(e => console.warn(e)));
    }
    Store.registrar(`Quitó la noticia "${n.t}"${c ? ` con su álbum de ${nFotos(c)}` : ""}`);
    Store.guardar();
    LO.toast("Noticia quitada de la web");
  }

  /* ---------------- panel: la vista ---------------- */
  LO.vistas.noticias = cont => {
    const lista = N.propias().slice().sort(orden);
    const ficha = n => {
      const tp = tipo(n.tipo), falta = cuenta(n), c = fotosDe(n).length;
      return `<article class="np-card">
        <div class="np-marco cargando" data-ver="${esc(n.id)}" role="button" tabindex="0" aria-label="${c ? "Ver el álbum" : "Ampliar"}: ${esc(n.t)}"><img alt=""><span class="giro" aria-hidden="true"></span>${c ? `<span class="np-nfotos">${ico("fotos")}${c}</span>` : ""}</div>
        <div class="np-txt">
          <span class="noti-chip">${ico(tp.ico)}${esc(tp.t)}</span>
          <h3>${esc(n.t)}</h3>
          <p class="mini">${esc(U.cap(U.fechaLarga(n.fecha)))}${falta ? ` · ${falta}` : ""}${c ? ` · ${nFotos(c)} en el álbum` : ""}</p>
          ${n.d ? `<p class="np-bajada">${esc(n.d)}</p>` : ""}
          <div class="np-acc">
            <button class="btn btn-suave btn-sm" data-editar="${esc(n.id)}">${ico("edit")}<span>Editar</span></button>
            <button class="btn btn-suave btn-sm" data-fotos="${esc(n.id)}">${ico("fotos")}<span>${c ? "Fotos" : "Agregar fotos"}</span></button>
            <button class="btn btn-suave btn-sm" data-quitar="${esc(n.id)}">${ico("trash")}<span>Quitar</span></button>
          </div>
        </div></article>`;
    };
    cont.innerHTML = `
      <div class="vista-cab"><div><p class="ceja">Página web</p><h1>Noticias</h1></div>
        <div class="acciones-cab"><button class="btn btn-rojo" data-nueva>${ico("plus")}<span>Publicar noticia</span></button></div></div>
      <p class="bajada">Los homenajes (día del abogado, del ingeniero, del odontólogo…), los saludos de cumpleaños, los comunicados y las fotos de las actividades del club. Cada noticia puede llevar un <b>álbum</b> con todas las fotos de la actividad. Lo que publiques aquí se ve en la sección <b>Noticias</b> de laoficinafc.org.pe.</p>
      ${lista.length ? `<div class="np-grid">${lista.map(ficha).join("")}</div>`
        : `<div class="vacio">${ico("image")}<p>Todavía no hay noticias publicadas.</p><button class="btn btn-rojo" data-nueva>${ico("plus")}<span>Publicar la primera</span></button></div>`}
      <p class="mini">Las imágenes se guardan reducidas en la nube del club. Se ven en la web las ${EN_WEB} noticias más recientes, de la más nueva a la más antigua; cada álbum admite hasta ${MAX_FOTOS} fotos.</p>`;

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
      const b = e.target.closest("[data-nueva],[data-editar],[data-quitar],[data-ver],[data-fotos]");
      if (!b) return;
      if (b.dataset.nueva !== undefined) return editar(null);
      if (b.dataset.editar) return editar(lista.find(x => x.id === b.dataset.editar));
      if (b.dataset.fotos) return editar(lista.find(x => x.id === b.dataset.fotos), { album: true });
      if (b.dataset.quitar) return quitar(lista.find(x => x.id === b.dataset.quitar));
      if (b.dataset.ver) {
        const n = lista.find(x => x.id === b.dataset.ver);
        if (!n) return;
        if (fotosDe(n).length) return N.abrirAlbum(n, { desde: b });
        const src = await N.imagen(n); if (src) visor(src, n.t);
      }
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
