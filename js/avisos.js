/* =========================================================
   Recordatorios de pichangas (solo administradores): lunes y
   viernes automáticos y pichangas especiales, por WhatsApp y
   correo, a los asociados ACTIVOS. El panel solo configura:
   los mensajes los envía el servicio del VPS, que lee avisos/
   en la nube. Textos, fechas y afiche: js/avisos-comun.js.
   ========================================================= */
(function () {
  const { U, Store, Auth } = LO, C = LO.AvisosComun;
  const ico = LO.ico, esc = U.esc;
  const A = LO.Avisos = {};

  /* ---------------- datos ---------------- */
  const docs = () => (LO.Nube && LO.Nube.avisos) || new Map();
  const cfg = () => C.completar(docs().get("config"));
  const estado = () => docs().get("estado") || {};
  const especiales = () => [...docs()].filter(([id]) => id.startsWith("p-")).map(([id, d]) => ({ ...d, id }));
  const historial = () => [...docs()].filter(([id]) => id.startsWith("h-")).map(([, d]) => d).sort((a, b) => String(b.inicio).localeCompare(String(a.inicio)));
  const gente = () => C.destinatarios(Store.data.asociados);
  const cuantos = (canales, g = gente()) => ({ wa: canales.wa ? g.filter(p => p.cel).length : 0, correo: canales.correo ? g.filter(p => p.correo).length : 0 });
  const vivo = () => Date.now() - (estado().latido || 0) < 12 * 60000;
  const conectado = canal => vivo() && (estado()[canal] || {}).e === "conectado";
  const guardar = (id, datos) => LO.Nube.avisoGuardar(id, datos).catch(e => { LO.toast(e.code === "permission-denied" ? "Tu cuenta no tiene permiso para ese cambio" : "No se pudo guardar: revisa tu conexión", "error"); throw e; });
  const orden = (accion, datos = {}) => guardar("o-" + U.uid(), { accion, ...datos });
  const anotar = t => { Store.registrar("Recordatorios: " + t); Store.guardar(true); };
  const verNumero = n => String(n || "").replace(/^51(\d{3})(\d{3})(\d{3})$/, "+51 $1 $2 $3");
  const cantidades = n => [n.wa && `${n.wa} por WhatsApp`, n.correo && `${n.correo} por correo`].filter(Boolean).join(" · ") || "sin destinatarios";
  const hora = t => C.hora12(t).replace(/ /g, "\u00a0"); // "8:00 p. m." nunca se parte en dos líneas
  const horaGrande = t => { const [h, ...m] = C.hora12(t).split(" "); return `${h}<small>${m.join("\u00a0")}</small>`; };
  // respecto del partido: "ese mismo día", "el día anterior" o la fecha completa
  const sale = (m, f) => { const d = C.entre(m.slice(0, 10), f), hoy = C.entre(C.ahora().slice(0, 10), m.slice(0, 10)); return hoy === 0 || hoy === 1 || d > 1 ? momento(m) : `${d === 0 ? "ese mismo día" : "el día anterior"} a las ${hora(m.slice(11))}`; };
  const lugarHora = a => `${hora(a.hora)}${a.cancha ? ` · ${esc(a.cancha)}` : ""}`;
  const momento = m => { const f = m.slice(0, 10), d = C.entre(C.ahora().slice(0, 10), f); return `${d === 0 ? "hoy" : d === 1 ? "mañana" : d === -1 ? "ayer" : `el ${C.fechaLarga(f)}`} a las ${hora(m.slice(11))}`; };

  // habituales de las próximas dos semanas + especiales, con su situación
  function agenda() {
    const c = cfg(), ahora = C.ahora(), esp = especiales();
    const situacion = a => {
      const h = docs().get("h-" + a.clave);
      if (h) return h.estado === "enviando" ? "enviando" : h.estado === "esperando" ? "esperando" : "enviado";
      if (!a.habitual) return "programado";
      if (a.saltado) return a.saltado;
      if (!c.activo) return "pausa";
      return a.envio <= ahora && a.envio < c.desde ? "paso" : "programado";
    };
    return [...C.proximos(c, esp, ahora, 14), ...esp.filter(e => ["programada", "enviada"].includes(e.estado)).map(C.especial).filter(a => C.limite(a) > ahora)]
      .map(a => ({ ...a, sit: situacion(a) })).sort((x, y) => C.limite(x).localeCompare(C.limite(y)));
  }
  const SIT = { programado: ["Programado", "ok"], enviando: ["Enviando", "info"], esperando: ["Esperando conexión", "warn"], enviado: ["Enviado", "ok"], omitido: ["No se envía", ""], especial: ["Reemplazado", ""], pausa: ["En pausa", ""], paso: ["Ya pasó la hora de envío", "warn"] };
  const chip = (t, c) => `<span class="av-chip ${c ? "c-" + c : ""}">${t}</span>`;

  /* ---------------- vista previa: lo mismo que se envía ---------------- */
  const paraVer = () => { const u = Auth.usuario(); return gente().find(p => u && p.id === u.asociadoId) || gente()[0] || { nombre: "Asociado" }; };
  const formato = t => esc(t).replace(/\*([^*\n]+)\*/g, "<b>$1</b>").replace(/(^|\n)_([^_\n]+)_/g, "$1<i>$2</i>").replace(/\n/g, "<br>");
  const htmlMensaje = a => {
    const hoy = a.envio.slice(0, 10), n = paraVer().nombre;
    return `<div class="av-ver">
      <div class="seg" role="tablist"><button type="button" class="on" data-ver="wa">${ico("whatsapp")} WhatsApp</button><button type="button" data-ver="correo">${ico("mail")} Correo</button></div>
      <div data-hoja="wa" class="av-chat"><div class="av-globo">${C.afiche(a, hoy)}<p>${formato(C.whatsapp(a, n, hoy))}</p></div></div>
      <div data-hoja="correo" hidden><p class="av-asunto"><small>Asunto</small>${esc(C.asunto(a, hoy))}</p><iframe class="av-correo" title="Vista previa del correo" sandbox="" srcdoc="${esc(C.correoHtml(a, n, hoy, new URL("./", document.baseURI).href))}"></iframe></div>
    </div>`;
  };
  const alVer = m => m.addEventListener("click", e => {
    const b = e.target.closest("[data-ver]"); if (!b) return;
    m.querySelectorAll("[data-ver]").forEach(x => x.classList.toggle("on", x === b));
    m.querySelectorAll("[data-hoja]").forEach(x => { x.hidden = x.dataset.hoja !== b.dataset.ver; });
  });
  const verMensaje = a => LO.modal({ titulo: "Así les llega", ancho: "modal-ancho", html: htmlMensaje(a), alAbrir: alVer, acciones: [{ t: "Cerrar", v: null, clase: "btn-suave" }] });

  /* ---------------- prueba a un solo asociado ---------------- */
  const RES = { ok: "enviado", sin_dato: "sin dato en su ficha", desconectado: "sin conectar", sin_whatsapp: "ese número no tiene WhatsApp", no_activo: "no está activo", dudoso: "sin confirmar", rechazado: "dirección rechazada", error: "falló el envío" };
  let esperaPrueba = null;
  async function enviarPrueba(a) {
    if (!conectado("wa") && !conectado("correo")) return LO.toast("Primero conecta WhatsApp o Gmail", "error");
    const g = gente(), yo = paraVer();
    const id = await LO.modal({
      titulo: "Enviar una prueba",
      html: `<p class="texto-modal">Le llega solo a la persona que elijas, por los canales conectados. No cuenta como recordatorio enviado.</p>
        <label class="campo"><span>¿A quién?</span><select name="quien">${g.map(p => `<option value="${p.id}" ${p.id === yo.id ? "selected" : ""}>${esc(p.nombre)}</option>`).join("")}</select></label>`,
      acciones: [{ t: "Cancelar", v: null, clase: "btn-suave" }, { t: `${ico("enviar")}<span>Enviar prueba</span>`, v: m => m.querySelector("[name=quien]").value }]
    });
    if (!id) return;
    const { sit, saltado, ...aviso } = a, pid = U.uid();
    esperaPrueba = pid;
    try { await orden("prueba", { id: pid, asociado: id, aviso }); } catch { return; }
    LO.toast("Enviando la prueba…");
    setTimeout(() => { if (esperaPrueba === pid) { esperaPrueba = null; LO.toast("El servicio de envíos no respondió", "error"); } }, 100000);
  }

  /* ---------------- vincular WhatsApp con el QR ---------------- */
  let pintarQR = null;
  async function vincular() {
    if (!vivo()) return LO.toast("El servicio de envíos no responde en este momento", "error");
    let pedido = Date.now(), listo = false;
    const pedir = () => { pedido = Date.now(); orden("vincular").catch(() => {}); };
    pedir();
    await LO.modal({
      titulo: "Vincular WhatsApp",
      html: `<div class="av-qr"><div class="av-qr-marco" aria-live="polite"></div>
        <div><p class="av-qr-num">${ico("phone")}<span>Hazlo desde el celular del club<b>${verNumero(estado().esperado)}</b></span></p>
        <ol class="av-pasos"><li>Abre <b>WhatsApp</b> en ese celular.</li><li>Entra a <b>Dispositivos vinculados</b> desde el menú o Configuración.</li><li>Toca <b>Vincular un dispositivo</b> y apunta la cámara a este código.</li></ol>
        <p class="mini">El código cambia solo cada pocos segundos. Solo se acepta ese número: si se escanea con otro, se rechaza.</p></div></div>`,
      ancho: "modal-ancho",
      alAbrir: (m, cerrar) => {
        const marco = m.querySelector(".av-qr-marco");
        m.addEventListener("click", e => { if (e.target.closest("[data-otro-qr]")) { pedir(); pintarQR(); } });
        pintarQR = () => {
          const w = estado().wa || {};
          if (w.e === "conectado") {
            if (listo) return; listo = true;
            marco.innerHTML = `<div class="av-qr-ok">${ico("check")}<b>Vinculado</b></div>`; anotar("vinculó el WhatsApp del club"); setTimeout(() => cerrar(true), 1600); return;
          }
          if (w.e === "qr" && w.qr) { let i = marco.querySelector("img"); if (!i) { marco.innerHTML = `<img alt="Código QR para vincular WhatsApp">`; i = marco.firstChild; } if (/^data:image\/png;base64,/.test(w.qr)) i.src = w.qr; return; }
          if (w.e === "desvinculado" && w.error && Date.now() - pedido > 2500) { marco.innerHTML = `<div class="av-qr-mal">${ico("alert")}<p>${esc(w.error)}</p><button class="btn btn-rojo btn-sm" data-otro-qr>${ico("refresh")}<span>Generar otro código</span></button></div>`; return; }
          marco.innerHTML = `<div class="av-qr-carga"><i></i><span>Generando el código…</span></div>`;
        };
        pintarQR();
      },
      acciones: [{ t: "Cerrar", v: null, clase: "btn-suave" }]
    });
    pintarQR = null;
    if (!listo) orden("cancelar").catch(() => {});
  }
  async function desvincular() {
    if (!(await LO.confirmar("Desvincular WhatsApp", "Los recordatorios dejarán de salir por WhatsApp hasta que vuelvas a vincular el número con el QR.", "Desvincular"))) return;
    await orden("desvincular"); anotar("desvinculó el WhatsApp del club"); LO.toast("Desvinculando…");
  }

  /* ---------------- conectar Gmail ---------------- */
  // la contraseña se cifra aquí con la llave pública del servicio: en la nube nunca queda legible
  async function cifrar(texto) {
    const der = Uint8Array.from(atob(estado().llave), c => c.charCodeAt(0));
    const k = await crypto.subtle.importKey("spki", der, { name: "RSA-OAEP", hash: "SHA-256" }, false, ["encrypt"]);
    return btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.encrypt({ name: "RSA-OAEP" }, k, new TextEncoder().encode(texto)))));
  }
  let esperaCorreo = false;
  async function conectarCorreo() {
    if (!vivo() || !estado().llave) return LO.toast("El servicio de envíos no responde en este momento", "error");
    const r = await LO.modal({
      titulo: "Conectar Gmail",
      html: `<ol class="av-pasos"><li>Entra a la cuenta de Google del club y activa la <b>verificación en dos pasos</b>, si aún no la tiene.</li>
          <li>Abre <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noopener">Contraseñas de aplicaciones ${ico("external")}</a> y crea una con el nombre "Recordatorios".</li>
          <li>Google muestra 16 letras. Pégalas aquí.</li></ol>
        <form class="form" onsubmit="return false">
          <label class="campo"><span>Correo que envía</span><input name="correo" type="email" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc((estado().correo || {}).cuenta || LO.CONTACTO.correo)}"></label>
          <label class="campo"><span>Contraseña de aplicación</span><input name="clave" type="password" autocomplete="off" placeholder="16 letras"></label></form>
        <p class="aviso-nube av-nota">${ico("shield")}<span>No es la clave normal de Gmail. Viaja cifrada y solo la guarda el servidor de envíos. Puedes anularla en Google cuando quieras.</span></p>`,
      acciones: [{ t: "Cancelar", v: null, clase: "btn-suave" }, {
        t: "Conectar",
        antes: m => {
          if (!C.correo(m.querySelector("[name=correo]").value)) { LO.toast("Revisa el correo", "error"); return false; }
          if (!/^[a-z]{16}$/i.test(m.querySelector("[name=clave]").value.replace(/\s+/g, ""))) { LO.toast("La contraseña de aplicación tiene 16 letras", "error"); return false; }
        },
        v: m => ({ correo: C.correo(m.querySelector("[name=correo]").value), clave: m.querySelector("[name=clave]").value.replace(/\s+/g, "") })
      }]
    });
    if (!r) return;
    try { await orden("correo", { correo: r.correo, clave: await cifrar(r.clave) }); } catch { return; }
    esperaCorreo = true; anotar("conectó el correo de envío"); LO.toast("Probando la conexión con Gmail…");
  }
  async function quitarCorreo() {
    if (!(await LO.confirmar("Quitar Gmail", "Los recordatorios dejarán de salir por correo y se borrará la contraseña guardada en el servidor.", "Quitar"))) return;
    await orden("quitar-correo"); anotar("quitó el correo de envío");
  }

  /* ---------------- lunes y viernes ---------------- */
  const canchas = () => [...new Set([...Object.values(cfg().dias).map(d => d.cancha), ...especiales().map(e => e.cancha), LO.CLUB.estadio].filter(Boolean))];
  const listaCanchas = () => `<datalist id="av-canchas">${canchas().map(c => `<option value="${esc(c)}">`).join("")}</datalist>`;
  async function editarDia(k) {
    const d = cfg().dias[k], nombre = C.DIAS[k], otro = k === "1" ? "5" : "1";
    const r = await LO.modal({
      titulo: `Pichanga del ${nombre}`,
      html: `<form class="form-grid" onsubmit="return false">
        <label class="campo"><span>Hora del partido</span><input name="hora" type="time" required value="${esc(d.hora)}"></label>
        <label class="campo"><span>Cancha</span><input name="cancha" list="av-canchas" maxlength="70" value="${esc(d.cancha)}" placeholder="Nombre o dirección"></label>
        <label class="campo"><span>El recordatorio sale</span><select name="cuando"><option value="mismo" ${d.cuando !== "antes" ? "selected" : ""}>El mismo ${nombre}</option><option value="antes" ${d.cuando === "antes" ? "selected" : ""}>El día anterior</option></select></label>
        <label class="campo"><span>A las</span><input name="envio" type="time" required value="${esc(d.envio)}"></label>
        <label class="check col-2"><input type="checkbox" name="ambos"><span>Usar lo mismo para el ${C.DIAS[otro]}</span></label>
        ${listaCanchas()}</form>`,
      acciones: [{ t: "Cancelar", v: null, clase: "btn-suave" }, {
        t: "Guardar",
        antes: m => {
          const g = n => m.querySelector(`[name=${n}]`).value;
          if (!g("hora") || !g("envio")) { LO.toast("Completa la hora del partido y la del recordatorio", "error"); return false; }
          if (g("cuando") === "mismo" && g("envio") >= g("hora")) { LO.toast("El recordatorio debe salir antes del partido", "error"); return false; }
        },
        v: m => { const g = n => m.querySelector(`[name=${n}]`); return { hora: g("hora").value, cancha: U.nombreDe(g("cancha").value), cuando: g("cuando").value, envio: g("envio").value, ambos: g("ambos").checked }; }
      }]
    });
    if (!r) return;
    const { ambos, ...dia } = r, dias = { [k]: { ...dia, on: true } };
    if (ambos) dias[otro] = { ...dia, on: cfg().dias[otro].on };
    await guardar("config", { dias, desde: C.ahora() });
    anotar(`pichanga del ${ambos ? "lunes y viernes" : nombre}, ${C.hora12(r.hora)}`); LO.toast("Guardado");
  }
  async function activar(si) {
    const c = cfg();
    if (si && !Object.values(c.dias).some(d => d.on && d.hora)) { LO.toast("Primero indica a qué hora se juega", "error"); return editarDia("1"); }
    if (si) {
      const n = cuantos(c.canales), a = C.proximos(c, especiales(), C.ahora(), 9).find(x => !x.saltado && x.envio > C.ahora());
      if (!(await LO.confirmar("Activar los recordatorios", `Desde ahora saldrán solos cada lunes y viernes a los asociados activos (${cantidades(n)}).${a ? ` El primero sale ${momento(a.envio)}.` : ""}`, "Activar"))) return;
    }
    await guardar("config", { activo: si, desde: C.ahora() });
    anotar(si ? "activó los de lunes y viernes" : "puso en pausa los de lunes y viernes"); LO.toast(si ? "Recordatorios activados" : "Recordatorios en pausa");
  }
  async function usarCanal(k, on) { await guardar("config", { canales: { [k]: on } }); anotar(`${on ? "encendió" : "apagó"} ${k === "wa" ? "WhatsApp" : "el correo"} en lunes y viernes`); }
  async function omitir(fecha, si) {
    const hoy = C.ahora().slice(0, 10), s = cfg().saltar.filter(f => f >= hoy && f !== fecha);
    if (si && !(await LO.confirmar("No enviar esta vez", `El ${C.fechaLarga(fecha)} no saldrá recordatorio. Las demás fechas siguen igual.`, "No enviar"))) return;
    await guardar("config", { saltar: si ? [...s, fecha] : s });
    anotar(`${si ? "omitió" : "repuso"} el del ${C.fechaLarga(fecha)}`);
  }

  /* ---------------- pichanga especial ---------------- */
  async function especial(e) {
    const nuevo = !e;
    let f = e ? { ...e, ya: false } : { tipo: "recreativo", fecha: "", hora: "", cancha: "", detalle: "", canales: { wa: true, correo: true }, envio: "", ya: true, reemplaza: true };
    for (;;) {
      const r = await LO.modal({
        titulo: nuevo ? "Nueva pichanga" : "Editar pichanga", ancho: "modal-ancho",
        html: `<form class="form-grid" onsubmit="return false">
          <div class="campo col-2"><span>Qué se juega</span><div class="av-tipos">${Object.entries(C.TIPOS).map(([k, t]) => `<label class="opcion"><input type="radio" name="tipo" value="${k}" ${f.tipo === k ? "checked" : ""}><span><b>${t.t}</b><small>${t.sub}</small></span></label>`).join("")}</div></div>
          <label class="campo"><span>Fecha</span><input name="fecha" type="date" min="${C.ahora().slice(0, 10)}" value="${esc(f.fecha)}"></label>
          <label class="campo"><span>Hora</span><input name="hora" type="time" value="${esc(f.hora)}"></label>
          <label class="campo col-2"><span>Cancha</span><input name="cancha" list="av-canchas" maxlength="70" value="${esc(f.cancha)}" placeholder="Nombre o dirección"></label>
          <label class="campo col-2"><span>Detalle (opcional)</span><input name="detalle" maxlength="140" value="${esc(f.detalle)}" placeholder="Rival, cuota, color de camiseta…"></label>
          <label class="check col-2 av-reemplaza" hidden><input type="checkbox" name="reemplaza" ${f.reemplaza ? "checked" : ""}><span>Ese día ya hay recordatorio habitual: enviar solo este</span></label>
          <div class="campo col-2"><span>Cuándo se avisa</span><div class="av-dos"><label class="opcion"><input type="radio" name="ya" value="1" ${f.ya ? "checked" : ""}><span><b>Ahora mismo</b><small>Sale apenas confirmes</small></span></label><label class="opcion"><input type="radio" name="ya" value="" ${f.ya ? "" : "checked"}><span><b>Programar</b><small>Eliges día y hora</small></span></label></div></div>
          <label class="campo av-prog"><span>Se envía el</span><input name="ed" type="date" min="${C.ahora().slice(0, 10)}" value="${esc(f.envio.slice(0, 10))}"></label>
          <label class="campo av-prog"><span>A las</span><input name="eh" type="time" value="${esc(f.envio.slice(11) || "09:00")}"></label>
          <div class="campo col-2"><span>Por dónde</span><div class="av-checks"><label class="check"><input type="checkbox" name="wa" ${f.canales.wa ? "checked" : ""}><span>WhatsApp</span></label><label class="check"><input type="checkbox" name="correo" ${f.canales.correo ? "checked" : ""}><span>Correo</span></label></div></div>
          ${listaCanchas()}</form>`,
        alAbrir: m => {
          const g = n => m.querySelector(`[name=${n}]`);
          const ver = () => {
            const ya = m.querySelector("[name=ya]:checked").value; m.querySelectorAll(".av-prog").forEach(x => { x.hidden = !!ya; });
            const fe = g("fecha").value; m.querySelector(".av-reemplaza").hidden = !(fe && C.habitual(cfg(), fe));
            if (!ya && fe && !g("ed").value) g("ed").value = fe;
          };
          m.addEventListener("change", ver); ver();
        },
        acciones: [{ t: "Cancelar", v: null, clase: "btn-suave" }, {
          t: "Revisar",
          antes: m => {
            const x = leer(m), ahora = C.ahora(), mal = t => { LO.toast(t, "error"); return false; };
            if (!x.fecha || !x.hora) return mal("Indica la fecha y la hora");
            if (`${x.fecha}T${x.hora}` <= ahora) return mal("Esa fecha y hora ya pasaron");
            if (!x.canales.wa && !x.canales.correo) return mal("Elige al menos un canal");
            if (!x.ya && x.envio.length < 16) return mal("Indica cuándo se envía");
            if (!x.ya && x.envio <= ahora) return mal("La hora de envío ya pasó: elige \"Ahora mismo\"");
            if (!x.ya && x.envio >= `${x.fecha}T${x.hora}`) return mal("El aviso debe salir antes del partido");
          },
          v: leer
        }]
      });
      if (!r) return;
      f = { ...f, ...r, envio: r.ya ? C.ahora() : r.envio };
      const n = cuantos(f.canales), faltan = ["wa", "correo"].filter(k => f.canales[k] && !conectado(k)).map(k => k === "wa" ? "WhatsApp" : "Gmail");
      const ok = await LO.modal({
        titulo: "Revisa antes de enviar", ancho: "modal-ancho",
        html: `<p class="av-resumen">${ico("users")}<span><b>${gente().length} asociados activos</b>${cantidades(n)}. ${r.ya ? "Sale ahora mismo." : `Sale ${momento(f.envio)}.`}</span></p>
          ${faltan.length ? `<p class="av-alerta">${ico("alert")}<span>${faltan.join(" y ")} no ${faltan.length > 1 ? "están conectados" : "está conectado"}. Por ahí saldrá cuando lo conectes, siempre que sea antes del partido.</span></p>` : ""}${htmlMensaje(C.especial({ ...f, id: "" }))}`,
        alAbrir: alVer,
        acciones: [{ t: "Volver", v: false, clase: "btn-suave" }, { t: `${ico("enviar")}<span>${r.ya ? "Enviar ahora" : "Programar"}</span>`, v: true }]
      });
      if (ok === null) return;
      if (!ok) continue;
      const id = e ? e.id : "p-" + U.uid(), hab = !!C.habitual(cfg(), f.fecha);
      if (e && docs().get("h-" + id)) return LO.toast("Ese aviso ya empezó a enviarse", "error");
      const u = Auth.usuario();
      await guardar(id, { clase: "pichanga", tipo: f.tipo, fecha: f.fecha, hora: f.hora, cancha: f.cancha, detalle: f.detalle, canales: f.canales, envio: r.ya ? C.ahora() : f.envio, reemplaza: hab && !!f.reemplaza, estado: "programada", por: u ? u.usuario : "" });
      anotar(`${nuevo ? "creó" : "editó"} ${C.TIPOS[f.tipo].t.toLowerCase()} del ${C.fechaLarga(f.fecha)}`);
      return LO.toast(r.ya ? "Enviando a los asociados activos" : "Pichanga programada");
    }
  }
  const leer = m => {
    const g = n => m.querySelector(`[name=${n}]`), ya = !!m.querySelector("[name=ya]:checked").value;
    return { tipo: m.querySelector("[name=tipo]:checked").value, fecha: g("fecha").value, hora: g("hora").value, cancha: U.nombreDe(g("cancha").value), detalle: U.nombreDe(g("detalle").value), reemplaza: g("reemplaza").checked, ya, envio: `${g("ed").value}T${g("eh").value}`, canales: { wa: g("wa").checked, correo: g("correo").checked } };
  };
  async function cancelar(id) {
    const e = especiales().find(x => x.id === id); if (!e) return;
    const h = docs().get("h-" + id);
    if (!(await LO.confirmar("Cancelar el aviso", h ? "Se detiene el envío. A quienes ya les llegó no se les puede retirar." : `No se enviará el aviso del ${C.fechaLarga(e.fecha)}.`, "Cancelar aviso"))) return;
    await guardar(id, { estado: "cancelada" }); anotar(`canceló el aviso del ${C.fechaLarga(e.fecha)}`); LO.toast("Aviso cancelado");
  }

  /* ---------------- piezas de la vista ---------------- */
  const fecha = (f, clase = "") => `<div class="jc-fecha ${clase}"><span>${C.DIAS[C.dia(f)].slice(0, 3)}</span><b>${+f.slice(8)}</b><small>${C.MESES[+f.slice(5, 7) - 1].slice(0, 3)}</small></div>`;
  const llave = (nombre, on, etiqueta) => `<label class="av-llave"><input type="checkbox" role="switch" ${nombre} ${on ? "checked" : ""} aria-label="${etiqueta}"><i></i></label>`;

  function canal(k) {
    const w = estado()[k] || {}, c = cfg(), on = conectado(k), wa = k === "wa";
    const [t, cl] = !vivo() ? ["El servicio no responde", "bad"] : on ? [wa ? verNumero(w.numero) : esc(w.cuenta), "ok"]
      : ({ conectando: ["Conectando…", "warn"], qr: ["Esperando que escaneen el QR", "warn"], probando: ["Probando la conexión…", "warn"], caido: ["Sin conexión", "bad"], error: ["Hay que volver a conectarlo", "bad"] }[w.e] || [c.canales[k] ? "Sin conectar" : "No se usa", ""]);
    return `<section class="tarjeta av-canal ${c.canales[k] ? "" : "apagado"}">
      <span class="av-logo ${k}">${ico(wa ? "whatsapp" : "mail")}</span>
      <div class="av-canal-txt"><h3>${wa ? "WhatsApp" : "Gmail"}</h3><p class="av-estado ${cl ? "c-" + cl : ""}"><i></i>${t}</p>${w.error && vivo() ? `<p class="mini">${esc(w.error)}</p>` : ""}</div>
      <div class="av-canal-acc">${on || w.e === "caido" ? `<button class="btn btn-suave btn-sm" data-${wa ? "desvincular" : "quitar-correo"}>${wa ? "Desvincular" : "Quitar"}</button>` : ""}
        ${on ? "" : `<button class="btn btn-rojo btn-sm" data-${wa ? "vincular" : "gmail"} ${vivo() ? "" : "disabled"}>${ico(wa ? "qr" : "key")}<span>${wa ? (w.e === "caido" ? "Reconectar" : "Vincular con QR") : "Conectar Gmail"}</span></button>`}
        ${!on && w.e !== "caido" && c.canales[k] ? "" : llave(`data-canal="${k}"`, c.canales[k], `Enviar los de lunes y viernes por ${wa ? "WhatsApp" : "correo"}`)}</div>
    </section>`;
  }
  function dia(k) {
    const d = cfg().dias[k];
    return `<section class="tarjeta av-dia ${d.on ? "" : "apagado"}"><header><h3>${U.cap(C.DIAS[k])}</h3>${llave(`data-dia="${k}"`, d.on, `Recordatorio del ${C.DIAS[k]}`)}</header>
      ${d.hora ? `<p class="av-hora">${horaGrande(d.hora)}</p><p class="av-dato">${ico("pin")}<span>${d.cancha ? esc(d.cancha) : "Sin cancha indicada"}</span></p><p class="av-dato">${ico("campana")}<span>Avisa ${d.cuando === "antes" ? "el día anterior" : "el mismo día"} a las ${hora(d.envio)}</span></p>`
        : `<p class="av-hora vacia">Falta la hora</p><p class="av-dato"><span>Indica a qué hora y en qué cancha se juega.</span></p>`}
      <button class="btn ${d.hora ? "btn-suave" : "btn-rojo"} btn-sm" data-editar-dia="${k}">${ico("edit")}<span>${d.hora ? "Editar" : "Completar"}</span></button></section>`;
  }
  function filaAgenda(a) {
    const [t, c] = SIT[a.sit], id = esc(a.clave), libre = ["programado", "pausa", "paso"].includes(a.sit);
    return `<li class="av-fila ${["omitido", "especial"].includes(a.sit) ? "tenue" : ""}">${fecha(a.fecha, a.habitual ? "suave" : "")}
      <div class="av-fila-txt"><b>${a.habitual ? `Pichanga del ${C.DIAS[C.dia(a.fecha)]}` : C.TIPOS[a.tipo].t}</b><span>${lugarHora(a)}</span><small>${chip(t, c)}${a.sit === "programado" ? `<span>Sale ${sale(a.envio, a.fecha)}</span>` : ""}</small></div>
      <div class="av-fila-acc"><button class="btn-icono" data-ver-aviso="${id}" title="Ver el mensaje" aria-label="Ver el mensaje">${ico("eye")}</button>
        ${a.habitual ? (libre ? `<button class="btn-icono" data-omitir="${id}" title="No enviar esta vez" aria-label="No enviar esta vez">${ico("ban")}</button>` : a.sit === "omitido" ? `<button class="btn-icono" data-reponer="${id}" title="Volver a enviar" aria-label="Volver a enviar">${ico("refresh")}</button>` : "")
          : a.sit === "programado" ? `<button class="btn-icono" data-editar-esp="${id}" title="Editar" aria-label="Editar">${ico("edit")}</button><button class="btn-icono" data-cancelar="${id}" title="Cancelar" aria-label="Cancelar">${ico("x")}</button>`
          : a.sit === "enviando" || a.sit === "esperando" ? `<button class="btn-icono" data-cancelar="${id}" title="Detener" aria-label="Detener">${ico("x")}</button>` : ""}</div></li>`;
  }
  const HIST = { enviado: ["Enviado", "ok"], parcial: ["Incompleto", "warn"], no_enviado: ["No salió", "bad"], enviando: ["Enviando", "info"], esperando: ["Esperando conexión", "warn"], detenido: ["Detenido", ""] };
  const FALLA = { sin_whatsapp: "su número no tiene WhatsApp", rechazado: "su correo fue rechazado", dudoso: "envío sin confirmar", error: "falló el envío" };
  function filaHistorial(h) {
    const [t, c] = HIST[h.estado] || HIST.enviando, nom = id => { const a = Store.asociado(id); return a ? U.nombreDe(a.nombre) : "Asociado retirado"; };
    const canales = [["wa", "WhatsApp", "celular"], ["correo", "Correo", "correo"]].filter(([k]) => h[k] && h[k].usa);
    const det = canales.flatMap(([k, n, dato]) => [...h[k].fallas.map(x => `<li><b>${esc(nom(x.id))}</b><small>${n}: ${FALLA[x.e] || "no salió"}</small></li>`), ...(h[k].sin || []).map(id => `<li><b>${esc(nom(id))}</b><small>${n}: no tiene ${dato} registrado</small></li>`)]);
    const cab = `<span class="av-h-txt"><b>${U.cap(C.fechaLarga(h.fecha))}${h.habitual ? "" : ` · ${esc((C.TIPOS[h.tipo] || C.TIPOS.recreativo).t)}`}</b><small>${canales.map(([k, n]) => `${n} ${h[k].ok} de ${h[k].total}`).join(" · ")}${h.inicio.slice(0, 10) === h.fecha ? ` · ${hora(h.inicio.slice(11))}` : ` · ${momento(h.inicio)}`}</small></span>${chip(t, c)}`;
    return `<li>${det.length ? `<details data-hist="${esc(h.clave)}" ${abiertos.has(h.clave) ? "open" : ""}><summary>${cab}${ico("chevD")}</summary><ul class="av-faltan">${det.join("")}</ul></details>` : `<div class="av-h-fila">${cab}</div>`}</li>`;
  }
  const abiertos = new Set();
  document.addEventListener("toggle", e => { const k = e.target.dataset && e.target.dataset.hist; if (k) abiertos[e.target.open ? "add" : "delete"](k); }, true);

  /* ---------------- vista ---------------- */
  LO.vistas.avisos = cont => {
    if (!Auth.esAdmin()) return LO.ir("#/panel/inicio");
    const cab = `<div class="vista-cab"><div><p class="ceja">Pichangas</p><h1>Recordatorios</h1></div><div class="acciones-cab"><button class="btn btn-rojo" data-especial ${docs().size || LO.Nube.avisos ? "" : "disabled"}>${ico("plus")}<span>Nueva pichanga</span></button></div></div>`;
    if (LO.Nube.avisosError) { cont.innerHTML = `${cab}<div class="vacio">${ico("cloud")}<p>No se pudieron leer los recordatorios. Cierra sesión y vuelve a entrar.</p></div>`; return; }
    if (!LO.Nube.avisos) { cont.innerHTML = `${cab}<div class="vacio">${ico("campana")}<p>Cargando…</p></div>`; return; }
    const c = cfg(), g = gente(), n = cuantos({ wa: true, correo: true }, g), ag = agenda(), hist = historial();
    const prox = ag.find(a => ["programado", "enviando", "esperando"].includes(a.sit)) || ag.find(a => a.sit === "pausa");
    const sinHora = !Object.values(c.dias).some(d => d.on && d.hora);
    const enUso = prox ? cuantos(prox.canales, g) : { wa: 0, correo: 0 };
    const sinCel = g.filter(p => !p.cel), sinCor = g.filter(p => !p.correo);
    const falta = prox && prox.sit !== "pausa" ? ["wa", "correo"].filter(k => prox.canales[k] && !conectado(k)): [];
    const nomCanal = k => k === "wa" ? "WhatsApp" : "Gmail";
    cont.innerHTML = `<div data-avisos>${cab}
      <section class="av-hero ${c.activo ? "on" : ""}">
        ${prox ? `${fecha(prox.fecha, "grande")}<div class="av-hero-txt"><p class="ceja">${prox.sit === "enviando" ? "Enviando ahora" : prox.sit === "pausa" ? "En pausa" : "Próximo recordatorio"}</p>
          <h2>${prox.habitual ? U.cap(C.DIAS[C.dia(prox.fecha)]) : C.TIPOS[prox.tipo].t} <span class="av-h2-hora">${horaGrande(prox.hora)}</span></h2>
          <p class="av-hero-lugar">${ico("pin")}<span>${prox.cancha ? esc(prox.cancha) : "Sin cancha indicada"}</span></p>
          <p class="av-hero-sale">${prox.sit === "pausa" ? "No saldrá nada hasta que lo actives." : prox.sit === "programado" ? `Sale ${sale(prox.envio, prox.fecha)}: ${cantidades(enUso)}.` : `${cantidades(enUso)}.`}</p>
          <div class="botonera"><button class="btn btn-suave btn-sm" data-ver-aviso="${esc(prox.clave)}">${ico("eye")}<span>Ver mensaje</span></button><button class="btn btn-suave btn-sm" data-prueba="${esc(prox.clave)}">${ico("enviar")}<span>Enviar una prueba</span></button></div></div>`
        : `<div class="av-hero-txt"><p class="ceja">Lunes y viernes</p><h2>${sinHora ? "Falta la hora del partido" : "Nada programado"}</h2><p class="av-hero-sale">${sinHora ? "Indica la hora y la cancha de cada día, y los recordatorios quedan listos para activarse." : "No hay recordatorios pendientes en los próximos días."}</p>${sinHora ? `<div class="botonera"><button class="btn btn-rojo btn-sm" data-editar-dia="1">${ico("clock")}<span>Completar</span></button></div>` : ""}</div>`}
        <div class="av-general"><div><b>Lunes y viernes</b><small>${c.activo ? "Automático activado" : "En pausa"}</small></div>${llave("data-activo", c.activo, "Recordatorios automáticos de lunes y viernes")}</div>
      </section>
      ${!vivo() ? `<p class="av-alerta">${ico("alert")}<span>${estado().latido ? `El servicio de envíos no responde desde ${momento(C.ahora(estado().latido))} y` : "El servicio de envíos todavía no está en marcha:"} mientras tanto no sale ningún mensaje.</span></p>` : falta.length ? `<p class="av-alerta">${ico("alert")}<span>Conecta ${falta.map(nomCanal).join(" y ")} para que el próximo recordatorio salga completo.${falta.length === 1 && prox.habitual ? ` <button type="button" class="av-link" data-sin-canal="${falta[0]}">No usar ${nomCanal(falta[0])}</button>` : ""}</span></p>` : ""}
      <div class="rejilla-2 av-canales">${canal("wa")}${canal("correo")}</div>
      <div class="av-cols"><div>
        <div class="av-dias">${dia("1")}${dia("5")}</div>
        <section class="tarjeta"><header class="tarjeta-cab"><h2>${ico("users")} Quién recibe</h2><a class="enlace" href="#/panel/asociados">Asociados ${ico("arrowR")}</a></header>
          <dl class="av-cifras"><div><dt>Activos</dt><dd>${g.length}</dd></div><div><dt>Con celular</dt><dd>${n.wa}</dd></div><div><dt>Con correo</dt><dd>${n.correo}</dd></div></dl>
          <p class="mini">Solo asociados activos. Si marcas a alguien como inactivo, deja de recibir desde el siguiente envío.</p>
          ${[["Sin celular", sinCel, "cel"], ["Sin correo", sinCor, "cor"]].filter(([, l]) => l.length).map(([t, l, k]) => `<details class="av-sin" data-hist="${k}" ${abiertos.has(k) ? "open" : ""}><summary><span>${t}</span><b>${l.length}</b>${ico("chevD")}</summary><p>${l.map(p => esc(U.nombreDe(p.nombre))).join(", ")}</p></details>`).join("")}</section>
      </div><div>
        <section class="tarjeta"><header class="tarjeta-cab"><h2>${ico("calendar")} Próximas pichangas</h2></header>
          ${ag.length ? `<ul class="av-agenda">${ag.slice(0, 7).map(filaAgenda).join("")}</ul>` : `<p class="mini">Aquí aparecen los lunes y viernes que vienen, y las pichangas que crees para otros días.</p>`}</section>
        <section class="tarjeta"><header class="tarjeta-cab"><h2>${ico("list")} Enviados</h2></header>
          ${hist.length ? `<ul class="av-hist">${hist.slice(0, 8).map(filaHistorial).join("")}</ul>` : `<p class="mini">Cuando salga el primer recordatorio, aquí verás a cuántos les llegó y a quién le faltó.</p>`}</section>
      </div></div>`;
    cont.onclick = e => {
      const b = e.target.closest("button"); if (!b) return;
      const d = b.dataset, aviso = k => ag.find(a => a.clave === k), quieto = p => Promise.resolve(p).catch(() => {});
      if ("especial" in d) return quieto(especial());
      if (d.verAviso) return verMensaje(aviso(d.verAviso));
      if (d.prueba) return quieto(enviarPrueba(aviso(d.prueba)));
      if (d.editarDia) return quieto(editarDia(d.editarDia));
      if (d.sinCanal) return quieto(usarCanal(d.sinCanal, false).then(refrescar));
      if (d.omitir) return quieto(omitir(d.omitir, true));
      if (d.reponer) return quieto(omitir(d.reponer, false));
      if (d.editarEsp) return quieto(especial(especiales().find(x => x.id === d.editarEsp)));
      if (d.cancelar) return quieto(cancelar(d.cancelar));
      if ("vincular" in d) return quieto(vincular());
      if ("desvincular" in d) return quieto(desvincular());
      if ("gmail" in d) return quieto(conectarCorreo());
      if ("quitarCorreo" in d) return quieto(quitarCorreo());
    };
    cont.onchange = async e => {
      const x = e.target, d = x.dataset, on = x.checked;
      try {
        if ("activo" in d) await activar(on);
        else if (d.canal) await usarCanal(d.canal, on);
        else if (d.dia) {
          if (on && !cfg().dias[d.dia].hora) await editarDia(d.dia);
          else { await guardar("config", { dias: { [d.dia]: { on } }, desde: C.ahora() }); anotar(`${on ? "encendió" : "apagó"} el del ${C.DIAS[d.dia]}`); }
        }
      } catch { /* guardar() ya avisó */ }
      refrescar(); // si se canceló, el interruptor vuelve a su sitio
    };
  };
  const refrescar = () => { const v = U.$("#vista"); if (v && U.$("[data-avisos]", v) && !U.$("#app").hidden) LO.vistas.avisos(v); else if (v && /^#\/panel\/avisos/.test(location.hash)) LO.vistas.avisos(v); };

  /* ---------------- novedades de la nube ---------------- */
  A.alLlegar = () => {
    const s = estado();
    if (pintarQR) pintarQR();
    if (esperaPrueba && s.prueba && s.prueba.id === esperaPrueba) {
      esperaPrueba = null; const r = s.prueba.r;
      LO.toast(`Prueba. WhatsApp: ${RES[r.wa] || r.wa}. Correo: ${RES[r.correo] || r.correo}.`, r.wa === "ok" || r.correo === "ok" ? "ok" : "error");
    }
    if (esperaCorreo && s.correo && s.correo.e !== "probando" && (s.correo.e === "conectado" || s.correo.error)) { esperaCorreo = false; LO.toast(s.correo.error || "Gmail conectado", s.correo.error ? "error" : "ok"); }
    refrescar(); A.globito();
  };
  // aviso en el menú: hay recordatorios activos y algo impide que salgan
  A.globito = () => {
    const c = cfg(), usa = k => (c.activo && c.canales[k]) || especiales().some(e => e.estado === "programada" && e.canales && e.canales[k]);
    const mal = Auth.esAdmin() && LO.Nube.avisos && ["wa", "correo"].some(k => usa(k) && !conectado(k));
    U.$$('[data-nav="avisos"]').forEach(a => { if (mal) a.dataset.pend = "!"; else delete a.dataset.pend; });
  };
  // línea bajo la próxima jornada, en el Inicio
  A.lineaInicio = f => {
    if (!LO.Nube.avisos) return "";
    const a = agenda().find(x => x.fecha === f && !["omitido", "especial"].includes(x.sit));
    const t = !a ? "" : a.sit === "programado" ? `Recordatorio: ${sale(a.envio, a.fecha)}` : a.sit === "enviado" ? "Recordatorio enviado" : a.sit === "enviando" ? "Enviando el recordatorio" : a.sit === "pausa" ? "Recordatorios en pausa" : "";
    return t ? `<a class="enlace av-inicio" href="#/panel/avisos">${ico("campana")} ${t}</a>` : "";
  };
})();
