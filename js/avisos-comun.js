/* =========================================================
   Recordatorios de pichangas: lo que comparten el panel
   (navegador) y el servicio que envía los mensajes (VPS).
   Las fechas, los textos y el afiche salen de aquí, así que
   la vista previa del panel es exactamente lo que se envía.
   Sin DOM ni librerías: el servicio usa este mismo archivo.
   ========================================================= */
(function (raiz) {
  const LO = raiz.LO = raiz.LO || {};
  const C = LO.AvisosComun = {};

  /* ---------------- fechas (siempre hora de Perú, UTC-5 todo el año) ----------------
     "Momento" = "AAAA-MM-DDTHH:MM" en hora de Perú: se comparan como texto. */
  C.DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
  C.MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  C.ahora = (ms = Date.now()) => new Date(ms - 5 * 36e5).toISOString().slice(0, 16);
  C.ms = momento => Date.parse(momento + ":00-05:00");
  C.sumar = (fecha, dias) => new Date(Date.parse(fecha + "T12:00:00Z") + dias * 864e5).toISOString().slice(0, 10);
  C.dia = fecha => new Date(fecha + "T12:00:00Z").getUTCDay();
  C.entre = (a, b) => Math.round((Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 864e5);
  C.fechaLarga = fecha => `${C.DIAS[C.dia(fecha)]} ${+fecha.slice(8)} de ${C.MESES[+fecha.slice(5, 7) - 1]}`;
  C.hora12 = h => { const [a, b] = String(h || "").split(":").map(Number); return isNaN(a) ? "" : `${a % 12 || 12}:${String(b || 0).padStart(2, "0")} ${a < 12 ? "a. m." : "p. m."}`; };
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  // cómo se nombra el día de la pichanga según el día en que se lee: hoy, mañana, este martes
  C.cuando = (fecha, hoy) => { const d = C.entre(hoy, fecha); return d === 0 ? "hoy" : d === 1 ? "mañana" : d > 1 && d < 7 ? `este ${C.DIAS[C.dia(fecha)]}` : `el ${C.DIAS[C.dia(fecha)]}`; };

  C.TIPOS = {
    recreativo: { t: "Pichanga", hay: "hay pichanga", afiche: "Pichanga", sub: "Recreativo · 6 vs 6" },
    reto: { t: "Reto oficial", hay: "hay reto oficial", afiche: "Reto oficial", sub: "11 vs 11" },
    entreno: { t: "Entrenamiento 11 vs 11", hay: "hay entrenamiento 11 vs 11", afiche: "Entrenamiento", sub: "Mensual" }
  };
  const tipoDe = a => C.TIPOS[a.tipo] || C.TIPOS.recreativo;

  /* ---------------- calendario de envíos ---------------- */
  C.CONFIG = () => ({ activo: false, desde: "", saltar: [], canales: { wa: true, correo: true },
    dias: { 1: { on: true, hora: "", cancha: "", cuando: "mismo", envio: "09:00" }, 5: { on: true, hora: "", cancha: "", cuando: "mismo", envio: "09:00" } } });
  C.completar = cfg => { const b = C.CONFIG(), c = cfg || {}; return { ...b, ...c, saltar: Array.isArray(c.saltar) ? c.saltar : [], canales: { ...b.canales, ...(c.canales || {}) },
    dias: Object.fromEntries(Object.keys(b.dias).map(k => [k, { ...b.dias[k], ...((c.dias || {})[k] || {}) }])) }; };

  // aviso habitual (lunes o viernes) de una fecha; null si ese día no toca
  C.habitual = (cfg, fecha) => {
    const d = cfg.dias[C.dia(fecha)];
    if (!d || !d.on || !d.hora) return null;
    return { clave: fecha, habitual: true, tipo: "recreativo", fecha, hora: d.hora, cancha: d.cancha || "", detalle: "", canales: cfg.canales,
      envio: `${d.cuando === "antes" ? C.sumar(fecha, -1) : fecha}T${d.envio || "09:00"}` };
  };
  // una pichanga especial puede ocupar el lugar del recordatorio habitual de su día
  C.saltado = (cfg, especiales, fecha) => cfg.saltar.includes(fecha) ? "omitido" : especiales.some(e => e.reemplaza && e.fecha === fecha && e.estado !== "cancelada") ? "especial" : "";
  C.especial = e => ({ clave: e.id, habitual: false, tipo: e.tipo, fecha: e.fecha, hora: e.hora, cancha: e.cancha || "", detalle: e.detalle || "", canales: { wa: true, correo: true, ...(e.canales || {}) }, envio: e.envio });
  C.limite = a => `${a.fecha}T${a.hora}`; // pasada la hora del partido ya no se envía nada
  // los habituales de los próximos días, con su motivo si no se van a enviar
  C.proximos = (cfg, especiales, ahora, dias = 9) => {
    const hoy = ahora.slice(0, 10), out = [];
    for (let i = 0; i <= dias; i++) {
      const a = C.habitual(cfg, C.sumar(hoy, i));
      if (a && C.limite(a) > ahora) out.push({ ...a, saltado: C.saltado(cfg, especiales, a.fecha) });
    }
    return out;
  };
  /* Lo que toca enviar en este momento. El habitual solo sale si su hora de envío es posterior al último
     cambio de la configuración (desde): activar los recordatorios a media tarde no dispara el de la mañana. */
  C.tocan = (cfg, especiales, ahora) => [
    ...(cfg.activo ? C.proximos(cfg, especiales, ahora, 1).filter(a => !a.saltado && a.envio <= ahora && a.envio >= (cfg.desde || "")) : []),
    ...especiales.filter(e => e.estado === "programada").map(C.especial).filter(a => a.envio <= ahora && C.limite(a) > ahora)
  ];

  /* ---------------- destinatarios ---------------- */
  // celular peruano de 9 dígitos, o internacional si está escrito con "+"
  C.celular = v => {
    const s = String(v || "").trim(), d = s.replace(/\D/g, "");
    const pe = d.length === 11 && d.startsWith("51") ? d.slice(2) : d;
    if (/^9\d{8}$/.test(pe)) return "51" + pe;
    return s.startsWith("+") && !d.startsWith("51") && d.length >= 10 && d.length <= 15 ? d : "";
  };
  C.correo = v => { const s = String(v || "").trim().toLowerCase(); return /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[a-z]{2,}$/.test(s) ? s : ""; };
  // SOLO asociados activos; si dos fichas comparten celular o correo, recibe una sola
  C.destinatarios = asociados => {
    const vistos = new Set(), unico = v => { if (!v || vistos.has(v)) return ""; vistos.add(v); return v; };
    return (asociados || []).filter(a => a && a.activo === true).map(a => ({ id: a.id, nombre: a.nombre, cel: unico(C.celular(a.celular)), correo: unico(C.correo(a.correo)) }));
  };

  /* ---------------- mensaje de WhatsApp ---------------- */
  const primer = n => String(n || "").trim().split(/\s+/)[0] || "";
  const frase = (a, hoy) => { const c = C.cuando(a.fecha, hoy), l = C.fechaLarga(a.fecha); return c === "hoy" || c === "mañana" ? `${cap(c)}, ${l}, ${tipoDe(a).hay}.` : `${c.startsWith("este") ? "Este" : "El"} ${l} ${tipoDe(a).hay}.`; };
  const sinMarcas = s => String(s || "").replace(/[*_~`]/g, "").replace(/\s+/g, " ").trim();
  C.whatsapp = (a, nombre, hoy) => [
    `*${tipoDe(a).t.toUpperCase()} · LA OFICINA FC*`, "",
    `Hola, ${sinMarcas(primer(nombre))}. ${frase(a, hoy)}`, "",
    `⏰ *${C.hora12(a.hora)}*`,
    ...(a.cancha ? [`📍 *${sinMarcas(a.cancha)}*`] : []),
    ...(a.detalle ? ["", sinMarcas(a.detalle)] : []), "",
    "Confirma con *APTO* en el grupo del club. Si confirmas y no puedes ir, avisa con anticipación.", "",
    "_Aviso automático. Este número no atiende respuestas._"
  ].join("\n");

  /* ---------------- correo ---------------- */
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  C.asunto = (a, hoy) => `${cap(C.cuando(a.fecha, hoy))} ${tipoDe(a).hay}: ${C.fechaLarga(a.fecha)}, ${C.hora12(a.hora)}`;
  C.calendario = a => {
    const z = ms => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, ""), t = C.ms(C.limite(a));
    const q = { action: "TEMPLATE", text: `${tipoDe(a).t} · La Oficina FC`, dates: `${z(t)}/${z(t + 2 * 36e5)}`, details: a.detalle || "Confirma con APTO en el grupo del club.", location: a.cancha || "" };
    return "https://calendar.google.com/calendar/render?" + Object.entries(q).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("&");
  };
  C.correoTexto = (a, nombre, hoy) => [`Hola, ${primer(nombre)}. ${frase(a, hoy)}`, "", `Hora: ${C.hora12(a.hora)}`, ...(a.cancha ? [`Lugar: ${a.cancha}`] : []), ...(a.detalle ? ["", a.detalle] : []), "",
    "Confirma con APTO en el grupo del club. Si confirmas y no puedes ir, avisa con anticipación.", "", "La Oficina Fútbol Club · Yurimaguas", "https://laoficinafc.org.pe"].join("\n");
  C.correoHtml = (a, nombre, hoy, web = "https://laoficinafc.org.pe/") => {
    const T = "font-family:Manrope,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;", D = "font-family:'Big Shoulders Display','Arial Narrow',Impact,'Segoe UI',Arial,sans-serif;";
    const fila = (k, v) => `<tr><td style="${T}padding:14px 0;border-top:1px solid #2a2a30;color:#a39d96;font-size:13px;width:84px;vertical-align:top;line-height:22px">${k}</td><td style="${T}padding:14px 0;border-top:1px solid #2a2a30;color:#f4f1ec;font-size:16px;font-weight:700;line-height:22px">${esc(v)}</td></tr>`;
    return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark">
<title>${esc(C.asunto(a, hoy))}</title><style>@import url('https://fonts.googleapis.com/css2?family=Big+Shoulders+Display:wght@800;900&family=Manrope:wght@500;700;800&display=swap');</style></head>
<body style="margin:0;padding:0;background:#0b0b0d">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(`${C.hora12(a.hora)}${a.cancha ? " en " + a.cancha : ""}. Confirma con APTO en el grupo del club.`)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#0b0b0d" style="background:#0b0b0d"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#16161a;border-radius:18px;overflow:hidden">
<tr><td height="6" bgcolor="#e0161f" style="background:#e0161f;font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td style="padding:26px 30px 0"><table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td style="padding-right:14px"><img src="${web}assets/escudo-claro.png" width="42" height="73" alt="Escudo de La Oficina FC" style="display:block;border:0"></td>
<td style="${D}color:#f4f1ec;font-size:24px;line-height:24px;font-weight:900;text-transform:uppercase">La Oficina<br><span style="color:#ff4a52;font-size:16px;font-weight:800;letter-spacing:3px">Fútbol Club</span></td></tr></table></td></tr>
<tr><td style="padding:30px 30px 0;${D}color:#ff4a52;font-size:20px;line-height:24px;font-weight:800;letter-spacing:4px;text-transform:uppercase">${esc(C.cuando(a.fecha, hoy))}</td></tr>
<tr><td style="padding:2px 30px 0;${D}color:#f4f1ec;font-size:58px;line-height:58px;font-weight:900;text-transform:uppercase">${esc(tipoDe(a).afiche)}</td></tr>
<tr><td style="padding:18px 30px 22px;${T}color:#d9d4ce;font-size:16px;line-height:26px">Hola, ${esc(primer(nombre))}. ${esc(frase(a, hoy))}</td></tr>
<tr><td style="padding:0 30px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-bottom:1px solid #2a2a30">
${fila("Fecha", cap(C.fechaLarga(a.fecha)))}${fila("Hora", C.hora12(a.hora))}${a.cancha ? fila("Lugar", a.cancha) : ""}${a.detalle ? fila("Detalle", a.detalle) : ""}</table></td></tr>
<tr><td style="padding:24px 30px 6px"><a href="${esc(C.calendario(a))}" style="${T}display:inline-block;background:#e0161f;color:#ffffff;font-size:15px;font-weight:800;text-decoration:none;padding:14px 24px;border-radius:999px">Agregar a mi calendario</a></td></tr>
<tr><td style="padding:16px 30px 28px;${T}color:#a39d96;font-size:14px;line-height:23px">Confirma con <b style="color:#f4f1ec">APTO</b> en el grupo del club. Si confirmas y no puedes ir, avisa con anticipación.</td></tr>
</table>
<p style="${T}max-width:520px;margin:18px auto 0;color:#7d7771;font-size:12px;line-height:19px;text-align:center">Recibes este correo porque eres asociado activo de La Oficina FC. Si no quieres recibirlo, responde a este mensaje.<br><a href="${web}" style="color:#a39d96">laoficinafc.org.pe</a></p>
</td></tr></table></body></html>`;
  };

  /* ---------------- afiche (SVG 1080 × 1350, mismo estilo que la lista de convocados) ----------------
     El servidor no puede medir texto: van los anchos de cada letra (milésimas del tamaño) de las dos
     tipografías del club, sacados de los archivos de fuente. */
  const anchos = t => { const m = {}; Object.entries(t).forEach(([w, cs]) => [...cs].forEach(c => { m[c] = +w; })); return m; };
  const DISP = anchos({ 189: "·", 203: "'", 220: " ", 230: "IÍ", 250: ".:!¡", 251: ",;", 274: "1", 292: "()", 299: "°", 402: "L", 403: "\"", 406: "F", 408: "EÉ", 410: "/", 418: "Z", 419: "T", 446: "-", 452: "J", 465: "Y", 470: "P", 471: "X", 472: "B", 474: "S", 477: "R", 478: "AÁ", 480: "¿?", 485: "H7", 487: "UÚÜ", 490: "C2", 493: "G", 494: "V", 495: "D", 496: "KOQÓ", 498: "6", 499: "9", 500: "8", 504: "3", 507: "0", 511: "4", 515: "5", 536: "+", 543: "NÑ", 619: "&", 736: "#", 745: "M", 800: "W" });
  const TXT = anchos({ 200: " ", 260: "'", 266: "·", 280: "IÍilí", 288: "j", 304: ".,", 342: ":", 344: ";", 360: "!¡", 378: "f", 399: "r", 420: "-", 433: "t/", 438: "1", 450: "°", 453: "()", 467: "\"", 500: "J", 524: "F", 534: "Lz7", 538: "k", 542: "s", 553: "v?¿", 560: "xy", 576: "acá+", 586: "35EÉ", 602: "2eé", 612: "T4Y8", 618: "bgpdqoó", 626: "69hnuúüñB", 640: "PVK", 660: "XS0RZ&AÁ", 720: "DNÑUÚÜH", 750: "GCOQÓ", 802: "w", 855: "M", 899: "m", 932: "#", 976: "W" });
  const ancho = (t, tabla, tam, ls = 0) => [...t].reduce((s, c) => s + (tabla[c] || 620) * tam / 1000 + ls, 0);
  const encajar = (t, tabla, max, tope) => Math.min(tope, Math.floor(max / (ancho(t, tabla, 1000) / 1000)));
  // reparte un texto en líneas que entren en el ancho; si no alcanza con las líneas pedidas, achica la letra
  const renglones = (t, max, tope, lineas) => {
    for (let tam = tope; tam >= 22; tam -= 2) {
      const out = [""];
      t.split(" ").forEach(p => { const u = out[out.length - 1], j = u ? u + " " + p : p; if (!u || ancho(j, TXT, tam) <= max) out[out.length - 1] = j; else out.push(p); });
      if (out.length <= lineas && out.every(l => ancho(l, TXT, tam) <= max)) return { tam, l: out };
    }
    let corto = t; while (corto && ancho(corto + "...", TXT, 22) > max * lineas * .9) corto = corto.slice(0, -1);
    return { tam: 22, l: [corto.trim() + "..."] };
  };
  C.afiche = (a, hoy, escudo = "assets/escudo-claro.png") => {
    const W = 1080, H = 1350, M = 84, L = W - 2 * M, k = tipoDe(a);
    const K = { negro: "#0b0b0d", rojo: "#e0161f", rojo3: "#7a0a10", blanco: "#f4f1ec", gris: "#a39d96", oro: "#e2b53c" };
    const dsp = (x, y, tam, t, c, o = "") => `<text x="${x}" y="${y}" font-family="Big Shoulders Display" font-weight="900" font-size="${tam}" fill="${c}" ${o}>${esc(t)}</text>`;
    const txt = (x, y, tam, t, c, o = "") => `<text x="${x}" y="${y}" font-family="Manrope" font-weight="700" font-size="${tam}" fill="${c}" ${o}>${esc(t)}</text>`;
    let diag = ""; for (let i = -H; i < W + H; i += 92) diag += `M${i} ${H}L${(i + H * .36).toFixed(0)} 0`;
    // título al ancho completo; las mayúsculas miden 0,8 del tamaño
    const titulo = k.afiche.toUpperCase(), tt = encajar(titulo, DISP, L + 6, a.detalle ? 214 : 268);
    const yT = 356 + 54 + tt * .8;
    const f = a.fecha, dd = String(+f.slice(8)), dia = C.DIAS[C.dia(f)].toUpperCase(), mes = C.MESES[+f.slice(5, 7) - 1].toUpperCase();
    const [hh, mp] = [C.hora12(a.hora).split(" ")[0], +a.hora.slice(0, 2) < 12 ? "A. M." : "P. M."];
    const TN = 178, yF = yT + 84, base = yF + TN * .8;         // bloque de fecha y hora
    const xDia = M + ancho(dd, DISP, TN) + 24, anchoHora = ancho(hh, DISP, TN), xHora = W - M - anchoHora - 20 - ancho("P. M.", DISP, 44);
    const td = Math.min(68, encajar(mes, DISP, xHora - xDia - 34, 68), encajar(dia, DISP, xHora - xDia - 34, 68));
    const yL = base + 58;                                      // bloque del lugar
    const lugar = a.cancha ? renglones(a.cancha, L, 50, 2) : null, det = a.detalle ? renglones(a.detalle, L, 31, a.cancha ? 2 : 3) : null;
    let y = yL, cuerpo = "";
    if (lugar) { y += 34; cuerpo += txt(M, y, 22, "LUGAR", K.gris, 'letter-spacing="4"'); lugar.l.forEach((l, i) => { y += i ? lugar.tam * 1.18 : lugar.tam + 12; cuerpo += txt(M, y, lugar.tam, l, K.blanco); }); y += 18; }
    if (det) { y += 12; det.l.forEach(l => { y += det.tam * 1.3; cuerpo += txt(M, y, det.tam, l, "#cfc9c2"); }); }
    return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(`${k.t}: ${C.fechaLarga(f)}, ${C.hora12(a.hora)}`)}">
<defs><radialGradient id="av-luz" gradientUnits="userSpaceOnUse" cx="${W * .92}" cy="${H * .08}" r="${W * .85}"><stop offset="0" stop-color="${K.rojo}" stop-opacity=".34"/><stop offset="1" stop-color="${K.rojo}" stop-opacity="0"/></radialGradient></defs>
<rect width="${W}" height="${H}" fill="${K.negro}"/><rect width="${W}" height="${H}" fill="url(#av-luz)"/>
<path d="${diag}" stroke="#fff" stroke-width="26" stroke-opacity=".035" fill="none"/>
<rect width="14" height="${H}" fill="${K.rojo3}"/><rect x="14" width="8" height="${H}" fill="${K.rojo}"/><rect x="22" width="3" height="${H}" fill="${K.blanco}"/>
<rect x="46" y="34" width="${W - 80}" height="${H - 68}" fill="none" stroke="#fff" stroke-opacity=".09" stroke-width="2"/>
<image x="${M}" y="78" width="98" height="170" href="${escudo}" xlink:href="${escudo}"/>
${dsp(M + 126, 146, 62, "LA OFICINA", K.blanco)}${dsp(M + 126, 192, 38, "FÚTBOL CLUB", "#ff3b43", 'letter-spacing="6"')}${txt(M + 126, 230, 20, "YURIMAGUAS · LORETO", K.gris, 'letter-spacing="4"')}
<path transform="translate(${W - M - 150} 96) scale(6.25) translate(0 -7.4)" d="M24 7.8L6.442 15.276c-1.456.616-2.679.925-3.668.925-1.12 0-1.933-.392-2.437-1.177-.317-.504-.41-1.143-.28-1.918.13-.775.476-1.6 1.036-2.478.467-.71 1.232-1.643 2.297-2.8a6.122 6.122 0 0 0-.784 1.848c-.28 1.195-.028 2.072.756 2.632.373.261.886.392 1.54.392.522 0 1.11-.084 1.764-.252L24 7.8z" fill="${K.oro}"/>
${dsp(M, 372, 60, C.cuando(f, hoy).toUpperCase(), "#ff3b43", 'letter-spacing="12"')}
${dsp(M - 5, yT.toFixed(0), tt, titulo, K.blanco)}
<rect x="${M}" y="${(yT + 36).toFixed(0)}" width="120" height="5" fill="${K.rojo}"/><rect x="${M + 132}" y="${(yT + 38).toFixed(0)}" width="${L - 132}" height="1" fill="#fff" fill-opacity=".14"/>
${dsp(M - 4, base.toFixed(0), TN, dd, K.oro)}${dsp(xDia.toFixed(0), (base - TN * .8 + td * .8).toFixed(0), td, dia, K.blanco)}${dsp(xDia.toFixed(0), base.toFixed(0), td, mes, K.gris)}
${dsp(xHora.toFixed(0), base.toFixed(0), TN, hh, K.blanco)}${dsp((xHora + anchoHora + 20).toFixed(0), base.toFixed(0), 44, mp, K.gris)}
<rect x="${M}" y="${(base + 46).toFixed(0)}" width="${L}" height="1" fill="#fff" fill-opacity=".14"/>
${cuerpo}
<rect x="${M}" y="${H - 176}" width="${L}" height="84" rx="42" fill="${K.rojo}"/>
${txt(W / 2, H - 122, 31, "Confirma con APTO en el grupo del club", "#fff", 'text-anchor="middle"')}
</svg>`;
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
