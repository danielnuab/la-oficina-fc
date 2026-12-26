/* =========================================================
   La Oficina FC — nube (Firebase: Authentication + Firestore)
   El panel sigue trabajando con LO.Store.data en memoria;
   este módulo lo llena desde la nube, escucha los cambios en
   tiempo real y sube solo lo que cambió. Funciona sin señal:
   los cambios quedan en el celular y se suben al volver.
   ========================================================= */
import { initializeApp, deleteApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut, createUserWithEmailAndPassword,
  updatePassword, reauthenticateWithCredential, EmailAuthProvider, setPersistence, inMemoryPersistence
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager, memoryLocalCache,
  doc, getDoc, onSnapshot, collection, query, orderBy, limit, writeBatch, updateDoc, setDoc, deleteDoc, deleteField, FieldPath, runTransaction, getDocFromServer, arrayUnion, arrayRemove, Bytes
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

// Configuración PÚBLICA de la app web (no es secreta: la seguridad la dan las reglas de Firestore)
const CONFIG = {
  apiKey: "AIzaSyA8DcmVm4qL7fsa94nID1uanaLHVMdbVgQ",
  authDomain: "la-oficina-fc.firebaseapp.com",
  projectId: "la-oficina-fc",
  storageBucket: "la-oficina-fc.firebasestorage.app",
  messagingSenderId: "992520613848",
  appId: "1:992520613848:web:eaa4a7468d0e42521dccad"
};
const DOMINIO_CUENTAS = "socios.laoficinafc.org.pe"; // correos internos, nadie los usa para escribir

const { U, Store } = LO;
const app = initializeApp(CONFIG);
const auth = getAuth(app);
let db;
try { db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) }); }
catch { db = initializeFirestore(app, { localCache: memoryLocalCache() }); }

/* ---------------- utilidades ---------------- */
const canon = v => {
  if (Array.isArray(v)) return "[" + v.map(canon).join(",") + "]";
  if (v && typeof v === "object") return "{" + Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => JSON.stringify(k) + ":" + canon(v[k])).join(",") + "}";
  return JSON.stringify(v === undefined ? null : v);
};
const limpio = v => JSON.parse(JSON.stringify(v ?? null));
// una edición hecha desde un equipo atrasado puede dejar dos versiones del mismo movimiento o
// noticia: vale la última agregada, y la próxima subida de un administrador quita la otra
const unicosPorId = lista => { const m = new Map(), sinId = []; (lista || []).forEach(x => { if (x && x.id != null) { m.delete(x.id); m.set(x.id, x); } else sinId.push(x); }); return [...sinId, ...m.values()]; };
const reemplazarEnSitio = (viejo, nuevo) => { Object.keys(viejo).forEach(k => { if (!(k in nuevo)) delete viejo[k]; }); Object.assign(viejo, nuevo); return viejo; };
const sufijo = () => Math.random().toString(36).slice(2, 8);
const esMapa = v => !!v && typeof v === "object" && !Array.isArray(v);
/* Los asociados viajan en club/datos como mapa por id ("socios"), para que cada cambio escriba solo
   sus campos: antes iban en una lista y un equipo con una copia vieja (sin señal, o con el panel
   abierto desde el día anterior) subía la lista entera y deshacía lo que otros habían guardado
   (así se perdió un asociado agregado y volvió un nombre ya corregido). La lista "asociados" se
   sigue escribiendo para las versiones anteriores de la página y da el orden. */
// el mapa vale solo con su marca (sociosV): si una versión anterior reescribió el documento entero,
// la marca desaparece, se vuelve a la lista y el próximo administrador que entra lo rehace
const conMapa = datos => !!datos && datos.sociosV === 1 && esMapa(datos.socios);
const sociosDe = datos => {
  if (!datos) return [];
  const lista = Array.isArray(datos.asociados) ? datos.asociados : [];
  if (!conMapa(datos)) return lista;
  const orden = new Map(lista.map((a, i) => [a.id, i]));
  return Object.entries(datos.socios).map(([id, a]) => ({ ...a, id: a.id || id }))
    .sort((a, b) => (orden.has(a.id) ? orden.get(a.id) : 1e6) - (orden.has(b.id) ? orden.get(b.id) : 1e6) || String(a.id).localeCompare(String(b.id)));
};
const normalUsuario = u => U.normal(u).replace(/\s+/g, "");

/* ---------------- estado ---------------- */
const N = LO.Nube = { listo: false, perfil: null, usuarioFb: null, enLinea: navigator.onLine };
const espejo = new Map();        // ruta → contenido canónico de lo último sabido en la nube
const partes = { datos: null, privado: null, jornadas: new Map(), rifas: new Map(), ventas: new Map(), perfiles: new Map(), solicitudes: new Map(), bitacora: [] };
let escuchas = [], pendientesBitacora = [], avisar = null;
// club/privado guarda la tesorería del club. SOLO se publica cuando el documento llegó del
// SERVIDOR: la copia en caché del dispositivo puede ser anterior a que existiera la tesorería,
// y republicarla la borra. Para mostrarla en pantalla la caché sí sirve.
let privadoServidor = false;
/* Lo que ve la web (publico/*) se arma con los datos de este equipo. Si este equipo todavía no habló
   con el servidor (sin señal, o la primera lectura salió de la copia guardada en el celular), esos
   datos pueden ser de hace días: el 21/12 un equipo con una copia del 12-14/12 republicó la web al
   entrar al panel y la dejó congelada en el 11/12 (sin las noticias nuevas ni la jornada del 18/12,
   con cumpleañeros viejos). Por eso publico/* se escribe SOLO cuando club/datos, jornadas, rifas y
   ventas ya llegaron del SERVIDOR en esta sesión; si se pierde la señal se deja de publicar, y al
   volver se republica con lo que hay en la nube. */
