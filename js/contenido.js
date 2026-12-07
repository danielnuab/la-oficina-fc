/* =========================================================
   La Oficina FC — contenido institucional
   Fuente: diseños de Canva del club (Hoja de Ruta, Junta
   Directiva, Normas Deportivas y Reglas de WhatsApp).
   Para cambiar un texto de la web, se edita aquí.
   ========================================================= */
window.LO = window.LO || {};

LO.CLUB = {
  nombre: "La Oficina Fútbol Club",
  corto: "La Oficina FC",
  lema: "¡Somos la oficina del fútbol!",
  fundacion: "2022-09-17",
  ciudad: "Yurimaguas",
  region: "Alto Amazonas · Loreto",
  diasJuego: [1, 5], // lunes y viernes (0 = domingo)
  estadio: "Estadio Municipal \"Ricardo Cruzalegui\"",
  historia: [
    "La Oficina Fútbol Club fue fundada el 17 de septiembre de 2022 en Yurimaguas, provincia de Alto Amazonas, región Loreto, por un grupo de miembros de la promoción 2008 del Colegio Emblemático Monseñor Atanasio Jáuregui Goiri, cuna de una gran tradición deportiva.",
    "Desde su creación el club ha crecido acogiendo a nuevos miembros que comparten sus principios: el deporte como motor de desarrollo físico y personal, el respeto mutuo y el trabajo en equipo. Ha organizado partidos amistosos y parrilladas para fortalecer lazos y recaudar fondos para expandir el deporte."
  ],
  valores: [
    { t: "Deporte", d: "Motor de desarrollo físico y personal de cada asociado." },
    { t: "Respeto", d: "Con compañeros, rivales, público y árbitros, dentro y fuera de la cancha." },
    { t: "Trabajo en equipo", d: "La clave para superar desafíos, en el campo y en los proyectos del club." }
  ]
};

LO.ENLACES = [
  { id: "ruta", t: "Hoja de Ruta", d: "Historia, pilares y el proyecto Campus La Oficina.", url: "https://canva.link/8drri9fxanz1bbj", icono: "ruta" },
  { id: "junta", t: "Junta Directiva", d: "Organización, cargos y funciones 2025-2026.", url: "https://canva.link/6ymvpbocy5zqyrz", icono: "junta" },
  { id: "normas", t: "Normas Deportivas", d: "Reglas de juego, infracciones y sanciones.", url: "https://canva.link/tn5w43hjc8r0stq", icono: "normas" },
  { id: "whatsapp", t: "Reglas de WhatsApp", d: "Conducta, ingreso, salida y cumpleaños.", url: "https://canva.link/whatsapp-la-oficina", icono: "whatsapp" }
];

LO.PILARES = [
  { t: "Marketing y publicidad", items: ["Establecer la identidad de marca", "Desarrollo del sitio web y redes sociales", "Plan de marketing para asociados y jugadores promocionales"] },
  { t: "Representación deportiva", items: ["Representación de futbolistas", "Negociación contractual con clubes deportivos", "Asesoría legal en derecho deportivo"] },
  { t: "Capacitación educativa", items: ["Programas educativos para futbolistas", "Alianzas con instituciones educativas", "Certificación de resultados"] }
];
LO.HORIZONTES = ["Corto plazo", "Mediano plazo", "Largo plazo"];

LO.CAMPUS = [
  { t: "Organización y recaudación", d: "Comité de recaudación con arquitectos, ingenieros, abogados y socios con experiencia financiera. Polladas, rifas, torneos benéficos y subastas. Cuenta bancaria exclusiva para asegurar la transparencia." },
  { t: "Búsqueda de terreno", d: "Estudios preliminares para ubicar terrenos viables y accesibles, y evaluar financiamiento con asociados del sector financiero." },
  { t: "Adquisición del terreno", d: "Recaudar los fondos suficientes y cerrar la compra con la ayuda de los abogados del club." },
  { t: "Proyecto de diseño", d: "Diseño del campus con arquitectos e ingenieros, planos y permisos de construcción." },
  { t: "Alianzas estratégicas", d: "Constructoras, proveedores y entidades financieras; patrocinadores y donantes corporativos." },
  { t: "Inicio de la construcción", d: "Construcción por etapas, priorizando las instalaciones esenciales, con avances informados a los socios." },
  { t: "Recaudación sostenible", d: "Membresías exclusivas y eventos anuales para sostener el proyecto en el largo plazo." },
  { t: "Inauguración y expansión", d: "Abrir el campus a los asociados y a la comunidad, y plantear nuevas etapas de crecimiento." }
];

