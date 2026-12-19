// ============================================================
//  RECAP: cada elemento es una diapositiva, en orden.
//
//  titulo:    texto pequeño de arriba (sin punto final)
//  grande:    texto grande
//  nota:      texto pequeño de abajo
//  frases:    saca en burbujas las frases con esa etiqueta "recap"
//             (se pone en frases.js, por ejemplo recap: "espiritual")
//  maldicion: nombre de quien tiene la maldición que sale en grande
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
  { titulo: "Momento espiritual del año 🙏", frases: "espiritual", color: "lila" },
  { grande: "Mención honorable a Isabel por estar con nosotros espiritualmente", efecto: "lento", color: "tinta" },
  { titulo: "Maldición del año:", maldicion: "Candela", nota: "Es muy tocho hermana, míratelo pq algo estás haciendo mal", efecto: "golpe", color: "frambuesa" },
  { titulo: "Lugar del año:", grande: "Monjo", efecto: "pop", confeti: true, color: "verde" },
  { titulo: "Mención deshonrosa a Isabel:", grande: "na en vdd te tenías que ir", efecto: "golpe", color: "azul" },
];
