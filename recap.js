// Hora a la que se desbloquea el recap, con la zona horaria de España
// (+01:00 en invierno, +02:00 en verano). Borra la línea para quitar el candado.
const RECAP_DESBLOQUEO = "2026-12-19T19:00:00+01:00";

// Código para ver el recap: cada móvil lo pone una vez y se queda guardado.
// Va dentro de la web, así que solo aparta a los curiosos. Borra la línea para quitarlo.
const RECAP_CODIGO = "RECAP26";

// Mensajes totales del grupo (los porcentajes se calculan sobre este número)
const TOTAL_MENSAJES = 16346;

// Palabras más usadas, de más a menos (veces que se han dicho)
const TOP_PALABRAS = [["bro", 147], ["loco", 144], ["casa", 98], ["real", 97], ["gente", 91]];
const COLORES_PALABRAS = ["azul", "verde", "amarillo", "rosa", "lila"]; // del 1.º al 5.º

// Quién abre más conversaciones (escribir tras 3 horas o más de silencio en el grupo)
const TOTAL_CONVERSACIONES = 410;
const TOP_ABRE = [["Héctor", 169], ["Candela", 158], ["Tyra", 49]];

// Mensajes por hora del día (de 00h a 23h), contados del chat
const MENSAJES_POR_HORA = [809, 278, 126, 127, 16, 35, 50, 354, 126, 107, 213, 323, 634, 1058, 1493, 1130, 903, 881, 1416, 1095, 1024, 1363, 1668, 1117];

// A partir de ahí se calculan solos: la mejor franja de 2 horas, la hora exacta
// más activa dentro de ella, y los otros picos del día (sin contar horas vecinas)
const fmt = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
const dosCifras = (h) => String(h % 24).padStart(2, "0");
const VENTANA = MENSAJES_POR_HORA.map((_, h) => MENSAJES_POR_HORA[h] + MENSAJES_POR_HORA[(h + 1) % 24]);
const INICIO_FRANJA = VENTANA.indexOf(Math.max(...VENTANA));
const HORA_PICO = MENSAJES_POR_HORA[INICIO_FRANJA] >= MENSAJES_POR_HORA[(INICIO_FRANJA + 1) % 24] ? INICIO_FRANJA : (INICIO_FRANJA + 1) % 24;
const PICOS_HORAS = (() => {
  const orden = MENSAJES_POR_HORA.map((v, h) => [v, h]).sort((a, b) => b[0] - a[0]);
  const elegidas = [];
  for (const [, h] of orden) {
    if (elegidas.every((o) => Math.min(Math.abs(h - o), 24 - Math.abs(h - o)) > 2)) elegidas.push(h);
    if (elegidas.length === 3) break;
  }
  return elegidas;
})();
const NOTA_HORA = `${fmt(Math.max(...VENTANA))} mensajes entre las ${dosCifras(INICIO_FRANJA)}:00 y las ${dosCifras(INICIO_FRANJA + 2)}:00 (el ${(Math.max(...VENTANA) / TOTAL_MENSAJES * 100).toFixed(1).replace(".", ",")}\u00a0% de todo el chat)`;

// Ranking de mensajes, de más a menos
const TOP_MENSAJES = [["Candela", 7580], ["Héctor", 3919], ["Tyra", 2322], ["Julián", 1798], ["Adriana", 694]];

// Mensajes por mes, contados del chat: del primer mes del grupo (abril de 2025) al último (diciembre de 2026).
// Los meses sin mensajes van a 0. El último mes está incompleto, llega hasta cuando se exportó el chat.
const PRIMER_MES = [2025, 4]; // [año, mes]
const MENSAJES_POR_MES = [134, 105, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1567, 1862, 2241, 1441, 1442, 2204, 2621, 1978, 748];
const NOMBRES_MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const nombreMes = (i) => NOMBRES_MESES[(PRIMER_MES[1] - 1 + i) % 12];
const anioMes = (i) => PRIMER_MES[0] + Math.floor((PRIMER_MES[1] - 1 + i) / 12);
// Los tres meses con más mensajes, de más a menos
const PICOS_MESES = MENSAJES_POR_MES.map((n, i) => [n, i]).sort((a, b) => b[0] - a[0]).slice(0, 3).map(([, i]) => i);
const TOP_MESES = PICOS_MESES.map((i) => [nombreMes(i), MENSAJES_POR_MES[i]]);
const COLORES_MESES = ["frambuesa", "azul", "rosa"]; // del 1.º al 3.º