const FUENTES = ["club/datos", "jornadas", "rifas", "ventas"];
const delServidor = new Set();
let webAlDia = false, esperanAlDia = [];
function fuente(nombre, desdeCache) {
  if (desdeCache) { delServidor.delete(nombre); webAlDia = false; return; }
  delServidor.add(nombre);
  if (webAlDia || !FUENTES.every(f => delServidor.has(f))) return;
  if (subiendo) subir(); // primero lo pendiente de este equipo (sin tocar la web)
  ensamblar();           // Store.data con lo que llegó del servidor
  webAlDia = true;
  esperanAlDia.splice(0).forEach(f => { try { f(); } catch (e) { console.warn(e); } });
  if (N.listo && esAdmin()) N.guardar(); // republica la web con lo que hay en la nube
}
N.alDia = () => webAlDia;
N.cuandoAlDia = f => { if (webAlDia) f(); else esperanAlDia.push(f); };
// nada se sube mientras no se sepa qué hay en club/datos (salvo al arrancar una nube vacía)
let nubeNueva = false;

const esAdmin = () => !!N.perfil && N.perfil.rol === "admin";
const mapearPerfil = (uid, d) => ({ id: uid, usuario: d.usuario, rol: d.rol, asociadoId: d.asociadoId || null, debeCambiar: !!d.debeCambiar, creado: d.creado || "" });

/* ---------- de Store.data a documentos de la nube ---------- */
function construirDocs(d) {
  const docs = new Map();
  // celular y correo NO van en club/datos (lo leen todos los asociados): van en club/privado (solo administradores)
  const asociados = (d.asociados || []).map(a => { const { celular, correo, ...resto } = a; return resto; });
  const celulares = {}, correos = {};
  (d.asociados || []).forEach(a => { if (a.celular) celulares[a.id] = a.celular; if (a.correo) correos[a.id] = a.correo; });
  const datos = { v: d.v || 2, club: d.club, asociados, semillaVista: d.semillaVista || {}, noticias: d.noticias || [] };
  // el mapa se escribe recién cuando la nube ya lo tiene (lo crea migrarSocios con lo que hay en el servidor)
  if (conMapa(partes.datos)) { datos.socios = Object.fromEntries(asociados.map(a => [a.id, a])); datos.sociosV = 1; }
  docs.set("club/datos", limpio(datos));
  // solo administradores: celulares, correos y la tesorería del club
  if (privadoServidor) docs.set("club/privado", limpio({ celulares, correos, tesoreria: d.tesoreria || { movs: [] } }));
  // noticias del club (homenajes, comunicados): la ficha es publica, cada imagen va en su documento
  // g = fotos del álbum [{i, r (ancho/alto), t (hora)}] y gp = la foto que se usó de portada
  docs.set("publico/noticias", limpio({ lista: (d.noticias || []).map(n => ({ id: n.id, t: n.t, d: n.d || "", tipo: n.tipo || "comunicado", fecha: n.fecha, creado: n.creado || "",
    g: Array.isArray(n.g) && n.g.length ? n.g : undefined, gp: n.gp || undefined })) }));
  // cumples: activos con cumpleaños (sección Cumpleaños); plantel: TODOS los activos (sección Asociados activos),
  // solo nombre, apodo, dorsal y cargo: nunca celular, correo ni fecha
  docs.set("publico/web", limpio({ cumples: (d.asociados || []).filter(a => a.activo && a.cumple).map(a => ({ id: a.id, nombre: a.nombre, apodo: a.apodo || "", cumple: a.cumple, dorsal: a.dorsal || "", cargo: a.cargo || "" })),
    plantel: (d.asociados || []).filter(a => a.activo).map(a => ({ id: a.id, nombre: a.nombre, apodo: a.apodo || "", dorsal: a.dorsal || "", cargo: a.cargo || "" })) }));
  // lista de convocados de las últimas jornadas cerradas, para la web pública (solo nombre y dorsal)
  const cerradas = (d.jornadas || []).filter(j => j.cerrada).sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 6);
  docs.set("publico/convocados", limpio({ jornadas: cerradas.map(j => ({ id: j.id, fecha: j.fecha, tipo: j.tipo, foto: !!j.fotoPub,
    gente: LO.Asis.presentesDe(j).map(id => (d.asociados || []).find(a => a.id === id)).filter(Boolean).map(a => ({ nombre: a.nombre, dorsal: a.dorsal || "" })) })) }));
  (d.jornadas || []).forEach(j => docs.set("jornadas/" + j.id, limpio(j)));
  (d.rifas || []).forEach(r => {
    const { numeros, ...meta } = r;
    docs.set("rifas/" + r.id, limpio(meta));
    const porDueno = {};
    Object.entries(numeros || {}).forEach(([n, x]) => {
      const dueno = Object.entries(r.talonarios || {}).find(([, t]) => +n >= t.desde && +n <= t.hasta);
      const web = r.web && +n >= r.web.desde && +n <= r.web.hasta;
      const k = dueno ? dueno[0] : web ? "_web" : "_sin";
      (porDueno[k] ||= {})[n] = x;
    });
    Object.entries(porDueno).forEach(([k, nums]) => docs.set(`ventas/${r.id}__${k}`, limpio({ rifa: r.id, asociado: k.startsWith("_") ? null : k, numeros: nums })));
  });
  // la rifa que se vende en la página del sorteo: precio, premios y cuántos números web quedan
  const rw = (d.rifas || []).find(r => r.web && r.web.activa && !r.sorteo && r.estado !== "cancelada");
  if (rw) {
    let libres = 0;
    for (let n = rw.web.desde; n <= rw.web.hasta; n++) if (!(rw.numeros || {})[n]) libres++;
    const enRevision = (d.solicitudes || []).filter(s => s.rifa === rw.id && s.estado === "pendiente").reduce((t, s) => t + (+s.cantidad || 0), 0);
    docs.set("publico/sorteo", limpio({ activa: true, rifa: rw.id, titulo: rw.titulo, precio: rw.precio, fechaSorteo: rw.fechaSorteo,
      premios: (rw.premios || []).map(p => p.nombre), bloque: rw.web.hasta - rw.web.desde + 1, libres, disponibles: Math.max(0, libres - enRevision) }));
  } else docs.set("publico/sorteo", { activa: false });
  // rifas anunciadas en la web ("Próximo evento" y botón "Ver sorteo"): al cancelarlas, sortearlas o
  // eliminarlas en el panel, desaparecen de la página
  docs.set("publico/eventos", limpio({ lista: LO.Rifa ? LO.Rifa.eventosWeb(d.rifas || []) : [] }));
  return docs;
}
/* ---------- consulta por DNI (página del sorteo) ----------
   consultas/{huella del DNI} = { e: { "{rifa}_{número}": lo que ve el comprador } }. Se arma con lo
   último sabido en la nube (partes): antes y después de cada subida, y solo se escriben las entradas
   que cambiaron, en el MISMO lote que las ventas (o se guardan las dos cosas o ninguna). Cada número
   pertenece a un solo talonario, así que dos vendedores nunca escriben la misma entrada. */