LO.JUNTA = {
  periodo: "2025-2026",
  nota: "Elegida por un (1) año calendario, con elecciones en diciembre y posibilidad de reelección. Si no se realizan, la reelección es automática.",
  miembros: [
    { cargo: "Presidente", nombre: "Wagner Inga Mozombite", f: ["Representante legal de la asociación", "Convoca y preside la Asamblea y la Junta", "Ejecuta las decisiones y firma los documentos oficiales"] },
    { cargo: "Vicepresidente", nombre: "", f: ["Suple al presidente en su ausencia", "Apoya la gestión ejecutiva", "Lidera proyectos y comités especiales"] },
    { cargo: "Coordinador ejecutivo", nombre: "Fausto Luis Inuma Flores", f: ["Enlace entre la directiva y los asociados", "Organiza reuniones, agendas y actas", "Facilita la logística de eventos y partidos"] },
    { cargo: "Vocal", nombre: "Alfonso Núñez Arévalo", f: ["Participa en la toma de decisiones", "Supervisa áreas específicas del club", "Facilita la comunicación con los asociados"] },
    { cargo: "Tesorero", nombre: "Darlyng F. Pérez Guevara", f: ["Custodia los fondos y el dinero recaudado", "Lleva los registros financieros", "Informa a la Junta y a la Asamblea"] },
    { cargo: "Director deportivo", nombre: "Bryan Coquinche Maldonado", f: ["Planifica la actividad deportiva", "Organiza retos, torneos y el 11 vs 11 mensual", "Evalúa y reporta el progreso del plantel"] },
    { cargo: "Director de marketing y publicidad", nombre: "Ruller Omar López Reátegui", f: ["Gestiona la marca y las redes del club", "Campañas, patrocinios y merchandising", "Mantiene el sitio web del club"] },
    { cargo: "Director jurídico", nombre: "Daniel Augusto Núñez Arévalo", f: ["Asesoría legal a la Junta", "Contratos, derechos de imagen y cumplimiento", "Políticas internas y protección de datos"] },
    { cargo: "Director contable", nombre: "Paul Louis Valles Paredes", f: ["Contabilidad y estados financieros", "Flujo de caja y presupuesto", "Auditoría y control interno"] },
    { cargo: "Director de proyectos", nombre: "", f: ["Estrategias de recaudación", "Organiza eventos, torneos y rifas", "Relación con patrocinadores y aliados"] },
    { cargo: "Capitán", nombre: "Fausto Luis Inuma Flores", f: ["Rostro del club y estandarte del fair play", "Custodia los bienes deportivos", "Reemplaza al director deportivo en su ausencia"] }
  ]
};

/* ---------- Asociados (fuente: Excel "CUMPLEAÑOS - LA OFICINA FC") ----------
   Solo nombre, día y mes de cumpleaños, dorsal y cargo: el código de la
   web es público, así que aquí NO van celulares, correos ni año de nacimiento.
   cumple = "MM-DD". activo: false = nombre en rojo en el Excel o marcado inactivo por la Junta (30/11: Wilfredo Guevara y Teddy Gómez). */
