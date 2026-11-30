/* =========================================================
   Campus La Oficina — maqueta 3D del estadio (three.js)
   Diseño referencial: estadio de fútbol con tribunas
   techadas, torres de iluminación, pantalla, cancha
   sintética 6 vs 6 y sede del club. Se carga solo cuando
   el visitante llega a la sección Campus.
   ========================================================= */
import * as THREE from "three";

const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;
const tactil = matchMedia("(pointer: coarse)").matches;
const FUENTE = `"Big Shoulders Display", Impact, "Arial Narrow", sans-serif`;
const COL = { rojo: "#c8141c", blanco: "#f4f1ec", negro: "#1a1a1e" };

/* ---------------- utilidades ---------------- */
function azar(semilla) { let s = semilla >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }
function lienzo(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d")]; }
function textura(c, { repetir = false, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso;
  if (repetir) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...extra });
function malla(geo, mat, { sombra = true, recibe = true } = {}) { const m = new THREE.Mesh(geo, mat); m.castShadow = sombra; m.receiveShadow = recibe; return m; }
function unir(geos) { // une geometrías simples (posición + normal) en una sola
  const p = [], n = [];
  geos.forEach(g => { const x = g.index ? g.toNonIndexed() : g; p.push(...x.attributes.position.array); n.push(...x.attributes.normal.array); });
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  out.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3));
  return out;
}
function cilindroEntre(a, b, r, mat) {
  const d = new THREE.Vector3().subVectors(b, a);
  const m = malla(new THREE.CylinderGeometry(r, r, d.length(), 6), mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
}
const esperar = ms => new Promise(r => setTimeout(r, ms));
function cargarImagen(url) { return new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = url; }); }

