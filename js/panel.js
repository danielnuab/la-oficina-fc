/* =========================================================
   Panel: ingreso, estructura, inicio, asociados,
   reglamento y ajustes.
   ========================================================= */
(function () {
  const { U, Store, Auth } = LO;
  const ico = LO.ico, esc = U.esc;
  const P = LO.Panel = {};

  /* ---------------- piezas visuales ---------------- */
  P.anillo = (pct, centro, sub) => {
    const r = 52, c = 2 * Math.PI * r, v = Math.max(0, Math.min(100, pct || 0));
    return `<div class="anillo" style="--c:${c.toFixed(1)};--o:${(c * (1 - v / 100)).toFixed(1)}">
      <svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="${r}" class="an-fondo"/><circle cx="60" cy="60" r="${r}" class="an-valor"/></svg>
      <div class="an-txt"><b>${centro}</b><small>${sub}</small></div></div>`;
  };
  P.barras = js => {
    if (!js.length) return `<div class="vacio-mini">${ico("calendar")}<span>Aún no hay jornadas registradas.</span></div>`;
    const datos = js.slice(-14).map(j => ({ j, n: LO.Asis.presentesDe(j).length }));
    const max = Math.max(6, ...datos.map(d => d.n));
    return `<div class="barras">${datos.map(d => `<a class="barra-col t-${d.j.tipo}" href="#/panel/lista/${d.j.id}" title="${U.cap(U.fechaLarga(d.j.fecha))}: ${d.n} presentes (${LO.TIPOS[d.j.tipo].t})">
      <span class="bc-n">${d.n}</span><span class="bc-b" style="--h:${(100 * d.n / max).toFixed(1)}%"></span><span class="bc-f">${U.parse(d.j.fecha).getDate()}<small>${U.DIAS[U.parse(d.j.fecha).getDay()].slice(0, 2)}</small></span></a>`).join("")}</div>
      <div class="leyenda"><span><i class="punto t-recreativo"></i>Recreativo</span><span><i class="punto t-reto"></i>Reto oficial</span><span><i class="punto t-entreno"></i>11 vs 11</span><span><i class="punto t-reunion"></i>Reunión</span></div>`;
  };
  const saludo = () => { const h = new Date().getHours(); return h < 12 ? "Buenos días" : h < 19 ? "Buenas tardes" : "Buenas noches"; };
  const nombreUsuario = u => { const a = u && Store.asociado(u.asociadoId); return a ? U.primerNombre(a.nombre) : (u ? (u.rol === "admin" ? "Administrador" : u.usuario) : ""); };

  /* ---------------- conexión con la nube ---------------- */
  /* pantalla de carga: el escudo se llena de abajo arriba mientras abre la nube */
  const MENSAJES_CARGA = ["Conectando con la nube del club", "Verificando tu sesión", "Trayendo asistencia y rifas", "Casi listo"];
  let relojCarga = null;
  const escudoCarga = lleno => `<div class="carga-escudo ${lleno ? "quieto" : ""}" aria-hidden="true">
      <img src="assets/escudo-claro.png" alt="" class="ce-base"><img src="assets/escudo-claro.png" alt="" class="ce-lleno"><i class="ce-brillo"></i></div>`;
  const marcoCarga = (cuerpo, clase = "") => `<div class="carga ${clase}">
      <div class="carga-franjas" aria-hidden="true"><i></i><i></i><i></i></div>
      <div class="carga-centro">${cuerpo}</div>
      <p class="carga-pie">Panel de asociados · ${esc(LO.CLUB.ciudad || "Yurimaguas")}</p></div>`;
  P.conectando = () => {
    if (U.$("#app .carga:not(.carga-error)")) return; // ya está a la vista: no reiniciar la animación
    clearInterval(relojCarga);
    U.$("#app").innerHTML = marcoCarga(`${escudoCarga(false)}
      <p class="carga-club">La Oficina<span>Fútbol Club</span></p>
      <div class="carga-linea" aria-hidden="true"><i></i></div>
      <p class="carga-msg" role="status" aria-live="polite"><span>${MENSAJES_CARGA[0]}</span></p>`);
    let k = 0;
    relojCarga = setInterval(() => {
      const el = U.$("#app .carga-msg");
      if (!el) return clearInterval(relojCarga);
      if (k >= MENSAJES_CARGA.length - 1) return clearInterval(relojCarga);
      el.innerHTML = `<span>${MENSAJES_CARGA[++k]}</span>`;
    }, 1700);
  };
  P.sinConexion = () => {
    clearInterval(relojCarga);
    U.$("#app").innerHTML = marcoCarga(`${escudoCarga(true)}
      <p class="carga-club">Sin conexión<span>No se pudo abrir el panel</span></p>
      <p class="carga-texto">La primera vez que entras en un celular hace falta internet. Revisa tu señal y vuelve a intentar.</p>
      <div class="carga-botones"><button class="btn btn-rojo" data-reintentar>${ico("refresh")}<span>Reintentar</span></button>
      <a class="btn btn-fantasma" href="#/">${ico("chevL")}<span>Volver a la web</span></a></div>`, "carga-error");
    U.$("#app").onclick = e => { if (e.target.closest("[data-reintentar]")) LO.enrutar(); };
  };

  /* ---------------- ingreso ---------------- */
  P.login = () => {
    const app = U.$("#app");
    let rol = "admin";
    app.innerHTML = `
      <div class="ingreso">
        <div class="ingreso-arte" aria-hidden="true">
          <div class="hoja h1"></div><div class="hoja h2"></div><div class="hoja h3"></div>
          <img src="assets/escudo.png" alt="" class="ingreso-escudo">
          <p class="ingreso-lema">${esc(LO.CLUB.lema)}</p>
        </div>
        <div class="ingreso-panel">
          <a class="volver" href="#/">${ico("chevL")} Volver a la web</a>
          <div class="ingreso-caja">
            <img src="assets/escudo-claro.png" alt="" class="ingreso-mini">
              <p class="ceja">Panel de asociados</p>
              <h1>Ingresar</h1>
              <div class="seg-rol" role="tablist">
                <button type="button" class="on" data-rol="admin" role="tab">${ico("shield")}<span>Administrador</span></button>
                <button type="button" data-rol="usuario" role="tab">${ico("user")}<span>Asociado</span></button>
                <i class="seg-luz"></i>
              </div>
              <form id="f-login" class="form" autocomplete="on">
                <label class="campo"><span>Usuario</span><input name="u" required autocomplete="username" autocapitalize="none" placeholder="Tu usuario"></label>
                <label class="campo campo-clave"><span>Clave</span><input name="c" type="password" required autocomplete="current-password" placeholder="Tu clave"><button type="button" class="ver-clave" aria-label="Mostrar clave">${ico("eye")}</button></label>
                <button class="btn btn-rojo btn-bloque" type="submit">${ico("arrowR")}<span>Entrar al panel</span></button>
              </form>
              <p class="mini centro">Las cuentas las crea la Junta Directiva. ¿Olvidaste tu clave? Pídele al administrador que la restablezca.</p>
          </div>
          <p class="ingreso-pie">${ico("cloud")} Panel en la nube: entra desde cualquier celular.</p>
        </div>
      </div>`;

    app.onclick = e => {
      const r = e.target.closest("[data-rol]");
      if (r) { rol = r.dataset.rol; app.querySelectorAll("[data-rol]").forEach(b => b.classList.toggle("on", b === r)); app.querySelector(".seg-rol").classList.toggle("der", rol === "usuario"); }
      if (e.target.closest(".ver-clave")) { const i = app.querySelector("[name=c]"); const v = i.type === "password"; i.type = v ? "text" : "password"; e.target.closest(".ver-clave").innerHTML = ico(v ? "eyeOff" : "eye"); }
    };
    const fl = U.$("#f-login");
    if (fl) fl.onsubmit = async e => {
      e.preventDefault();
      const f = new FormData(fl);
      const btn = fl.querySelector("button[type=submit]"); btn.disabled = true;
      const txt = btn.querySelector("span"), antes = txt.textContent; txt.textContent = "Entrando…";
      let u = null;
      try { u = await Auth.ingresar(f.get("u"), f.get("c")); }
      catch (err) { btn.disabled = false; txt.textContent = antes; return LO.toast(err.message, "error"); }
      btn.disabled = false; txt.textContent = antes;
      if (!u) { fl.classList.remove("temblor"); void fl.offsetWidth; fl.classList.add("temblor"); return LO.toast("Usuario o clave incorrectos", "error"); }
      if (rol === "admin" && u.rol !== "admin") { await Auth.salir(); return LO.toast("Esta cuenta es de asociado: elige \"Asociado\"", "error"); }
      shell = null; LO.ir("#/panel/inicio");
    };
  };

  function cambioObligatorio(u) {
    const app = U.$("#app");
    app.innerHTML = `<div class="ingreso solo"><div class="ingreso-panel"><div class="ingreso-caja">
      <img src="assets/escudo-claro.png" alt="" class="ingreso-mini">
      <p class="ceja">Bienvenido, ${esc(nombreUsuario(u))}</p><h1>Crea tu clave personal</h1>
      <p class="sub">Entraste con una clave temporal. Elige una nueva que solo tú conozcas.</p>
      <form id="f-cambio" class="form">
        <label class="campo"><span>Nueva clave</span><input name="c" type="password" required minlength="6" placeholder="Mínimo 6 caracteres"></label>
        <label class="campo"><span>Repite la clave</span><input name="c2" type="password" required minlength="6"></label>
        <button class="btn btn-rojo btn-bloque">${ico("key")}<span>Guardar y entrar</span></button>
      </form></div></div></div>`;
    U.$("#f-cambio").onsubmit = async e => {
      e.preventDefault();
      const f = new FormData(e.target);
      if (f.get("c").length < 6) return LO.toast("La clave debe tener al menos 6 caracteres", "error");
      if (f.get("c") !== f.get("c2")) return LO.toast("Las claves no coinciden", "error");
      const btn = e.target.querySelector("button"); btn.disabled = true;
      try { await LO.Nube.cambiarMiClave(f.get("c")); } catch (err) { btn.disabled = false; return LO.toast(err.message, "error"); }
      LO.toast("Clave guardada. ¡Bienvenido!"); shell = null; LO.enrutar();
    };
  }

  /* ---------------- estructura ---------------- */
  let shell = null, seccionActual = null, paramActual = null;
  const NAV = [
    { id: "inicio", t: "Inicio", ico: "home" },
    { id: "asistencia", t: "Asistencia", corto: "Lista", ico: "clipboard" },
    { id: "avisos", t: "Recordatorios", corto: "Avisos", ico: "campana", admin: true },
    { id: "rifas", t: "Rifas", ico: "ticket" },
    { id: "tesoreria", t: "Tesorería", corto: "Caja", ico: "wallet", admin: true },
    { id: "noticias", t: "Noticias", corto: "Web", ico: "image", admin: true },
    { id: "reglamento", t: "Reglamento", corto: "Normas", ico: "book" },
    { id: "asociados", t: "Asociados", corto: "Socios", ico: "users", admin: true },
    { id: "ajustes", t: "Ajustes", ico: "sliders", admin: true }
  ];
  const SECCION_NAV = { lista: "asistencia", talonario: "rifas", sorteo: "rifas", acta: "rifas", entrega: "rifas" };

  function pintarShell(u) {
    const admin = u.rol === "admin";
    const items = NAV.filter(n => !n.admin || admin);
    U.$("#app").innerHTML = `
      <div class="panel">
        <aside class="lateral">
          <a class="marca" href="#/"><img src="assets/escudo-claro.png" alt=""><span>La Oficina<small>Fútbol Club · Panel</small></span></a>
          <nav class="nav">${items.map(n => `<a href="#/panel/${n.id}" data-nav="${n.id}">${ico(n.ico)}<span>${n.t}</span></a>`).join("")}</nav>
          <div class="lateral-pie">
            <div class="modo-chip" title="Los datos se guardan en la nube del club">${ico("cloud")}<span class="mc-nube">En la nube</span><span class="mc-sin">Sin señal: se sube al volver</span></div>
            <div class="usuario-chip"><span class="avatar sm">${U.iniciales(nombreUsuario(u))}</span><div><b>${esc(nombreUsuario(u))}</b><small>${admin ? "Administrador" : "Asociado"}</small></div>
              <button class="btn-icono" data-salir title="Cerrar sesión" aria-label="Cerrar sesión">${ico("logout")}</button></div>
          </div>
        </aside>
        <div class="contenido">
          <header class="barra-sup">
            <a class="marca" href="#/"><img src="assets/escudo-claro.png" alt=""><span>La Oficina<small>Panel</small></span></a>
            <span class="chip-sin-senal">${ico("cloud")} Sin señal</span>
            <button class="avatar sm boton-avatar" data-salir title="Cerrar sesión">${U.iniciales(nombreUsuario(u))}</button>
          </header>
          <main id="vista" class="vista" tabindex="-1"></main>
        </div>
        <nav class="tabbar ${items.length > 7 ? "tabbar-apretada" : ""}">${items.map(n => `<a href="#/panel/${n.id}" data-nav="${n.id}" aria-label="${n.t}">${ico(n.ico)}<span>${items.length > 5 && n.corto ? n.corto : n.t}</span></a>`).join("")}</nav>
      </div>`;
    U.$("#app").onclick = async e => {
      if (e.target.closest("[data-salir]")) {
        if (await LO.confirmar("Cerrar sesión", "¿Quieres salir del panel en este dispositivo?", "Salir")) { await Auth.salir(); shell = null; LO.ir("#/ingresar"); }
      }
    };
    shell = u.id + Store.modo;
  }

  P.mostrar = (seccion, param) => {
    const u = Auth.usuario();
    if (!u) return P.login();
    if (u.debeCambiar) return cambioObligatorio(u);
    if (!LO.vistas[seccion]) seccion = "inicio";
    if (["asociados", "ajustes", "tesoreria", "noticias", "avisos"].includes(seccion) && u.rol !== "admin") seccion = "inicio";
    if (shell !== u.id + Store.modo || !U.$("#vista")) pintarShell(u);
    const navId = SECCION_NAV[seccion] || seccion;
    U.$$("[data-nav]").forEach(a => a.classList.toggle("on", a.dataset.nav === navId));
    // solicitudes de la página del sorteo por validar: globito en Rifas
    const pend = u.rol === "admin" && LO.VentaWeb ? LO.VentaWeb.pendientes().length : 0;
    U.$$('[data-nav="rifas"]').forEach(a => { if (pend) a.dataset.pend = pend > 9 ? "9+" : pend; else delete a.dataset.pend; });
    if (LO.Avisos) LO.Avisos.globito();
    const vista = U.$("#vista");
    const cambio = seccion !== seccionActual || param !== paramActual;
    seccionActual = seccion; paramActual = param;
    vista.onclick = vista.onchange = vista.oninput = null;
    LO.vistas[seccion](vista, param);
    vista.classList.remove("entra"); void vista.offsetWidth; vista.classList.add("entra");
    if (cambio) window.scrollTo({ top: 0 });
    document.title = `${(NAV.find(n => n.id === navId) || { t: "Panel" }).t} · La Oficina FC`;
  };
  Store.on(() => {
    if (LO.sorteoEnCurso && LO.sorteoEnCurso()) return; // no cortar el giro del sorteo en vivo: al terminar se redibuja solo
    if (Auth.usuario() && seccionActual && !U.$("#app").hidden) P.mostrar(seccionActual, paramActual);
  });

  /* ---------------- inicio ---------------- */
  LO.vistas.inicio = cont => {
    const u = Auth.usuario();
    const admin = u.rol === "admin";
    const ym = U.mesActual();
    const js = LO.Asis.delMes(ym);
    const prox = LO.Asis.proximaJornada();
    const jProx = Store.data.jornadas.find(j => j.fecha === prox);
    const esHoy = prox === U.hoy();
    const rifa = LO.Rifa.activa();
    const sr = rifa && LO.Rifa.resumen(rifa);
    const cab = `<div class="vista-cab"><div><p class="ceja">${U.cap(U.fechaLarga(U.hoy()))}</p><h1>${saludo()}, ${esc(nombreUsuario(u))}</h1></div></div>`;
    const tarjetaJornada = `<section class="tarjeta jornada-card ${esHoy ? "hoy" : ""}">
      <div class="jc-fecha"><span>${U.DIAS[U.parse(prox).getDay()].slice(0, 3)}</span><b>${U.parse(prox).getDate()}</b><small>${U.MESES[U.parse(prox).getMonth()].slice(0, 3)}</small></div>
      <div class="jc-info"><p class="ceja">${esHoy ? "¡Hoy hay partido!" : "Próxima jornada"}</p><h3>${jProx ? LO.TIPOS[jProx.tipo].t : "Recreativo · 6 vs 6"}</h3>
        <p class="mini">${jProx ? `${LO.Asis.presentesDe(jProx).length} presentes registrados` : "Confirma con \"APTO\" en el grupo: es un compromiso formal (norma 15)."}</p>${admin && LO.Avisos ? LO.Avisos.lineaInicio(prox) : ""}</div>
      ${admin ? `<button class="btn ${esHoy ? "btn-rojo" : "btn-suave"}" data-lista="${prox}">${ico("clipboard")}<span>Pasar lista</span></button>` : ""}
    </section>`;

    if (admin) {
      const asoc = Store.activos();
      const proms = asoc.map(a => LO.Asis.resumen(a, js)).filter(r => r.pct != null);
      const prom = proms.length ? Math.round(proms.reduce((s, r) => s + r.pct, 0) / proms.length) : null;
      const alertas = LO.Asis.alertas(ym).filter(x => x.clase !== "cumple"); // los cumpleaños tienen su propia lista más abajo
      const cumples = asoc.map(a => ({ a, c: LO.Asis.cumpleInfo(a) })).filter(x => x.c && x.c.dias <= 45).sort((x, y) => x.c.dias - y.c.dias);
      cont.innerHTML = `${cab}
        ${LO.VentaWeb ? LO.VentaWeb.avisoInicio() : ""}
        <div class="rejilla-inicio">
          ${tarjetaJornada}
          <div class="kpis kpis-3">
            <div class="kpi"><span>Asistencia de ${U.MESES[+ym.slice(5) - 1]}</span><b>${prom ?? "—"}${prom != null ? "%" : ""}</b><small>${js.length} jornadas · ${asoc.length} activos</small></div>
            <div class="kpi"><span>Rifa en curso</span><b>${sr ? `${sr.vendidos}<small> / ${sr.total}</small>` : "—"}</b><small>${rifa ? esc(rifa.titulo) : "Sin rifa abierta"}</small></div>
            <a class="kpi kpi-ok kpi-enlace" href="#/panel/tesoreria"><span>En caja del club</span><b>${U.solesCorto(LO.Tes ? LO.Tes.saldo() : LO.Rifa.totalCampus())}</b><small>Tesorería + rifas${sr && sr.porRendir ? ` · ${U.solesCorto(sr.porRendir)} por rendir` : ""}</small></a>
          </div>
        </div>
        <div class="rejilla-2">
          <section class="tarjeta"><header class="tarjeta-cab"><h2>${ico("users")} Presentes por jornada</h2><a class="enlace" href="#/panel/asistencia">Ver todo ${ico("arrowR")}</a></header>${P.barras(LO.Asis.jornadas().filter(j => j.fecha <= U.hoy()))}</section>
          <section class="tarjeta"><header class="tarjeta-cab"><h2>${ico("alert")} Alertas del reglamento</h2><a class="enlace" href="#/panel/asistencia">Ver todo ${ico("arrowR")}</a></header>${LO.Asis.htmlAlertas(alertas)}</section>
        </div>
        <div class="rejilla-2">
          <section class="tarjeta"><header class="tarjeta-cab"><h2>${ico("trophy")} Mejores vendedores</h2><a class="enlace" href="#/panel/rifas">Rifas ${ico("arrowR")}</a></header>${rifa ? LO.Rifa.htmlPodio(rifa) : `<div class="vacio-mini">${ico("ticket")}<span>Crea la rifa del mes desde Rifas.</span></div>`}</section>
          <section class="tarjeta">${LO.Rifa.htmlCampus()}
            ${LO.Agenda.htmlPanel()}
            <h3 class="sub-tarjeta">${ico("cake")} Cumpleaños cercanos</h3>
            ${cumples.length ? `<ul class="cumples">${cumples.slice(0, 5).map(x => `<li><span class="avatar xs">${U.iniciales(x.a.nombre)}</span><span>${esc(U.nombreDe(x.a.nombre))}<small>${U.fechaCorta(x.c.fecha)} · ${x.c.dias === 0 ? "¡hoy!" : `en ${x.c.dias} días`}</small></span><b class="${x.c.ok ? "txt-ok" : "txt-warn"}">${Math.min(3, x.c.partidos)}/3</b></li>`).join("")}</ul>` : `<p class="mini">Registra las fechas de cumpleaños en Asociados para ver aquí quién cumple el requisito del homenaje.</p>`}
          </section>
        </div>`;
    } else {
      const yo = Store.asociado(u.asociadoId);
      const miRifa = (yo && LO.Rifa.deAsociado(yo.id)[0]) || rifa; // la rifa donde tiene talonario
      const r = yo ? LO.Asis.resumen(yo, js) : null;
      const fila = yo && miRifa && miRifa.talonarios[yo.id] ? LO.Rifa.porAsociado(miRifa).find(f => f.id === yo.id) : null;
      const c = yo && LO.Asis.cumpleInfo(yo);
      cont.innerHTML = `${cab}
        <div class="rejilla-inicio">${tarjetaJornada}
          <section class="tarjeta centro-tarjeta">${P.anillo(r && r.pct != null ? r.pct : 0, r && r.pct != null ? r.pct + "%" : "—", "mi asistencia del mes")}
            <p class="mini">${r ? `${r.asistio} asistencias · ${r.ausencias} ausencias · racha de ${LO.Asis.racha(yo)}` : "Tu usuario aún no está vinculado a un asociado."}</p>
            <a class="btn btn-suave btn-sm" href="#/panel/asistencia">Ver mi detalle</a></section>
        </div>
        <div class="rejilla-2">
          <section class="tarjeta"><header class="tarjeta-cab"><h2>${ico("ticket")} ${miRifa ? esc(miRifa.titulo) : "Rifas"}</h2></header>
            ${fila ? `<div class="mi-rifa"><div class="avance grande"><span class="barra apilada"><i class="b-ok" style="width:${100 * fila.R / fila.asignados}%"></i><i class="b-info" style="width:${100 * fila.C / fila.asignados}%"></i><i class="b-warn" style="width:${100 * fila.V / fila.asignados}%"></i></span><b>${fila.vendidos}/${fila.asignados}</b></div>
              <p class="mini">${fila.porRendir ? `Tienes <b>${U.soles(fila.porRendir)}</b> por rendir al tesorero.` : "Estás al día con el tesorero."} Sorteo: ${U.fechaLarga(miRifa.fechaSorteo)}.</p>
              <a class="btn btn-rojo" href="#/panel/rifas">${ico("ticket")}<span>Abrir mi talonario</span></a></div>` : `<p class="mini">Cuando la Junta te entregue un talonario, aquí verás tu avance.</p>`}
          </section>
          <section class="tarjeta"><header class="tarjeta-cab"><h2>${ico("alert")} Mis avisos</h2></header>
            ${yo ? LO.Asis.htmlAlertas(LO.Asis.alertas(ym, yo.id), { personal: true }) : ""}
            ${c && c.dias > 30 && c.dias <= 60 ? `<p class="mini">${ico("cake")} Tu cumpleaños es el ${U.fechaCorta(c.fecha)}. Recuerda: 3 partidos previos para el homenaje.</p>` : ""}
          </section>
        </div>
        <section class="tarjeta">${LO.Rifa.htmlCampus()}${LO.Agenda.htmlPanel()}</section>`;
    }
    cont.onclick = e => {
      const b = e.target.closest("[data-lista]");
      if (!b) return;
      const j = Store.data.jornadas.find(x => x.fecha === b.dataset.lista);
      if (j) return LO.ir("#/panel/lista/" + j.id);
      const nj = { id: U.uid(), fecha: b.dataset.lista, tipo: "recreativo", foto: false, nota: "", registros: {} };
      Store.data.jornadas.push(nj); Store.registrar(`Creó la jornada recreativa del ${U.fechaNum(nj.fecha)}`); Store.guardar(true);
      LO.ir("#/panel/lista/" + nj.id);
    };
  };

  /* ---------------- asociados ---------------- */
  let filtroAsoc = "", verAsoc = "activos";
  async function editarAsociado(a) {
    const nuevo = !a;
    a = a || { nombre: "", dorsal: "", celular: "", correo: "", cumple: "", cargo: "", activo: true, alta: U.hoy() };
    const md = U.cumpleMD(a.cumple);
    const res = await LO.modal({
      titulo: nuevo ? "Nuevo asociado" : "Editar asociado",
      ancho: "modal-ancho",
      html: `<form class="form-grid" onsubmit="return false">
        <label class="campo col-2"><span>Nombre completo</span><input name="nombre" required value="${esc(a.nombre)}" placeholder="Nombres y apellidos"></label>
        <label class="campo"><span>Correo electrónico</span><input name="correo" type="email" inputmode="email" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(a.correo || "")}" placeholder="nombre@correo.com"></label>
        <label class="campo"><span>Dorsal</span><input name="dorsal" inputmode="numeric" maxlength="3" value="${esc(a.dorsal)}" placeholder="Ej.: 10"></label>
        <label class="campo"><span>Celular</span><input name="celular" inputmode="tel" value="${esc(a.celular)}" placeholder="9xx xxx xxx"></label>
        <div class="campo"><span>Cumpleaños</span><div class="dia-mes">
          <select name="cdia" aria-label="Día"><option value="">Día</option>${Array.from({ length: 31 }, (_, i) => `<option value="${i + 1}" ${md && md[1] === i + 1 ? "selected" : ""}>${i + 1}</option>`).join("")}</select>
          <select name="cmes" aria-label="Mes"><option value="">Mes</option>${U.MESES.map((m, i) => `<option value="${i + 1}" ${md && md[0] === i + 1 ? "selected" : ""}>${U.cap(m)}</option>`).join("")}</select></div></div>
        <label class="campo"><span>Cargo en la Junta</span><input name="cargo" value="${esc(a.cargo)}" placeholder="Opcional"></label>
        <label class="campo"><span>Asociado desde</span><input name="alta" type="date" value="${esc(a.alta || U.hoy())}"></label>
        <label class="check col-2"><input type="checkbox" name="activo" ${a.activo ? "checked" : ""}><span>Asociado activo (cuenta para asistencia y recibe talonario)</span></label>
      </form>`,
      acciones: [{ t: "Cancelar", v: null, clase: "btn-suave" }, {
        t: nuevo ? "Agregar" : "Guardar",
        antes: m => {
          const nombre = m.querySelector("[name=nombre]").value.trim();
          if (nombre.length < 3) { LO.toast("Escribe el nombre completo", "error"); return false; }
          const dorsal = m.querySelector("[name=dorsal]").value.trim();
          const otro = dorsal && Store.data.asociados.find(x => x.dorsal === dorsal && x.id !== a.id && x.activo);
          if (otro) { LO.toast(`El dorsal ${dorsal} ya es de ${U.nombreDe(otro.nombre)} (regla 12: se respeta el dorsal asignado)`, "error"); return false; }
          const cd = m.querySelector("[name=cdia]").value, cm = m.querySelector("[name=cmes]").value;
          if (!!cd !== !!cm) { LO.toast("Para el cumpleaños elige el día y el mes", "error"); return false; }
          if (cd && +cd > new Date(2024, +cm, 0).getDate()) { LO.toast("Ese día no existe en ese mes", "error"); return false; }
          const correo = m.querySelector("[name=correo]").value.trim();
          if (correo && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo)) { LO.toast("Revisa el correo electrónico (ejemplo: nombre@gmail.com)", "error"); return false; }
        },
        v: m => { const g = n => m.querySelector(`[name=${n}]`); return { nombre: g("nombre").value.trim(), dorsal: g("dorsal").value.trim(), celular: g("celular").value.trim(), correo: g("correo").value.trim().toLowerCase(), cumple: g("cdia").value ? `${U.pad(g("cmes").value)}-${U.pad(g("cdia").value)}` : "", cargo: g("cargo").value.trim(), alta: g("alta").value || U.hoy(), activo: g("activo").checked }; }
      }]
    });
    if (!res) return;
    if (nuevo) { Store.data.asociados.push({ id: U.uid(), ...res }); Store.registrar(`Agregó a ${res.nombre}`); LO.toast(`${U.primerNombre(res.nombre)} agregado`); }
    else { Object.assign(a, res); Store.registrar(`Editó a ${res.nombre}`); LO.toast("Cambios guardados"); }
    Store.guardar();
  }

  /* ---------------- usuarios y accesos ---------------- */
  const sugerirUsuario = a => U.normal(U.primerNombre(a.nombre) + (a.nombre.split(/\s+/)[1] || "").slice(0, 1)).replace(/[^a-z0-9]/g, "");
  const nombreCuenta = u => { const a = Store.asociado(u.asociadoId); return a ? a.nombre : (Auth.esCuentaClub(u) ? "Cuenta general del club" : U.cap(u.usuario) + " · sin asociado"); };
  const AVISO_NUBE = `${ico("cloud")}<span><b>En la nube:</b> cada cuenta sirve desde cualquier celular o computadora. Se entra en laoficinafc.org.pe → "Panel de asociados".</span>`;

  async function mensajeAcceso(a, usuario, clave, rol) {
    const url = location.origin + location.pathname + "#/ingresar";
    const nombre = a ? U.primerNombre(a.nombre) : "";
    const txt = `Hola${nombre ? " " + nombre : ""}, ya tienes acceso al panel de *La Oficina FC*${rol === "admin" ? " como *administrador*" : " para ver tu asistencia y tus rifas"}:\n${url}\nEntra con el botón "${rol === "admin" ? "Administrador" : "Asociado"}".\nUsuario: ${usuario}\nClave temporal: ${clave}\nAl entrar te pedirá crear tu clave personal.`;
    const cel = a && a.celular ? a.celular.replace(/\D/g, "").slice(-9) : "";
    const wa = (cel ? `https://wa.me/51${cel}` : "https://wa.me/") + "?text=" + encodeURIComponent(txt);
    await LO.modal({
      titulo: "Usuario creado",
      html: `<p class="texto-modal">Envíale estos datos${nombre ? " a " + esc(nombre) : ""}. <b>La clave temporal no se vuelve a mostrar.</b></p>
        <pre class="mensaje">${esc(txt)}</pre>
        <p class="aviso-nube">${AVISO_NUBE}</p>`,
      acciones: [{ t: "Copiar mensaje", v: null, clase: "btn-suave", antes: async () => { if (await U.copiar(txt)) LO.toast("Mensaje copiado"); return false; } },
        { t: `${ico("msg")}<span>Enviar por WhatsApp</span>`, v: null, antes: () => { window.open(wa, "_blank", "noopener"); } }]
    });
  }

  async function crearUsuario(pre = {}) {
    const conCuenta = new Set(Store.data.usuarios.map(x => x.asociadoId).filter(Boolean));
    const libres = Store.data.asociados.filter(a => !conCuenta.has(a.id)).sort((a, b) => (b.activo - a.activo) || a.nombre.localeCompare(b.nombre, "es"));
    const opciones = libres.map(a => `<option value="${a.id}" ${pre.asoc === a.id ? "selected" : ""}>${esc(a.nombre)}${a.activo ? "" : " (inactivo)"}</option>`).join("");
    const res = await LO.modal({
      titulo: "Crear usuario",
      html: `<form class="form" onsubmit="return false">
        <div class="campo"><span>1. Tipo de usuario</span>
          <div class="opciones-tipo dos">
            <label class="opcion"><input type="radio" name="rol" value="usuario" ${pre.rol !== "admin" ? "checked" : ""}><span>${ico("user")}<b>Asociado</b><small>Ve su asistencia, sus rifas y el reglamento.</small></span></label>
            <label class="opcion"><input type="radio" name="rol" value="admin" ${pre.rol === "admin" ? "checked" : ""}><span>${ico("shield")}<b>Administrador</b><small>Pasa lista, maneja rifas, sorteos, asociados y usuarios.</small></span></label>
          </div></div>
        <label class="campo"><span>2. ¿Para quién es?</span><select name="asoc"><option value="" data-vacio>Elige al asociado…</option>${opciones}</select></label>
        <label class="campo"><span>3. Usuario para entrar</span><input name="u" autocapitalize="none" autocomplete="off" spellcheck="false" placeholder="Ej.: wagneri" value="${pre.asoc && Store.asociado(pre.asoc) ? esc(sugerirUsuario(Store.asociado(pre.asoc))) : ""}"></label>
        <p class="mini">Solo minúsculas, números, punto o guion. La clave temporal se genera sola al crear el usuario.</p>
      </form>`,
      alAbrir: m => {
        let editado = false;
        const sel = m.querySelector("[name=asoc]"), inp = m.querySelector("[name=u]"), vacio = m.querySelector("[data-vacio]");
        const alRol = () => { vacio.textContent = m.querySelector("[name=rol]:checked").value === "admin" ? "Sin vincular (cuenta general)" : "Elige al asociado…"; };
        m.querySelectorAll("[name=rol]").forEach(r => r.addEventListener("change", alRol)); alRol();
        sel.addEventListener("change", () => { const a = Store.asociado(sel.value); if (a && !editado) inp.value = sugerirUsuario(a); });
        inp.addEventListener("input", () => { editado = true; });
      },
      acciones: [{ t: "Cancelar", v: null, clase: "btn-suave" }, {
        t: `${ico("key")}<span>Crear usuario</span>`,
        antes: m => {
          const rol = m.querySelector("[name=rol]:checked").value, asoc = m.querySelector("[name=asoc]").value;
          const usuario = U.normal(m.querySelector("[name=u]").value).replace(/\s+/g, "");
          if (rol === "usuario" && !asoc) { LO.toast("Elige a qué asociado le corresponde la cuenta", "error"); return false; }
          if (!/^[a-z0-9._-]{3,24}$/.test(usuario)) { LO.toast("El usuario debe tener de 3 a 24 letras o números, sin espacios", "error"); return false; }
          if (Store.data.usuarios.some(x => x.usuario === usuario)) { LO.toast(`El usuario "${usuario}" ya existe`, "error"); return false; }
          if (!LO.Nube.enLinea) { LO.toast("Para crear usuarios hace falta internet", "error"); return false; }
        },
        v: m => ({ rol: m.querySelector("[name=rol]:checked").value, asoc: m.querySelector("[name=asoc]").value || null, u: m.querySelector("[name=u]").value })
      }]
    });
    if (!res) return;
    LO.toast("Creando el usuario en la nube…");
    try {
      const nu = await LO.Nube.crearUsuario({ usuario: res.u, rol: res.rol, asociadoId: res.asoc });
      const a = Store.asociado(res.asoc);
      Store.registrar(`Creó el usuario ${nu.usuario} (${res.rol === "admin" ? "administrador" : "asociado"}${a ? " · " + a.nombre : ""})`); Store.guardar(true);
      mensajeAcceso(a, nu.usuario, nu.clave, res.rol);
    } catch (err) { LO.toast(err.message, "error"); }
  }

  async function cambiarMiClave() {
    const u = Auth.usuario();
    const res = await LO.modal({
      titulo: "Cambiar mi clave",
      html: `<form class="form" onsubmit="return false">
        <label class="campo"><span>Clave actual</span><input name="a" type="password" autocomplete="current-password"></label>
        <label class="campo"><span>Nueva clave</span><input name="c" type="password" minlength="6" autocomplete="new-password" placeholder="Mínimo 6 caracteres"></label>
        <label class="campo"><span>Repite la nueva clave</span><input name="c2" type="password" minlength="6" autocomplete="new-password"></label>
        ${Auth.esCuentaClub(u) ? `<p class="mini">${ico("cloud")} Es la cuenta general del club: el cambio vale en todos los dispositivos. Avísale la clave nueva a quien más la use.</p>` : ""}
      </form>`,
      acciones: [{ t: "Cancelar", v: null, clase: "btn-suave" }, {
        t: "Guardar clave",
        antes: m => { const c = m.querySelector("[name=c]").value; if (c.length < 6) { LO.toast("La clave debe tener al menos 6 caracteres", "error"); return false; } if (c !== m.querySelector("[name=c2]").value) { LO.toast("Las claves no coinciden", "error"); return false; } },
        v: m => ({ nueva: m.querySelector("[name=c]").value, actual: m.querySelector("[name=a]").value })
      }]
    });
    if (!res) return;
    try { await LO.Nube.cambiarMiClave(res.nueva, res.actual); } catch (err) { return LO.toast(err.message, "error"); }
    Store.registrar("Cambió su propia clave"); Store.guardar(true); LO.toast("Clave actualizada");
  }

  async function gestionarUsuario(u) {
    const a = Store.asociado(u.asociadoId), nom = esc(a ? U.primerNombre(a.nombre) : u.usuario);
    if (Auth.esCuentaClub(u)) {
      const r = await LO.modal({ titulo: "Cuenta general del club", html: `<p class="texto-modal">El usuario <code>${esc(u.usuario)}</code> es la cuenta de administración del club: no se puede quitar ni cambiar de rol. Si alguien olvidó su clave, puedes restablecerla.</p>`, acciones: [{ t: "Cerrar", v: null, clase: "btn-suave" }, { t: "Restablecer clave", v: "clave" }] });
      if (r !== "clave") return;
      try { const x = await LO.Nube.restablecer(u); Store.registrar("Restableció la clave de la cuenta general"); Store.guardar(true); mensajeAcceso(null, x.usuario, x.clave, "admin"); } catch (err) { LO.toast(err.message, "error"); }
      return;
    }
    const accion = await LO.modal({
      titulo: `Usuario de ${nom}`,
      html: `<p class="texto-modal">Usuario <code>${esc(u.usuario)}</code> · ${u.rol === "admin" ? "Administrador" : "Asociado"}${u.debeCambiar ? " · aún no entra a crear su clave" : ""}</p>
        <p class="mini">Si olvidó su clave, restablécela: se genera una nueva clave temporal para enviársela.</p>`,
      acciones: [{ t: "Quitar acceso", v: "quitar", clase: "btn-suave" }, { t: u.rol === "admin" ? "Pasar a asociado" : "Hacer administrador", v: "rol", clase: "btn-suave" }, { t: "Restablecer clave", v: "clave" }]
    });
    if (accion === "clave") {
      try { const x = await LO.Nube.restablecer(u); Store.registrar(`Restableció la clave de ${u.usuario}`); Store.guardar(true); mensajeAcceso(a, x.usuario, x.clave, u.rol); } catch (err) { LO.toast(err.message, "error"); }
    }
    if (accion === "rol") {
      if (u.rol === "usuario" || Store.data.usuarios.filter(x => x.rol === "admin").length > 1) {
        if (u.rol === "admin" && u.id === Auth.usuario().id) return LO.toast("No puedes quitarte a ti mismo el rol de administrador", "error");
        if (u.rol === "usuario" && !(await LO.confirmar("Hacer administrador", `${nom} podrá pasar lista, manejar rifas, asociados y crear usuarios.`, "Hacer administrador"))) return;
        const nuevo = u.rol === "admin" ? "usuario" : "admin";
        try { await LO.Nube.cambiarRol(u, nuevo); } catch (err) { return LO.toast(err.message, "error"); }
        Store.registrar(`Cambió el rol de ${u.usuario} a ${nuevo === "admin" ? "administrador" : "asociado"}`); Store.guardar(true); LO.toast("Rol actualizado");
      } else LO.toast("Debe quedar al menos un administrador", "error");
    }
    if (accion === "quitar") {
      if (u.id === Auth.usuario().id) return LO.toast("No puedes quitarte tu propio acceso", "error");
      if (await LO.confirmar("Quitar acceso", `${nom} ya no podrá entrar al panel. Sus registros de asistencia y rifas se conservan.`, "Quitar acceso")) {
        try { await LO.Nube.quitar(u); } catch (err) { return LO.toast(err.message, "error"); }
        Store.registrar(`Quitó el acceso a ${u.usuario}`); Store.guardar(true); LO.toast("Acceso quitado");
      }
    }
  }

  async function gestionarAcceso(a) {
    const u = Store.data.usuarios.find(x => x.asociadoId === a.id);
    return u ? gestionarUsuario(u) : crearUsuario({ asoc: a.id });
  }

  function htmlUsuarios() {
    const yo = Auth.usuario();
    const lista = Store.data.usuarios.slice().sort((x, y) => (x.rol === y.rol ? 0 : x.rol === "admin" ? -1 : 1) || (Auth.esCuentaClub(y) - Auth.esCuentaClub(x)) || nombreCuenta(x).localeCompare(nombreCuenta(y), "es"));
    const nAdm = lista.filter(x => x.rol === "admin").length;
    return `<section class="tarjeta usuarios-tarjeta"><header class="tarjeta-cab"><h2>${ico("key")} Usuarios y accesos</h2>
        <div class="acciones-cab"><button class="btn btn-suave btn-sm" data-mi-clave>${ico("key")}<span>Cambiar mi clave</span></button><button class="btn btn-rojo btn-sm" data-crear-usuario>${ico("plus")}<span>Crear usuario</span></button></div></header>
      <p class="mini">Crea aquí las cuentas de <b>administradores</b> y <b>asociados</b>. Cada uno recibe un usuario y una clave temporal; la primera vez que entra elige su propia clave.</p>
      <div class="usuarios-resumen"><span>${ico("shield")} ${nAdm} ${nAdm === 1 ? "administrador" : "administradores"}</span><span>${ico("user")} ${lista.length - nAdm} ${lista.length - nAdm === 1 ? "asociado" : "asociados"}</span></div>
      <ul class="usuarios">${lista.map(x => `<li>
        <span class="avatar sm">${Auth.esCuentaClub(x) ? ico("shield") : U.iniciales(nombreCuenta(x))}</span>
        <div class="us-info"><b>${esc(nombreCuenta(x))}${x.id === yo.id ? " <small>(tú)</small>" : ""}</b><small><code>${esc(x.usuario)}</code>${x.debeCambiar ? ` · <span class="txt-warn">clave temporal: aún no entra</span>` : ""}</small></div>
        <span class="chip-rol ${x.rol === "admin" ? "admin" : ""}">${x.rol === "admin" ? "Administrador" : "Asociado"}</span>
        <button class="btn btn-suave btn-sm" data-us="${x.id}">${x.id === yo.id ? "Mi clave" : "Gestionar"}</button>
      </li>`).join("")}</ul>
      <p class="aviso-nube">${AVISO_NUBE}</p>
    </section>`;
  }

  LO.vistas.asociados = cont => {
    const ym = U.mesActual(), js = LO.Asis.delMes(ym);
    const todos = Store.data.asociados.slice().sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
    const lista = todos.filter(a => (verAsoc === "todos" || (verAsoc === "activos" ? a.activo : !a.activo)) && U.normal(a.nombre + " " + (a.apodo || "") + " " + (a.dorsal || "") + " " + (a.correo || "")).includes(U.normal(filtroAsoc)));
    const tarjeta = a => {
      const r = LO.Asis.resumen(a, js);
      const u = Store.data.usuarios.find(x => x.asociadoId === a.id);
      const c = LO.Asis.cumpleInfo(a);
      return `<article class="asoc ${a.activo ? "" : "inactivo"}">
        <div class="asoc-top"><span class="avatar">${U.iniciales(a.nombre)}</span>${a.dorsal ? `<span class="dorsal">${esc(a.dorsal)}</span>` : ""}</div>
        <h3>${esc(a.nombre)}</h3>
        <p class="asoc-cargo">${esc(a.cargo || (a.apodo ? `"${a.apodo}"` : "Asociado"))}${a.activo ? "" : " · inactivo"}</p>
        <dl class="asoc-datos"><div><dt>Asistencia ${U.MESES[+ym.slice(5) - 1].slice(0, 3)}</dt><dd>${r.pct ?? "—"}${r.pct != null ? "%" : ""}</dd></div><div><dt>Cumpleaños</dt><dd>${c ? U.fechaCorta(c.fecha).split(" ").slice(1).join(" ") : "—"}</dd></div></dl>
        <div class="asoc-acc">
          <button class="btn btn-suave btn-sm" data-editar="${a.id}">${ico("edit")}<span>Editar</span></button>
          <button class="btn btn-sm ${u ? "btn-suave" : "btn-rojo-suave"}" data-acceso="${a.id}">${ico("key")}<span>${u ? (u.rol === "admin" ? "Admin" : "Con acceso") : "Crear usuario"}</span></button>
          ${a.celular ? `<a class="btn-icono" href="https://wa.me/51${esc(a.celular.replace(/\D/g, "").slice(-9))}" target="_blank" rel="noopener" title="Escribir por WhatsApp">${ico("msg")}</a>` : ""}
          ${a.correo ? `<a class="btn-icono" href="mailto:${esc(a.correo)}" title="Escribir a ${esc(a.correo)}">${ico("mail")}</a>` : ""}
        </div></article>`;
    };
    cont.innerHTML = `
      <div class="vista-cab"><div><p class="ceja">Plantel</p><h1>Asociados</h1></div>
        <div class="acciones-cab"><button class="btn btn-rojo" data-nuevo>${ico("plus")}<span>Nuevo asociado</span></button></div></div>
      <div class="filtros">
        <div class="buscador">${ico("search")}<input type="search" placeholder="Buscar por nombre, dorsal o correo" value="${esc(filtroAsoc)}" data-filtro></div>
        <div class="seg">${[["activos", "Activos"], ["inactivos", "Inactivos"], ["todos", "Todos"]].map(([k, t]) => `<button class="${verAsoc === k ? "on" : ""}" data-ver="${k}">${t} <small>${k === "todos" ? todos.length : todos.filter(a => k === "activos" ? a.activo : !a.activo).length}</small></button>`).join("")}</div>
      </div>
      ${lista.length ? `<div class="asociados">${lista.map(tarjeta).join("")}</div>` : `<div class="vacio">${ico("users")}<p>No hay asociados que coincidan.</p></div>`}
      <p class="mini">La lista viene del Excel de cumpleaños del club (en rojo = inactivo). Los celulares y correos no se cargan solos: agrégalos aquí con "Editar" (solo los ven los administradores). Da acceso a cada asociado para que vea su asistencia y sus rifas.</p>`;
    cont.onclick = e => {
      const b = e.target.closest("[data-nuevo],[data-editar],[data-acceso],[data-ver]");
      if (!b) return;
      if (b.dataset.nuevo !== undefined) return editarAsociado();
      if (b.dataset.editar) return editarAsociado(Store.asociado(b.dataset.editar));
      if (b.dataset.acceso) return gestionarAcceso(Store.asociado(b.dataset.acceso));
      if (b.dataset.ver) { verAsoc = b.dataset.ver; LO.vistas.asociados(cont); }
    };
    cont.oninput = e => { if (e.target.matches("[data-filtro]")) { filtroAsoc = e.target.value; const pos = e.target.selectionStart; LO.vistas.asociados(cont); const i = cont.querySelector("[data-filtro]"); i.focus(); i.setSelectionRange(pos, pos); } };
  };

  /* ---------------- reglamento ---------------- */
  let tabReg = "deportivas", buscaReg = "";
  LO.vistas.reglamento = cont => {
    const q = U.normal(buscaReg.trim());
    const marca = t => { if (!q) return esc(t); const n = U.normal(t); let out = "", i = 0, k; while ((k = n.indexOf(q, i)) !== -1) { out += esc(t.slice(i, k)) + "<mark>" + esc(t.slice(k, k + q.length)) + "</mark>"; i = k + q.length; } return out + esc(t.slice(i)); };
    const coincide = t => !q || U.normal(t).includes(q);
    const secciones = LO.REGLAMENTO.map(s => {
      let html = "", n = 0;
      if (s.reglas) { const items = s.reglas.map((r, i) => [r, i + 1]).filter(([r]) => coincide(r)); n = items.length; html = `<ol class="reglas">${items.map(([r, i]) => `<li><span class="r-num">${i}</span><p>${marca(r)}</p></li>`).join("")}</ol>`; }
      if (s.niveles) { const nv = s.niveles.map(l => ({ ...l, items: l.items.filter(coincide) })).filter(l => l.items.length || coincide(l.n + l.s)); n = nv.reduce((a, l) => a + l.items.length, 0); html = `<div class="niveles">${nv.map(l => `<div class="nivel nv-${l.c}"><h3>${marca(l.n)}</h3><p class="mini">${esc(l.d)}</p><ul>${l.items.map(i => `<li>${marca(i)}</li>`).join("")}</ul><p class="sancion"><b>Sanción:</b> ${marca(l.s)}</p></div>`).join("")}</div>`; }
      if (s.bloques) { const bl = s.bloques.map(b => ({ ...b, items: b.items.map((t, i) => [t, i + 1]).filter(([t]) => coincide(t)) })).filter(b => b.items.length); n = bl.reduce((a, b) => a + b.items.length, 0); html = bl.map(b => `<h3 class="bloque-tit">${esc(b.n)}</h3><ol class="reglas">${b.items.map(([t, i]) => `<li><span class="r-num">${i}</span><p>${marca(t)}</p></li>`).join("")}</ol>`).join(""); }
      return { s, html, n };
    });
    const activa = q ? null : secciones.find(x => x.s.id === tabReg);
    cont.innerHTML = `
      <div class="vista-cab"><div><p class="ceja">Normas internas</p><h1>Reglamento</h1></div></div>
      <div class="filtros">
        <div class="buscador grande">${ico("search")}<input type="search" placeholder="Buscar en el reglamento: penal, APTO, dorsal, cumpleaños…" value="${esc(buscaReg)}" data-busca></div>
        ${q ? "" : `<div class="seg">${secciones.map(x => `<button class="${x.s.id === tabReg ? "on" : ""}" data-tab="${x.s.id}">${esc(x.s.t)}</button>`).join("")}</div>`}
      </div>
      ${q ? secciones.filter(x => x.n).map(x => `<section class="tarjeta"><header class="tarjeta-cab"><h2>${esc(x.s.t)}</h2><span class="mini">${x.n} coincidencia${x.n > 1 ? "s" : ""}</span></header>${x.html}</section>`).join("") || `<div class="vacio">${ico("search")}<p>No encontré "${esc(buscaReg)}" en el reglamento.</p></div>`
        : `<section class="tarjeta"><header class="tarjeta-cab"><h2>${esc(activa.s.t)}</h2><span class="mini">${esc(activa.s.sub)}</span></header>${activa.html}</section>`}
      <section class="tarjeta"><header class="tarjeta-cab"><h2>${ico("external")} Documentos originales</h2></header>
        <div class="enlaces-docs">${LO.ENLACES.map(l => `<a href="${l.url}" target="_blank" rel="noopener">${ico(l.icono === "ruta" ? "map" : l.icono === "junta" ? "users" : l.icono === "normas" ? "flag" : "msg")}<span><b>${esc(l.t)}</b><small>${esc(l.d)}</small></span>${ico("external")}</a>`).join("")}</div></section>`;
    cont.onclick = e => { const b = e.target.closest("[data-tab]"); if (b) { tabReg = b.dataset.tab; LO.vistas.reglamento(cont); } };
    cont.oninput = e => { if (e.target.matches("[data-busca]")) { buscaReg = e.target.value; const pos = e.target.selectionStart; LO.vistas.reglamento(cont); const i = cont.querySelector("[data-busca]"); i.focus(); i.setSelectionRange(pos, pos); } };
  };

  /* ---------------- ajustes ---------------- */
  LO.vistas.ajustes = cont => {
    const c = Store.data.club;
    const bytes = new Blob([JSON.stringify(Store.data)]).size;
    cont.innerHTML = `
      <div class="vista-cab"><div><p class="ceja">Administración</p><h1>Ajustes</h1></div></div>
      ${htmlUsuarios()}
      <div class="rejilla-2">
        <section class="tarjeta"><header class="tarjeta-cab"><h2>${ico("flag")} Club y rifas</h2></header>
          <form class="form-grid" id="f-club">
            <label class="campo col-2"><span>Meta del Campus La Oficina (S/)</span><input type="number" name="meta" min="0" step="100" value="${c.metaCampus}"></label>
            <label class="campo"><span>Precio por número por defecto (S/)</span><input type="number" name="precio" min="0.5" step="0.5" value="${c.precioRifa}"></label>
            <label class="campo"><span>Números por asociado por defecto</span><input type="number" name="cuota" min="1" step="1" value="${c.cuotaRifa}"></label>
            <button class="btn btn-rojo col-2">${ico("check")}<span>Guardar</span></button>
          </form></section>
        <section class="tarjeta"><header class="tarjeta-cab"><h2>${ico("cloud")} Datos en la nube</h2><span class="mini">${(bytes / 1024).toFixed(1)} KB</span></header>
          <div class="info-modo">
            <p><b>En la nube del club.</b> La asistencia, las rifas y los asociados se guardan en internet y se ven al instante en todos los celulares. Si no hay señal en la cancha, los cambios quedan en el celular y se suben solos al volver. Los celulares de los asociados solo los ven los administradores.</p>
            <p class="mini">Descarga una copia de seguridad de vez en cuando.</p>
          </div>
          <div class="botonera">
            <button class="btn btn-suave" data-exportar>${ico("download")}<span>Descargar copia</span></button>
            <label class="btn btn-suave">${ico("upload")}<span>Restaurar copia</span><input type="file" accept="application/json,.json" data-importar hidden></label>
            ${LO.datosLocales() ? `<button class="btn btn-rojo-suave" data-subir-local>${ico("upload")}<span>Subir datos del modo local</span></button>` : ""}
          </div></section>
      </div>
      <section class="tarjeta"><header class="tarjeta-cab"><h2>${ico("list")} Bitácora</h2><span class="mini">Últimos movimientos</span></header>
        ${Store.data.bitacora.length ? `<ul class="bitacora">${Store.data.bitacora.slice(0, 25).map(b => { const f = new Date(b.f); return `<li><time>${U.pad(f.getDate())}/${U.pad(f.getMonth() + 1)} ${U.pad(f.getHours())}:${U.pad(f.getMinutes())}</time><b>${esc(b.u)}</b><span>${esc(b.a)}</span></li>`; }).join("")}</ul>` : `<p class="mini">Aún no hay movimientos.</p>`}
      </section>
`;

    U.$("#f-club", cont).onsubmit = e => {
      e.preventDefault(); const f = new FormData(e.target);
      c.metaCampus = Math.max(0, +f.get("meta") || 0); c.precioRifa = Math.max(0.5, +f.get("precio") || 5); c.cuotaRifa = Math.max(1, Math.round(+f.get("cuota") || 20));
      Store.registrar("Actualizó los ajustes del club"); Store.guardar(); LO.toast("Ajustes guardados");
    };
    cont.onclick = async e => {
      if (e.target.closest("[data-crear-usuario]")) return crearUsuario();
      if (e.target.closest("[data-mi-clave]")) return cambiarMiClave();
      const us = e.target.closest("[data-us]");
      if (us) { const x = Store.data.usuarios.find(y => y.id === us.dataset.us); if (x) return x.id === Auth.usuario().id ? cambiarMiClave() : gestionarUsuario(x); }
      if (e.target.closest("[data-exportar]")) { U.descargar(`la-oficina-fc-copia-${U.hoy()}.json`, JSON.stringify(Store.data, null, 1)); Store.registrar("Descargó una copia de seguridad"); Store.guardar(true); LO.toast("Copia de seguridad descargada"); }
      if (e.target.closest("[data-subir-local]")) {
        const local = LO.datosLocales(); if (!local) return;
        if (!(await LO.confirmar("Subir datos del modo local", `Se agregarán a la nube los datos guardados en este dispositivo antes de activarla (${local.resumen}). No se borra nada de lo que ya hay.`, "Subir a la nube"))) return;
        await LO.Nube.importarLocal(local.datos); localStorage.setItem("lofc-importado", "1"); LO.toast("Datos subidos a la nube");
      }
    };
    cont.onchange = async e => {
      if (!e.target.matches("[data-importar]")) return;
      const file = e.target.files[0]; if (!file) return;
      try {
        const d = JSON.parse(await file.text());
        if (!d || !Array.isArray(d.asociados) || !Array.isArray(d.usuarios)) throw new Error("El archivo no es una copia del panel.");
        if (!(await LO.confirmar("Restaurar copia", `Se reemplazarán los datos de la nube (para todos) por la copia del ${d.actualizado ? U.fechaNum(d.actualizado.slice(0, 10)) : "archivo"} (${d.asociados.length} asociados, ${(d.jornadas || []).length} jornadas, ${(d.rifas || []).length} rifas).`, "Restaurar"))) return;
        await Store.reemplazar(d); LO.toast("Copia restaurada en la nube");
      } catch (err) { LO.toast(err.message || "No se pudo leer el archivo", "error"); }
    };
  };
})();