LO.ASOCIADOS = [
  {"id": "s01", "nombre": "Miguel Angel Yap Rojas", "cumple": "01-02", "activo": true},
  {"id": "s02", "nombre": "Alvaro Hurtado Cordero", "cumple": "01-07", "activo": true},
  {"id": "s03", "nombre": "Roger Chumbe", "cumple": "01-14", "dorsal": "16", "activo": true},
  {"id": "s04", "nombre": "Greenscio Daniel Pérez", "cumple": "01-20", "activo": false},
  {"id": "s05", "nombre": "Edilson Jesús Fernández", "cumple": "01-25", "activo": true},
  {"id": "s06", "nombre": "Christiam Adriano Chung Celis", "cumple": "01-27", "dorsal": "19", "activo": true},
  {"id": "s07", "nombre": "Jack Roland Silvano", "cumple": "01-29", "dorsal": "7", "activo": true},
  {"id": "s08", "nombre": "Carlos Javier López Piña", "cumple": "02-11", "dorsal": "26", "activo": false},
  {"id": "s09", "nombre": "Alfonso Núñez Arévalo", "cumple": "02-13", "dorsal": "13", "cargo": "Vocal", "activo": true},
  {"id": "s10", "nombre": "Wagner Inga Mozombite", "cumple": "02-25", "dorsal": "9", "cargo": "Presidente", "activo": true},
  {"id": "s11", "nombre": "Omer Tong V.", "cumple": "02-15", "dorsal": "5", "activo": true},
  {"id": "s12", "nombre": "Luis Soria", "cumple": "03-10", "activo": false},
  {"id": "s13", "nombre": "Julian Macedo Espinoza", "apodo": "Chompi", "cumple": "03-17", "dorsal": "88", "activo": true},
  {"id": "s14", "nombre": "Marlo Augusto Arista Lopez", "cumple": "03-31", "activo": false},
  {"id": "s15", "nombre": "Ender Luis Uribe Gonzales", "cumple": "03-22", "activo": true},
  {"id": "s16", "nombre": "Alexis Celis Chota", "cumple": "04-19", "dorsal": "2", "activo": true},
  {"id": "s17", "nombre": "Bryan Coquinche Maldonado", "cumple": "04-13", "dorsal": "54", "cargo": "Director deportivo", "activo": true},
  {"id": "s18", "nombre": "Enoc Cahuaza", "cumple": "04-30", "dorsal": "32", "activo": true},
  {"id": "s19", "nombre": "Pedro López Saavedra", "cumple": "04-30", "dorsal": "30", "activo": true},
  {"id": "s20", "nombre": "Lino Vela G.", "cumple": "04-30", "dorsal": "27", "activo": true},
  {"id": "s21", "nombre": "James Raul Merino R.", "cumple": "05-01", "activo": false},
  {"id": "s22", "nombre": "Augusto Villasis del A.", "cumple": "05-11", "activo": true},
  {"id": "s23", "nombre": "Leandro A. Vasquez G.", "cumple": "06-03", "dorsal": "26", "activo": true},
  {"id": "s24", "nombre": "Wagner Olmedo", "cumple": "06-07", "activo": false},
  {"id": "s25", "nombre": "Paul Louis Valles Paredes", "cumple": "06-17", "dorsal": "4", "cargo": "Director contable", "activo": true},
  {"id": "s26", "nombre": "Darlyng F. Pérez Guevara", "cumple": "06-18", "dorsal": "18", "cargo": "Tesorero", "activo": true},
  {"id": "s27", "nombre": "Herman Quispe Ortiz", "cumple": "06-22", "activo": false},
  {"id": "s28", "nombre": "Kengi Makey Rojas Castro", "cumple": "06-19", "activo": true},
  {"id": "s29", "nombre": "Ruller Omar López Reátegui", "cumple": "07-28", "dorsal": "17", "cargo": "Director de marketing y publicidad", "activo": true},
  {"id": "s30", "nombre": "Danny Vásquez", "cumple": "08-05", "activo": false},
  {"id": "s31", "nombre": "Dany Brad Vargas T.", "cumple": "08-06", "dorsal": "7", "activo": false},
  {"id": "s32", "nombre": "Misael Saldaña Rojas", "cumple": "08-10", "activo": true},
  {"id": "s33", "nombre": "Henry Roy Barbarán Rod.", "cumple": "08-15", "dorsal": "14", "activo": true},
  {"id": "s34", "nombre": "Daniel Augusto Núñez Arévalo", "cumple": "08-15", "dorsal": "23", "cargo": "Director jurídico", "activo": true},
  {"id": "s35", "nombre": "Miguel Angel Alava Flores", "cumple": "08-15", "activo": true},
  {"id": "s36", "nombre": "Kevin Marin Gonzales", "cumple": "08-31", "activo": true},
  {"id": "s37", "nombre": "Rafael Vela Vela", "cumple": "09-03", "dorsal": "28", "activo": true},
  {"id": "s38", "nombre": "Arnold Angulo", "cumple": "09-18", "dorsal": "75", "activo": true},
  {"id": "s39", "nombre": "Yul Leo Tuesta", "cumple": "10-11", "activo": false},
  {"id": "s40", "nombre": "Fausto Luis Inuma Flores", "cumple": "10-16", "dorsal": "12", "cargo": "Coordinador ejecutivo · Capitán", "activo": true},
  {"id": "s41", "nombre": "Henry W. Mozombite N.", "cumple": "10-18", "activo": true},
  {"id": "s42", "nombre": "Jhon Bred", "cumple": "10-20", "dorsal": "6", "activo": true},
  {"id": "s43", "nombre": "Samir Segovia", "cumple": "10-27", "activo": true},
  {"id": "s45", "nombre": "Wilfredo Guevara", "cumple": "11-14", "dorsal": "6", "activo": false},
  {"id": "s46", "nombre": "Teddy H. Gomez Chavez", "cumple": "11-22", "dorsal": "29", "activo": false},
  {"id": "s48", "nombre": "Enrique Bustamante Atoche", "cumple": "12-04", "activo": true},
  {"id": "s49", "nombre": "Renzo David López Soria", "cumple": "12-05", "activo": false},
  {"id": "s50", "nombre": "Elwin Euler Meza Gonzales", "cumple": "12-13", "activo": true},
  {"id": "s51", "nombre": "Elias Eusebio Huamán S.", "cumple": "12-16", "activo": false},
  {"id": "s52", "nombre": "José Luis Torero del Castillo", "cumple": "12-17", "activo": false},
  {"id": "s53", "nombre": "Dany Perales", "cumple": "12-17", "dorsal": "10", "activo": true},
  {"id": "s54", "nombre": "Diego Soria", "cumple": "12-22", "dorsal": "22", "activo": true},
  {"id": "s55", "nombre": "Frank Cody", "cumple": "12-21", "activo": true}
];