function indiceConsultas() {
  const idx = new Map(); // DNI → Map(clave → entrada)
  if (!LO.Rifa || !LO.Rifa.entradaConsulta) return idx;
  const nombres = new Map(sociosDe(partes.datos).map(a => [a.id, a.nombre]));
  partes.ventas.forEach(v => {
    const r = partes.rifas.get(v.rifa);
    if (!r) return;
    Object.entries(v.numeros || {}).forEach(([n, x]) => {
      const dni = x && x.dni && U.dniNormal(x.dni);
      if (!dni || !U.dniValido(dni) || !x.s) return;
      if (!idx.has(dni)) idx.set(dni, new Map());
      idx.get(dni).set(`${r.id}_${n}`, LO.Rifa.entradaConsulta(r, +n, x, id => nombres.get(id)));
    });
  });
  return idx;
}
function opsConsultas(antes, despues) {
  const ops = [];
  new Set([...antes.keys(), ...despues.keys()]).forEach(dni => {
    const a = antes.get(dni) || new Map(), b = despues.get(dni) || new Map();
    const e = {}, campos = [];
    b.forEach((x, k) => { if (canon(a.get(k)) !== canon(x)) { e[k] = limpio(x); campos.push(k); } });
    a.forEach((_, k) => { if (!b.has(k)) { e[k] = deleteField(); campos.push(k); } });
    // mergeFields: cada entrada se reemplaza entera (un campo que desaparece, como "ganó", no queda pegado)
    if (campos.length) ops.push(["merge", "consultas/" + U.claveDni(dni), { e }, campos.map(k => new FieldPath("e", k))]);
  });
  return ops;
}
N.indiceConsultas = indiceConsultas; // para revisar desde la consola

function puedeEscribir(ruta) {
  if (esAdmin()) return true;
  const mio = N.perfil && N.perfil.asociadoId;
  return !!mio && ruta.startsWith("ventas/") && ruta.endsWith("__" + mio);
}
const TIPOS_ESCRIBIBLES = ["club/", "publico/", "jornadas/", "rifas/", "ventas/"];

/* ---------- subir lo que cambió ----------
   Cada documento se compara con lo último que este equipo supo de la nube (espejo) y se escriben
   SOLO los campos que cambiaron, hasta tres niveles (registros.{asociado}.e, socios.{id}.nombre,
   numeros.{n}.s...). La nube aplica ese parche sobre lo que tenga en ese momento, así que un equipo
   con una copia atrasada ya no deshace lo que otros guardaron: solo escribe lo que él tocó. */
function camposCambiados(antes, ahora, prof = 3, pre = [], out = []) {
  new Set([...Object.keys(antes), ...Object.keys(ahora)]).forEach(k => {
    const a = antes[k], b = ahora[k], camino = [...pre, k];
    if (b === undefined) { if (a !== undefined) out.push([camino, deleteField()]); }
    else if (prof > 1 && esMapa(a) && esMapa(b)) camposCambiados(a, b, prof - 1, camino, out);
    else if (canon(a) !== canon(b)) out.push([camino, b]);
  });
  return out;
}
/* Listas que se guardan como conjunto: los movimientos de la tesorería y las noticias. No se
   reescriben enteras (un equipo atrasado borraba así lo que otros habían registrado): se manda
   "agregar estos" (arrayUnion) y "quitar estos" (arrayRemove), y la nube lo aplica sobre la lista
   que tenga en ese momento. Editar = quitar la versión anterior + agregar la nueva. El orden de la
   lista no importa: tesorería y noticias se ordenan por fecha al mostrarse.
   OJO: van con update(ref, campo, arrayUnion(...)). Dentro de set() con mergeFields la nube primero
   VACÍA el campo y recién aplica el cambio (así se borraron dos noticias en la prueba del 14/12). */
