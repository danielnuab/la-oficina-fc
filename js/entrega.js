/* =========================================================
   Entrega del premio: acta de entrega y transferencia del
   bien (o del dinero) al ganador. Desde la entrega, el ganador
   responde por el bien: la propiedad de un mueble se transfiere
   con la tradición (art. 947 del Código Civil).
   Una por premio, en r.entregas[premioId] (documento rifas/{id},
   solo administradores escriben). La foto de la entrega va en
   fotos/entrega-{rifa}-{premio}: solo la ven los del panel.
   ========================================================= */
(function () {
  const { U, Store, Auth } = LO;
  const ico = LO.ico, esc = U.esc;
  const R = LO.Rifa;
  const LADO = 1400;        // lado mayor de la foto guardada
  const TOPE = 900000;      // un documento de Firestore admite 1 MB
  const cache = new Map();  // id de la foto → { img, tomada } | null
  const ESTADOS = R.ESTADOS_BIEN;
  const VINCULOS = ["madre", "padre", "tutor", "tutora"];
  const PUNTOS = "..............................";

  const premioDe = (r, pid) => (r.premios || []).find(p => p.id === pid);
  const resultadoDe = (r, pid) => r.sorteo && (r.sorteo.resultados || []).find(z => z.premioId === pid);
  const puesto = (r, pid) => (r.premios || []).findIndex(p => p.id === pid) + 1;
  const idFoto = (r, pid) => `entrega-${r.id}-${pid}`;
  const enNube = () => LO.Nube && LO.Nube.perfil;
  const tipoDoc = d => /^\d{8}$/.test(d || "") ? "DNI" : "C.E.";
  const fechaActa = iso => { const d = U.parse(iso); return `${d.getDate()} de ${U.MESES[d.getMonth()]} de ${d.getFullYear()}`; };
  const hhmm = d => `${U.pad(d.getHours())}:${U.pad(d.getMinutes())}`;
  const o = (v, alt = PUNTOS) => esc(String(v || "").trim() || alt);
  // ir a una pantalla del panel; si ya se está en ella, redibujarla (guardar(true) no avisa a la pantalla)
  const ir = destino => {
    if (location.hash !== destino) { location.hash = destino; return; }
    const [, , seccion, param] = destino.split("/");
    LO.Panel.mostrar(seccion, param);
  };

  /* ---------- montos en letras: S/ 1,500.00 (mil quinientos con 00/100 soles) ---------- */
  const UNI = ["", "uno", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve", "diez", "once", "doce", "trece", "catorce", "quince", "dieciséis", "diecisiete", "dieciocho", "diecinueve", "veinte", "veintiuno", "veintidós", "veintitrés", "veinticuatro", "veinticinco", "veintiséis", "veintisiete", "veintiocho", "veintinueve"];
  const DEC = ["", "", "", "treinta", "cuarenta", "cincuenta", "sesenta", "setenta", "ochenta", "noventa"];
  const CEN = ["", "ciento", "doscientos", "trescientos", "cuatrocientos", "quinientos", "seiscientos", "setecientos", "ochocientos", "novecientos"];
  const menosDeMil = n => {
    if (n === 100) return "cien";
    const c = Math.floor(n / 100), r = n % 100;
    const d = r < 30 ? UNI[r] : DEC[Math.floor(r / 10)] + (r % 10 ? " y " + UNI[r % 10] : "");
    return [CEN[c], d].filter(Boolean).join(" ");
  };
  const apocope = s => s.replace(/veintiuno$/, "veintiún").replace(/uno$/, "un");
  const enLetras = n => {
    n = Math.floor(n);
    if (!n) return "cero";
    const mill = Math.floor(n / 1e6), miles = Math.floor((n % 1e6) / 1000), resto = n % 1000, p = [];
    if (mill) p.push(mill === 1 ? "un millón" : apocope(menosDeMil(mill)) + " millones");
    if (miles) p.push(miles === 1 ? "mil" : apocope(menosDeMil(miles)) + " mil");
    if (resto) p.push(menosDeMil(resto));
    return p.join(" ");
  };
  const montoActa = n => { const c = Math.round(n * 100) % 100; return `${U.soles(n)} (${enLetras(n)} con ${U.pad(c)}/100 soles)`; };

  /* ---------- foto de la entrega: sin sello, reducida hasta que entre en un documento ---------- */
  async function prepararFoto(file) {
    const [img, exif] = await Promise.all([LO.Foto.abrirImagen(file), LO.Foto.horaExif(file)]);
    const k = Math.min(1, LADO / Math.max(img.width, img.height));
    const cv = document.createElement("canvas");
    cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
    cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
    if (img.close) img.close();
    let q = .84, url = cv.toDataURL("image/jpeg", q);
    while (url.length > TOPE && q > .45) { q -= .08; url = cv.toDataURL("image/jpeg", q); }
    if (url.length > TOPE) { const c2 = document.createElement("canvas"); c2.width = cv.width * .7; c2.height = cv.height * .7; c2.getContext("2d").drawImage(cv, 0, 0, c2.width, c2.height); url = c2.toDataURL("image/jpeg", .7); }
    const tomada = exif || new Date(file.lastModified || Date.now());
    return { img: url, tomada: tomada.toISOString() };
  }
  async function leerFoto(id) {
    if (cache.has(id)) return cache.get(id);
    let d = null;
    if (enNube()) d = await LO.Nube.fotoLeer(id).catch(e => { console.warn(e); return undefined; });
    if (d !== undefined) cache.set(id, d);
    return d || null;
  }
  function guardarFoto(id, datos) {
    const reg = { img: datos.img, tomada: datos.tomada, por: (Auth.usuario() || {}).usuario || "", subida: new Date().toISOString() };
    cache.set(id, reg);
    if (enNube()) LO.Nube.fotoGuardar(id, reg).catch(e => { console.error(e); LO.toast("No se pudo subir la foto de la entrega: " + (e.code === "permission-denied" ? "sin permiso" : e.message), "error"); });
  }
  function borrarFoto(id) {
    cache.set(id, null);
    if (enNube()) LO.Nube.fotoBorrar(id).catch(e => console.warn(e));
  }

  /* ---------- quién entrega por el club: la Junta del panel con nombre ---------- */
  const opcionesEntrega = previo => {
    const l = R.junta().filter(m => m.nombre).map(m => ({ cargo: m.cargo, etiqueta: m.etiqueta, nombre: m.nombre }));
    if (previo && previo.nombre && !l.some(m => m.cargo === previo.cargo && m.nombre === previo.nombre)) l.unshift(previo);
    return l;
  };

  /* ---------- ventana: registrar o corregir la entrega ---------- */
  async function registrar(r, pid) {
    if (!Auth.esAdmin()) return;
    const z = resultadoDe(r, pid), p = premioDe(r, pid);
    if (!z || !p) return LO.toast("Ese premio aún no se sorteó", "error");
    const previo = (r.entregas || {})[pid];
    const num = (r.numeros || {})[z.n] || {};
    // lo que se anotó del premio al crear o editar la rifa (Características del premio) llega ya escrito
    const fi = p.ficha || {};
    const bienFicha = { desc: p.nombre, marca: fi.marca || "", modelo: fi.modelo || "", serie: fi.serie || "", estado: fi.estado || ESTADOS[0], accesorios: fi.accesorios || "", garantia: !!fi.garantia };
    const e = previo || { f: U.hoy(), h: hhmm(new Date()), lugar: LO.CLUB.ciudad, ganador: z.comprador || "", dni: num.dni || "", tipo: fi.efectivo ? "efectivo" : "bien", bien: bienFicha, valor: p.valor || "", monto: p.valor || "" };
    const bien = e.bien || bienFicha;
    const rep = e.rep || {};
    const quienes = opcionesEntrega(e.entrego);
    const entregoSel = e.entrego ? quienes.findIndex(m => m.cargo === e.entrego.cargo && m.nombre === e.entrego.nombre) : Math.max(0, quienes.findIndex(m => m.cargo === "Presidente"));
    const idf = idFoto(r, pid);
    let foto = null;           // foto nueva elegida en esta ventana
    let quitarFoto = false;    // se quitó la que ya estaba

    const campo = (n, t, v, extra = "") => `<label class="campo"><span>${t}</span><input name="${n}" value="${esc(v == null ? "" : v)}" ${extra}></label>`;
    const html = `
      <div class="ent-premio"><span class="lugar">${puesto(r, pid)}°</span><div><b>${esc(p.nombre)}</b><small>${esc(r.titulo)} · número <strong>${R.fmt(r, z.n)}</strong> · registrado a nombre de ${esc(z.comprador)}</small></div></div>

      <p class="etiqueta ent-tit">${ico("user")} Quién recibe</p>
      <div class="form-grid">
        ${campo("ganador", "Nombre completo del ganador", e.ganador, 'autocomplete="off"')}
        ${campo("dni", "DNI / C.E. del ganador", e.dni, 'inputmode="text" autocomplete="off" maxlength="14"')}
      </div>
      <label class="interruptor ent-menor ${e.menor ? "on" : ""}"><input type="checkbox" name="menor" ${e.menor ? "checked" : ""}><span>Es menor de edad: recibe y firma su madre, padre o tutor</span></label>
      <div class="form-grid ent-rep" data-rep ${e.menor ? "" : "hidden"}>
        ${campo("repNombre", "Nombre del representante", rep.nombre, 'autocomplete="off"')}
        ${campo("repDni", "DNI / C.E. del representante", rep.dni, 'inputmode="text" autocomplete="off" maxlength="14"')}
        <label class="campo"><span>Vínculo con el ganador</span><select name="repVinculo">${VINCULOS.map(v => `<option ${rep.vinculo === v ? "selected" : ""}>${v}</option>`).join("")}</select></label>
      </div>

      <p class="etiqueta ent-tit">${ico("gift")} Lo que se entrega</p>
      <div class="seg-rifa ent-tipo">
        <label style="--e: var(--rojo)"><input type="radio" name="tipo" value="bien" ${e.tipo !== "efectivo" ? "checked" : ""}><span>Un bien (producto)</span></label>
        <label style="--e: var(--oro)"><input type="radio" name="tipo" value="efectivo" ${e.tipo === "efectivo" ? "checked" : ""}><span>Dinero en efectivo</span></label>
      </div>
      <div data-bien ${e.tipo === "efectivo" ? "hidden" : ""}>
        <div class="form-grid">
          ${campo("desc", "Premio (qué es)", bien.desc)}
          ${campo("marca", "Marca", bien.marca)}
          ${campo("modelo", "Modelo", bien.modelo)}
          ${campo("serie", "N.° de serie o IMEI", bien.serie, 'autocomplete="off"')}
          <label class="campo"><span>Estado</span><input name="estado" list="ent-estados" value="${esc(bien.estado || "")}"><datalist id="ent-estados">${ESTADOS.map(s => `<option value="${esc(s)}">`).join("")}</datalist></label>
          ${campo("valor", "Valor referencial (S/)", e.valor, 'type="number" min="0" step="0.01" inputmode="decimal"')}
        </div>
        <label class="campo ent-mt"><span>Accesorios que van con el bien</span><input name="accesorios" value="${esc(bien.accesorios || "")}" placeholder="Ej.: 1 mando, cable HDMI, cable de poder"></label>
        <label class="interruptor ent-mt ${bien.garantia ? "on" : ""}"><input type="checkbox" name="garantia" ${bien.garantia ? "checked" : ""}><span>Se le entrega el comprobante de compra o el certificado de garantía</span></label>
      </div>
      <div data-efectivo ${e.tipo === "efectivo" ? "" : "hidden"}>
        <div class="form-grid">${campo("monto", "Monto entregado (S/)", e.monto, 'type="number" min="0" step="0.01" inputmode="decimal"')}</div>
      </div>

      <p class="etiqueta ent-tit">${ico("calendar")} La entrega</p>
      <div class="form-grid">
        ${campo("f", "Fecha", e.f, 'type="date"')}
        ${campo("h", "Hora", e.h, 'type="time"')}
        ${campo("lugar", "Lugar", e.lugar)}
        <label class="campo"><span>Entrega por el club</span>${quienes.length
          ? `<select name="entrego">${quienes.map((m, i) => `<option value="${i}" ${i === entregoSel ? "selected" : ""}>${esc(m.nombre)} · ${esc(m.etiqueta)}</option>`).join("")}</select>`
          : `<input value="Nadie tiene cargo en Asociados" disabled>`}</label>
      </div>
      <label class="campo ent-mt"><span>Observaciones (opcional)</span><textarea name="obs" rows="2" placeholder="Ej.: el ganador pidió que se abra la caja para revisar el equipo">${esc(e.obs || "")}</textarea></label>

      <p class="etiqueta ent-tit">${ico("camera")} Foto de la entrega</p>
      <input type="file" accept="image/*" data-foto-arch hidden>
      <div class="ent-foto" data-foto-caja></div>
      <p class="mini">El ganador recibiendo el premio, con el bien a la vista. Sale en el acta y solo se ve en el panel, nunca en la página web.</p>`;

    const res = await LO.modal({
      titulo: previo ? "Corregir la entrega" : "Registrar la entrega del premio",
      ancho: "modal-ancho",
      html,
      alAbrir: m => {
        const q = s => m.querySelector(s);
        const caja = q("[data-foto-caja]"), arch = q("[data-foto-arch]");
        const pintarFoto = img => {
          caja.innerHTML = img
            ? `<img class="foto-previa" src="${img}" alt="Foto de la entrega"><div class="ent-foto-acc"><button type="button" class="btn btn-suave btn-sm" data-foto-elegir>${ico("camera")}<span>Cambiar foto</span></button><button type="button" class="btn btn-suave btn-sm" data-foto-quitar>${ico("trash")}<span>Quitar</span></button></div>`
            : `<button type="button" class="foto-subir" data-foto-elegir><span class="foto-subir-ico">${ico("camera")}</span><b>Tomar o elegir la foto</b><span>Se puede agregar después, corrigiendo la entrega.</span></button>`;
        };
        pintarFoto(null);
        if (previo && previo.foto) {
          caja.innerHTML = `<p class="mini">Cargando la foto…</p>`;
          leerFoto(idf).then(d => { if (!foto && !quitarFoto) pintarFoto(d && d.img); });
        }
        caja.addEventListener("click", ev => {
          if (ev.target.closest("[data-foto-elegir]")) { arch.value = ""; arch.click(); }
          if (ev.target.closest("[data-foto-quitar]")) { foto = null; quitarFoto = true; pintarFoto(null); }
        });
        arch.addEventListener("change", async () => {
          const file = arch.files && arch.files[0];
          if (!file) return;
          if (!/^image\//.test(file.type)) return LO.toast("Ese archivo no es una imagen", "error");
          caja.innerHTML = `<p class="mini">Preparando la foto…</p>`;
          try { foto = await prepararFoto(file); quitarFoto = false; pintarFoto(foto.img); }
          catch (err) { console.error(err); LO.toast("No se pudo leer la foto. Prueba con otra.", "error"); pintarFoto(null); }
        });
        m.addEventListener("change", ev => {
          const t = ev.target;
          if (t.type === "checkbox") t.closest(".interruptor").classList.toggle("on", t.checked);
          if (t.name === "menor") q("[data-rep]").hidden = !t.checked;
          if (t.name === "tipo") { q("[data-bien]").hidden = t.value !== "bien"; q("[data-efectivo]").hidden = t.value === "bien"; }
        });
        m.addEventListener("input", ev => { if (/dni$|Dni$/.test(ev.target.name)) ev.target.removeAttribute("aria-invalid"); });
      },
      acciones: [
        { t: "Cancelar", v: null, clase: "btn-suave" },
        {
          t: previo ? "Guardar y ver el acta" : "Registrar y ver el acta",
          antes: m => {
            const g = n => m.querySelector(`[name=${n}]`);
            const mal = (n, txt) => { const i = g(n); if (i) { i.setAttribute("aria-invalid", "true"); i.focus(); } LO.toast(txt, "error"); return false; };
            const menor = g("menor").checked;
            if (!g("ganador").value.trim()) return mal("ganador", "Escribe el nombre completo del ganador");
            const dni = U.dniNormal(g("dni").value);
            if (dni ? !U.dniValido(dni) : !menor) return mal("dni", dni ? "El DNI tiene 8 dígitos (el C.E., de 9 a 12)" : "Falta el DNI del ganador");
            if (menor) {
              if (!g("repNombre").value.trim()) return mal("repNombre", "Escribe el nombre de quien recibe por el menor");
              const rd = U.dniNormal(g("repDni").value);
              if (!U.dniValido(rd)) return mal("repDni", "Falta el DNI del representante");
            }
            const tipo = m.querySelector("[name=tipo]:checked").value;
            if (tipo === "efectivo" && !(+g("monto").value > 0)) return mal("monto", "Escribe el monto entregado");
            if (tipo === "bien" && !g("desc").value.trim()) return mal("desc", "Escribe qué premio se entrega");
            if (!g("f").value) return mal("f", "Falta la fecha de la entrega");
            if (g("f").value < U.toISO(new Date(r.sorteo.fecha))) return mal("f", "La entrega no puede ser anterior al sorteo");
            if (!g("h").value) return mal("h", "Falta la hora de la entrega");
          },
          v: m => {
            const g = n => m.querySelector(`[name=${n}]`), t = n => g(n).value.trim();
            const tipo = m.querySelector("[name=tipo]:checked").value;
            const out = { f: g("f").value, h: g("h").value, lugar: t("lugar") || LO.CLUB.ciudad, ganador: U.nombreDe(t("ganador")), dni: U.dniNormal(g("dni").value), menor: g("menor").checked, tipo, obs: t("obs") };
            if (out.menor) out.rep = { nombre: U.nombreDe(t("repNombre")), dni: U.dniNormal(g("repDni").value), vinculo: g("repVinculo").value };
            if (tipo === "bien") {
              out.bien = { desc: t("desc"), marca: t("marca"), modelo: t("modelo"), serie: t("serie"), estado: t("estado"), accesorios: t("accesorios"), garantia: g("garantia").checked };
              if (+g("valor").value > 0) out.valor = +g("valor").value;
            } else out.monto = +g("monto").value;
            const sel = g("entrego");
            out.entrego = sel ? quienes[+sel.value] : { cargo: "Presidente", etiqueta: "Presidente", nombre: "" };
            return out;
          }
        }
      ]
    });
    if (!res) return;

    const ahora = new Date().toISOString(), usuario = (Auth.usuario() || {}).usuario || "";
    const reg = { ...res, firmas: (previo && previo.firmas) || R.firmasActa(), por: (previo && previo.por) || usuario, reg: (previo && previo.reg) || ahora };
    if (previo) { reg.ed = ahora; reg.edPor = usuario; }
    if (foto) { guardarFoto(idf, foto); reg.foto = true; reg.fotoTomada = foto.tomada; }
    else if (quitarFoto) { borrarFoto(idf); }
    else if (previo && previo.foto) { reg.foto = true; if (previo.fotoTomada) reg.fotoTomada = previo.fotoTomada; }
    (r.entregas ||= {})[pid] = reg;
    Store.registrar(previo
      ? `Corrigió la entrega del ${puesto(r, pid)}° premio de la ${r.titulo} (${p.nombre})`
      : `Entregó el ${puesto(r, pid)}° premio de la ${r.titulo} (${p.nombre}) a ${reg.ganador}`);
    Store.guardar(true);
    LO.toast(previo ? "Entrega corregida" : "Entrega registrada: imprime el acta y que firmen");
    ir(`#/panel/entrega/${r.id}.${pid}`);
  }

  async function quitar(r, pid) {
    const e = (r.entregas || {})[pid], p = premioDe(r, pid);
    if (!e || !Auth.esAdmin()) return;
    if (!(await LO.confirmar("Anular la entrega", `El ${puesto(r, pid)}° premio volverá a figurar como pendiente de entrega y se borrarán los datos de esta acta${e.foto ? " y su foto" : ""}. Quedará registrado en la bitácora.`, "Anular entrega"))) return;
    if (e.foto) borrarFoto(idFoto(r, pid));
    delete r.entregas[pid];
    if (!Object.keys(r.entregas).length) delete r.entregas;
    Store.registrar(`Anuló la entrega del ${puesto(r, pid)}° premio de la ${r.titulo} (${p ? p.nombre : "premio"})`);
    Store.guardar(true);
    LO.toast("Entrega anulada");
    ir(`#/panel/sorteo/${r.id}`);
  }

  /* ---------- el acta ---------- */
  function clausulas(r, pid, e, p) {
    const z = resultadoDe(r, pid);
    const mismoNombre = U.normal(U.nombreDe(z.comprador)) === U.normal(e.ganador);
    const menor = e.menor && e.rep ? ` Mientras EL GANADOR sea menor de edad, estas obligaciones las asume su ${esc(e.rep.vinculo)}, quien firma la presente acta en su representación.` : "";
    const l = [];
    l.push(["Del sorteo", `En el sorteo de la "${esc(r.titulo)}", organizado por EL CLUB y realizado el ${fechaActa(U.toISO(new Date(r.sorteo.fecha)))}, el número ${R.fmt(r, z.n)} resultó ganador del ${puesto(r, pid)}° premio, según consta en el acta del sorteo. ${mismoNombre ? "Dicho número fue adquirido por EL GANADOR." : `Dicho número figura registrado a nombre de ${esc(z.comprador)}.`}`]);
    if (e.tipo === "efectivo") {
      l.push(["De la suma que se entrega", `EL CLUB entrega a EL GANADOR, en este acto y en efectivo, la suma de ${montoActa(e.monto)}, que corresponde al ${puesto(r, pid)}° premio.`]);
      l.push(["De la conformidad", "EL GANADOR declara haber contado y recibido dicha suma a su entera satisfacción, sin nada que reclamar a EL CLUB."]);
      l.push(["De la responsabilidad", `Desde el momento de la entrega, EL GANADOR asume de manera exclusiva el riesgo de pérdida o robo de la suma recibida, así como su custodia, y EL CLUB queda liberado de toda responsabilidad sobre ella a partir de la firma de la presente acta.${menor}`]);
    } else {
      const b = e.bien || {};
      l.push(["Del bien que se entrega", `EL CLUB entrega a EL GANADOR, en este acto, el siguiente bien:
        <table class="acta-tabla acta-bien"><tbody>
          <tr><th>Premio</th><td>${o(b.desc || p.nombre)}</td></tr>
          <tr><th>Marca</th><td>${o(b.marca)}</td></tr>
          <tr><th>Modelo</th><td>${o(b.modelo)}</td></tr>
          <tr><th>N.° de serie o IMEI</th><td class="mono">${o(b.serie)}</td></tr>
          <tr><th>Estado</th><td>${o(b.estado)}</td></tr>
          <tr><th>Accesorios</th><td>${o(b.accesorios, "Ninguno")}</td></tr>
          <tr><th>Comprobante o garantía</th><td>${b.garantia ? "Se entrega a EL GANADOR" : "No se entrega"}</td></tr>
          ${e.valor ? `<tr><th>Valor referencial</th><td>${U.soles(e.valor)}</td></tr>` : ""}
        </tbody></table>`]);
      l.push(["De la revisión y conformidad", "EL GANADOR declara que, antes de firmar la presente acta, revisó el bien, verificó que corresponde al premio ofrecido y que se encuentra en el estado descrito en la cláusula anterior, y que lo recibe a su entera satisfacción, sin nada que reclamar a EL CLUB."]);
      l.push(["De la transferencia de la propiedad", "Con la entrega física del bien que se realiza en este acto, la propiedad del bien queda transferida a EL GANADOR, de conformidad con el artículo 947 del Código Civil."]);
      l.push(["De la responsabilidad", `Desde el momento de la entrega, EL GANADOR asume de manera exclusiva el riesgo de pérdida, robo, deterioro o destrucción del bien, así como su custodia, uso y conservación, y los gastos y trámites que se deriven de su tenencia o uso (como, de ser el caso, el registro de un equipo móvil a su nombre). En consecuencia, EL CLUB queda liberado de toda responsabilidad por el bien a partir de la firma de la presente acta.${menor}`]);
      l.push(["De la garantía", "La única garantía que rige sobre el bien es la que otorgan su fabricante o el proveedor que lo vendió, en los términos de su certificado o comprobante. EL CLUB no es fabricante ni proveedor del bien y no otorga garantía adicional sobre su funcionamiento."]);
      l.push(["Del carácter del premio", "El premio se entrega en especie: no puede canjearse por dinero ni por otro bien, y no procede su devolución a EL CLUB."]);
    }
    if (e.obs) l.push(["Observaciones", esc(e.obs)]);
    const ORD = ["Primera", "Segunda", "Tercera", "Cuarta", "Quinta", "Sexta", "Séptima", "Octava", "Novena"];
    return l.map(([t, txt], i) => `<p><b>${ORD[i]}. ${t}.</b> ${txt}</p>`).join("");
  }

  LO.vistas.entrega = (cont, param) => {
    const [rid, pid] = String(param || "").split(".");
    const r = Store.data.rifas.find(x => x.id === rid);
    const e = r && (r.entregas || {})[pid], p = r && premioDe(r, pid), z = r && resultadoDe(r, pid);
    if (!r || !e || !p || !z) {
      cont.innerHTML = `<div class="vacio">${ico("gift")}<p>Ese premio todavía no tiene entrega registrada.</p><a class="btn btn-suave" href="${r ? `#/panel/sorteo/${r.id}` : "#/panel/rifas"}">Volver</a></div>`;
      return;
    }
    const admin = Auth.esAdmin();
    const d = U.parse(e.f);
    const ent = e.entrego || {};
    const ganador = e.menor && e.rep
      ? `${esc(e.ganador)}, menor de edad${e.dni ? `, identificado(a) con ${tipoDoc(e.dni)} N.° ${esc(e.dni)}` : ""}, a quien en adelante se denomina EL GANADOR, representado(a) por su ${esc(e.rep.vinculo)}, ${esc(e.rep.nombre)}, identificado(a) con ${tipoDoc(e.rep.dni)} N.° ${esc(e.rep.dni)}`
      : `${esc(e.ganador)}, identificado(a) con ${tipoDoc(e.dni)} N.° ${esc(e.dni)}, a quien en adelante se denomina EL GANADOR`;
    // firman: quien recibe y, por el club, quien entrega más los tres de siempre (sin repetir a nadie)
    const club = [ent, ...(e.firmas || R.firmasActa())].filter(f => f && (f.nombre || f.cargo));
    const vistos = new Set();
    const firmasClub = club.filter(f => { const k = f.nombre ? U.normal(f.nombre) : "cargo:" + f.cargo; if (vistos.has(k)) return false; vistos.add(k); return true; });
    const recibe = e.menor && e.rep
      ? { nombre: e.rep.nombre, rol: `Representante de EL GANADOR (${e.rep.vinculo})`, doc: `${tipoDoc(e.rep.dni)} ${e.rep.dni}` }
      : { nombre: e.ganador, rol: "EL GANADOR", doc: `${tipoDoc(e.dni)} ${e.dni}` };
    const marca = {}; cont._entrega = marca;

    cont.innerHTML = `
      <div class="vista-cab no-imprimir">
        <div><a class="volver" href="#/panel/sorteo/${r.id}">${ico("chevL")} Ganadores</a><h1>Acta de entrega</h1></div>
        <div class="acciones-cab">
          ${admin ? `<button class="btn btn-suave" data-editar>${ico("edit")}<span>Corregir datos</span></button><button class="btn btn-suave" data-quitar>${ico("ban")}<span>Anular entrega</span></button>` : ""}
          <button class="btn btn-rojo" onclick="window.print()">${ico("printer")}<span>Imprimir o guardar PDF</span></button>
        </div>
      </div>
      <article class="acta acta-entrega">
        <header class="acta-cab"><img src="assets/escudo.png" alt="Escudo de La Oficina FC"><div><p>${esc(LO.CLUB.nombre)}</p><small>Asociación sin fines de lucro · ${esc(LO.CLUB.ciudad)}, ${esc(LO.CLUB.region)}</small></div></header>
        <h2>Acta de entrega y transferencia de premio</h2>
        <p class="acta-sub">${esc(r.titulo)} · ${puesto(r, pid)}° premio · número ${R.fmt(r, z.n)}</p>
        <p>En la ciudad de ${esc(e.lugar || LO.CLUB.ciudad)}, siendo las ${esc(e.h)} horas del ${d.getDate()} de ${U.MESES[d.getMonth()]} de ${d.getFullYear()}, comparecen, de una parte, ${esc(LO.CLUB.nombre)}, asociación sin fines de lucro, representada en este acto por su ${esc(ent.etiqueta || ent.cargo || "Presidente")}, ${o(ent.nombre)}, a quien en adelante se denomina EL CLUB; y, de la otra, ${ganador}; quienes dejan constancia de lo siguiente:</p>
        ${clausulas(r, pid, e, p)}
        ${e.foto ? `<figure class="acta-foto" data-foto-acta><p class="mini no-imprimir">Cargando la foto de la entrega…</p></figure>` : ""}
        <div class="acta-cierre">
        <p>Leída la presente acta y en señal de conformidad, la firman las partes en dos ejemplares de igual tenor, uno para EL CLUB y otro para EL GANADOR.</p>
        <div class="firmas firmas-entrega">
          <div class="firma-recibe">
            <div><span class="linea"></span><b>${esc(recibe.nombre)}</b><small>${esc(recibe.rol)}<br>${esc(recibe.doc)}</small></div>
            <div class="huella"><span>Huella digital</span></div>
          </div>
          ${firmasClub.map(f => `<div><span class="linea"></span><b>${esc(f.nombre || PUNTOS)}</b><small>${esc(f.etiqueta || f.cargo)} · EL CLUB</small></div>`).join("")}
        </div>
        </div>
        <footer class="acta-pie">Generado por el panel de La Oficina FC · entrega registrada el ${U.fechaNum(U.toISO(new Date(e.reg)))}${e.por ? ` por ${esc(e.por)}` : ""}${e.ed ? ` · corregida el ${U.fechaNum(U.toISO(new Date(e.ed)))}` : ""}</footer>
      </article>`;

    if (e.foto) leerFoto(idFoto(r, pid)).then(f => {
      const fig = cont._entrega === marca && cont.querySelector("[data-foto-acta]");
      if (!fig) return;
      if (!f || !f.img) { fig.innerHTML = `<p class="mini no-imprimir">No se pudo cargar la foto de la entrega.</p>`; return; }
      const t = f.tomada ? new Date(f.tomada) : null;
      fig.innerHTML = `<img src="${f.img}" alt="Foto de la entrega del premio"><figcaption>Registro fotográfico de la entrega${t ? ` · tomada el ${U.pad(t.getDate())}/${U.pad(t.getMonth() + 1)}/${t.getFullYear()} a las ${hhmm(t)}` : ""}</figcaption>`;
    });
    cont.onclick = ev => {
      if (ev.target.closest("[data-editar]")) return registrar(r, pid);
      if (ev.target.closest("[data-quitar]")) return quitar(r, pid);
    };
  };

  LO.Entrega = {
    registrar,
    // estado y botones bajo cada ganador (vista del sorteo)
    enTarjeta(r, z) {
      const e = (r.entregas || {})[z.premioId];
      if (e) return `<span class="ent-estado">${ico("check")}Entregado el ${U.fechaNum(e.f)}${e.foto ? " · con foto" : ""}</span><span class="ent-acc"><a class="btn btn-suave btn-sm" href="#/panel/entrega/${r.id}.${z.premioId}">${ico("printer")}<span>Acta de entrega</span></a></span>`;
      return Auth.esAdmin()
        ? `<span class="ent-acc"><button class="btn btn-rojo btn-sm" data-entrega="${z.premioId}">${ico("gift")}<span>Registrar la entrega</span></button></span>`
        : `<span class="ent-estado pend">${ico("clock")}Premio por entregar</span>`;
    },
    // al anular el sorteo: fuera las entregas y sus fotos
    borrarTodas(r) {
      Object.entries(r.entregas || {}).forEach(([pid, e]) => { if (e && e.foto) borrarFoto(idFoto(r, pid)); });
      delete r.entregas;
    },
    _enLetras: enLetras
  };
})();