/* ---------- Eventos del club (la portada muestra el próximo con su cuenta regresiva) ----------
   fecha "AAAA-MM-DD"; hora "HH:MM" opcional (hora de Perú). Sin hora, el reloj llega a cero
   al empezar el día y ese día muestra "¡Es hoy!".
   Los sorteos ahora son RIFAS DEL PANEL (Rifas → Editar → "Anunciar en la página web"): el panel
   publica publico/eventos y la web muestra eso. Un evento con deRifa: true solo se usa mientras
   ese documento no exista (o sin conexión); el primer administrador que entra lo pasa al panel. */
LO.EVENTOS = [
  { id: "sorteo-ps5-2027", t: "Gran sorteo de una PS5", corto: "Sorteo PS5", fecha: "2027-01-30", hora: "", lugar: "Yurimaguas",
    d: "El club sortea una consola PS5. Compra tu ticket con Yape en la página del sorteo o pídeselo a cualquier asociado.", premio: "ps5",
    premioNombre: "Consola PS5", deRifa: true,
    pagina: "sorteo.html" } // con "pagina", la portada muestra el botón "Ver sorteo" (abre en otra pestaña)
];

/* ---------- Noticias del club (homenajes, comunicados, actividades) ----------
   Salen en la sección "Noticias" de la web, debajo del próximo evento, de la más
   nueva a la más antigua. Estas vienen en el código con su imagen en assets/noticias:
   la primera vez que entra un administrador pasan al panel (Panel → Noticias) y de
   ahí en adelante se editan, se agregan o se quitan desde ahí.
   tipo: homenaje | cumpleanos | comunicado | actividad | logro */
LO.NOTICIAS = [
  {
    id: "homenaje-odontologo-2026", tipo: "homenaje", fecha: "2026-12-04",
    t: "Homenaje por el Día del Odontólogo",
    d: "La Oficina FC reconoce y saluda a sus asociados odontólogos: Dr. James Merino, Dr. Miguel Zegarra, Dr. Ronald Delgado y Dr. Anthony Sarango. Gracias por su vocación, compromiso y valioso aporte a nuestra comunidad.",
    url: "assets/noticias/dia-del-odontologo.webp"
  },
  {
    id: "chocolatada-navidena-2026", tipo: "comunicado", fecha: "2026-12-20",
    t: "Chocolatada navideña del club",
    d: "Nuestra chocolatada se llevará a cabo el 20 de diciembre, con entrega de regalos, panetones y juguetes. El club invita a todos los que deseen integrar la comisión: ayúdanos a generar sonrisas esta Navidad.",
    url: "assets/noticias/chocolatada-navidena.webp"
  }
];

/* ---------- Contacto público del club (pie de la web y página del sorteo) ---------- */
LO.CONTACTO = {
  correo: "laoficinafutbolclub@gmail.com",
  whatsapp: "51982553058", whatsappVer: "982 553 058",
  facebook: "https://www.facebook.com/profile.php?id=61558976011595"
};

