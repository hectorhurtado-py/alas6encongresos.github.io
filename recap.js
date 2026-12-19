// Hora a la que se desbloquea el recap, con la zona horaria de España
// (+01:00 en invierno, +02:00 en verano). Borra la línea para quitar el candado.
const RECAP_DESBLOQUEO = "2026-12-19T19:00:00+01:00";

// Mensajes totales del grupo (los porcentajes se calculan sobre este número)
const TOTAL_MENSAJES = 16346;

// Palabras más usadas, de más a menos (veces que se han dicho)
const TOP_PALABRAS = [["bro", 147], ["loco", 144], ["casa", 98], ["real", 97], ["gente", 91]];
const COLORES_PALABRAS = ["azul", "verde", "amarillo", "rosa", "lila"]; // del 1.º al 5.º

// Ranking de mensajes, de más a menos
const TOP_MENSAJES = [["Candela", 7580], ["Héctor", 3919], ["Tyra", 2232], ["Julián", 1798], ["Adriana", 694]];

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
//  puesto:    con "ranking", revela ese puesto y los de abajo (5 = el último, 1 = el primero)
//  efecto:    cómo entra el texto grande: subir (por defecto), pop, golpe o lento
//  confeti:   true para que salte confeti
//  color:     azul, amarillo, rosa, lila, tinta, frambuesa o verde
//
//  Con *asteriscos* el texto sale en cursiva.
// ============================================================
const RECAP = [
  { grande: "Recap 2026", efecto: "pop", confeti: true, color: "azul" },
  { titulo: "Frase del año", grande: "“Ángel García te amo x4”", nota: "Cuando *Tyra* se encontró a Ángel García en halloween y le dijo “te amo” 4 veces.", efecto: "subir", confeti: true, color: "amarillo" },
  { titulo: "La más habladora:", grande: "*Candela*", nota: "(la que más frases ha inventado)", efecto: "pop", confeti: true, color: "rosa" },
  { titulo: "Mensajes en el grupo:", contador: TOTAL_MENSAJES, confeti: true, color: "azul" },
  // Una diapositiva por puesto, del último al primero: cada una revela a una persona
  ...TOP_MENSAJES.map((_, i) => {
    const puesto = TOP_MENSAJES.length - i;
    const persona = MALDICIONES.find((m) => m.nombre === TOP_MENSAJES[puesto - 1][0]);
    return { titulo: "Mensajes enviados:", total: TOTAL_MENSAJES, ranking: TOP_MENSAJES, puesto, color: "p-" + (persona ? persona.color : "azul") };
  }),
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