/* ---------------- texturas dibujadas ---------------- */
function texturaCancha(L, A, { ppm = 18, franjas = 18, k = 1, c1 = "#4c9c44", c2 = "#3f8d3b" } = {}) {
  const W = Math.round(L * ppm), H = Math.round(A * ppm);
  const [c, g] = lienzo(W, H);
  const fr = W / franjas;
  for (let i = 0; i < franjas; i++) { g.fillStyle = i % 2 ? c2 : c1; g.fillRect(Math.floor(i * fr), 0, Math.ceil(fr) + 1, H); }
  const rnd = azar(7);
  for (let i = 0; i < W * H / 260; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? "0,0,0" : "255,255,255"},${0.025 + rnd() * 0.03})`; g.fillRect(rnd() * W, rnd() * H, 2, 2); }
  const X = m => m * ppm, lw = Math.max(2, 0.12 * ppm);
  g.strokeStyle = "rgba(255,255,255,.93)"; g.fillStyle = "rgba(255,255,255,.93)"; g.lineWidth = lw;
  const linea = (x1, y1, x2, y2) => { g.beginPath(); g.moveTo(X(x1), X(y1)); g.lineTo(X(x2), X(y2)); g.stroke(); };
  const arco = (x, y, r, a0, a1) => { g.beginPath(); g.arc(X(x), X(y), X(r), a0, a1); g.stroke(); };
  const punto = (x, y) => { g.beginPath(); g.arc(X(x), X(y), Math.max(2.5, 0.22 * ppm), 0, Math.PI * 2); g.fill(); };
  g.strokeRect(lw / 2, lw / 2, W - lw, H - lw);
  linea(L / 2, 0, L / 2, A); arco(L / 2, A / 2, 9.15 * k, 0, Math.PI * 2); punto(L / 2, A / 2);
  [[0, 1], [L, -1]].forEach(([x0, s]) => {
    const pa = 16.5 * k, pw = 40.32 * k, ga = 5.5 * k, gw = 18.32 * k, pe = 11 * k;
    g.strokeRect(X(Math.min(x0, x0 + s * pa)), X(A / 2 - pw / 2), X(pa), X(pw));
    g.strokeRect(X(Math.min(x0, x0 + s * ga)), X(A / 2 - gw / 2), X(ga), X(gw));
    punto(x0 + s * pe, A / 2);
    const t = Math.acos((pa - pe) / (9.15 * k));
    if (s > 0) arco(x0 + pe, A / 2, 9.15 * k, -t, t); else arco(x0 - pe, A / 2, 9.15 * k, Math.PI - t, Math.PI + t);
  });
  [[0, 0, 0], [L, 0, Math.PI / 2], [L, A, Math.PI], [0, A, -Math.PI / 2]].forEach(([x, y, a]) => arco(x, y, 1 * k, a, a + Math.PI / 2));
  return textura(c, { aniso: 16 });
}
function texturaRuido(base, vari, tam = 256, semilla = 3) {
  const [c, g] = lienzo(tam, tam);
  g.fillStyle = base; g.fillRect(0, 0, tam, tam);
  const rnd = azar(semilla);
  for (let i = 0; i < 1600; i++) { g.fillStyle = vari[Math.floor(rnd() * vari.length)]; g.globalAlpha = 0.08 + rnd() * 0.12; g.beginPath(); g.arc(rnd() * tam, rnd() * tam, 2 + rnd() * 9, 0, Math.PI * 2); g.fill(); }
  g.globalAlpha = 1;
  return textura(c, { repetir: true, aniso: 4 });
}
function texturaRotulo(texto, w, h, { fondo = COL.rojo, color = "#fff", tam = 0.66, sep = "" } = {}) {
  const [c, g] = lienzo(w, h);
  g.fillStyle = fondo; g.fillRect(0, 0, w, h);
  g.fillStyle = color; g.textBaseline = "middle"; g.font = `900 ${Math.round(h * tam)}px ${FUENTE}`;
  if (sep) { // texto que se repite a lo largo (vallas LED)
    let x = 0; const pieza = texto + sep;
    while (x < w) { g.fillText(pieza, x, h / 2 + h * 0.04); x += g.measureText(pieza).width; }
  } else { g.textAlign = "center"; const m = g.measureText(texto).width; const e = Math.min(1, w * 0.94 / m); g.save(); g.translate(w / 2, h / 2 + h * 0.04); g.scale(e, 1); g.fillText(texto, 0, 0); g.restore(); }
  return textura(c);
}
function mascaraTexto(texto, cols, filas, relleno = 0.84) {
  const [c, g] = lienzo(cols, filas);
  g.fillStyle = "#000"; g.fillRect(0, 0, cols, filas);
  g.font = `900 ${Math.floor(filas * relleno)}px ${FUENTE}`; g.textBaseline = "middle"; g.textAlign = "center";
  const e = Math.min(1.7, cols * 0.8 / g.measureText(texto).width);
  g.save(); g.translate(cols / 2, filas / 2 + 0.6); g.scale(e, 1); g.fillStyle = "#fff"; g.fillText(texto, 0, 0); g.restore();
  const d = g.getImageData(0, 0, cols, filas).data;
  return (col, filaArriba) => d[(filaArriba * cols + col) * 4] > 118;
}
function texturaFocos() {
  const [c, g] = lienzo(256, 160);
  g.fillStyle = "#2a2a30"; g.fillRect(0, 0, 256, 160);
  for (let f = 0; f < 4; f++) for (let k = 0; k < 6; k++) {
    const x = 24 + k * 41.6, y = 22 + f * 39;
    const gr = g.createRadialGradient(x, y, 2, x, y, 17); gr.addColorStop(0, "#ffffff"); gr.addColorStop(0.55, "#e9eef5"); gr.addColorStop(1, "#6b7079");
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, 16, 0, Math.PI * 2); g.fill();
  }
  return textura(c);
}
function texturaBrillo() {
  const [c, g] = lienzo(128, 128);
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, "rgba(255,250,235,1)"); gr.addColorStop(0.18, "rgba(255,244,220,.65)"); gr.addColorStop(0.5, "rgba(255,236,200,.14)"); gr.addColorStop(1, "rgba(255,236,200,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return textura(c);
}
function texturaMalla(paso = 16) {
  const [c, g] = lienzo(128, 128);
  g.strokeStyle = "rgba(235,235,235,.95)"; g.lineWidth = 2;
  for (let i = -128; i < 256; i += paso) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 128, 128); g.stroke(); g.beginPath(); g.moveTo(i + 128, 0); g.lineTo(i, 128); g.stroke(); }
  return textura(c, { repetir: true });
}
function texturaPantalla(escudo) {
  const W = 1200, H = 450;
  const [c, g] = lienzo(W, H);
  const fondo = g.createLinearGradient(0, 0, W, H); fondo.addColorStop(0, "#0b0b0d"); fondo.addColorStop(1, "#24070a");
  g.fillStyle = fondo; g.fillRect(0, 0, W, H);
  g.save(); g.translate(W - 230, 0); g.transform(1, 0, -0.27, 1, 0, 0);
  g.fillStyle = "#f4f1ec"; g.fillRect(60, 0, 300, H); g.fillStyle = "#e0161f"; g.fillRect(10, 0, 34, H); g.fillStyle = "#7a0a10"; g.fillRect(-12, 0, 10, H);
  g.restore();
  if (escudo) { const h = 360, w = h * escudo.width / escudo.height; g.drawImage(escudo, 70, (H - h) / 2, w, h); }
  g.fillStyle = "#fff"; g.textBaseline = "alphabetic";
  g.font = `900 150px ${FUENTE}`; g.fillText("LA OFICINA", 300, 208);
  g.fillStyle = "#e0161f"; g.font = `800 92px ${FUENTE}`; g.fillText("FÚTBOL CLUB", 304, 310);
  g.fillStyle = "#a39d96"; g.font = `700 40px ${FUENTE}`; g.fillText("CAMPUS LA OFICINA  ·  YURIMAGUAS", 306, 378);
  // retícula de píxeles LED
  g.fillStyle = "rgba(0,0,0,.22)";
  for (let y = 0; y < H; y += 5) g.fillRect(0, y, W, 1.4);
  return textura(c);
}

/* ---------------- montaje ---------------- */
export async function montar(host) {
  const lienzoHost = host.querySelector(".estadio-lienzo");
  const carga = host.querySelector(".estadio-carga");
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  } catch (e) {
    host.classList.add("sin-3d");
    if (carga) carga.innerHTML = "<p>Tu navegador no puede mostrar la maqueta 3D. Prueba desde Chrome o Safari actualizados.</p>";
    return null;
  }
  await Promise.race([document.fonts ? document.fonts.load(`900 64px "Big Shoulders Display"`) : null, esperar(2500)]);
  const escudo = await cargarImagen(new URL("../assets/escudo-claro.png", import.meta.url).href);

  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, tactil ? 1.6 : 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  lienzoHost.appendChild(renderer.domElement);

  const escena = new THREE.Scene();
  const camara = new THREE.PerspectiveCamera(42, 1, 1, 3200);
  const rnd = azar(20220917);

  /* ----- cielo, niebla y estrellas ----- */
  const cieloGeo = new THREE.SphereGeometry(1500, 32, 16);
  const cieloCol = new Float32Array(cieloGeo.attributes.position.count * 3);
  cieloGeo.setAttribute("color", new THREE.BufferAttribute(cieloCol, 3));
  const cielo = new THREE.Mesh(cieloGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
  escena.add(cielo);
  const pintarCielo = (arriba, horizonte) => {
    const p = cieloGeo.attributes.position, a = new THREE.Color(arriba), h = new THREE.Color(horizonte), t = new THREE.Color();
    for (let i = 0; i < p.count; i++) { const k = Math.max(0, p.getY(i) / 1500); t.copy(h).lerp(a, Math.pow(k, 0.55)); cieloCol.set([t.r, t.g, t.b], i * 3); }
    cieloGeo.attributes.color.needsUpdate = true;
  };
  escena.fog = new THREE.Fog(0xdfe8ee, 380, 1450);
  const estrellasGeo = new THREE.BufferGeometry();
  const ep = [];
  for (let i = 0; i < 900; i++) { const th = rnd() * Math.PI * 2, ph = Math.acos(0.08 + rnd() * 0.92); ep.push(1400 * Math.sin(ph) * Math.cos(th), 1400 * Math.cos(ph), 1400 * Math.sin(ph) * Math.sin(th)); }
  estrellasGeo.setAttribute("position", new THREE.Float32BufferAttribute(ep, 3));
  const estrellas = new THREE.Points(estrellasGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
  escena.add(estrellas);

  /* ----- luces ----- */
  const hemi = new THREE.HemisphereLight(0xcfe3ff, 0x4a5a32, 1.0);
  escena.add(hemi);
  const sol = new THREE.DirectionalLight(0xfff1dc, 2.6);
  sol.position.set(140, 210, 95);
  sol.castShadow = true;
  sol.shadow.mapSize.set(tactil ? 1024 : 2048, tactil ? 1024 : 2048);
  Object.assign(sol.shadow.camera, { left: -165, right: 165, top: 125, bottom: -125, near: 40, far: 560 });
  sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.6;
  sol.target.position.set(-25, 0, 0);
  escena.add(sol, sol.target);

  /* ----- suelo, explanadas y caminos ----- */
  const suelo = malla(new THREE.CircleGeometry(1500, 72), std(0xffffff, { map: texturaRuido("#5d8b3d", ["#4b7a31", "#6f9a47", "#557f37", "#7aa14d"]) }), { sombra: false });
  suelo.material.map.repeat.set(90, 90);
  suelo.rotation.x = -Math.PI / 2;
  escena.add(suelo);
  const concreto = std(0xffffff, { map: texturaRuido("#c9c4bb", ["#b9b3a9", "#d8d3cb", "#aea89e"], 256, 9) });
  concreto.map.repeat.set(14, 12);
  const explanada = (x0, x1, z0, z1, r, y = 0.03) => {
    const s = new THREE.Shape(), w = x1 - x0, h = z1 - z0;
    s.moveTo(x0 + r, z0); s.lineTo(x1 - r, z0); s.quadraticCurveTo(x1, z0, x1, z0 + r); s.lineTo(x1, z1 - r); s.quadraticCurveTo(x1, z1, x1 - r, z1);
    s.lineTo(x0 + r, z1); s.quadraticCurveTo(x0, z1, x0, z1 - r); s.lineTo(x0, z0 + r); s.quadraticCurveTo(x0, z0, x0 + r, z0);
    const g = new THREE.ShapeGeometry(s, 6); g.rotateX(Math.PI / 2);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 12, uv.getY(i) / 12);
    const m = malla(g, concreto, { sombra: false }); m.position.y = y; m.material.side = THREE.DoubleSide;
    escena.add(m); return m;
  };
  explanada(-86, 86, -70, 70, 18);
  explanada(-146, -96, -58, 52, 10);
  explanada(-100, -84, -6, 6, 0, 0.035);
  // césped que rodea la cancha principal
  const anillo = malla(new THREE.PlaneGeometry(123, 84), std(0x3c8737), { sombra: false });
  anillo.rotation.x = -Math.PI / 2; anillo.position.y = 0.07; escena.add(anillo);
  const cancha = malla(new THREE.PlaneGeometry(105, 68), std(0xffffff, { map: texturaCancha(105, 68), roughness: 0.95 }), { sombra: false });
  cancha.rotation.x = -Math.PI / 2; cancha.position.y = 0.11; escena.add(cancha);

  /* ----- tribunas ----- */
  const matConcreto = std(0xbdb7ae, { roughness: 0.92 });
  const matOscuro = std(0x2b2b31, { roughness: 0.6, metalness: 0.3 });
  const matRojo = std(0xc8141c, { roughness: 0.55 });
  const matBlanco = std(0xf1eee8, { roughness: 0.5, metalness: 0.15 });
  const asientos = []; // [matrix, color]
  const cBlanco = new THREE.Color(COL.blanco), cRojo = new THREE.Color(COL.rojo), cNegro = new THREE.Color(COL.negro);
  const nocturnos = { emisivos: [], brillos: [], focos: [], ventanas: [] };

  function tribuna({ largo, filas, prof = 0.85, alto = 0.42, base = 1.15, x = 0, z = 0, rot = 0, patron, conTecho = false, rotulo = "" }) {
    const g = new THREE.Group();
    g.position.set(x, 0, z); g.rotation.y = rot;
    // escalonado de concreto
    const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(0, base);
    for (let r = 0; r < filas; r++) { s.lineTo(r * prof, base + (r + 1) * alto); s.lineTo((r + 1) * prof, base + (r + 1) * alto); }
    const atras = filas * prof, cima = base + filas * alto;
    s.lineTo(atras, cima + 1.1); s.lineTo(atras + 0.35, cima + 1.1); s.lineTo(atras + 0.35, 0); s.lineTo(0, 0);
    const geo = new THREE.ExtrudeGeometry(s, { depth: largo, bevelEnabled: false });
    geo.rotateY(-Math.PI / 2); geo.translate(largo / 2, 0, 0);
    g.add(malla(geo, matConcreto));
    // franja roja en la fachada y muro frontal
    const franja = malla(new THREE.BoxGeometry(largo, 1.3, 0.2), matRojo); franja.position.set(0, cima + 0.2, atras + 0.46); g.add(franja);
    const muro = malla(new THREE.BoxGeometry(largo, 0.25, 0.25), matBlanco); muro.position.set(0, base + 0.12, -0.05); g.add(muro);
    // butacas: una por posición, el color dibuja el texto o el patrón
    g.updateMatrixWorld(true);
    const paso = 0.55, cols = Math.floor(largo / paso);
    const m = new THREE.Matrix4();
    for (let r = 0; r < filas; r++) for (let c = 0; c < cols; c++) {
      if (c % 26 === 13) continue; // pasillos
      const lx = largo / 2 - (c + 0.5) * paso;
      m.makeTranslation(lx, base + (r + 1) * alto + 0.02, r * prof + prof * 0.52);
      asientos.push([new THREE.Matrix4().multiplyMatrices(g.matrixWorld, m), patron(c, filas - 1 - r, cols, filas)]);
    }
    if (conTecho) {
      const zf = 2.4, zb = atras + 1.6, yf = 17.5, yb = 15.6;
      const lz = zb - zf, ang = Math.atan2(yf - yb, lz);
      const losa = malla(new THREE.BoxGeometry(largo + 4, 0.45, Math.hypot(lz, yf - yb)), matBlanco);
      losa.position.set(0, (yf + yb) / 2, (zf + zb) / 2); losa.rotation.x = ang; g.add(losa);
      const fascia = malla(new THREE.BoxGeometry(largo + 4.2, 2.0, 0.5), matRojo); fascia.position.set(0, yf - 0.55, zf - 0.05); g.add(fascia);
      if (rotulo) {
        const cartel = new THREE.Mesh(new THREE.PlaneGeometry(largo * 0.8, 1.7), new THREE.MeshStandardMaterial({ map: texturaRotulo(rotulo, 2400, 102), roughness: 0.6 }));
        cartel.position.set(0, yf - 0.55, zf - 0.31); cartel.rotation.y = Math.PI; g.add(cartel);
      }
      const tira = new THREE.Mesh(new THREE.BoxGeometry(largo, 0.14, 0.35), new THREE.MeshStandardMaterial({ color: 0x222226, emissive: 0xfff3dd, emissiveIntensity: 0 }));
      tira.position.set(0, yf - 1.65, zf + 0.8); g.add(tira); nocturnos.emisivos.push([tira.material, 0, 2.2]);
      for (let px = -largo / 2 + 4; px <= largo / 2 - 4 + 0.01; px += (largo - 8) / 6) {
        const col = malla(new THREE.CylinderGeometry(0.38, 0.45, yb + 6, 8), matBlanco); col.position.set(px, (yb + 6) / 2, zb - 0.7); g.add(col);
        g.add(cilindroEntre(new THREE.Vector3(px, yb + 6, zb - 0.7), new THREE.Vector3(px, yf + 0.2, zf + 1.2), 0.09, matOscuro));
        g.add(cilindroEntre(new THREE.Vector3(px, yb + 6, zb - 0.7), new THREE.Vector3(px, yb + 0.1, zb + 2.5), 0.09, matOscuro));
      }
    }
    escena.add(g);
    return { g, atras, cima };
  }
  const conTexto = (texto, base, letra) => (c, fa, cols, filas) => { const f = (conTexto.cache[texto + cols + filas] ||= mascaraTexto(texto, cols, filas)); return f(c, fa) ? letra : base; };
  conTexto.cache = {};
  const diagonal = (c, fa) => { const k = (c + fa * 1.05) % 30; return k < 5 ? cBlanco : k < 7 ? cNegro : cRojo; };

  tribuna({ largo: 112, filas: 18, z: -40, rot: Math.PI, patron: conTexto("LA OFICINA", cRojo, cBlanco), conTecho: true, rotulo: "LA OFICINA FÚTBOL CLUB  ·  ¡SOMOS LA OFICINA DEL FÚTBOL!" });
  tribuna({ largo: 112, filas: 18, z: 40, rot: 0, patron: diagonal, conTecho: true, rotulo: "DEPORTE  ·  RESPETO  ·  TRABAJO EN EQUIPO" });
  tribuna({ largo: 72, filas: 12, x: 59.5, rot: Math.PI / 2, patron: conTexto("YURIMAGUAS", cNegro, cBlanco) });
  const oeste = tribuna({ largo: 72, filas: 12, x: -59.5, rot: -Math.PI / 2, patron: conTexto("DESDE 2022", cNegro, cRojo) });

  // butacas: asiento + respaldo en una sola geometría instanciada
  const geoAsiento = unir([new THREE.BoxGeometry(0.46, 0.12, 0.42).translate(0, 0.32, 0), new THREE.BoxGeometry(0.46, 0.5, 0.08).translate(0, 0.55, 0.2)]);
  const butacas = new THREE.InstancedMesh(geoAsiento, new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.05 }), asientos.length);
  asientos.forEach(([mat, col], i) => { butacas.setMatrixAt(i, mat); butacas.setColorAt(i, col); });
  butacas.castShadow = !tactil; butacas.receiveShadow = true;
  escena.add(butacas);

  /* ----- pantalla gigante sobre la tribuna oeste ----- */
  {
    const g = new THREE.Group(); g.position.copy(oeste.g.position); g.rotation.y = oeste.g.rotation.y;
    const yC = oeste.cima + 1.2 + 5.2, zC = oeste.atras - 1.2;
    const marco = malla(new THREE.BoxGeometry(26, 10.4, 1.1), matOscuro); marco.position.set(0, yC, zC + 0.5); g.add(marco);
    const pantalla = new THREE.Mesh(new THREE.PlaneGeometry(24.6, 9.2), new THREE.MeshBasicMaterial({ map: texturaPantalla(escudo), toneMapped: false }));
    pantalla.position.set(0, yC, zC - 0.07); pantalla.rotation.y = Math.PI; g.add(pantalla);
    const hp = yC - 5.2 - oeste.cima + 0.2;
    [-8, 8].forEach(px => { const pata = malla(new THREE.BoxGeometry(0.8, hp, 0.8), matOscuro); pata.position.set(px, oeste.cima + hp / 2 - 0.1, zC + 0.6); g.add(pata); });
    escena.add(g);
  }

  /* ----- vallas LED, arcos, banderines y bancas ----- */
  {
    const tex = texturaRotulo("LA OFICINA FC", 2048, 64, { fondo: "#0b0b0d", tam: 0.62, sep: "   ✦   " });
    tex.wrapS = THREE.RepeatWrapping;
    const matValla = new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.55, roughness: 0.4 });
    nocturnos.emisivos.push([matValla, 0.55, 1.5]);
    const valla = (largo, x, z, rot) => { const v = malla(new THREE.BoxGeometry(largo, 0.95, 0.18), [matOscuro, matOscuro, matOscuro, matOscuro, matValla, matValla]); v.position.set(x, 0.55, z); v.rotation.y = rot; escena.add(v); };
    valla(100, 0, 37.6, Math.PI); valla(38, -32, -37.6, 0); valla(38, 32, -37.6, 0);
    valla(30, 57, -17, -Math.PI / 2); valla(30, 57, 17, -Math.PI / 2); valla(30, -57, -17, Math.PI / 2); valla(30, -57, 17, Math.PI / 2);

    const matPoste = std(0xffffff, { roughness: 0.3 });
    const matRed = new THREE.MeshStandardMaterial({ map: texturaMalla(12), transparent: true, alphaTest: 0.25, side: THREE.DoubleSide, roughness: 0.9, color: 0xffffff });
    matRed.map.repeat.set(4, 2);
    const matInvisible = new THREE.MeshBasicMaterial({ visible: false });
    [-1, 1].forEach(s => {
      const x = s * 52.5, g = new THREE.Group();
      const poste = h => malla(new THREE.CylinderGeometry(0.07, 0.07, h, 10), matPoste);
      [-3.66, 3.66].forEach(z => { const p = poste(2.44); p.position.set(x, 1.22 + 0.1, z); g.add(p); });
      const trav = poste(7.32); trav.rotation.x = Math.PI / 2; trav.position.set(x, 2.44 + 0.1, 0); g.add(trav);
      const caras = [matRed, matRed, matRed, matInvisible, matRed, matRed]; caras[s > 0 ? 1 : 0] = matInvisible; // sin cara en la boca del arco ni en el suelo
      const red = new THREE.Mesh(new THREE.BoxGeometry(2, 2.44, 7.32), caras); red.position.set(x + s * 1.0, 1.32, 0); g.add(red);
      escena.add(g);
    });
    [[-52.5, -34], [52.5, -34], [52.5, 34], [-52.5, 34]].forEach(([x, z]) => {
      const p = malla(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 6), matPoste); p.position.set(x, 0.9, z); escena.add(p);
      const b = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.35), new THREE.MeshStandardMaterial({ color: 0xe0161f, side: THREE.DoubleSide })); b.position.set(x + 0.25, 1.5, z); escena.add(b);
    });
    const matVidrio = new THREE.MeshStandardMaterial({ color: 0xbfd6e6, transparent: true, opacity: 0.35, roughness: 0.1, metalness: 0.2 });
    [-9, 9].forEach(x => {
      const base = malla(new THREE.BoxGeometry(8, 0.5, 1.8), matOscuro); base.position.set(x, 0.35, -36.8); escena.add(base);
      const fondo = malla(new THREE.BoxGeometry(8, 1.9, 0.12), matRojo); fondo.position.set(x, 1.05, -37.7); escena.add(fondo);
      const techo = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.08, 2.1), matVidrio); techo.position.set(x, 2.05, -36.75); techo.rotation.x = -0.12; escena.add(techo);
    });
  }

  /* ----- torres de iluminación ----- */
  const texFocos = texturaFocos(), texBrillo = texturaBrillo();
  const torre = (x, z, alto = 36) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); escena.add(g);
    const mastil = malla(new THREE.CylinderGeometry(0.45, 1.0, alto, 10), matBlanco); mastil.position.y = alto / 2; g.add(mastil);
    const cab = new THREE.Group(); cab.position.y = alto + 1.5; g.add(cab);
    const marco = malla(new THREE.BoxGeometry(8.6, 5.6, 0.8), matOscuro); cab.add(marco);
    const matFocos = new THREE.MeshStandardMaterial({ map: texFocos, emissive: 0xffffff, emissiveMap: texFocos, emissiveIntensity: 0.12, roughness: 0.4 });
    const caraFocos = new THREE.Mesh(new THREE.PlaneGeometry(8.1, 5.1), matFocos); caraFocos.position.z = 0.42; cab.add(caraFocos);
    nocturnos.emisivos.push([matFocos, 0.12, 3.4]);
    g.updateMatrixWorld(true);
    cab.lookAt(new THREE.Vector3(x * 0.15, 0, z * 0.15));
    const brillo = new THREE.Sprite(new THREE.SpriteMaterial({ map: texBrillo, blending: THREE.AdditiveBlending, transparent: true, opacity: 0, depthWrite: false, fog: false }));
    brillo.scale.set(34, 34, 1); brillo.position.set(0, 0, 1.6); cab.add(brillo); nocturnos.brillos.push([brillo.material, 0.95]);
    cab.updateMatrixWorld(true);
    const foco = new THREE.SpotLight(0xfff3dd, 0, 0, 0.62, 0.7, 0);
    foco.position.setFromMatrixPosition(cab.matrixWorld);
    foco.target.position.set(x * 0.22, 0, z * 0.22);
    escena.add(foco, foco.target); nocturnos.focos.push([foco, 2.6]);
  };
  [[-67, -52], [67, -52], [67, 52], [-67, 52]].forEach(([x, z]) => torre(x, z));

  /* ----- cancha sintética 6 vs 6 ----- */
  const CX = -121, CZ = -26;
  {
    const geo = new THREE.PlaneGeometry(42, 26); geo.rotateX(-Math.PI / 2); geo.rotateY(Math.PI / 2);
    const sint = malla(geo, std(0xffffff, { map: texturaCancha(42, 26, { ppm: 24, franjas: 10, k: 0.42, c1: "#2f9a52", c2: "#2a8b4a" }), roughness: 0.8 }), { sombra: false });
    sint.position.set(CX, 0.08, CZ); escena.add(sint);
    const borde = malla(new THREE.PlaneGeometry(32, 48), std(0xa52a2a, { roughness: 0.9 }), { sombra: false });
    borde.rotation.x = -Math.PI / 2; borde.position.set(CX, 0.05, CZ); escena.add(borde);
    const texMalla = texturaMalla(10);
    const matCerco = new THREE.MeshStandardMaterial({ map: texMalla, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, color: 0xdedede, metalness: 0.4, roughness: 0.5 });
    const cerco = (largo, x, z, rot) => {
      const t = texMalla.clone(); t.repeat.set(largo / 2.2, 2.4); t.needsUpdate = true;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(largo, 5), matCerco.clone()); m.material.map = t;
      m.position.set(x, 2.55, z); m.rotation.y = rot; escena.add(m);
    };
    cerco(48, CX - 16, CZ, Math.PI / 2); cerco(48, CX + 16, CZ, Math.PI / 2); cerco(32, CX, CZ - 24, 0); cerco(32, CX, CZ + 24, 0);
    [[-16, -24], [16, -24], [16, 24], [-16, 24]].forEach(([dx, dz]) => {
      const p = malla(new THREE.CylinderGeometry(0.16, 0.2, 13, 8), matOscuro); p.position.set(CX + dx, 6.5, CZ + dz); escena.add(p);
      const cab = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.4, 1.0), new THREE.MeshStandardMaterial({ color: 0x303036, emissive: 0xfff3dd, emissiveIntensity: 0 }));
      cab.position.set(CX + dx * 0.92, 13, CZ + dz * 0.92); escena.add(cab); nocturnos.emisivos.push([cab.material, 0, 3]);
      const br = new THREE.Sprite(new THREE.SpriteMaterial({ map: texBrillo, blending: THREE.AdditiveBlending, transparent: true, opacity: 0, depthWrite: false, fog: false }));
      br.scale.set(9, 9, 1); br.position.copy(cab.position); escena.add(br); nocturnos.brillos.push([br.material, 0.85]);
    });
    [[-1, 0], [1, 0]].forEach(([s]) => {
      const z = CZ + s * 21, g = new THREE.Group();
      const p = h => malla(new THREE.CylinderGeometry(0.06, 0.06, h, 8), std(0xffffff));
      [-2.5, 2.5].forEach(dx => { const q = p(2); q.position.set(CX + dx, 1.08, z); g.add(q); });
      const tv = p(5); tv.rotation.z = Math.PI / 2; tv.position.set(CX, 2.06, z); g.add(tv);
      escena.add(g);
    });
    const foco = new THREE.SpotLight(0xfff3dd, 0, 0, 0.75, 0.6, 0);
    foco.position.set(CX, 34, CZ); foco.target.position.set(CX, 0, CZ);
    escena.add(foco, foco.target); nocturnos.focos.push([foco, 1.6]);
  }

  /* ----- sede del club ----- */
  const SX = -121, SZ = 30;
  {
    const g = new THREE.Group(); g.position.set(SX, 0, SZ); escena.add(g);
    const matVid = new THREE.MeshStandardMaterial({ color: 0x1d2a33, roughness: 0.12, metalness: 0.7, emissive: 0xffc77a, emissiveIntensity: 0 });
    nocturnos.emisivos.push([matVid, 0, 0.9]);
    const pb = malla(new THREE.BoxGeometry(14, 3.8, 26), matVid); pb.position.set(0, 1.9, 0); g.add(pb);
    const losa1 = malla(new THREE.BoxGeometry(17, 0.45, 30), matBlanco); losa1.position.set(1.4, 4.0, 0); g.add(losa1);
    const p2 = malla(new THREE.BoxGeometry(16, 3.6, 29), matBlanco); p2.position.set(1.4, 6.0, 0); g.add(p2);
    const banda = malla(new THREE.BoxGeometry(0.2, 1.4, 26), matVid); banda.position.set(9.45, 5.4, 0); g.add(banda);
    const techo = malla(new THREE.BoxGeometry(17.5, 0.5, 30.5), matOscuro); techo.position.set(1.4, 8.05, 0); g.add(techo);
    const aleta = malla(new THREE.BoxGeometry(1.6, 9.6, 3.2), matRojo); aleta.position.set(9.2, 4.8, -14.2); g.add(aleta);
    const cartel = new THREE.Mesh(new THREE.PlaneGeometry(13, 1.2), new THREE.MeshStandardMaterial({ map: texturaRotulo("LA OFICINA FC  ·  SEDE", 1400, 160, { fondo: "#f1eee8", color: "#c8141c", tam: 0.7 }), roughness: 0.6 }));
    cartel.position.set(9.6, 7.0, 3); cartel.rotation.y = Math.PI / 2; g.add(cartel);
    for (let i = 0; i < 3; i++) { // astas con banderas del club
      const z = -9 + i * 3;
      const asta = malla(new THREE.CylinderGeometry(0.07, 0.07, 10, 6), matBlanco); asta.position.set(16, 5, z - 6); g.add(asta);
      const band = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.6), new THREE.MeshStandardMaterial({ color: i === 1 ? 0xf4f1ec : 0xe0161f, side: THREE.DoubleSide })); band.position.set(16, 9, z - 6 + 1.35); band.rotation.y = Math.PI / 2; g.add(band);
    }
  }

  /* ----- vegetación amazónica (instanciada) ----- */
  {
    const arboles = [], palmeras = [];
    const libre = (x, z) => !(Math.abs(x) < 96 && Math.abs(z) < 80) && !(x < -88 && x > -156 && z > -68 && z < 62);
    let n = 0;
    while (arboles.length < 210 && n++ < 5000) {
      const a = rnd() * Math.PI * 2, r = 100 + Math.pow(rnd(), 0.8) * 320, x = Math.cos(a) * r - 20, z = Math.sin(a) * r;
      if (libre(x, z)) (rnd() < 0.22 ? palmeras : arboles).push([x, z, 0.75 + rnd() * 0.9, rnd() * Math.PI * 2]);
    }
    for (let x = -78; x <= 78; x += 19.5) { palmeras.push([x, 76, 1, rnd() * 6]); palmeras.push([x, -76, 1, rnd() * 6]); }
    for (let x = -96; x >= -150; x -= 13) { palmeras.push([x, 62, 0.95, rnd() * 6]); }
    [-1, 1].forEach(s => { palmeras.push([-91, s * 10, 1.05, 1]); palmeras.push([-97, s * 10, 0.95, 2]); });

    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), e = new THREE.Vector3();
    const troncoGeo = new THREE.CylinderGeometry(0.28, 0.42, 3.4, 6).translate(0, 1.7, 0);
    const copaGeo = new THREE.IcosahedronGeometry(2.9, 0);
    const troncos = new THREE.InstancedMesh(troncoGeo, std(0x6b4a32), arboles.length);
    const copas = new THREE.InstancedMesh(copaGeo, new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.9 }), arboles.length * 2);
    const verdes = ["#2f6b2a", "#3d7d33", "#2a5e2c", "#4b8a3a", "#356f2e"].map(c => new THREE.Color(c));
    arboles.forEach(([x, z, s, a], i) => {
      m4.compose(v.set(x, 0, z), q.setFromAxisAngle(e.set(0, 1, 0), a), new THREE.Vector3(s, s, s)); troncos.setMatrixAt(i, m4);
      for (let k = 0; k < 2; k++) {
        const ss = s * (k ? 0.75 : 1.05);
        m4.compose(v.set(x + (k ? 1.4 * s : 0), (3.4 + 2.2) * s + k * 1.6 * s, z + (k ? -0.8 * s : 0)), q.setFromAxisAngle(e.set(0, 1, 0), a + k), new THREE.Vector3(ss * 1.15, ss * 0.85, ss * 1.15));
        copas.setMatrixAt(i * 2 + k, m4); copas.setColorAt(i * 2 + k, verdes[Math.floor(rnd() * verdes.length)]);
      }
    });
    troncos.castShadow = copas.castShadow = true;
    escena.add(troncos, copas);

    const ptGeo = new THREE.CylinderGeometry(0.17, 0.3, 9, 6).translate(0, 4.5, 0);
    const hojaGeo = new THREE.ConeGeometry(0.55, 5.4, 4).translate(0, 2.7, 0).scale(1, 1, 0.25);
    const HOJAS = 8;
    const pTroncos = new THREE.InstancedMesh(ptGeo, std(0x8a6a4a), palmeras.length);
    const hojas = new THREE.InstancedMesh(hojaGeo, new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.85, side: THREE.DoubleSide }), palmeras.length * HOJAS);
    const base = new THREE.Matrix4(), local = new THREE.Matrix4(), rotY = new THREE.Matrix4(), rotZ = new THREE.Matrix4(), sub = new THREE.Matrix4();
    palmeras.forEach(([x, z, s, a], i) => {
      base.compose(v.set(x, 0, z), q.setFromAxisAngle(e.set(0, 1, 0), a), new THREE.Vector3(s, s, s)); pTroncos.setMatrixAt(i, base);
      for (let k = 0; k < HOJAS; k++) {
        sub.makeTranslation(0, 9, 0); rotY.makeRotationY(k * Math.PI * 2 / HOJAS); rotZ.makeRotationZ(-(1.15 + (k % 2) * 0.35));
        local.multiplyMatrices(sub, rotY).multiply(rotZ);
        hojas.setMatrixAt(i * HOJAS + k, new THREE.Matrix4().multiplyMatrices(base, local));
        hojas.setColorAt(i * HOJAS + k, verdes[(k + i) % verdes.length]);
      }
    });
    pTroncos.castShadow = hojas.castShadow = true;
    escena.add(pTroncos, hojas);
  }

  /* ---------------- cámara y controles ---------------- */
  const ctrl = { target: new THREE.Vector3(-18, 0, 0), r: 230, th: 0.55, ph: 1.08 };
  const VISTAS = {
    aerea: { pos: [78, 82, 158], target: [-18, 0, 0], orbita: true, lejos: true },
    tribuna: { pos: [10, 9.5, -51], target: [0, 1, 6] },
    cancha: { pos: [24, 1.8, 19], target: [52.5, 1.6, 0] },
    sede: { pos: [-190, 46, -40], target: [-112, 0, 6], lejos: true }
  };
  const PINES = [
    { n: 1, t: "Tribuna principal techada", p: [0, 21, -50], vista: "tribuna" },
    { n: 2, t: "Pantalla gigante", p: [-66, 19, 0], vista: { pos: [-10, 14, 30], target: [-64, 11, 0] } },
    { n: 3, t: "Torres de iluminación", p: [67, 41, 52], vista: { pos: [30, 20, 18], target: [67, 30, 52] } },
    { n: 4, t: "Cancha sintética 6 vs 6", p: [CX, 7, CZ], vista: { pos: [-82, 26, -60], target: [CX, 0, CZ] } },
    { n: 5, t: "Sede del club", p: [SX, 12, SZ], vista: { pos: [-80, 14, 44], target: [SX, 4, SZ] } }
  ];
  const aplicarCamara = () => {
    camara.position.setFromSpherical(new THREE.Spherical(ctrl.r, ctrl.ph, ctrl.th)).add(ctrl.target);
    if (camara.position.y < 1.3) camara.position.y = 1.3;
    camara.lookAt(ctrl.target);
  };
  const desde = (pos, target) => {
    ctrl.target.copy(target);
    const sp = new THREE.Spherical().setFromVector3(new THREE.Vector3().subVectors(pos, target));
    ctrl.r = sp.radius; ctrl.ph = sp.phi; ctrl.th = sp.theta;
  };
  // en pantallas angostas (celular en vertical) las vistas abiertas se alejan para que entre el estadio
  const posDe = d => { const t = new THREE.Vector3(...d.target), p = new THREE.Vector3(...d.pos); const f = d.lejos ? (camara.aspect < 0.8 ? 1.75 : camara.aspect < 1.25 ? 1.3 : 1) : 1; return p.sub(t).multiplyScalar(f).add(t); };
  let vuelo = null, orbita = true, ultimoToque = performance.now(), vel = 0;
  function volar(v, nombre) {
    const d = typeof v === "string" ? VISTAS[v] : v;
    vuelo = { t0: performance.now(), dur: quieto ? 1 : 1500, p0: camara.position.clone(), t0v: ctrl.target.clone(), p1: posDe(d), t1: new THREE.Vector3(...d.target) };
    orbita = !!d.orbita;
    host.querySelectorAll("[data-vista]").forEach(b => b.classList.toggle("on", b.dataset.vista === nombre));
  }
  const suave = k => k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;

  const cv = renderer.domElement;
  const punteros = new Map();
  let pellizco = 0;
  cv.addEventListener("pointerdown", e => {
    cv.setPointerCapture(e.pointerId); punteros.set(e.pointerId, [e.clientX, e.clientY]);
    host.classList.add("activo"); vuelo = null; ultimoToque = performance.now(); vel = 0;
    if (punteros.size === 2) { const [a, b] = [...punteros.values()]; pellizco = Math.hypot(a[0] - b[0], a[1] - b[1]); }
  });
  cv.addEventListener("pointermove", e => {
    if (!punteros.has(e.pointerId)) return;
    const [px, py] = punteros.get(e.pointerId); punteros.set(e.pointerId, [e.clientX, e.clientY]);
    ultimoToque = performance.now();
    if (punteros.size === 1) {
      const dx = e.clientX - px, dy = e.clientY - py;
      ctrl.th -= dx * 0.0062; vel = -dx * 0.0062;
      if (e.pointerType === "mouse" || host.classList.contains("completa")) ctrl.ph = Math.min(1.5, Math.max(0.12, ctrl.ph - dy * 0.005));
    } else if (punteros.size === 2) {
      const [a, b] = [...punteros.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pellizco) ctrl.r = Math.min(460, Math.max(6, ctrl.r * pellizco / d)); pellizco = d;
    }
  });
  const soltar = e => { punteros.delete(e.pointerId); if (punteros.size < 2) pellizco = 0; };
  cv.addEventListener("pointerup", soltar); cv.addEventListener("pointercancel", soltar);
  cv.addEventListener("pointerleave", e => { if (e.pointerType === "mouse") host.classList.remove("activo"); });
  cv.addEventListener("wheel", e => {
    if (!host.classList.contains("activo") && !host.classList.contains("completa")) return; // sin clic previo, la rueda sigue moviendo la página
    e.preventDefault(); vuelo = null; ultimoToque = performance.now();
    ctrl.r = Math.min(460, Math.max(6, ctrl.r * (1 + Math.sign(e.deltaY) * 0.1)));
  }, { passive: false });

  host.addEventListener("click", e => {
    const b = e.target.closest("[data-vista],[data-zoom],[data-hora],[data-completa],[data-pin]");
    if (!b) return;
    if (b.dataset.vista) volar(b.dataset.vista, b.dataset.vista);
    if (b.dataset.zoom) { vuelo = null; ultimoToque = performance.now(); ctrl.r = Math.min(460, Math.max(6, ctrl.r * (b.dataset.zoom === "+" ? 0.78 : 1.28))); }
    if (b.dataset.hora) ponerHora(b.dataset.hora === "noche");
    if (b.dataset.pin) { const p = PINES[+b.dataset.pin]; volar(typeof p.vista === "string" ? p.vista : p.vista, typeof p.vista === "string" ? p.vista : ""); }
    if (b.dataset.completa !== undefined) {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (host.requestFullscreen) host.requestFullscreen().catch(() => host.classList.toggle("completa"));
      else host.classList.toggle("completa");
    }
  });
  document.addEventListener("fullscreenchange", () => host.classList.toggle("completa", document.fullscreenElement === host));

  /* ----- pines con nombre ----- */
  const capaPines = host.querySelector(".estadio-pines");
  capaPines.innerHTML = PINES.map((p, i) => `<button class="pin" data-pin="${i}" aria-label="${p.t}"><b>${p.n}</b><span>${p.t}</span></button>`).join("");
  const botonesPin = [...capaPines.children];
  const v3 = new THREE.Vector3();
  function moverPines(w, h) {
    PINES.forEach((p, i) => {
      v3.set(...p.p).project(camara);
      const ok = v3.z < 1 && Math.abs(v3.x) < 1.05 && Math.abs(v3.y) < 1.05;
      botonesPin[i].style.transform = `translate(${((v3.x + 1) / 2 * w).toFixed(1)}px, ${((1 - v3.y) / 2 * h).toFixed(1)}px)`;
      botonesPin[i].classList.toggle("oculto", !ok);
    });
  }

  /* ----- día y noche ----- */
  const DIA = { arriba: "#5f9fe3", horizonte: "#e6edf1", niebla: 0xdfe8ee, hemiCielo: 0xcfe3ff, hemiSuelo: 0x4a5a32, hemi: 1.0, sol: 2.6, exp: 1.0 };
  const NOCHE = { arriba: "#03050c", horizonte: "#18213a", niebla: 0x101727, hemiCielo: 0x2b3a66, hemiSuelo: 0x0b0d12, hemi: 0.32, sol: 0.12, exp: 1.12 };
  let k = 0, kMeta = 0;
  const c1 = new THREE.Color(), c2 = new THREE.Color();
  const mezcla = (a, b, t) => c1.set(a).lerp(c2.set(b), t);
  function aplicarHora(t) {
    pintarCielo(mezcla(DIA.arriba, NOCHE.arriba, t).getStyle(), mezcla(DIA.horizonte, NOCHE.horizonte, t).getStyle());
    escena.fog.color.copy(mezcla(DIA.niebla, NOCHE.niebla, t));
    hemi.color.copy(mezcla(DIA.hemiCielo, NOCHE.hemiCielo, t)); hemi.groundColor.copy(mezcla(DIA.hemiSuelo, NOCHE.hemiSuelo, t));
    hemi.intensity = THREE.MathUtils.lerp(DIA.hemi, NOCHE.hemi, t);
    sol.intensity = THREE.MathUtils.lerp(DIA.sol, NOCHE.sol, t);
    sol.color.copy(mezcla(0xfff1dc, 0x9db4ff, t));
    renderer.toneMappingExposure = THREE.MathUtils.lerp(DIA.exp, NOCHE.exp, t);
    estrellas.material.opacity = Math.max(0, t * 1.2 - 0.2);
    const encendido = THREE.MathUtils.smoothstep(t, 0.25, 0.85);
    nocturnos.emisivos.forEach(([m, d, n]) => { m.emissiveIntensity = THREE.MathUtils.lerp(d, n, encendido); });
    nocturnos.brillos.forEach(([m, o]) => { m.opacity = o * encendido; });
    nocturnos.focos.forEach(([f, i]) => { f.intensity = i * encendido; });
  }
  function ponerHora(noche) {
    kMeta = noche ? 1 : 0;
    host.querySelectorAll("[data-hora]").forEach(b => b.classList.toggle("on", (b.dataset.hora === "noche") === noche));
  }
  const horaPeru = (new Date().getUTCHours() + 19) % 24;
  ponerHora(horaPeru >= 18 || horaPeru < 6);
  k = kMeta; aplicarHora(k);

  /* ----- tamaño, visibilidad y ciclo ----- */
  let ancho = 0, alto = 0;
  const medir = () => {
    const r = lienzoHost.getBoundingClientRect();
    ancho = Math.max(1, Math.round(r.width)); alto = Math.max(1, Math.round(r.height));
    renderer.setSize(ancho, alto, false); camara.aspect = ancho / alto;
    camara.fov = ancho < 640 ? 52 : 42; camara.updateProjectionMatrix();
  };
  medir();
  desde(posDe(VISTAS.aerea), new THREE.Vector3(...VISTAS.aerea.target));
  new ResizeObserver(medir).observe(lienzoHost);
  let visible = true;
  new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) pedir(); }, { rootMargin: "120px" }).observe(host);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) pedir(); });

  let pedido = false, tPrev = performance.now(), primero = true;
  function pedir() { if (!pedido) { pedido = true; requestAnimationFrame(cuadro); } }
  function cuadro(t) {
    pedido = false;
    if (!visible || document.hidden) return;
    const dt = Math.min(0.05, (t - tPrev) / 1000); tPrev = t;
    if (vuelo) {
      const a = Math.min(1, (t - vuelo.t0) / vuelo.dur), s = suave(a);
      camara.position.lerpVectors(vuelo.p0, vuelo.p1, s);
      ctrl.target.lerpVectors(vuelo.t0v, vuelo.t1, s);
      camara.lookAt(ctrl.target);
      if (a >= 1) { desde(vuelo.p1, vuelo.t1); vuelo = null; }
    } else {
      if (!punteros.size && Math.abs(vel) > 0.0001) { ctrl.th += vel; vel *= 0.92; }
      if (orbita && !quieto && !punteros.size && t - ultimoToque > 4500) ctrl.th += dt * 0.05;
      aplicarCamara();
    }
    if (Math.abs(k - kMeta) > 0.001) { k += (kMeta - k) * Math.min(1, dt * 3.2); if (Math.abs(k - kMeta) < 0.002) k = kMeta; aplicarHora(k); }
    renderer.render(escena, camara);
    moverPines(ancho, alto);
    if (primero) { primero = false; host.classList.add("listo"); }
    pedir();
  }
  pedir();
  return { volar, ponerHora };
}
