/* =========================================================
   Asociados activos (sección pública, después de la Junta)
   Fichas tipo cromo con los activos que publica el panel en
   publico/web.plantel: nombre, apodo, dorsal y cargo. Nada más.
   Si el panel aún no publicó el plantel, se usan los cumpleañeros
   activos (publico/web.cumples) y, sin red, la copia del código.
   ========================================================= */
(function () {
  const { U } = LO;
  const esc = U.esc;
  const P = LO.Plantel = {};

  // orden de la Junta: el cromo de mayor cargo va primero
  const ORDEN = ["Presidente", "Vicepresidente", "Coordinador ejecutivo", "Vocal", "Tesorero", "Director deportivo",
    "Director de marketing y publicidad", "Director jurídico", "Director contable", "Director de proyectos", "Capitán"];
  // nombres de pila que suelen ir en segundo lugar ("Jack Roland Silvano" → apellido Silvano)
  const PILA = new Set("roland raul luis angel alejandro augusto omar louis jose jesus adriano david daniel miguel antonio carlos eusebio euler roy fernando".split(" "));
  const sinTilde = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const inicial = s => /^[A-ZÁÉÍÓÚÑ]\.$/.test(s);

  // "Wagner Inga Mozombite" → ["Wagner", "Inga Mozombite"]; "Lino Vela G." → ["Lino", "Vela G."]
  P.partes = nombre => {
    const w = String(nombre || "").trim().split(/\s+/).filter(Boolean), t = [];
    for (let i = 0; i < w.length; i++) {                       // "del Águila" va junto
      if (/^(de|del|la|las|los|y)$/i.test(w[i]) && i < w.length - 1) { t.push(w[i] + " " + w[i + 1]); i++; } else t.push(w[i]);
    }
    let k;                                                      // dónde empiezan los apellidos
    if (t.length <= 1) k = 0;
    else if (inicial(t[t.length - 1])) k = Math.max(1, t.length - 2);
    else {
      const r = t.map((x, i) => [x, i]).filter(([x]) => !inicial(x));
      if (r.length >= 4) k = r[r.length - 2][1];
      else if (r.length === 3) k = PILA.has(sinTilde(r[1][0])) ? r[2][1] : r[1][1];
      else k = r[r.length - 1][1];
    }
    return [t.slice(0, k).join(" "), t.slice(k).join(" ")];
  };
  const iniciales = n => { const [p, a] = P.partes(n); return ((p[0] || "") + (a.replace(/^(del?|la|las|los)\s/i, "")[0] || "")).toUpperCase(); };

  function preparar(lista) {
    return lista.map(a => {
      const cargos = String(a.cargo || "").split(/\s*·\s*/).filter(Boolean);
      const rango = cargos.length ? Math.min(...cargos.map(c => { const i = ORDEN.indexOf(c); return i < 0 ? 50 : i; })) : 99;
      const num = /^\d+$/.test(String(a.dorsal || "").trim()) ? +a.dorsal : null;
      return { nombre: a.nombre || "", apodo: a.apodo || "", cargos, rango, num, junta: cargos.length > 0 };
    }).filter(a => a.nombre)
      .sort((x, y) => x.rango - y.rango || (x.num ?? 1e9) - (y.num ?? 1e9) || x.nombre.localeCompare(y.nombre, "es"));
  }

  function cromo(a, i) {
    const [pila, ape] = P.partes(a.nombre);
    const etiqueta = `${a.nombre}${a.num != null ? ", dorsal " + a.num : ""}${a.cargos.length ? ", " + a.cargos.join(" y ") : ""}`;
    return `<li class="cromo-celda rv" style="--d:${(i % 5) * 60}ms">
      <article class="cromo ${a.junta ? "es-junta" : ""}" aria-label="${esc(etiqueta)}"><div class="cr-in">
        ${a.num != null ? `<span class="cr-num" aria-hidden="true">${a.num}</span>` : `<img class="cr-sinnum" src="assets/escudo-claro.png" alt="">`}
        <img class="cr-esc" src="assets/escudo-claro.png" alt="">
        <span class="cr-mono" aria-hidden="true">${esc(iniciales(a.nombre))}</span>
        <span class="cr-pila">${esc(pila)}${a.apodo ? ` · "${esc(a.apodo)}"` : ""}</span>
        <span class="cr-ape">${esc(ape)}</span>
        <span class="cr-cg">${a.cargos.length ? a.cargos.map(c => `<span>${esc(c)}</span>`).join("") : `<span class="soc">Asociado${a.num != null ? " · N.° " + a.num : ""}</span>`}</span>
        <span class="cr-franja" aria-hidden="true"></span><span class="cr-brillo" aria-hidden="true"></span>
      </div></article>
    </li>`;
  }

  // inclinación con el cursor (solo con mouse y sin "menos movimiento")
  let conInclinacion = false;
  function inclinar(cont) {
    if (conInclinacion || matchMedia("(prefers-reduced-motion: reduce)").matches || !matchMedia("(hover: hover)").matches) return;
    conInclinacion = true;
    cont.addEventListener("pointermove", e => {
      const c = e.target.closest(".cromo"); if (!c) return;
      const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      c.style.setProperty("--ry", ((x - .5) * 14).toFixed(2) + "deg");
      c.style.setProperty("--rx", ((.5 - y) * 14).toFixed(2) + "deg");
      c.style.setProperty("--mx", (x * 100).toFixed(1) + "%");
      c.style.setProperty("--my", (y * 100).toFixed(1) + "%");
    });
    cont.addEventListener("pointerout", e => {
      const c = e.target.closest(".cromo");
      if (c && !c.contains(e.relatedTarget)) { c.style.setProperty("--rx", "0deg"); c.style.setProperty("--ry", "0deg"); }
    });
  }

  // pinta la sección con lo último que publicó el panel
  P.pintar = () => {
    const cont = U.$("#plantel-grid"); if (!cont) return;
    const G = LO.Agenda;
    const deNube = G.plantel || G.publicos;
    const datos = preparar(deNube || LO.Store.activos());
    const n = datos.length;
    U.$("#plantel-n").textContent = n;
    const sync = U.$("#plantel-sync");
    sync.hidden = !deNube;
    sync.querySelector("span").textContent = `Sincronizado con el panel · ${n} ${n === 1 ? "activo" : "activos"}`;
    cont.innerHTML = datos.map(cromo).join("");
    requestAnimationFrame(() => U.$$(".cromo-celda.rv", cont).forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.top < innerHeight) el.classList.add("in"); else G.observar ? G.observar(el) : el.classList.add("in");
    }));
    inclinar(cont);
  };
})();