const CONJUNTOS = {
  "club/privado": ["tesoreria.movs"],
  "club/datos": ["noticias", "club.noticiasImportadas"],
  "publico/noticias": ["lista"]
};
function opEscritura(ruta, data) {
  const previo = espejo.get(ruta);
  // documento que este equipo aún no vio: las fichas públicas se arman enteras aquí; lo demás se
  // fusiona, por si ya existía en la nube con datos que este equipo no conoce
  if (previo === undefined) return [ruta.startsWith("publico/") ? ["set", ruta, data] : ["fusion", ruta, data]];
  const antes = JSON.parse(previo), conjuntos = CONJUNTOS[ruta] || [], ops = [], cambios = [];
  camposCambiados(antes, data).forEach(([camino, v]) => {
    const viejo = camino.reduce((o, k) => (o == null ? undefined : o[k]), antes);
    if (!conjuntos.includes(camino.join(".")) || !Array.isArray(v) || !Array.isArray(viejo)) { cambios.push([camino, v]); return; }
    const cv = new Set(viejo.map(canon)), cn = new Set(v.map(canon));
    const quitar = viejo.filter(x => !cn.has(canon(x))), poner = v.filter(x => !cv.has(canon(x)));
    if (quitar.length) ops.push(["conjunto", ruta, arrayRemove(...quitar), camino]);
    if (poner.length) ops.push(["conjunto", ruta, arrayUnion(...poner), camino]);
  });
  if (cambios.length) {
    const parcial = {};
    cambios.forEach(([camino, v]) => {
      let o = parcial;
      camino.slice(0, -1).forEach(k => { o = o[k] || (o[k] = {}); });
      o[camino[camino.length - 1]] = v;
    });
    ops.unshift(["merge", ruta, parcial, cambios.map(([camino]) => new FieldPath(...camino))]);
  }
  return ops;
}
N._camposCambiados = camposCambiados; // para revisar desde la consola
N._leerServidor = ruta => getDocFromServer(doc(db, ruta)).then(s => s.exists() ? s.data() : null); // revisión: lo que hay en la nube

/* El mapa "socios" se crea una sola vez y en el servidor (transacción): se arma con la lista que la
   nube tiene en ese momento, nunca con la copia guardada en un equipo, que puede estar atrasada. */
async function migrarSocios() {
  if (!esAdmin() || conMapa(partes.datos)) return;
  try {
    await runTransaction(db, async t => {
      const ref = doc(db, "club/datos");
      const s = await t.get(ref);
      if (!s.exists() || conMapa(s.data())) return;
      const lista = Array.isArray(s.data().asociados) ? s.data().asociados : [];
      t.update(ref, { socios: Object.fromEntries(lista.filter(a => a && a.id).map(a => [a.id, a])), sociosV: 1 });
    });
  } catch (e) { console.warn("socios", e.code || e.message); } // sin señal: se intenta en la próxima entrada
}

let subiendo = null;
N.guardar = () => {
  if (!N.perfil || !N.listo) return;
  clearTimeout(subiendo);
  subiendo = setTimeout(subir, 60); // agrupa varios guardar() seguidos
};
// refleja un documento (recibido o recién escrito) en las partes con las que se arma Store.data
// un parche que llegó a un documento que otro equipo ya había borrado lo revive a medias: no se usa
// (y como sigue en el espejo sin estar en los datos, la próxima subida de un administrador lo borra)
const COMPLETO = { jornadas: d => !!d.fecha && "tipo" in d, rifas: d => "titulo" in d && Array.isArray(d.premios), ventas: d => !!d.rifa };
function aplicarParte(ruta, data) {
  const [col, id] = ruta.split("/");
  if (data && COMPLETO[col] && !COMPLETO[col](data)) data = null;
  if (ruta === "club/datos") partes.datos = data;
  else if (ruta === "club/privado") partes.privado = data;
  else if (col === "jornadas" || col === "rifas" || col === "ventas") { if (data) partes[col].set(id, { ...data, id: data.id || id }); else partes[col].delete(id); }
  else if (col === "perfiles") { if (data) partes.perfiles.set(id, mapearPerfil(id, data)); else partes.perfiles.delete(id); }
  else if (col === "solicitudes") {
    if (!data) { partes.solicitudes.delete(id); return; }
    const f = data.creado && data.creado.toDate ? data.creado.toDate().toISOString() : (data.creado || new Date().toISOString());
    partes.solicitudes.set(id, { ...data, id, creado: f });
  }
}
async function subir() {
  clearTimeout(subiendo); subiendo = null;
  if (!partes.datos && !nubeNueva) return; // aún no se sabe qué hay en la nube: no se pisa nada
  const docs = construirDocs(Store.data);
  const ops = [];
  const consultasAntes = indiceConsultas();
  docs.forEach((data, ruta) => {
    const c = canon(data);
    if (espejo.get(ruta) === c || !puedeEscribir(ruta)) return;
    if (ruta.startsWith("publico/") && !webAlDia) return; // la web, solo con datos del servidor
    ops.push(...opEscritura(ruta, data));
    espejo.set(ruta, c); aplicarParte(ruta, data);
  });
  [...espejo.keys()].forEach(ruta => {
    if (ruta === "club/privado") return; // documento fijo: no se borra nunca, aunque esta vuelta no se publique
    if (!docs.has(ruta) && TIPOS_ESCRIBIBLES.some(t => ruta.startsWith(t)) && puedeEscribir(ruta)) { ops.push(["del", ruta]); espejo.delete(ruta); aplicarParte(ruta, null); }
  });
  // la consulta por DNI sigue exactamente a las ventas y rifas que este equipo acaba de escribir
  ops.push(...opsConsultas(consultasAntes, indiceConsultas()));
  pendientesBitacora.splice(0).forEach(b => ops.push(["set", "bitacora/" + Date.now().toString(36) + sufijo(), b]));
  for (let i = 0; i < ops.length; i += 400) {
    const lote = writeBatch(db);
    ops.slice(i, i + 400).forEach(([tipo, ruta, data, campos]) => tipo === "set" ? lote.set(doc(db, ruta), data)
      : tipo === "merge" ? lote.set(doc(db, ruta), data, { mergeFields: campos })
      : tipo === "fusion" ? lote.set(doc(db, ruta), data, { merge: true })
      : tipo === "conjunto" ? lote.update(doc(db, ruta), new FieldPath(...campos), data) : lote.delete(doc(db, ruta)));
    lote.commit().catch(err => { console.error(err); LO.toast("No se pudo guardar en la nube: " + (err.code === "permission-denied" ? "sin permiso para ese cambio" : err.message), "error"); });
  }
}
N.anotar = entrada => { if (N.perfil) pendientesBitacora.push({ ...entrada, uid: N.perfil.id }); };

