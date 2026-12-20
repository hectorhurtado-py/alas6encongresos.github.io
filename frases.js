// ============================================================
//  AQUÍ ESTÁN LAS FRASES. Para añadir una, copia una línea y cámbiala.
//
//  texto:   la frase tal cual
//  autor:   quién la dijo. Si hay varias respuestas válidas, usa una lista:
//           autor: ["Héctor", "Candela"]
//  enJuego: pon false para que salga en la lista pero NO en el juego
//  nota:    comentario que aparece tras responder (solo si hay una única
//           respuesta válida)
//  recap:   (opcional) etiqueta para que la frase salga en una diapositiva
//           del recap, por ejemplo recap: "espiritual"
//  opciones: (opcional) lista fija de 4 respuestas, si no quieres que se
//           generen solas
// ============================================================

const NOMBRE_GRUPO = "Frases del grupo";

// Opciones falsas habituales del juego
const GRUPO = ["Candela", "Adriana", "Tyra", "Héctor"];

// Opciones falsas que salen solo de vez en cuando
const OCASIONALES = ["Ángel", "Julián"];

// Probabilidad (de 0 a 1) de que una pregunta incluya una opción ocasional
const PROB_OCASIONAL = 0.3;

// Cuántas frases tiene cada partida (0 = todas las del juego)
const RONDAS = 0;

const FRASES = [
  { texto: "Oh, estás haciendo magia", autor: "Un meme de TikTok", nota: "Era un meme de TikTok.", recap: "espiritual" },
  { texto: "Julián mogged", autor: "Candela" },
  { texto: "Monjo mi casita", autor: "Héctor" },
  { texto: "Yo no sé de política", autor: "Candela" },
  { texto: "Dedos en casa de Héctor", enJuego: false },
  { texto: "67!!!!!!", autor: "Ángel" },
  { texto: "Tema Isabel", autor: "Candela" },
  { texto: "Julián PP", autor: "Candela" },
  { texto: "¿Qué opináis de Dios?", autor: "Una pareja del parque patos", nota: "Nos lo preguntó una pareja en el parque patos.", recap: "espiritual" },
  { texto: "Dopaminia y Hepotirmio", autor: "Héctor" },
  { texto: "FP de moggeo", autor: "Candela" },
  { texto: "Ángel García te amo 4x", autor: "Tyra" },
  { texto: "We love Trump", autor: ["Nicki Minaj", "Héctor"] },
  { texto: "Henry Jarrison 1996", autor: "Adriana" },
  { texto: "FP de dejar en visto a Candela", autor: "Candela" },
  { texto: "Por paloma mensajera", enJuego: false },
  { texto: "Objetivo twink del PP", autor: ["Héctor", "Candela"] },
  { texto: "Objetivo Paulo (derogar la ley trans)", autor: ["Héctor", "Candela"] },
  { texto: "Héctorfolo de pan", autor: "Candela" },
  { texto: "Ya, pero porfi, dame papel", autor: "Candela" },
  { texto: "Candela de clase", autor: ["Héctor", "Adriana"] },
  { texto: "Bismillah, Inshallah", autor: "Héctor", recap: "espiritual" },
  { texto: "¿¿Es real??", autor: ["Julián", "Héctor"] },
  { texto: "Referencia", autor: "Héctor" },
  { texto: "te corto la tijera", autor: "Adriana" },
  { texto: "pues eso, bueno, ¿qué te iba a decir? No sé, pues eso", autor: "Candela" },
];

// ============================================================
//  MALDICIONES (las tarjetas que giran encima de las frases)
//  color: morado, rosa, grafito, verde o azul (paletas en style.css)
// ============================================================
const MALDICIONES = [
  { nombre: "Tyra", color: "morado", maldicion: "Nadie nunca le cuenta lo que pasa." },
  { nombre: "Candela", color: "rosa", maldicion: "Nadie le contesta en los grupos." },
  { nombre: "Héctor", color: "grafito", maldicion: "Si tiene algo que ver con el amor, le sale mal." },
  { nombre: "Julián", color: "verde", maldicion: "Las cacas de su perro huelen a vómito humano." },
  { nombre: "Adriana", color: "azul", maldicion: "Alguien eructa cada vez que habla." },
];