// ============================================================
//  RECAP: cada elemento es una diapositiva, en orden.
//
//  titulo:    texto pequeño de arriba (sin punto final)
//  grande:    texto grande
//  nota:      texto pequeño de abajo
//  frases:    lista de frases que salen en burbujas, escritas tal cual
//  maldicion: nombre de quien tiene la maldición que sale en grande
//  contador:  número que sube desde 0 hasta ese valor
//  ranking:   lista de [nombre, mensajes]; con "total" calcula el porcentaje de cada uno
//  unidad:    texto tras el número si no hay "total" (por ejemplo "veces")
//  enorme:    true para que el texto grande ocupe casi todo el ancho (para un dato corto)
//  chat:      lista de [nombre, mensaje] que salen como un chat, uno a uno
//  puntos:    true para que aparezcan tres puntos suspensivos, uno a uno, tras el texto grande
//  grafico:   "horas" dibuja el gráfico de mensajes por hora (con "horas" y "picos");
//             "meses" dibuja el de mensajes por mes (con "meses" y "picos")
//  ancho:     true da más sitio a los nombres largos en un ranking (por ejemplo, meses)
//  confeti:   false evita el confeti del primer puesto en un ranking
//  puesto:    con "ranking", revela ese puesto y los de abajo (5 = el último, 1 = el primero)
//  efecto:    cómo entra el texto grande: subir (por defecto), pop, golpe o lento
//  confeti:   true para que salte confeti
//  color:     azul, amarillo, rosa, lila, tinta, frambuesa o verde
//
//  Con *asteriscos* el texto sale en cursiva.
// ============================================================
const RECAP = [
  { grande: "Recap 2026", efecto: "pop", confeti: true, color: "azul" },
  { titulo: "Todo empezó el:", grande: "25 de abril de 2025", nota: "Julián creó el grupo “Hurtado te va a dar cáncer”", efecto: "subir", color: "tinta" },
  { titulo: "Los primeros mensajes:", chat: [["Candela", "Hola Hurtado"], ["Héctor", "Que"], ["Héctor", "Cual es el propósito de este grupo"], ["Héctor", "Alguien queda esta tarde?"], ["Candela", "Yo"]], color: "verde" },
  { titulo: "Frase del año", grande: "“Ángel García te amo x4”", nota: "Cuando *Tyra* se encontró a Ángel García en halloween y le dijo “te amo” 4 veces.", efecto: "subir", confeti: true, color: "amarillo" },
  { titulo: "La más habladora:", grande: "*Candela*", nota: "(la que más frases ha inventado)", efecto: "pop", confeti: true, color: "rosa" },
  { titulo: "Mensajes en el grupo:", contador: TOTAL_MENSAJES, confeti: true, color: "azul" },
  // Una diapositiva por puesto, del último al primero: cada una revela a una persona
  ...TOP_MENSAJES.map((_, i) => {
    const puesto = TOP_MENSAJES.length - i;
    const persona = MALDICIONES.find((m) => m.nombre === TOP_MENSAJES[puesto - 1][0]);
    return { titulo: "Mensajes enviados:", total: TOTAL_MENSAJES, ranking: TOP_MENSAJES, puesto, color: "p-" + (persona ? persona.color : "azul") };
  }),
  // Quién abre más conversaciones: del 3.º al 1.º, sin confeti
  ...TOP_ABRE.map((_, i) => {
    const puesto = TOP_ABRE.length - i;
    const persona = MALDICIONES.find((m) => m.nombre === TOP_ABRE[puesto - 1][0]);
    return { titulo: "Quién abre más conversaciones:", total: TOTAL_CONVERSACIONES, ranking: TOP_ABRE, puesto, confeti: false, color: "p-" + (persona ? persona.color : "azul") };
  }),
  // La hora más activa, en tres diapositivas: suspense, reveal y gráfico
  { grande: "Y la hora más activa fue", puntos: true, efecto: "lento", color: "tinta" },
  { titulo: "La hora más activa:", grande: dosCifras(HORA_PICO) + ":00", nota: NOTA_HORA, efecto: "pop", enorme: true, confeti: true, color: "amarillo" },
  { titulo: "Mensajes a lo largo del día:", grafico: "horas", horas: MENSAJES_POR_HORA, picos: PICOS_HORAS, color: "lila" },
  // Los meses con más mensajes: del 3.º al 1.º, y después el gráfico de todos los meses
  ...TOP_MESES.map((_, i) => {
    const puesto = TOP_MESES.length - i;
    return { titulo: "Meses en los que más hablamos:", ranking: TOP_MESES, total: TOTAL_MENSAJES, puesto, confeti: false, ancho: true, color: COLORES_MESES[puesto - 1] };
  }),
  { titulo: "Mensajes por mes:", grafico: "meses", meses: MENSAJES_POR_MES, picos: PICOS_MESES, color: "verde" },
  // Lo mismo con las palabras: una diapositiva por puesto, del último al primero
  ...TOP_PALABRAS.map((_, i) => {
    const puesto = TOP_PALABRAS.length - i;
    return { titulo: "Palabras más usadas:", ranking: TOP_PALABRAS, unidad: "veces", puesto, color: COLORES_PALABRAS[puesto - 1] };
  }),
  { titulo: "Momento espiritual del año 🙏", frases: ["Oh, estás haciendo magia", "¿Qué opináis de Dios?", "Bismillah, Inshallah"], color: "lila" },
  { grande: "Mención honorable a Isabel por estar con nosotros espiritualmente", efecto: "lento", color: "tinta" },
  { titulo: "Maldición del año:", maldicion: "Candela", nota: "Es muy tocho hermana, míratelo pq algo estás haciendo mal", efecto: "golpe", color: "frambuesa" },
  { titulo: "Lugar del año:", grande: "Monjo", efecto: "pop", confeti: true, color: "verde" },
  { titulo: "Mención deshonrosa a Isabel:", grande: "na en vdd te tenías que ir", efecto: "golpe", color: "azul" },
];