/* ---------- armar Store.data con lo que llega de la nube ---------- */
function ensamblar() {
  const d = Store.data;
  if (partes.datos) {
    d.v = partes.datos.v || 2;
    d.club = Object.assign(d.club || {}, partes.datos.club || {});
    d.semillaVista = partes.datos.semillaVista || {};
    d.noticias = Array.isArray(partes.datos.noticias) ? unicosPorId(limpio(partes.datos.noticias)) : [];
    const cel = (partes.privado && partes.privado.celulares) || {}, cor = (partes.privado && partes.privado.correos) || {};
    const nuevos = sociosDe(partes.datos).map(a => ({ ...a, celular: cel[a.id] || "", correo: cor[a.id] || "" }));
    const porId = new Map((d.asociados || []).map(a => [a.id, a]));
    d.asociados = nuevos.map(a => porId.has(a.id) ? reemplazarEnSitio(porId.get(a.id), a) : a);
  }
  if (partes.privado) {
    const t = limpio(partes.privado.tesoreria || { movs: [] });
    t.movs = unicosPorId(Array.isArray(t.movs) ? t.movs : []);
    d.tesoreria = t;
  }
  const sincronizarLista = (lista, mapa, armar) => {
    const porId = new Map((lista || []).map(x => [x.id, x]));
    return [...mapa.values()].map(x => { const nuevo = armar(x); return porId.has(nuevo.id) ? reemplazarEnSitio(porId.get(nuevo.id), nuevo) : nuevo; });
  };
  d.jornadas = sincronizarLista(d.jornadas, partes.jornadas, j => ({ ...j })).sort((a, b) => a.fecha.localeCompare(b.fecha));
  d.rifas = sincronizarLista(d.rifas, partes.rifas, r => {
    const numeros = {};
    partes.ventas.forEach(v => { if (v.rifa === r.id) Object.assign(numeros, v.numeros || {}); });
    return { ...r, numeros };
  }).sort((a, b) => String(a.creado || a.mes || "").localeCompare(String(b.creado || b.mes || "")));
  d.usuarios = [...partes.perfiles.values()];
  d.bitacora = partes.bitacora;
  d.solicitudes = [...partes.solicitudes.values()].sort((a, b) => b.creado.localeCompare(a.creado));
}
function programarAviso() {
  if (avisar) return;
  avisar = requestAnimationFrame(() => { avisar = null; if (subiendo) subir(); ensamblar(); Store._subs.forEach(f => f()); });
}
// aplica un documento recibido; devuelve true si cambió respecto de lo último sabido
function recibir(ruta, data) {
  if (subiendo) subir(); // primero se sube lo pendiente de este equipo, para no pisarlo
  aplicarParte(ruta, data);
  const c = data ? canon(data) : null;
  if (c === null) { if (!espejo.has(ruta)) return false; espejo.delete(ruta); return true; }
  if (espejo.get(ruta) === c) return false;
  espejo.set(ruta, c); return true;
}

