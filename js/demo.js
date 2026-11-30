/* =========================================================
   Datos de DEMOSTRACIÓN (ficticios) para recorrer el panel.
   No se mezclan con los datos reales: se guardan aparte.
   ========================================================= */
(function () {
  const { U } = LO;
  const NOMBRES = ["Carlos Ríos", "Jhon Pinedo", "Luis Tello", "Miguel Panaifo", "Renzo Vásquez", "Piero Shapiama", "Kevin Ruiz", "Jorge Torres", "Diego Sangama", "Erick Lozano", "Frank Meléndez", "Raúl Chumbe", "Hugo Flores", "Iván Saavedra", "César Tuesta", "Marco Rengifo", "Álex Huayunga", "Joel Cachique", "Nilton Upiachihua", "Brayan Murayari", "Gino Tapullima", "Óscar Isuiza", "Wilmer Yumbato"];
  const COMPRADORES = ["Rosa Ahuanari", "Pedro Silvano", "Tía Carmen", "Lucía Fasabi", "Don Julio", "Martha Ríos", "Vecino Tito", "Ana Paima", "Jorge Sinarahua", "Doña Elvira", "Sandra Noriega", "Profe Walter", "Kelly Arirama", "Manuel Inuma", "Bodega Chela", "Primo Beto"];

  // generador pseudoaleatorio con semilla: la demo sale igual cada vez
  let s = 20220917;
  const rnd = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
  const elegir = a => a[Math.floor(rnd() * a.length)];

  LO.demo = function () {
    s = 20220917;
    const d = LO.vacio();
    d.demo = true;
    d.asociados = NOMBRES.map((n, i) => {
      const hoy = new Date();
      const cumple = new Date(1990 + Math.floor(rnd() * 10), (hoy.getMonth() + Math.floor(rnd() * 12)) % 12, 1 + Math.floor(rnd() * 27));
      if (i === 2) cumple.setMonth(hoy.getMonth() + (hoy.getDate() > 20 ? 1 : 0), Math.min(28, hoy.getDate() + 9));
      if (i === 7) cumple.setMonth(hoy.getMonth() + 1, 6);
      return {
        id: "d" + i, nombre: n, apodo: "", dorsal: String([10, 7, 9, 1, 5, 8, 11, 4, 3, 6, 14, 17, 21, 2, 23, 19, 13, 16, 22, 12, 18, 20, 15][i]),
        celular: "", cumple: U.toISO(cumple), cargo: i === 0 ? "Capitán (demo)" : i === 5 ? "Tesorero (demo)" : "",
        activo: i < 21, alta: "2022-09-17"
      };
    });
    d.usuarios = [
      { id: "ua", usuario: "admin", rol: "admin", claveDemo: "demo", asociadoId: null },
      { id: "u0", usuario: "carlos", rol: "usuario", claveDemo: "demo", asociadoId: "d0" }
    ];

    // jornadas de las últimas 9 semanas: lunes y viernes + un 11 vs 11 y un reto por mes
    const perfil = d.asociados.map((_, i) => i % 6 === 3 ? 0.55 + rnd() * 0.15 : 0.74 + rnd() * 0.24);
    const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
    const inicio = new Date(hoy); inicio.setDate(inicio.getDate() - 63);
    const fechas = [];
    for (let x = new Date(inicio); x <= hoy; x.setDate(x.getDate() + 1)) {
      const dia = x.getDay();
      if (dia === 1 || dia === 5) fechas.push([U.toISO(x), "recreativo"]);
      if (dia === 0 && x.getDate() <= 7) fechas.push([U.toISO(x), "entreno"]);
      if (dia === 6 && x.getDate() >= 15 && x.getDate() <= 21) fechas.push([U.toISO(x), "reto"]);
    }
    d.jornadas = fechas.map(([fecha, tipo], j) => {
      const registros = {};
      const presentes = [];
      d.asociados.forEach((a, i) => {
        if (!a.activo) return;
        const r = rnd();
        if (r < perfil[i]) presentes.push(a.id);
        else if (r < perfil[i] + 0.06) registros[a.id] = { e: "J" };
        else if (r < perfil[i] + 0.09) registros[a.id] = { e: "A" };
      });
      presentes.sort(() => rnd() - 0.5).forEach((id, k) => { registros[id] = { e: rnd() < 0.1 ? "T" : "P", t: k + 1 }; });
      return { id: "j" + j, fecha, tipo, foto: rnd() > 0.12, nota: "", registros };
    });

    // rifas: la del mes anterior ya sorteada y la del mes en curso abierta
    const premiosA = [
      { id: "p1", nombre: "Parrillada para 6 personas", valor: 200 },
      { id: "p2", nombre: "Balón profesional N° 5", valor: 120 },
      { id: "p3", nombre: "Camiseta oficial La Oficina FC", valor: 80 }
    ];
    const premiosB = [
      { id: "p1", nombre: "Canasta navideña familiar", valor: 250 },
      { id: "p2", nombre: "Parrillada para 6 personas", valor: 200 },
      { id: "p3", nombre: "Balón profesional N° 5", valor: 120 },
      { id: "p4", nombre: "Camiseta oficial La Oficina FC", valor: 80 }
    ];
    const mesAnt = U.mesMover(U.mesActual(), -1);
    const mes = U.mesActual();
    const finMes = ym => { const [y, m] = ym.split("-").map(Number); return U.toISO(new Date(y, m, 0)); };
    const armar = (id, ym, premios, cerrada) => {
      const r = { id, titulo: `Rifa de ${U.mesLabel(ym).toLowerCase()}`, mes: ym, precio: 5, porAsociado: 20, fechaSorteo: finMes(ym), premios, talonarios: {}, numeros: {}, sorteo: null, estado: cerrada ? "cerrada" : "abierta", creado: ym + "-01" };
      const activos = d.asociados.filter(a => a.activo);
      activos.forEach((a, i) => { r.talonarios[a.id] = { desde: i * 20 + 1, hasta: i * 20 + 20 }; });
      activos.forEach((a, i) => {
        const cuantos = Math.floor(20 * (cerrada ? 0.55 + rnd() * 0.45 : 0.15 + rnd() * 0.85));
        for (let k = 0; k < cuantos; k++) {
          const n = i * 20 + 1 + k;
          const q = rnd();
          r.numeros[n] = { s: cerrada ? "R" : q < 0.35 ? "V" : q < 0.7 ? "C" : "R", comprador: elegir(COMPRADORES), cel: "", f: ym + "-1" + Math.floor(rnd() * 9) };
        }
      });
      return r;
    };
    const ant = armar("r1", mesAnt, premiosA, true);
    const vendidos = Object.keys(ant.numeros);
    ant.sorteo = {
      fecha: ant.fechaSorteo + "T20:30:00", soloCobrados: false,
      resultados: premiosA.slice().reverse().map(p => {
        const n = +vendidos.splice(Math.floor(rnd() * vendidos.length), 1)[0];
        const vend = Object.entries(ant.talonarios).find(([, t]) => n >= t.desde && n <= t.hasta)[0];
        return { premioId: p.id, n, comprador: ant.numeros[n].comprador, vendedorId: vend };
      })
    };
    d.rifas = [ant, armar("r2", mes, premiosB, false)];
    d.club.metaCampus = 60000;
    return d;
  };
})();