/* ---------- Página del sorteo (sorteo.html) ----------
   precio: soles por ticket; mientras sea null, la página pide consultarlo por WhatsApp.
   paquetes: cantidades rápidas del formulario. El comprobante llega por WhatsApp
   (la página no guarda datos de nadie). */
LO.SORTEO = {
  evento: "sorteo-ps5-2027",
  precio: null,
  paquetes: [1, 2, 3, 5, 10],
  yape: { qr: "assets/sorteo/yape-qr.png", titular: "Daniel Augusto Núñez Arévalo" },
  destino: "Lo recaudado suma para construir el Campus La Oficina, la casa propia del club."
};

/* ---------- Reglamento completo (se muestra dentro del panel) ---------- */
LO.REGLAMENTO = [
  {
    id: "deportivas", t: "Normas deportivas", sub: "Modificadas el 16.1.25 y el 13.11.25",
    reglas: [
      "Los encuentros deportivos tienen un propósito recreativo y de esparcimiento: que cada miembro disfrute del juego y regrese a casa con una experiencia positiva. Los partidos son los lunes y viernes, de preferencia exclusiva para los miembros del club. Los ex miembros pueden reincorporarse si no fueron expulsados por faltas graves y/o la mayoría así lo decide.",
      "Cada equipo se conforma por seis (6) jugadores, salvo excepciones.",
      "Cada equipo cuenta con su capitán, quien representa el fair play deportivo.",
      "El capitán de cada equipo reúne la cuota de sus jugadores para el alquiler de la cancha deportiva.",
      "El orden de llegada define a los jugadores de los dos (2) equipos del primer partido.",
      "El 1er partido lo juegan los dos primeros equipos formados por orden de llegada. El 2° partido, el ganador vs. el tercer equipo. El 3er partido, ambos perdedores. El 4° partido, ambos ganadores. En caso de empate, se define por moneda al aire.",
      "Es infracción con penal cuando un jugador toca el balón intencionalmente con la mano dentro del área. Fuera del área, la sanción es saque lateral.",
      "Se prohíbe que los equipos formados por orden de llegada se refuercen con jugadores que llegaron tarde, salvo excepciones y previo pago de la cuota al capitán. Si no ocurre, el capitán responde por la cuota del refuerzo que llamó.",
      "Para los retos oficiales el club cuenta con un capitán oficial, un director técnico y equipo titular y suplente, que representan a la asociación.",
      "Los retos e invitaciones son evaluados por el capitán, el presidente y/o el vicepresidente y/o el director deportivo.",
      "Todas las gestiones deportivas y no deportivas deben ser documentadas y transparentadas. El dinero y/o las ganancias recaudadas son custodiados por el tesorero del club.",
      "Está terminantemente prohibido faltar el respeto (insultar, humillar, agredir física o verbalmente) a compañeros, rivales, público y/o árbitros, dentro y fuera del terreno de juego. El capitán o el presidente llamará la atención de inmediato. La reincidencia en partido recreativo es falta grave; en reto oficial, por única vez, falta muy grave.",
      "Salvo lesión o emergencia justificada e informada al capitán, está prohibido abandonar un partido en curso (recreativo 6 vs 6 o reto oficial 11 vs 11). Dejar al equipo en inferioridad numérica es una falta de respeto a los compañeros.",
      "Queda prohibido usar el nombre, la imagen, el escudo, las actividades o el material gráfico del club como coartada para actividades personales ajenas a él, en especial para encubrir engaños a terceros.",
      "Confirmar asistencia con \"APTO\" (o similar) en los canales oficiales es un compromiso formal. Quien confirma está obligado a asistir; ante caso fortuito o fuerza mayor debe avisar con la mayor antelación al capitán u organizador. Confirmar y no asistir sin aviso es falta leve en partido recreativo y falta grave en reto oficial.",
      "Es obligatorio tomar una fotografía grupal oficial al terminar cada encuentro, con marca de agua de fecha y hora exacta, y compartirla el mismo día en el grupo oficial de WhatsApp y en redes sociales.",
      "En partidos con temporizador, el partido termina en el instante exacto en que suena la alarma. No hay \"última jugada\": nada de lo que ocurra al sonar o después vale.",
      "Si al iniciar la jornada hay 13 o 14 jugadores, el primer partido es 6 vs 6 con los primeros 12 en llegar; el 13 y el 14 esperan. Si llegan jugadores para un tercer equipo, se sigue la regla 6. Si al terminar el primer partido siguen siendo 14, el segundo se juega excepcionalmente 7 vs 7.",
      "Es obligatorio un entrenamiento táctico 11 vs 11 una vez al mes en el Estadio Municipal \"Ricardo Cruzalegui\" de Yurimaguas, organizado por el director deportivo y el capitán.",
      "La recaudación del alquiler de la primera hora es responsabilidad del capitán del club. Con un tercer o cuarto equipo, la responsabilidad pasa a los jugadores que entran a la cancha, que designan un responsable de cobro.",
      "Al terminar cada jornada, todos los presentes deben recoger sus residuos y dejar el lugar de espera limpio. El respeto por el espacio ajeno es extensión del respeto por el club.",
      "Los bienes deportivos del club quedan bajo la custodia directa del capitán oficial, que debe tenerlos disponibles y en buen estado."
    ]
  },
  {
    id: "infracciones", t: "Infracciones y sanciones", sub: "Bajo criterio de proporcionalidad y razonabilidad",
    niveles: [
      { n: "Faltas leves", c: "leve", d: "Afectan el normal desarrollo del juego sin generar conflictos mayores.", items: ["Retrasos injustificados que alteren la programación de los encuentros.", "No pagar la cuota de alquiler sin previo aviso ni justificación.", "Faltas de respeto en partido recreativo.", "Confirmar \"APTO\" y no asistir a un partido recreativo."], s: "Llamado de atención verbal del capitán o del presidente. Si reincide, suspensión de un partido." },
      { n: "Faltas graves", c: "grave", d: "Generan conflictos o afectan la convivencia del grupo.", items: ["Reincidencia de faltas de respeto en partido recreativo.", "No asistir a un reto oficial pese a haber confirmado.", "Incumplimiento reiterado de las reglas deportivas.", "Abandonar el equipo en partido recreativo."], s: "Retiro del orden de prelación para el siguiente partido." },
      { n: "Faltas muy graves", c: "muygrave", d: "Comprometen la integridad física o moral de los miembros.", items: ["Faltas de respeto en reto oficial.", "Agresiones físicas dentro o fuera del campo.", "Apropiarse indebidamente del dinero recaudado en cualquier actividad.", "Abandonar el equipo en partido oficial."], s: "Suspensión de 2 a 4 partidos; si reincide, puede extenderse hasta la expulsión definitiva. El reglamento prevé además la expulsión inmediata y permanente, sin derecho a reincorporación." }
    ]
  },
  {
    id: "whatsapp", t: "Reglas de WhatsApp", sub: "Grupo oficial del club",
    bloques: [
      { n: "Normas de conducta", items: [
        "Respeto y cortesía: tono amigable y constructivo. No se tolera lenguaje ofensivo, insultos, amenazas ni acoso.",
        "Solo se comparten mensajes relacionados con el club y sus actividades.",
        "No se envían imágenes, videos o audios que puedan causar malestar a los miembros.",
        "Privacidad: no se divulga información interna del club sin autorización.",
        "Los avisos importantes se marcan como urgentes y todos deben responder a tiempo.",
        "Los temas que generen controversia se resuelven fuera del grupo; los conflictos personales no se tratan ahí.",
        "Prohibido el spam.",
        "Toda prestación de servicio o venta de producto de un asociado debe ser retribuida.",
        "Se evitan comentarios, acercamientos indebidos y faltas de respeto hacia la pareja de un asociado.",
        "Toda decisión se somete a votación: un miembro de la Junta remite la propuesta, cualquiera puede contraproponer en un plazo prudente y se vota en el grupo. Gana la opción con un mínimo de 15 votos; si ninguna llega, la votación es nula. Si hay empate, segunda ronda entre las empatadas y, si persiste, decide el voto dirimente del presidente.",
        "Las sanciones por incumplir estas reglas se deciden en democracia.",
        "Dorsales: el secretario recibe las solicitudes y respeta el número de temporadas anteriores; un número libre se asigna a quien lo pida primero. Las camisetas se confeccionan solo con el listado oficial."
      ] },
      { n: "Reglas de ingreso", items: [
        "Solo ingresan quienes hayan jugado tres (3) partidos continuos o seis (6) discontinuos con el club en el lapso de un (1) mes.",
        "El ingreso lo aprueba el administrador del grupo de WhatsApp.",
        "Al ingresar, el administrador da la bienvenida al nuevo miembro.",
        "El registro y la participación de los miembros los supervisan el presidente y el tesorero."
      ] },
      { n: "Motivos de salida", items: [
        "Falta de participación: quien se ausente tres (3) veces, continuas o discontinuas, en un (1) mes a partidos y/o reuniones es retirado del grupo, con opción a reingresar.",
        "Incumplir las normas de conducta: expulsión sin opción a reingresar.",
        "Exoneración: previa votación de la Junta, se exonera a quienes muestren actitud altruista y sentido de pertenencia."
      ] },
      { n: "Homenaje de cumpleaños", items: [
        "Todo asociado tiene derecho a figurar en la lista de homenajeados por cumpleaños.",
        "Requisitos: asistir a tres (3) partidos, continuos o discontinuos, antes de la fecha de cumpleaños, y dar su conformidad con siete (7) días de anticipación.",
        "Si no cumple los requisitos, puede ser exonerado por votación de todos los miembros, propuesta siete (7) días antes.",
        "Cada miembro aporta el monto que considere pertinente.",
        "El saldo a favor lo custodia el tesorero hasta que se decida su destino democráticamente.",
        "El homenaje es el último lunes o viernes de cada mes; el homenajeado elige el que mejor le acomode.",
        "Si hay más de un homenajeado, se celebra en un solo día."
      ] }
    ]
  }
];