/* ---------- escuchar la nube ---------- */
function escuchar() {
  dejarDeEscuchar();
  const esperas = [];
  const primera = () => { let r; esperas.push(new Promise(x => { r = x; setTimeout(x, 9000); })); let hecho = false; return () => { if (!hecho) { hecho = true; r(); } }; };
  const alDoc = (ruta, alLlegar, conMeta) => {
    const lista = primera();
    escuchas.push(onSnapshot(doc(db, ruta), conMeta ? { includeMetadataChanges: true } : {},
      s => { if (recibir(ruta, s.exists() ? s.data() : null)) programarAviso(); if (alLlegar) alLlegar(s); lista(); },
      err => { console.warn(ruta, err.code); lista(); }));
  };
  // las FUENTES de la web avisan además si lo que llegó es del servidor o de la copia del equipo
  const alColeccion = (nombre, q, conMeta) => {
    const lista = primera();
    escuchas.push(onSnapshot(q || collection(db, nombre), conMeta ? { includeMetadataChanges: true } : {}, s => {
      let cambio = false;
      s.docChanges().forEach(ch => {
        const ruta = nombre + "/" + ch.doc.id;
        const data = ch.type === "removed" ? null : ch.doc.data();
        if (recibir(ruta, data)) cambio = true;
      });
      if (cambio) programarAviso();
      if (conMeta) fuente(nombre, s.metadata.fromCache);
      lista();
    }, err => { console.warn(nombre, err.code); lista(); }));
  };
  alDoc("club/datos", s => fuente("club/datos", s.metadata.fromCache), true);
  alColeccion("jornadas", null, true);
  alColeccion("rifas", null, true);
  alColeccion("ventas", null, true);
  if (esAdmin()) {
    // el primer aviso casi siempre sale de la caché local; recién el del servidor habilita publicar
    alDoc("club/privado", s => {
      if (privadoServidor || s.metadata.fromCache) return;
      ensamblar(); privadoServidor = true; Store._subs.forEach(f => f());
    }, true);
    alColeccion("perfiles");
    const lista = primera();
    escuchas.push(onSnapshot(query(collection(db, "bitacora"), orderBy("f", "desc"), limit(60)), s => {
      partes.bitacora = s.docs.map(x => x.data()); programarAviso(); lista();
    }, () => lista()));
    // solicitudes de la página del sorteo (sin la captura: esa se lee al validar)
    const listaSol = primera();
    escuchas.push(onSnapshot(query(collection(db, "solicitudes"), orderBy("creado", "desc"), limit(300)), s => {
      let cambio = false;
      s.docChanges().forEach(ch => { if (recibir("solicitudes/" + ch.doc.id, ch.type === "removed" ? null : ch.doc.data({ serverTimestamps: "estimate" }))) cambio = true; });
      if (cambio) { programarAviso(); if (N.listo) N.guardar(); } // republica cuántos números web quedan
      listaSol();
    }, err => { console.warn("solicitudes", err.code); listaSol(); }));
    // recordatorios de pichangas: configuración, especiales, historial y estado del servicio de envíos
    escuchas.push(onSnapshot(collection(db, "avisos"), s => {
      N.avisos = new Map(s.docs.map(x => [x.id, x.data()])); N.avisosError = "";
      if (LO.Avisos) LO.Avisos.alLlegar();
    }, err => { console.warn("avisos", err.code); N.avisosError = err.code; if (LO.Avisos) LO.Avisos.alLlegar(); }));
  } else partes.perfiles.set(N.perfil.id, N.perfil);
  return Promise.all(esperas);
}
function dejarDeEscuchar() { escuchas.forEach(f => f()); escuchas = []; }
function reiniciarEstado() {
  dejarDeEscuchar(); espejo.clear(); pendientesBitacora = [];
  privadoServidor = false;
  delServidor.clear(); webAlDia = false; esperanAlDia = []; nubeNueva = false;
  partes.datos = partes.privado = null; ["jornadas", "rifas", "ventas", "perfiles", "solicitudes"].forEach(k => partes[k].clear()); partes.bitacora = [];
  Store.data = LO.vacio(); N.avisos = null; N.avisosError = "";
}

/* ---------- primera carga de un administrador ---------- */
async function prepararDatosAdmin() {
  if (!partes.datos) {
    // no llegó club/datos (ni de la caché): antes de tratar la nube como vacía se le pregunta al
    // servidor. Sin señal no se arranca nada (arrancar "vacío" pisaría los datos reales del club).
    let s = null;
    try { s = await getDocFromServer(doc(db, "club/datos")); } catch (e) { console.warn("club/datos", e.code || e.message); return; }
    if (s.exists()) { if (recibir("club/datos", s.data())) programarAviso(); }
  }
  if (!partes.datos) {
    // la nube está vacía: se arranca con la lista oficial o con los datos del modo local de este equipo
    nubeNueva = true;
    const local = LO.datosLocales();
    let base = LO.vacio();
    if (local && await LO.confirmar("Subir los datos de este equipo", `Este dispositivo tiene datos del modo local (${local.resumen}). ¿Quieres que sean el punto de partida en la nube?`, "Sí, subirlos", "btn-rojo")) { base = local.datos; localStorage.setItem("lofc-importado", "1"); }
    base.usuarios = []; base.bitacora = [];
    reemplazarEnSitio(Store.data, base);
    Store.registrar("Activó el panel en la nube");
    privadoServidor = true; // la nube está vacía: no hay tesorería que pisar
    N.listo = true; await subir(); return;
  }
  migrarSocios(); // sin esperar: si no hay señal no debe trabar la entrada
  ensamblar();
  // aplicar cambios de la lista oficial (LO.ASOCIADOS) que aún no estén en la nube
  const antes = canon(Store.data.asociados);
  LO.migrarDatos(Store.data);
  // eventos de la web que nacieron fuera del panel (el sorteo de la PS5) pasan a ser rifas del panel, una sola vez
  const importo = LO.Rifa && LO.Rifa.importarEventos ? LO.Rifa.importarEventos() : false;
  // números de la venta web validados antes de la consulta por DNI: toman el DNI de su solicitud
  const conDni = LO.VentaWeb && LO.VentaWeb.completarDni ? LO.VentaWeb.completarDni() : 0;
  if (canon(Store.data.asociados) !== antes || importo || conDni) { N.listo = true; await subir(); }
}

