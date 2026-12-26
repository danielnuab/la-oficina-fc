/* =========================================================
   Asistencia: jornadas, pasar lista, equipos por orden de
   llegada y alertas según el reglamento del club.
   ========================================================= */
(function () {
  const { U, Store, Auth } = LO;
  const ico = LO.ico, esc = U.esc;

  const ESTADOS = LO.ESTADOS = {
    P: { t: "Presente", c: "ok", ico: "check" },
    T: { t: "Tardanza", c: "warn", ico: "clock" },
    J: { t: "Justificada", c: "info", ico: "shield" },
    A: { t: "Dijo \"APTO\" y faltó", c: "apto", ico: "alert" },
    F: { t: "Falta", c: "bad", ico: "x" }
  };
  const TIPOS = LO.TIPOS = {
    recreativo: { t: "Recreativo", d: "Lunes o viernes · 6 vs 6" },
    reto: { t: "Reto oficial", d: "11 vs 11 contra otro club" },
    entreno: { t: "Entrenamiento 11 vs 11", d: "Mensual · Estadio Ricardo Cruzalegui" },
    reunion: { t: "Reunión", d: "Asamblea o Junta Directiva" }
  };

  /* ---------------- motor de cálculo ---------------- */
  const A = LO.Asis = {};
  A.jornadas = () => Store.data.jornadas.slice().sort((a, b) => a.fecha.localeCompare(b.fecha));
  A.delMes = ym => A.jornadas().filter(j => U.mesDe(j.fecha) === ym);
  A.esperado = (a, j) => (a.activo && (a.alta || "0000") <= j.fecha) || !!j.registros[a.id];
  A.estado = (a, j) => {
    const r = j.registros[a.id];
    if (r) return r.e;
    if (!A.esperado(a, j)) return null;
    return (j.fecha < U.hoy() || j.cerrada) ? "F" : null; // la de hoy no cuenta faltas hasta cerrar la lista
  };
  A.resumen = (a, jornadas) => {
    const r = { total: 0, P: 0, T: 0, F: 0, J: 0, A: 0 };
    jornadas.forEach(j => { const e = A.estado(a, j); if (e) { r.total++; r[e]++; } });
    r.asistio = r.P + r.T; r.ausencias = r.F + r.A;
    const base = r.total - r.J;
    r.pct = base > 0 ? Math.round(100 * r.asistio / base) : null;
    return r;
  };
  A.racha = a => {
    let n = 0;
    const js = A.jornadas().filter(j => j.fecha <= U.hoy()).reverse();
    for (const j of js) { const e = A.estado(a, j); if (!e || e === "J") continue; if (e === "P" || e === "T") n++; else break; }
    return n;
  };
  A.presentesDe = j => Object.entries(j.registros).filter(([, r]) => r.e === "P" || r.e === "T").sort((x, y) => (x[1].t || 999) - (y[1].t || 999)).map(([id]) => id);
  A.pctJornada = j => {
    const esperados = Store.data.asociados.filter(a => A.esperado(a, j)).length;
    return esperados ? Math.round(100 * A.presentesDe(j).length / esperados) : 0;
  };
  A.proximaJornada = () => {
    const d = new Date(); d.setHours(0, 0, 0, 0);
    for (let i = 0; i < 8; i++) { if (LO.CLUB.diasJuego.includes(d.getDay())) return U.toISO(d); d.setDate(d.getDate() + 1); }
    return U.hoy();
  };
  A.ultimoDiaSemana = (ym, dia) => { const [y, m] = ym.split("-").map(Number); const d = new Date(y, m, 0); while (d.getDay() !== dia) d.setDate(d.getDate() - 1); return U.toISO(d); };
  A.proximoCumple = a => {
    const md = U.cumpleMD(a.cumple);
    if (!md) return null;
    const hoy = U.parse(U.hoy());
    let d = new Date(hoy.getFullYear(), md[0] - 1, md[1]);
    if (d < hoy) d = new Date(hoy.getFullYear() + 1, md[0] - 1, md[1]);
    return U.toISO(d);
  };
  A.cumpleInfo = a => {
    const fecha = A.proximoCumple(a);
    if (!fecha) return null;
    const dias = U.diasEntre(U.hoy(), fecha);
    const desde = U.toISO(new Date(U.parse(fecha).getTime() - 31 * 86400000));
    const partidos = A.jornadas().filter(j => j.fecha >= desde && j.fecha < fecha && j.tipo !== "reunion" && ["P", "T"].includes(A.estado(a, j))).length;
    const ym = fecha.slice(0, 7);
    return { fecha, dias, partidos, ok: partidos >= 3, lunes: A.ultimoDiaSemana(ym, 1), viernes: A.ultimoDiaSemana(ym, 5) };
  };

  /* Alertas del reglamento */
  A.alertas = (ym, soloId) => {
    const out = [];
    const js = A.delMes(ym);
    const mes = U.mesLabel(ym).split(" ")[0].toLowerCase();
    const lista = Store.data.asociados.filter(a => (soloId ? a.id === soloId : a.activo));
    const limite = [], cerca = [], tardes = [];
    const quien = x => `${U.nombreDe(x.a.nombre)} (${x.k})`;
    lista.forEach(a => {
      const r = A.resumen(a, js);
      if (r.ausencias >= 3) limite.push({ a, k: r.ausencias });
      else if (r.ausencias === 2 && ym === U.mesActual()) cerca.push({ a, k: 2 });
      js.forEach(j => {
        if (A.estado(a, j) === "A") out.push({ n: j.tipo === "reto" ? 3 : 2, ico: "flag", a, clase: "apto", fecha: j.fecha, reto: j.tipo === "reto", t: `${U.nombreDe(a.nombre)} dijo "APTO" y no fue (${U.fechaCorta(j.fecha)})`, d: `Norma deportiva 15: falta ${j.tipo === "reto" ? "grave (reto oficial)" : "leve (partido recreativo)"}.` });
      });
      if (r.T >= 2) tardes.push({ a, k: r.T });
      const c = A.cumpleInfo(a);
      if (c && c.dias <= 30) out.push({ n: 0, ico: "cake", a, clase: "cumple", cumple: c, t: `Cumpleaños de ${U.nombreDe(a.nombre)}: ${U.fechaCorta(c.fecha)}`, d: `${c.ok ? "Cumple" : "Aún no cumple"} el requisito de 3 partidos previos (${Math.min(c.partidos, 3)}/3). Homenaje: lunes ${U.parse(c.lunes).getDate()} o viernes ${U.parse(c.viernes).getDate()} de ${U.MESES[U.parse(c.fecha).getMonth()]}.` });
    });
    const regla = "Reglas de WhatsApp, motivos de salida 1: tres ausencias (continuas o discontinuas) en un mes implican el retiro del grupo, con opción a reingresar.";
    if (soloId) {
      if (limite.length) out.push({ n: 3, ico: "alert", t: `Tienes ${limite[0].k} ausencias en ${mes}`, d: regla });
      if (cerca.length) out.push({ n: 2, ico: "alert", t: "Estás a una ausencia del límite", d: `Llevas 2 ausencias en ${mes}. La tercera activa el retiro del grupo de WhatsApp.` });
      if (tardes.length) out.push({ n: 1, ico: "clock", t: `${tardes[0].k} tardanzas en ${mes}`, d: "Los retrasos injustificados que alteran la programación son falta leve." });
    } else {
      limite.sort((x, y) => y.k - x.k); cerca.sort((x, y) => x.a.nombre.localeCompare(y.a.nombre, "es")); tardes.sort((x, y) => y.k - x.k);
      if (limite.length) out.push({ n: 3, ico: "alert", titulo: "3 o más ausencias", gente: limite.map(x => ({ a: x.a, d: `${x.k} ausencias` })), regla, t: `${limite.length} con 3 o más ausencias en ${mes}`, d: `${limite.map(quien).join(", ")}. ${regla}` });
      if (cerca.length) out.push({ n: 2, ico: "user", titulo: "A una ausencia del límite", gente: cerca.map(x => ({ a: x.a, d: "2 ausencias" })), regla: "Con la tercera ausencia del mes corresponde el retiro del grupo de WhatsApp, con opción a reingresar.", t: `${cerca.length} a una ausencia del límite`, d: `${cerca.map(x => U.nombreDe(x.a.nombre)).join(", ")}: llevan 2 ausencias en ${mes}.` });
      if (tardes.length) out.push({ n: 1, ico: "clock", titulo: "Tardanzas reiteradas", gente: tardes.map(x => ({ a: x.a, d: `${x.k} tardanzas` })), regla: "Los retrasos injustificados que alteran la programación son falta leve.", t: `${tardes.length} con tardanzas reiteradas`, d: `${tardes.map(quien).join(", ")}. Los retrasos injustificados que alteran la programación son falta leve.` });
    }
    if (!soloId && ym <= U.mesActual()) {
      if (!js.some(j => j.tipo === "entreno")) out.push({ n: 1, ico: "ball", t: `Falta el entrenamiento 11 vs 11 de ${mes}`, d: "Norma deportiva 19: es obligatorio una vez al mes en el Estadio Municipal \"Ricardo Cruzalegui\"." });
      const sinFoto = js.filter(j => !j.foto && j.tipo !== "reunion" && j.fecha <= U.hoy()).length;
      if (sinFoto) out.push({ n: 1, ico: "camera", t: `${sinFoto} jornada${sinFoto > 1 ? "s" : ""} sin foto oficial`, d: "Norma deportiva 16: foto grupal con marca de fecha y hora, compartida el mismo día." });
    }
    return out.sort((x, y) => y.n - x.n);
  };

  /* Una fila por asunto: las alertas de "APTO" y los cumpleaños, que salen una por persona, se reúnen */
  const agruparAlertas = alertas => {
    const filas = alertas.filter(x => !x.clase);
    const apto = alertas.filter(x => x.clase === "apto"), cumple = alertas.filter(x => x.clase === "cumple");
    if (apto.length) {
      const por = new Map();
      apto.forEach(x => { if (!por.has(x.a.id)) por.set(x.a.id, { a: x.a, f: [] }); por.get(x.a.id).f.push(x); });
      filas.push({ n: Math.max(...apto.map(x => x.n)), ico: "flag", titulo: "Dijeron \"APTO\" y no fueron",
        gente: [...por.values()].map(g => ({ a: g.a, d: g.f.map(x => U.fechaCorta(x.fecha) + (x.reto ? " (reto)" : "")).join(" · ") })),
        regla: "Norma deportiva 15: es falta leve en un partido recreativo y falta grave en un reto oficial." });
    }
    if (cumple.length) filas.push({ n: 0, ico: "cake", titulo: "Cumpleaños en 30 días",
      gente: [...cumple].sort((x, y) => x.cumple.dias - y.cumple.dias).map(({ a, cumple: c }) => ({ a, d: `${U.fechaCorta(c.fecha)} · ${Math.min(c.partidos, 3)}/3 partidos · homenaje: lun ${U.parse(c.lunes).getDate()} o vie ${U.parse(c.viernes).getDate()}` })),
      regla: "Para el homenaje se piden 3 partidos previos al cumpleaños." });
    return filas.sort((x, y) => y.n - x.n);
  };
  const NIVEL = ["Dato", "Aviso", "Atención", "Urgente"];
  const abiertas = new Set(); // filas desplegadas: se conservan cuando la vista se redibuja
  document.addEventListener("toggle", e => {
    const k = e.target.dataset && e.target.dataset.alerta;
    if (k) abiertas[e.target.open ? "add" : "delete"](k);
  }, true);

  /* op.personal: avisos de un solo asociado, con el texto a la vista */
  A.htmlAlertas = (alertas, op = {}) => {
    if (!alertas.length) return `<div class="vacio-mini">${ico("check")}<span>Sin alertas. Todo en orden según el reglamento.</span></div>`;
    const icono = x => `<span class="al-ico">${ico(x.ico)}</span>`;
    const fila = x => {
      if (op.personal || !x.gente) return `<li class="alerta n${x.n}"><div class="al-fila">${icono(x)}<div class="al-txt"><b>${esc(x.t)}</b><small>${esc(x.d)}</small></div></div></li>`;
      const g = x.gente, resto = g.length - 1;
      return `<li class="alerta n${x.n}"><details data-alerta="${esc(x.titulo)}" ${abiertas.has(x.titulo) ? "open" : ""}>
        <summary class="al-fila">${icono(x)}<div class="al-txt"><b>${esc(x.titulo)}</b><small class="al-previa"><span>${esc(U.nombreDe(g[0].a.nombre))}</span>${resto ? `<i>y ${resto} más</i>` : ""}</small></div>
          <span class="al-num" title="${NIVEL[x.n]}">${g.length}<span class="solo-lector"> ${g.length === 1 ? "asociado" : "asociados"}, nivel: ${NIVEL[x.n]}</span></span>${ico("chevD")}</summary>
        <div class="al-detalle"><ul class="al-gente">${g.map(p => `<li${p.d.length > 22 ? ' class="largo"' : ""}><span class="avatar xs">${esc(U.iniciales(p.a.nombre))}</span><div class="al-quien"><span class="al-nombre">${esc(U.nombreDe(p.a.nombre))}</span><small>${esc(p.d)}</small></div></li>`).join("")}</ul>
          <p class="al-regla">${esc(x.regla)}</p></div></details></li>`;
    };
    return `<ul class="alertas">${(op.personal ? alertas : agruparAlertas(alertas)).map(fila).join("")}</ul>`;
  };

  /* ---------------- vistas ---------------- */
  let mesVista = U.mesActual();

  function calendario(ym, js, propio) {
    const [y, m] = ym.split("-").map(Number);
    const primero = new Date(y, m - 1, 1);
    const offset = (primero.getDay() + 6) % 7; // semana empieza lunes
    const diasMes = new Date(y, m, 0).getDate();
    let celdas = "";
    for (let i = 0; i < offset; i++) celdas += `<div class="cal-dia vacio"></div>`;
    for (let d = 1; d <= diasMes; d++) {
      const f = `${ym}-${U.pad(d)}`;
      const dia = new Date(y, m - 1, d).getDay();
      const jj = js.filter(j => j.fecha === f);
      const j = jj[0];
      let pill = "";
      if (j) {
        if (propio) {
          const e = A.estado(propio, j);
          pill = e ? `<span class="cal-est e-${ESTADOS[e].c}">${ico(ESTADOS[e].ico)}</span>` : `<span class="cal-est">·</span>`;
        } else {
          const p = A.pctJornada(j);
          pill = `<span class="cal-pill t-${j.tipo}" style="--p:${p}">${A.presentesDe(j).length}<small>${ico("user")}</small></span>`;
        }
      }
      celdas += `<button class="cal-dia ${LO.CLUB.diasJuego.includes(dia) ? "juego" : ""} ${f === U.hoy() ? "hoy" : ""} ${j ? "tiene" : ""}" data-fecha="${f}" ${j ? `data-j="${j.id}"` : ""} ${!j && propio ? "disabled" : ""}>
        <span class="num">${d}</span>${pill}${jj.length > 1 ? `<i class="mas">+${jj.length - 1}</i>` : ""}
        ${j ? `<span class="cal-tipo">${TIPOS[j.tipo].t}</span>` : ""}
      </button>`;
    }
    return `<div class="cal">
      <div class="cal-cab">${["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map((d, i) => `<span class="${i === 0 || i === 4 ? "juego" : ""}">${d}</span>`).join("")}</div>
      <div class="cal-grid">${celdas}</div>
    </div>`;
  }

  function selectorMes() {
    return `<div class="sel-mes">
      <button class="btn-icono" data-mes="-1" aria-label="Mes anterior">${ico("chevL")}</button>
      <strong>${U.mesLabel(mesVista)}</strong>
      <button class="btn-icono" data-mes="1" aria-label="Mes siguiente">${ico("chevR")}</button>
    </div>`;
  }

  function matriz(js) {
    if (!js.length) return `<div class="vacio">${ico("calendar")}<p>No hay jornadas registradas en ${U.mesLabel(mesVista).toLowerCase()}.</p></div>`;
    const asoc = Store.data.asociados.filter(a => js.some(j => A.esperado(a, j))).sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
    return `<div class="tabla-scroll"><table class="matriz">
      <thead><tr><th class="fija">Asociado</th>${js.map(j => `<th title="${TIPOS[j.tipo].t}"><a href="#/panel/lista/${j.id}">${U.parse(j.fecha).getDate()}<small>${U.DIAS[U.parse(j.fecha).getDay()].slice(0, 2)}</small></a></th>`).join("")}<th>%</th><th>Aus.</th></tr></thead>
      <tbody>${asoc.map(a => {
        const r = A.resumen(a, js);
        return `<tr><td class="fija"><span class="m-asoc"><span class="avatar xs">${U.iniciales(a.nombre)}</span><span>${esc(a.nombre)}${a.activo ? "" : ` <small class="m-inactivo">inactivo</small>`}</span></span></td>${js.map(j => { const e = A.estado(a, j); return `<td>${e ? `<i class="punto e-${ESTADOS[e].c}" title="${ESTADOS[e].t}">${e}</i>` : `<i class="punto">·</i>`}</td>`; }).join("")}
        <td class="num"><b class="${r.pct >= 75 ? "txt-ok" : r.pct < 50 ? "txt-bad" : ""}">${r.pct ?? "—"}${r.pct != null ? "%" : ""}</b></td><td class="num ${r.ausencias >= 3 ? "txt-bad" : ""}">${r.ausencias}</td></tr>`;
      }).join("")}</tbody></table></div>
      <div class="leyenda">${Object.values(ESTADOS).map(e => `<span><i class="punto e-${e.c}"></i>${e.t}</span>`).join("")}</div>`;
  }

  async function nuevaJornada(fecha) {
    const dia = U.parse(fecha).getDay();
    const sugerido = LO.CLUB.diasJuego.includes(dia) ? "recreativo" : dia === 0 ? "entreno" : "reto";
    const tipo = await LO.modal({
      titulo: `Nueva jornada · ${U.fechaLarga(fecha)}`,
      html: `<p class="texto-modal">¿Qué se jugó (o se jugará) ese día?</p>
        <div class="opciones-tipo">${Object.entries(TIPOS).map(([k, t]) => `<label class="opcion"><input type="radio" name="tipo" value="${k}" ${k === sugerido ? "checked" : ""}><span><b>${t.t}</b><small>${t.d}</small></span></label>`).join("")}</div>`,
      acciones: [{ t: "Cancelar", v: null, clase: "btn-suave" }, { t: "Crear y pasar lista", v: m => m.querySelector("input[name=tipo]:checked").value }]
    });
    if (!tipo) return;
    const j = { id: U.uid(), fecha, tipo, foto: false, nota: "", registros: {} };
    Store.data.jornadas.push(j);
    Store.registrar(`Creó la jornada ${TIPOS[tipo].t} del ${U.fechaNum(fecha)}`);
    Store.guardar(true);
    LO.ir("#/panel/lista/" + j.id);
  }

  LO.vistas.asistencia = (cont) => {
    const admin = Auth.esAdmin();
    const yo = Store.asociado(Auth.usuario().asociadoId);
    const js = A.delMes(mesVista);
    if (!admin) return vistaPropia(cont, yo, js);
    const asoc = Store.activos();
    const proms = asoc.map(a => A.resumen(a, js)).filter(r => r.pct != null);
    const prom = proms.length ? Math.round(proms.reduce((s, r) => s + r.pct, 0) / proms.length) : null;
    const top = asoc.map(a => ({ a, r: A.resumen(a, js) })).filter(x => x.r.total).sort((x, y) => y.r.asistio - x.r.asistio || (y.r.pct ?? 0) - (x.r.pct ?? 0))[0];
    const alertas = A.alertas(mesVista);
    const prox = A.proximaJornada();
    const jHoy = Store.data.jornadas.find(j => j.fecha === prox);
    cont.innerHTML = `
      <div class="vista-cab">
        <div><p class="ceja">Control de asistencia</p><h1>Asistencia</h1></div>
        <div class="acciones-cab">
          ${selectorMes()}
          <button class="btn btn-rojo" data-nueva="${prox}">${ico("plus")}<span>${jHoy ? "Abrir lista de " : "Pasar lista · "}${U.fechaCorta(prox)}</span></button>
        </div>
      </div>
      <div class="kpis">
        <div class="kpi"><span>Jornadas</span><b>${js.length}</b><small>${js.filter(j => j.tipo === "recreativo").length} recreativas</small></div>
        <div class="kpi"><span>Asistencia promedio</span><b>${prom ?? "—"}${prom != null ? "%" : ""}</b><small>de los asociados activos</small></div>
        <div class="kpi"><span>Más constante</span><b class="kpi-nombre">${top ? esc(U.nombreDe(top.a.nombre)) : "—"}</b><small>${top ? `${top.r.asistio} de ${top.r.total} jornadas` : "sin datos"}</small></div>
        <div class="kpi ${alertas.some(a => a.n >= 3) ? "kpi-alerta" : ""}"><span>Alertas del reglamento</span><b>${alertas.filter(a => a.n >= 2).length}</b><small>${alertas.length} avisos en total</small></div>
      </div>
      <div class="rejilla-2 rejilla-cal">
        <section class="tarjeta">
          <header class="tarjeta-cab"><h2>${ico("calendar")} Calendario</h2><span class="mini">Toca un día para pasar lista</span></header>
          ${calendario(mesVista, js)}
          <div class="leyenda"><span><i class="punto t-recreativo"></i>Recreativo</span><span><i class="punto t-reto"></i>Reto oficial</span><span><i class="punto t-entreno"></i>11 vs 11</span><span><i class="punto t-reunion"></i>Reunión</span><span>El número indica los presentes</span></div>
        </section>
        <section class="tarjeta">
          <header class="tarjeta-cab"><h2>${ico("alert")} Alertas según el reglamento</h2></header>
          <div class="alertas-scroll">${A.htmlAlertas(alertas)}</div>
        </section>
      </div>
      <section class="tarjeta">
        <header class="tarjeta-cab"><h2>${ico("grid")} Registro del mes</h2>
          <div class="acciones-registro">
            <button class="btn btn-suave btn-sm" data-pdf ${js.length ? "" : "disabled"}>${ico("pdf")}<span>Exportar en PDF</span></button>
            <button class="btn btn-suave btn-sm" data-csv ${js.length ? "" : "disabled"}>${ico("download")}<span>Exportar a Excel</span></button>
          </div></header>
        ${matriz(js)}
      </section>`;
    cont.onclick = e => {
      const b = e.target.closest("[data-mes],[data-fecha],[data-nueva],[data-csv],[data-pdf]");
      if (!b) return;
      if (b.dataset.mes) { mesVista = U.mesMover(mesVista, +b.dataset.mes); return LO.vistas.asistencia(cont); }
      if (b.dataset.j) return LO.ir("#/panel/lista/" + b.dataset.j);
      if (b.dataset.fecha) return nuevaJornada(b.dataset.fecha);
      if (b.dataset.nueva) { const j = Store.data.jornadas.find(x => x.fecha === b.dataset.nueva); return j ? LO.ir("#/panel/lista/" + j.id) : nuevaJornada(b.dataset.nueva); }
      if (b.dataset.csv !== undefined) exportarCSV(js);
      if (b.dataset.pdf !== undefined) exportarPDF(js, b);
    };
  };

  function exportarCSV(js) {
    const asoc = Store.data.asociados.filter(a => js.some(j => A.esperado(a, j)));
    const filas = [["Asociado", "Dorsal", ...js.map(j => `${U.fechaNum(j.fecha)} ${TIPOS[j.tipo].t}`), "Asistió", "Ausencias", "Justificadas", "% asistencia"]];
    asoc.forEach(a => { const r = A.resumen(a, js); filas.push([a.nombre, a.dorsal, ...js.map(j => { const e = A.estado(a, j); return e ? ESTADOS[e].t : ""; }), r.asistio, r.ausencias, r.J, r.pct ?? ""]); });
    U.descargar(`asistencia-${mesVista}.csv`, U.csv(filas), "text/csv;charset=utf-8");
    LO.toast("Archivo de asistencia descargado");
  }

  /* Registro del mes en PDF (A4 apaisado): franja negra con el escudo, cabecera roja, una columna
     por jornada con el estado de cada asociado en su color, totales y leyenda. Se arma en el
     navegador, sin librerías, así que también sale sin señal. */
  const COLOR_EST = { P: "#2fbf71", T: "#f2a93b", J: "#5b9cf0", A: "#c26bf0", F: "#f04949" };
  const TIPO_PDF = { recreativo: "REC", reto: "RETO", entreno: "11v11", reunion: "REU" };
  async function exportarPDF(js, boton) {
    if (!js.length || !LO.PDF) return;
    if (boton) boton.disabled = true;
    try {
      const asoc = Store.data.asociados.filter(a => js.some(j => A.esperado(a, j))).sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
      const proms = Store.activos().map(a => A.resumen(a, js)).filter(r => r.pct != null);
      const prom = proms.length ? Math.round(proms.reduce((s, r) => s + r.pct, 0) / proms.length) : null;
      const W = 842, H = 595, M = 28, NEGRO = "#0b0b0d", ROJO = "#e0161f", ORO = "#e9b949", TINTA = "#16161a", GRIS = "#8a8a94";
      const pdf = LO.PDF(W, H);
      const escudo = await LO.PDF.jpegDe("assets/escudo-claro.png", NEGRO, 220).catch(() => null);
      const imEsc = escudo && pdf.jpeg(escudo.bytes, escudo.w, escudo.h);
      // medidas de la tabla
      const yTabla = 100, cabAlto = 32, pieY = H - 20, leyendaAlto = 40;
      const espacio = pieY - leyendaAlto - yTabla - cabAlto;
      const fila = asoc.length * 13 <= espacio ? Math.min(17, espacio / Math.max(asoc.length, 1)) : 15;
      const porPagina = Math.max(1, Math.floor(espacio / fila));
      const paginas = Math.max(1, Math.ceil(asoc.length / porPagina));
      const wN = 22, wFin = [40, 36, 40]; // Asist. · Aus. · %
      // la tabla ocupa todo el ancho: las jornadas toman hasta 90 pt cada una y lo que sobra va al nombre
      let wNombre = Math.min(230, Math.max(130, ...asoc.map(a => pdf.medir(a.nombre, 8.5, false) + 16)));
      const libre = W - 2 * M - wN - wNombre - wFin.reduce((s, x) => s + x, 0);
      const wJ = Math.min(90, libre / js.length);
      wNombre += libre - wJ * js.length;
      const xJ = M + wN + wNombre, xFin = xJ + wJ * js.length;
      const anchoTabla = xFin + wFin.reduce((s, x) => s + x, 0) - M;
      const ahora = new Date();
      const generado = `${U.fechaNum(U.toISO(ahora))}, ${U.pad(ahora.getHours())}:${U.pad(ahora.getMinutes())}`;

      for (let pg = 0; pg < paginas; pg++) {
        pdf.pagina();
        // franja del club
        pdf.rect(0, 0, W, 80, { relleno: NEGRO }).rect(0, 80, W, 3, { relleno: ROJO }).rect(0, 83, W, 0.8, { relleno: ORO });
        if (imEsc) pdf.imagen(imEsc, M, 11, 58 * escudo.w / escudo.h, 58);
        const xt = M + (escudo ? 58 * escudo.w / escudo.h + 14 : 0);
        pdf.texto("REGISTRO DE ASISTENCIA", xt, 37, { tam: 19, negrita: true, color: "#ffffff" })
          .texto(`${LO.CLUB.nombre} · ${U.mesLabel(mesVista)}`, xt, 54, { tam: 10.5, color: "#d8d8de" })
          .texto(`${LO.CLUB.ciudad} · ${LO.CLUB.region}`, xt, 68, { tam: 7.5, color: GRIS });
        [["JORNADAS", String(js.length), "#ffffff"], ["PROMEDIO", prom == null ? "—" : prom + "%", prom == null ? "#ffffff" : prom >= 75 ? "#5fd896" : prom < 50 ? "#ff6b6b" : "#ffffff"], ["ASOCIADOS", String(asoc.length), "#ffffff"]]
          .forEach(([et, val, c], i) => {
            const x = W - M - (3 - i) * 84 - (2 - i) * 8;
            pdf.rect(x, 17, 84, 46, { relleno: "#1d1d22", r: 6 }).rect(x, 17, 3, 46, { relleno: i === 1 ? ORO : ROJO })
              .texto(et, x + 45, 31, { tam: 6.5, negrita: true, color: "#9a9aa5", alin: "centro" })
              .texto(val, x + 45, 53, { tam: 17, negrita: true, color: c, alin: "centro" });
          });
        // cabecera de la tabla
        pdf.rect(M, yTabla, anchoTabla, cabAlto, { relleno: ROJO, r: 4 });
        pdf.texto("N°", M + wN / 2, yTabla + 19, { tam: 7.5, negrita: true, color: "#ffffff", alin: "centro" })
          .texto("Asociado", M + wN + 6, yTabla + 19, { tam: 8.5, negrita: true, color: "#ffffff" });
        js.forEach((j, i) => {
          const cx = xJ + wJ * i + wJ / 2, d = U.parse(j.fecha);
          pdf.texto(String(d.getDate()), cx, yTabla + 12, { tam: 10, negrita: true, color: "#ffffff", alin: "centro" })
            .texto(U.DIAS[d.getDay()].slice(0, 3).toUpperCase(), cx, yTabla + 21, { tam: 6, color: "#ffe1e2", alin: "centro" })
            .texto(TIPO_PDF[j.tipo] || "", cx, yTabla + 28.5, { tam: 5.5, negrita: true, color: "#ffd27a", alin: "centro" });
          if (i) pdf.linea(xJ + wJ * i, yTabla + 5, xJ + wJ * i, yTabla + cabAlto - 5, { color: "#f05a61", grosor: 0.4 });
        });
        ["Asist.", "Aus.", "%"].forEach((t, i) => {
          const x = xFin + wFin.slice(0, i).reduce((s, v) => s + v, 0);
          pdf.texto(t, x + wFin[i] / 2, yTabla + 19, { tam: 7.5, negrita: true, color: "#ffffff", alin: "centro" });
        });
        // filas
        asoc.slice(pg * porPagina, (pg + 1) * porPagina).forEach((a, k) => {
          const n = pg * porPagina + k, y = yTabla + cabAlto + k * fila, base = y + fila / 2 + 3;
          if (k % 2) pdf.rect(M, y, anchoTabla, fila, { relleno: "#f4f4f6" });
          pdf.linea(M, y + fila, M + anchoTabla, y + fila, { color: "#e4e4ea", grosor: 0.4 });
          pdf.texto(String(n + 1), M + wN / 2, base, { tam: 7.5, color: GRIS, alin: "centro" })
            .texto(a.nombre, M + wN + 6, base, { tam: 8.5, color: a.activo ? TINTA : GRIS, max: wNombre - 10 });
          js.forEach((j, i) => {
            const e = A.estado(a, j), cx = xJ + wJ * i + wJ / 2;
            if (!e) return pdf.texto("·", cx, base, { tam: 9, color: "#b8b8c0", alin: "centro" });
            const w = Math.min(wJ - 6, 16), h = Math.min(fila - 4, 11);
            pdf.rect(cx - w / 2, y + (fila - h) / 2, w, h, { relleno: COLOR_EST[e], r: 2.5 })
              .texto(e, cx, y + fila / 2 + 2.6, { tam: 7, negrita: true, color: "#ffffff", alin: "centro" });
          });
          const r = A.resumen(a, js);
          const vals = [[String(r.asistio), TINTA], [String(r.ausencias), r.ausencias >= 3 ? ROJO : TINTA],
            [r.pct == null ? "—" : r.pct + "%", r.pct == null ? GRIS : r.pct >= 75 ? "#1f9d5a" : r.pct < 50 ? "#d11a22" : TINTA]];
          vals.forEach(([t, c], i) => {
            const x = xFin + wFin.slice(0, i).reduce((s, v) => s + v, 0);
            pdf.texto(t, x + wFin[i] / 2, base, { tam: 8.5, negrita: true, color: c, alin: "centro" });
          });
        });
        // leyenda
        let lx = M; const ly = pieY - leyendaAlto + 8;
        Object.entries(ESTADOS).forEach(([k, e]) => {
          pdf.rect(lx, ly, 13, 11, { relleno: COLOR_EST[k], r: 2.5 }).texto(k, lx + 6.5, ly + 8.2, { tam: 7, negrita: true, color: "#ffffff", alin: "centro" });
          pdf.texto(e.t, lx + 17, ly + 8.2, { tam: 7.5, color: "#3a3a42" });
          lx += 17 + pdf.medir(e.t, 7.5, false) + 14;
        });
        pdf.texto("Asist. = presentes y tardanzas · Aus. = faltas y \"APTO\" que no fue · % sobre las jornadas sin justificar · REC recreativo · RETO reto oficial · 11v11 entrenamiento · REU reunión",
          M, ly + 23, { tam: 6.8, color: "#6b6b75", max: W - 2 * M });
        // pie
        pdf.linea(M, pieY - 6, W - M, pieY - 6, { color: ROJO, grosor: 0.8 })
          .texto(`${LO.CLUB.corto} · Registro generado desde el panel el ${generado}`, M, pieY + 5, { tam: 7, color: GRIS })
          .texto(`Página ${pg + 1} de ${paginas}`, W - M, pieY + 5, { tam: 7, color: GRIS, alin: "der" });
      }
      const nombre = `registro-asistencia-${U.normal(U.mesLabel(mesVista)).replace(/[^a-z0-9]+/g, "-")}.pdf`;
      U.descargar(nombre, pdf.bytes(`Registro de asistencia · ${U.mesLabel(mesVista)} · ${LO.CLUB.corto}`), "application/pdf");
      LO.toast("Registro del mes descargado en PDF");
    } catch (err) {
      console.error(err);
      LO.toast("No se pudo armar el PDF: " + err.message, "error");
    } finally { if (boton) boton.disabled = false; }
  }

  function vistaPropia(cont, yo, js) {
    if (!yo) { cont.innerHTML = `<div class="vacio">${ico("user")}<p>Tu usuario no está vinculado a un asociado. Pídele al administrador que lo vincule.</p></div>`; return; }
    const r = A.resumen(yo, js);
    const rAnual = A.resumen(yo, A.jornadas().filter(j => j.fecha.slice(0, 4) === mesVista.slice(0, 4)));
    const ranking = Store.activos().map(a => ({ a, r: A.resumen(a, js) })).filter(x => x.r.total).sort((x, y) => (y.r.pct ?? 0) - (x.r.pct ?? 0) || y.r.asistio - x.r.asistio);
    const pos = ranking.findIndex(x => x.a.id === yo.id) + 1;
    cont.innerHTML = `
      <div class="vista-cab"><div><p class="ceja">Mi asistencia</p><h1>${esc(U.primerNombre(yo.nombre))}, así vas</h1></div>${selectorMes()}</div>
      <div class="rejilla-2">
        <section class="tarjeta centro-tarjeta">
          ${LO.Panel.anillo(r.pct ?? 0, r.pct != null ? r.pct + "%" : "—", "asistencia del mes")}
          <div class="chips-est">
            ${["P", "T", "J", "A", "F"].map(k => `<span class="chip-est e-${ESTADOS[k].c}">${ico(ESTADOS[k].ico)}<b>${r[k]}</b>${ESTADOS[k].t}</span>`).join("")}
          </div>
          <p class="mini">Racha actual: <b>${A.racha(yo)}</b> jornadas seguidas · En el año: <b>${rAnual.asistio}</b> asistencias${pos ? ` · Puesto <b>${pos}</b> de ${ranking.length} este mes` : ""}</p>
        </section>
        <section class="tarjeta">
          <header class="tarjeta-cab"><h2>${ico("calendar")} Mi calendario</h2></header>
          ${calendario(mesVista, js, yo)}
        </section>
      </div>
      <section class="tarjeta"><header class="tarjeta-cab"><h2>${ico("alert")} Mis avisos</h2></header>${A.htmlAlertas(A.alertas(mesVista, yo.id), { personal: true })}</section>
      <section class="tarjeta"><header class="tarjeta-cab"><h2>${ico("trophy")} Los más constantes de ${U.mesLabel(mesVista).toLowerCase()}</h2></header>
        <ol class="ranking">${ranking.slice(0, 10).map((x, i) => `<li class="${x.a.id === yo.id ? "yo" : ""}"><span class="pos">${i + 1}</span><span class="avatar xs">${U.iniciales(x.a.nombre)}</span><span class="nom">${esc(U.nombreDe(x.a.nombre))}</span><span class="barra"><i style="width:${x.r.pct ?? 0}%"></i></span><b>${x.r.pct ?? 0}%</b></li>`).join("") || `<li class="mini">Aún no hay jornadas este mes.</li>`}</ol>
      </section>`;
    cont.onclick = e => { const b = e.target.closest("[data-mes]"); if (b) { mesVista = U.mesMover(mesVista, +b.dataset.mes); vistaPropia(cont, yo, A.delMes(mesVista)); } };
  }

  /* ---------------- pasar lista ---------------- */
  LO.vistas.lista = (cont, jid) => {
    const j = Store.data.jornadas.find(x => x.id === jid);
    if (!j) { cont.innerHTML = `<div class="vacio">${ico("calendar")}<p>No encontré esa jornada.</p><a class="btn btn-suave" href="#/panel/asistencia">Volver</a></div>`; return; }
    const admin = Auth.esAdmin();
    let filtro = "";
    const asoc = () => Store.data.asociados.filter(a => a.activo || j.registros[a.id]).sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));

    const fila = a => {
      const r = j.registros[a.id];
      const e = r ? r.e : null;
      return `<li class="fila-lista ${e ? "e-" + ESTADOS[e].c : ""}" data-a="${a.id}">
        <button class="fila-quien" data-toggle="${a.id}" ${admin ? "" : "disabled"} aria-label="Marcar presente a ${esc(a.nombre)}">
          <span class="avatar">${r && r.t ? `<b class="orden">${r.t}</b>` : U.iniciales(a.nombre)}</span>
          <span class="fila-nom"><b>${esc(a.nombre)}</b><small>${a.dorsal ? "#" + esc(a.dorsal) + " · " : ""}${e ? ESTADOS[e].t + (r.t ? ` · llegó ${r.t}°` : "") : "Sin marcar"}</small></span>
        </button>
        <div class="seg-est" role="group" aria-label="Estado">
          ${["P", "T", "J", "A", "F"].map(k => `<button class="est e-${ESTADOS[k].c} ${e === k ? "on" : ""}" data-est="${k}" data-id="${a.id}" title="${ESTADOS[k].t}" ${admin ? "" : "disabled"}>${ico(ESTADOS[k].ico)}<span>${k === "A" ? "Apto" : ESTADOS[k].t.split(" ")[0]}</span></button>`).join("")}
        </div>
      </li>`;
    };

    const equipos = () => {
      const pres = A.presentesDe(j).map(id => Store.asociado(id)).filter(Boolean);
      const n = pres.length;
      if (j.tipo !== "recreativo") return `<p class="mini">Formación libre: ${TIPOS[j.tipo].t.toLowerCase()}. ${n} presentes.</p>`;
      if (!n) return `<p class="mini">Marca a los jugadores conforme llegan: el orden de llegada arma los equipos (normas 5 y 6).</p>`;
      const grupos = [];
      for (let i = 0; i + 6 <= n; i += 6) grupos.push(pres.slice(i, i + 6));
      const espera = pres.slice(grupos.length * 6);
      let nota = "";
      if (n === 13 || n === 14) nota = `<p class="nota-regla">${ico("book")} Regla 18: con ${n} jugadores, el primer partido es 6 vs 6 con los 12 primeros. Si no llega nadie más, el segundo se juega 7 vs 7.</p>`;
      return `<div class="equipos">${grupos.map((g, i) => `<div class="equipo"><h4>Equipo ${i + 1}</h4><ol start="${i * 6 + 1}">${g.map(a => `<li>${esc(U.nombreDe(a.nombre))}</li>`).join("")}</ol></div>`).join("")}
        ${espera.length ? `<div class="equipo espera"><h4>En espera · faltan ${6 - espera.length}</h4><ol start="${grupos.length * 6 + 1}">${espera.map(a => `<li>${esc(U.nombreDe(a.nombre))}</li>`).join("")}</ol></div>` : ""}</div>
        ${nota}
        ${grupos.length >= 2 ? `<ol class="fixture"><li><b>1er partido:</b> Equipo 1 vs Equipo 2</li>${grupos.length >= 3 ? `<li><b>2°:</b> ganador vs Equipo 3</li><li><b>3°:</b> ambos perdedores</li><li><b>4°:</b> ambos ganadores</li>` : ""}<li class="mini">Empate: moneda al aire (norma 6).</li></ol>` : ""}`;
    };

    const contadores = () => {
      const c = { P: 0, T: 0, J: 0, A: 0, F: 0 };
      Object.values(j.registros).forEach(r => c[r.e]++);
      const sin = asoc().filter(a => !j.registros[a.id]).length;
      const corto = { P: "presentes", T: "tardanzas", J: "justificadas", A: "\"APTO\" y no vino", F: "faltas" };
      const cuentaFalta = j.fecha < U.hoy() || j.cerrada;
      return `${["P", "T", "J", "A", "F"].map(k => `<span class="chip-est e-${ESTADOS[k].c}">${ico(ESTADOS[k].ico)}<b>${c[k]}</b>${corto[k]}</span>`).join("")}${sin ? `<span class="chip-est">${ico("user")}<b>${sin}</b>sin marcar${cuentaFalta ? " (cuentan como falta)" : ""}</span>` : ""}`;
    };

    const pintar = () => {
      cont.innerHTML = `
        <div class="vista-cab">
          <div><a class="volver" href="#/panel/asistencia">${ico("chevL")} Asistencia</a>
            <h1>${U.cap(U.fechaLarga(j.fecha))}</h1>
            <p class="sub">${TIPOS[j.tipo].t} · ${TIPOS[j.tipo].d}</p></div>
          ${admin ? `<div class="acciones-cab">
            <button class="btn btn-sm ${j.foto ? "btn-verde" : "btn-suave"}" data-foto-ir>${ico(j.foto ? "check" : "camera")}<span>${j.foto ? "Foto oficial subida" : "Subir foto oficial"}</span></button>
            <button class="btn btn-suave btn-sm" data-editar>${ico("edit")}<span>Tipo</span></button>
            <button class="btn btn-suave btn-sm" data-borrar>${ico("trash")}</button>
          </div>` : ""}
        </div>
        <div class="contadores" id="contadores">${contadores()}</div>
        <div class="rejilla-lista">
          <section class="tarjeta">
            <header class="tarjeta-cab"><h2>${ico("clipboard")} Lista</h2>
              <div class="buscador">${ico("search")}<input type="search" placeholder="Buscar asociado" value="${esc(filtro)}" data-filtro></div></header>
            ${admin ? `<p class="mini ayuda">Toca el nombre para marcar <b>Presente</b> en el orden en que llegan. Para otro estado usa los botones.</p>` : ""}
            <ul class="lista" id="lista">${asoc().filter(a => U.normal(a.nombre).includes(U.normal(filtro))).map(fila).join("")}</ul>
            ${admin ? `<div class="lista-pie">
              <button class="btn btn-suave btn-sm" data-reorden>${ico("refresh")}<span>Reiniciar orden de llegada</span></button>
              <button class="btn ${j.cerrada ? "btn-suave" : "btn-rojo"} btn-sm" data-cerrar>${ico(j.cerrada ? "edit" : "check")}<span>${j.cerrada ? "Reabrir lista" : "Cerrar lista (los no marcados quedan con falta)"}</span></button>
            </div>` : ""}
          </section>
          <section class="tarjeta pegajosa">
            <header class="tarjeta-cab"><h2>${ico("users")} Equipos por orden de llegada</h2></header>
            <div id="equipos">${equipos()}</div>
            <label class="campo"><span>Nota de la jornada</span><textarea rows="2" data-nota placeholder="Ej.: resultado, cancha, quién recaudó el alquiler" ${admin ? "" : "disabled"}>${esc(j.nota || "")}</textarea></label>
          </section>
        </div>
        ${LO.Foto.html(j)}
        ${j.cerrada ? LO.Convocados.html(j) : ""}`;
      LO.Foto.pintar(cont, j);
      if (j.cerrada) LO.Convocados.pintar(cont, j);
    };

    const refrescar = id => {
      const a = Store.asociado(id);
      const li = cont.querySelector(`[data-a="${id}"]`);
      if (li && a) li.outerHTML = fila(a);
      cont.querySelector("#contadores").innerHTML = contadores();
      cont.querySelector("#equipos").innerHTML = equipos();
    };
    const siguienteOrden = () => Math.max(0, ...Object.values(j.registros).map(r => r.t || 0)) + 1;
    const renumerar = () => { A.presentesDe(j).forEach((id, i) => { j.registros[id].t = i + 1; }); };
    const fijar = (id, e) => {
      const r = j.registros[id];
      if (r && r.e === e) delete j.registros[id];
      else if (e === "P" || e === "T") j.registros[id] = { e, t: r && r.t ? r.t : siguienteOrden() };
      else j.registros[id] = { e };
      renumerar();
      Store.guardar(true);
      A.presentesDe(j).forEach(refrescar);
      refrescar(id);
      if (j.cerrada) LO.Convocados.pintar(cont, j);
    };

    pintar();
    LO.Foto.alCambiar = pintar;
    cont.onclick = async e => {
      if (e.target.closest("[data-foto-compartir]")) return LO.Foto.compartir(j);
      if (e.target.closest("[data-foto-descargar]")) return LO.Foto.descargar(j);
      if (e.target.closest("[data-conv-compartir]")) return LO.Convocados.compartir(cont, j);
      if (e.target.closest("[data-conv-descargar]")) return LO.Convocados.descargar(cont, j);
      if (!admin) return;
      if (e.target.closest("[data-foto-subir]")) return LO.Foto.elegir(cont, j);
      if (e.target.closest("[data-foto-quitar]")) return LO.Foto.quitar(cont, j);
      if (e.target.closest("[data-foto-ir]")) { if (!j.foto) return LO.Foto.elegir(cont, j); return cont.querySelector("#foto-oficial")?.scrollIntoView({ behavior: "smooth", block: "start" }); }
      const b = e.target.closest("[data-est],[data-toggle],[data-borrar],[data-editar],[data-reorden],[data-cerrar]");
      if (!b) return;
      if (b.dataset.est) return fijar(b.dataset.id, b.dataset.est);
      if (b.dataset.toggle) return fijar(b.dataset.toggle, "P");
      if (b.dataset.reorden !== undefined) {
        if (!(await LO.confirmar("Reiniciar orden", "Se quitarán los presentes y se empezará el orden de llegada desde cero. Las faltas y justificadas se mantienen.", "Reiniciar"))) return;
        Object.keys(j.registros).forEach(id => { if (["P", "T"].includes(j.registros[id].e)) delete j.registros[id]; });
        Store.guardar(true); return pintar();
      }
      if (b.dataset.cerrar !== undefined) { j.cerrada = !j.cerrada; Store.registrar(`${j.cerrada ? "Cerró" : "Reabrió"} la lista del ${U.fechaNum(j.fecha)}`); Store.guardar(true); LO.toast(j.cerrada ? "Lista cerrada y publicada en la página web: abajo la tienes para compartir" : "Lista reabierta"); pintar(); if (j.cerrada) cont.querySelector("#convocados")?.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
      if (b.dataset.borrar !== undefined) {
        if (!(await LO.confirmar("Eliminar jornada", `Se borrará la jornada del ${U.fechaLarga(j.fecha)} con todos sus registros. No se puede deshacer.`, "Eliminar"))) return;
        Store.data.jornadas = Store.data.jornadas.filter(x => x.id !== j.id);
        if (j.foto) LO.Foto.borrarDeJornada(j.id);
        Store.registrar(`Eliminó la jornada del ${U.fechaNum(j.fecha)}`); Store.guardar(true);
        LO.toast("Jornada eliminada"); return LO.ir("#/panel/asistencia");
      }
      if (b.dataset.editar !== undefined) {
        const tipo = await LO.modal({
          titulo: "Tipo de jornada",
          html: `<div class="opciones-tipo">${Object.entries(TIPOS).map(([k, t]) => `<label class="opcion"><input type="radio" name="tipo" value="${k}" ${k === j.tipo ? "checked" : ""}><span><b>${t.t}</b><small>${t.d}</small></span></label>`).join("")}</div>
            <label class="campo"><span>Fecha</span><input type="date" name="fecha" value="${j.fecha}"></label>`,
          acciones: [{ t: "Cancelar", v: null, clase: "btn-suave" }, { t: "Guardar", v: m => ({ tipo: m.querySelector("input[name=tipo]:checked").value, fecha: m.querySelector("input[name=fecha]").value || j.fecha }) }]
        });
        if (!tipo) return;
        j.tipo = tipo.tipo; j.fecha = tipo.fecha; Store.guardar(true); return pintar();
      }
    };
    cont.onchange = e => {
      if (e.target.matches("[data-nota]")) { j.nota = e.target.value.trim(); Store.guardar(true); LO.toast("Nota guardada"); }
    };
    cont.oninput = e => {
      if (e.target.matches("[data-filtro]")) {
        filtro = e.target.value;
        cont.querySelector("#lista").innerHTML = asoc().filter(a => U.normal(a.nombre).includes(U.normal(filtro))).map(fila).join("");
      }
    };
  };
})();