/* Patrocinadores (logos en assets/patrocinadores, cuadrados 640×640; originales en la carpeta Patrocinadores) */
LO.PATROCINADORES = [
  { id: "aceros-pijuayal", t: "Aceros Pijuayal", d: "" },
  { id: "daniel-nunez-abogados", t: "Daniel Núñez Abogados", d: "Estudio jurídico", url: "https://danielnuab.com" },
  { id: "danper", t: "Danper", d: "Ferretería y agregados" },
  { id: "doble-aa", t: "Doble AA Medios", d: "Canal 32 · Cable Yurimaguas" },
  { id: "dona-rita", t: "Doña Rita", d: "Pollos a la brasa" },
  { id: "grupo-caprichos", t: "Grupo Caprichos", d: "Pastelería · Panadería · Cafetería" },
  { id: "inversiones-loreto", t: "Inversiones Loreto", d: "Colchones y muebles" }
];

/* La marca deportiva del club: el swoosh de Nike, en rojo */
LO.SWOOSH = `<svg class="swoosh" viewBox="0 7.4 24 9.2" fill="currentColor" role="img" aria-label="Nike"><path d="M24 7.8L6.442 15.276c-1.456.616-2.679.925-3.668.925-1.12 0-1.933-.392-2.437-1.177-.317-.504-.41-1.143-.28-1.918.13-.775.476-1.6 1.036-2.478.467-.71 1.232-1.643 2.297-2.8a6.122 6.122 0 0 0-.784 1.848c-.28 1.195-.028 2.072.756 2.632.373.261.886.392 1.54.392.522 0 1.11-.084 1.764-.252L24 7.8z"/></svg>`;

