/* =========================================================
   Venta por la página del sorteo (laoficinafc.org.pe/sorteo)
   Cada rifa puede reservar un bloque de números para la web.
   El comprador envía sus datos y la captura del Yape; un
   administrador valida el pago y el panel le asigna los
   siguientes números libres del bloque, en orden.
   ========================================================= */
(function () {
  const { U, Store, Auth } = LO;
  const ico = LO.ico, esc = U.esc;
  const R = LO.Rifa, EST = LO.EST_RIFA;
  const W = LO.VentaWeb = {};
  const URL_SORTEO = "https://laoficinafc.org.pe/sorteo";

  W.codigo = id => String(id).slice(0, 8).toUpperCase();
  W.urlConsulta = () => `${URL_SORTEO}#consulta`;
  // números web validados antes de la consulta por DNI: se les pone el DNI de su solicitud (una vez, al entrar un admin)
  W.completarDni = () => {
    const porId = new Map((Store.data.solicitudes || []).map(s => [s.id, s]));
    let cambio = 0;
    Store.data.rifas.forEach(r => Object.values(r.numeros || {}).forEach(x => {
      const s = x && x.web && !x.dni && porId.get(x.web);
      const dni = s && U.dniNormal(s.dni);
      if (dni && U.dniValido(dni)) { x.dni = dni; cambio++; }
    }));
    return cambio;
  };
  W.libres = r => { const out = []; if (r.web) for (let n = r.web.desde; n <= r.web.hasta; n++) if (!r.numeros[n]) out.push(n); return out; };
  W.resumen = r => {
    const c = { V: 0, C: 0, R: 0 };
    if (r.web) for (let n = r.web.desde; n <= r.web.hasta; n++) { const x = r.numeros[n]; if (x) c[x.s]++; }
    const total = r.web ? r.web.hasta - r.web.desde + 1 : 0, vendidos = c.V + c.C + c.R;
    return { ...c, total, vendidos, libres: total - vendidos, porRendir: c.C * r.precio };
  };
  W.solicitudes = (r, estado) => (Store.data.solicitudes || []).filter(s => s.rifa === r.id && (!estado || s.estado === estado));
  W.pendientes = () => (Store.data.solicitudes || []).filter(s => s.estado === "pendiente");
  W.rifaWeb = () => Store.data.rifas.find(r => r.web && r.web.activa && !r.sorteo && r.estado !== "cancelada") || null;

  const hace = iso => {
    const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
    if (min < 1) return "ahora";
    if (min < 60) return `hace ${min} min`;
    const h = Math.round(min / 60);
    if (h < 24) return `hace ${h} h`;
    const d = new Date(iso);
    return `${d.getDate()} ${U.MESES[d.getMonth()].slice(0, 3)} · ${U.pad(d.getHours())}:${U.pad(d.getMinutes())}`;
  };
  const ESTADOS = { pendiente: ["Por validar", "warn"], validada: ["Validada", "ok"], rechazada: ["Rechazada", "bad"], anulada: ["Anulada", "gris"] };
  const enlaceTicket = id => `${URL_SORTEO}#ticket/${id}`;
  const wa = (cel, txt) => `https://wa.me/51${String(cel).replace(/\D/g, "").slice(-9)}?text=${encodeURIComponent(txt)}`;
  const nube = () => { if (!LO.Nube || !LO.Nube.resolverSolicitud) throw new Error("Sin conexión con la nube"); return LO.Nube; };

  /* ---------------- tarjeta dentro de Rifas ---------------- */
  const filaSol = (r, x) => {
    const [et, cls] = ESTADOS[x.estado] || [x.estado, "gris"];
    const nums = (x.numeros || []).map(n => R.fmt(r, n));
    return `<article class="vw-sol vw-${cls}">
      <div class="vw-cod"><b class="mono">${W.codigo(x.id)}</b><small>${hace(x.creado)}</small></div>
      <div class="vw-info">
        <h4>${esc(x.nombre)}</h4>
        <p>DNI ${esc(x.dni)} · ${ico("whatsapp")} ${esc(x.cel)}</p>
        <p><b>${x.cantidad} ${x.cantidad === 1 ? "ticket" : "tickets"}</b> · ${U.soles(x.cantidad * r.precio)}${nums.length ? ` · <span class="mono">${nums.join(", ")}</span>` : ""}${x.motivo ? ` · <i>${esc(x.motivo)}</i>` : ""}</p>
      </div>
      <div class="vw-acc">${x.estado === "pendiente"
        ? `<button class="btn btn-verde btn-sm" data-vw="validar" data-id="${x.id}">${ico("check")}<span>Revisar y validar</span></button><button class="btn btn-suave btn-sm" data-vw="rechazar" data-id="${x.id}">${ico("x")}<span>Rechazar</span></button>`
        : `<span class="vw-chip vw-${cls}">${et}</span>
           <button class="btn-icono" data-vw="comp" data-id="${x.id}" title="Ver la captura del Yape" aria-label="Ver la captura del Yape">${ico("camera")}</button>
           ${x.estado === "validada" ? `<button class="btn-icono" data-vw="avisar" data-id="${x.id}" title="Enviarle sus números por WhatsApp" aria-label="Enviarle sus números por WhatsApp">${ico("whatsapp")}</button>
           <button class="btn-icono" data-vw="anular" data-id="${x.id}" title="Anular y liberar sus números" aria-label="Anular y liberar sus números">${ico("refresh")}</button>` : ""}`}
      </div>
    </article>`;
  };

  W.tarjeta = r => {
    if (!Auth.esAdmin()) return "";
    if (!r.web) {
      if (r.sorteo || r.estado === "cancelada") return "";
      return `<section class="tarjeta vw">
        <header class="tarjeta-cab"><h2>${ico("world")} Venta por la página web</h2></header>
        <div class="vw-intro">
          <p>Que cualquiera compre su ticket desde <b>laoficinafc.org.pe/sorteo</b>: llena sus datos y sube la captura del Yape. Tú revisas el pago aquí y el panel le asigna sus números en orden, de un bloque reservado para la web. La página muestra el precio de esta rifa (${U.soles(r.precio)}).</p>
          <button class="btn btn-rojo" data-vw="activar">${ico("world")}<span>Activar venta web</span></button>
        </div>
      </section>`;
    }
    const s = W.resumen(r);
    const pend = W.solicitudes(r, "pendiente");
    const enRevision = pend.reduce((t, x) => t + x.cantidad, 0);
    const hist = W.solicitudes(r).filter(x => x.estado !== "pendiente");
    const fin = r.sorteo || r.estado === "cancelada";
    const estado = r.estado === "cancelada" ? ["Rifa cancelada", "cancelada"] : r.sorteo ? ["Rifa sorteada", "cerrada"] : r.web.activa ? ["En venta", "abierta"] : ["Pausada", "cerrada"];
    return `<section class="tarjeta vw" id="venta-web">
      <header class="tarjeta-cab"><h2>${ico("world")} Venta por la página web</h2>
        <div class="acciones-cab">
          <span class="etiqueta-estado ${estado[1]}">${estado[0]}</span>
          <a class="btn btn-suave btn-sm" href="sorteo.html" target="_blank" rel="noopener">${ico("external")}<span>Ver página</span></a>
          ${fin ? "" : `<button class="btn btn-suave btn-sm" data-vw="pausar">${ico(r.web.activa ? "x" : "play")}<span>${r.web.activa ? "Pausar" : "Reanudar"}</span></button>
          <button class="btn btn-suave btn-sm" data-vw="ampliar">${ico("plus")}<span>Más números</span></button>`}
        </div></header>
      <div class="kpis vw-kpis">
        <div class="kpi"><span>Bloque web</span><b class="mono">${R.fmt(r, r.web.desde)}–${R.fmt(r, r.web.hasta)}</b><small>${s.total} números</small></div>
        <div class="kpi kpi-ok"><span>Asignados</span><b>${s.vendidos}</b><small>${U.soles(s.vendidos * r.precio)} por Yape</small></div>
        <div class="kpi"><span>Libres</span><b>${s.libres}</b><small>${enRevision ? `${enRevision} en revisión` : "listos para vender"}</small></div>
        <div class="kpi kpi-warn"><span>Por validar</span><b>${pend.length}</b><small>${pend.length ? `${enRevision} ${enRevision === 1 ? "ticket" : "tickets"}` : "al día"}</small></div>
      </div>
      ${s.C ? `<div class="vw-rendir"><p>${ico("receipt")}<span>Hay <b>${U.soles(s.porRendir)}</b> cobrados por Yape (${s.C} ${s.C === 1 ? "número" : "números"}) que aún no se entregan al tesorero.</span></p><button class="btn btn-verde btn-sm" data-vw="rendir">${ico("check")}<span>Registrar rendición</span></button></div>` : ""}
      <h3 class="sub-tarjeta">${ico("clock")} Solicitudes por validar</h3>
      ${pend.length ? `<div class="vw-lista">${pend.map(x => filaSol(r, x)).join("")}</div>` : `<div class="vacio-mini">${ico("check")}<span>No hay solicitudes pendientes. Las nuevas aparecen aquí solas.</span></div>`}
      ${hist.length ? `<details class="vw-hist"><summary>Historial · ${hist.length} ${hist.length === 1 ? "solicitud" : "solicitudes"}</summary><div class="vw-lista">${hist.map(x => filaSol(r, x)).join("")}</div></details>` : ""}
    </section>`;
  };

  /* ---------------- acciones ---------------- */
  W.click = (e, r) => {
    const b = e.target.closest("[data-vw]");
    if (!b) return false;
    const s = b.dataset.id && (Store.data.solicitudes || []).find(x => x.id === b.dataset.id);
    const acc = { activar, pausar, ampliar, rendir, validar, rechazar, comp: verCaptura, avisar, anular }[b.dataset.vw];
    if (acc) Promise.resolve(acc(r, s)).catch(err => { console.error(err); LO.toast(err.message || "No se pudo completar", "error"); });
    return true;
  };

  async function activar(r) {
    const desde = R.ultimo(r) + 1;
    const cant = await LO.modal({
      titulo: "Activar venta por la web",
      html: `<p class="texto-modal">La página del sorteo mostrará <b>${esc(r.titulo)}</b> a ${U.soles(r.precio)} por número, con un formulario para que cada comprador envíe sus datos y la captura del Yape. Cuando valides un pago, el panel le asigna los siguientes números libres del bloque web, en orden.</p>
        <label class="campo"><span>¿Cuántos números reservas para la web?</span><input type="number" name="cant" min="1" max="2000" step="1" value="100"></label>
        <p class="mini" data-rango>Serán del ${R.fmt(r, desde)} al ${R.fmt(r, desde + 99)}, después de los talonarios de los asociados.</p>`,
      alAbrir: m => { const i = m.querySelector("[name=cant]"), p = m.querySelector("[data-rango]"); i.oninput = () => { const k = Math.max(1, Math.round(+i.value || 1)); p.textContent = `Serán del ${R.fmt(r, desde)} al ${R.fmt(r, desde + k - 1)}, después de los talonarios de los asociados.`; }; },
      acciones: [{ t: "Cancelar", v: null, clase: "btn-suave" }, { t: "Activar venta web", v: m => Math.max(1, Math.min(2000, Math.round(+m.querySelector("[name=cant]").value || 100))) }]
    });
    if (!cant) return;
    Store.data.rifas.forEach(x => { if (x !== r && x.web && x.web.activa) x.web.activa = false; }); // una sola rifa a la vez en la página
    r.web = { desde, hasta: desde + cant - 1, activa: true };
    // la página del sorteo (y el botón "Ver sorteo" de la web) pasan a mostrar esta rifa
    Store.data.rifas.forEach(x => { if (x !== r && x.anuncio) x.anuncio.pagina = false; });
    r.anuncio = Object.assign({ corto: "", lugar: "Yurimaguas", hora: "", d: "", arte: "" }, r.anuncio || {}, { activo: true, pagina: true });
    Store.registrar(`Activó la venta web de la ${r.titulo} (números ${R.fmt(r, r.web.desde)} al ${R.fmt(r, r.web.hasta)})`);
    Store.guardar();
    LO.toast("Venta web activada: la página del sorteo ya muestra esta rifa");
  }

  async function pausar(r) {
    if (r.web.activa) {
      if (!(await LO.confirmar("Pausar la venta web", "La página del sorteo dejará de recibir solicitudes nuevas. Las que ya llegaron siguen aquí para validarlas.", "Pausar"))) return;
      r.web.activa = false;
    } else {
      Store.data.rifas.forEach(x => { if (x !== r && x.web && x.web.activa) x.web.activa = false; });
      r.web.activa = true;
    }
    Store.registrar(`${r.web.activa ? "Reanudó" : "Pausó"} la venta web de la ${r.titulo}`);
    Store.guardar();
  }

  async function ampliar(r) {
    if (Object.values(r.talonarios).some(t => t.desde > r.web.hasta)) return LO.toast("No se puede ampliar: ya hay talonarios entregados después del bloque web", "error");
    const extra = await LO.modal({
      titulo: "Más números para la web",
      html: `<p class="texto-modal">El bloque web va del ${R.fmt(r, r.web.desde)} al ${R.fmt(r, r.web.hasta)}. Los números nuevos se agregan al final.</p>
        <label class="campo"><span>¿Cuántos números más?</span><input type="number" name="extra" min="1" max="1000" step="1" value="50"></label>`,
      acciones: [{ t: "Cancelar", v: null, clase: "btn-suave" }, { t: "Agregar", v: m => Math.max(1, Math.min(1000, Math.round(+m.querySelector("[name=extra]").value || 50))) }]
    });
    if (!extra) return;
    r.web.hasta += extra;
    Store.registrar(`Amplió el bloque web de la ${r.titulo} hasta el ${R.fmt(r, r.web.hasta)}`);
    Store.guardar(); LO.toast(`Bloque web ampliado en ${extra} números`);
  }

  async function rendir(r) {
    const s = W.resumen(r);
    if (!s.C) return;
    if (!(await LO.confirmar("Rendición de la venta web", `Se entregan al tesorero <b>${U.soles(s.porRendir)}</b> cobrados por Yape (${s.C} ${s.C === 1 ? "número" : "números"}). Quedarán como rendidos.`, "Registrar rendición", "btn-verde"))) return;
    for (let n = r.web.desde; n <= r.web.hasta; n++) if (r.numeros[n] && r.numeros[n].s === "C") r.numeros[n].s = "R";
    Store.registrar(`Rendición de la venta web: ${U.soles(s.porRendir)} (${r.titulo})`);
    Store.guardar(); LO.toast("Rendición registrada");
  }

  // la captura la sube cualquiera desde la web: solo se acepta una imagen JPEG en base64 y se pone por DOM, nunca como HTML
  const capturaValida = img => typeof img === "string" && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(img);
  async function leerCaptura(id) { const img = await nube().comprobante(id); return capturaValida(img) ? img : null; }
  async function cargarCaptura(el, id) {
    try {
      const img = await leerCaptura(id);
      if (!img) { el.innerHTML = `<p class="mini">La captura no está disponible.</p>`; return; }
      const b = document.createElement("button");
      b.type = "button"; b.className = "vw-zoom"; b.setAttribute("aria-label", "Ampliar la captura");
      const i = new Image(); i.src = img; i.alt = "Captura del pago por Yape";
      b.append(i); b.onclick = () => visor(img);
      el.replaceChildren(b);
    } catch (err) { el.innerHTML = `<p class="mini">No se pudo cargar la captura (${esc(err.code || err.message)}).</p>`; }
  }
  function visor(src) {
    const v = document.createElement("div");
    v.className = "cw-visor vw-visor"; v.setAttribute("role", "dialog"); v.setAttribute("aria-label", "Captura del pago");
    v.innerHTML = `<button class="btn-icono cw-cerrar" aria-label="Cerrar">${ico("x")}</button>`;
    const i = new Image(); i.src = src; i.alt = ""; v.prepend(i);
    const cerrar = ev => { if (ev.type === "keydown" && ev.key !== "Escape") return; ev.stopPropagation(); v.remove(); removeEventListener("keydown", cerrar, true); };
    v.addEventListener("click", cerrar); addEventListener("keydown", cerrar, true);
    document.body.append(v);
  }
  const verCaptura = (r, s) => s && leerCaptura(s.id).then(img => img ? visor(img) : LO.toast("La captura no está disponible", "error"));

  const datosHtml = (r, s) => `<dl class="vw-datos">
      <dt>Código</dt><dd class="mono">${W.codigo(s.id)}</dd>
      <dt>Comprador</dt><dd>${esc(s.nombre)}</dd>
      <dt>DNI / CE</dt><dd>${esc(s.dni)}</dd>
      <dt>WhatsApp</dt><dd>${esc(s.cel)}</dd>
      <dt>Tickets</dt><dd>${s.cantidad} × ${U.soles(r.precio)} = <b>${U.soles(s.cantidad * r.precio)}</b></dd>
      <dt>Enviada</dt><dd>${hace(s.creado)}</dd>
    </dl>`;

  async function validar(r, s) {
    if (!s || s.estado !== "pendiente") return;
    const libres = W.libres(r);
    if (libres.length < s.cantidad) return LO.toast(`Solo quedan ${libres.length} números web libres: agrega más números o rechaza la solicitud`, "error");
    const propuestos = libres.slice(0, s.cantidad);
    const ok = await LO.modal({
      titulo: "Revisar el pago",
      ancho: "modal-ancho",
      html: `<div class="vw-validar">
          <div class="vw-captura" data-captura><span class="giro" aria-hidden="true"></span></div>
          <div>${datosHtml(r, s)}
            <p class="vw-aviso">${ico("alert")}<span>Antes de validar, confirma en tu Yape que llegó un pago de <b>${U.soles(s.cantidad * r.precio)}</b> a nombre de este comprador.</span></p>
            <p class="mini">Se le asignarán los números <b class="mono">${propuestos.map(n => R.fmt(r, n)).join(", ")}</b>.</p>
          </div>
        </div>`,
      alAbrir: m => cargarCaptura(m.querySelector("[data-captura]"), s.id),
      acciones: [{ t: "Cancelar", v: null, clase: "btn-suave" }, { t: "Validar y asignar números", v: true, clase: "btn-verde" }]
    });
    if (!ok) return;
    const nums = W.libres(r).slice(0, s.cantidad); // otra vez, por si algo cambió mientras se revisaba
    if (nums.length < s.cantidad) return LO.toast("Ya no alcanzan los números libres del bloque web", "error");
    // con su DNI, el comprador también encuentra estos números en la consulta de la página del sorteo
    nums.forEach(n => { r.numeros[n] = { s: "C", comprador: s.nombre, cel: s.cel, ...(U.dniValido(U.dniNormal(s.dni)) ? { dni: U.dniNormal(s.dni) } : {}), f: U.hoy(), web: s.id }; });
    const fmt = nums.map(n => R.fmt(r, n));
    Store.registrar(`Validó la solicitud web ${W.codigo(s.id)} de ${s.nombre}: ${fmt.join(", ")} (${r.titulo})`);
    Store.guardar();
    nube().resolverSolicitud(s.id,
      { estado: "validada", numeros: nums, resuelto: new Date().toISOString(), por: Auth.usuario().usuario },
      { estado: "validada", numeros: fmt, titulo: r.titulo, nombre: U.primerNombre(s.nombre), fechaSorteo: r.fechaSorteo })
      .catch(err => LO.toast("Los números quedaron asignados, pero no se pudo actualizar el ticket: " + err.message, "error"));
    avisar(r, { ...s, numeros: nums }, true);
  }

  function mensajeValidado(r, s) {
    const fmt = (s.numeros || []).map(n => R.fmt(r, n));
    return `Hola ${U.primerNombre(s.nombre)}, La Oficina FC validó tu pago. Tus ${fmt.length === 1 ? "número" : "números"} para *${r.titulo}*: ${fmt.join(", ")}.\nSorteo: ${U.fechaLarga(r.fechaSorteo)}, en vivo por el Facebook del club.\nTu ticket: ${enlaceTicket(s.id)}\nTambién puedes consultar tus números con tu DNI en ${W.urlConsulta()}\n¡Mucha suerte!`;
  }
  async function avisar(r, s, recien) {
    if (!s) return;
    const fmt = (s.numeros || []).map(n => R.fmt(r, n));
    await LO.modal({
      titulo: recien ? "Pago validado" : "Números asignados",
      html: `<div class="vw-asignados"><span>${esc(s.nombre)}</span><div>${(s.numeros || []).map((n, i) => `<button type="button" class="mono" data-tk-n="${n}" title="Ver el ticket N.° ${fmt[i]}">${fmt[i]}</button>`).join("")}</div><small>Toca un número para ver o descargar su ticket</small></div>
        <p class="texto-modal">Su ticket ya figura como validado en la página del sorteo. Envíale sus números por WhatsApp:</p>
        <a class="btn btn-verde btn-bloque" href="${wa(s.cel, mensajeValidado(r, s))}" target="_blank" rel="noopener">${ico("whatsapp")}<span>Enviar a ${esc(U.primerNombre(s.nombre))} por WhatsApp</span></a>`,
      alAbrir: m => m.addEventListener("click", e => { const b = e.target.closest("[data-tk-n]"); if (b && LO.Ticket) LO.Ticket.ver(r, +b.dataset.tkN); }),
      acciones: [{ t: "Listo", v: true }]
    });
  }

  const MOTIVOS = ["No encontramos el pago en Yape", "El monto no coincide con los tickets", "La captura no se lee bien", "Solicitud repetida"];
  async function rechazar(r, s) {
    if (!s || s.estado !== "pendiente") return;
    const motivo = await LO.modal({
      titulo: "Rechazar solicitud",
      ancho: "modal-ancho",
      html: `<div class="vw-validar">
          <div class="vw-captura" data-captura><span class="giro" aria-hidden="true"></span></div>
          <div>${datosHtml(r, s)}
            <label class="campo"><span>Motivo (lo verá el comprador)</span>
              <select class="select" name="motivo">${MOTIVOS.map(t => `<option>${t}</option>`).join("")}<option value="otro">Otro motivo…</option></select></label>
            <label class="campo" data-otro hidden><span>Escribe el motivo</span><input name="otro" maxlength="120"></label>
          </div>
        </div>`,
      alAbrir: m => { cargarCaptura(m.querySelector("[data-captura]"), s.id); const sel = m.querySelector("[name=motivo]"); sel.onchange = () => { m.querySelector("[data-otro]").hidden = sel.value !== "otro"; }; },
      acciones: [{ t: "Cancelar", v: null, clase: "btn-suave" }, {
        t: "Rechazar", clase: "btn-rojo",
        antes: m => { if (m.querySelector("[name=motivo]").value === "otro" && !m.querySelector("[name=otro]").value.trim()) { LO.toast("Escribe el motivo", "error"); return false; } },
        v: m => { const v = m.querySelector("[name=motivo]").value; return v === "otro" ? m.querySelector("[name=otro]").value.trim() : v; }
      }]
    });
    if (!motivo) return;
    await nube().resolverSolicitud(s.id,
      { estado: "rechazada", motivo, resuelto: new Date().toISOString(), por: Auth.usuario().usuario },
      { estado: "rechazada", motivo, titulo: r.titulo, nombre: U.primerNombre(s.nombre) });
    Store.registrar(`Rechazó la solicitud web ${W.codigo(s.id)} de ${s.nombre}: ${motivo}`);
    Store.guardar(true);
    const txt = `Hola ${U.primerNombre(s.nombre)}, no pudimos validar tu solicitud ${W.codigo(s.id)} para *${r.titulo}*: ${motivo}.\nEscríbenos por aquí para resolverlo.`;
    await LO.modal({
      titulo: "Solicitud rechazada",
      html: `<p class="texto-modal">Su ticket figura como rechazado en la página del sorteo, con el motivo. Si quieres, avísale por WhatsApp:</p>
        <a class="btn btn-suave btn-bloque" href="${wa(s.cel, txt)}" target="_blank" rel="noopener">${ico("whatsapp")}<span>Avisar a ${esc(U.primerNombre(s.nombre))}</span></a>`,
      acciones: [{ t: "Listo", v: true }]
    });
  }

  async function anular(r, s) {
    if (!s || s.estado !== "validada") return;
    const nums = (s.numeros || []).filter(n => r.numeros[n] && r.numeros[n].web === s.id);
    if (!(await LO.confirmar("Anular solicitud validada", `Se liberarán ${nums.length ? `los números <b>${nums.map(n => R.fmt(r, n)).join(", ")}</b>` : "sus números"} de ${esc(s.nombre)} y su ticket figurará como anulado. Úsalo solo si el pago no era válido o se devolvió el dinero.`, "Anular"))) return;
    nums.forEach(n => { delete r.numeros[n]; });
    Store.registrar(`Anuló la solicitud web ${W.codigo(s.id)} de ${s.nombre} y liberó ${nums.length} números`);
    Store.guardar();
    await nube().resolverSolicitud(s.id,
      { estado: "anulada", resuelto: new Date().toISOString(), por: Auth.usuario().usuario },
      { estado: "anulada", titulo: r.titulo, nombre: U.primerNombre(s.nombre) });
    LO.toast("Solicitud anulada y números liberados");
  }

  /* ---------------- aviso en Inicio ---------------- */
  W.avisoInicio = () => {
    if (!Auth.esAdmin()) return "";
    const p = W.pendientes();
    if (!p.length) return "";
    const rid = p[0].rifa;
    return `<a class="aviso-web" href="#/panel/rifas/${encodeURIComponent(rid)}">${ico("world")}<span><b>${p.length} ${p.length === 1 ? "solicitud" : "solicitudes"} de la página web por validar</b><small>Revisa el pago en tu Yape y asigna los números.</small></span>${ico("arrowR")}</a>`;
  };
})();
