/* =========================================================
   Lista de convocados: al cerrar la lista de una jornada se
   dibuja una imagen 1080×1350 (formato de WhatsApp e Instagram)
   con los presentes por orden de llegada, lista para compartir.
   ========================================================= */
(function () {
  const { U, Store } = LO;
  const ico = LO.ico, esc = U.esc;
  const W = 1080, H = 1350, M = 84;
  const C = { negro: "#0b0b0d", carta: "#141418", blanco: "#f4f1ec", gris: "#a39d96", gris2: "#6f6a64", rojo: "#e0161f", rojo3: "#7a0a10" };
  const DISP = '"Big Shoulders Display", Impact, "Arial Narrow", sans-serif';
  const TXT = '"Manrope", system-ui, "Segoe UI", sans-serif';

  let escudo = null;
  const cargarEscudo = () => escudo ||= new Promise((ok, mal) => {
    const im = new Image(); im.onload = () => ok(im); im.onerror = mal; im.src = "assets/escudo-claro.png";
  });
  const fuentes = () => Promise.all([
    document.fonts.load(`900 120px ${DISP}`), document.fonts.load(`800 40px ${DISP}`),
    document.fonts.load(`700 30px ${TXT}`), document.fonts.load(`500 30px ${TXT}`), document.fonts.load(`italic 600 30px ${TXT}`)
  ]).catch(() => {});

  /* convocados = presentes y tardanzas, en el orden en que llegaron
     (en la web pública la jornada ya trae la lista hecha: j.gente = [{nombre, dorsal}]) */
  const convocados = j => j.gente || LO.Asis.presentesDe(j).map(id => Store.asociado(id)).filter(Boolean);

  /* bloques: equipos de 6 en los recreativos; una sola lista en lo demás */
  function bloques(j, lista) {
    if (j.tipo !== "recreativo" || lista.length < 12) return [{ t: null, gente: lista.map((a, i) => ({ a, n: i + 1 })) }];
    const out = [];
    let i = 0;
    for (; i + 6 <= lista.length; i += 6) out.push({ t: `Equipo ${out.length + 1}`, gente: lista.slice(i, i + 6).map((a, k) => ({ a, n: i + k + 1 })) });
    if (i < lista.length) out.push({ t: "En espera", gente: lista.slice(i).map((a, k) => ({ a, n: i + k + 1 })), espera: true });
    return out;
  }

  /* el swoosh de Nike, la marca deportiva del club: el mismo trazo de la web (LO.SWOOSH),
     en el dorado del uniforme real (#e2b53c) con un brillo metálico */
  const SWOOSH = new Path2D((String(LO.SWOOSH).match(/ d="([^"]+)"/) || [])[1] || "");
  const SW_X = 24, SW_Y0 = 7.8, SW_Y1 = 16.2;   // caja del trazo en su viewBox
  const altoSwoosh = ancho => ancho * (SW_Y1 - SW_Y0) / SW_X;
  function swoosh(x, izq, arriba, ancho) {
    const s = ancho / SW_X;
    x.save();
    x.translate(izq, arriba); x.scale(s, s); x.translate(0, -SW_Y0);
    const g = x.createLinearGradient(0, SW_Y1, SW_X, SW_Y0);
    g.addColorStop(0, "#a87a22"); g.addColorStop(.45, "#e2b53c"); g.addColorStop(.7, "#f7dc8c"); g.addColorStop(1, "#c9962e");
    x.fillStyle = g;
    x.shadowColor = "rgba(226,181,60,.28)"; x.shadowBlur = 22;
    x.fill(SWOOSH);
    x.restore();
  }

  function encajar(ctx, txt, max, peso, tam, fam) {
    let t = tam;
    do { ctx.font = `${peso} ${t}px ${fam}`; if (ctx.measureText(txt).width <= max) return t; t -= 1; } while (t > 12);
    return t;
  }

  async function dibujar(j) {
    await fuentes();
    const img = await cargarEscudo().catch(() => null);
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const x = cv.getContext("2d");
    const lista = convocados(j);

    /* fondo: negro, luz roja arriba a la derecha y las franjas diagonales de sus documentos */
    x.fillStyle = C.negro; x.fillRect(0, 0, W, H);
    let g = x.createRadialGradient(W * .92, H * .08, 0, W * .92, H * .08, W * .85);
    g.addColorStop(0, "rgba(224,22,31,.30)"); g.addColorStop(1, "rgba(224,22,31,0)");
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.save(); x.globalAlpha = .035; x.strokeStyle = "#fff"; x.lineWidth = 26;
    for (let k = -H; k < W + H; k += 92) { x.beginPath(); x.moveTo(k, H); x.lineTo(k + H * .36, 0); x.stroke(); }
    x.restore();
    // las tres franjas de sus documentos, en el canto izquierdo
    [[C.rojo3, 0, 14], [C.rojo, 14, 8], [C.blanco, 22, 3]].forEach(([c, dx, w]) => { x.fillStyle = c; x.fillRect(dx, 0, w, H); });
    // marco fino
    x.strokeStyle = "rgba(255,255,255,.09)"; x.lineWidth = 2; x.strokeRect(46, 34, W - 80, H - 68);

    /* cabecera: escudo y nombre del club, fecha a la derecha */
    const eh = 132, ew = img ? eh * img.width / img.height : 0;
    if (img) { x.save(); x.shadowColor = "rgba(224,22,31,.45)"; x.shadowBlur = 30; x.drawImage(img, M, M - 6, ew, eh); x.restore(); }
    const tx = M + ew + 26;
    x.textBaseline = "alphabetic"; x.textAlign = "left";
    x.fillStyle = C.blanco; x.font = `900 52px ${DISP}`; x.fillText("LA OFICINA", tx, M + 50);
    x.fillStyle = C.rojo; x.font = `800 34px ${DISP}`; x.letterSpacing = "6px"; x.fillText("FÚTBOL CLUB", tx, M + 92); x.letterSpacing = "0px";
    x.fillStyle = C.gris; x.font = `600 19px ${TXT}`; x.letterSpacing = "4px"; x.fillText("YURIMAGUAS · LORETO", tx, M + 122); x.letterSpacing = "0px";
    const d = U.parse(j.fecha);
    x.textAlign = "right";
    x.fillStyle = C.blanco; x.font = `900 92px ${DISP}`; x.fillText(U.pad(d.getDate()), W - M, M + 70);
    x.fillStyle = C.gris; x.font = `800 26px ${DISP}`; x.letterSpacing = "5px"; x.fillText(`${U.MESES[d.getMonth()].toUpperCase()} ${d.getFullYear()}`, W - M + 5, M + 108); x.letterSpacing = "0px";

    /* título: más compacto cuando la lista es larga, para que los nombres respiren */
    const nb = bloques(j, lista).filter(b => b.t).length;
    const compacto = lista.length + nb > 16;
    let y = M + eh + (compacto ? 80 : 96);
    x.textAlign = "left";
    x.fillStyle = C.rojo; x.font = `800 34px ${DISP}`; x.letterSpacing = "12px"; x.fillText("LISTA DE", M, y); x.letterSpacing = "0px";
    y += compacto ? 100 : 128;
    x.fillStyle = C.blanco; x.font = `900 ${encajar(x, "CONVOCADOS", W - 2 * M, 900, compacto ? 116 : 150, DISP)}px ${DISP}`; x.fillText("CONVOCADOS", M - 4, y);
    y += compacto ? 44 : 50;
    const tipo = LO.TIPOS[j.tipo];
    x.fillStyle = C.gris; x.font = `600 27px ${TXT}`;
    x.fillText(`${U.cap(U.DIAS[d.getDay()])} ${d.getDate()} de ${U.MESES[d.getMonth()]} · ${tipo.t}${j.tipo === "recreativo" ? " · 6 vs 6" : ""}`, M, y);
    // el swoosh, a la derecha del título y apoyado en la línea de la fecha
    { const a = compacto ? 132 : 150; swoosh(x, W - M - a, y + 4 - altoSwoosh(a), a); }
    y += 34;
    x.fillStyle = C.rojo; x.fillRect(M, y, 120, 5);
    x.fillStyle = "rgba(255,255,255,.12)"; x.fillRect(M + 132, y + 2, W - 2 * M - 132, 1);
    y += compacto ? 30 : 44;

    /* la lista */
    const pie = H - M - 70;
    if (!lista.length) {
      x.fillStyle = C.gris; x.font = `600 34px ${TXT}`; x.fillText("Nadie quedó marcado como presente.", M, y + 60);
    } else {
      const bs = bloques(j, lista);
      const filas = lista.length + bs.filter(b => b.t).length * 1.15;
      const cols = filas > 13 ? 2 : 1;
      // reparto: en dos columnas los bloques no se parten; sin bloques, mitad y mitad
      let colA = bs, colB = [];
      if (cols === 2) {
        if (bs.length === 1) { const m = Math.ceil(lista.length / 2); colA = [{ t: null, gente: bs[0].gente.slice(0, m) }]; colB = [{ t: null, gente: bs[0].gente.slice(m) }]; }
        else { let mejor = 1, dif = 1e9; for (let k = 1; k < bs.length; k++) { const a = bs.slice(0, k).reduce((s, b) => s + b.gente.length + 1.15, 0); const df = Math.abs(a - filas / 2); if (df < dif) { dif = df; mejor = k; } } colA = bs.slice(0, mejor); colB = bs.slice(mejor); }
      }
      const altoCol = c => c.reduce((s, b) => s + b.gente.length + (b.t ? 1.15 : 0), 0) + Math.max(0, c.length - 1) * .45;
      const maxFilas = Math.max(altoCol(colA), altoCol(colB));
      const fh = Math.min(66, (pie - y - 20) / maxFilas);
      const ancho = cols === 2 ? (W - 2 * M - 40) / 2 : W - 2 * M;
      const tam = Math.max(19, Math.min(36, fh * .56));
      const pintarCol = (col, cx) => {
        let cy = y;
        col.forEach((b, bi) => {
          if (bi) cy += fh * .45;
          if (b.t) {
            x.textAlign = "left"; x.fillStyle = b.espera ? C.gris : C.rojo;
            x.font = `800 ${Math.round(tam * .95)}px ${DISP}`; x.letterSpacing = "4px"; x.fillText(b.t.toUpperCase(), cx, cy + fh * .72); x.letterSpacing = "0px";
            x.fillStyle = "rgba(255,255,255,.10)"; x.fillRect(cx, cy + fh * .98, ancho, 1);
            cy += fh * 1.15;
          }
          b.gente.forEach(({ a, n }) => {
            const base = cy + fh * .66;
            // número de llegada en una pastilla
            const r = fh * .36;
            x.fillStyle = b.espera ? "rgba(255,255,255,.07)" : "rgba(224,22,31,.16)";
            x.beginPath(); x.arc(cx + r, cy + fh * .5, r, 0, Math.PI * 2); x.fill();
            x.fillStyle = b.espera ? C.gris : "#ff5a60"; x.textAlign = "center";
            x.font = `800 ${Math.round(r * 1.05)}px ${DISP}`; x.fillText(String(n), cx + r, cy + fh * .5 + r * .37);
            // nombre y dorsal
            x.textAlign = "left";
            const nx = cx + r * 2 + 18;
            const dorsal = a.dorsal ? `#${a.dorsal}` : "";
            x.font = `800 ${Math.round(tam * .78)}px ${DISP}`;
            const dw = dorsal ? x.measureText(dorsal).width + 16 : 0;
            const nombre = cols === 2 ? corto(a.nombre) : a.nombre;
            const t = encajar(x, nombre, ancho - (nx - cx) - dw, 700, Math.round(tam), TXT);
            x.fillStyle = b.espera ? C.gris : C.blanco; x.font = `700 ${t}px ${TXT}`; x.fillText(nombre, nx, base);
            if (dorsal) { x.textAlign = "right"; x.fillStyle = C.gris2; x.font = `800 ${Math.round(tam * .78)}px ${DISP}`; x.fillText(dorsal, cx + ancho, base); }
            cy += fh;
          });
        });
      };
      pintarCol(colA, M);
      if (cols === 2) {
        x.fillStyle = "rgba(255,255,255,.08)"; x.fillRect(W / 2, y + 6, 1, maxFilas * fh - 12);
        pintarCol(colB, M + ancho + 40);
      }
    }

    /* pie: total, lema y web */
    const py = H - M + 4;
    x.textAlign = "left";
    x.fillStyle = C.blanco; x.font = `900 46px ${DISP}`;
    const total = String(lista.length);
    x.fillText(total, M, py);
    const tw = x.measureText(total).width;
    x.fillStyle = C.gris; x.font = `700 21px ${TXT}`; x.letterSpacing = "3px";
    x.fillText(lista.length === 1 ? "CONVOCADO" : "CONVOCADOS", M + tw + 14, py - 4); x.letterSpacing = "0px";
    x.textAlign = "right";
    x.fillStyle = C.blanco; x.font = `italic 600 25px ${TXT}`; x.fillText(LO.CLUB.lema, W - M, py - 34);
    x.fillStyle = C.gris; x.font = `700 19px ${TXT}`; x.letterSpacing = "3px";
    x.fillText("LAOFICINAFC.ORG.PE", W - M + 3, py - 4); x.letterSpacing = "0px";
    return cv;
  }

  /* nombre y primer apellido, sin dejar colgadas partículas como "del" o "de la" */
  const PART = new Set(["de", "del", "la", "las", "los", "y", "da", "di", "van", "von"]);
  function corto(n) {
    const p = String(n || "").trim().split(/\s+/);
    if (p.length <= 2) return p.join(" ");
    let i = p.length > 3 ? 2 : 1;
    if (PART.has(p[1].toLowerCase()) || (p.length > 3 && PART.has(p[2].toLowerCase()))) i = 1;
    const out = [p[0]];
    while (i < p.length && PART.has(p[i].toLowerCase())) out.push(p[i++]);
    if (i < p.length) out.push(p[i]);
    return out.join(" ");
  }

  const nombreArchivo = j => `convocados-la-oficina-${j.fecha}.png`;
  const aBlob = cv => new Promise(ok => cv.toBlob(ok, "image/png"));

  /* la tarjeta del panel: vista previa + compartir + descargar */
  LO.Convocados = {
    html: j => `<section class="tarjeta convocados" id="convocados">
        <header class="tarjeta-cab"><h2>${ico("users")} Lista de convocados</h2><span class="mini">Imagen lista para compartir</span></header>
        <div class="conv-cuerpo">
          <div class="conv-marco"><img id="conv-img" alt="Lista de convocados del ${esc(U.fechaLarga(j.fecha))}"><span class="giro" aria-hidden="true"></span></div>
          <div class="conv-lado">
            <p class="conv-titulo">${convocados(j).length} convocados</p>
            <p class="mini">Los presentes por orden de llegada${j.tipo === "recreativo" ? ", con los equipos de 6" : ""}. Se actualiza sola si corriges la lista.</p>
            <button class="btn btn-rojo btn-bloque" data-conv-compartir>${ico("share")}<span>Compartir</span></button>
            <button class="btn btn-suave btn-bloque" data-conv-descargar>${ico("download")}<span>Descargar imagen</span></button>
            <p class="mini">En el celular, "Compartir" abre WhatsApp, Instagram y demás. En la computadora la imagen se descarga para adjuntarla.</p>
            <p class="conv-web">${ico("check")}<span>Publicada en la página web del club</span></p>
            <a class="btn btn-suave btn-bloque" href="#convocados-web">${ico("external")}<span>Verla en la página web</span></a>
          </div>
        </div>
      </section>`,

    async pintar(cont, j) {
      const im = cont.querySelector("#conv-img");
      if (!im) return;
      const marco = im.parentElement; marco.classList.add("cargando");
      const cv = await dibujar(j);
      const b = await aBlob(cv);
      if (im._url) URL.revokeObjectURL(im._url);
      im._url = URL.createObjectURL(b); im.src = im._url;
      im._blob = b;
      marco.classList.remove("cargando");
      const t = cont.querySelector(".conv-titulo"); if (t) { const n = convocados(j).length; t.textContent = `${n} convocado${n === 1 ? "" : "s"}`; }
    },

    async compartir(cont, j) {
      const im = cont.querySelector("#conv-img");
      const b = im && im._blob ? im._blob : await aBlob(await dibujar(j));
      const f = new File([b], nombreArchivo(j), { type: "image/png" });
      const texto = `Lista de convocados · ${U.cap(U.fechaLarga(j.fecha))} · ${LO.CLUB.corto}`;
      if (navigator.canShare && navigator.canShare({ files: [f] })) {
        try { await navigator.share({ files: [f], title: texto, text: texto }); return; }
        catch (e) { if (e && e.name === "AbortError") return; }
      }
      U.descargar(nombreArchivo(j), b, "image/png");
      LO.toast("Imagen descargada: adjúntala en WhatsApp");
    },

    async descargar(cont, j) {
      const im = cont.querySelector("#conv-img");
      const b = im && im._blob ? im._blob : await aBlob(await dibujar(j));
      U.descargar(nombreArchivo(j), b, "image/png");
      LO.toast("Imagen de convocados descargada");
    },

    dibujar,
    web
  };

  /* ---------------- web pública: la última lista cerrada, publicada por el panel en publico/convocados ---------------- */
  const locales = () => (Store.data.jornadas || []).filter(j => j.cerrada).sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 6)
    .map(j => ({ id: j.id, fecha: j.fecha, tipo: j.tipo, foto: !!j.fotoPub, gente: convocados(j).map(a => ({ nombre: a.nombre, dorsal: a.dorsal || "" })) }));
  let jornadas = [], actual = 0, blob = null;

  /* foto oficial post partido de la jornada elegida (copia pública en publico/foto-{jornada}) */
  const fotos = new Map();   // jornada → { img, tomada } (solo las encontradas)
  let fotoVista = null;      // { j, d } de la foto que se está mostrando
  const archivoFoto = j => `foto-post-partido-la-oficina-${j.fecha}.jpg`;
  async function pintarFoto(sec, j, i) {
    const caja = sec.querySelector(".cw-foto");
    if (!caja) return;
    fotoVista = null;
    if (!j.foto) { caja.hidden = true; return; }
    const marco = caja.querySelector(".cwf-marco"), im = marco.querySelector("img");
    caja.hidden = false;
    marco.classList.add("cargando");
    let d = fotos.get(j.id);
    if (!d) { d = await LO.Agenda.leerDoc("publico/foto-" + j.id); if (d && d.img) fotos.set(j.id, d); }
    if (actual !== i) return;
    if (!d || !d.img || !/^data:image\/jpeg;base64,/.test(d.img)) { caja.hidden = true; return; }
    fotoVista = { j, d };
    const t = d.tomada ? new Date(d.tomada) : null, f = U.parse(j.fecha);
    caja.querySelector(".cwf-hora b").textContent = t && !isNaN(t) ? `${U.pad(t.getHours())}:${U.pad(t.getMinutes())}` : "—";
    caja.querySelector(".cwf-fecha").textContent = `${U.cap(U.DIAS[f.getDay()])} ${f.getDate()} de ${U.MESES[f.getMonth()]}`;
    im.onload = () => marco.classList.remove("cargando");
    im.alt = `Foto oficial post partido de La Oficina FC, jornada del ${U.fechaLarga(j.fecha)}`;
    im.src = d.img;
    if (im.complete) marco.classList.remove("cargando");
  }
  const blobFoto = async d => (await fetch(d.img)).blob();
  function visor(src, etiqueta) {
    const v = document.createElement("div");
    v.className = "cw-visor"; v.setAttribute("role", "dialog"); v.setAttribute("aria-label", etiqueta);
    v.innerHTML = `<img src="${src}" alt=""><button class="btn-icono cw-cerrar" aria-label="Cerrar">${ico("x")}</button>`;
    const cerrar = () => { v.remove(); removeEventListener("keydown", tecla); document.body.classList.remove("sin-scroll"); };
    const tecla = ev => { if (ev.key === "Escape") cerrar(); };
    v.addEventListener("click", cerrar); addEventListener("keydown", tecla);
    document.body.append(v); document.body.classList.add("sin-scroll");
  }
  async function web(sec) {
    if (!sec) return;
    // con sesión iniciada se usan los datos del panel (al instante); si no, lo publicado en la nube
    const conSesion = LO.Nube && LO.Nube.perfil && (Store.data.jornadas || []).length;
    let lista = conSesion ? locales() : null;
    if (!lista) { const doc = await LO.Agenda.leerPublico("convocados"); lista = doc && Array.isArray(doc.jornadas) ? doc.jornadas : locales(); }
    jornadas = lista.filter(j => j && j.fecha && LO.TIPOS[j.tipo] && Array.isArray(j.gente));
    const enlace = document.getElementById("nav-convocados");
    sec.hidden = !jornadas.length;
    if (enlace) enlace.hidden = !jornadas.length;
    if (!jornadas.length) return;

    const chip = j => { const d = U.parse(j.fecha); return `${U.cap(U.DIAS[d.getDay()]).slice(0, 3)} ${d.getDate()} ${U.MESES[d.getMonth()].slice(0, 3)}`; };
    const pintar = async i => {
      actual = i;
      const j = jornadas[i], d = U.parse(j.fecha), n = j.gente.length;
      sec.querySelector(".cw-ceja").textContent = i === 0 ? "Última jornada" : "Jornada anterior";
      sec.querySelector(".cw-fecha").textContent = `${U.cap(U.DIAS[d.getDay()])} ${d.getDate()} de ${U.MESES[d.getMonth()]} de ${d.getFullYear()} · ${LO.TIPOS[j.tipo].t}${j.tipo === "recreativo" ? " · 6 vs 6" : ""}`;
      sec.querySelector(".cw-cifra b").textContent = n;
      sec.querySelector(".cw-cifra span").innerHTML = `${n === 1 ? "convocado" : "convocados"}<br>por orden de llegada`;
      sec.querySelectorAll("[data-cw]").forEach(b => { const on = +b.dataset.cw === i; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
      const marco = sec.querySelector(".cw-poster"); marco.classList.add("cargando");
      const im = sec.querySelector(".cw-poster img");
      const b = await aBlob(await dibujar(j));
      if (actual !== i) return;
      blob = b;
      if (im._url) URL.revokeObjectURL(im._url);
      im._url = URL.createObjectURL(b); im.src = im._url;
      im.alt = `Lista de convocados del ${U.fechaLarga(j.fecha)}: ${j.gente.map(g => g.nombre).join(", ")}`;
      marco.classList.remove("cargando");
    };
    const pintarTodo = i => Promise.all([pintar(i), pintarFoto(sec, jornadas[i], i)]);

    sec.querySelector(".cw-chips").innerHTML = jornadas.map((j, i) => `<button class="cw-chip" data-cw="${i}" aria-pressed="false">${esc(chip(j))}</button>`).join("");
    sec.querySelector(".cw-hist").hidden = jornadas.length < 2;
    sec._pintar = pintarTodo;
    if (!sec._oyente && (sec._oyente = true)) sec.addEventListener("click", async e => {
      const c = e.target.closest("[data-cw]"); if (c) return sec._pintar(+c.dataset.cw);
      const j = jornadas[actual];
      // foto post partido
      if (e.target.closest("[data-cwf-ver]")) { if (fotoVista) visor(fotoVista.d.img, "Foto oficial post partido ampliada"); return; }
      if (e.target.closest("[data-cwf-descargar]")) { if (fotoVista) U.descargar(archivoFoto(fotoVista.j), await blobFoto(fotoVista.d), "image/jpeg"); return; }
      if (e.target.closest("[data-cwf-compartir]")) {
        if (!fotoVista) return;
        const fb = await blobFoto(fotoVista.d), ff = new File([fb], archivoFoto(fotoVista.j), { type: "image/jpeg" });
        const texto = `Foto oficial post partido · ${U.cap(U.fechaLarga(fotoVista.j.fecha))} · ${LO.CLUB.corto}`;
        if (navigator.canShare && navigator.canShare({ files: [ff] })) {
          try { await navigator.share({ files: [ff], title: texto, text: texto }); return; } catch (er) { if (er && er.name === "AbortError") return; }
        }
        U.descargar(archivoFoto(fotoVista.j), fb, "image/jpeg");
        LO.toast("Foto descargada: adjúntala en WhatsApp");
        return;
      }
      if (e.target.closest("[data-cw-descargar]")) { if (blob) U.descargar(nombreArchivo(j), blob, "image/png"); return; }
      if (e.target.closest("[data-cw-compartir]")) {
        if (!blob) return;
        const f = new File([blob], nombreArchivo(j), { type: "image/png" });
        const texto = `Lista de convocados · ${U.cap(U.fechaLarga(j.fecha))} · ${LO.CLUB.corto}`;
        if (navigator.canShare && navigator.canShare({ files: [f] })) {
          try { await navigator.share({ files: [f], title: texto, text: texto }); return; } catch (er) { if (er && er.name === "AbortError") return; }
        }
        U.descargar(nombreArchivo(j), blob, "image/png");
        LO.toast("Imagen descargada: adjúntala en WhatsApp");
        return;
      }
      if (e.target.closest(".cw-poster") && blob) {
        e.preventDefault();
        const v = document.createElement("div");
        v.className = "cw-visor"; v.setAttribute("role", "dialog"); v.setAttribute("aria-label", "Lista de convocados ampliada");
        v.innerHTML = `<img src="${sec.querySelector(".cw-poster img").src}" alt=""><button class="btn-icono cw-cerrar" aria-label="Cerrar">${ico("x")}</button>`;
        const cerrar = () => { v.remove(); removeEventListener("keydown", tecla); document.body.classList.remove("sin-scroll"); };
        const tecla = ev => { if (ev.key === "Escape") cerrar(); };
        v.addEventListener("click", cerrar); addEventListener("keydown", tecla);
        document.body.append(v); document.body.classList.add("sin-scroll");
      }
    });
    await pintarTodo(0);
  }
})();
