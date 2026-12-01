/* =========================================================
   Página del sorteo (sorteo.html): premio con cuenta regresiva,
   pago con Yape y comprobante por WhatsApp. No guarda datos:
   el mensaje sale del celular del participante.
   ========================================================= */
(function () {
  const { U } = LO;
  const ico = LO.ico, esc = U.esc;
  const S = LO.SORTEO, C = LO.CONTACTO, G = LO.Agenda;
  const ev = (LO.EVENTOS || []).find(e => e.id === S.evento);
  const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const paso = () => !ev || Date.now() > G.fin(ev); // el sorteo ya se hizo
  const soles = n => "S/ " + Number(n).toLocaleString("es-PE", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });
  const wa = txt => `https://wa.me/${C.whatsapp}${txt ? "?text=" + encodeURIComponent(txt) : ""}`;

  // iconos y enlaces de contacto declarados en el HTML
  U.$$("[data-ico]").forEach(el => { el.outerHTML = ico(el.dataset.ico); });
  U.$$("[data-c=facebook]").forEach(a => { a.href = C.facebook; });

  /* ---------- premio ---------- */
  U.$("#sp-arte").insertAdjacentHTML("afterbegin", G.consola);
  if (ev) {
    U.$("#sp-fecha").innerHTML = `${ico("calendar")}<span>${G.fechaTexto(ev)}${ev.lugar ? ` · ${esc(ev.lugar)}` : ""}</span>`;
    U.$("#sp-vivo-fecha").innerHTML = `${ico("calendar")}<span>Transmisión: ${G.fechaTexto(ev).replace(/^./, c => c.toLowerCase())}</span>`;
    U.$("#sp-cuenta").innerHTML = G.htmlCuenta(ev, "cuenta-grande");
  }
  U.$("#sp-destino").textContent = S.destino;
  const precioHtml = S.precio
    ? `<b>${soles(S.precio)}</b><span>por ticket</span>`
    : `<b class="sp-consulta">Precio del ticket</b><span>consúltalo por <a href="${wa("Hola, ¿cuánto cuesta el ticket del Gran sorteo de una PS5 de La Oficina FC?")}" target="_blank" rel="noopener">WhatsApp</a></span>`;
  U.$("#sp-precio").innerHTML = precioHtml;
  U.$("#sp-barra-precio").textContent = S.precio ? `${soles(S.precio)} por ticket` : "Pide tu ticket";
  U.$("#sp-garantias").innerHTML = [
    ["qr", "Pago por Yape"], ["ticket", "Ticket numerado por WhatsApp"], ["broadcast", "Sorteo en vivo por Facebook"], ["home", "Fondos para el Campus La Oficina"]
  ].map(([i, t], k) => `<li style="--d:${k * 70}ms">${ico(i)}<span>${t}</span></li>`).join("");

  /* ---------- cómo participar ---------- */
  const PASOS = [
    ["qr", "Yapea tu ticket", S.precio ? `Escanea el QR y paga ${soles(S.precio)} por cada ticket que quieras.` : "Escanea el QR y paga el monto de los tickets que quieras."],
    ["camera", "Guarda la captura", "Toma una captura de la constancia de Yape: es tu comprobante de pago."],
    ["whatsapp", "Envíala por WhatsApp", "Completa tu nombre y la cantidad aquí abajo; se abre WhatsApp con el mensaje listo para adjuntar la captura."],
    ["ticket", "Recibe tu número", "Validamos el pago y te respondemos con tu número de ticket."],
    ["broadcast", "Mira el sorteo en vivo", "El día del sorteo lo transmitimos por Facebook. ¡Mucha suerte!"]
  ];
  U.$("#sp-pasos").innerHTML = PASOS.map(([i, t, d], k) => `
    <li class="sp-paso rv" style="--d:${k * 80}ms">
      <div class="sp-paso-top"><span class="sp-paso-n">0${k + 1}</span><span class="sp-paso-ico">${ico(i)}</span></div>
      <h3>${t}</h3><p>${d}</p>
    </li>`).join("");

  /* ---------- pago ---------- */
  const qr = U.$("#sp-qr");
  qr.src = S.yape.qr; U.$("#sp-qr-bajar").href = S.yape.qr;
  qr.alt = `Código QR de Yape a nombre de ${S.yape.titular} para pagar el ticket del sorteo`;

  const form = U.$("#sp-form"), chips = U.$("#sp-chips"), otra = U.$("#sp-otra");
  let cant = S.paquetes[0];
  chips.innerHTML = S.paquetes.map(n => `<label class="sp-chip"><input type="radio" name="cant" value="${n}" ${n === cant ? "checked" : ""}><span><b>${n}</b>${n === 1 ? "ticket" : "tickets"}</span></label>`).join("")
    + `<label class="sp-chip"><input type="radio" name="cant" value="otra"><span><b>+</b>Otra</span></label>`;
  const leerCant = () => {
    const v = form.querySelector("[name=cant]:checked").value;
    otra.hidden = v !== "otra";
    if (v !== "otra") return +v;
    const n = Math.round(+form.otra.value);
    return n >= 1 && n <= 200 ? n : 0;
  };
  const pintarTotal = () => {
    cant = leerCant();
    U.$("#sp-total").innerHTML = !cant ? `<span>Indica cuántos tickets quieres (de 1 a 200).</span>`
      : S.precio ? `<span>Total a yapear</span><b>${soles(cant * S.precio)}</b><small>${cant} × ${soles(S.precio)}</small>`
        : `<span>${cant} ${cant === 1 ? "ticket" : "tickets"}</span><small>Si aún no sabes el monto, pregúntanos por WhatsApp antes de yapear.</small>`;
  };
  form.addEventListener("change", e => { if (e.target.name === "cant" && e.target.value === "otra") setTimeout(() => form.otra.select(), 0); pintarTotal(); });
  form.otra.addEventListener("input", pintarTotal);
  form.nombre.addEventListener("input", () => { U.$("#sp-err-nombre").hidden = true; form.nombre.removeAttribute("aria-invalid"); });
  pintarTotal();

  form.addEventListener("submit", e => {
    e.preventDefault();
    const nombre = form.nombre.value.trim().replace(/\s+/g, " ");
    if (nombre.length < 5 || !/\s/.test(nombre)) {
      U.$("#sp-err-nombre").hidden = false; form.nombre.setAttribute("aria-invalid", "true"); form.nombre.focus(); return;
    }
    if (!cant) { form.otra.focus(); return; }
    const lineas = [
      `Hola, quiero participar en el *${ev ? ev.t : "sorteo"}* de La Oficina FC.`,
      `Nombre: ${nombre}`,
      `Tickets: ${cant}`,
      S.precio ? `Total yapeado: ${soles(cant * S.precio)}` : "",
      "Adjunto la captura de mi Yape."
    ].filter(Boolean);
    window.open(wa(lineas.join("\n")), "_blank", "noopener");
  });

  /* ---------- soporte y pie ---------- */
  const tarjetas = [
    { i: "whatsapp", t: "Atención al participante", d: `WhatsApp ${C.whatsappVer}`, url: wa("Hola, tengo una consulta sobre el Gran sorteo de una PS5 de La Oficina FC."), c: "verde" },
    { i: "facebook", t: "Transmisión en vivo", d: "Facebook de La Oficina FC", url: C.facebook, c: "azul" },
    { i: "mail", t: "Correo del club", d: C.correo, url: `mailto:${C.correo}?subject=${encodeURIComponent("Sorteo PS5")}`, c: "rojo" },
    { i: "world", t: "Conoce al club", d: "laoficinafc.org.pe", url: "./", c: "oro", misma: true }
  ];
  U.$("#sp-soporte").innerHTML = tarjetas.map((x, k) => `
    <a class="sp-sop sp-${x.c} rv" style="--d:${k * 80}ms" href="${x.url}" ${x.misma ? "" : `target="_blank" rel="noopener"`}>
      <span class="sp-sop-ico">${ico(x.i)}</span><h3>${x.t}</h3><p>${esc(x.d).replace("@", "<wbr>@")}</p>
    </a>`).join("");
  U.$("#pie-contacto").insertAdjacentHTML("beforeend", `
    <a href="${wa()}" target="_blank" rel="noopener">${ico("whatsapp")}<span>${esc(C.whatsappVer)}</span></a>
    <a href="mailto:${C.correo}">${ico("mail")}<span>${esc(C.correo).replace("@", "<wbr>@")}</span></a>
    <a href="${C.facebook}" target="_blank" rel="noopener">${ico("facebook")}<span>Facebook del club</span></a>`);
  U.$("#anio").textContent = new Date().getFullYear();

  /* ---------- sorteo ya realizado ---------- */
  if (paso()) {
    document.body.classList.add("sp-terminado");
    U.$("#sp-precio").innerHTML = `<b class="sp-consulta">Sorteo realizado</b><span>Gracias por participar. Mira la transmisión en Facebook.</span>`;
    form.innerHTML = `<div class="sp-form-cab"><span class="sp-paso-n">${ico("check")}</span><div><h3>La venta de tickets cerró</h3><p class="mini">Este sorteo ya se realizó. Si participaste y tienes una consulta, escríbenos.</p></div></div>
      <a class="btn btn-fantasma btn-bloque" href="${wa()}" target="_blank" rel="noopener">${ico("whatsapp")}<span>Escribir por WhatsApp</span></a>`;
  }

  /* ---------- interacciones ---------- */
  const cab = U.$("#cabecera");
  const alScroll = () => cab.classList.toggle("solida", scrollY > 30);
  addEventListener("scroll", alScroll, { passive: true }); alScroll();
  const btn = U.$("#menu-btn"), menu = U.$("#menu");
  btn.addEventListener("click", () => { const abierto = menu.classList.toggle("abierto"); btn.setAttribute("aria-expanded", abierto); cab.classList.toggle("menu-abierto", abierto); });
  menu.addEventListener("click", e => { if (e.target.closest("a")) { menu.classList.remove("abierto"); cab.classList.remove("menu-abierto"); btn.setAttribute("aria-expanded", false); } });

  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
  U.$$(".rv").forEach(el => io.observe(el));

  // barra fija en el celular: aparece al pasar el premio y se esconde en la zona de pago
  const barra = U.$("#sp-barra");
  if (!paso()) {
    const vis = { premio: true, pago: false, pie: false };
    const ver = () => { barra.hidden = vis.premio || vis.pago || vis.pie; };
    const io2 = new IntersectionObserver(es => { es.forEach(e => { vis[e.target.dataset.barra] = e.isIntersecting; }); ver(); });
    [["premio", "#premio"], ["pago", "#pago"], ["pie", ".pie"]].forEach(([k, s]) => { const el = U.$(s); el.dataset.barra = k; io2.observe(el); });
  }

  // la consola sigue al puntero (solo escritorio)
  const consola = U.$("#sp-arte .premio-svg");
  if (!quieto && matchMedia("(pointer:fine)").matches && consola) {
    addEventListener("pointermove", e => {
      const x = e.clientX / innerWidth - 0.5, y = e.clientY / innerHeight - 0.5;
      consola.style.transform = `translate3d(${x * -12}px, ${y * -8}px, 0) rotate(${x * 4}deg)`;
    }, { passive: true });
  }
})();
