/* =========================================================
   Página del sorteo (sorteo.html)
   - Si el panel tiene una rifa en "venta web" (publico/sorteo),
     el comprador envía sus datos y la captura del Yape; el panel
     valida el pago y le asigna sus números en orden.
   - Si no, queda el formulario que arma el mensaje de WhatsApp.
   ========================================================= */
(function () {
  const { U } = LO;
  const ico = LO.ico, esc = U.esc;
  const S = LO.SORTEO, C = LO.CONTACTO, G = LO.Agenda;
  // el sorteo de esta página: el que el panel anuncia "con botón Ver sorteo" (publico/eventos);
  // mientras eso no cargue (o sin conexión) se usa el escrito en contenido.js
  let ev = (LO.EVENTOS || []).find(e => e.id === S.evento);
  let cancelado = false; // el panel ya no anuncia ningún sorteo con página: se canceló, se sorteó o se eliminó
  const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const SDK = "https://www.gstatic.com/firebasejs/13.4.0/";
  const soles = n => "S/ " + Number(n).toLocaleString("es-PE", { minimumFractionDigits: Number.isInteger(+n) ? 0 : 2, maximumFractionDigits: 2 });
  const wa = txt => `https://wa.me/${C.whatsapp}${txt ? "?text=" + encodeURIComponent(txt) : ""}`;
  const codigo = id => String(id).slice(0, 8).toUpperCase();

  let pub = null;     // publico/sorteo: la rifa que el panel vende por la web
  let cargado = false;
  const web = () => !!(pub && pub.activa && pub.rifa) && !cancelado && (!ev || !ev.rifa || pub.rifa === ev.rifa);
  const terminado = () => !cancelado && !!ev && Date.now() > G.fin(ev);
  const precio = () => web() ? pub.precio : S.precio;
  const titulo = () => web() ? pub.titulo : ev ? ev.t : "Sorteo de La Oficina FC";

  // iconos y enlaces de contacto declarados en el HTML
  U.$$("[data-ico]").forEach(el => { el.outerHTML = ico(el.dataset.ico); });
  U.$$("[data-c=facebook]").forEach(a => { a.href = C.facebook; });

  /* ---------- premio: título, fecha y dibujo del sorteo que anuncia el panel ---------- */
  function pintarCabecera() {
    if (!ev) return;
    const m = String(ev.t || "").trim().match(/^(.*\S)\s+(\S+)$/);
    U.$(".sp-t1").textContent = m ? m[1] : "";
    U.$(".sp-t2").textContent = m ? m[2] : ev.t;
    document.title = `${ev.t} · La Oficina Fútbol Club`;
    U.$("#sp-arte .evento-sello").textContent = ev.corto || "Sorteo";
    U.$("#sp-barra small").textContent = ev.corto || ev.t;
    const arte = U.$("#sp-arte");
    U.$$(".premio-arte", arte).forEach(x => x.remove());
    arte.insertAdjacentHTML("afterbegin", G.premio(ev.premio));
    U.$("#sp-fecha").innerHTML = `${ico("calendar")}<span>${G.fechaTexto(ev)}${ev.lugar ? ` · ${esc(ev.lugar)}` : ""}</span>`;
    U.$("#sp-vivo-fecha").innerHTML = `${ico("calendar")}<span>Transmisión: ${G.fechaTexto(ev).replace(/^./, c => c.toLowerCase())}</span>`;
    U.$("#sp-cuenta").innerHTML = G.htmlCuenta(ev, "cuenta-grande");
  }
  pintarCabecera();
  U.$("#sp-destino").textContent = S.destino;
  const qr = U.$("#sp-qr");
  qr.src = S.yape.qr; U.$("#sp-qr-bajar").href = S.yape.qr;
  qr.alt = `Código QR de Yape a nombre de ${S.yape.titular} para pagar el ticket del sorteo`;

  /* ---------- lo que depende de la venta web ---------- */
  function pintarPrecio() {
    const el = U.$("#sp-precio");
    if (cancelado) { el.innerHTML = `<b class="sp-consulta">Sorteo no disponible</b><span>La directiva del club lo retiró de la venta.</span>`; U.$("#sp-barra-precio").textContent = "Sorteo no disponible"; return; }
    if (terminado()) { el.innerHTML = `<b class="sp-consulta">Sorteo realizado</b><span>Gracias por participar. Mira la transmisión en Facebook.</span>`; return; }
    if (!cargado) { el.innerHTML = `<b class="sp-consulta">Precio del ticket</b><span>Cargando…</span>`; return; }
    if (precio()) {
      // cuantos numeros quedan es informacion interna del club: la web solo avisa si ya se agotaron
      const quedan = web() && pub.disponibles < 1 ? `<em class="sp-quedan agotado">Tickets web agotados</em>` : "";
      el.innerHTML = `<b>${soles(precio())}</b><span>por ticket</span>${quedan}`;
    } else el.innerHTML = `<b class="sp-consulta">Precio del ticket</b><span>consúltalo por <a href="${wa(`Hola, ¿cuánto cuesta el ticket del ${titulo()} de La Oficina FC?`)}" target="_blank" rel="noopener">WhatsApp</a></span>`;
    U.$("#sp-barra-precio").textContent = precio() ? `${soles(precio())} por ticket` : "Pide tu ticket";
  }
  function pintarGarantias() {
    U.$("#sp-garantias").innerHTML = [
      ["qr", "Pago por Yape"], ["ticket", web() ? "Números asignados en orden" : "Ticket numerado por WhatsApp"],
      ["broadcast", "Sorteo en vivo por Facebook"], ["home", "Fondos para el Campus La Oficina"]
    ].map(([i, t], k) => `<li style="--d:${k * 70}ms">${ico(i)}<span>${t}</span></li>`).join("");
  }
  function pintarPasos() {
    const p = precio();
    const PASOS = web() ? [
      ["qr", "Yapea tu ticket", `Escanea el QR y paga ${p ? soles(p) + " por cada ticket" : "el monto de tus tickets"}.`],
      ["camera", "Guarda la captura", "Toma una captura de la constancia de Yape: es tu comprobante de pago."],
      ["clipboard", "Llena el formulario", "Tus datos, cuántos tickets quieres y la captura del pago, aquí abajo."],
      ["ticket", "Validamos y numeramos", "Revisamos tu pago y te asignamos tus números en orden de llegada. Te avisamos por WhatsApp."],
      ["broadcast", "Mira el sorteo en vivo", "El día del sorteo lo transmitimos por Facebook. ¡Mucha suerte!"]
    ] : [
      ["qr", "Yapea tu ticket", p ? `Escanea el QR y paga ${soles(p)} por cada ticket que quieras.` : "Escanea el QR y paga el monto de los tickets que quieras."],
      ["camera", "Guarda la captura", "Toma una captura de la constancia de Yape: es tu comprobante de pago."],
      ["whatsapp", "Envíala por WhatsApp", "Completa tu nombre y la cantidad aquí abajo; se abre WhatsApp con el mensaje listo para adjuntar la captura."],
      ["ticket", "Recibe tu número", "Validamos el pago y te respondemos con tu número de ticket."],
      ["broadcast", "Mira el sorteo en vivo", "El día del sorteo lo transmitimos por Facebook. ¡Mucha suerte!"]
    ];
    U.$("#sp-pasos").innerHTML = PASOS.map(([i, t, d], k) => `
      <li class="sp-paso rv ${cargado ? "in" : ""}" style="--d:${k * 80}ms">
        <div class="sp-paso-top"><span class="sp-paso-n">0${k + 1}</span><span class="sp-paso-ico">${ico(i)}</span></div>
        <h3>${t}</h3><p>${d}</p>
      </li>`).join("");
    U.$("#sp-pago-bajada").textContent = web()
      ? "Escanea el código desde tu app Yape. Después llena el formulario con tus datos y la captura del pago: te asignamos tus números en orden de llegada."
      : "Escanea el código desde tu app Yape. Luego completa tus datos y envía tu comprobante por WhatsApp para validar tu participación.";
    observar(U.$$("#sp-pasos .rv:not(.in)"));
  }

  /* ---------- formulario: cantidad de tickets (común a los dos modos) ---------- */
  function chipsHtml(max) {
    const ps = S.paquetes.filter(n => n <= max);
    return ps.map((n, i) => `<label class="sp-chip"><input type="radio" name="cant" value="${n}" ${i === 0 ? "checked" : ""}><span><b>${n}</b>${n === 1 ? "ticket" : "tickets"}</span></label>`).join("")
      + (max > (ps[ps.length - 1] || 0) ? `<label class="sp-chip"><input type="radio" name="cant" value="otra"><span><b>+</b>Otra</span></label>` : "");
  }
  function cantidad(form, max) {
    const v = (form.querySelector("[name=cant]:checked") || {}).value;
    form.querySelector("[data-otra]").hidden = v !== "otra";
    if (v !== "otra") return +v || 0;
    const n = Math.round(+form.otra.value);
    return n >= 1 && n <= max ? n : 0;
  }
  function totalHtml(n, max) {
    const p = precio();
    if (!n) return `<span>Indica cuántos tickets quieres (de 1 a ${max}).</span>`;
    return p ? `<span>Total a yapear</span><b>${soles(n * p)}</b><small>${n} × ${soles(p)}</small>`
      : `<span>${n} ${n === 1 ? "ticket" : "tickets"}</span><small>Si aún no sabes el monto, pregúntanos por WhatsApp antes de yapear.</small>`;
  }
  const error = (form, k, ver) => { const e = form.querySelector(`[data-err="${k}"]`); if (e) e.hidden = !ver; const i = form.querySelector(`[name="${k}"]`); if (i) { if (ver) i.setAttribute("aria-invalid", "true"); else i.removeAttribute("aria-invalid"); } };
  const campoOtra = max => `<label class="sp-otra" data-otra hidden><span>Otra cantidad</span><input name="otra" type="number" inputmode="numeric" min="1" max="${max}" step="1" value="4"></label>`;

  /* ---------- modo WhatsApp (sin venta web activa) ---------- */
  function formWhatsApp(form) {
    const max = 200;
    form.innerHTML = `
      <div class="sp-form-cab"><span class="sp-paso-n">03</span><div><h3>Envía tu comprobante</h3><p class="mini">Te respondemos por WhatsApp con tu número de ticket.</p></div></div>
      <label class="sp-campo"><span>Tu nombre completo</span><input name="nombre" autocomplete="name" placeholder="Nombres y apellidos" maxlength="80">
        <em class="sp-error" data-err="nombre" hidden>Escribe tu nombre y apellido, así sabremos a quién va el ticket.</em></label>
      <fieldset class="sp-campo"><legend>¿Cuántos tickets?</legend><div class="sp-chips">${chipsHtml(max)}</div>${campoOtra(max)}</fieldset>
      <div class="sp-total" data-total></div>
      <button class="btn btn-rojo btn-grande btn-bloque sp-enviar" type="submit">${ico("whatsapp")}<span>Enviar comprobante por WhatsApp</span></button>
      <p class="sp-nota">${ico("shield")}<span>Se abrirá WhatsApp con tu mensaje listo. <b>Adjunta la captura de tu Yape</b> y envíalo. Esta página no guarda tus datos.</span></p>`;
    const total = () => { form.querySelector("[data-total]").innerHTML = totalHtml(cantidad(form, max), max); };
    form.onchange = e => { if (e.target.name === "cant" && e.target.value === "otra") setTimeout(() => form.otra.select(), 0); total(); };
    form.oninput = e => { if (e.target.name === "otra") total(); if (e.target.name === "nombre") error(form, "nombre", false); };
    total();
    form.onsubmit = e => {
      e.preventDefault();
      const nombre = form.nombre.value.trim().replace(/\s+/g, " ");
      if (nombre.length < 5 || !/\s/.test(nombre)) { error(form, "nombre", true); form.nombre.focus(); return; }
      const n = cantidad(form, max);
      if (!n) { form.otra.focus(); return; }
      const p = precio();
      const txt = [`Hola, quiero participar en el *${titulo()}* de La Oficina FC.`, `Nombre: ${nombre}`, `Tickets: ${n}`, p ? `Total yapeado: ${soles(n * p)}` : "", "Adjunto la captura de mi Yape."].filter(Boolean).join("\n");
      window.open(wa(txt), "_blank", "noopener");
    };
  }

  /* ---------- modo venta web ---------- */
  function formWeb(form) {
    const max = Math.min(50, pub.disponibles);
    if (max < 1) {
      form.onsubmit = form.onchange = form.oninput = null;
      form.innerHTML = `<div class="sp-form-cab"><span class="sp-paso-n">${ico("ticket")}</span><div><h3>Tickets web agotados</h3><p class="mini">${pub.libres ? "Los números que quedan están reservados por solicitudes en revisión. Vuelve a mirar en unas horas." : "Ya se asignaron todos los números de la venta web."}</p></div></div>
        <a class="btn btn-fantasma btn-bloque" href="${wa("Hola, vi que se agotaron los tickets web del sorteo de La Oficina FC. ¿Todavía puedo participar?")}" target="_blank" rel="noopener">${ico("whatsapp")}<span>Preguntar por WhatsApp</span></a>`;
      return;
    }
    let captura = null;
    form.innerHTML = `
      <div class="sp-form-cab"><span class="sp-paso-n">03</span><div><h3>Envía tu solicitud</h3><p class="mini">Validamos tu pago y te asignamos tus números en orden de llegada.</p></div></div>
      <label class="sp-campo"><span>Nombre completo</span><input name="nombre" autocomplete="name" placeholder="Nombres y apellidos" maxlength="80">
        <em class="sp-error" data-err="nombre" hidden>Escribe tu nombre y apellido.</em></label>
      <div class="sp-dos">
        <label class="sp-campo"><span>DNI o carné de extranjería</span><input name="dni" inputmode="numeric" autocomplete="off" placeholder="8 dígitos" maxlength="12">
          <em class="sp-error" data-err="dni" hidden>Revisa tu documento: el DNI tiene 8 dígitos.</em></label>
        <label class="sp-campo"><span>Celular con WhatsApp</span><input name="cel" type="tel" inputmode="tel" autocomplete="tel-national" placeholder="9xx xxx xxx" maxlength="16">
          <em class="sp-error" data-err="cel" hidden>Escribe tu celular de 9 dígitos (empieza con 9).</em></label>
      </div>
      <fieldset class="sp-campo"><legend>¿Cuántos tickets?</legend><div class="sp-chips">${chipsHtml(max)}</div>${campoOtra(max)}</fieldset>
      <div class="sp-total" data-total></div>
      <div class="sp-campo">
        <span class="sp-lbl">Captura del pago por Yape</span>
        <label class="sp-subir" data-subir>
          <input type="file" name="captura" accept="image/*">
          <span class="sp-subir-vacio">${ico("upload")}<b>Sube la captura de tu Yape</b><small>Toca aquí y elige la imagen de tu galería</small></span>
          <span class="sp-subir-lleno" hidden><img alt="Captura elegida"><span><b>Captura lista</b><small>Toca para cambiarla</small></span></span>
        </label>
        <em class="sp-error" data-err="captura" hidden>Sube la captura de tu pago por Yape.</em>
      </div>
      <label class="sp-acepto"><input type="checkbox" name="acepto"><span>Autorizo a La Oficina FC a usar estos datos solo para gestionar mi participación en este sorteo y avisarme por WhatsApp.</span></label>
      <em class="sp-error" data-err="acepto" hidden>Marca la casilla para continuar.</em>
      <button class="btn btn-rojo btn-grande btn-bloque sp-enviar" type="submit">${ico("ticket")}<span>Enviar solicitud</span></button>
      <p class="sp-nota">${ico("shield")}<span>Tus datos y la captura solo los ve la directiva del club, para validar tu pago.</span></p>
      <p class="sp-alterna">¿Problemas con el formulario? <a href="${wa("Hola, tengo problemas para enviar mi solicitud del sorteo de La Oficina FC.")}" target="_blank" rel="noopener">Escríbenos por WhatsApp</a></p>`;
    const total = () => { form.querySelector("[data-total]").innerHTML = totalHtml(cantidad(form, max), max); };
    form.onchange = async e => {
      if (e.target.name === "cant" && e.target.value === "otra") setTimeout(() => form.otra.select(), 0);
      if (e.target.name === "acepto") error(form, "acepto", false);
      if (e.target.name === "captura" && e.target.files[0]) {
        const caja = form.querySelector("[data-subir]");
        caja.classList.add("procesando"); error(form, "captura", false);
        captura = await comprimir(e.target.files[0]).catch(() => null);
        caja.classList.remove("procesando");
        const vacio = caja.querySelector(".sp-subir-vacio"), lleno = caja.querySelector(".sp-subir-lleno");
        if (!captura) { captura = null; vacio.hidden = false; lleno.hidden = true; e.target.value = ""; const er = form.querySelector('[data-err="captura"]'); er.textContent = "No pudimos leer esa imagen. Prueba con otra captura (JPG o PNG)."; er.hidden = false; return; }
        lleno.querySelector("img").src = captura; vacio.hidden = true; lleno.hidden = false;
      }
      total();
    };
    form.oninput = e => { if (e.target.name === "otra") total(); if (["nombre", "dni", "cel"].includes(e.target.name)) error(form, e.target.name, false); };
    total();
    form.onsubmit = async e => {
      e.preventDefault();
      const nombre = form.nombre.value.trim().replace(/\s+/g, " ");
      const dni = form.dni.value.replace(/[\s.-]/g, "").toUpperCase();
      const cel = form.cel.value.replace(/\D/g, "").replace(/^0*51(?=9\d{8}$)/, "");
      const n = cantidad(form, max);
      const fallas = [];
      if (nombre.length < 5 || !/\s/.test(nombre)) fallas.push("nombre");
      if (!/^\d{8}$/.test(dni) && !/^[0-9A-Z]{9,12}$/.test(dni)) fallas.push("dni");
      if (!/^9\d{8}$/.test(cel)) fallas.push("cel");
      if (!captura) { form.querySelector('[data-err="captura"]').textContent = "Sube la captura de tu pago por Yape."; fallas.push("captura"); }
      if (!form.acepto.checked) fallas.push("acepto");
      ["nombre", "dni", "cel", "captura", "acepto"].forEach(k => error(form, k, fallas.includes(k)));
      if (!n) { form.otra.focus(); return; }
      if (fallas.length) { const i = form.querySelector(`[name="${fallas[0]}"]`); (fallas[0] === "captura" ? form.querySelector("[data-subir]") : i).scrollIntoView({ block: "center", behavior: quieto ? "auto" : "smooth" }); if (i && i.type !== "file" && i.type !== "checkbox") i.focus({ preventScroll: true }); return; }
      const btn = form.querySelector("[type=submit]");
      btn.disabled = true; btn.querySelector("span").textContent = "Enviando…";
      try {
        const id = await enviarSolicitud({ rifa: pub.rifa, nombre, dni, cel, cantidad: n }, captura);
        guardarLocal({ id, nombre, cantidad: n, titulo: pub.titulo, f: new Date().toISOString() });
        exito(form, { id, nombre, cel, n });
        pintarMis();
      } catch (err) {
        console.error(err);
        btn.disabled = false; btn.querySelector("span").textContent = "Enviar solicitud";
        const msg = err && err.code === "permission-denied"
          ? "La venta web se pausó o cambió mientras llenabas el formulario. Recarga la página o escríbenos por WhatsApp."
          : !navigator.onLine || (err && err.code === "unavailable") ? "Sin conexión: revisa tu internet y vuelve a enviar." : "No se pudo enviar la solicitud. Inténtalo otra vez o escríbenos por WhatsApp.";
        LO.toast(msg, "error");
      }
    };
  }

  async function comprimir(file) {
    if (!/^image\//.test(file.type) && !/\.(jpe?g|png|webp|heic|heif)$/i.test(file.name)) return null;
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = mal; i.src = url; });
      let lado = 1400, q = 0.78, out = "";
      for (let k = 0; k < 6; k++) {
        const f = Math.min(1, lado / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(img.naturalWidth * f)); c.height = Math.max(1, Math.round(img.naturalHeight * f));
        const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
        out = c.toDataURL("image/jpeg", q);
        if (out.length <= 450000) return out;
        lado = Math.round(lado * 0.82); q = Math.max(0.5, q - 0.07);
      }
      return out.length < 590000 ? out : null;
    } finally { URL.revokeObjectURL(url); }
  }

  // un solo lote: la solicitud, su captura y su ticket "pendiente" (las reglas exigen los tres juntos)
  async function enviarSolicitud(datos, img) {
    const [{ initializeApp, getApps }, F] = await Promise.all([import(SDK + "firebase-app.js"), import(SDK + "firebase-firestore-lite.js")]);
    const app = getApps().find(a => a.name === "sorteo") || initializeApp({ apiKey: LO.FIREBASE.apiKey, projectId: LO.FIREBASE.projectId }, "sorteo");
    const db = F.getFirestore(app);
    const ref = F.doc(F.collection(db, "solicitudes"));
    const lote = F.writeBatch(db);
    lote.set(ref, { ...datos, acepta: true, estado: "pendiente", creado: F.serverTimestamp() });
    lote.set(F.doc(db, "comprobantes", ref.id), { img });
    lote.set(F.doc(db, "tickets", ref.id), { estado: "pendiente", titulo: String(pub.titulo).slice(0, 120), nombre: U.primerNombre(datos.nombre).slice(0, 40) });
    await lote.commit();
    return ref.id;
  }

  function exito(form, { id, nombre, cel, n }) {
    form.onsubmit = form.onchange = form.oninput = null;
    const aviso = `Hola, acabo de enviar mi solicitud para el *${titulo()}* de La Oficina FC.\nCódigo: ${codigo(id)}\nNombre: ${nombre}\nTickets: ${n}`;
    form.innerHTML = `<div class="sp-exito">
      <span class="sp-exito-ico">${ico("check")}</span>
      <h3>¡Solicitud enviada!</h3>
      <p>Tu código es <b class="mono">${codigo(id)}</b>. Revisaremos tu pago y te asignaremos ${n === 1 ? "tu número" : `tus ${n} números`} en orden de llegada. Te avisaremos por WhatsApp al ${esc(cel.replace(/(\d{3})(\d{3})(\d{3})/, "$1 $2 $3"))}.</p>
      <div class="sp-exito-acc">
        <a class="btn btn-rojo" href="#mis-tickets">${ico("ticket")}<span>Ver mi ticket</span></a>
        <a class="btn btn-fantasma" href="${wa(aviso)}" target="_blank" rel="noopener">${ico("whatsapp")}<span>Avisar al club</span></a>
      </div>
      <button type="button" class="sp-link" data-otra-sol>Enviar otra solicitud</button>
    </div>`;
    form.querySelector("[data-otra-sol]").onclick = () => { formWeb(form); form.scrollIntoView({ block: "start", behavior: quieto ? "auto" : "smooth" }); };
    form.scrollIntoView({ block: "center", behavior: quieto ? "auto" : "smooth" });
  }

  function pintarForm() {
    const form = U.$("#sp-form");
    if (cancelado) {
      form.onsubmit = form.onchange = form.oninput = null;
      form.innerHTML = `<div class="sp-form-cab"><span class="sp-paso-n">${ico("ban")}</span><div><h3>Este sorteo no está disponible</h3><p class="mini">La directiva del club lo retiró de la venta. Si ya compraste un ticket, escríbenos y te ayudamos.</p></div></div>
        <a class="btn btn-fantasma btn-bloque" href="${wa(`Hola, compré un ticket del ${titulo()} de La Oficina FC y vi que ya no está disponible. ¿Me ayudan?`)}" target="_blank" rel="noopener">${ico("whatsapp")}<span>Escribir por WhatsApp</span></a>
        <a class="btn btn-suave btn-bloque" href="./#eventos">${ico("calendar")}<span>Ver los eventos del club</span></a>`;
      return;
    }
    if (terminado()) {
      form.onsubmit = form.onchange = form.oninput = null;
      form.innerHTML = `<div class="sp-form-cab"><span class="sp-paso-n">${ico("check")}</span><div><h3>La venta de tickets cerró</h3><p class="mini">Este sorteo ya se realizó. Si participaste y tienes una consulta, escríbenos.</p></div></div>
        <a class="btn btn-fantasma btn-bloque" href="${wa()}" target="_blank" rel="noopener">${ico("whatsapp")}<span>Escribir por WhatsApp</span></a>`;
      return;
    }
    if (!cargado) { form.innerHTML = `<div class="sp-cargando"><span class="giro" aria-hidden="true"></span><p class="mini">Cargando el formulario…</p></div>`; return; }
    if (web()) formWeb(form); else formWhatsApp(form);
  }

  function pintar() {
    document.body.classList.toggle("sp-terminado", terminado());
    document.body.classList.toggle("sp-cancelado", cancelado);
    document.body.classList.toggle("sp-web", web());
    pintarPrecio(); pintarGarantias(); pintarPasos(); pintarForm();
  }

  /* ---------- consulta por DNI ----------
     El panel publica cada número vendido con DNI en consultas/{huella del DNI}. Aquí se calcula
     esa huella en el celular y se lee ese único documento: nadie puede listar los demás. */
  const ESTADO_RIFA = {
    abierta: { t: "En venta", c: "ok" }, sorteando: { t: "Sorteo en curso", c: "warn" },
    sorteada: { t: "Sorteo realizado", c: "oro" }, cancelada: { t: "Rifa cancelada", c: "bad" }
  };
  const ocultarDni = d => "•".repeat(Math.max(0, d.length - 3)) + d.slice(-3);
  const fechaSorteo = iso => /^\d{4}-\d{2}-\d{2}$/.test(iso || "") ? `${U.fechaLarga(iso)} de ${U.parse(iso).getFullYear()}` : "";
  const listaNums = ns => ns.length === 1 ? ns[0] : ns.slice(0, -1).join(", ") + " y " + ns[ns.length - 1];
  function tarjetaRifa(rifa) {
    const nums = rifa.nums.slice().sort((a, b) => a.n.localeCompare(b.n, "es", { numeric: true }));
    const est = ESTADO_RIFA[rifa.x] || ESTADO_RIFA.abierta;
    const ganados = nums.filter(z => z.g);
    const porPagar = nums.filter(z => z.s === "V");
    const vendedores = new Map();
    nums.forEach(z => { const k = z.v || "La Oficina FC"; if (!vendedores.has(k)) vendedores.set(k, []); vendedores.get(k).push(z.n); });
    let aviso = "";
    if (rifa.x === "cancelada") aviso = `<p class="sp-con-aviso sp-con-bad">${ico("ban")}<span>La directiva canceló esta rifa. Coordina la devolución con quien te vendió o <a href="${wa(`Hola, tengo números de la rifa "${rifa.t}" de La Oficina FC, que fue cancelada. ¿Cómo coordino la devolución?`)}" target="_blank" rel="noopener">escríbenos por WhatsApp</a>.</span></p>`;
    else if (ganados.length) aviso = ganados.map(z => `<p class="sp-con-gana">${ico("trophy")}<span><b>¡Ganaste el ${esc(z.g)}!</b><small>Con el número ${esc(z.n)}. La directiva te contactará para la entrega.</small></span></p>`).join("");
    else if (rifa.x === "sorteada") aviso = `<p class="sp-con-aviso">${ico("heart")}<span>Esta vez no salió tu número. ¡Gracias por apoyar al Campus La Oficina!</span></p>`;
    else if (porPagar.length) aviso = `<p class="sp-con-aviso sp-con-warn">${ico("alert")}<span>${porPagar.length === 1 ? `El número ${esc(porPagar[0].n)} figura` : `Los números ${esc(listaNums(porPagar.map(z => z.n)))} figuran`} por pagar. Págaselo${porPagar.length === 1 ? "" : "s"} a quien te vendió.</span></p>`;
    return `<article class="sp-tk sp-con sp-tk-${est.c}">
      <header class="sp-tk-cab"><div><small>${esc(rifa.t)}</small><b>${esc(rifa.c || "Mis números")}</b></div><span class="sp-tk-estado sp-${est.c}">${est.t}</span></header>
      ${rifa.fs ? `<p class="sp-con-fecha">${ico("calendar")}<span>Sorteo: ${fechaSorteo(rifa.fs)}</span></p>` : ""}
      <div class="sp-tk-nums">${nums.map(z => `<span class="sp-boleto ${z.g ? "sp-boleto-gana" : z.s === "V" ? "sp-boleto-pend" : ""}"><small>${z.g ? "GANADOR" : "N.°"}</small><b>${esc(z.n)}</b><em>${z.s === "V" ? "Por pagar" : "Pagado"}</em></span>`).join("")}</div>
      ${aviso}
      <p class="sp-con-vend">${ico("user")}<span>${[...vendedores].map(([v, ns]) => `${v === "Página web" ? `${ns.length === 1 ? "Comprado" : "Comprados"} en <b>esta página web</b>` : `${ns.length === 1 ? "Te lo vendió" : "Te los vendió"} <b>${esc(v)}</b>`}${vendedores.size > 1 ? ` (${esc(listaNums(ns))})` : ""}`).join(" · ")}</span></p>
    </article>`;
  }
  function pintarConsulta(dni, doc) {
    const caja = U.$("#sp-resultado");
    const porRifa = new Map();
    Object.entries((doc && doc.e) || {}).forEach(([k, z]) => {
      if (!z || !z.n) return;
      const rid = k.slice(0, k.lastIndexOf("_"));
      if (!porRifa.has(rid)) porRifa.set(rid, { t: z.t, fs: z.fs, x: z.x, c: z.c, nums: [] });
      porRifa.get(rid).nums.push(z);
    });
    const orden = { abierta: 0, sorteando: 1, sorteada: 2, cancelada: 3 };
    const rifas = [...porRifa.values()].sort((a, b) => (orden[a.x] ?? 9) - (orden[b.x] ?? 9) || String(b.fs).localeCompare(String(a.fs)));
    if (!rifas.length) {
      caja.innerHTML = `<div class="sp-con-vacio">
        <span class="sp-con-vacio-ico">${ico("search")}</span>
        <h3>No encontramos números con el documento ${esc(ocultarDni(dni))}</h3>
        <p>Si compraste por esta página y tu pago está en revisión, tus números aparecerán aquí cuando lo validemos. Si se los compraste a un asociado, pídele que registre tu DNI en su talonario.</p>
        <a class="btn btn-fantasma" href="${wa("Hola, busqué mis números de la rifa de La Oficina FC con mi DNI y no aparecen. ¿Me ayudan?")}" target="_blank" rel="noopener">${ico("whatsapp")}<span>Consultar por WhatsApp</span></a>
      </div>`;
      return;
    }
    const total = rifas.reduce((s, r) => s + r.nums.length, 0);
    caja.innerHTML = `<p class="sp-con-resumen">${ico("check")}<span>${total === 1 ? "Encontramos <b>1 número</b>" : `Encontramos <b>${total} números</b>`} ${rifas.length === 1 ? "" : `en <b>${rifas.length} rifas</b> `}para el documento <b class="mono">${esc(ocultarDni(dni))}</b></span></p>
      <div class="sp-mis sp-con-lista">${rifas.map(tarjetaRifa).join("")}</div>`;
  }
  (function consultaDni() {
    const form = U.$("#sp-buscar"), caja = U.$("#sp-resultado");
    const input = form.dni, btn = form.querySelector("[type=submit]");
    let pedido = 0;
    input.addEventListener("input", () => error(form, "dni", false));
    input.addEventListener("blur", () => { input.value = U.dniNormal(input.value); });
    form.addEventListener("submit", async e => {
      e.preventDefault();
      const dni = U.dniNormal(input.value);
      input.value = dni;
      if (!U.dniValido(dni)) { error(form, "dni", true); input.focus(); return; }
      error(form, "dni", false);
      input.blur(); // en el celular se esconde el teclado para ver el resultado
      const yo = ++pedido;
      btn.disabled = true; btn.querySelector("span").textContent = "Buscando…";
      caja.innerHTML = `<div class="sp-tk-carga"><span class="giro" aria-hidden="true"></span></div>`;
      try {
        const doc = await G.leerDocEstricto("consultas/" + U.claveDni(dni));
        if (yo !== pedido) return;
        pintarConsulta(dni, doc);
      } catch (err) {
        if (yo !== pedido) return;
        console.warn(err);
        caja.innerHTML = `<div class="sp-con-vacio"><span class="sp-con-vacio-ico">${ico("alert")}</span><h3>No pudimos consultar ahora</h3>
          <p>${navigator.onLine ? "Inténtalo otra vez en unos segundos." : "Estás sin conexión: revisa tu internet y vuelve a buscar."}</p>
          <button type="button" class="btn btn-fantasma" data-reintentar>${ico("refresh")}<span>Volver a buscar</span></button></div>`;
        caja.querySelector("[data-reintentar]").onclick = () => form.requestSubmit();
      } finally {
        if (yo === pedido) { btn.disabled = false; btn.querySelector("span").textContent = "Buscar"; }
      }
      caja.scrollIntoView({ block: "nearest", behavior: quieto ? "auto" : "smooth" });
    });
  })();

  /* ---------- mis tickets (guardados en este celular) ---------- */
  const CLAVE = "lofc-tickets";
  const misTickets = () => { try { const l = JSON.parse(localStorage.getItem(CLAVE) || "[]"); return Array.isArray(l) ? l.filter(t => t && /^[A-Za-z0-9]{10,40}$/.test(t.id)) : []; } catch { return []; } };
  const guardarLista = l => { try { localStorage.setItem(CLAVE, JSON.stringify(l.slice(0, 20))); } catch { /* sin espacio o modo privado */ } };
  function guardarLocal(t) { guardarLista([{ ...(misTickets().find(x => x.id === t.id) || {}), ...t }, ...misTickets().filter(x => x.id !== t.id)]); }
  const enlace = id => `${location.origin}${location.pathname.replace(/\.html$/, "")}#ticket/${id}`;

  const ESTADO = {
    pendiente: { t: "En revisión", c: "warn", d: "Estamos validando tu pago. Cuando lo confirmemos, aquí verás tus números y te avisaremos por WhatsApp." },
    validada: { t: "Validado", c: "ok", d: "¡Ya participas! Guarda tus números para el día del sorteo. También los ves buscando tu DNI en \"Mis números\"." },
    rechazada: { t: "No validado", c: "bad", d: "" },
    anulada: { t: "Anulado", c: "bad", d: "Esta solicitud fue anulada por la directiva." }
  };
  function tarjetaTicket(t, d) {
    const e = d && ESTADO[d.estado];
    const cab = `<header class="sp-tk-cab"><div><small>${esc((d && d.titulo) || t.titulo || "Sorteo de La Oficina FC")}</small><b>${esc((d && d.nombre) || U.primerNombre(t.nombre || "") || "Mi ticket")}</b></div>
      <span class="sp-tk-cod mono">${codigo(t.id)}</span></header>`;
    let cuerpo;
    if (d === undefined) cuerpo = `<div class="sp-tk-carga"><span class="giro" aria-hidden="true"></span></div>`;
    else if (!d || !e) cuerpo = `<p class="sp-tk-txt">No encontramos este ticket. Si acabas de enviarlo, vuelve a consultar en unos segundos.</p>`;
    else cuerpo = `<span class="sp-tk-estado sp-${e.c}">${e.t}</span>
      ${d.estado === "validada" && Array.isArray(d.numeros) ? `<div class="sp-tk-nums">${d.numeros.map(n => `<span class="sp-boleto"><small>N.°</small><b>${esc(n)}</b></span>`).join("")}</div>` : ""}
      <p class="sp-tk-txt">${d.estado === "rechazada" ? `No pudimos validar tu pago: <b>${esc(d.motivo || "escríbenos para revisarlo")}</b>.` : e.d}</p>
      ${["rechazada", "anulada"].includes(d.estado) ? `<a class="btn btn-fantasma btn-sm" href="${wa(`Hola, mi solicitud ${codigo(t.id)} del sorteo de La Oficina FC figura como "${e.t}". ¿Me ayudan?`)}" target="_blank" rel="noopener">${ico("whatsapp")}<span>Escribir por WhatsApp</span></a>` : ""}`;
    return `<article class="sp-tk ${e ? "sp-tk-" + e.c : ""}" data-tk="${t.id}">${cab}${cuerpo}
      <footer class="sp-tk-pie">
        <button type="button" class="sp-link" data-tk-act="copiar">${ico("copy")}<span>Copiar enlace</span></button>
        <button type="button" class="sp-link" data-tk-act="actualizar">${ico("refresh")}<span>Actualizar</span></button>
        <button type="button" class="sp-link sp-link-quitar" data-tk-act="quitar">${ico("x")}<span>Quitar de este celular</span></button>
      </footer>
    </article>`;
  }
  function consultar(t) {
    return G.leerDoc("tickets/" + t.id).then(d => {
      const el = U.$(`[data-tk="${t.id}"]`);
      if (el) el.outerHTML = tarjetaTicket(t, d);
      if (d && d.titulo) guardarLista(misTickets().map(x => x.id === t.id ? { ...x, titulo: d.titulo } : x)); // sin cambiar el orden
    });
  }
  function pintarMis() {
    const lista = misTickets(), sec = U.$("#mis-tickets");
    sec.hidden = !lista.length; U.$("#nav-mis").hidden = !lista.length;
    alternar();
    if (!lista.length) return;
    U.$("#sp-mis").innerHTML = lista.map(t => tarjetaTicket(t, undefined)).join("");
    observar(U.$$("#mis-tickets .rv:not(.in)"));
    lista.forEach(consultar);
  }
  U.$("#sp-mis").addEventListener("click", async e => {
    const b = e.target.closest("[data-tk-act]");
    if (!b) return;
    const id = b.closest("[data-tk]").dataset.tk;
    const t = misTickets().find(x => x.id === id) || { id };
    if (b.dataset.tkAct === "copiar") { if (await U.copiar(enlace(id))) LO.toast("Enlace copiado: guárdalo o envíatelo por WhatsApp"); }
    if (b.dataset.tkAct === "actualizar") { U.$(`[data-tk="${id}"]`).outerHTML = tarjetaTicket(t, undefined); consultar(t); }
    if (b.dataset.tkAct === "quitar") { guardarLista(misTickets().filter(x => x.id !== id)); pintarMis(); LO.toast("Ticket quitado de este celular (sigue válido con su enlace)"); }
  });
  // enlace de un ticket: #ticket/{id}
  function desdeEnlace() {
    const m = location.hash.match(/^#ticket\/([A-Za-z0-9]{10,40})$/);
    if (!m) return;
    if (!misTickets().some(x => x.id === m[1])) guardarLocal({ id: m[1], f: new Date().toISOString() });
    pintarMis();
    history.replaceState(null, "", "#mis-tickets");
    setTimeout(() => U.$("#mis-tickets").scrollIntoView({ behavior: quieto ? "auto" : "smooth" }), 60);
  }
  addEventListener("hashchange", desdeEnlace);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) misTickets().forEach(t => { const el = U.$(`[data-tk="${t.id}"]`); if (el && el.classList.contains("sp-tk-warn")) consultar(t); }); });

  // las secciones visibles alternan fondo claro/oscuro
  function alternar() { U.$$("main > section.seccion").filter(s => !s.hidden).forEach((s, i) => s.classList.toggle("oscura", i % 2 === 0)); }

  /* ---------- soporte y pie ---------- */
  function pintarSoporte() {
    const tarjetas = [
      { i: "whatsapp", t: "Atención al participante", d: `WhatsApp ${C.whatsappVer}`, url: wa(`Hola, tengo una consulta sobre el ${titulo()} de La Oficina FC.`), c: "verde" },
      { i: "facebook", t: "Transmisión en vivo", d: "Facebook de La Oficina FC", url: C.facebook, c: "azul" },
      { i: "mail", t: "Correo del club", d: C.correo, url: `mailto:${C.correo}?subject=${encodeURIComponent((ev && ev.corto) || "Sorteo")}`, c: "rojo" },
      { i: "world", t: "Conoce al club", d: "laoficinafc.org.pe", url: "./", c: "oro", misma: true }
    ];
    const ya = U.$("#sp-soporte .sp-sop.in") ? " in" : "";
    U.$("#sp-soporte").innerHTML = tarjetas.map((x, k) => `
      <a class="sp-sop sp-${x.c} rv${ya}" style="--d:${k * 80}ms" href="${x.url}" ${x.misma ? "" : `target="_blank" rel="noopener"`}>
        <span class="sp-sop-ico">${ico(x.i)}</span><h3>${x.t}</h3><p>${esc(x.d).replace("@", "<wbr>@")}</p>
      </a>`).join("");
  }
  pintarSoporte();
  U.$("#pie-contacto").insertAdjacentHTML("beforeend", `
    <a href="${wa()}" target="_blank" rel="noopener">${ico("whatsapp")}<span>${esc(C.whatsappVer)}</span></a>
    <a href="mailto:${C.correo}">${ico("mail")}<span>${esc(C.correo).replace("@", "<wbr>@")}</span></a>
    <a href="${C.facebook}" target="_blank" rel="noopener">${ico("facebook")}<span>Facebook del club</span></a>`);
  U.$("#anio").textContent = new Date().getFullYear();

  /* ---------- interacciones ---------- */
  const cab = U.$("#cabecera");
  const alScroll = () => cab.classList.toggle("solida", scrollY > 30);
  addEventListener("scroll", alScroll, { passive: true }); alScroll();
  const btn = U.$("#menu-btn"), menu = U.$("#menu");
  btn.addEventListener("click", () => { const abierto = menu.classList.toggle("abierto"); btn.setAttribute("aria-expanded", abierto); cab.classList.toggle("menu-abierto", abierto); });
  menu.addEventListener("click", e => { if (e.target.closest("a")) { menu.classList.remove("abierto"); cab.classList.remove("menu-abierto"); btn.setAttribute("aria-expanded", false); } });

  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
  function observar(els) { els.forEach(el => io.observe(el)); }
  observar(U.$$(".rv"));

  // barra fija en el celular: aparece al pasar el premio y se esconde en la zona de pago y en el pie
  const barra = U.$("#sp-barra");
  // (también en la consulta por DNI: con el teclado abierto taparía el buscador y el resultado)
  const vis = { premio: true, pago: false, consulta: false, pie: false };
  const io2 = new IntersectionObserver(es => { es.forEach(e => { vis[e.target.dataset.barra] = e.isIntersecting; }); barra.hidden = terminado() || cancelado || vis.premio || vis.pago || vis.consulta || vis.pie; });
  [["premio", "#premio"], ["pago", "#pago"], ["consulta", "#consulta"], ["pie", ".pie"]].forEach(([k, s]) => { const el = U.$(s); el.dataset.barra = k; io2.observe(el); });

  // el dibujo del premio sigue al puntero (solo escritorio)
  if (!quieto && matchMedia("(pointer:fine)").matches) {
    addEventListener("pointermove", e => {
      const premio = U.$("#sp-arte .premio-arte");
      if (!premio) return;
      const x = e.clientX / innerWidth - 0.5, y = e.clientY / innerHeight - 0.5;
      premio.style.transform = `translate3d(${x * -12}px, ${y * -8}px, 0) rotate(${x * 4}deg)`;
    }, { passive: true });
  }

  /* ---------- arranque ---------- */
  pintar();
  pintarMis();
  desdeEnlace();
  const tope = new Promise(r => setTimeout(() => r(null), 6000)); // sin respuesta en 6 s: queda el modo WhatsApp
  Promise.race([Promise.all([G.leerPublico("sorteo"), G.leerPublico("eventos")]), tope]).then(res => {
    const [d, evs] = res || [null, null];
    pub = d;
    if (evs && Array.isArray(evs.lista)) {
      const delPanel = evs.lista.find(e => e && e.pagina && /^\d{4}-\d{2}-\d{2}$/.test(e.fecha || ""));
      if (delPanel) ev = delPanel; else cancelado = true;
    }
    cargado = true;
    pintarCabecera(); pintarSoporte(); pintar();
    barra.hidden = barra.hidden || cancelado || terminado();
  });
})();