async function cargarPerfil(user) {
  const s = await getDoc(doc(db, "perfiles", user.uid));
  if (!s.exists()) return null;
  return mapearPerfil(user.uid, s.data());
}
async function entrar(user) {
  const perfil = await cargarPerfil(user).catch(() => null);
  if (!perfil) { await signOut(auth); return null; }
  reiniciarEstado();
  N.perfil = perfil; N.usuarioFb = user;
  await escuchar();
  if (esAdmin()) await prepararDatosAdmin(); else ensamblar();
  N.listo = true;
  Store._subs.forEach(f => f());
  // un administrador republica al entrar lo que ve la web (cumpleañeros y listas de convocados cerradas)
  if (esAdmin()) N.guardar();
  if (esAdmin()) setTimeout(ofrecerImportacion, 1200);
  // fotos post partido ya subidas que aún no se ven en la web
  // (las dos, recién con los datos del servidor: con una copia vieja reimportaban lo ya importado)
  if (esAdmin()) setTimeout(() => N.cuandoAlDia(() => LO.Foto && LO.Foto.publicarPendientes && LO.Foto.publicarPendientes().catch(e => console.warn(e))), 2500);
  // noticias escritas en el código (contenido.js): pasan al panel la primera vez
  if (esAdmin()) setTimeout(() => N.cuandoAlDia(() => LO.Noti && LO.Noti.importarSemilla && LO.Noti.importarSemilla().catch(e => console.warn(e))), 3500);
  return perfil;
}

/* ---------- arranque ---------- */
N.iniciar = () => N._inicio ||= new Promise(res => {
  const off = onAuthStateChanged(auth, async user => {
    off();
    if (user) { try { await entrar(user); } catch (e) { console.error(e); } }
    N.listo = true;
    res();
  });
});

/* ---------------- sesiones y cuentas ---------------- */
N.ingresar = async (usuario, clave) => {
  usuario = normalUsuario(usuario);
  if (!usuario) return null;
  let acc;
  try { acc = await getDoc(doc(db, "accesos", usuario)); } catch { throw new Error("Sin conexión: no se pudo verificar el usuario"); }
  if (!acc.exists()) return null;
  try { const cred = await signInWithEmailAndPassword(auth, acc.data().email, clave); return await entrar(cred.user); }
  catch (e) { if (e.code === "auth/too-many-requests") throw new Error("Demasiados intentos. Espera unos minutos y vuelve a probar."); if (e.code === "auth/network-request-failed") throw new Error("Sin conexión a internet"); return null; }
};
N.salir = async () => { reiniciarEstado(); N.perfil = null; N.usuarioFb = null; await signOut(auth).catch(() => {}); };

async function crearCuentaAuth(usuario, clave) {
  const email = `${usuario}.${sufijo()}@${DOMINIO_CUENTAS}`;
  const sec = initializeApp(CONFIG, "alta-" + Date.now());
  try {
    const a2 = getAuth(sec);
    await setPersistence(a2, inMemoryPersistence);
    const cred = await createUserWithEmailAndPassword(a2, email, clave);
    await signOut(a2);
    return { uid: cred.user.uid, email };
  } finally { deleteApp(sec).catch(() => {}); }
}
N.crearUsuario = async ({ usuario, rol, asociadoId }) => {
  usuario = normalUsuario(usuario);
  if ((await getDoc(doc(db, "accesos", usuario))).exists()) throw new Error(`El usuario "${usuario}" ya existe`);
  const clave = Auth_claveTemporal();
  const { uid, email } = await crearCuentaAuth(usuario, clave);
  const lote = writeBatch(db);
  lote.set(doc(db, "perfiles", uid), { usuario, rol, asociadoId: asociadoId || null, debeCambiar: true, creado: new Date().toISOString() });
  lote.set(doc(db, "accesos", usuario), { email, uid });
  await lote.commit();
  return { usuario, clave };
};
N.restablecer = async u => {
  const clave = Auth_claveTemporal();
  const { uid, email } = await crearCuentaAuth(u.usuario, clave);
  const lote = writeBatch(db);
  lote.delete(doc(db, "perfiles", u.id));
  lote.set(doc(db, "perfiles", uid), { usuario: u.usuario, rol: u.rol, asociadoId: u.asociadoId || null, debeCambiar: true, creado: u.creado || new Date().toISOString() });
  lote.set(doc(db, "accesos", u.usuario), { email, uid });
  await lote.commit();
  return { usuario: u.usuario, clave };
};
N.cambiarRol = (u, rol) => updateDoc(doc(db, "perfiles", u.id), { rol });
N.quitar = u => { const lote = writeBatch(db); lote.delete(doc(db, "perfiles", u.id)); lote.delete(doc(db, "accesos", u.usuario)); return lote.commit(); };
N.cambiarMiClave = async (nueva, actual) => {
  const user = auth.currentUser;
  if (!user) throw new Error("La sesión expiró: vuelve a entrar");
  try { await updatePassword(user, nueva); }
  catch (e) {
    if (e.code !== "auth/requires-recent-login") throw new Error(e.code === "auth/weak-password" ? "La clave es muy débil: usa al menos 6 caracteres" : e.message);
    if (!actual) { const err = new Error("Escribe tu clave actual para confirmar el cambio"); err.code = "pide-actual"; throw err; }
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, actual)).catch(() => { throw new Error("La clave actual no es correcta"); });
    await updatePassword(user, nueva);
  }
  if (N.perfil.debeCambiar) { await updateDoc(doc(db, "perfiles", N.perfil.id), { debeCambiar: false }); N.perfil.debeCambiar = false; }
};
function Auth_claveTemporal() {
  const abc = "abcdefghjkmnpqrstuvwxyz23456789";
  return Array.from({ length: 10 }, () => abc[U.azar(abc.length)]).join("");
}

