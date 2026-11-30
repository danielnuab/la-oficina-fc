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
