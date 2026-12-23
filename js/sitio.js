/* =========================================================
   Sitio público + arranque de la aplicación
   ========================================================= */
(function () {
  const { U } = LO;
  const ico = LO.ico, esc = U.esc;
  const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;

  function pintarSitio() {
    // historia y valores
    U.$("#historia-texto").innerHTML = LO.CLUB.historia.map(p => `<p>${esc(p)}</p>`).join("");
    U.$("#valores").innerHTML = LO.CLUB.valores.map((v, i) => `<div class="valor rv" style="--d:${i * 90}ms"><span class="valor-num">0${i + 1}</span><h3>${esc(v.t)}</h3><p>${esc(v.d)}</p></div>`).join("");

    // matriz de la hoja de ruta
    U.$("#matriz-ruta").innerHTML = `
      <div class="mr-cab"><span></span>${LO.HORIZONTES.map((h, i) => `<span class="mr-h"><i>${i + 1}</i>${h}</span>`).join("")}</div>
      ${LO.PILARES.map(p => `<div class="mr-fila"><h3>${esc(p.t)}</h3>${p.items.map((it, i) => `<div class="mr-celda ${/sitio web/i.test(it) ? "hecho" : ""}" style="--d:${i * 70}ms"><span class="mr-tag">${LO.HORIZONTES[i]}</span><p>${esc(it)}</p>${/sitio web/i.test(it) ? `<em>${ico("check")} En marcha: esta web</em>` : ""}</div>`).join("")}</div>`).join("")}`;

    // línea del campus
    const campus = U.$("#campus-linea");
    campus.innerHTML = `
      <ol class="cl-pasos" role="tablist">${LO.CAMPUS.map((c, i) => `<li><button role="tab" class="${i === 0 ? "on" : ""}" data-paso="${i}" aria-selected="${i === 0}"><span class="cl-n">${i + 1}</span><span class="cl-t">${esc(c.t)}</span></button></li>`).join("")}</ol>
      <div class="cl-detalle" id="cl-detalle"></div>`;
    const detalle = i => {
      const c = LO.CAMPUS[i];
      U.$("#cl-detalle").innerHTML = `<div class="cl-card"><span class="cl-etapa">Etapa ${i + 1} de ${LO.CAMPUS.length}</span><h3>${esc(c.t)}</h3><p>${esc(c.d)}</p>
        <div class="cl-prog"><i style="width:${((i + 1) / LO.CAMPUS.length * 100).toFixed(0)}%"></i></div>
        <div class="cl-nav"><button class="btn-icono" data-mover="-1" ${i === 0 ? "disabled" : ""} aria-label="Etapa anterior">${ico("chevL")}</button><button class="btn-icono" data-mover="1" ${i === LO.CAMPUS.length - 1 ? "disabled" : ""} aria-label="Etapa siguiente">${ico("chevR")}</button></div></div>`;
      campus.querySelectorAll("[data-paso]").forEach((b, k) => { b.classList.toggle("on", k === i); b.classList.toggle("pasado", k < i); b.setAttribute("aria-selected", k === i); });
      campus.dataset.i = i;
    };
    detalle(0);
    campus.addEventListener("click", e => {
      const b = e.target.closest("[data-paso]"); if (b) return detalle(+b.dataset.paso);
      const m = e.target.closest("[data-mover]"); if (m) detalle(Math.max(0, Math.min(LO.CAMPUS.length - 1, +campus.dataset.i + +m.dataset.mover)));
    });

    // agenda: próximo evento con cuenta regresiva y cumpleañeros del mes
    LO.Agenda.pintarEventos(U.$("#eventos-cont"));
    // lo que diga el panel (rifas anunciadas) manda sobre los eventos escritos en el código
    const refrescarEventos = () => LO.Agenda.cargarEventos().then(ok => {
      if (!ok) return;
      LO.Agenda.pintarEventos(U.$("#eventos-cont"));
      U.$$("#eventos-cont .rv").forEach(el => { const r = el.getBoundingClientRect(); if (r.top < innerHeight) el.classList.add("in"); else LO.Agenda.observar && LO.Agenda.observar(el); });
    });
    refrescarEventos();
    // noticias del club: lo publicado en el panel manda sobre lo escrito en contenido.js
    const cajaNoti = U.$("#noticias-cont");
    const refrescarNoticias = () => {
      LO.Noti.pintar(cajaNoti);
      U.$$("#noticias-cont .rv").forEach(el => { const r = el.getBoundingClientRect(); if (r.top < innerHeight) el.classList.add("in"); else LO.Agenda.observar && LO.Agenda.observar(el); });
    };
    refrescarNoticias();
    // con lo publicado ya a mano, un enlace directo a un álbum (#album/{id}) abre su galería
    LO.Noti.cargar().then(ok => { if (ok) refrescarNoticias(); }).finally(() => LO.Noti.desdeEnlace());
    LO.Agenda.pintarCumples(U.$("#cumples-cont"));
    // asociados activos: se pintan cuando llega lo publicado por el panel (sin red, con la copia del código)
    LO.Agenda.cargarPublicos().then(ok => { if (ok) LO.Agenda.pintarCumples(U.$("#cumples-cont")); }).catch(() => {}).finally(() => LO.Plantel.pintar());

    // junta directiva
    U.$("#junta-periodo").textContent = LO.JUNTA.periodo;
    U.$("#junta-nota").textContent = LO.JUNTA.nota;
    U.$("#junta-grid").innerHTML = LO.JUNTA.miembros.map((m, i) => `
      <button class="carta rv ${m.nombre ? "" : "vacante"} ${i === 0 ? "destacada" : ""}" style="--d:${(i % 4) * 70}ms" aria-label="${esc(m.cargo)}: ${esc(m.nombre || "por designar")}">
        <span class="carta-in">
          <span class="carta-cara">
            <span class="carta-ini">${m.nombre ? U.iniciales(m.nombre.replace(/\b[A-Z]\.\s?/g, "")) : "?"}</span>
            <span class="carta-cargo">${esc(m.cargo)}</span>
            <span class="carta-nom">${esc(m.nombre || "Por designar")}</span>
          </span>
          <span class="carta-dorso">
            <span class="carta-cargo">${esc(m.cargo)}</span>
            <ul>${m.f.map(f => `<li>${esc(f)}</li>`).join("")}</ul>
          </span>
        </span>
      </button>`).join("");
    U.$("#junta-grid").addEventListener("click", e => { const c = e.target.closest(".carta"); if (c) c.classList.toggle("girada"); });

    // documentos
    const iconoDoc = { ruta: "map", junta: "users", normas: "flag", whatsapp: "msg" };
    U.$("#docs").innerHTML = LO.ENLACES.map((l, i) => `<a class="doc rv" style="--d:${i * 80}ms" href="${l.url}" target="_blank" rel="noopener">
      <span class="doc-ico">${ico(iconoDoc[l.icono])}</span><span class="doc-num">0${i + 1}</span>
      <h3>${esc(l.t)}</h3><p>${esc(l.d)}</p><span class="doc-ir">Ver documento ${ico("external")}</span></a>`).join("");
    U.$("#pie-docs").innerHTML = LO.ENLACES.map(l => `<a href="${l.url}" target="_blank" rel="noopener">${esc(l.t)}</a>`).join("");
    U.$("#anio").textContent = new Date().getFullYear();
    const C = LO.CONTACTO;
    U.$("#pie-contacto").insertAdjacentHTML("beforeend", `
      <a href="https://wa.me/${C.whatsapp}" target="_blank" rel="noopener">${ico("whatsapp")}<span>${esc(C.whatsappVer)}</span></a>
      <a href="mailto:${C.correo}">${ico("mail")}<span>${esc(C.correo).replace("@", "<wbr>@")}</span></a>
      <a href="${C.facebook}" target="_blank" rel="noopener">${ico("facebook")}<span>Facebook del club</span></a>`);

    // marca deportiva (swoosh rojo) y patrocinadores
    U.$$("[data-swoosh]").forEach(el => { el.innerHTML = LO.SWOOSH; });
    const tarjeta = (p, i) => {
      const dentro = `<span class="patro-logo"><img src="assets/patrocinadores/${p.id}.jpg?v=1" alt="Logo de ${esc(p.t)}" loading="lazy" width="640" height="640"></span>
        <span class="patro-pie"><h3>${esc(p.t)}</h3>${p.d ? `<p>${esc(p.d)}</p>` : ""}${p.url ? `<span class="patro-web">${esc(p.url.replace(/^https?:\/\//, ""))} ${ico("external")}</span>` : ""}</span>`;
      return p.url
        ? `<a class="patro con-web rv" style="--d:${(i % 4) * 80}ms" href="${p.url}" target="_blank" rel="noopener" aria-label="${esc(p.t)}: abrir su página web">${dentro}</a>`
        : `<div class="patro rv" style="--d:${(i % 4) * 80}ms">${dentro}</div>`;
    };
    U.$("#patro-grid").innerHTML = LO.PATROCINADORES.map(tarjeta).join("") + `
      <a class="patro patro-cta rv" style="--d:${(LO.PATROCINADORES.length % 4) * 80}ms" href="#junta">
        <span class="patro-cta-mas" aria-hidden="true">+</span>
        <h3>Tu marca aquí</h3>
        <p>¿Tu empresa quiere acompañar al club? Conversa con la Junta Directiva.</p>
      </a>`;

    // uniforme de la temporada: vitrina con puntos sobre cada pieza, conjunto completo y ficha
    const UNI = LO.UNIFORME, uni = U.$("#uni");
    uni.innerHTML = `
      <figure class="uni-foto uni-conjunto rv" style="--d:0ms">
        <button class="uni-ampliar" data-uni-ver="assets/uniforme/conjunto-2026.jpg" aria-label="Ampliar el conjunto completo">
          <img src="assets/uniforme/conjunto-2026.jpg" alt="Uniforme ${UNI.temporada} completo en un maniquí: camiseta negra con mangas rojas, short negro y medias rojas" loading="lazy" width="436" height="948">
        </button>
        <figcaption>Conjunto completo</figcaption>
      </figure>
      <figure class="uni-foto uni-vitrina rv" style="--d:120ms">
        <div class="uni-escena">
          <button class="uni-ampliar" data-uni-ver="assets/uniforme/vitrina-2026.jpg" aria-label="Ampliar la vitrina">
            <img src="assets/uniforme/vitrina-2026.jpg" alt="Uniforme ${UNI.temporada} en una vitrina de museo" loading="lazy" width="1200" height="1312">
          </button>
          ${UNI.piezas.map((p, i) => `<button class="uni-pin" data-pin="${i}" style="left:${p.x}%;top:${p.y}%;--k:${i}" aria-label="${esc(p.t)}"><span>${i + 1}</span><em>${esc(p.t)}</em></button>`).join("")}
        </div>
        <figcaption>Toca los números para ver cada detalle</figcaption>
      </figure>
      <div class="uni-ficha rv" style="--d:240ms">
        <ol class="uni-piezas">${UNI.piezas.map((p, i) => `<li data-pin="${i}"><span class="uni-n">${i + 1}</span><div><h3>${esc(p.t)}</h3><p>${esc(p.d)}</p></div></li>`).join("")}</ol>
        <div class="uni-paleta">${UNI.colores.map(c => `<span><i style="--c:${c.c}"></i>${esc(c.t)}</span>`).join("")}</div>
        <p class="uni-marca"><span data-swoosh></span><span>Indumentaria oficial · Temporada ${UNI.temporada}</span></p>
      </div>`;
    uni.querySelector("[data-swoosh]").innerHTML = LO.SWOOSH;
    const marcar = i => uni.querySelectorAll("[data-pin]").forEach(el => el.classList.toggle("on", el.dataset.pin === String(i)));
    uni.addEventListener("pointerover", e => { const p = e.target.closest("[data-pin]"); if (p) marcar(p.dataset.pin); });
    uni.addEventListener("pointerleave", () => marcar(null));
    uni.addEventListener("focusin", e => { const p = e.target.closest("[data-pin]"); if (p) marcar(p.dataset.pin); });
    uni.addEventListener("click", e => {
      const p = e.target.closest(".uni-pin");
      if (p) { const on = p.classList.contains("on") && p.dataset.toque; uni.querySelectorAll(".uni-pin").forEach(x => delete x.dataset.toque); if (on) marcar(null); else { marcar(p.dataset.pin); p.dataset.toque = "1"; } return; }
      const v = e.target.closest("[data-uni-ver]");
      if (!v) return;
      const visor = document.createElement("div");
      visor.className = "cw-visor"; visor.setAttribute("role", "dialog"); visor.setAttribute("aria-label", `Uniforme ${UNI.temporada}`);
      visor.innerHTML = `<img src="${v.dataset.uniVer}" alt=""><button class="btn-icono cw-cerrar" aria-label="Cerrar">${ico("x")}</button>`;
      const cerrar = () => { visor.remove(); removeEventListener("keydown", tecla); document.body.classList.remove("sin-scroll"); };
      const tecla = ev => { if (ev.key === "Escape") cerrar(); };
      visor.addEventListener("click", cerrar); addEventListener("keydown", tecla);
      document.body.append(visor); document.body.classList.add("sin-scroll");
    });

    // la última lista de convocados (la publica el panel al cerrar la lista)
    LO.Convocados.web(U.$("#convocados-web"));
    // al volver del panel en la misma pestaña: convocados, eventos, noticias y cumpleañeros al día
    // (antes las noticias y los cumpleañeros quedaban como estaban al abrir la página)
    LO.alVolverAlSitio = () => Promise.all([LO.Convocados.web(U.$("#convocados-web")).catch(() => {}), refrescarEventos().catch(() => {}),
      LO.Noti.cargar().catch(() => false).then(() => refrescarNoticias()),
      LO.Agenda.cargarPublicos().then(ok => { if (ok) { LO.Agenda.pintarCumples(U.$("#cumples-cont")); LO.Plantel.pintar(); } }).catch(() => {})]);

    // datos del héroe
    const dias = U.diasEntre(LO.CLUB.fundacion, U.hoy());
    const elDias = U.$("#dias-club");
    const prox = LO.Asis.proximaJornada();
    U.$("#prox-jornada").textContent = prox === U.hoy() ? "¡Hoy!" : U.cap(U.fechaCorta(prox));
    if (quieto) elDias.textContent = dias.toLocaleString("es-PE");
    else {
      const t0 = performance.now();
      const paso = t => { const k = Math.min(1, (t - t0) / 1600); elDias.textContent = Math.round(dias * (1 - Math.pow(1 - k, 3))).toLocaleString("es-PE"); if (k < 1) requestAnimationFrame(paso); };
      requestAnimationFrame(paso);
    }
  }

  function interacciones() {
    // cabecera al hacer scroll
    const cab = U.$("#cabecera");
    const alScroll = () => cab.classList.toggle("solida", scrollY > 30);
    addEventListener("scroll", alScroll, { passive: true }); alScroll();

    // menú móvil
    const btn = U.$("#menu-btn"), menu = U.$("#menu");
    btn.addEventListener("click", () => { const abierto = menu.classList.toggle("abierto"); btn.setAttribute("aria-expanded", abierto); cab.classList.toggle("menu-abierto", abierto); });
    menu.addEventListener("click", e => { if (e.target.closest("a")) { menu.classList.remove("abierto"); cab.classList.remove("menu-abierto"); btn.setAttribute("aria-expanded", false); } });

    // aparición al hacer scroll
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    U.$$(".rv").forEach(el => io.observe(el));
    LO.Agenda.observar = el => io.observe(el);

    // el escudo sigue al puntero (solo escritorio)
    const esc = U.$("#escudo-heroe");
    if (!quieto && matchMedia("(pointer:fine)").matches && esc) {
      addEventListener("pointermove", e => {
        if (document.body.classList.contains("modo-app")) return;
        const x = (e.clientX / innerWidth - 0.5), y = (e.clientY / innerHeight - 0.5);
        esc.style.transform = `translate3d(${x * -14}px, ${y * -10}px, 0) rotateY(${x * 10}deg) rotateX(${y * -8}deg)`;
      }, { passive: true });
    }
  }

  /* ---------------- maqueta 3D (se descarga al acercarse a Campus) ---------------- */
  function estadio3D() {
    const host = U.$("#estadio");
    if (!host) return;
    const fallo = msg => { host.classList.add("sin-3d"); U.$(".estadio-carga", host).innerHTML = `<p>${msg}</p>`; };
    const cargar = () => import(new URL("js/estadio3d.js?v=4", document.baseURI).href)
      .then(m => m.montar(host))
      .catch(err => { console.error(err); fallo("No se pudo cargar la maqueta 3D. Revisa tu conexión y vuelve a cargar la página."); });
    if (!("IntersectionObserver" in window)) return cargar();
    const io = new IntersectionObserver((es, o) => { if (es.some(e => e.isIntersecting)) { o.disconnect(); cargar(); } }, { rootMargin: "800px 0px" });
    io.observe(host);
  }

  /* ---------------- arranque ---------------- */
  LO.Store.cargar();
  pintarSitio();
  interacciones();
  estadio3D();
  addEventListener("hashchange", LO.enrutar);
  LO.enrutar();

  if ("serviceWorker" in navigator && location.protocol === "https:") {
    addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
  }
})();
