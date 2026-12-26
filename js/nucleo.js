/* =========================================================
   La Oficina FC — núcleo: utilidades, datos, sesión y rutas
   ========================================================= */
(function () {
  const LO = window.LO;

  /* ---------------- utilidades ---------------- */
  const U = LO.U = {};
  U.$ = (s, r = document) => r.querySelector(s);
  U.$$ = (s, r = document) => [...r.querySelectorAll(s)];
  U.esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  U.uid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
  U.pad = (n, w = 2) => String(n).padStart(w, "0");
  U.toISO = d => `${d.getFullYear()}-${U.pad(d.getMonth() + 1)}-${U.pad(d.getDate())}`;
  U.hoy = () => U.toISO(new Date());
  U.parse = s => { const [y, m, d] = String(s).split("-").map(Number); return new Date(y, (m || 1) - 1, d || 1); };
  U.mesDe = iso => String(iso).slice(0, 7);
  U.mesActual = () => U.hoy().slice(0, 7);
  U.MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  U.DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
  U.cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : "";
  U.fechaLarga = iso => { const d = U.parse(iso); return `${U.DIAS[d.getDay()]} ${d.getDate()} de ${U.MESES[d.getMonth()]}`; };
  U.fechaCorta = iso => { const d = U.parse(iso); return `${U.DIAS[d.getDay()].slice(0, 3)} ${d.getDate()} ${U.MESES[d.getMonth()].slice(0, 3)}`; };
  U.fechaNum = iso => { const d = U.parse(iso); return `${U.pad(d.getDate())}/${U.pad(d.getMonth() + 1)}/${d.getFullYear()}`; };
  U.mesLabel = ym => { const [y, m] = ym.split("-").map(Number); return `${U.cap(U.MESES[m - 1])} ${y}`; };
  U.mesMover = (ym, k) => { const [y, m] = ym.split("-").map(Number); const d = new Date(y, m - 1 + k, 1); return `${d.getFullYear()}-${U.pad(d.getMonth() + 1)}`; };
  U.soles = n => "S/ " + Number(n || 0).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  U.solesCorto = n => "S/ " + Number(n || 0).toLocaleString("es-PE", { maximumFractionDigits: 0 });
  U.iniciales = n => String(n || "?").trim().split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0]).join("").toUpperCase();
  U.primerNombre = n => String(n || "").trim().split(/\s+/)[0] || "";
  // nombre + primer apellido; "del Águila", "de la Cruz" cuentan como una sola palabra (antes salía "Augusto del")
  U.nombreCorto = n => {
    const p = [];
    String(n || "").trim().split(/\s+/).filter(Boolean).forEach(w => {
      if (p.length && /^(de|del|la|las|los|da|das|do|dos|van|von|san)$/i.test(p[p.length - 1].split(" ").pop())) p[p.length - 1] += " " + w;
      else p.push(w);
    });
    return p.length > 2 ? `${p[0]} ${p[p.length > 3 ? 2 : 1]}` : p.join(" ");
  };
  U.normal = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  U.azar = n => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; };
  // DNI (8 dígitos) o carné de extranjería / pasaporte (9 a 12 letras o dígitos), sin espacios, puntos ni guiones
  U.dniNormal = s => String(s || "").replace(/[\s.\-]/g, "").toUpperCase();
  U.dniValido = s => /^\d{8}$/.test(s) || /^[0-9A-Z]{9,12}$/.test(s);
  // nombre que se muestra en la consulta pública: primer nombre e inicial del apellido ("Daniel N.")
  // dentro del panel cada asociado va con su nombre completo, tal como figura en Asociados: el corto
  // adivinaba y a quien usa su segundo nombre lo dejaba irreconocible ("Luis López" por Luis Alejandro
  // López Paredes). El corto queda solo para lo público (talonario web, consulta por DNI)
  U.nombreDe = n => String(n || "").trim().replace(/\s+/g, " ");
  U.nombreReservado = n => { const p = U.nombreCorto(n).split(" ").filter(Boolean); return p.length > 1 ? `${U.cap(p[0])} ${p[1][0].toUpperCase()}.` : U.cap(p[0] || ""); };
  // SHA-256 sincrónico (el panel lo usa dentro de un lote de escritura, sin esperas)
  U.sha256 = (() => {
    const K = [], H0 = [];
    for (let c = 2, i = 0; i < 64; c++) {
      let primo = true;
      for (let d = 2; d * d <= c; d++) if (c % d === 0) { primo = false; break; }
      if (!primo) continue;
      if (i < 8) H0[i] = (Math.pow(c, 1 / 2) * 0x100000000) | 0;
      K[i++] = (Math.pow(c, 1 / 3) * 0x100000000) | 0;
    }
    const rot = (x, n) => (x >>> n) | (x << (32 - n));
    return texto => {
      const b = new TextEncoder().encode(texto), l = b.length;
      const total = (((l + 8) >> 6) + 1) * 16, m = new Array(total).fill(0);
      for (let j = 0; j < l; j++) m[j >> 2] |= b[j] << (24 - (j % 4) * 8);
      m[l >> 2] |= 0x80 << (24 - (l % 4) * 8);
      m[total - 1] = l * 8;
      const H = H0.slice(), w = new Array(64);
      for (let j = 0; j < total; j += 16) {
        let [a, bb, c, d, e, f, g, h] = H;
        for (let t = 0; t < 64; t++) {
          if (t < 16) w[t] = m[j + t];
          else w[t] = (w[t - 16] + (rot(w[t - 15], 7) ^ rot(w[t - 15], 18) ^ (w[t - 15] >>> 3)) + w[t - 7] + (rot(w[t - 2], 17) ^ rot(w[t - 2], 19) ^ (w[t - 2] >>> 10))) | 0;
          const t1 = (h + (rot(e, 6) ^ rot(e, 11) ^ rot(e, 25)) + ((e & f) ^ (~e & g)) + K[t] + w[t]) | 0;
          const t2 = ((rot(a, 2) ^ rot(a, 13) ^ rot(a, 22)) + ((a & bb) ^ (a & c) ^ (bb & c))) | 0;
          h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0;
        }
        [a, bb, c, d, e, f, g, h].forEach((v, k) => { H[k] = (H[k] + v) | 0; });
      }
      return H.map(v => (v >>> 0).toString(16).padStart(8, "0")).join("");
    };
  })();
  // documento de la consulta pública de un comprador (consultas/{huella}): se guarda y se busca por la
  // huella del DNI, así el número de documento no queda escrito en la base ni en la dirección de la consulta
  U.claveDni = dni => U.sha256("lofc-consulta|" + U.dniNormal(dni)).slice(0, 40);
  // cumpleaños guardado como "MM-DD" (o "AAAA-MM-DD" en datos antiguos) → [mes, día]
  U.cumpleMD = s => { const m = String(s || "").match(/(\d{1,2})-(\d{1,2})$/); return m ? [+m[1], +m[2]] : null; };
  U.diasEntre = (a, b) => Math.round((U.parse(b) - U.parse(a)) / 86400000);
  U.descargar = (nombre, contenido, tipo = "application/json") => {
    const blob = new Blob([contenido], { type: tipo });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = nombre;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  U.csv = filas => "﻿" + filas.map(f => f.map(c => {
    const s = String(c ?? ""); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }).join(";")).join("\r\n");
  U.copiar = async txt => {
    try { await navigator.clipboard.writeText(txt); return true; }
    catch { const t = document.createElement("textarea"); t.value = txt; document.body.appendChild(t); t.select(); const ok = document.execCommand("copy"); t.remove(); return ok; }
  };

  /* ---------------- iconos (trazo) ---------------- */
  const P = {
    home: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    ticket: '<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v2M13 17v2M13 11v2"/>',
    book: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/><path d="M8 7h8M8 11h6"/>',
    sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    trash: '<path d="M3 6h18M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5M12 3v12"/>',
    trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M4 22h16M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
    camera: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    alert: '<path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/>',
    gift: '<path d="M20 12v10H4V12M2 7h20v5H2zM12 22V7M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"/>',
    cake: '<path d="M20 21v-8a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8M4 16s.5-1 2-1 2.5 2 4 2 2.5-2 4-2 2.5 2 4 2 2-1 2-1M2 21h20M7 8v3M12 8v3M17 8v3M7 4h.01M12 4h.01M17 4h.01"/>',
    chevL: '<path d="m15 18-6-6 6-6"/>',
    chevR: '<path d="m9 18 6-6-6-6"/>',
    chevD: '<path d="m6 9 6 6 6-6"/>',
    eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
    eyeOff: '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19M1 1l22 22"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    heart: '<path d="M19.5 12.57 12 20l-7.5-7.43A5 5 0 1 1 12 6.01a5 5 0 1 1 7.5 6.57"/>',
    shuffle: '<path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>',
    pdf: '<path d="M14 3v4a1 1 0 0 0 1 1h4"/><path d="M5 12V5a2 2 0 0 1 2-2h7l5 5v4"/><path d="M5 18h1.5a1.5 1.5 0 0 0 0-3H5v6M17 18h2M20 15h-3v6M11 15v6h1a2 2 0 0 0 2-2v-2a2 2 0 0 0-2-2z"/>',
    printer: '<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    arrowR: '<path d="M5 12h14M12 5l7 7-7 7"/>',
    external: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14 21 3"/>',
    map: '<path d="M1 6v16l7-4 8 4 7-4V2l-7 4-8-4-7 4zM8 2v16M16 6v16"/>',
    msg: '<path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>',
    clipboard: '<path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1"/><path d="m9 14 2 2 4-4"/>',
    key: '<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6M15.5 7.5l3 3L22 7l-3-3"/>',
    ball: '<circle cx="12" cy="12" r="10"/><path d="m12 7 4.2 3-1.6 5H9.4l-1.6-5z"/><path d="M12 2v5M16.2 10l5-1.5M14.6 15l3 4.5M9.4 15l-3 4.5M7.8 10l-5-1.5"/>',
    menu: '<path d="M3 12h18M3 6h18M3 18h18"/>',
    phone: '<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M12 18h.01"/>',
    cloud: '<path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z"/>',
    flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22v-7"/>',
    sparkle: '<path d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2z"/>',
    // de Tabler Icons (MIT), mismo trazo de 24 px
    whatsapp: '<path d="M3 21l1.65-3.8a9 9 0 1 1 3.4 2.9l-5.05.9"/><path d="M9 10a.5.5 0 0 0 1 0v-1a.5.5 0 0 0-1 0v1a5 5 0 0 0 5 5h1a.5.5 0 0 0 0-1h-1a.5.5 0 0 0 0 1"/>',
    facebook: '<path d="M7 10v4h3v7h4v-7h3l1-4h-4v-2a1 1 0 0 1 1-1h3v-4h-3a5 5 0 0 0-5 5v2h-3"/>',
    mail: '<path d="M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="m3 7 9 6 9-6"/>',
    world: '<path d="M3 12a9 9 0 1 0 18 0a9 9 0 0 0-18 0M3.6 9h16.8M3.6 15h16.8M11.5 3a17 17 0 0 0 0 18M12.5 3a17 17 0 0 1 0 18"/>',
    qr: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M7 17v.01M7 7v.01M17 7v.01M14 14h3M20 14v.01M14 14v3M14 20h3M17 17h3M20 17v3"/>',
    receipt: '<path d="M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16l-3-2-2 2-2-2-2 2-2-2-3 2m4-14h6m-6 4h6m-2 4h2"/>',
    broadcast: '<path d="M18.364 19.364a9 9 0 1 0-12.728 0M15.536 16.536a5 5 0 1 0-7.072 0"/><circle cx="12" cy="13" r="1"/>',
    mobile: '<rect x="6" y="3" width="12" height="18" rx="2"/><path d="M11 4h2M12 17v.01"/>',
    star: '<path d="m12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    grid: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>',
    play: '<path d="m5 3 14 9-14 9z"/>',
    refresh: '<path d="M23 4v6h-6M1 20v-6h6"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>',
    wallet: '<path d="M17 8V5a1 1 0 0 0-1-1H6a2 2 0 0 0 0 4h12a1 1 0 0 1 1 1v3m0 4v3a1 1 0 0 1-1 1H6a2 2 0 0 1-2-2V6"/><path d="M20 12v4h-4a2 2 0 0 1 0-4h4"/>',
    ban: '<circle cx="12" cy="12" r="9"/><path d="m5.7 5.7 12.6 12.6"/>',
    subir: '<path d="m3 17 6-6 4 4 8-8"/><path d="M14 7h7v7"/>',
    bajar: '<path d="m3 7 6 6 4-4 8 8"/><path d="M21 10v7h-7"/>',
    campana: '<path d="M10 5a2 2 0 1 1 4 0a7 7 0 0 1 4 6v3a4 4 0 0 0 2 3H4a4 4 0 0 0 2-3v-3a7 7 0 0 1 4-6"/><path d="M9 17v1a3 3 0 0 0 6 0v-1"/>',
    pin: '<path d="M9 11a3 3 0 1 0 6 0a3 3 0 0 0-6 0"/><path d="M17.657 16.657 13.414 20.9a2 2 0 0 1-2.827 0l-4.244-4.243a8 8 0 1 1 11.314 0"/>',
    enviar: '<path d="M10 14 21 3M21 3l-6.5 18a.55.55 0 0 1-1 0L10 14l-7-3.5a.55.55 0 0 1 0-1z"/>',
    pausa: '<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',
    fotos: '<rect x="7" y="3" width="14" height="14" rx="2"/><path d="M17 21H5a2 2 0 0 1-2-2V7"/><circle cx="12" cy="8" r="1.4"/><path d="m21 13.5-3.5-3.5L11 16.5"/>',
    izq: '<path d="m15 18-6-6 6-6"/>',
    der: '<path d="m9 18 6-6-6-6"/>'
  };
  LO.ico = (n, cls = "") => `<svg class="ico ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ""}</svg>`;

  /* ---------------- datos ---------------- */
  // Los datos viven en la nube (Firebase). KEY es el antiguo "modo local": solo se lee para
  // ofrecer subir a la nube lo que se guardó en un dispositivo antes de activarla.
  const KEY = "lofc-datos-v1", VERSION = 2;
  ["lofc-demo-v1", "lofc-modo"].forEach(k => localStorage.removeItem(k));

  // configuración PÚBLICA de Firebase (la seguridad la dan las reglas de Firestore, no esta clave)
  LO.FIREBASE = { apiKey: "AIzaSyA8DcmVm4qL7fsa94nID1uanaLHVMdbVgQ", projectId: "la-oficina-fc" };

  const semillaAsociado = s => ({ id: s.id, semilla: s.id, nombre: s.nombre, apodo: s.apodo || "", dorsal: s.dorsal || "", celular: "", correo: "", cumple: s.cumple || "", cargo: s.cargo || "", activo: s.activo !== false, alta: LO.CLUB.fundacion });
  const semillaAsociados = () => (LO.ASOCIADOS || []).map(semillaAsociado);

  /* La lista oficial (LO.ASOCIADOS) puede cambiar con el tiempo. Los datos guardan la última
     versión que vieron ("semillaVista") y, al cargar, se aplica SOLO lo que cambió en la lista
     oficial desde entonces: lo que el administrador editó en el panel se respeta. */
  const CAMPOS_SEMILLA = ["nombre", "apodo", "cumple", "dorsal", "cargo", "activo"];
  const vistaDe = x => ({ nombre: x.nombre, apodo: x.apodo || "", cumple: x.cumple || "", dorsal: x.dorsal || "", cargo: x.cargo || "", activo: x.activo !== false });
  // lo que publicó la primera versión (30/11/2026), para datos que la vieron sin guardar "semillaVista"
  const CAMBIOS_DESDE_V1 = { s45: { activo: true }, s46: { activo: true } };
  function sincronizarSemilla(d) {
    const vista = d.semillaVista || Object.fromEntries((LO.ASOCIADOS || []).map(x => [x.id, { ...vistaDe(x), ...(CAMBIOS_DESDE_V1[x.id] || {}) }]));
    (LO.ASOCIADOS || []).forEach(x => {
      const nueva = vistaDe(x), antes = vista[x.id];
      const a = d.asociados.find(y => y.semilla === x.id);
      if (!a) { if (!antes) d.asociados.push(semillaAsociado(x)); }
      else if (antes) CAMPOS_SEMILLA.forEach(k => { if (antes[k] !== nueva[k]) a[k] = nueva[k]; });
      vista[x.id] = nueva;
    });
    d.semillaVista = vista;
  }

  LO.vacio = () => {
    const d = {
      v: VERSION, creado: new Date().toISOString(),
      club: { metaCampus: 100000, cuotaRifa: 20, precioRifa: 5 },
      usuarios: [], asociados: semillaAsociados(), jornadas: [], rifas: [], bitacora: [], solicitudes: [], noticias: [],
      tesoreria: { movs: [] }
    };
    d.semillaVista = Object.fromEntries((LO.ASOCIADOS || []).map(x => [x.id, vistaDe(x)]));
    return d;
  };

  // pone al día un conjunto de datos (de la nube, de una copia o del antiguo modo local)
  LO.migrarDatos = d => {
    const base = LO.vacio();
    d.club = Object.assign({}, base.club, d.club || {});
    ["usuarios", "asociados", "jornadas", "rifas", "bitacora", "noticias"].forEach(k => { if (!Array.isArray(d[k])) d[k] = []; });
    if (!d.tesoreria || !Array.isArray(d.tesoreria.movs)) d.tesoreria = { movs: [] };
    if (!(d.v >= 2)) {
      // datos de la primera semana (solo la Junta): la lista real los reemplaza conservando ids
      const clave = n => U.normal(n).replace(/[^a-z]/g, "");
      LO.ASOCIADOS.forEach(s => {
        const ya = d.asociados.find(a => !a.semilla && clave(a.nombre) === clave(s.nombre));
        if (ya) Object.assign(ya, { semilla: s.id, cumple: ya.cumple || s.cumple, dorsal: ya.dorsal || s.dorsal || "", apodo: ya.apodo || s.apodo || "", cargo: s.cargo || ya.cargo, activo: s.activo !== false });
        else if (!d.asociados.some(a => a.semilla === s.id || a.id === s.id)) d.asociados.push(semillaAsociado(s));
      });
      d.semillaVista = Object.fromEntries(LO.ASOCIADOS.map(x => [x.id, vistaDe(x)]));
      d.v = VERSION;
    }
    sincronizarSemilla(d);
    return d;
  };

  // datos que quedaron en ESTE dispositivo del antiguo modo local (si tienen algo que valga subir)
  LO.datosLocales = () => {
    let d;
    try { d = JSON.parse(localStorage.getItem(KEY) || "null"); } catch { return null; }
    if (!d || !Array.isArray(d.asociados)) return null;
    LO.migrarDatos(d);
    const semilla = new Map((LO.ASOCIADOS || []).map(x => [x.id, vistaDe(x)]));
    const editados = d.asociados.filter(a => { const s = semilla.get(a.semilla); return !s || a.celular || a.correo || CAMPOS_SEMILLA.some(k => (k === "activo" ? a.activo !== false : (a[k] || "")) !== s[k]); }).length;
    const partes = [];
    if (d.jornadas.length) partes.push(`${d.jornadas.length} ${d.jornadas.length === 1 ? "jornada" : "jornadas"}`);
    if (d.rifas.length) partes.push(`${d.rifas.length} ${d.rifas.length === 1 ? "rifa" : "rifas"}`);
    if (editados) partes.push(`${editados} ${editados === 1 ? "cambio" : "cambios"} en asociados`);
    return partes.length ? { datos: d, resumen: partes.join(", ") } : null;
  };

  const Store = LO.Store = {
    modo: "nube",
    data: LO.vacio(),
    _subs: [],
    cargar() { return this.data; },
    guardar(silencioso) {
      this.data.actualizado = new Date().toISOString();
      if (LO.Nube) LO.Nube.guardar();
      if (!silencioso) this._subs.forEach(f => f());
    },
    on(f) { this._subs.push(f); },
    registrar(accion) {
      const u = LO.Auth.usuario();
      const e = { f: new Date().toISOString(), u: u ? u.usuario : "-", a: accion };
      this.data.bitacora.unshift(e);
      this.data.bitacora = this.data.bitacora.slice(0, 60);
      if (LO.Nube) LO.Nube.anotar(e);
    },
    reemplazar(nuevo) { return LO.Nube.reemplazar(nuevo).then(() => this._subs.forEach(f => f())); },
    asociado(id) { return this.data.asociados.find(a => a.id === id); },
    activos() { return this.data.asociados.filter(a => a.activo).sort((a, b) => a.nombre.localeCompare(b.nombre, "es")); }
  };

  /* ---------------- sesión (Firebase Authentication, en js/nube.js) ---------------- */
  // el módulo de la nube (y el SDK de Firebase) se descarga solo al entrar al panel
  LO.nube = () => LO._nube ||= import(new URL("js/nube.js?v=25", document.baseURI).href).then(m => m.listo).catch(e => { LO._nube = null; throw e; });
  const Auth = LO.Auth = {
    usuario() { return (LO.Nube && LO.Nube.perfil) || null; },
    esAdmin() { const u = this.usuario(); return !!u && u.rol === "admin"; },
    esCuentaClub(u) { return !!u && u.usuario === "admin"; },
    async ingresar(usuario, clave) { await LO.nube(); return LO.Nube.ingresar(usuario, clave); },
    salir() { return LO.Nube ? LO.Nube.salir() : Promise.resolve(); }
  };

  /* ---------------- avisos y ventanas ---------------- */
  LO.toast = (msg, tipo = "ok") => {
    let cont = U.$("#toasts");
    if (!cont) { cont = document.createElement("div"); cont.id = "toasts"; document.body.appendChild(cont); }
    const t = document.createElement("div");
    t.className = "toast toast-" + tipo;
    t.innerHTML = `${LO.ico(tipo === "error" ? "alert" : "check")}<span>${U.esc(msg)}</span>`;
    cont.appendChild(t);
    requestAnimationFrame(() => t.classList.add("in"));
    setTimeout(() => { t.classList.remove("in"); setTimeout(() => t.remove(), 400); }, 3400);
  };

  const tactil = () => matchMedia("(hover: none) and (pointer: coarse)").matches;
  LO.modal = ({ titulo, html, ancho = "", alAbrir, acciones = [{ t: "Cerrar", v: null }] }) => new Promise(res => {
    const prev = document.activeElement;
    const m = document.createElement("div");
    m.className = "modal-fondo";
    m.innerHTML = `<div class="modal ${ancho}" role="dialog" aria-modal="true" tabindex="-1" aria-label="${U.esc(titulo)}">
      <header class="modal-cab"><h3>${titulo}</h3><button class="btn-icono" data-cerrar aria-label="Cerrar">${LO.ico("x")}</button></header>
      <div class="modal-cuerpo">${html}</div>
      ${acciones.length ? `<footer class="modal-pie">${acciones.map((a, i) => `<button class="btn ${a.clase || (i === acciones.length - 1 ? "btn-rojo" : "btn-suave")}" data-acc="${i}">${a.t}</button>`).join("")}</footer>` : ""}
    </div>`;
    document.body.appendChild(m);
    document.body.classList.add("sin-scroll");
    // la ventana mide lo que se ve de verdad (en el celular: sin la barra del navegador ni el teclado)
    const vv = window.visualViewport;
    const medir = () => { if (!vv) return; m.style.setProperty("--vv-alto", Math.round(vv.height) + "px"); m.style.setProperty("--vv-arriba", Math.round(vv.offsetTop) + "px"); };
    medir();
    if (vv) { vv.addEventListener("resize", medir); vv.addEventListener("scroll", medir); }
    // al escribir en el celular, el campo queda a la vista cuando sube el teclado
    m.addEventListener("focusin", e => { if (tactil() && e.target.matches("input, select, textarea")) setTimeout(() => e.target.scrollIntoView({ block: "center", behavior: "smooth" }), 320); });
    requestAnimationFrame(() => m.classList.add("in"));
    const cerrar = v => {
      if (vv) { vv.removeEventListener("resize", medir); vv.removeEventListener("scroll", medir); }
      m.classList.remove("in");
      document.body.classList.remove("sin-scroll");
      setTimeout(() => m.remove(), 250);
      document.removeEventListener("keydown", tecla);
      prev && prev.focus && prev.focus();
      res(v);
    };
    // m.bloqueado = true mientras la ventana trabaja (p. ej. subiendo fotos): no se cierra ni acepta otro botón
    const tecla = e => { if (e.key === "Escape" && !m.bloqueado) cerrar(null); };
    document.addEventListener("keydown", tecla);
    m.addEventListener("click", async e => {
      if (m.bloqueado) return;
      if (e.target === m || e.target.closest("[data-cerrar]")) return cerrar(null);
      const b = e.target.closest("[data-acc]");
      if (!b) return;
      const a = acciones[+b.dataset.acc];
      if (a.antes) { const ok = await a.antes(m); if (ok === false) return; }
      cerrar(typeof a.v === "function" ? a.v(m) : a.v);
    });
    m.cerrar = cerrar;
    alAbrir && alAbrir(m, cerrar);
    // en el celular no se enfoca un campo al abrir: el teclado saldría solo y taparía media ventana
    const foco = (!tactil() && (m.querySelector("input,select,textarea") || m.querySelector("[data-acc]"))) || m.querySelector(".modal");
    setTimeout(() => foco && foco.focus({ preventScroll: true }), 60);
  });

  LO.confirmar = (titulo, texto, si = "Confirmar", clase = "btn-rojo") =>
    LO.modal({ titulo, html: `<p class="texto-modal">${texto}</p>`, acciones: [{ t: "Cancelar", v: false, clase: "btn-suave" }, { t: si, v: true, clase }] });

  /* ---------------- rutas ---------------- */
  LO.vistas = {};
  LO.ir = ruta => { if (location.hash !== ruta) location.hash = ruta; else LO.enrutar(); };
  LO.enrutar = () => {
    const h = location.hash || "#/";
    const sitio = U.$("#sitio"), app = U.$("#app");
    if (h.startsWith("#/panel") || h.startsWith("#/ingresar")) {
      sitio.hidden = true; app.hidden = false;
      document.body.classList.add("modo-app");
      if (!LO.Nube || !LO.Nube.listo) {
        LO.Panel.conectando();
        LO.nube().then(() => { if ((location.hash || "").match(/^#\/(panel|ingresar)/)) LO.enrutar(); }).catch(() => LO.Panel.sinConexion());
        return;
      }
      if (h.startsWith("#/ingresar") || !Auth.usuario()) return LO.Panel.login();
      const [, , seccion = "inicio", param] = h.split("/");
      LO.Panel.mostrar(seccion, param ? decodeURIComponent(param) : null);
    } else {
      const veniaDelPanel = document.body.classList.contains("modo-app");
      app.hidden = true; sitio.hidden = false;
      document.body.classList.remove("modo-app");
      if (veniaDelPanel) window.scrollTo({ top: 0 });
      const ir = () => { const ancla = h.replace(/^#\/?/, ""); const el = ancla && document.getElementById(ancla); if (el) setTimeout(() => el.scrollIntoView({ behavior: "smooth" }), 30); };
      // al volver del panel se refresca lo que el panel pudo cambiar (p. ej. la lista de convocados recién cerrada)
      if (veniaDelPanel && LO.alVolverAlSitio) LO.alVolverAlSitio().then(ir, ir); else ir();
    }
  };
})();