/* ---------- restaurar copia y subir datos del modo local ---------- */
N.reemplazar = nuevo => { const base = LO.migrarDatos(nuevo); base.usuarios = []; base.bitacora = []; reemplazarEnSitio(Store.data, base); return subir(); };
async function ofrecerImportacion() {
  if (localStorage.getItem("lofc-importado")) return;
  const local = LO.datosLocales();
  if (!local) return;
  const ok = await LO.confirmar("Datos del modo local", `Este dispositivo tiene datos que se guardaron antes de activar la nube (${local.resumen}). ¿Los subo a la nube? Se agregan sin borrar nada de lo que ya hay.`, "Subir a la nube", "btn-rojo");
  localStorage.setItem("lofc-importado", "1");
  if (!ok) return;
  N.importarLocal(local.datos);
  LO.toast("Datos del modo local subidos a la nube");
}
N.importarLocal = d => {
  const S = Store.data;
  const semilla = new Map((LO.ASOCIADOS || []).map(s => [s.id, s]));
  const CAMPOS = ["nombre", "apodo", "cumple", "dorsal", "cargo", "activo", "celular", "correo"];
  (d.asociados || []).forEach(a => {
    const en = S.asociados.find(x => x.id === a.id || (a.semilla && x.semilla === a.semilla));
    if (!en) { S.asociados.push(a); return; }
    const s = semilla.get(a.semilla || a.id);
    CAMPOS.forEach(k => {
      const orig = s ? (k === "activo" ? s.activo !== false : (s[k] || "")) : undefined;
      const val = k === "activo" ? a.activo !== false : (a[k] || "");
      if (k === "celular" || k === "correo" ? (val && !en[k]) : (s ? val !== orig : false)) en[k] = val; // solo lo que se editó en este equipo
    });
  });
  (d.jornadas || []).forEach(j => { if (!S.jornadas.some(x => x.id === j.id)) S.jornadas.push(j); });
  (d.rifas || []).forEach(r => { if (!S.rifas.some(x => x.id === r.id)) S.rifas.push(r); });
  Store.registrar("Subió a la nube los datos del modo local de un dispositivo");
  return subir();
};

/* ---------- fotos oficiales: un documento por jornada, se lee solo al abrirla ---------- */
N.fotoLeer = async jid => { const s = await getDoc(doc(db, "fotos", jid)); return s.exists() ? s.data() : null; };
N.fotoGuardar = (jid, datos) => setDoc(doc(db, "fotos", jid), datos);
N.fotoBorrar = jid => deleteDoc(doc(db, "fotos", jid));
// copia pública de la foto (publico/ es de lectura libre): la web la muestra bajo la lista de convocados
N.fotoPublicar = (jid, datos) => setDoc(doc(db, "publico", "foto-" + jid), datos);
N.fotoDespublicar = jid => deleteDoc(doc(db, "publico", "foto-" + jid));

/* ---------- noticias del club: una imagen por documento, de lectura libre ---------- */
N.noticiaPublicar = (id, datos) => setDoc(doc(db, "publico", "noticia-" + id), datos);
N.noticiaBorrar = id => deleteDoc(doc(db, "publico", "noticia-" + id));
/* álbum de la noticia: cada foto en su documento publico/album-{noticia}-{foto}, en binario (Bytes ocupa
   un 25 % menos que el texto base64): img = la foto (lado mayor 1600 px) y th = la miniatura. La web lee
   por REST solo el campo que necesita (mask.fieldPaths), así la cuadrícula no baja las fotos grandes. */
N.albumSubir = (nid, fid, f) => setDoc(doc(db, "publico", `album-${nid}-${fid}`),
  { img: Bytes.fromUint8Array(f.img), th: Bytes.fromUint8Array(f.th), w: f.w, h: f.h, n: nid });
N.albumBorrar = (nid, fid) => deleteDoc(doc(db, "publico", `album-${nid}-${fid}`));

/* ---------- recordatorios de pichangas (avisos/): los lee el servicio de envíos del VPS ---------- */
N.avisoGuardar = (id, datos) => setDoc(doc(db, "avisos", id), datos, { merge: true });
N.avisoBorrar = id => deleteDoc(doc(db, "avisos", id));

/* ---------- venta por la página del sorteo ---------- */
N.comprobante = async id => { const s = await getDoc(doc(db, "comprobantes", id)); return s.exists() ? s.data().img : null; };
// marca la solicitud como validada/rechazada y deja su ticket público (lo que ve el comprador con su enlace)
N.resolverSolicitud = (id, cambios, ticket) => { const lote = writeBatch(db); lote.update(doc(db, "solicitudes", id), cambios); lote.set(doc(db, "tickets", id), ticket); return lote.commit(); };
N.borrarSolicitud = id => { const lote = writeBatch(db); ["solicitudes", "comprobantes", "tickets"].forEach(c => lote.delete(doc(db, c, id))); return lote.commit(); };

/* ---------- conexión ---------- */
addEventListener("online", () => { N.enLinea = true; document.body.classList.remove("sin-senal"); });
addEventListener("offline", () => { N.enLinea = false; document.body.classList.add("sin-senal"); });
if (!navigator.onLine) document.body.classList.add("sin-senal");

export const listo = N.iniciar();