/* Uniforme 2026 (fotos en assets/uniforme; originales en la carpeta Uniforme).
   x, y = posición del punto sobre la foto de la vitrina, en % */
LO.UNIFORME = {
  temporada: 2026,
  piezas: [
    { t: "Escudo dorado", d: "El escudo del club en dorado, a la altura del corazón.", x: 57.1, y: 34.7 },
    { t: "Swoosh dorado", d: "La marca deportiva del club, en dorado sobre el negro.", x: 46.1, y: 34.1 },
    { t: "Cuello en V", d: "Rojo, con un filete dorado que enmarca el escote.", x: 50.5, y: 27.8 },
    { t: "Mangas y costados rojos", d: "Una línea blanca dibuja el pecho y separa el negro del rojo.", x: 63.6, y: 40.2 },
    { t: "Short negro", d: "Con ribete rojo, escudo y swoosh dorados.", x: 44.4, y: 77.2 },
    { t: "Medias rojas", d: "Rojo pleno, con el swoosh en blanco.", x: 68, y: 63.4 }
  ],
  colores: [
    { t: "Negro", c: "#151417" },
    { t: "Rojo", c: "#c8161d" },
    { t: "Dorado", c: "#e2b53c" },
    { t: "Blanco", c: "#f4f1ec" }
  ]
};
