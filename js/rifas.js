/* =========================================================
   Rifas: talonarios por asociado, ventas, rendición al
   tesorero, sorteo animado y acta del sorteo.
   ========================================================= */
(function () {
  const { U, Store, Auth } = LO;
  const ico = LO.ico, esc = U.esc;

  const EST = LO.EST_RIFA = {
    V: { t: "Vendido · por cobrar", c: "warn" },
    C: { t: "Cobrado · por rendir", c: "info" },
    R: { t: "Rendido al tesorero", c: "ok" }
  };

  const R = LO.Rifa = {};
  R.lista = () => Store.data.rifas.slice().sort((a, b) => b.mes.localeCompare(a.mes) || b.creado.localeCompare(a.creado));
  R.cancelada = r => !!r && r.estado === "cancelada";
  // cancelada o ya sorteada: no se vende ni se cambia la numeración
  R.cerrada = r => !!r && (!!r.sorteo || R.cancelada(r));
  R.activa = () => { const l = R.lista().filter(r => !R.cancelada(r)); return l.find(r => r.estado === "abierta") || l[0] || null; };
  // ¿sale en la página web? (Próximo evento y botón "Ver sorteo")
  R.enWeb = r => !!(r.anuncio && r.anuncio.activo) && !R.cerrada(r);
  // lo que se publica en publico/eventos (y lo que ve al instante un administrador al volver a la web)
  R.eventosWeb = (rifas = Store.data.rifas) => (rifas || []).filter(R.enWeb).map(r => ({
    id: r.evento || "rifa-" + r.id, rifa: r.id, t: r.titulo, corto: r.anuncio.corto || "", fecha: r.fechaSorteo, hora: r.anuncio.hora || "",
    lugar: r.anuncio.lugar || "", d: r.anuncio.d || "", premio: r.anuncio.arte || "", pagina: r.anuncio.pagina ? "sorteo.html" : "" }));
  R.vendedor = (r, n) => { const e = Object.entries(r.talonarios).find(([, t]) => n >= t.desde && n <= t.hasta); return e ? e[0] : null; };
  R.ultimo = r => Math.max(0, ...Object.values(r.talonarios).map(t => t.hasta), r.web ? r.web.hasta : 0);
  R.digitos = r => String(R.ultimo(r)).length;
  R.fmt = (r, n) => String(n).padStart(Math.max(3, R.digitos(r)), "0");
  R.totalNumeros = r => Object.values(r.talonarios).reduce((s, t) => s + (t.hasta - t.desde + 1), 0) + (r.web ? r.web.hasta - r.web.desde + 1 : 0);
  // números del bloque que se vende en la página del sorteo (no son de ningún talonario)
  R.esWeb = (r, n) => !!r.web && n >= r.web.desde && n <= r.web.hasta;
  // talonarios u otros bloques con los que se cruzaría el rango [d, h] (salvo el del propio asociado)
  R.choques = (r, d, h, salvo) => {
    const out = Object.entries(r.talonarios).filter(([id, t]) => id !== salvo && t.desde <= h && d <= t.hasta)
      .map(([id, t]) => { const a = Store.asociado(id); return `${a ? U.nombreDe(a.nombre) : "otro talonario"} (${R.fmt(r, t.desde)}–${R.fmt(r, t.hasta)})`; });
    if (r.web && r.web.desde <= h && d <= r.web.hasta) out.push(`la venta web (${R.fmt(r, r.web.desde)}–${R.fmt(r, r.web.hasta)})`);
    return out;
  };
  R.vendidosEn = (r, d, h) => Object.keys(r.numeros).map(Number).filter(n => n >= d && n <= h).sort((a, b) => a - b);
  // rifas en las que el asociado tiene talonario: primero las que siguen en venta
  R.deAsociado = aid => R.lista().filter(r => r.talonarios[aid]).sort((a, b) => (R.cancelada(a) - R.cancelada(b)) || (!!a.sorteo - !!b.sorteo));
  R.nombreVendedor = (r, id, n, corto) => { const v = Store.asociado(id); return v ? (corto ? U.nombreCorto(v.nombre) : v.nombre) : R.esWeb(r, n) ? "Página web" : "—"; };
  R.resumen = r => {
    const c = { V: 0, C: 0, R: 0 };
    Object.values(r.numeros).forEach(x => c[x.s]++);
    const vendidos = c.V + c.C + c.R;
    return { ...c, vendidos, total: R.totalNumeros(r), recaudado: (c.C + c.R) * r.precio, caja: c.R * r.precio, porRendir: c.C * r.precio, porCobrar: c.V * r.precio, bruto: vendidos * r.precio };
  };
  R.porAsociado = r => Object.entries(r.talonarios).map(([id, t]) => {
    const c = { V: 0, C: 0, R: 0 };
    for (let n = t.desde; n <= t.hasta; n++) { const x = r.numeros[n]; if (x) c[x.s]++; }
    const asignados = t.hasta - t.desde + 1, vendidos = c.V + c.C + c.R;
    return { id, a: Store.asociado(id), t, asignados, vendidos, pct: Math.round(100 * vendidos / asignados), ...c, porCobrar: c.V * r.precio, porRendir: c.C * r.precio, rendido: c.R * r.precio };
  }).filter(x => x.a).sort((x, y) => y.vendidos - x.vendidos || x.a.nombre.localeCompare(y.a.nombre, "es"));
  /* Consulta por DNI en la página del sorteo: cada número vendido con DNI se publica en
     consultas/{huella del DNI} (lo arma nube.js). Solo lo que el comprador necesita ver:
     rifa, número, si está pagado, su nombre abreviado y quién se lo vendió. Nunca el DNI ni el celular. */
  R.estadoPublico = r => R.cancelada(r) ? "cancelada" : !r.sorteo ? "abierta" : r.estado === "cerrada" ? "sorteada" : "sorteando";
  // nombreDe(id): nombre del asociado según la nube (nube.js arma el índice con lo último sabido allí)
  R.entradaConsulta = (r, n, x, nombreDe) => {
    const z = r.sorteo && (r.sorteo.resultados || []).find(g => g.n === n);
    const p = z && (r.premios || []).find(q => q.id === z.premioId);
    const vid = R.vendedor(r, n), vn = vid && (nombreDe ? nombreDe(vid) : (Store.asociado(vid) || {}).nombre);
    const e = { t: r.titulo || "Rifa", fs: r.fechaSorteo || "", x: R.estadoPublico(r), n: R.fmt(r, n), s: x.s, c: U.nombreReservado(x.comprador), v: vn ? U.nombreCorto(vn) : R.esWeb(r, n) ? "Página web" : "La Oficina FC", f: x.f || "" };
    if (z) e.g = p ? `${r.premios.indexOf(p) + 1}° premio: ${p.nombre}` : "Premio";
    return e;
  };
  // último comprador registrado con ese DNI (en cualquier rifa): para no volver a escribir su nombre y celular
  R.compradorPorDni = dni => {
    let mejor = null;
    Store.data.rifas.forEach(r => Object.values(r.numeros || {}).forEach(x => { if (x && x.dni === dni && (!mejor || String(x.f || "") >= String(mejor.f || ""))) mejor = x; }));
    return mejor;
  };
  // lo que está en caja del tesorero por rifas (una rifa cancelada no suma: ese dinero se devuelve)
  R.totalCampus = () => Store.data.rifas.filter(r => !R.cancelada(r)).reduce((s, r) => s + R.resumen(r).caja, 0);

  /* Quién firma las actas por cada cargo: el asociado activo que lo tiene en el panel (Asociados →
     "Cargo en la Junta"). La Junta se elige cada diciembre: basta con cambiar el cargo ahí y las actas
     salen con los nuevos nombres. Un asociado puede tener varios ("Coordinador ejecutivo · Capitán") y
     da igual el género ("Tesorera" vale por "Tesorero"). Solo si nadie tiene cargo en el panel (datos
     sin cargar) se usa la Junta de contenido.js. Un cargo que nadie tiene queda en blanco para firmar a mano. */
  const claveCargo = s => U.normal(s).split(/\s+/).map(w => w.replace(/[aeo]$/, "")).join(" ");
  const cargosDe = a => String(a.cargo || "").split(/\s*[·,;\/]\s*/).map(x => x.trim()).filter(Boolean);
  R.junta = () => {
    const activos = (Store.data.asociados || []).filter(a => a.activo !== false && cargosDe(a).length);
    return LO.JUNTA.miembros.map(m => {
      if (!activos.length) return { cargo: m.cargo, etiqueta: m.cargo, nombre: m.nombre || "" };
      const con = activos.map(a => ({ a, c: cargosDe(a).find(c => claveCargo(c) === claveCargo(m.cargo)) })).filter(x => x.c);
      // dos con el mismo cargo (se puso al nuevo y no se le quitó al anterior): manda el que no es el de 2025-2026
      const x = con.find(y => U.normal(y.a.nombre) !== U.normal(m.nombre)) || con[0];
      return { cargo: m.cargo, etiqueta: x ? x.c : m.cargo, nombre: x ? U.nombreDe(x.a.nombre) : "" };
    });
  };
  R.firmante = cargo => Store.data.demo ? null : R.junta().find(m => m.cargo === cargo) || null;
  // características de un premio (p.ficha): estados sugeridos y la línea corta que las resume
  R.ESTADOS_BIEN = ["Nuevo, en caja sellada", "Nuevo, caja abierta para revisarlo", "Usado, en buen estado"];
  R.resumenFicha = f => {
    if (!f) return "";
    if (f.efectivo) return "Dinero en efectivo";
    return [f.marca, f.modelo, f.serie ? `serie ${f.serie}` : ""].filter(Boolean).join(" · ");
  };
  // los tres que firman las actas por el club. Se guardan con el acta al hacerse: un acta ya firmada
  // no cambia de nombres cuando cambia la Junta
  R.firmasActa = () => ["Presidente", "Tesorero", "Director jurídico"].map(c => {
    const f = R.firmante(c);
    return { cargo: c, etiqueta: f && f.nombre ? f.etiqueta : c, nombre: (f && f.nombre) || "" };
  });

  /* Eventos que nacieron en la web antes de existir en el panel (LO.EVENTOS con deRifa): el primer
     administrador que entra los convierte en rifas, una sola vez (club.importados). Así se editan,
     cancelan o eliminan desde Rifas y la web los sigue. */
  R.importarEventos = () => {
    const d = Store.data, c = d.club;
    if (!Array.isArray(c.importados)) c.importados = [];
    let cambio = false;
    (LO.EVENTOS || []).filter(ev => ev.deRifa && !c.importados.includes(ev.id)).forEach(ev => {
      c.importados.push(ev.id); cambio = true;
      if (d.rifas.some(r => r.evento === ev.id)) return;
      d.rifas.push({
        id: U.uid(), titulo: ev.t, mes: ev.fecha.slice(0, 7), fechaSorteo: ev.fecha,
        precio: (LO.SORTEO && LO.SORTEO.precio) || c.precioRifa || 5, porAsociado: c.cuotaRifa || 20,
        premios: [{ id: U.uid(), nombre: ev.premioNombre || ev.t, valor: 0 }],
        talonarios: {}, numeros: {}, sorteo: null, estado: "abierta", creado: new Date().toISOString(), evento: ev.id,
        anuncio: { activo: true, pagina: !!ev.pagina, corto: ev.corto || "", lugar: ev.lugar || "", hora: ev.hora || "", d: ev.d || "", arte: ev.premio || "" }
      });
      Store.registrar(`Pasó a Rifas el "${ev.t}" (antes solo estaba en la página web)`);
    });
    return cambio;
  };

  const diasPara = f => U.diasEntre(U.hoy(), f);
  const cuentaRegresiva = f => { const d = diasPara(f); return d > 1 ? `Faltan ${d} días` : d === 1 ? "Es mañana" : d === 0 ? "Es hoy" : `Fue hace ${-d} días`; };

  R.htmlPodio = r => {
    const top = R.porAsociado(r).filter(x => x.vendidos).slice(0, 3);
    if (!top.length) return `<div class="vacio-mini">${ico("trophy")}<span>Todavía no hay ventas registradas.</span></div>`;
    const orden = [top[1], top[0], top[2]];
    return `<div class="podio">${orden.map((x, i) => x ? `<div class="escalon e${[2, 1, 3][i]}">
      <span class="avatar ${i === 1 ? "lg" : ""}">${U.iniciales(x.a.nombre)}</span>
      <b>${esc(U.nombreDe(x.a.nombre))}</b><small>${x.vendidos} números</small>
      <div class="bloque"><span>${[2, 1, 3][i]}</span></div></div>` : `<div class="escalon vacio"></div>`).join("")}</div>`;
  };

  R.htmlCampus = () => {
    const total = R.totalCampus(), meta = Store.data.club.metaCampus || 1;
    const p = Math.min(100, total / meta * 100);
    return `<div class="campus-meter">
      <div class="cm-top"><span>${ico("flag")} Rumbo al Campus La Oficina</span><b>${U.solesCorto(total)} <small>de ${U.solesCorto(meta)}</small></b></div>
      <div class="cm-barra"><i style="width:${p.toFixed(1)}%"></i>${[25, 50, 75].map(h => `<em style="left:${h}%"></em>`).join("")}</div>
      <p class="mini">${p.toFixed(1)}% de la meta, sumando lo que ya está en caja del tesorero por todas las rifas.</p>
    </div>`;
  };

  /* ---------------- crear / editar rifa ---------------- */
  async function editarRifa(r) {
    const nueva = !r;
    const c = Store.data.club;
    const ym = U.mesActual();
    const [y, m] = ym.split("-").map(Number);
    const base = r || { titulo: `Rifa de ${U.mesLabel(ym).toLowerCase()}`, mes: ym, precio: c.precioRifa || 5, porAsociado: c.cuotaRifa || 20, fechaSorteo: U.toISO(new Date(y, m, 0)), premios: [{ id: U.uid(), nombre: "", valor: "" }] };
    const an = Object.assign({ activo: false, pagina: false, corto: "", lugar: "Yurimaguas", hora: "", d: "", arte: "" }, base.anuncio || {});
    // cada premio con sus características (marca, modelo, serie...): se escriben al comprarlo y llegan
    // llenas a la ventana de entrega y al acta
    const filaPremio = (p, i) => {
      const f = p.ficha || {};
      return `<div class="premio-item" data-pid="${p.id}">
        <div class="premio-fila"><span class="lugar">${i + 1}°</span><input class="pr-nom" placeholder="Producto (ej.: canasta, balón, parrillada)" value="${esc(p.nombre)}"><input class="pr-val" type="number" min="0" step="1" placeholder="Valor S/" value="${esc(p.valor)}"><button type="button" class="btn-icono" data-quitar aria-label="Quitar premio">${ico("trash")}</button></div>
        <button type="button" class="pr-ficha-btn" data-ficha aria-expanded="false">${ico("list")}<span>Características del premio</span><small data-ficha-resumen>${esc(R.resumenFicha(f))}</small>${ico("chevD", "pr-chev")}</button>
        <div class="pr-ficha form-grid" hidden>
          <label class="check col-2"><input type="checkbox" data-f="efectivo" ${f.efectivo ? "checked" : ""}><span>Es dinero en efectivo (el valor es el monto que se entrega)</span></label>
          <div class="pr-ficha-bien col-2 form-grid" ${f.efectivo ? "hidden" : ""}>
            <label class="campo"><span>Marca</span><input data-f="marca" value="${esc(f.marca || "")}"></label>
            <label class="campo"><span>Modelo</span><input data-f="modelo" value="${esc(f.modelo || "")}"></label>
            <label class="campo"><span>N.° de serie o IMEI</span><input data-f="serie" value="${esc(f.serie || "")}" autocomplete="off"></label>
            <label class="campo"><span>Estado</span><input data-f="estado" list="estados-bien" value="${esc(f.estado || "")}" placeholder="${esc(R.ESTADOS_BIEN[0])}"></label>
            <label class="campo col-2"><span>Accesorios</span><input data-f="accesorios" value="${esc(f.accesorios || "")}" placeholder="Ej.: 1 mando, cable HDMI, cable de poder"></label>
            <label class="check col-2"><input type="checkbox" data-f="garantia" ${f.garantia ? "checked" : ""}><span>Tiene comprobante de compra o certificado de garantía para entregar al ganador</span></label>
          </div>
        </div>
      </div>`;
    };
    const leerFicha = it => {
      const g = k => it.querySelector(`[data-f="${k}"]`);
      if (g("efectivo").checked) return { efectivo: true };
      const f = { marca: g("marca").value.trim(), modelo: g("modelo").value.trim(), serie: g("serie").value.trim(), estado: g("estado").value.trim(), accesorios: g("accesorios").value.trim(), garantia: g("garantia").checked };
      Object.keys(f).forEach(k => { if (!f[k]) delete f[k]; });
      return f;
    };
    const res = await LO.modal({
      titulo: nueva ? "Nueva rifa" : "Editar rifa",
      ancho: "modal-ancho",
      html: `<form class="form-grid" onsubmit="return false">
        <label class="campo col-2"><span>Nombre de la rifa</span><input name="titulo" value="${esc(base.titulo)}" required></label>
        <label class="campo"><span>Mes</span><input type="month" name="mes" value="${base.mes}"></label>
        <label class="campo"><span>Fecha del sorteo</span><input type="date" name="fecha" value="${base.fechaSorteo}"></label>
        <label class="campo"><span>Precio por número (S/)</span><input type="number" name="precio" min="0.5" step="0.5" value="${base.precio}"></label>
        <label class="campo"><span>Números por asociado <small>(sugerido)</small></span><input type="number" name="cuota" min="1" max="500" step="1" value="${base.porAsociado}"></label>
        <div class="col-2"><p class="etiqueta">Premios <small>(el 1° es el premio mayor y se sortea al final)</small></p>
          <div id="premios">${base.premios.map(filaPremio).join("")}</div>
          <datalist id="estados-bien">${R.ESTADOS_BIEN.map(s => `<option value="${esc(s)}">`).join("")}</datalist>
          <button type="button" class="btn btn-suave btn-sm" data-agregar>${ico("plus")}<span>Agregar premio</span></button></div>
        <div class="col-2 web-op">
          <label class="interruptor ${an.activo ? "on" : ""}"><input type="checkbox" name="anunciar" ${an.activo ? "checked" : ""}><span>${ico("world")} Anunciar en la página web</span></label>
          <p class="mini">Sale en "Próximo evento" de laoficinafc.org.pe con su cuenta regresiva. Si la cancelas, la sorteas o la eliminas, desaparece de la web.</p>
          <div class="form-grid anuncio-campos" data-anuncio ${an.activo ? "" : "hidden"}>
            <label class="campo col-2"><span>Texto para la web</span><textarea name="an_d" rows="2" maxlength="240" placeholder="Ej.: El club sortea una consola. Compra tu ticket con Yape o pídeselo a cualquier asociado.">${esc(an.d)}</textarea></label>
            <label class="campo"><span>Lugar</span><input name="an_lugar" maxlength="60" value="${esc(an.lugar)}"></label>
            <label class="campo"><span>Hora del sorteo <small>(opcional)</small></span><input type="time" name="an_hora" value="${esc(an.hora)}"></label>
            <label class="campo"><span>Sello corto</span><input name="an_corto" maxlength="18" value="${esc(an.corto)}" placeholder="Ej.: Sorteo PS5"></label>
            <label class="campo"><span>Dibujo del premio</span><select name="an_arte">${(LO.Agenda.PREMIOS || []).map(p => `<option value="${p.v}" ${an.arte === p.v ? "selected" : ""}>${esc(p.t)}</option>`).join("")}</select></label>
            <div class="col-2 premio-previa"><div class="pp-caja" data-previa></div><p class="mini">Así se verá el premio en la portada de la web y en la página del sorteo: una maqueta en 3D, sin marcas.</p></div>
            <label class="check col-2"><input type="checkbox" name="an_pagina" ${an.pagina ? "checked" : ""}><span>Con botón "Ver sorteo": abre laoficinafc.org.pe/sorteo, la página para comprar con Yape (una sola rifa a la vez)</span></label>
          </div>
        </div>
        ${nueva ? `<div class="col-2 repartir-op"><label class="interruptor on"><input type="checkbox" name="repartir" checked><span>${ico("ticket")} Repartir ya los talonarios</span></label>
          <p class="mini" data-repartir-txt></p></div>` : `<p class="mini col-2">La cantidad por asociado solo se usa como sugerencia al entregar talonarios nuevos. La numeración de cada asociado se cambia en su fila de "Talonarios por asociado".</p>`}
      </form>`,
      alAbrir: m => {
        m.addEventListener("click", e => {
          if (e.target.closest("[data-agregar]")) { const cont = m.querySelector("#premios"); cont.insertAdjacentHTML("beforeend", filaPremio({ id: U.uid(), nombre: "", valor: "" }, cont.children.length)); cont.lastElementChild.querySelector("input").focus(); }
          const q = e.target.closest("[data-quitar]");
          if (q) { q.closest(".premio-item").remove(); m.querySelectorAll(".premio-fila .lugar").forEach((s, i) => { s.textContent = (i + 1) + "°"; }); }
          const fb = e.target.closest("[data-ficha]");
          if (fb) { const panel = fb.nextElementSibling, abrir = panel.hidden; panel.hidden = !abrir; fb.setAttribute("aria-expanded", abrir); if (abrir) panel.querySelector("input:not([type=checkbox])").focus(); }
        });
        // el resumen bajo cada premio se actualiza al escribir; "es dinero" oculta los datos del bien
        const alCambiarFicha = e => {
          const it = e.target.closest(".premio-item");
          if (!it || !e.target.matches("[data-f]")) return;
          if (e.target.dataset.f === "efectivo") it.querySelector(".pr-ficha-bien").hidden = e.target.checked;
          it.querySelector("[data-ficha-resumen]").textContent = R.resumenFicha(leerFicha(it));
        };
        m.addEventListener("input", alCambiarFicha); m.addEventListener("change", alCambiarFicha);
        const cuota = m.querySelector("[name=cuota]"), rep = m.querySelector("[name=repartir]"), txt = m.querySelector("[data-repartir-txt]");
        const explicar = () => { if (!rep) return; rep.closest(".interruptor").classList.toggle("on", rep.checked); txt.innerHTML = rep.checked ? `Cada uno de los <b>${Store.activos().length}</b> asociados activos recibe <b>${esc(cuota.value)}</b> números, en orden alfabético. Después puedes cambiar la numeración de cualquiera.` : "La rifa se crea sin talonarios: tú asignas la numeración de cada asociado desde \"Talonarios por asociado\"."; };
        if (rep) { cuota.oninput = rep.onchange = explicar; explicar(); }
        const anun = m.querySelector("[name=anunciar]");
        anun.onchange = () => { anun.closest(".interruptor").classList.toggle("on", anun.checked); m.querySelector("[data-anuncio]").hidden = !anun.checked; };
        const arte = m.querySelector("[name=an_arte]"), previa = m.querySelector("[data-previa]");
        const verArte = () => { previa.innerHTML = LO.Agenda.premio(arte.value); };
        arte.onchange = verArte; verArte();
      },
      acciones: [{ t: "Cancelar", v: null, clase: "btn-suave" }, {
        t: nueva ? "Crear rifa" : "Guardar cambios",
        antes: m => { const premios = [...m.querySelectorAll(".pr-nom")].filter(i => i.value.trim()); if (!premios.length) { LO.toast("Agrega al menos un premio", "error"); return false; } if (!m.querySelector("[name=titulo]").value.trim()) { LO.toast("Ponle un nombre a la rifa", "error"); return false; } },
        v: m => ({
          titulo: m.querySelector("[name=titulo]").value.trim(), mes: m.querySelector("[name=mes]").value || ym,
          fechaSorteo: m.querySelector("[name=fecha]").value || base.fechaSorteo, precio: Math.max(0.5, +m.querySelector("[name=precio]").value || 5),
          porAsociado: Math.max(1, Math.min(500, Math.round(+m.querySelector("[name=cuota]").value || 20))),
          premios: [...m.querySelectorAll(".premio-item")].map(it => {
            const p = { id: it.dataset.pid, nombre: it.querySelector(".pr-nom").value.trim(), valor: +it.querySelector(".pr-val").value || 0 };
            const f = leerFicha(it);
            if (Object.keys(f).length) p.ficha = f;
            return p;
          }).filter(p => p.nombre),
          repartir: !!(m.querySelector("[name=repartir]") || {}).checked,
          anuncio: { activo: m.querySelector("[name=anunciar]").checked, d: m.querySelector("[name=an_d]").value.trim(), lugar: m.querySelector("[name=an_lugar]").value.trim(),
            hora: m.querySelector("[name=an_hora]").value, corto: m.querySelector("[name=an_corto]").value.trim(), arte: m.querySelector("[name=an_arte]").value,
            pagina: m.querySelector("[name=an_pagina]").checked }
        })
      }]
    });
    if (!res) return;
    // la página del sorteo (laoficinafc.org.pe/sorteo) muestra una sola rifa
    const conPagina = res.anuncio.activo && res.anuncio.pagina;
    const quitarPagina = propia => Store.data.rifas.forEach(x => { if (x !== propia && x.anuncio && x.anuncio.pagina) x.anuncio.pagina = false; });
    if (nueva) {
      const { repartir, ...datos } = res;
      const rifa = { id: U.uid(), ...datos, talonarios: {}, numeros: {}, sorteo: null, estado: "abierta", creado: new Date().toISOString() };
      if (repartir) Store.activos().forEach((a, i) => { rifa.talonarios[a.id] = { desde: i * res.porAsociado + 1, hasta: (i + 1) * res.porAsociado }; });
      Store.data.rifas.forEach(x => { if (x.estado === "abierta" && x.sorteo) x.estado = "cerrada"; });
      if (conPagina) quitarPagina(rifa);
      Store.data.rifas.push(rifa);
      Store.registrar(`Creó la ${rifa.titulo} (${Object.keys(rifa.talonarios).length} talonarios)${res.anuncio.activo ? " y la anunció en la web" : ""}`);
      seleccion = rifa.id;
      Store.guardar();
      LO.toast(repartir ? "Rifa creada y talonarios repartidos" : "Rifa creada: asigna la numeración de cada asociado");
    } else {
      const antes = R.enWeb(r);
      if (conPagina) quitarPagina(r);
      Object.assign(r, { titulo: res.titulo, mes: res.mes, fechaSorteo: res.fechaSorteo, precio: res.precio, premios: res.premios, porAsociado: res.porAsociado, anuncio: res.anuncio });
      const ahora = R.enWeb(r);
      Store.registrar(`Editó la rifa "${r.titulo}"${antes !== ahora ? (ahora ? " (ahora se anuncia en la web)" : " (ya no se anuncia en la web)") : ""}`); Store.guardar();
      LO.toast(antes !== ahora ? (ahora ? "Rifa actualizada: ya se anuncia en la página web" : "Rifa actualizada: se quitó de la página web") : "Rifa actualizada");
    }
  }

  async function asignarTalonario(r) {
    const sin = Store.activos().filter(a => !r.talonarios[a.id]);
    if (!sin.length) return LO.toast("Todos los asociados activos ya tienen talonario");
    const max = R.ultimo(r); // después del último talonario y del bloque web
    const ok = await LO.confirmar("Entregar talonarios", `Se entregarán ${r.porAsociado} números a ${sin.length} asociado${sin.length > 1 ? "s" : ""} sin talonario (${sin.map(a => U.nombreDe(a.nombre)).join(", ")}), a partir del número ${R.fmt(r, max + 1)}.`, "Entregar");
    if (!ok) return;
    sin.forEach((a, i) => { r.talonarios[a.id] = { desde: max + i * r.porAsociado + 1, hasta: max + (i + 1) * r.porAsociado }; });
    Store.registrar(`Entregó ${sin.length} talonarios nuevos en la ${r.titulo}`); Store.guardar();
  }

  /* numeración a mano: asignar un talonario (aid vacío) o cambiar/quitar el de un asociado */
  async function editarTalonario(r, aid) {
    if (r.sorteo) return LO.toast("La rifa ya se sorteó: su numeración no se puede cambiar", "error");
    if (R.cancelada(r)) return LO.toast("La rifa está cancelada: reactívala para cambiar la numeración", "error");
    const nuevo = !aid || !r.talonarios[aid];
    const sin = Store.data.asociados.filter(a => !r.talonarios[a.id]).sort((a, b) => (b.activo - a.activo) || a.nombre.localeCompare(b.nombre, "es"));
    if (nuevo && !sin.length) return LO.toast("Todos los asociados ya tienen talonario en esta rifa");
    const ult = R.ultimo(r), cuota = r.porAsociado || 20;
    const t = nuevo ? { desde: ult + 1, hasta: ult + cuota } : r.talonarios[aid];
    const a = nuevo ? null : Store.asociado(aid);
    const vendidos = nuevo ? [] : R.vendidosEn(r, t.desde, t.hasta);
    const leer = m => ({ id: nuevo ? m.querySelector("[name=aid]").value : aid, d: Math.round(+m.querySelector("[name=desde]").value), h: Math.round(+m.querySelector("[name=hasta]").value) });
    const problemas = ({ id, d, h }) => {
      if (!id || !Store.asociado(id)) return ["Elige al asociado."];
      if (!(d >= 1) || !(h >= d)) return ["El número final debe ser igual o mayor que el inicial."];
      if (h - d + 1 > 2000) return ["Un talonario puede tener como máximo 2000 números."];
      const out = [];
      const ch = R.choques(r, d, h, id);
      if (ch.length) out.push(`Se cruza con ${ch.join(", ")}.`);
      const fuera = vendidos.filter(n => n < d || n > h);
      if (fuera.length) out.push(`Quedarían fuera números ya vendidos: ${fuera.map(n => R.fmt(r, n)).join(", ")}. Libéralos primero o amplía el rango.`);
      const ajenos = R.vendidosEn(r, d, h).filter(n => !vendidos.includes(n) && !R.vendedor(r, n) && !R.esWeb(r, n));
      if (ajenos.length) out.push(`Los números ${ajenos.map(n => R.fmt(r, n)).join(", ")} ya tienen una venta sin vendedor.`);
      return out;
    };
    const res = await LO.modal({
      titulo: nuevo ? "Asignar talonario" : `Numeración de ${esc(U.nombreDe(a ? a.nombre : "asociado"))}`,
      html: `<form class="form-grid" onsubmit="return false">
          ${nuevo ? `<label class="campo col-2"><span>Asociado</span><select class="select" name="aid">${sin.map(x => `<option value="${x.id}">${esc(x.nombre)}${x.activo ? "" : " · inactivo"}</option>`).join("")}</select></label>` : ""}
          <label class="campo"><span>Desde el número</span><input type="number" name="desde" min="1" step="1" inputmode="numeric" value="${t.desde}"></label>
          <label class="campo"><span>Hasta el número</span><input type="number" name="hasta" min="1" step="1" inputmode="numeric" value="${t.hasta}"></label>
          <div class="col-2 tal-info" data-info></div>
          ${!nuevo && vendidos.length ? `<p class="mini col-2">${ico("ticket")} Tiene ${vendidos.length} ${vendidos.length === 1 ? "número vendido" : "números vendidos"}; deben quedar dentro del nuevo rango.</p>` : ""}
        </form>`,
      alAbrir: m => {
        const info = () => {
          const v = leer(m), p = problemas(v);
          m.querySelector("[data-info]").innerHTML = p.length
            ? p.map(x => `<p class="tal-mal">${ico("alert")}<span>${esc(x)}</span></p>`).join("")
            : `<p class="tal-bien">${ico("check")}<span><b>${v.h - v.d + 1} números</b>: del ${R.fmt(r, v.d)} al ${R.fmt(r, v.h)}.</span></p>`;
        };
        m.addEventListener("input", info); m.addEventListener("change", info); info();
      },
      acciones: [{ t: "Cancelar", v: null, clase: "btn-suave" },
        ...(nuevo ? [] : [{ t: "Quitar", clase: "btn-rojo-suave", v: () => "quitar" }]),
        { t: nuevo ? "Asignar" : "Guardar",
          antes: m => { const p = problemas(leer(m)); if (p.length) { LO.toast(p[0], "error"); return false; } },
          v: m => leer(m) }]
    });
    if (!res) return;
    if (res === "quitar") {
      if (vendidos.length) return LO.toast(`No se puede quitar: tiene ${vendidos.length} ${vendidos.length === 1 ? "número vendido" : "números vendidos"}. Libéralos primero.`, "error");
      if (!(await LO.confirmar("Quitar talonario", `${esc(a ? a.nombre : "El asociado")} dejará de tener los números ${R.fmt(r, t.desde)} al ${R.fmt(r, t.hasta)} en "${esc(r.titulo)}".`, "Quitar"))) return;
      delete r.talonarios[aid];
      Store.registrar(`Quitó el talonario de ${a ? a.nombre : aid} en "${r.titulo}"`);
      Store.guardar(); LO.toast("Talonario quitado");
      if (location.hash.startsWith("#/panel/talonario/")) LO.ir(`#/panel/rifas/${r.id}`);
      return;
    }
    const quien = Store.asociado(res.id);
    r.talonarios[res.id] = { desde: res.d, hasta: res.h };
    Store.registrar(`${nuevo ? "Asignó" : "Cambió"} el talonario de ${quien ? quien.nombre : res.id} en "${r.titulo}": ${R.fmt(r, res.d)} al ${R.fmt(r, res.h)}`);
    Store.guardar();
    LO.toast(nuevo ? "Talonario asignado" : "Numeración actualizada");
  }

  /* ---------------- cancelar, reactivar y eliminar ---------------- */
  const quien = () => (Auth.usuario() || {}).usuario || "";
  async function cancelarRifa(r) {
    const s = R.resumen(r);
    const res = await LO.modal({
      titulo: "Cancelar rifa",
      html: `<p class="texto-modal">La rifa <b>${esc(r.titulo)}</b> quedará cancelada: no se podrá vender ni sortear${R.enWeb(r) ? ", <b>desaparece de la página web</b> (Próximo evento y botón Ver sorteo)" : ""}${r.web && r.web.activa ? " y se cierra su venta por la web" : ""}. Sus talonarios y ventas se conservan como constancia, y puedes reactivarla después.</p>
        ${s.vendidos ? `<p class="nota-regla">${ico("alert")}<span>Tiene ${s.vendidos} ${s.vendidos === 1 ? "número vendido" : "números vendidos"} (${U.soles(s.recaudado)} cobrados). Coordina la devolución con los compradores.</span></p>` : ""}
        <label class="campo"><span>Motivo <small>(queda en la bitácora)</small></span><input name="motivo" maxlength="140" placeholder="Ej.: no se llegó a la meta de ventas"></label>`,
      acciones: [{ t: "Volver", v: null, clase: "btn-suave" }, { t: `${ico("ban")}<span>Sí, cancelar la rifa</span>`, v: m => ({ motivo: m.querySelector("[name=motivo]").value.trim() }) }]
    });
    if (!res) return;
    const estabaEnWeb = R.enWeb(r);
    r.estado = "cancelada";
    r.cancelada = { f: new Date().toISOString(), motivo: res.motivo, por: quien() };
    if (r.web) r.web.activa = false;
    Store.registrar(`Canceló la rifa "${r.titulo}"${res.motivo ? ` (motivo: ${res.motivo})` : ""}`);
    Store.guardar();
    LO.toast(estabaEnWeb ? "Rifa cancelada: ya no aparece en la página web" : "Rifa cancelada");
  }
  async function reactivarRifa(r) {
    if (!(await LO.confirmar("Reactivar rifa", `La rifa <b>${esc(r.titulo)}</b> vuelve a estar en venta${r.anuncio && r.anuncio.activo && !r.sorteo ? " y reaparece en la página web" : ""}.${r.web ? " La venta por la web queda pausada: reanúdala desde su tarjeta si hace falta." : ""}`, "Reactivar", "btn-verde"))) return;
    r.estado = r.sorteo ? "cerrada" : "abierta";
    delete r.cancelada;
    Store.registrar(`Reactivó la rifa "${r.titulo}"`); Store.guardar(); LO.toast("Rifa reactivada");
  }
  async function eliminarRifa(r) {
    const s = R.resumen(r);
    const sols = (Store.data.solicitudes || []).filter(x => x.rifa === r.id);
    const pesado = s.vendidos > 0 || sols.length > 0 || !!r.sorteo;
    const lleva = [Object.keys(r.talonarios).length ? "sus talonarios" : "", s.vendidos ? `<b>${s.vendidos} ${s.vendidos === 1 ? "número vendido" : "números vendidos"}</b>` : "", sols.length ? `${sols.length} ${sols.length === 1 ? "solicitud" : "solicitudes"} de la página web` : "", r.sorteo ? "el acta del sorteo" : ""].filter(Boolean);
    const ok = await LO.modal({
      titulo: "Eliminar rifa",
      html: `<p class="texto-modal">Se borrará la rifa <b>${esc(r.titulo)}</b>${lleva.length ? " con " + lleva.join(", ").replace(/, ([^,]*)$/, " y $1") : ""}${R.enWeb(r) ? ". También desaparece de la página web" : ""}. <b>No se puede deshacer.</b></p>
        ${pesado ? `<p class="nota-regla">${ico("alert")}<span>Si hubo ventas reales, es mejor <b>Cancelar rifa</b>: deja constancia para las devoluciones. Para borrarla igual, escribe <b>ELIMINAR</b>.</span></p>
          <label class="campo"><input name="conf" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ELIMINAR" aria-label="Escribe ELIMINAR para confirmar"></label>` : `<p class="mini">Úsalo para rifas de prueba o creadas por error.</p>`}`,
      acciones: [{ t: "Volver", v: null, clase: "btn-suave" }, {
        t: `${ico("trash")}<span>Eliminar para siempre</span>`,
        antes: m => { if (pesado && m.querySelector("[name=conf]").value.trim().toUpperCase() !== "ELIMINAR") { LO.toast("Escribe ELIMINAR para confirmar", "error"); return false; } },
        v: true
      }]
    });
    if (!ok) return;
    Store.data.rifas = Store.data.rifas.filter(x => x.id !== r.id);
    Store.data.solicitudes = (Store.data.solicitudes || []).filter(x => x.rifa !== r.id);
    sols.forEach(x => LO.Nube && LO.Nube.borrarSolicitud(x.id).catch(e => console.warn(e)));
    if (seleccion === r.id) seleccion = null;
    Store.registrar(`Eliminó la rifa "${r.titulo}"${s.vendidos ? ` (tenía ${s.vendidos} números vendidos)` : ""}`);
    Store.guardar();
    LO.toast("Rifa eliminada");
    if (location.hash !== "#/panel/rifas") LO.ir("#/panel/rifas");
  }

  async function rendir(r, fila) {
    if (!fila.C) return LO.toast(`${U.primerNombre(fila.a.nombre)} no tiene dinero cobrado por rendir`, "error");
    const ok = await LO.confirmar("Registrar rendición al tesorero", `${esc(fila.a.nombre)} entrega <b>${U.soles(fila.porRendir)}</b> por ${fila.C} número${fila.C > 1 ? "s" : ""} cobrado${fila.C > 1 ? "s" : ""}. Quedarán como rendidos (norma 11: el tesorero custodia el dinero).`, "Registrar rendición", "btn-verde");
    if (!ok) return;
    for (let n = fila.t.desde; n <= fila.t.hasta; n++) if (r.numeros[n] && r.numeros[n].s === "C") r.numeros[n].s = "R";
    Store.registrar(`Rendición de ${fila.a.nombre}: ${U.soles(fila.porRendir)} (${r.titulo})`);
    Store.guardar(); LO.toast("Rendición registrada");
  }

  /* ---------------- vista principal ---------------- */
  let seleccion = null, paramVisto = null;
  LO.vistas.rifas = (cont, param) => {
    if (param && param !== paramVisto) seleccion = param; // #/panel/rifas/{id} abre esa rifa (una vez: luego manda el selector)
    paramVisto = param;
    const admin = Auth.esAdmin();
    const lista = R.lista();
    if (!admin) return vistaAsociado(cont);
    if (!lista.length) {
      cont.innerHTML = `<div class="vista-cab"><div><p class="ceja">Recaudación</p><h1>Rifas</h1></div></div>
        <section class="tarjeta vacio-grande">
          <div class="ticket-ilustracion">${ico("ticket")}</div>
          <h2>Crea la rifa del mes</h2>
          <p>Define los premios, el precio y cuántos números vende cada asociado. El panel reparte los talonarios, lleva el control de lo vendido, cobrado y rendido al tesorero, y hace el sorteo en vivo con su acta.</p>
          <button class="btn btn-rojo" data-nueva>${ico("plus")}<span>Crear la primera rifa</span></button>
        </section>
        <section class="tarjeta">${R.htmlCampus()}</section>`;
      cont.onclick = e => { if (e.target.closest("[data-nueva]")) editarRifa(); };
      return;
    }
    const r = lista.find(x => x.id === seleccion) || R.activa() || lista[0];
    seleccion = r.id;
    const cerrada = R.cerrada(r), cancelada = R.cancelada(r);
    const estado = cancelada ? ["cancelada", "Cancelada"] : r.sorteo ? ["cerrada", "Sorteada"] : ["abierta", "En venta"];
    const s = R.resumen(r);
    const filas = R.porAsociado(r);
    const sinTalonario = Store.activos().filter(a => !r.talonarios[a.id]).length;
    const sinNinguno = Store.data.asociados.some(a => !r.talonarios[a.id]);
    const tabla = filas.slice().sort((x, y) => x.t.desde - y.t.desde); // en orden de numeración
    cont.innerHTML = `
      <div class="vista-cab">
        <div><p class="ceja">Recaudación</p><h1>Rifas</h1></div>
        <div class="acciones-cab">
          ${lista.length > 1 ? `<select class="select" data-sel aria-label="Elegir rifa">${lista.map(x => `<option value="${x.id}" ${x.id === r.id ? "selected" : ""}>${esc(x.titulo)}${R.cancelada(x) ? " · cancelada" : x.sorteo ? " · sorteada" : ""}</option>`).join("")}</select>` : ""}
          <button class="btn btn-suave" data-nueva>${ico("plus")}<span>Nueva rifa</span></button>
        </div>
      </div>
      <section class="rifa-hero ${cancelada ? "rh-cancelada" : ""}">
        <div class="rh-info">
          <div class="rh-etiquetas"><span class="etiqueta-estado ${estado[0]}">${estado[1]}</span>${R.enWeb(r) ? `<a class="etiqueta-estado web" href="${r.anuncio.pagina ? "sorteo.html" : "./#eventos"}" target="_blank" rel="noopener" title="Abrir en la página web">${ico("world")}En la página web</a>` : ""}</div>
          <h2>${esc(r.titulo)}</h2>
          <p>${U.cap(U.fechaLarga(r.fechaSorteo))} · <b>${cancelada ? "rifa cancelada" : r.sorteo ? "sorteo realizado" : cuentaRegresiva(r.fechaSorteo)}</b> · ${U.soles(r.precio)} por número</p>
          ${cancelada ? `<p class="rh-motivo">${ico("ban")}<span>Cancelada el ${U.fechaNum((r.cancelada && r.cancelada.f ? r.cancelada.f : new Date().toISOString()).slice(0, 10))}${r.cancelada && r.cancelada.por ? ` por ${esc(r.cancelada.por)}` : ""}${r.cancelada && r.cancelada.motivo ? `. Motivo: ${esc(r.cancelada.motivo)}` : ""}. No sale en la página web ni suma a la meta del Campus.</span></p>` : ""}
          <ul class="premios-chips">${r.premios.map((p, i) => `<li><span>${i + 1}°</span>${esc(p.nombre)}${p.valor ? `<small>${U.solesCorto(p.valor)}</small>` : ""}</li>`).join("")}</ul>
          <div class="rh-acciones">
            ${cancelada ? `<button class="btn btn-verde" data-reactivar>${ico("refresh")}<span>Reactivar rifa</span></button>`
              : `<a class="btn btn-rojo" href="#/panel/sorteo/${r.id}">${ico(r.sorteo ? "trophy" : "shuffle")}<span>${r.sorteo ? "Ver ganadores" : "Ir al sorteo en vivo"}</span></a>`}
            ${r.sorteo ? `<a class="btn btn-suave" href="#/panel/acta/${r.id}">${ico("printer")}<span>Acta del sorteo</span></a>` : ""}
            ${cancelada ? "" : `<button class="btn btn-suave" data-editar>${ico("edit")}<span>Editar</span></button>`}
            <span class="rh-sep" aria-hidden="true"></span>
            ${cerrada ? "" : `<button class="btn btn-suave" data-cancelar>${ico("ban")}<span>Cancelar rifa</span></button>`}
            <button class="btn btn-rojo-suave" data-eliminar>${ico("trash")}<span>Eliminar</span></button>
          </div>
        </div>
        <div class="rh-anillo">${LO.Panel.anillo(s.total ? Math.round(100 * s.vendidos / s.total) : 0, `${s.vendidos}`, `de ${s.total} números`)}</div>
      </section>
      ${LO.VentaWeb ? LO.VentaWeb.tarjeta(r) : ""}
      <div class="kpis">
        <div class="kpi"><span>Recaudado</span><b>${U.soles(s.recaudado)}</b><small>cobrado a los compradores</small></div>
        <div class="kpi kpi-ok"><span>En caja del tesorero</span><b>${U.soles(s.caja)}</b><small>${s.R} números rendidos</small></div>
        <div class="kpi kpi-info"><span>Por rendir</span><b>${U.soles(s.porRendir)}</b><small>en manos de los asociados</small></div>
        <div class="kpi kpi-warn"><span>Por cobrar</span><b>${U.soles(s.porCobrar)}</b><small>vendidos sin pagar</small></div>
      </div>
      <div class="rejilla-2">
        <section class="tarjeta"><header class="tarjeta-cab"><h2>${ico("trophy")} Mejores vendedores</h2></header>${R.htmlPodio(r)}</section>
        <section class="tarjeta">${R.htmlCampus()}</section>
      </div>
      <section class="tarjeta">
        <header class="tarjeta-cab"><h2>${ico("ticket")} Talonarios por asociado</h2>
          <div class="acciones-cab">
            ${!cerrada && sinNinguno ? `<button class="btn btn-suave btn-sm" data-tal-asignar>${ico("edit")}<span>Asignar talonario</span></button>` : ""}
            ${!cerrada && sinTalonario ? `<button class="btn btn-suave btn-sm" data-asignar>${ico("plus")}<span>Entregar a ${sinTalonario} sin talonario</span></button>` : ""}
            <button class="btn btn-suave btn-sm" data-csv>${ico("download")}<span>Exportar a Excel</span></button>
          </div></header>
        <div class="tabla-scroll"><table class="tabla">
          <thead><tr><th>Asociado</th><th>Números</th><th>Avance</th><th class="num">Por cobrar</th><th class="num">Por rendir</th><th class="num">Rendido</th><th></th></tr></thead>
          <tbody>${tabla.length ? "" : `<tr><td colspan="7" class="tal-vacio">${ico("ticket")} Esta rifa aún no tiene talonarios. Usa "Asignar talonario" para fijar la numeración de cada asociado, o "Entregar" para repartir a todos los activos de una vez.</td></tr>`}${tabla.map(f => `<tr>
            <td><a class="celda-nombre" href="#/panel/talonario/${r.id}.${f.id}"><span class="avatar xs">${U.iniciales(f.a.nombre)}</span>${esc(U.nombreDe(f.a.nombre))}</a></td>
            <td class="mono">${R.fmt(r, f.t.desde)}–${R.fmt(r, f.t.hasta)}</td>
            <td><div class="avance"><span class="barra apilada"><i class="b-ok" style="width:${100 * f.R / f.asignados}%"></i><i class="b-info" style="width:${100 * f.C / f.asignados}%"></i><i class="b-warn" style="width:${100 * f.V / f.asignados}%"></i></span><b>${f.vendidos}/${f.asignados}</b></div></td>
            <td class="num">${f.porCobrar ? U.soles(f.porCobrar) : "—"}</td>
            <td class="num">${f.porRendir ? `<b class="txt-info">${U.soles(f.porRendir)}</b>` : "—"}</td>
            <td class="num">${f.rendido ? U.soles(f.rendido) : "—"}</td>
            <td class="acciones-fila">${cerrada ? "" : `<button class="btn-icono" data-tal-editar="${f.id}" title="Cambiar la numeración" aria-label="Cambiar la numeración de ${esc(U.nombreDe(f.a.nombre))}">${ico("edit")}</button>`}<a class="btn btn-suave btn-sm" href="#/panel/talonario/${r.id}.${f.id}">${ico("ticket")}<span>Talonario</span></a>${f.C ? `<button class="btn btn-verde btn-sm" data-rendir="${f.id}">${ico("check")}<span>Rendición</span></button>` : ""}</td>
          </tr>`).join("")}</tbody></table></div>
        <div class="leyenda"><span><i class="punto e-ok"></i>Rendido al tesorero</span><span><i class="punto e-info"></i>Cobrado, por rendir</span><span><i class="punto e-warn"></i>Vendido, por cobrar</span></div>
      </section>`;
    cont.onclick = e => {
      if (LO.VentaWeb && LO.VentaWeb.click(e, r)) return;
      const b = e.target.closest("[data-nueva],[data-editar],[data-rendir],[data-asignar],[data-csv],[data-tal-asignar],[data-tal-editar],[data-cancelar],[data-reactivar],[data-eliminar]");
      if (!b) return;
      if (b.dataset.cancelar !== undefined) return cancelarRifa(r);
      if (b.dataset.reactivar !== undefined) return reactivarRifa(r);
      if (b.dataset.eliminar !== undefined) return eliminarRifa(r);
      if (b.dataset.talAsignar !== undefined) return editarTalonario(r, null);
      if (b.dataset.talEditar) return editarTalonario(r, b.dataset.talEditar);
      if (b.dataset.nueva !== undefined) return editarRifa();
      if (b.dataset.editar !== undefined) return editarRifa(r);
      if (b.dataset.asignar !== undefined) return asignarTalonario(r);
      if (b.dataset.rendir) return rendir(r, filas.find(f => f.id === b.dataset.rendir));
      if (b.dataset.csv !== undefined) {
        const out = [["Número", "Asociado", "Estado", "Comprador", "DNI / CE", "Celular", "Fecha"]];
        const fila = (n, quien) => { const x = r.numeros[n]; return [R.fmt(r, n), quien, x ? EST[x.s].t : "Disponible", x ? x.comprador : "", x && x.dni ? (/^0/.test(x.dni) ? `="${x.dni}"` : x.dni) : "", x ? x.cel : "", x ? x.f : ""]; }; // ="0…": Excel no borra el cero inicial del DNI
        Object.entries(r.talonarios).forEach(([id, t]) => { const a = Store.asociado(id); for (let n = t.desde; n <= t.hasta; n++) out.push(fila(n, a ? a.nombre : "")); });
        if (r.web) for (let n = r.web.desde; n <= r.web.hasta; n++) out.push(fila(n, "Página web"));
        U.descargar(`${U.normal(r.titulo).replace(/\s+/g, "-")}.csv`, U.csv(out), "text/csv;charset=utf-8");
        LO.toast("Archivo de la rifa descargado");
      }
    };
    cont.onchange = e => { if (e.target.matches("[data-sel]")) { seleccion = e.target.value; LO.vistas.rifas(cont); } };
  };

  /* ---------------- vista del asociado ---------------- */
  function vistaAsociado(cont) {
    const yo = Store.asociado(Auth.usuario().asociadoId);
    const mias = yo ? R.deAsociado(yo.id) : [];
    if (yo && mias.length) return LO.vistas.talonario(cont, `${mias[0].id}.${yo.id}`);
    const r = R.activa();
    cont.innerHTML = `<div class="vista-cab"><div><p class="ceja">Recaudación</p><h1>Mis rifas</h1></div></div>
      <section class="tarjeta vacio-grande"><div class="ticket-ilustracion">${ico("ticket")}</div><h2>${!yo ? "Tu cuenta no está vinculada a un asociado" : r ? "Aún no tienes talonario" : "No hay rifas activas"}</h2><p>${!yo ? "Pídele al administrador que vincule tu cuenta con tu nombre en la lista de asociados." : r ? "Pídele a la Junta que te asigne tu numeración en la rifa." : "Cuando la Junta abra una rifa, aquí verás tus números."}</p></section>
      ${r ? `<section class="tarjeta">${R.htmlCampus()}</section>` : ""}`;
  }

  /* ---------------- talonario ---------------- */
  LO.vistas.talonario = (cont, param) => {
    const [rid, aid] = String(param || "").split(".");
    const r = Store.data.rifas.find(x => x.id === rid);
    const a = Store.asociado(aid);
    const admin = Auth.esAdmin();
    const yo = Auth.usuario().asociadoId;
    if (!r || !a || !r.talonarios[aid]) { cont.innerHTML = `<div class="vacio">${ico("ticket")}<p>No encontré ese talonario.</p><a class="btn btn-suave" href="#/panel/rifas">Volver</a></div>`; return; }
    const puede = admin || aid === yo;
    const cerrada = R.cerrada(r);
    const t = r.talonarios[aid];
    const fila = R.porAsociado(r).find(f => f.id === aid);
    const rank = R.porAsociado(r).findIndex(f => f.id === aid) + 1;
    const nums = []; for (let n = t.desde; n <= t.hasta; n++) nums.push(n);
    const misRifas = !admin && aid === yo ? R.deAsociado(aid) : []; // un asociado con talonario en varias rifas elige cuál ver
    cont.onchange = e => { if (e.target.matches("[data-mis-rifas]")) LO.ir(`#/panel/talonario/${e.target.value}.${aid}`); };
    cont.innerHTML = `
      <div class="vista-cab">
        <div>${admin ? `<a class="volver" href="#/panel/rifas/${r.id}">${ico("chevL")} Rifas</a>` : misRifas.length > 1 ? `<select class="select sel-mis-rifas" data-mis-rifas aria-label="Elegir rifa">${misRifas.map(x => `<option value="${x.id}" ${x.id === r.id ? "selected" : ""}>${esc(x.titulo)}${x.sorteo ? " · sorteada" : ""}</option>`).join("")}</select>` : `<p class="ceja">${esc(r.titulo)}</p>`}
          <h1>${aid === yo ? "Mi talonario" : "Talonario de " + esc(U.nombreDe(a.nombre))}</h1>
          <p class="sub">Números ${R.fmt(r, t.desde)} al ${R.fmt(r, t.hasta)} · ${U.soles(r.precio)} cada uno · sorteo ${U.fechaLarga(r.fechaSorteo)}</p></div>
        <div class="acciones-cab">${admin && !cerrada ? `<button class="btn btn-suave" data-tal-editar>${ico("edit")}<span>Cambiar numeración</span></button>` : ""}<button class="btn btn-suave" data-compartir>${ico("msg")}<span>Copiar avance para WhatsApp</span></button></div>
      </div>
      ${R.cancelada(r) ? `<p class="aviso-cancelada">${ico("ban")}<span><b>Esta rifa fue cancelada</b>${r.cancelada && r.cancelada.motivo ? `: ${esc(r.cancelada.motivo)}` : ""}. Coordina con la Junta la devolución de lo que vendiste.</span></p>` : ""}
      <div class="kpis">
        <div class="kpi"><span>Vendidos</span><b>${fila.vendidos}<small> / ${fila.asignados}</small></b><small>${fila.pct}% de la cuota · puesto ${rank}</small></div>
        <div class="kpi kpi-warn"><span>Por cobrar</span><b>${U.soles(fila.porCobrar)}</b><small>${fila.V} números</small></div>
        <div class="kpi kpi-info"><span>Por rendir al tesorero</span><b>${U.soles(fila.porRendir)}</b><small>${fila.C} números cobrados</small></div>
        <div class="kpi kpi-ok"><span>Rendido</span><b>${U.soles(fila.rendido)}</b><small>${fila.R} números</small></div>
      </div>
      <section class="tarjeta">
        <header class="tarjeta-cab"><h2>${ico("ticket")} Números</h2><span class="mini">${puede && !cerrada ? "Toca un número para registrar la venta" : R.cancelada(r) ? "Rifa cancelada: solo lectura" : r.sorteo ? "Rifa sorteada: solo lectura" : ""}</span></header>
        <div class="boletos">${nums.map(n => { const x = r.numeros[n]; const g = r.sorteo && r.sorteo.resultados.find(z => z.n === n); return `<button class="boleto ${x ? "bo-" + EST[x.s].c : ""} ${g ? "ganador" : ""}" data-n="${n}" ${puede && !cerrada ? "" : "disabled"}><span class="b-num">${R.fmt(r, n)}</span><span class="b-quien">${x ? esc(U.primerNombre(x.comprador) || "Vendido") : "Libre"}</span>${g ? ico("trophy") : ""}</button>`; }).join("")}</div>
        <div class="leyenda"><span><i class="punto"></i>Libre</span>${Object.values(EST).map(e => `<span><i class="punto e-${e.c}"></i>${e.t}</span>`).join("")}</div>
      </section>`;

    cont.onclick = async e => {
      if (e.target.closest("[data-tal-editar]")) return editarTalonario(r, aid);
      if (e.target.closest("[data-compartir]")) {
        const txt = `*${r.titulo}* · La Oficina FC\n${a.nombre}: ${fila.vendidos} de ${fila.asignados} números vendidos (${fila.pct}%).\nPremios: ${r.premios.map((p, i) => `${i + 1}° ${p.nombre}`).join(", ")}.\nSorteo: ${U.fechaLarga(r.fechaSorteo)}. Número a ${U.soles(r.precio)}. ¡Pídeme el tuyo!`;
        if (await U.copiar(txt)) LO.toast("Texto copiado: pégalo en WhatsApp");
        return;
      }
      const b = e.target.closest("[data-n]");
      if (!b || b.disabled) return;
      const n = +b.dataset.n;
      const x = r.numeros[n] || { s: "", comprador: "", cel: "" };
      const opciones = [["", "Libre"], ["V", "Vendido · por cobrar"], ["C", "Cobrado"], ...(admin ? [["R", "Rendido al tesorero"]] : [])];
      // el DNI es opcional, pero si se escribe debe ser válido: con él el comprador consulta sus números en la web
      const leer = m => ({ s: m.querySelector("input[name=s]:checked").value, comprador: m.querySelector("[name=comprador]").value.trim().replace(/\s+/g, " "), dni: U.dniNormal(m.querySelector("[name=dni]").value), cel: m.querySelector("[name=cel]").value.trim() });
      const dniMal = m => { const d = leer(m).dni; if (!d || U.dniValido(d)) return false; m.querySelector("[name=dni]").setAttribute("aria-invalid", "true"); m.querySelector("[data-dni-ayuda]").classList.add("error"); m.querySelector("[name=dni]").focus(); LO.toast("Revisa el DNI: tiene 8 dígitos (el carné de extranjería, de 9 a 12)", "error"); return true; };
      const res = await LO.modal({
        titulo: `Número ${R.fmt(r, n)}`,
        html: `<div class="boleto-grande"><span>${esc(r.titulo)}</span><b>${R.fmt(r, n)}</b><small>Vendedor: ${esc(a.nombre)}</small></div>
          <div class="form-grid campos-comprador">
            <label class="campo col-2"><span>Comprador</span><input name="comprador" value="${esc(x.comprador)}" placeholder="Nombre de quien compra" autocomplete="off" maxlength="80"></label>
            <label class="campo"><span>DNI / C.E.</span><input name="dni" value="${esc(x.dni || "")}" inputmode="numeric" placeholder="8 dígitos" autocomplete="off" maxlength="14" autocapitalize="characters" spellcheck="false"></label>
            <label class="campo"><span>Celular</span><input name="cel" value="${esc(x.cel)}" inputmode="tel" placeholder="9xx xxx xxx" autocomplete="off"></label>
            <p class="mini col-2 ayuda-dni" data-dni-ayuda>${ico("search")}<span>Ambos son opcionales. Con su DNI, el comprador ve sus números en <b>laoficinafc.org.pe/sorteo</b>; el DNI y el celular no se publican.</span></p>
          </div>
          <div class="seg-rifa">${opciones.map(([k, t]) => `<label><input type="radio" name="s" value="${k}" ${(x.s || (x.comprador ? "V" : "")) === k || (!x.s && !k && !x.comprador) ? "checked" : ""}><span class="${k ? "e-" + EST[k].c : ""}">${t}</span></label>`).join("")}</div>
          ${!admin && x.s === "R" ? `<p class="mini">Este número ya fue rendido al tesorero; solo un administrador puede cambiarlo.</p>` : ""}`,
        alAbrir: m => {
          const inp = m.querySelector("[name=comprador]"), dni = m.querySelector("[name=dni]"), cel = m.querySelector("[name=cel]");
          const marcarVendido = () => { if ((inp.value.trim() || dni.value.trim()) && m.querySelector("input[name=s]:checked").value === "") m.querySelector("input[name=s][value=V]").checked = true; };
          inp.addEventListener("input", marcarVendido);
          dni.addEventListener("input", () => {
            dni.removeAttribute("aria-invalid"); m.querySelector("[data-dni-ayuda]").classList.remove("error");
            marcarVendido();
            // un comprador que ya tiene números (en esta u otra rifa): se completan su nombre y celular
            const d = U.dniNormal(dni.value);
            if (!U.dniValido(d)) return;
            const ya = R.compradorPorDni(d);
            if (!ya) return;
            let lleno = false;
            if (!inp.value.trim() && ya.comprador) { inp.value = ya.comprador; lleno = true; }
            if (!cel.value.trim() && ya.cel) { cel.value = ya.cel; lleno = true; }
            if (lleno) LO.toast(`Comprador conocido: ${U.primerNombre(ya.comprador)}. Se completaron sus datos`);
          });
          dni.addEventListener("blur", () => { dni.value = U.dniNormal(dni.value); });
        },
        acciones: [{ t: "Cancelar", v: null, clase: "btn-suave" },
          // guarda lo escrito y muestra el ticket de venta (imagen para descargar o compartir)
          { t: `${ico("ticket")}<span>Ticket</span>`, clase: "btn-suave",
            antes: m => { if (!m.querySelector("input[name=s]:checked").value) { LO.toast("Marca el número como vendido para generar su ticket", "error"); return false; } if (dniMal(m)) return false; },
            v: m => ({ ...leer(m), ticket: true }) },
          { t: "Guardar", antes: m => { if (leer(m).s && dniMal(m)) return false; }, v: leer }]
      });
      if (!res) return;
      const verTicket = () => { if (res.ticket && res.s && LO.Ticket) LO.Ticket.ver(r, n); };
      if (!admin && x.s === "R") { if (res.ticket) return verTicket(); return LO.toast("Solo un administrador puede modificar un número rendido", "error"); }
      // misma forma para comparar lo que había con lo nuevo (el DNI solo se guarda si se escribió)
      const forma = v => v ? { s: v.s, comprador: v.comprador, cel: v.cel || "", ...(v.dni ? { dni: v.dni } : {}), f: v.f, ...(v.web ? { web: v.web } : {}) } : null;
      const nuevo = res.s ? forma({ ...x, s: res.s, comprador: res.comprador || "Sin nombre", cel: res.cel, dni: res.dni, f: x.f || U.hoy() }) : null;
      const cambio = JSON.stringify(nuevo) !== JSON.stringify(r.numeros[n] ? forma(x) : null);
      if (cambio) {
        if (!nuevo) delete r.numeros[n]; else r.numeros[n] = nuevo;
        Store.registrar(`Número ${R.fmt(r, n)} de ${a.nombre}: ${res.s ? EST[res.s].t : "liberado"}`);
        Store.guardar();
      }
      verTicket();
    };
  };

  /* ---------------- sorteo en vivo ---------------- */
  LO.vistas.sorteo = (cont, rid) => {
    const r = Store.data.rifas.find(x => x.id === rid);
    if (!r) { cont.innerHTML = `<div class="vacio">${ico("ticket")}<p>No encontré esa rifa.</p></div>`; return; }
    if (R.cancelada(r)) { cont.innerHTML = `<div class="vacio">${ico("ban")}<p>La rifa "${esc(r.titulo)}" está cancelada: no se puede sortear. Reactívala desde Rifas si hace falta.</p><a class="btn btn-suave" href="#/panel/rifas/${r.id}">Volver a Rifas</a></div>`; return; }
    const admin = Auth.esAdmin();
    let soloCobrados = r.sorteo ? r.sorteo.soloCobrados : false;
    const orden = r.premios.slice().reverse(); // del menor al premio mayor
    const resultados = r.sorteo ? r.sorteo.resultados.slice() : [];
    const dig = Math.max(3, R.digitos(r));
    const participantes = () => Object.entries(r.numeros).filter(([, x]) => soloCobrados ? x.s !== "V" : true).map(([n]) => +n).filter(n => !resultados.some(z => z.n === n));
    const siguiente = () => orden.find(p => !resultados.some(z => z.premioId === p.id));
    // cuánto dura el giro y cuántas vueltas da cada cifra: lo elige quien conduce el sorteo y queda en este equipo
    const GIRO_DUR = [3, 6, 10, 15, 20, 30], GIRO_VUE = [4, 8, 15, 25, 40];
    const giro = (() => { try { const g = JSON.parse(localStorage.getItem("lofc-giro")) || {}; return { dur: GIRO_DUR.includes(g.dur) ? g.dur : 3, vueltas: GIRO_VUE.includes(g.vueltas) ? g.vueltas : 4 }; } catch (_) { return { dur: 3, vueltas: 4 }; } })();
    const resumenGiro = () => {
      const D = giro.dur, a = Math.min(0.45, D * 0.25), f = Math.min(D - a, Math.min(4.5, Math.max(0.9, D * 0.45)));
      const lento = (giro.vueltas * 10 + 5) / (a / 2 + (D - a - f) + f / 3) < 6; // cifras por segundo del último rodillo
      return `Cada cifra da <b>${giro.vueltas} vueltas</b> y se detienen una tras otra: el número completo aparece a los <b>${D} segundos</b>.${lento ? " Con tanto tiempo y pocas vueltas los números giran despacio; sube las vueltas si los quieres rápidos." : ""}`;
    };
    const opcionesGiro = (nombre, lista, actual, sufijo) => `<div class="gc-op" style="--n:${lista.length}" role="radiogroup">${lista.map(v => `<label><input type="radio" name="${nombre}" value="${v}" ${v === actual ? "checked" : ""}><span>${v}${sufijo}</span></label>`).join("")}</div>`;
    // mientras gira y se muestra el ganador, los avisos de la nube no redibujan la pantalla (cortarían el giro)
    const marca = {}; cont._sorteo = marca;
    let enCurso = false;
    const montado = () => cont._sorteo === marca && !!cont.querySelector(".escenario");
    LO.sorteoEnCurso = () => enCurso && montado();
    let pos = Array(dig).fill(0); // cifra que muestra cada rodillo

    const tarjetaGanador = z => {
      const p = r.premios.find(q => q.id === z.premioId);
      return `<div class="ganador-card"><span class="lugar">${r.premios.indexOf(p) + 1}°</span><div><b>${esc(p ? p.nombre : "Premio")}</b><small>Número <strong>${R.fmt(r, z.n)}</strong> · ${esc(z.comprador)} · vendió ${esc(R.nombreVendedor(r, z.vendedorId, z.n))}</small>${LO.Entrega ? LO.Entrega.enTarjeta(r, z) : ""}</div></div>`;
    };
    const pintar = () => {
      const p = siguiente();
      const total = Object.keys(r.numeros).length;
      cont.innerHTML = `
        <div class="sorteo">
          <div class="sorteo-cab">
            <a class="volver" href="#/panel/rifas">${ico("chevL")} Rifas</a>
            <img src="assets/escudo-claro.png" alt="" class="sorteo-escudo">
            <p class="ceja">Sorteo en vivo</p>
            <h1>${esc(r.titulo)}</h1>
            <p class="sub">${total} números vendidos · ${participantes().length} participan${soloCobrados ? " (solo cobrados)" : ""}</p>
          </div>
          <div class="escenario">
            <p class="premio-actual">${p ? `<span>Se sortea el ${r.premios.indexOf(p) + 1}° premio</span><b>${esc(p.nombre)}</b>` : `<span>Sorteo terminado</span><b>¡Felicitaciones a los ganadores!</b>`}</p>
            <div class="rodillos" id="rodillos">${Array.from({ length: dig }, () => `<div class="rodillo"><div class="cinta">${Array.from({ length: 20 }, (_, i) => `<span>${i % 10}</span>`).join("")}</div></div>`).join("")}</div>
            <div id="revelado" class="revelado"></div>
            ${admin && p ? `<button class="btn btn-rojo btn-grande" data-sortear ${participantes().length ? "" : "disabled"}>${ico("shuffle")}<span>Sortear ${r.premios.indexOf(p) + 1}° premio</span></button>
              <div class="giro-cfg">
                <p class="gc-tit">Giro de los números</p>
                <div class="gc-fila"><span class="gc-et">${ico("clock")}Duración</span>${opcionesGiro("g-dur", GIRO_DUR, giro.dur, " s")}</div>
                <div class="gc-fila"><span class="gc-et">${ico("refresh")}Vueltas</span>${opcionesGiro("g-vue", GIRO_VUE, giro.vueltas, "")}</div>
                <p class="mini gc-resumen" data-resumen>${resumenGiro()}</p>
              </div>
              ${!resultados.length ? `<label class="interruptor ${soloCobrados ? "on" : ""}"><input type="checkbox" data-solo ${soloCobrados ? "checked" : ""}><span>Solo participan números cobrados</span></label>` : ""}` : ""}
            ${!p ? `<a class="btn btn-rojo btn-grande" href="#/panel/acta/${r.id}">${ico("printer")}<span>Ver el acta del sorteo</span></a>` : ""}
            <p class="mini">Azar con el generador criptográfico del navegador (crypto.getRandomValues). Cada número vendido tiene la misma probabilidad.</p>
          </div>
          <div class="ganadores">${resultados.slice().reverse().map(tarjetaGanador).join("")}</div>
          ${admin && resultados.length ? `<button class="btn btn-suave btn-sm anular" data-anular>${ico("refresh")}<span>Anular el sorteo</span></button>` : ""}
        </div>`;
      if (resultados.length) fijarRodillos(resultados[resultados.length - 1].n);
      else pos = Array(dig).fill(0);
    };
    const fijarRodillos = n => {
      pos = [...String(n).padStart(dig, "0")].map(Number);
      cont.querySelectorAll(".cinta").forEach((c, i) => { c.style.transform = `translateY(${-1.2 * pos[i]}em)`; c.style.filter = ""; });
    };
    // Cada rodillo arranca, corre a velocidad pareja y frena hasta su cifra; se detienen de izquierda a derecha
    // y el último lo hace justo al cumplirse la duración elegida. La cinta tiene dos tiras de 0 a 9 y se recorre
    // en círculo, así que admite cualquier número de vueltas.
    const girarRodillos = n => new Promise(res => {
      const s = String(n).padStart(dig, "0");
      const cintas = [...cont.querySelectorAll(".cinta")];
      const D = giro.dur, V = giro.vueltas;
      const hueco = Math.min(3, Math.max(0.7, D * 0.22)); // entre la parada de un rodillo y la del siguiente
      const planes = cintas.map((c, i) => {
        const T = Math.max(0.6, D - (dig - 1 - i) * hueco);
        const desde = pos[i] || 0, d = +s[i];
        const S = V * 10 + ((d - desde + 10) % 10); // cifras que recorre
        const a = Math.min(0.45, T * 0.25); // arranque
        const f = Math.min(T - a, Math.min(4.5, Math.max(0.9, T * 0.45))); // frenado
        const b = T - a - f; // tramo a velocidad pareja
        return { c, i, T, a, b, f, S, desde, d, vmax: S / (a / 2 + b + f / 3), listo: false };
      });
      const t0 = performance.now();
      const paso = ahora => {
        if (!montado()) return res();
        const t = (ahora - t0) / 1000;
        let quedan = 0;
        planes.forEach(pl => {
          if (pl.listo) return;
          const { a, b, f, vmax, T } = pl;
          let x, v;
          if (t >= T) { x = pl.S; v = 0; }
          else if (t < a) { x = vmax * t * t / (2 * a); v = vmax * t / a; }
          else if (t < a + b) { x = vmax * (a / 2 + t - a); v = vmax; }
          else { const u = (t - a - b) / f; x = vmax * (a / 2 + b) + vmax * f / 3 * (1 - (1 - u) ** 3); v = vmax * (1 - u) ** 2; }
          const q = (pl.desde + x) % 10;
          pl.c.style.transform = `translateY(${(-1.2 * q).toFixed(4)}em)`;
          const borroso = Math.min(2.5, Math.max(0, (v - 8) / 10)); // estela cuando va rápido
          pl.c.style.filter = borroso > 0.05 ? `blur(${borroso.toFixed(2)}px)` : "";
          if (t >= T) {
            pl.listo = true; pos[pl.i] = pl.d;
            const rod = pl.c.parentElement; rod.classList.remove("fijo"); void rod.offsetWidth; rod.classList.add("fijo");
          } else quedan++;
        });
        if (quedan) requestAnimationFrame(paso); else setTimeout(res, 150);
      };
      requestAnimationFrame(paso);
    });

    pintar();
    cont.onchange = e => {
      if (e.target.matches("[data-solo]")) { soloCobrados = e.target.checked; pintar(); return; }
      if (e.target.name === "g-dur" || e.target.name === "g-vue") {
        giro[e.target.name === "g-dur" ? "dur" : "vueltas"] = +e.target.value;
        try { localStorage.setItem("lofc-giro", JSON.stringify(giro)); } catch (_) {}
        const rs = cont.querySelector("[data-resumen]"); if (rs) rs.innerHTML = resumenGiro();
      }
    };
    cont.onclick = async e => {
      if (enCurso) return;
      const be = e.target.closest("[data-entrega]");
      if (be) return LO.Entrega && LO.Entrega.registrar(r, be.dataset.entrega);
      if (e.target.closest("[data-anular]")) {
        const entregados = r.entregas ? Object.keys(r.entregas).length : 0;
        if (!(await LO.confirmar("Anular sorteo", `Se borrarán los ganadores y el acta de esta rifa${entregados ? `, y también ${entregados === 1 ? "la entrega registrada" : `las ${entregados} entregas registradas`} con sus actas y fotos` : ""}. Úsalo solo si el sorteo debe repetirse con acuerdo de la Junta. Quedará registrado en la bitácora.`, "Anular sorteo"))) return;
        if (LO.Entrega) LO.Entrega.borrarTodas(r);
        r.sorteo = null; r.estado = "abierta"; resultados.length = 0;
        Store.registrar(`Anuló el sorteo de la ${r.titulo}`); Store.guardar(true); LO.toast("Sorteo anulado"); return pintar();
      }
      const b = e.target.closest("[data-sortear]");
      if (!b) return;
      const p = siguiente(); const pool = participantes();
      if (!p || !pool.length) return;
      enCurso = true;
      cont.querySelectorAll("[data-sortear], [data-solo], .giro-cfg input").forEach(i => { i.disabled = true; });
      const n = pool[U.azar(pool.length)];
      // el ganador queda guardado al apretar el botón: el giro es solo la presentación, y si la página
      // se cierra a mitad del giro el resultado ya está en el acta (no se puede volver a sortear recargando)
      const z = { premioId: p.id, n, comprador: r.numeros[n].comprador, vendedorId: R.vendedor(r, n) };
      resultados.push(z);
      r.sorteo = { fecha: (r.sorteo && r.sorteo.fecha) || new Date().toISOString(), soloCobrados, resultados: resultados.slice(), firmas: (r.sorteo && r.sorteo.firmas) || R.firmasActa() };
      if (!siguiente()) r.estado = "cerrada";
      Store.registrar(`Sorteo ${r.titulo}: ${p.nombre} → número ${R.fmt(r, n)}`);
      Store.guardar(true);
      const escena = cont.querySelector(".escenario");
      escena.classList.add("girando");
      await girarRodillos(n);
      escena.classList.remove("girando");
      if (montado()) {
        const rev = cont.querySelector("#revelado");
        rev.innerHTML = `<div class="revelado-in"><span>¡Ganador del ${r.premios.indexOf(p) + 1}° premio!</span><b>${esc(z.comprador)}</b><small>Número ${R.fmt(r, n)} · vendido por ${esc(R.nombreVendedor(r, z.vendedorId, n))}</small></div>`;
        rev.scrollIntoView({ behavior: "smooth", block: "center" });
        LO.confeti();
      }
      setTimeout(() => { enCurso = false; if (montado()) pintar(); }, 4200);
    };
  };

  /* ---------------- acta ---------------- */
  LO.vistas.acta = (cont, rid) => {
    const r = Store.data.rifas.find(x => x.id === rid);
    if (!r || !r.sorteo) { cont.innerHTML = `<div class="vacio">${ico("printer")}<p>Esta rifa aún no tiene sorteo.</p><a class="btn btn-suave" href="#/panel/rifas">Volver</a></div>`; return; }
    const s = R.resumen(r);
    const f = new Date(r.sorteo.fecha);
    const hora = `${U.pad(f.getHours())}:${U.pad(f.getMinutes())}`;
    const porPremio = r.premios.map((p, i) => ({ p, i, z: r.sorteo.resultados.find(z => z.premioId === p.id) }));
    cont.innerHTML = `
      <div class="vista-cab no-imprimir">
        <div><a class="volver" href="#/panel/rifas">${ico("chevL")} Rifas</a><h1>Acta del sorteo</h1></div>
        <div class="acciones-cab"><button class="btn btn-rojo" onclick="window.print()">${ico("printer")}<span>Imprimir o guardar PDF</span></button></div>
      </div>
      <article class="acta">
        <header class="acta-cab"><img src="assets/escudo.png" alt="Escudo de La Oficina FC"><div><p>${esc(LO.CLUB.nombre)}</p><small>Asociación sin fines de lucro · ${esc(LO.CLUB.ciudad)}, ${esc(LO.CLUB.region)}</small></div></header>
        <h2>Acta del sorteo de la ${esc(r.titulo)}</h2>
        <p>En la ciudad de ${esc(LO.CLUB.ciudad)}, siendo las ${hora} horas del ${f.getDate()} de ${U.MESES[f.getMonth()]} de ${f.getFullYear()}, se realizó el sorteo de la "${esc(r.titulo)}", organizada por ${esc(LO.CLUB.nombre)} como parte de su estrategia de recaudación de fondos para el proyecto "Campus La Oficina".</p>
        <p>Participaron ${r.sorteo.soloCobrados ? "los números cobrados" : "todos los números vendidos"}: ${s.vendidos} de un total de ${s.total} números emitidos, a ${U.soles(r.precio)} cada uno. La selección se hizo con el generador de números aleatorios del panel del club, que asigna a cada número la misma probabilidad. Los premios se sortearon del último al primero, con el siguiente resultado:</p>
        <table class="acta-tabla"><thead><tr><th>Premio</th><th>Producto</th><th>Número</th><th>Ganador</th><th>Vendido por</th></tr></thead>
          <tbody>${porPremio.map(({ p, i, z }) => `<tr><td>${i + 1}°</td><td>${esc(p.nombre)}${p.ficha && !p.ficha.efectivo && R.resumenFicha(p.ficha) ? `<small class="acta-ficha">${esc(R.resumenFicha(p.ficha))}</small>` : ""}</td><td class="mono">${z ? R.fmt(r, z.n) : "—"}</td><td>${z ? esc(z.comprador) : "No sorteado"}</td><td>${z ? esc(R.nombreVendedor(r, z.vendedorId, z.n)) : "—"}</td></tr>`).join("")}</tbody></table>
        <p>Recaudación a la fecha del acta: ${U.soles(s.recaudado)} cobrados, de los cuales ${U.soles(s.caja)} se encuentran en custodia del tesorero y ${U.soles(s.porRendir)} están pendientes de rendición. Los números vendidos y no cobrados suman ${U.soles(s.porCobrar)}.</p>
        <p>Conforme a la norma deportiva 11, esta gestión queda documentada y transparentada ante los asociados. Firman en señal de conformidad:</p>
        <div class="firmas">${(r.sorteo.firmas || R.firmasActa()).map(f => `<div><span class="linea"></span><b>${esc(f.nombre || "................................")}</b><small>${esc(f.etiqueta || f.cargo)}</small></div>`).join("")}</div>
        <footer class="acta-pie">Generado por el panel de La Oficina FC · ${U.fechaNum(U.hoy())}</footer>
      </article>`;
  };

  /* ---------------- confeti ---------------- */
  LO.confeti = () => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const c = document.createElement("canvas");
    c.className = "confeti"; document.body.appendChild(c);
    const ctx = c.getContext("2d");
    const W = c.width = innerWidth, H = c.height = innerHeight;
    const colores = ["#E0161F", "#F4F1EC", "#8E0B12", "#E9B949", "#FFFFFF"];
    const ps = Array.from({ length: 180 }, () => ({ x: W / 2 + (Math.random() - 0.5) * 120, y: H * 0.45, vx: (Math.random() - 0.5) * 16, vy: -Math.random() * 16 - 6, r: Math.random() * 6 + 4, c: colores[Math.floor(Math.random() * colores.length)], g: Math.random() * Math.PI, vg: (Math.random() - 0.5) * 0.3 }));
    let t = 0;
    const quitar = () => { c.remove(); removeEventListener("hashchange", quitar); };
    addEventListener("hashchange", quitar);
    setTimeout(quitar, 5000);
    (function cuadro() {
      ctx.clearRect(0, 0, W, H);
      ps.forEach(p => { p.vy += 0.35; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.g += p.vg; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.g); ctx.fillStyle = p.c; ctx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); ctx.restore(); });
      if (++t < 220) requestAnimationFrame(cuadro); else c.remove();
    })();
  };
})();
