/* =========================================================
   Foto oficial post partido (norma deportiva 16): se sube la
   foto grupal, se le estampa la marca de fecha y hora exacta
   con el escudo, y queda guardada en la jornada para verla y
   compartirla. La imagen va en la nube aparte (fotos/{jornada})
   y solo se descarga al abrir esa jornada.
   ========================================================= */
(function () {
  const { U, Store, Auth } = LO;
  const ico = LO.ico, esc = U.esc;
  const DISP = '"Big Shoulders Display", Impact, "Arial Narrow", sans-serif';
  const TXT = '"Manrope", system-ui, "Segoe UI", sans-serif';
  const LADO = 1600;            // lado mayor de la foto guardada
  const TOPE = 900000;          // tamaño máximo del dataURL (un documento de Firestore admite 1 MB)
  const cache = new Map();      // jornada → { img, tomada, por } | null (ya consultada y sin foto)

  /* ---------- hora en que se tomó: EXIF DateTimeOriginal, si no la fecha del archivo ---------- */
  async function horaExif(file) {
    try {
      const b = new DataView(await file.slice(0, 196608).arrayBuffer());
      if (b.getUint16(0) !== 0xFFD8) return null;
      let p = 2;
      while (p + 4 < b.byteLength) {
        const marca = b.getUint16(p), largo = b.getUint16(p + 2);
        if (marca === 0xFFE1 && b.getUint32(p + 4) === 0x45786966) {
          const t = p + 10, le = b.getUint16(t) === 0x4949;
          const u16 = o => b.getUint16(t + o, le), u32 = o => b.getUint32(t + o, le);
          const buscar = (ifd, tag) => { const n = u16(ifd); for (let i = 0; i < n; i++) { const e = ifd + 2 + i * 12; if (u16(e) === tag) return e; } return null; };
          const ifd0 = u32(4);
          const ptr = buscar(ifd0, 0x8769);
          const exif = ptr != null ? u32(ptr + 8) : null;
          const e = (exif != null && buscar(exif, 0x9003)) || buscar(ifd0, 0x0132);
          if (e == null) return null;
          const off = u32(e + 8);
          let s = ""; for (let i = 0; i < 19; i++) s += String.fromCharCode(b.getUint8(t + off + i));
          const m = s.match(/^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2})/);
          return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) : null;
        }
        if ((marca & 0xFF00) !== 0xFF00) break;
        p += 2 + largo;
      }
    } catch { /* sin EXIF legible */ }
    return null;
  }

  async function abrirImagen(file) {
    if ("createImageBitmap" in window) { try { return await createImageBitmap(file, { imageOrientation: "from-image" }); } catch { } }
    return new Promise((ok, mal) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => mal(new Error("No se pudo leer la imagen")); im.src = URL.createObjectURL(file); });
  }
  let escudo = null;
  const cargarEscudo = () => escudo ||= new Promise(ok => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = "assets/escudo-claro.png"; });

  /* ---------- estampar: escudo, club, tipo de jornada, fecha y hora exacta ---------- */
  async function estampar(file, j) {
    const [img, esc2] = await Promise.all([abrirImagen(file), cargarEscudo()]);
    await Promise.all([document.fonts.load(`900 60px ${DISP}`), document.fonts.load(`700 20px ${TXT}`)]).catch(() => {});
    const tomada = (await horaExif(file)) || new Date(file.lastModified || Date.now());
    const w0 = img.width, h0 = img.height, k = Math.min(1, LADO / Math.max(w0, h0));
    const W = Math.round(w0 * k), H = Math.round(h0 * k);
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const x = cv.getContext("2d");
    x.drawImage(img, 0, 0, W, H);
    if (img.close) img.close();

    const u = Math.min(W, H) / 100;               // unidad: 1% del lado menor
    const banda = u * 17;
    const g = x.createLinearGradient(0, H - banda * 1.7, 0, H);
    g.addColorStop(0, "rgba(11,11,13,0)"); g.addColorStop(.55, "rgba(11,11,13,.72)"); g.addColorStop(1, "rgba(11,11,13,.92)");
    x.fillStyle = g; x.fillRect(0, H - banda * 1.7, W, banda * 1.7);
    // tres franjas del club en el canto inferior
    [["#7a0a10", 0, 1], ["#e0161f", 1, .6], ["#f4f1ec", 1.6, .25]].forEach(([c, dy, al]) => { x.fillStyle = c; x.fillRect(0, H - u * (dy + al), W, u * al); });

    const m = u * 4.2, base = H - u * 6.2;
    let cx = m;
    if (esc2) { const eh = u * 11, ew = eh * esc2.width / esc2.height; x.drawImage(esc2, cx, base - eh + u * .9, ew, eh); cx += ew + u * 2.2; }
    x.textBaseline = "alphabetic"; x.textAlign = "left";
    x.fillStyle = "#f4f1ec"; x.font = `900 ${u * 5.2}px ${DISP}`; x.fillText("LA OFICINA FC", cx, base - u * 3.6);
    x.fillStyle = "#ff5a60"; x.font = `800 ${u * 2.4}px ${TXT}`; x.letterSpacing = `${u * .35}px`;
    x.fillText(`FOTO OFICIAL · ${LO.TIPOS[j.tipo].t.toUpperCase()}`, cx, base); x.letterSpacing = "0px";

    const f = `${U.pad(tomada.getDate())}/${U.pad(tomada.getMonth() + 1)}/${tomada.getFullYear()}`;
    const h = `${U.pad(tomada.getHours())}:${U.pad(tomada.getMinutes())}`;
    x.textAlign = "right";
    x.fillStyle = "#f4f1ec"; x.font = `900 ${u * 7.4}px ${DISP}`; x.fillText(h, W - m, base - u * 3.2);
    x.fillStyle = "#c9c3bc"; x.font = `700 ${u * 2.6}px ${TXT}`; x.letterSpacing = `${u * .3}px`;
    x.fillText(`${U.DIAS[tomada.getDay()].toUpperCase()} ${f}`, W - m, base); x.letterSpacing = "0px";

    // comprimir hasta que entre en un documento
    let q = .84, url = cv.toDataURL("image/jpeg", q);
    while (url.length > TOPE && q > .45) { q -= .08; url = cv.toDataURL("image/jpeg", q); }
    if (url.length > TOPE) { const c2 = document.createElement("canvas"); c2.width = W * .7; c2.height = H * .7; c2.getContext("2d").drawImage(cv, 0, 0, c2.width, c2.height); url = c2.toDataURL("image/jpeg", .7); }
    return { img: url, tomada: tomada.toISOString(), hora: h, fecha: U.toISO(tomada) };
  }

  /* ---------- guardar / leer / quitar ---------- */
  const enNube = () => LO.Nube && LO.Nube.perfil;
  async function leer(jid) {
    if (cache.has(jid)) return cache.get(jid);
    let d = null;
    if (enNube()) d = await LO.Nube.fotoLeer(jid).catch(e => { console.warn(e); return undefined; });
    if (d !== undefined) cache.set(jid, d);
    return d || null;
  }
  async function guardar(j, datos) {
    const reg = { img: datos.img, tomada: datos.tomada, jornada: j.id, por: (Auth.usuario() || {}).usuario || "", subida: new Date().toISOString() };
    cache.set(j.id, reg);
    j.foto = true; j.fotoHora = datos.hora;
    if (enNube()) {
      LO.Nube.fotoGuardar(j.id, reg).catch(e => { console.error(e); LO.toast("No se pudo subir la foto a la nube: " + (e.code === "permission-denied" ? "sin permiso" : e.message), "error"); });
      // copia pública: la página web la muestra bajo la lista de convocados de esa jornada
      j.fotoPub = true;
      LO.Nube.fotoPublicar(j.id, publica(j, reg)).catch(e => console.warn(e));
    }
    Store.registrar(`Subió la foto oficial de la jornada del ${U.fechaNum(j.fecha)}`);
    Store.guardar(true);
  }
  const publica = (j, reg) => ({ img: reg.img, tomada: reg.tomada, jornada: j.id, fecha: j.fecha, tipo: j.tipo });
  function quitar(j) {
    cache.set(j.id, null);
    j.foto = false; delete j.fotoHora; delete j.fotoPub;
    Store.registrar(`Quitó la foto oficial de la jornada del ${U.fechaNum(j.fecha)}`);
    Store.guardar(true);
    if (enNube()) { LO.Nube.fotoBorrar(j.id).catch(e => console.warn(e)); LO.Nube.fotoDespublicar(j.id).catch(e => console.warn(e)); }
  }

  const aBlob = async url => (await fetch(url)).blob();
  const archivo = j => `foto-oficial-la-oficina-${j.fecha}.jpg`;

  /* ---------- tarjeta de la jornada ---------- */
  LO.Foto = {
    html(j) {
      const admin = Auth.esAdmin();
      if (!admin && !j.foto) return "";
      return `<section class="tarjeta foto-oficial" id="foto-oficial">
        <header class="tarjeta-cab"><h2>${ico("camera")} Foto oficial post partido</h2><span class="mini">Norma deportiva 16</span></header>
        <div class="foto-cuerpo" id="foto-cuerpo"><div class="foto-vacia"><span class="giro" aria-hidden="true"></span></div></div>
        ${admin ? `<input type="file" accept="image/*" hidden data-foto-archivo>` : ""}
      </section>`;
    },

    async pintar(cont, j) {
      const caja = cont.querySelector("#foto-cuerpo");
      if (!caja) return;
      const admin = Auth.esAdmin();
      const d = j.foto ? await leer(j.id) : null;
      if (!cont.contains(caja)) return;
      if (d && d.img) {
        const t = new Date(d.tomada);
        caja.innerHTML = `<figure class="foto-marco"><img src="${d.img}" alt="Foto oficial de la jornada del ${esc(U.fechaLarga(j.fecha))}"></figure>
          <div class="foto-lado">
            <p class="foto-hora">${U.pad(t.getHours())}:${U.pad(t.getMinutes())}<small>${esc(U.cap(U.fechaLarga(U.toISO(t))))}</small></p>
            <p class="mini">Fecha y hora estampadas en la foto, como pide la norma 16.${d.por ? ` Subida por ${esc(d.por)}.` : ""}</p>
            <button class="btn btn-rojo btn-bloque" data-foto-compartir>${ico("share")}<span>Compartir</span></button>
            <button class="btn btn-suave btn-bloque" data-foto-descargar>${ico("download")}<span>Descargar</span></button>
            ${admin ? `<div class="foto-admin"><button class="btn btn-suave btn-sm" data-foto-subir>${ico("refresh")}<span>Cambiar foto</span></button><button class="btn btn-suave btn-sm" data-foto-quitar>${ico("trash")}<span>Quitar</span></button></div>` : ""}
          </div>`;
        return;
      }
      if (!admin) { caja.innerHTML = `<p class="mini">${j.foto ? "Se registró que la foto se tomó, pero la imagen no se subió al panel." : ""}</p>`; return; }
      caja.innerHTML = `<button class="foto-subir" data-foto-subir>
          <span class="foto-subir-ico">${ico("camera")}</span>
          <b>${j.foto ? "Se marcó como tomada: sube la imagen" : "Subir la foto post partido"}</b>
          <span>Toma la foto grupal o elígela de la galería. El panel le pone el escudo y la fecha y hora exacta en que se tomó, la guarda en esta jornada y la deja lista para el grupo de WhatsApp y las redes.</span>
        </button>`;
    },

    async elegir(cont, j) {
      const inp = cont.querySelector("[data-foto-archivo]");
      if (!inp) return;
      inp.value = "";
      inp.onchange = async () => {
        const file = inp.files && inp.files[0];
        if (!file) return;
        if (!/^image\//.test(file.type)) return LO.toast("Ese archivo no es una imagen", "error");
        const caja = cont.querySelector("#foto-cuerpo");
        if (caja) caja.innerHTML = `<div class="foto-vacia"><span class="giro" aria-hidden="true"></span><p class="mini">Preparando la foto…</p></div>`;
        let datos;
        try { datos = await estampar(file, j); }
        catch (e) { console.error(e); LO.toast("No se pudo leer la foto. Prueba con otra.", "error"); return LO.Foto.pintar(cont, j); }
        const otraFecha = datos.fecha !== j.fecha;
        const ok = await LO.modal({
          titulo: "Foto oficial",
          ancho: "modal-ancho",
          html: `<img class="foto-previa" src="${datos.img}" alt="Vista previa">
            <p class="texto-modal">Marca estampada: <b>${esc(U.cap(U.fechaLarga(datos.fecha)))}, ${datos.hora}</b>.</p>
            ${otraFecha ? `<p class="nota-regla">${ico("alert")} La foto es de otro día que la jornada (${esc(U.fechaLarga(j.fecha))}). Revisa que sea la correcta.</p>` : ""}`,
          acciones: [{ t: "Cancelar", v: false, clase: "btn-suave" }, { t: "Guardar en la jornada", v: true }]
        });
        if (!ok) return LO.Foto.pintar(cont, j);
        await guardar(j, datos);
        LO.toast("Foto oficial guardada (norma 16)");
        LO.Foto.alCambiar && LO.Foto.alCambiar();
      };
      inp.click();
    },

    async quitar(cont, j) {
      if (!(await LO.confirmar("Quitar la foto oficial", "La foto se borrará de esta jornada y la jornada volverá a figurar sin foto oficial.", "Quitar"))) return;
      quitar(j); LO.toast("Foto quitada");
      LO.Foto.alCambiar && LO.Foto.alCambiar();
    },

    async compartir(j) {
      const d = await leer(j.id); if (!d) return;
      const b = await aBlob(d.img), f = new File([b], archivo(j), { type: "image/jpeg" });
      const texto = `Foto oficial · ${U.cap(U.fechaLarga(j.fecha))} · ${LO.CLUB.corto}`;
      if (navigator.canShare && navigator.canShare({ files: [f] })) {
        try { await navigator.share({ files: [f], title: texto, text: texto }); return; }
        catch (e) { if (e && e.name === "AbortError") return; }
      }
      U.descargar(archivo(j), b, "image/jpeg"); LO.toast("Foto descargada: adjúntala en WhatsApp");
    },
    async descargar(j) { const d = await leer(j.id); if (d) { U.descargar(archivo(j), await aBlob(d.img), "image/jpeg"); LO.toast("Foto descargada"); } },
    borrarDeJornada(jid) { cache.delete(jid); if (enNube()) { LO.Nube.fotoBorrar(jid).catch(() => {}); LO.Nube.fotoDespublicar(jid).catch(() => {}); } },
    // fotos subidas antes de que la web las mostrara: un administrador las publica al entrar (últimas 6 listas cerradas)
    async publicarPendientes() {
      if (!Auth.esAdmin() || !enNube()) return;
      const js = Store.data.jornadas.filter(j => j.cerrada && j.foto && !j.fotoPub).sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 6);
      let n = 0;
      for (const j of js) {
        const d = await leer(j.id);
        if (!d || !d.img) continue;
        await LO.Nube.fotoPublicar(j.id, publica(j, d));
        j.fotoPub = true; n++;
      }
      if (n) Store.guardar(true);
    },
    estampar,
    // también los usa el acta de entrega de premios (entrega.js)
    abrirImagen, horaExif
  };
})();
