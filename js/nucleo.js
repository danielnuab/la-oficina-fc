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
  U.nombreCorto = n => { const p = String(n || "").trim().split(/\s+/); return p.length > 2 ? `${p[0]} ${p[p.length > 3 ? 2 : 1]}` : p.join(" "); };
  U.normal = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  U.azar = n => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; };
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
    shuffle: '<path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>',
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
    star: '<path d="m12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    grid: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>',
    play: '<path d="m5 3 14 9-14 9z"/>',
    refresh: '<path d="M23 4v6h-6M1 20v-6h6"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>'
  };
  LO.ico = (n, cls = "") => `<svg class="ico ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ""}</svg>`;

  /* ---------------- datos ---------------- */
  const KEY = "lofc-datos-v1", VERSION = 2;
  // restos de la antigua demostración: se borran
  ["lofc-demo-v1", "lofc-modo"].forEach(k => localStorage.removeItem(k));

  /* Cuenta del administrador del club. Viene en el código para que funcione en
     cualquier dispositivo; solo se publica la huella PBKDF2 de la clave, nunca la clave. */
  const ADMIN = { id: "adm-club", usuario: "admin", rol: "admin", asociadoId: null, debeCambiar: false,
    sal: "7681ce42e96d3866348a1af4", hash: "c631d3930457cbbb7b734c178cde9ac522ad58f5ed063b3ca9db90b5896f04c5", creado: "2026-11-30T00:00:00.000Z" };

  const semillaAsociado = s => ({ id: s.id, semilla: s.id, nombre: s.nombre, apodo: s.apodo || "", dorsal: s.dorsal || "", celular: "", cumple: s.cumple || "", cargo: s.cargo || "", activo: s.activo !== false, alta: LO.CLUB.fundacion });
  const semillaAsociados = () => (LO.ASOCIADOS || []).map(semillaAsociado);

  /* La lista oficial (LO.ASOCIADOS) puede cambiar con el tiempo. Cada dispositivo guarda
     la última versión que vio ("semillaVista") y, al cargar, aplica SOLO lo que cambió en
     la lista oficial desde entonces: lo que el administrador editó en su equipo se respeta. */
  const CAMPOS_SEMILLA = ["nombre", "apodo", "cumple", "dorsal", "cargo", "activo"];
  const vistaDe = x => ({ nombre: x.nombre, apodo: x.apodo || "", cumple: x.cumple || "", dorsal: x.dorsal || "", cargo: x.cargo || "", activo: x.activo !== false });
  // lo que publicó la primera versión (30/11/2026), para los equipos que la vieron sin guardar "semillaVista"
  const CAMBIOS_DESDE_V1 = { s45: { activo: true }, s46: { activo: true } };
  function sincronizarSemilla(d) {
    const vista = d.semillaVista || Object.fromEntries((LO.ASOCIADOS || []).map(x => [x.id, { ...vistaDe(x), ...(CAMBIOS_DESDE_V1[x.id] || {}) }]));
    let cambio = !d.semillaVista;
    (LO.ASOCIADOS || []).forEach(x => {
      const nueva = vistaDe(x), antes = vista[x.id];
      const a = d.asociados.find(y => y.semilla === x.id);
      if (!a) { if (!antes) { d.asociados.push(semillaAsociado(x)); cambio = true; } }
      else if (antes) CAMPOS_SEMILLA.forEach(k => { if (antes[k] !== nueva[k]) { a[k] = nueva[k]; cambio = true; } });
      if (!antes || CAMPOS_SEMILLA.some(k => antes[k] !== nueva[k])) cambio = true;
      vista[x.id] = nueva;
    });
    d.semillaVista = vista;
    return cambio;
  }

  LO.vacio = () => {
    const d = {
      v: VERSION, creado: new Date().toISOString(),
      club: { metaCampus: 100000, cuotaRifa: 20, precioRifa: 5 },
      usuarios: [{ ...ADMIN }], asociados: semillaAsociados(), jornadas: [], rifas: [], bitacora: []
    };
    d.semillaVista = Object.fromEntries((LO.ASOCIADOS || []).map(x => [x.id, vistaDe(x)]));
    return d;
  };

  function migrar(d) {
    const base = LO.vacio();
    d.club = Object.assign({}, base.club, d.club || {});
    ["usuarios", "asociados", "jornadas", "rifas", "bitacora"].forEach(k => { if (!Array.isArray(d[k])) d[k] = []; });
    if (!(d.v >= 2)) {
      // 1) se anulan las cuentas de administrador creadas desde la antigua pantalla abierta
      //    "Configura el panel"; las de asociado que dio un administrador se conservan.
      d.usuarios = d.usuarios.filter(u => u.rol !== "admin" && u.asociadoId && !u.claveDemo);
      // 2) la lista real de asociados reemplaza a la semilla anterior (solo la Junta),
      //    sin perder los registros: si el nombre coincide, se conserva su id.
      const clave = n => U.normal(n).replace(/[^a-z]/g, "");
      LO.ASOCIADOS.forEach(s => {
        const ya = d.asociados.find(a => !a.semilla && clave(a.nombre) === clave(s.nombre));
        if (ya) Object.assign(ya, { semilla: s.id, cumple: ya.cumple || s.cumple, dorsal: ya.dorsal || s.dorsal || "", apodo: ya.apodo || s.apodo || "", cargo: s.cargo || ya.cargo, activo: s.activo !== false });
        else if (!d.asociados.some(a => a.semilla === s.id || a.id === s.id)) d.asociados.push(semillaAsociado(s));
      });
      d.semillaVista = Object.fromEntries(LO.ASOCIADOS.map(x => [x.id, vistaDe(x)]));
      d.v = VERSION;
      d._cambio = true;
    }
    if (sincronizarSemilla(d)) d._cambio = true;
    if (!d.usuarios.some(u => u.id === ADMIN.id)) { d.usuarios.unshift({ ...ADMIN }); d._cambio = true; }
    return d;
  }

  const Store = LO.Store = {
    modo: "real",
    data: null,
    _subs: [],
    key() { return KEY; },
    cargar() {
      const raw = localStorage.getItem(KEY);
      if (raw) { try { this.data = migrar(JSON.parse(raw)); if (this.data._cambio) { delete this.data._cambio; this.guardar(true); } } catch { this.data = null; } }
      if (!this.data) { this.data = LO.vacio(); this.guardar(true); }
      return this.data;
    },
    guardar(silencioso) {
      this.data.actualizado = new Date().toISOString();
      try { localStorage.setItem(this.key(), JSON.stringify(this.data)); }
      catch (e) { LO.toast("No se pudo guardar en este dispositivo: " + e.message, "error"); }
      if (!silencioso) this._subs.forEach(f => f());
    },
    on(f) { this._subs.push(f); },
    registrar(accion) {
      const u = LO.Auth.usuario();
      this.data.bitacora.unshift({ f: new Date().toISOString(), u: u ? u.usuario : "-", a: accion });
      this.data.bitacora = this.data.bitacora.slice(0, 300);
    },
    reemplazar(nuevo) { this.data = migrar(nuevo); delete this.data._cambio; this.guardar(); },
    asociado(id) { return this.data.asociados.find(a => a.id === id); },
    activos() { return this.data.asociados.filter(a => a.activo).sort((a, b) => a.nombre.localeCompare(b.nombre, "es")); }
  };

  // si otra pestaña cambia los datos, refrescamos
  window.addEventListener("storage", e => {
    if (e.key === Store.key()) { Store.data = null; Store.cargar(); Store._subs.forEach(f => f()); }
  });

  /* ---------------- sesión ---------------- */
  const KEY_SES = "lofc-sesion";
  async function derivar(clave, sal) {
    const enc = new TextEncoder();
    const k = await crypto.subtle.importKey("raw", enc.encode(clave), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode(sal), iterations: 120000 }, k, 256);
    return [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, "0")).join("");
  }
  const Auth = LO.Auth = {
    async crear({ usuario, clave, rol, asociadoId = null, debeCambiar = false }) {
      usuario = U.normal(usuario).replace(/\s+/g, "");
      if (Store.data.usuarios.some(u => u.usuario === usuario)) throw new Error("Ese usuario ya existe.");
      const sal = U.uid() + U.uid();
      const u = { id: U.uid(), usuario, sal, hash: await derivar(clave, sal), rol, asociadoId, debeCambiar, creado: new Date().toISOString() };
      Store.data.usuarios.push(u);
      return u;
    },
    async ingresar(usuario, clave) {
      const u = Store.data.usuarios.find(x => x.usuario === U.normal(usuario).replace(/\s+/g, ""));
      if (!u) return null;
      const ok = !!u.hash && (await derivar(clave, u.sal)) === u.hash;
      if (!ok) return null;
      sessionStorage.setItem(KEY_SES, JSON.stringify({ id: u.id, modo: Store.modo }));
      return u;
    },
    async cambiarClave(u, nueva) {
      u.sal = U.uid() + U.uid(); u.hash = await derivar(nueva, u.sal); u.debeCambiar = false;
      Store.guardar();
    },
    salir() { sessionStorage.removeItem(KEY_SES); },
    esCuentaClub(u) { return !!u && u.id === ADMIN.id; },
    usuario() {
      try {
        const s = JSON.parse(sessionStorage.getItem(KEY_SES) || "null");
        if (!s || s.modo !== Store.modo) return null;
        return Store.data.usuarios.find(u => u.id === s.id) || null;
      } catch { return null; }
    },
    esAdmin() { const u = this.usuario(); return !!u && u.rol === "admin"; },
    claveTemporal() {
      const abc = "abcdefghjkmnpqrstuvwxyz23456789";
      return Array.from({ length: 7 }, () => abc[U.azar(abc.length)]).join("");
    }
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

  LO.modal = ({ titulo, html, ancho = "", alAbrir, acciones = [{ t: "Cerrar", v: null }] }) => new Promise(res => {
    const prev = document.activeElement;
    const m = document.createElement("div");
    m.className = "modal-fondo";
    m.innerHTML = `<div class="modal ${ancho}" role="dialog" aria-modal="true" aria-label="${U.esc(titulo)}">
      <header class="modal-cab"><h3>${titulo}</h3><button class="btn-icono" data-cerrar aria-label="Cerrar">${LO.ico("x")}</button></header>
      <div class="modal-cuerpo">${html}</div>
      ${acciones.length ? `<footer class="modal-pie">${acciones.map((a, i) => `<button class="btn ${a.clase || (i === acciones.length - 1 ? "btn-rojo" : "btn-suave")}" data-acc="${i}">${a.t}</button>`).join("")}</footer>` : ""}
    </div>`;
    document.body.appendChild(m);
    document.body.classList.add("sin-scroll");
    requestAnimationFrame(() => m.classList.add("in"));
    const cerrar = v => {
      m.classList.remove("in");
      document.body.classList.remove("sin-scroll");
      setTimeout(() => m.remove(), 250);
      document.removeEventListener("keydown", tecla);
      prev && prev.focus && prev.focus();
      res(v);
    };
    const tecla = e => { if (e.key === "Escape") cerrar(null); };
    document.addEventListener("keydown", tecla);
    m.addEventListener("click", async e => {
      if (e.target === m || e.target.closest("[data-cerrar]")) return cerrar(null);
      const b = e.target.closest("[data-acc]");
      if (!b) return;
      const a = acciones[+b.dataset.acc];
      if (a.antes) { const ok = await a.antes(m); if (ok === false) return; }
      cerrar(typeof a.v === "function" ? a.v(m) : a.v);
    });
    m.cerrar = cerrar;
    alAbrir && alAbrir(m, cerrar);
    const foco = m.querySelector("input,select,textarea") || m.querySelector("[data-acc]");
    setTimeout(() => foco && foco.focus(), 60);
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
      if (h.startsWith("#/ingresar") || !Auth.usuario()) return LO.Panel.login();
      const [, , seccion = "inicio", param] = h.split("/");
      LO.Panel.mostrar(seccion, param ? decodeURIComponent(param) : null);
    } else {
      const veniaDelPanel = document.body.classList.contains("modo-app");
      app.hidden = true; sitio.hidden = false;
      document.body.classList.remove("modo-app");
      if (veniaDelPanel) window.scrollTo({ top: 0 });
      const ancla = h.replace("#/", "");
      if (ancla) { const el = document.getElementById(ancla); if (el) setTimeout(() => el.scrollIntoView({ behavior: "smooth" }), 30); }
    }
  };
})();
