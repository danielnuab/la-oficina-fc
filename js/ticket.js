/* =========================================================
   Ticket de venta de una rifa: imagen 1600×760 con el escudo,
   la rifa, lo que se sortea, el comprador, el vendedor y el
   número en el talón, lista para descargar o compartir.
   ========================================================= */
(function () {
  const { U } = LO;
  const ico = LO.ico, esc = U.esc;
  const W = 1600, H = 760, MG = 36, CORTE = 1170, MUESCA = 34, RADIO = 30;
  const C = { fondo: "#0b0b0d", carta: "#18181d", carta2: "#111114", blanco: "#f4f1ec", gris: "#a39d96", gris2: "#6f6a64", rojo: "#e0161f", rojo3: "#7a0a10", oro: "#e9b949" };
  const DISP = '"Big Shoulders Display", Impact, "Arial Narrow", sans-serif';
  const TXT = '"Manrope", system-ui, "Segoe UI", sans-serif';

  let escudo = null;
  const cargarEscudo = () => escudo ||= new Promise((ok, mal) => { const im = new Image(); im.onload = () => ok(im); im.onerror = mal; im.src = "assets/escudo-claro.png"; });
  const fuentes = () => Promise.all([
    document.fonts.load(`900 120px ${DISP}`), document.fonts.load(`800 40px ${DISP}`),
    document.fonts.load(`800 30px ${TXT}`), document.fonts.load(`700 30px ${TXT}`), document.fonts.load(`600 30px ${TXT}`)
  ]).catch(() => {});

  function encajar(x, txt, max, peso, tam, fam) {
    let t = tam;
    do { x.font = `${peso} ${t}px ${fam}`; if (x.measureText(txt).width <= max) return t; t -= 1; } while (t > 12);
    return t;
  }
  // recorta con puntos suspensivos lo que no quepa
  function cortar(x, txt, max) {
    if (x.measureText(txt).width <= max) return txt;
    let s = txt;
    while (s.length > 1 && x.measureText(s + "…").width > max) s = s.slice(0, -1);
    return s.trimEnd() + "…";
  }
  const espaciado = (x, px) => { if ("letterSpacing" in x) x.letterSpacing = px + "px"; };

  // silueta del ticket: esquinas redondeadas y dos muescas donde se corta el talón
  function silueta(x) {
    const l = MG, t = MG, r = W - MG, b = H - MG;
    x.beginPath();
    x.moveTo(l + RADIO, t);
    x.lineTo(CORTE - MUESCA, t); x.arc(CORTE, t, MUESCA, Math.PI, 0, true);
    x.lineTo(r - RADIO, t); x.arcTo(r, t, r, t + RADIO, RADIO);
    x.lineTo(r, b - RADIO); x.arcTo(r, b, r - RADIO, b, RADIO);
    x.lineTo(CORTE + MUESCA, b); x.arc(CORTE, b, MUESCA, 0, Math.PI, true);
    x.lineTo(l + RADIO, b); x.arcTo(l, b, l, b - RADIO, RADIO);
    x.lineTo(l, t + RADIO); x.arcTo(l, t, l + RADIO, t, RADIO);
    x.closePath();
  }

  /* d = { titulo, numero, precio, fecha, premios: [nombre], comprador, vendedor, pagado, dni (¿tiene DNI registrado?) } */
  async function dibujar(d) {
    await fuentes();
    const img = await cargarEscudo().catch(() => null);
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const x = cv.getContext("2d");
    x.textBaseline = "alphabetic";

    // fondo
    x.fillStyle = C.fondo; x.fillRect(0, 0, W, H);
    let g = x.createRadialGradient(W * .75, H * .5, 0, W * .75, H * .5, W * .6);
    g.addColorStop(0, "rgba(224,22,31,.22)"); g.addColorStop(1, "rgba(224,22,31,0)");
    x.fillStyle = g; x.fillRect(0, 0, W, H);

    // cuerpo del ticket
    x.save();
    x.shadowColor = "rgba(0,0,0,.6)"; x.shadowBlur = 40; x.shadowOffsetY = 14;
    silueta(x); x.fillStyle = C.carta; x.fill();
    x.restore();
    x.save();
    silueta(x); x.clip();
    g = x.createLinearGradient(0, MG, 0, H - MG); g.addColorStop(0, C.carta); g.addColorStop(1, C.carta2);
    x.fillStyle = g; x.fillRect(MG, MG, CORTE - MG, H - 2 * MG);
    // franjas diagonales tenues, como en sus documentos
    x.save(); x.globalAlpha = .035; x.strokeStyle = "#fff"; x.lineWidth = 22;
    for (let k = -H; k < CORTE + H; k += 84) { x.beginPath(); x.moveTo(k, H); x.lineTo(k + H * .36, 0); x.stroke(); }
    x.restore();
    // las tres franjas del canto izquierdo
    [[C.rojo3, 0, 14], [C.rojo, 14, 8], [C.blanco, 22, 3]].forEach(([c, dx, w]) => { x.fillStyle = c; x.fillRect(MG + dx, MG, w, H - 2 * MG); });
    // talón rojo
    g = x.createLinearGradient(CORTE, MG, W - MG, H - MG); g.addColorStop(0, "#ec2029"); g.addColorStop(1, "#9c0d15");
    x.fillStyle = g; x.fillRect(CORTE, MG, W - MG - CORTE, H - 2 * MG);
    if (img) { const eh = 470, ew = eh * img.width / img.height; x.save(); x.globalAlpha = .1; x.drawImage(img, (CORTE + W - MG) / 2 - ew / 2, H / 2 - eh / 2, ew, eh); x.restore(); }
    x.restore();
    // línea de corte
    x.save(); x.strokeStyle = "rgba(255,255,255,.55)"; x.lineWidth = 3; x.setLineDash([12, 12]);
    x.beginPath(); x.moveTo(CORTE, MG + MUESCA + 14); x.lineTo(CORTE, H - MG - MUESCA - 14); x.stroke(); x.restore();

    /* ---- cuerpo: club, rifa, premios, comprador y vendedor ---- */
    const x0 = MG + 70, xr = CORTE - 60;
    const eh = 112, ew = img ? eh * img.width / img.height : 0;
    if (img) { x.save(); x.shadowColor = "rgba(224,22,31,.45)"; x.shadowBlur = 26; x.drawImage(img, x0, 84, ew, eh); x.restore(); }
    const tx = x0 + ew + (img ? 22 : 0);
    x.textAlign = "left";
    x.fillStyle = C.blanco; x.font = `900 46px ${DISP}`; x.fillText("LA OFICINA", tx, 128);
    x.fillStyle = C.rojo; x.font = `800 28px ${DISP}`; espaciado(x, 6); x.fillText("FÚTBOL CLUB", tx, 165); espaciado(x, 0);
    x.fillStyle = C.gris; x.font = `600 15px ${TXT}`; espaciado(x, 4); x.fillText("YURIMAGUAS · LORETO", tx, 192); espaciado(x, 0);

    x.textAlign = "right";
    x.fillStyle = C.oro; x.font = `800 24px ${DISP}`; espaciado(x, 8); x.fillText("TICKET DE RIFA", xr + 8, 120); espaciado(x, 0);
    if (d.precio) { x.fillStyle = C.blanco; x.font = `900 54px ${DISP}`; x.fillText(d.precio, xr, 182); }

    x.fillStyle = C.rojo; x.fillRect(x0, 226, 110, 5);
    x.fillStyle = "rgba(255,255,255,.12)"; x.fillRect(x0 + 122, 228, xr - x0 - 122, 1);

    x.textAlign = "left";
    const tit = String(d.titulo || "Rifa").toUpperCase();
    x.fillStyle = C.blanco; x.font = `900 ${encajar(x, tit, xr - x0, 900, 84, DISP)}px ${DISP}`; x.fillText(tit, x0 - 2, 318);
    if (d.fecha) { x.fillStyle = C.gris; x.font = `600 26px ${TXT}`; x.fillText(cortar(x, `Sorteo: ${d.fecha} · en vivo por el Facebook del club`, xr - x0), x0, 362); }

    x.fillStyle = C.rojo; x.font = `800 22px ${DISP}`; espaciado(x, 7); x.fillText(d.premios.length > 1 ? "SE SORTEAN" : "SE SORTEA", x0, 420); espaciado(x, 0);
    const lista = d.premios.slice(0, d.premios.length > 3 ? 2 : 3);
    lista.forEach((p, i) => {
      const y = 464 + i * 42;
      x.fillStyle = C.rojo; x.font = `900 32px ${DISP}`; x.fillText(`${i + 1}°`, x0, y);
      x.fillStyle = C.blanco; x.font = `700 30px ${TXT}`; x.fillText(cortar(x, p, xr - x0 - 60), x0 + 52, y);
    });
    if (d.premios.length > 3) { x.fillStyle = C.gris; x.font = `600 26px ${TXT}`; x.fillText(`y ${d.premios.length - 2} premios más`, x0 + 52, 464 + 2 * 42); }
    if (!d.premios.length) { x.fillStyle = C.gris; x.font = `600 28px ${TXT}`; x.fillText("Premios por anunciar", x0, 464); }

    x.fillStyle = "rgba(255,255,255,.12)"; x.fillRect(x0, 590, xr - x0, 1);
    const col = (xr - x0) / 2;
    [["COMPRADOR", d.comprador || "—"], ["VENDEDOR", d.vendedor || "—"]].forEach(([et, val], i) => {
      const cx = x0 + i * (col + 10);
      x.fillStyle = C.gris; x.font = `700 17px ${TXT}`; espaciado(x, 4); x.fillText(et, cx, 628); espaciado(x, 0);
      x.fillStyle = C.blanco; x.font = `800 ${encajar(x, val, col - 30, 800, 32, TXT)}px ${TXT}`; x.fillText(cortar(x, val, col - 30), cx, 670);
    });
    // con DNI registrado, el comprador puede ver sus números en la web
    if (d.dni) { x.fillStyle = C.oro; x.font = `700 17px ${TXT}`; x.fillText(cortar(x, "Consulta tus números con tu DNI en laoficinafc.org.pe/sorteo", xr - x0), x0, 706); }

    /* ---- talón: el número ---- */
    const sx = (CORTE + W - MG) / 2, sw = W - MG - CORTE - 60;
    x.textAlign = "center";
    x.fillStyle = "rgba(255,255,255,.85)"; x.font = `800 34px ${DISP}`; espaciado(x, 3); x.fillText("N.°", sx + 2, 150); espaciado(x, 0);
    x.save(); x.shadowColor = "rgba(0,0,0,.35)"; x.shadowBlur = 24; x.shadowOffsetY = 8;
    x.fillStyle = "#fff"; x.font = `900 ${encajar(x, d.numero, sw, 900, 240, DISP)}px ${DISP}`; x.fillText(d.numero, sx, 380); x.restore();
    x.fillStyle = "rgba(255,255,255,.4)"; x.fillRect(sx - 90, 420, 180, 2);
    x.fillStyle = "#fff"; x.font = `700 ${encajar(x, U.nombreCorto(d.comprador || ""), sw, 700, 28, TXT)}px ${TXT}`; x.fillText(cortar(x, U.nombreCorto(d.comprador || "") || "—", sw), sx, 470);
    x.fillStyle = "rgba(255,255,255,.8)"; x.font = `600 20px ${TXT}`; x.fillText(cortar(x, `Vendió: ${U.nombreCorto(d.vendedor || "—")}`, sw), sx, 506);
    if (d.pagado) {
      const pw = 190, ph = 50, py = 548;
      x.fillStyle = "rgba(0,0,0,.28)"; x.beginPath(); x.roundRect ? x.roundRect(sx - pw / 2, py, pw, ph, 25) : x.rect(sx - pw / 2, py, pw, ph); x.fill();
      x.strokeStyle = C.oro; x.lineWidth = 2; x.stroke();
      x.fillStyle = C.oro; x.font = `800 26px ${DISP}`; espaciado(x, 6); x.fillText("✓ PAGADO", sx + 3, py + 34); espaciado(x, 0);
    }
    x.fillStyle = "rgba(255,255,255,.78)"; x.font = `600 19px ${TXT}`; espaciado(x, 1); x.fillText("laoficinafc.org.pe", sx, 680); espaciado(x, 0);
    return cv;
  }

  const aBlob = cv => new Promise(ok => cv.toBlob(ok, "image/png"));

  // datos del ticket a partir de la rifa y el número (vendedor: el dueño del talonario o "Página web")
  function datos(r, n, extra = {}) {
    const x = { ...(r.numeros[n] || {}), ...extra };
    return {
      titulo: r.titulo, numero: LO.Rifa.fmt(r, n), precio: r.precio ? U.soles(r.precio) : "",
      fecha: r.fechaSorteo ? `${U.fechaLarga(r.fechaSorteo)} de ${U.parse(r.fechaSorteo).getFullYear()}` : "",
      premios: (r.premios || []).map(p => p.nombre).filter(Boolean),
      comprador: x.comprador || "", vendedor: LO.Rifa.nombreVendedor(r, LO.Rifa.vendedor(r, n), n), pagado: x.s === "C" || x.s === "R", dni: !!x.dni
    };
  }
  const archivo = (r, n) => `ticket-${LO.Rifa.fmt(r, n)}-${U.normal(r.titulo).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}.png`;

  /* vista previa con Compartir y Descargar */
  async function ver(r, n, extra) {
    const d = datos(r, n, extra);
    let blob = null, url = null;
    await LO.modal({
      titulo: `Ticket N.° ${d.numero}`,
      ancho: "modal-ancho",
      html: `<div class="tk-prev cargando"><img alt="Ticket N.° ${esc(d.numero)} de ${esc(d.titulo)}"><span class="giro" aria-hidden="true"></span></div>
        <div class="tk-acciones">
          <button type="button" class="btn btn-rojo" data-tk="compartir" disabled>${ico("share")}<span>Compartir</span></button>
          <button type="button" class="btn btn-suave" data-tk="descargar" disabled>${ico("download")}<span>Descargar imagen</span></button>
        </div>
        <p class="mini">En el celular, "Compartir" abre WhatsApp y demás apps. En la computadora la imagen se descarga para adjuntarla.</p>`,
      alAbrir: async m => {
        const cv = await dibujar(d);
        blob = await aBlob(cv);
        url = URL.createObjectURL(blob);
        const im = m.querySelector(".tk-prev img"); im.src = url;
        m.querySelector(".tk-prev").classList.remove("cargando");
        m.querySelectorAll("[data-tk]").forEach(b => { b.disabled = false; });
        m.addEventListener("click", async e => {
          const b = e.target.closest("[data-tk]");
          if (!b || !blob) return;
          if (b.dataset.tk === "compartir") {
            const f = new File([blob], archivo(r, n), { type: "image/png" });
            const texto = `Ticket N.° ${d.numero} · ${d.titulo} · La Oficina FC`;
            if (navigator.canShare && navigator.canShare({ files: [f] })) {
              try { await navigator.share({ files: [f], title: texto, text: texto }); return; } catch (er) { if (er && er.name === "AbortError") return; }
            }
          }
          U.descargar(archivo(r, n), blob, "image/png");
          LO.toast("Ticket descargado");
        });
      },
      acciones: [{ t: "Cerrar", v: null, clase: "btn-suave" }]
    });
    if (url) setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  LO.Ticket = { dibujar, datos, ver };
})();
