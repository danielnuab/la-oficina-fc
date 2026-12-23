/* =========================================================
   Agenda del club: eventos con cuenta regresiva y
   cumpleañeros del mes (asociados activos).
   ========================================================= */
(function () {
  const { U, Store } = LO;
  const ico = LO.ico, esc = U.esc;
  const G = LO.Agenda = {};
  const TZ = "-05:00"; // hora de Perú, igual para todos los visitantes

  /* ---------------- eventos ---------------- */
  G.momento = ev => new Date(`${ev.fecha}T${ev.hora || "00:00"}:00${TZ}`).getTime();
  // sin hora, el evento dura todo ese día; con hora, se da por terminado 3 horas después
  G.fin = ev => ev.hora ? G.momento(ev) + 3 * 3600e3 : new Date(`${ev.fecha}T23:59:59${TZ}`).getTime();
  /* Los sorteos los publica el panel (publico/eventos, rifas con "Anunciar en la página web"): si una
     rifa se cancela, se sortea o se elimina, sale de la lista. Mientras ese documento no exista (o sin
     conexión) se usan los eventos escritos en contenido.js. */
  G.eventosNube = null;
  G.lista = () => {
    // un administrador con sesión ve al instante lo que dicen sus rifas (también en el Inicio del panel)
    const enVivo = LO.Auth && LO.Auth.esAdmin() && LO.Rifa && Array.isArray(Store.data.club.importados) ? LO.Rifa.eventosWeb() : null;
    const nube = enVivo || G.eventosNube;
    return nube ? [...nube, ...(LO.EVENTOS || []).filter(e => !e.deRifa)] : (LO.EVENTOS || []);
  };
  G.cargarEventos = async () => {
    if (LO.Auth && LO.Auth.esAdmin() && LO.Rifa) { G.eventosNube = LO.Rifa.eventosWeb(); return true; }
    const d = await G.leerPublico("eventos");
    if (!d || !Array.isArray(d.lista)) return false;
    G.eventosNube = d.lista.filter(e => e && e.id && e.t && /^\d{4}-\d{2}-\d{2}$/.test(e.fecha || ""));
    return true;
  };
  G.proximos = () => G.lista().filter(ev => G.fin(ev) > Date.now()).sort((a, b) => G.momento(a) - G.momento(b));
  G.proximo = () => G.proximos()[0] || null;
  const horaTexto = h => { const [hh, mm] = h.split(":").map(Number); return `${((hh + 11) % 12) + 1}:${U.pad(mm)} ${hh < 12 ? "a. m." : "p. m."}`; };
  G.fechaTexto = ev => { const d = U.parse(ev.fecha); return `${U.cap(U.DIAS[d.getDay()])} ${d.getDate()} de ${U.MESES[d.getMonth()]} de ${d.getFullYear()}${ev.hora ? ` · ${horaTexto(ev.hora)}` : ""}`; };
  const partes = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return { d: Math.floor(s / 86400), h: Math.floor(s % 86400 / 3600), m: Math.floor(s % 3600 / 60), s: s % 60 }; };
  const UNIDADES = [["d", "días", "día"], ["h", "horas", "hora"], ["m", "minutos", "minuto"], ["s", "segundos", "segundo"]];

  G.htmlCuenta = (ev, clase = "") => {
    const p = partes(G.momento(ev) - Date.now());
    return `<div class="cuenta ${clase}" data-cuenta data-t="${G.momento(ev)}" data-fin="${G.fin(ev)}" role="timer" aria-label="Cuenta regresiva para ${esc(ev.t)}">
      <div class="cuenta-reloj">${UNIDADES.map(([k, pl, sg], i) => `${i ? `<i class="cu-sep" aria-hidden="true">:</i>` : ""}<div class="cu cu-${k}"><b data-u="${k}">${k === "d" ? p.d : U.pad(p[k])}</b><span data-l="${k}" data-pl="${pl}" data-sg="${sg}">${p[k] === 1 ? sg : pl}</span></div>`).join("")}</div>
      <p class="cuenta-hoy">${ico("sparkle")}<span>¡Es hoy!</span></p>
    </div>`;
  };

  function latir() {
    const ahora = Date.now();
    U.$$("[data-cuenta]").forEach(el => {
      const t = +el.dataset.t, fin = +el.dataset.fin;
      const llego = ahora >= t;
      el.classList.toggle("llego", llego && ahora < fin);
      if (llego) return;
      const p = partes(t - ahora);
      UNIDADES.forEach(([k]) => {
        const b = el.querySelector(`[data-u="${k}"]`);
        const v = k === "d" ? String(p.d) : U.pad(p[k]);
        if (b && b.textContent !== v) {
          b.textContent = v;
          b.classList.remove("late"); void b.offsetWidth; b.classList.add("late");
          const l = el.querySelector(`[data-l="${k}"]`);
          if (l) l.textContent = p[k] === 1 ? l.dataset.sg : l.dataset.pl;
        }
      });
    });
  }
  (function reloj() { latir(); setTimeout(reloj, 1000 - (Date.now() % 1000) + 5); })();

  const ics = ev => {
    const f = ev.fecha.replace(/-/g, "");
    const utc = ms => new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
    const sig = U.toISO(new Date(U.parse(ev.fecha).getTime() + 86400000)).replace(/-/g, "");
    return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//La Oficina FC//Eventos//ES", "CALSCALE:GREGORIAN", "BEGIN:VEVENT",
      `UID:${ev.id}@laoficinafc.org.pe`, `DTSTAMP:${utc(Date.now())}`,
      ev.hora ? `DTSTART:${utc(G.momento(ev))}` : `DTSTART;VALUE=DATE:${f}`,
      ev.hora ? `DTEND:${utc(G.fin(ev))}` : `DTEND;VALUE=DATE:${sig}`,
      `SUMMARY:${ev.t} · La Oficina FC`, `DESCRIPTION:${(ev.d || "").replace(/[,;]/g, "\\$&")}`, `LOCATION:${ev.lugar || "Yurimaguas"}`,
      "BEGIN:VALARM", "TRIGGER:-P1D", "ACTION:DISPLAY", `DESCRIPTION:Mañana: ${ev.t}`, "END:VALARM",
      "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  };
  const base = () => location.origin + location.pathname.replace(/[^/]*$/, "");
  const enlaceWhatsApp = ev => "https://wa.me/?text=" + encodeURIComponent(`${ev.t} de La Oficina FC: ${G.fechaTexto(ev)}. ${ev.pagina ? base() + ev.pagina.replace(/\.html$/, "") : base() + "#eventos"}`);

  /* ---------------- dibujos 3D de los premios ----------------
     Volumenes de verdad (CSS 3D: seis caras por caja, sin three.js ni
     imagenes), genericos y sin marcas. Los usa la portada y la pagina
     del sorteo; en el panel se elige cual en "Dibujo del premio". */
  G.PREMIOS = [
    { v: "", t: "Trofeo" },
    { v: "ps5", t: "Consola de videojuegos" },
    { v: "tv", t: "TV Smart" },
    { v: "dron", t: "Dron" },
    { v: "laptop", t: "Laptop" },
    { v: "iphone", t: "iPhone" },
    { v: "efectivo", t: "Dinero en efectivo" }
  ];
  const CARAS = ["f", "b", "l", "r", "t", "u"]; // frente, dorso, izquierda, derecha, techo, piso
  const caja = (cls, w, h, d, dentro = {}) =>
    `<div class="pz-caja ${cls}" style="--w:${w}em;--h:${h}em;--d:${d}em">${CARAS.map(k => `<i class="pz-c pz-${k}">${dentro[k] || ""}</i>`).join("")}</div>`;
  const disco = cls => `<i class="pz-disco ${cls}"></i>`;

  const MODELOS = {
    // consola vertical: nucleo oscuro entre dos alas claras, peana y su mando
    ps5:
      caja("pz-ps-nucleo", 2, 6.4, 2.2, { f: `<i class="pz-led"></i>` }) +
      caja("pz-ps-ala pz-izq", 0.52, 6.9, 2.7) +
      caja("pz-ps-ala pz-der", 0.52, 6.9, 2.7) +
      caja("pz-ps-peana", 3, 0.26, 2.4) +
      caja("pz-ps-mando", 2.9, .95, 1.3, { t: `<i class="pz-pad"></i><i class="pz-cruz"></i><i class="pz-abxy"></i><i class="pz-stick pz-a"></i><i class="pz-stick pz-b"></i>` }),
    // televisor plano con cuello y base
    tv:
      caja("pz-tv-marco", 8.6, 5.1, 0.34) +
      caja("pz-tv-pantalla", 8.1, 4.6, 0.06, { f: `<i class="pz-brillo"></i>` }) +
      caja("pz-tv-cuello", 0.9, 1.1, 0.5) +
      caja("pz-tv-base", 4.2, 0.22, 1.5),
    // dron: cuerpo con camara, dos brazos cruzados, cuatro helices y patas
    dron:
      caja("pz-dr-brazo pz-a1", 7.6, 0.18, 0.4) +
      caja("pz-dr-brazo pz-a2", 7.6, 0.18, 0.4) +
      caja("pz-dr-cuerpo", 2.8, 1, 2.1, { f: `<i class="pz-lente"></i>`, t: `<i class="pz-brillo"></i>` }) +
      caja("pz-dr-pata pz-izq", 0.16, 0.9, 0.16) +
      caja("pz-dr-pata pz-der", 0.16, 0.9, 0.16) +
      [1, 2, 3, 4].map(n => `<div class="pz-rotor pz-r${n}">${disco("pz-motor")}${disco("pz-helice")}</div>`).join(""),
    // laptop abierta: tapa inclinada sobre la bisagra y base con teclado
    laptop:
      caja("pz-lap-tapa", 7.4, 4.7, 0.22, { f: `<i class="pz-brillo"></i>` }) +
      caja("pz-lap-base", 7.4, 0.36, 5, { t: `<i class="pz-teclado"></i><i class="pz-trackpad"></i>` }),
    // telefono de cantos pulidos: pantalla con isla y modulo de camaras atras
    iphone:
      caja("pz-ip-cuerpo pz-redonda", 3.3, 6.7, 0.46, { f: `<i class="pz-isla"></i><i class="pz-brillo"></i>` }) +
      caja("pz-ip-camaras pz-redonda", 1.45, 1.45, 0.12, { b: `<i class="pz-ojo pz-o1"></i><i class="pz-ojo pz-o2"></i><i class="pz-ojo pz-o3"></i>` }),
    // fajo de billetes con su faja y tres monedas
    efectivo:
      [0, 1, 2, 3, 4, 5].map(n => caja(`pz-bi pz-bi${n}`, 5.4, 0.16, 2.5)).join("") +
      caja("pz-faja", 1.3, 1.25, 2.72, { f: `<b class="pz-soles">S/</b>` }) +
      [1, 2, 3].map(n => `<div class="pz-moneda pz-m${n}">${disco("pz-cara")}</div>`).join("")
  };

  /* dibujo del premio: el modelo 3D que corresponda; si no, el trofeo de siempre */
  G.premio = (tipo, cls = "") => MODELOS[tipo]
    ? `<div class="premio-arte pz3d pz3d-${tipo} ${cls}" aria-hidden="true"><div class="pz3d-in">${MODELOS[tipo]}</div></div>`
    : `<div class="premio-arte evento-ico ${cls}" aria-hidden="true">${ico("trophy")}</div>`;

  G.pintarEventos = cont => {
    const lista = G.proximos();
    // sin eventos se vacía solo este bloque: la sección también tiene a los cumpleañeros
    cont.hidden = !lista.length;
    if (!lista.length) { cont.innerHTML = ""; return; }
    const ev = lista[0];
    cont.innerHTML = `
      <div class="evento rv">
        <div class="evento-info">
          <p class="ceja">Próximo evento</p>
          <h2 class="titulo evento-titulo">${esc(ev.t)}</h2>
          <p class="evento-fecha">${ico("calendar")}<span>${G.fechaTexto(ev)}${ev.lugar ? ` · ${esc(ev.lugar)}` : ""}</span></p>
          ${ev.d ? `<p class="bajada">${esc(ev.d)}</p>` : ""}
          ${G.htmlCuenta(ev, "cuenta-grande")}
          <div class="evento-acciones">
            ${ev.pagina ? `<a class="btn btn-rojo" href="${esc(ev.pagina)}" target="_blank" rel="noopener">${ico("ticket")}<span>Ver sorteo</span>${ico("external")}</a>` : ""}
            <button class="btn ${ev.pagina ? "btn-suave" : "btn-rojo"}" data-ics="${esc(ev.id)}">${ico("calendar")}<span>Agregar a mi calendario</span></button>
            <a class="btn btn-fantasma" href="${enlaceWhatsApp(ev)}" target="_blank" rel="noopener">${ico("msg")}<span>Compartir por WhatsApp</span></a>
          </div>
        </div>
        <div class="evento-arte">${G.premio(ev.premio)}<span class="evento-sello" aria-hidden="true">${esc(ev.corto || "Evento")}</span></div>
      </div>
      </div>`;
    cont.onclick = e => {
      const b = e.target.closest("[data-ics]");
      if (!b) return;
      const x = G.lista().find(o => o.id === b.dataset.ics);
      if (x) { U.descargar(`${x.id}.ics`, ics(x), "text/calendar"); LO.toast("Evento listo para tu calendario"); }
    };
  };

  G.htmlPanel = () => {
    const ev = G.proximo();
    if (!ev) return "";
    return `<div class="evento-panel"><h3 class="sub-tarjeta">${ico("gift")} ${esc(ev.t)}</h3><p class="mini">${G.fechaTexto(ev)}</p>${G.htmlCuenta(ev, "cuenta-mini")}</div>`;
  };

  /* ---------------- cumpleañeros del mes ---------------- */
  // La lista pública (activos, sin celulares) la publica el panel en la nube (publico/web);
  // se lee sin iniciar sesión con la API REST de Firestore. Si no responde, se usa la del código.
  G.publicos = null; G.plantel = null;
  const valor = v => v == null ? null : "stringValue" in v ? v.stringValue : "integerValue" in v ? +v.integerValue : "doubleValue" in v ? v.doubleValue
    : "booleanValue" in v ? v.booleanValue : "mapValue" in v ? Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, valor(x)]))
    : "arrayValue" in v ? (v.arrayValue.values || []).map(valor) : null;
  // lee un documento de lectura libre (publico/…, tickets/…) sin sesión; null si no existe o no hay red
  G.leerPublico = id => G.leerDoc("publico/" + id);
  G.leerDoc = ruta => G.leerDocEstricto(ruta).catch(() => null);
  // igual, pero distingue "no existe" (null) de un error de red o de permisos (lanza): la consulta por DNI lo necesita
  G.leerDocEstricto = async ruta => {
    const f = LO.FIREBASE;
    const r = await fetch(`https://firestore.googleapis.com/v1/projects/${f.projectId}/databases/(default)/documents/${ruta}?key=${f.apiKey}`, { cache: "no-store" });
    if (r.status === 404) return null;
    if (!r.ok) { const e = new Error("HTTP " + r.status); e.status = r.status; throw e; }
    const j = await r.json();
    return Object.fromEntries(Object.entries(j.fields || {}).map(([k, x]) => [k, valor(x)]));
  };
  G.cargarPublicos = async () => {
    try {
      const doc = await G.leerPublico("web");
      if (!doc) return false;
      const lista = doc.cumples;
      if (!Array.isArray(lista)) return false;
      G.publicos = lista.map(x => ({ ...x, activo: true }));
      // todos los activos (con o sin cumpleaños) para la sección "Asociados activos"
      G.plantel = Array.isArray(doc.plantel) ? doc.plantel : null;
      return true;
    } catch { return false; }
  };
  const fuente = () => G.publicos || Store.activos();
  G.cumplesDelMes = ym => {
    const m = +ym.slice(5, 7);
    return fuente().map(a => ({ a, md: U.cumpleMD(a.cumple) })).filter(x => x.md && x.md[0] === m).sort((x, y) => x.md[1] - y.md[1] || x.a.nombre.localeCompare(y.a.nombre, "es"));
  };
  let mesVista = null;
  G.pintarCumples = cont => {
    const actual = U.mesActual();
    const ym = mesVista || actual;
    const [y, m] = ym.split("-").map(Number);
    const hoy = U.parse(U.hoy());
    const lista = G.cumplesDelMes(ym);
    const nombreMes = U.MESES[m - 1];
    const estado = md => {
      let d = new Date(y, md[0] - 1, md[1]);
      if (ym === actual) {
        const dif = U.diasEntre(U.hoy(), U.toISO(d));
        return dif === 0 ? { c: "hoy", t: "¡Hoy!" } : dif < 0 ? { c: "paso", t: "Ya celebró" } : { c: "pronto", t: dif === 1 ? "Mañana" : `En ${dif} días` };
      }
      if (d < hoy) d = new Date(y + 1, md[0] - 1, md[1]);
      const dif = U.diasEntre(U.hoy(), U.toISO(d));
      return { c: "pronto", t: `En ${dif} días` };
    };
    const hoyLista = ym === actual ? lista.filter(x => estado(x.md).c === "hoy") : [];
    const lun = LO.Asis.ultimoDiaSemana(ym, 1), vie = LO.Asis.ultimoDiaSemana(ym, 5);
    cont.innerHTML = `
      <div class="cumples-cab">
        <div>
          <p class="ceja">${ym === actual ? "Este mes" : "Otros meses"}</p>
          <h2 class="titulo">Cumpleañeros de <span class="rojo">${nombreMes}</span></h2>
          <p class="bajada">${lista.length ? `${lista.length} ${lista.length === 1 ? "asociado activo cumple" : "asociados activos cumplen"} años en ${nombreMes}.` : `Ningún asociado activo cumple años en ${nombreMes}.`} El homenaje es el último lunes (${U.parse(lun).getDate()}) o el último viernes (${U.parse(vie).getDate()}) del mes, para quienes cumplen el requisito de tres partidos previos.</p>
        </div>
        <div class="sel-mes-pub" role="group" aria-label="Cambiar de mes">
          <button class="btn-icono" data-mes="-1" aria-label="Mes anterior">${ico("chevL")}</button>
          <b>${U.cap(nombreMes)}</b>
          <button class="btn-icono" data-mes="1" aria-label="Mes siguiente">${ico("chevR")}</button>
          ${ym !== actual ? `<button class="btn btn-sm btn-suave" data-mes="0">Este mes</button>` : ""}
        </div>
      </div>
      ${hoyLista.length ? `<div class="cumple-hoy rv in">${ico("cake")}<p><b>¡Feliz cumpleaños, ${hoyLista.map(x => esc(U.primerNombre(x.a.nombre))).join(" y ")}!</b> Hoy es su día: todo La Oficina FC le saluda.</p></div>` : ""}
      ${lista.length ? `<div class="cumples-grid">${lista.map((x, i) => {
        const e = estado(x.md);
        return `<article class="cumple-carta est-${e.c} rv" style="--d:${(i % 6) * 60}ms">
          <div class="cc-dia"><b>${x.md[1]}</b><span>${U.MESES[x.md[0] - 1].slice(0, 3)}</span></div>
          <div class="cc-info"><h3>${esc(x.a.nombre)}</h3><p>${x.a.apodo ? `"${esc(x.a.apodo)}"` : esc(x.a.cargo || "Asociado")}</p><span class="cc-estado">${e.c === "hoy" ? ico("cake") : ""}${e.t}</span></div>
          ${x.a.dorsal ? `<span class="cc-dorsal" title="Dorsal">${esc(x.a.dorsal)}</span>` : ""}
        </article>`;
      }).join("")}</div>` : `<div class="vacio cumples-vacio">${ico("cake")}<p>Sin cumpleaños de asociados activos en ${nombreMes}.</p><button class="btn btn-suave btn-sm" data-mes="1">Ver los de ${U.MESES[m % 12]} ${ico("chevR")}</button></div>`}`;
    // las tarjetas recién pintadas aparecen sin esperar al scroll si la sección ya está a la vista
    requestAnimationFrame(() => U.$$(".cumple-carta.rv", cont).forEach(el => { const r = el.getBoundingClientRect(); if (r.top < innerHeight) el.classList.add("in"); else G.observar && G.observar(el); }));
    cont.onclick = e => {
      const b = e.target.closest("[data-mes]");
      if (!b) return;
      const k = +b.dataset.mes;
      mesVista = k === 0 ? null : U.mesMover(ym, k);
      if (mesVista === actual) mesVista = null;
      G.pintarCumples(cont);
    };
  };
})();
