/* =========================================================
   Tesorería: ingresos y egresos del club (solo administradores).
   Los movimientos viven en club/privado (no los ven los asociados
   ni la web). Lo rendido al tesorero por las rifas entra solo:
   no hay que registrarlo de nuevo.
   ========================================================= */
(function () {
  const { U, Store, Auth } = LO;
  const ico = LO.ico, esc = U.esc;

  const CAT = {
    in: [["cuotas", "Cuotas de asociados"], ["patrocinio", "Patrocinios"], ["donacion", "Donaciones"], ["eventos", "Eventos y actividades"],
      ["multas", "Multas y sanciones"], ["saldo", "Saldo inicial de caja"], ["otros_in", "Otros ingresos"]],
    out: [["cancha", "Alquiler de cancha"], ["indumentaria", "Indumentaria y equipo"], ["premios", "Premios de rifas y sorteos"], ["arbitraje", "Arbitraje e inscripciones"],
      ["celebraciones", "Celebraciones y homenajes"], ["campus", "Campus La Oficina"], ["gestion", "Trámites y gestión"], ["otros_out", "Otros egresos"]]
  };
  const MEDIOS = ["Efectivo", "Yape", "Plin", "Transferencia", "Otro"];
  const nombreCat = (tipo, k) => ((CAT[tipo] || []).find(c => c[0] === k) || [k, k === "rifas" ? "Rifas" : "Sin categoría"])[1];
  const r2 = n => Math.round((+n || 0) * 100) / 100;

  const T = LO.Tes = {};
  T.movs = () => ((Store.data.tesoreria || {}).movs || []);
  T.ordenados = () => T.movs().slice().sort((a, b) => a.f.localeCompare(b.f) || String(a.reg || "").localeCompare(String(b.reg || "")));
  T.suma = (lista, tipo) => r2(lista.filter(m => m.tipo === tipo).reduce((s, m) => s + m.monto, 0));
  // dinero de rifas que ya está en manos del tesorero (rifas no canceladas)
  T.rifas = () => (LO.Rifa ? Store.data.rifas.filter(r => !LO.Rifa.cancelada(r)).map(r => ({ r, s: LO.Rifa.resumen(r) })).filter(x => x.s.caja || x.s.porRendir) : []);
  T.cajaRifas = () => LO.Rifa ? r2(LO.Rifa.totalCampus()) : 0;
  T.saldoMovs = () => r2(T.suma(T.movs(), "in") - T.suma(T.movs(), "out"));
  T.saldo = () => r2(T.saldoMovs() + T.cajaRifas());
  T.delMes = ym => T.movs().filter(m => U.mesDe(m.f) === ym);

  /* ---------------- registrar / editar ---------------- */
  async function editar(mov, tipoInicial) {
    const nuevo = !mov;
    const m0 = mov || { tipo: tipoInicial || "in", f: U.mesDe(U.hoy()) === mesVista ? U.hoy() : `${mesVista}-01`, monto: "", cat: "", concepto: "", medio: "Efectivo", ref: "", nota: "" };
    const opciones = (tipo, sel) => CAT[tipo].map(([k, t]) => `<option value="${k}" ${k === sel ? "selected" : ""}>${t}</option>`).join("");
    const res = await LO.modal({
      titulo: nuevo ? (m0.tipo === "in" ? "Registrar ingreso" : "Registrar egreso") : "Editar movimiento",
      ancho: "modal-ancho",
      html: `<form class="form-grid tes-form" onsubmit="return false">
        <div class="col-2 seg-tipo" role="radiogroup" aria-label="Tipo de movimiento">
          <label class="st-in"><input type="radio" name="tipo" value="in" ${m0.tipo === "in" ? "checked" : ""}><span>${ico("subir")}Ingreso</span></label>
          <label class="st-out"><input type="radio" name="tipo" value="out" ${m0.tipo === "out" ? "checked" : ""}><span>${ico("bajar")}Egreso</span></label>
        </div>
        <label class="campo campo-monto"><span>Monto (S/)</span><input name="monto" type="number" inputmode="decimal" min="0.01" step="0.01" value="${esc(m0.monto)}" placeholder="0.00"></label>
        <label class="campo"><span>Fecha</span><input name="f" type="date" value="${esc(m0.f)}" max="${U.toISO(new Date(Date.now() + 366 * 864e5))}"></label>
        <label class="campo"><span>Categoría</span><select name="cat">${opciones(m0.tipo, m0.cat)}</select></label>
        <label class="campo"><span>Medio</span><select name="medio">${MEDIOS.map(x => `<option ${x === m0.medio ? "selected" : ""}>${x}</option>`).join("")}</select></label>
        <label class="campo col-2"><span>Concepto</span><input name="concepto" maxlength="90" value="${esc(m0.concepto)}" placeholder="${m0.tipo === "in" ? "Ej.: cuota de noviembre de 12 asociados" : "Ej.: alquiler de la cancha del viernes"}"></label>
        <label class="campo"><span>N.° de comprobante <small>(opcional)</small></span><input name="ref" maxlength="40" value="${esc(m0.ref)}" placeholder="Boleta, recibo u operación"></label>
        <label class="campo"><span>Nota <small>(opcional)</small></span><input name="nota" maxlength="140" value="${esc(m0.nota)}" placeholder="Quién entregó o recibió, etc."></label>
        <p class="mini col-2">${ico("ticket")} Lo que los asociados rinden al tesorero por las rifas entra solo a la caja: no lo registres aquí.</p>
      </form>`,
      alAbrir: m => {
        const cat = m.querySelector("[name=cat]"), conc = m.querySelector("[name=concepto]"), tit = m.querySelector(".modal-cab h3");
        m.querySelectorAll("[name=tipo]").forEach(x => x.addEventListener("change", () => {
          const t = m.querySelector("[name=tipo]:checked").value;
          cat.innerHTML = opciones(t, "");
          conc.placeholder = t === "in" ? "Ej.: cuota de noviembre de 12 asociados" : "Ej.: alquiler de la cancha del viernes";
          if (nuevo) tit.textContent = t === "in" ? "Registrar ingreso" : "Registrar egreso";
        }));
      },
      acciones: [
        ...(nuevo ? [] : [{ t: `${ico("trash")}<span>Eliminar</span>`, clase: "btn-rojo-suave", v: () => "borrar" }]),
        { t: "Cancelar", v: null, clase: "btn-suave" },
        { t: nuevo ? "Registrar" : "Guardar",
          antes: m => {
            const monto = +m.querySelector("[name=monto]").value;
            if (!(monto > 0)) { LO.toast("Escribe el monto en soles", "error"); m.querySelector("[name=monto]").focus(); return false; }
            if (monto > 1e7) { LO.toast("Revisa el monto: parece demasiado alto", "error"); return false; }
            if (!/^\d{4}-\d{2}-\d{2}$/.test(m.querySelector("[name=f]").value)) { LO.toast("Elige la fecha", "error"); return false; }
            if (m.querySelector("[name=concepto]").value.trim().length < 3) { LO.toast("Escribe el concepto: en qué se usó o de dónde vino", "error"); m.querySelector("[name=concepto]").focus(); return false; }
          },
          v: m => { const g = n => m.querySelector(`[name=${n}]`).value; return { tipo: m.querySelector("[name=tipo]:checked").value, monto: r2(g("monto")), f: g("f"), cat: g("cat"), medio: g("medio"), concepto: g("concepto").trim(), ref: g("ref").trim(), nota: g("nota").trim() }; } }
      ]
    });
    if (!res) return;
    const t = Store.data.tesoreria || (Store.data.tesoreria = { movs: [] });
    // mientras el modal estuvo abierto pudo llegar un cambio de la nube: se trabaja con el movimiento vigente
    if (mov) { mov = t.movs.find(x => x.id === mov.id); if (!mov) return LO.toast("Ese movimiento ya no existe: otro administrador lo eliminó", "error"); }
    if (res === "borrar") {
      if (!(await LO.confirmar("Eliminar movimiento", `Se borrará el ${mov.tipo === "in" ? "ingreso" : "egreso"} de <b>${U.soles(mov.monto)}</b> (${esc(mov.concepto)}) del ${U.fechaNum(mov.f)}. Quedará anotado en la bitácora.`, "Eliminar"))) return;
      t.movs = t.movs.filter(x => x.id !== mov.id);
      Store.registrar(`Tesorería: eliminó el ${mov.tipo === "in" ? "ingreso" : "egreso"} de ${U.soles(mov.monto)} (${mov.concepto}, ${U.fechaNum(mov.f)})`);
      Store.guardar(); LO.toast("Movimiento eliminado");
      return;
    }
    const quien = (Auth.usuario() || {}).usuario || "";
    if (nuevo) t.movs.push({ id: U.uid(), ...res, por: quien, reg: new Date().toISOString() });
    else Object.assign(mov, res, { editado: new Date().toISOString(), editadoPor: quien });
    Store.registrar(`Tesorería: ${nuevo ? "registró" : "editó"} un ${res.tipo === "in" ? "ingreso" : "egreso"} de ${U.soles(res.monto)} · ${nombreCat(res.tipo, res.cat)} (${res.concepto})`);
    mesVista = U.mesDe(res.f);
    Store.guardar();
    LO.toast(nuevo ? (res.tipo === "in" ? "Ingreso registrado" : "Egreso registrado") : "Movimiento actualizado");
  }

  /* ---------------- piezas ---------------- */
  // últimos 6 meses hasta el elegido: barras de ingresos (verde) y egresos (rojo); tocar un mes lo abre
  function grafico() {
    const meses = Array.from({ length: 6 }, (_, i) => U.mesMover(mesVista, i - 5));
    const datos = meses.map(ym => { const l = T.delMes(ym); return { ym, i: T.suma(l, "in"), e: T.suma(l, "out") }; });
    const max = Math.max(1, ...datos.map(d => Math.max(d.i, d.e)));
    if (!datos.some(d => d.i || d.e)) return `<div class="vacio-mini">${ico("wallet")}<span>Aún no hay movimientos en estos meses. Registra el primero con los botones de arriba.</span></div>`;
    const alto = v => v ? Math.max(2, 100 * v / max).toFixed(1) : 0;
    return `<div class="tg-leyenda"><span><i class="tg-p tg-in"></i>Ingresos</span><span><i class="tg-p tg-out"></i>Egresos</span></div>
      <div class="tg" role="list">${datos.map(d => {
        const [y, m] = d.ym.split("-").map(Number);
        const etiqueta = `${U.cap(U.MESES[m - 1])} ${y}: ingresos ${U.soles(d.i)}, egresos ${U.soles(d.e)}`;
        return `<button class="tg-col ${d.ym === mesVista ? "on" : ""}" data-tg="${d.ym}" role="listitem" aria-label="${etiqueta}">
          <span class="tg-tip" aria-hidden="true"><b>${U.cap(U.MESES[m - 1])}</b><span><i class="tg-p tg-in"></i>${U.soles(d.i)}</span><span><i class="tg-p tg-out"></i>${U.soles(d.e)}</span><span class="tg-neto ${d.i - d.e < 0 ? "neg" : ""}">${d.i - d.e < 0 ? "−" : "+"}${U.soles(Math.abs(d.i - d.e))}</span></span>
          <span class="tg-barras"><i class="tg-b tg-in" style="--h:${alto(d.i)}%"></i><i class="tg-b tg-out" style="--h:${alto(d.e)}%"></i></span>
          <span class="tg-mes">${U.MESES[m - 1].slice(0, 3)}${m === 1 || d.ym === meses[0] ? `<small>${y}</small>` : ""}</span>
        </button>`;
      }).join("")}</div>`;
  }

  // reparto por categoría de un tipo en el mes elegido
  function reparto(lista, tipo) {
    const tot = T.suma(lista, tipo);
    if (!tot) return `<p class="mini">Sin ${tipo === "in" ? "ingresos" : "egresos"} registrados en ${U.mesLabel(mesVista).toLowerCase()}.</p>`;
    const por = {};
    lista.filter(m => m.tipo === tipo).forEach(m => { por[m.cat] = r2((por[m.cat] || 0) + m.monto); });
    const filas = Object.entries(por).sort((a, b) => b[1] - a[1]);
    return `<ul class="tes-reparto t-${tipo}">${filas.map(([k, v]) => `<li><span class="tr-nom">${esc(nombreCat(tipo, k))}</span><b>${U.soles(v)}</b>
      <span class="tr-barra"><i style="width:${(100 * v / filas[0][1]).toFixed(1)}%"></i></span><small>${Math.round(100 * v / tot)}%</small></li>`).join("")}</ul>`;
  }

  function fila(m) {
    return `<li class="tes-mov t-${m.tipo}">
      <span class="tm-ico" aria-hidden="true">${ico(m.tipo === "in" ? "subir" : "bajar")}</span>
      <div class="tm-info"><b>${esc(m.concepto)}</b><small>${U.fechaCorta(m.f)} · ${esc(nombreCat(m.tipo, m.cat))} · ${esc(m.medio || "")}${m.ref ? ` · N.° ${esc(m.ref)}` : ""}${m.nota ? ` · ${esc(m.nota)}` : ""}</small></div>
      <b class="tm-monto">${m.tipo === "in" ? "+" : "−"}${U.soles(m.monto)}</b>
      <button class="btn-icono" data-tes-editar="${m.id}" title="Editar o eliminar" aria-label="Editar ${esc(m.concepto)}">${ico("edit")}</button>
    </li>`;
  }

  function exportar() {
    let saldo = 0;
    const filas = [["Fecha", "Tipo", "Categoría", "Concepto", "Medio", "N.° comprobante", "Ingreso", "Egreso", "Saldo de movimientos", "Nota", "Registrado por"]];
    T.ordenados().forEach(m => {
      saldo = r2(saldo + (m.tipo === "in" ? m.monto : -m.monto));
      filas.push([U.fechaNum(m.f), m.tipo === "in" ? "Ingreso" : "Egreso", nombreCat(m.tipo, m.cat), m.concepto, m.medio || "", m.ref || "", m.tipo === "in" ? m.monto.toFixed(2) : "", m.tipo === "out" ? m.monto.toFixed(2) : "", saldo.toFixed(2), m.nota || "", m.por || ""]);
    });
    filas.push([]);
    filas.push(["", "", "", "Rifas: rendido al tesorero (automático)", "", "", T.cajaRifas().toFixed(2), "", "", "", ""]);
    filas.push(["", "", "", "SALDO EN CAJA", "", "", "", "", T.saldo().toFixed(2), "", ""]);
    U.descargar(`tesoreria-la-oficina-fc-${U.hoy()}.csv`, U.csv(filas), "text/csv;charset=utf-8");
    Store.registrar("Tesorería: descargó el registro de movimientos"); Store.guardar(true);
    LO.toast("Registro de tesorería descargado");
  }

  /* ---------------- vista ---------------- */
  let mesVista = U.mesActual(), verTipo = "todos", busca = "";
  LO.vistas.tesoreria = cont => {
    if (!Auth.esAdmin()) return LO.ir("#/panel/inicio");
    const delMes = T.delMes(mesVista);
    const ing = T.suma(delMes, "in"), egr = T.suma(delMes, "out"), neto = r2(ing - egr);
    const saldo = T.saldo(), rifas = T.rifas();
    const q = U.normal(busca.trim());
    const lista = delMes.filter(m => (verTipo === "todos" || m.tipo === verTipo) && (!q || U.normal(`${m.concepto} ${m.nota} ${m.ref} ${nombreCat(m.tipo, m.cat)} ${m.medio}`).includes(q)))
      .sort((a, b) => b.f.localeCompare(a.f) || String(b.reg || "").localeCompare(String(a.reg || "")));
    const nIn = delMes.filter(m => m.tipo === "in").length, nOut = delMes.length - nIn;

    cont.innerHTML = `
      <div class="vista-cab">
        <div><p class="ceja">Administración</p><h1>Tesorería</h1></div>
        <div class="acciones-cab">
          <div class="sel-mes"><button class="btn-icono" data-mes="-1" aria-label="Mes anterior">${ico("chevL")}</button><strong>${U.mesLabel(mesVista)}</strong><button class="btn-icono" data-mes="1" aria-label="Mes siguiente">${ico("chevR")}</button></div>
          <button class="btn btn-verde" data-nuevo="in">${ico("subir")}<span>Ingreso</span></button>
          <button class="btn btn-rojo" data-nuevo="out">${ico("bajar")}<span>Egreso</span></button>
        </div>
      </div>

      <section class="tes-hero">
        <div class="th-saldo">
          <p class="ceja">Saldo en caja</p>
          <b class="${saldo < 0 ? "neg" : ""}">${saldo < 0 ? "−" : ""}${U.soles(Math.abs(saldo))}</b>
          <p class="mini">Custodia del tesorero (norma 11). Suma los movimientos registrados y lo rendido por las rifas.</p>
        </div>
        <dl class="th-partes">
          <div><dt>${ico("wallet")} Movimientos registrados</dt><dd class="${T.saldoMovs() < 0 ? "neg" : ""}">${T.saldoMovs() < 0 ? "−" : ""}${U.soles(Math.abs(T.saldoMovs()))}</dd></div>
          <div><dt>${ico("ticket")} Rifas: rendido al tesorero</dt><dd>${U.soles(T.cajaRifas())}</dd></div>
        </dl>
      </section>

      <div class="kpis">
        <div class="kpi kpi-in"><span>Ingresos de ${U.MESES[+mesVista.slice(5) - 1]}</span><b>${U.soles(ing)}</b><small>${nIn} ${nIn === 1 ? "movimiento" : "movimientos"}</small></div>
        <div class="kpi kpi-out"><span>Egresos de ${U.MESES[+mesVista.slice(5) - 1]}</span><b>${U.soles(egr)}</b><small>${nOut} ${nOut === 1 ? "movimiento" : "movimientos"}</small></div>
        <div class="kpi ${neto < 0 ? "kpi-alerta" : ""}"><span>Resultado del mes</span><b class="${neto < 0 ? "txt-bad" : ""}">${neto < 0 ? "−" : neto > 0 ? "+" : ""}${U.soles(Math.abs(neto))}</b><small>${neto < 0 ? "se gastó más de lo que entró" : neto > 0 ? "entró más de lo que se gastó" : "sin diferencia"}</small></div>
        <div class="kpi kpi-info"><span>Rifas por rendir</span><b>${U.soles(rifas.reduce((s, x) => s + x.s.porRendir, 0))}</b><small>cobrado, aún en manos de asociados</small></div>
      </div>

      <div class="rejilla-2">
        <section class="tarjeta"><header class="tarjeta-cab"><h2>${ico("calendar")} Últimos seis meses</h2><span class="mini">Toca un mes para verlo</span></header>${grafico()}</section>
        <section class="tarjeta"><header class="tarjeta-cab"><h2>${ico("list")} ${U.mesLabel(mesVista)} por categoría</h2></header>
          <h3 class="sub-tarjeta tes-sub-in">${ico("subir")} De dónde vino</h3>${reparto(delMes, "in")}
          <h3 class="sub-tarjeta tes-sub-out">${ico("bajar")} En qué se gastó</h3>${reparto(delMes, "out")}
        </section>
      </div>

      <section class="tarjeta">
        <header class="tarjeta-cab"><h2>${ico("receipt")} Movimientos de ${U.mesLabel(mesVista).toLowerCase()}</h2>
          <div class="acciones-cab"><button class="btn btn-suave btn-sm" data-exportar ${T.movs().length ? "" : "disabled"}>${ico("download")}<span>Exportar a Excel</span></button></div></header>
        ${delMes.length ? `<div class="filtros tes-filtros">
          <div class="seg">${[["todos", "Todos", delMes.length], ["in", "Ingresos", nIn], ["out", "Egresos", nOut]].map(([k, t, n]) => `<button class="${verTipo === k ? "on" : ""}" data-ver="${k}">${t} <small>${n}</small></button>`).join("")}</div>
          <div class="buscador">${ico("search")}<input type="search" placeholder="Buscar concepto, nota o comprobante" value="${esc(busca)}" data-busca></div>
        </div>` : ""}
        ${lista.length ? `<ul class="tes-movs">${lista.map(fila).join("")}</ul>`
          : delMes.length ? `<div class="vacio-mini">${ico("search")}<span>Ningún movimiento coincide con el filtro.</span></div>`
          : `<div class="tes-vacio">${ico("wallet")}<p><b>Sin movimientos en ${U.mesLabel(mesVista).toLowerCase()}.</b> Registra cada entrada y salida de dinero del club: cuotas, alquiler de cancha, compras, premios. Si recién empiezas, anota primero el <b>saldo inicial de caja</b> como un ingreso.</p>
              <div class="botonera"><button class="btn btn-verde" data-nuevo="in">${ico("subir")}<span>Registrar ingreso</span></button><button class="btn btn-rojo" data-nuevo="out">${ico("bajar")}<span>Registrar egreso</span></button></div></div>`}
      </section>

      <section class="tarjeta">
        <header class="tarjeta-cab"><h2>${ico("ticket")} Fondos de rifas</h2><a class="enlace" href="#/panel/rifas">Rifas ${ico("arrowR")}</a></header>
        ${rifas.length ? `<ul class="tes-rifas">${rifas.map(x => `<li><span class="tr-nom"><b>${esc(x.r.titulo)}</b><small>${x.s.R} números rendidos${x.s.porRendir ? ` · ${U.soles(x.s.porRendir)} por rendir` : ""}</small></span><b>${U.soles(x.s.caja)}</b></li>`).join("")}</ul>
          <p class="mini">Entra solo a la caja cuando registras una rendición en Rifas. Las rifas canceladas no suman.</p>`
          : `<div class="vacio-mini">${ico("ticket")}<span>Todavía no hay dinero de rifas rendido al tesorero. Cuando registres una rendición en Rifas, aparecerá aquí y sumará al saldo.</span></div>`}
      </section>`;

    cont.onclick = e => {
      const b = e.target.closest("[data-mes],[data-nuevo],[data-tes-editar],[data-ver],[data-exportar],[data-tg]");
      if (!b) return;
      if (b.dataset.mes) { mesVista = U.mesMover(mesVista, +b.dataset.mes); return LO.vistas.tesoreria(cont); }
      if (b.dataset.tg) { mesVista = b.dataset.tg; return LO.vistas.tesoreria(cont); }
      if (b.dataset.nuevo) return editar(null, b.dataset.nuevo);
      if (b.dataset.tesEditar) { const m = T.movs().find(x => x.id === b.dataset.tesEditar); if (m) editar(m); return; }
      if (b.dataset.ver) { verTipo = b.dataset.ver; return LO.vistas.tesoreria(cont); }
      if (b.dataset.exportar !== undefined) exportar();
    };
    cont.oninput = e => {
      if (!e.target.matches("[data-busca]")) return;
      busca = e.target.value; const pos = e.target.selectionStart;
      LO.vistas.tesoreria(cont);
      const i = cont.querySelector("[data-busca]"); if (i) { i.focus(); i.setSelectionRange(pos, pos); }
    };
  };
})();
