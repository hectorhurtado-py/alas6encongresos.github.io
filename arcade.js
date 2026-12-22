/* ---------- Estilo arcade: caras en pixel art, maldiciones, sonido ---------- */
// Se carga después de script.js (usa $, el, quieto, MALDICIONES) y antes de semanal.js (usa cara).

/* ---- Caras: sprites de 16x16 con una paleta común ---- */
// Todas las caras comparten contorno, piel, mejillas, ojos y boca. Solo cambian el pelo y la ropa.
const BASE = { K: "#0d0b2e", S: "#ffd2a8", D: "#e9a67c", P: "#ff9ab0", R: "#e0375f", E: "#0d0b2e", Y: "#ffd84d", W: "#ffffff" };

const PERSONAS = {
  Tyra:    { H: "#7b4fe0", L: "#a98bff", h: "#5a35b0", C: "#5a35b0", c: "#7b4fe0", bg: "#2a1d63", acento: "#a98bff" },
  Candela: { H: "#ff8fbf", L: "#ffc2dc", h: "#d95f94", C: "#ff8fbf", c: "#ffc2dc", bg: "#5a2150", acento: "#ff8fbf" },
  "Héctor": { H: "#2b2b3a", L: "#5a5a74", h: "#1b1b26", C: "#3a3a4c", c: "#5a5a70", bg: "#4a4f78", acento: "#e8e8f0" },
  "Julián": { H: "#1f9d5a", L: "#5ce08f", h: "#146b3c", C: "#1f9d5a", c: "#5ce08f", bg: "#1d4a3a", acento: "#5ce08f", fuera: true },
  Adriana: { H: "#8fd3ff", L: "#d2efff", h: "#5aa9dd", C: "#5aa9dd", c: "#8fd3ff", bg: "#24497a", acento: "#8fd3ff" },
};

// '.' es el fondo. Cada fila tiene 16 caracteres.
const SPRITES = {
  Tyra: [
    "................",
    "....KKKKKKKK....",
    "..KKHHHHHHHHKK..",
    ".KHHHLHHHHLHHHK.",
    ".KHHLHHSSHHLHHK.",
    ".KHHHSSSSSSHHHK.",
    ".KHHHSSSSSSHHHK.",
    ".KHHSESSSSESHHK.",
    ".KHHSESSSSESHHK.",
    ".KHHSPSSSSPSHHK.",
    ".KHHSSRSSRSSHHK.",
    ".KHHSSSRRSSSHHK.",
    ".KHHKSSSSSSKHHK.",
    ".KHHHKKKKKKHHHK.",
    ".KHHCDDDDDDCHHK.",
    ".KHCCCCCCCCCCHK.",
  ],
  Candela: [
    "................",
    "....KKKKKKKK....",
    "...KHHLLHHHHK...",
    "...KHHHHHHHHK...",
    "...KHHSSSSHHK...",
    ".KYKHSSSSSSHKYK.",
    "KHHKHSSSSSSHKHHK",
    "KHLKSESSSSESKLHK",
    "KHHKSESSSSESKHHK",
    "KHHKSPSSSSPSKHHK",
    ".KHKSSRSSRSSKHK.",
    ".KHKSSSRRSSSKHK.",
    "..KKKSSSSSSKKK..",
    "....KKKKKKKK....",
    "..KCCDDDDDDCCK..",
    ".KCCCCcCCcCCCCK.",
  ],
  "Héctor": [
    "................",
    "....KKHKKHKK....",
    "...KHHHHHHHHK...",
    "...KHLHHHHLHK...",
    "...KHHHHHHHHK...",
    "...KHHSSSSHHK...",
    "...KSSSSSSSSK...",
    "...KSESSSSESK...",
    "...KSESSSSESK...",
    "...KSPSSSSPSK...",
    "...KSSRSSRSSK...",
    "...KSSSRRSSSK...",
    "....KSSSSSSK....",
    "....KKKKKKKK....",
    "..KCCDDDDDDCCK..",
    ".KCCCCcCCcCCCCK.",
  ],
  "Julián": [
    "................",
    "....KKKKKKKK....",
    "...KHHLLHHHHK...",
    "...KHHHHHHHHK...",
    "...KHHHHHHHHK...",
    ".KKKhhhhhhhhKK..",
    "...KSSSSSSSSK...",
    "...KSESSSSESK...",
    "...KSESSSSESK...",
    "...KSPSSSSPSK...",
    "...KSSRSSRSSK...",
    "...KSSSRRSSSK...",
    "....KSSSSSSK....",
    "....KKKKKKKK....",
    "..KCCDDDDDDCCK..",
    ".KCCCCcCCcCCCCK.",
  ],
  Adriana: [
    "................",
    "....KKKKKKKK....",
    "..KKHHHLLHHHKK..",
    ".KHHHHHHHHHHHHK.",
    ".KHHYHHHHHHSSHK.",
    ".KHHHSSSSSSHHHK.",
    ".KHHHSSSSSSHHHK.",
    ".KHHSESSSSESHHK.",
    ".KHHSESSSSESHHK.",
    ".KHHSPSSSSPSHHK.",
    ".KHHSSRSSRSSHHK.",
    ".KHHSSSRRSSSHHK.",
    ".KHKKSSSSSSKKHK.",
    "..KKHKKKKKKHKK..",
    "..KCCDDDDDDCCK..",
    ".KCCCCcCCcCCCCK.",
  ],
};

// La cruz de Julián: pixeles a mano alzada, trazos de distinto grosor y con alguna mancha suelta.
const CRUZ = [
  "................",
  ".RR.........R...",
  "..RRR.......RR..",
  "...RRR.....RR...",
  "....RR....RRR...",
  ".....RRR.RR.....",
  "......RRRR......",
  "......RRR.......",
  ".....RRRRR......",
  "....RR..RRR.....",
  "...RRR...RRRR...",
  "..RR......RR.R..",
  "..R........RRR..",
  ".R..........R...",
  "................",
  "................",
];

const ROJO_CRUZ = "#e0375f";

function mezclaHex(a, b, t) {
  const n = (h, i) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  return "#" + [0, 1, 2].map((i) => Math.round(n(a, i) * (1 - t) + n(b, i) * t).toString(16).padStart(2, "0")).join("");
}

// Una ruta SVG por color: cada tramo horizontal de píxeles iguales es un rectángulo
function trazos(filas, color) {
  const rutas = {};
  filas.forEach((fila, y) => {
    let x = 0;
    while (x < fila.length) {
      const ch = fila[x];
      let fin = x;
      while (fin + 1 < fila.length && fila[fin + 1] === ch) fin++;
      const c = color(ch);
      if (c) (rutas[c] = rutas[c] || []).push(`M${x} ${y}h${fin - x + 1}v1h-${fin - x + 1}z`);
      x = fin + 1;
    }
  });
  return Object.entries(rutas).map(([c, d]) => `<path fill="${c}" d="${d.join("")}"/>`).join("");
}

const cacheCaras = {};
function svgCara(nombre) {
  if (cacheCaras[nombre]) return cacheCaras[nombre];
  const p = PERSONAS[nombre];
  const filas = SPRITES[nombre];
  if (!p || !filas) return "";
  // Quien ya no está: los colores se apagan hacia un gris, el contorno se queda
  const paso = (c) => (p.fuera && c !== BASE.K ? mezclaHex(c, "#6c6c84", 0.45) : c);
  const color = (ch) => {
    if (ch === ".") return null;
    if (BASE[ch]) return paso(BASE[ch]);
    return paso(p[ch]);
  };
  let dentro = `<rect width="16" height="16" fill="${paso(p.bg)}"/>` + trazos(filas, color);
  if (p.fuera) {
    // Contorno oscuro alrededor de cada píxel rojo para que se lea sobre cualquier cara
    const rojo = new Set();
    CRUZ.forEach((f, y) => [...f].forEach((ch, x) => { if (ch === "R") rojo.add(x + "," + y); }));
    const borde = CRUZ.map((f, y) => [...f].map((ch, x) => {
      if (ch === "R") return "R";
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (rojo.has(x + dx + "," + (y + dy))) return "K";
      return ".";
    }).join(""));
    dentro += trazos(borde, (ch) => (ch === "R" ? ROJO_CRUZ : ch === "K" ? BASE.K : null));
  }
  const svg = `<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true" focusable="false">${dentro}</svg>`;
  cacheCaras[nombre] = svg;
  return svg;
}

// La misma cara, dibujada en un lienzo (para la imagen de resultados). lado: múltiplo de 16.
function pintarCara(ctx, nombre, x, y, lado) {
  const p = PERSONAS[nombre];
  const filas = SPRITES[nombre];
  if (!p || !filas) return false;
  const k = lado / 16;
  const paso = (c) => (p.fuera && c !== BASE.K ? mezclaHex(c, "#6c6c84", 0.45) : c);
  ctx.fillStyle = paso(p.bg);
  ctx.fillRect(x, y, lado, lado);
  filas.forEach((fila, j) => [...fila].forEach((ch, i) => {
    if (ch === ".") return;
    ctx.fillStyle = paso(BASE[ch] || p[ch]);
    ctx.fillRect(x + i * k, y + j * k, k, k);
  }));
  if (p.fuera) {
    const rojo = new Set();
    CRUZ.forEach((f, j) => [...f].forEach((ch, i) => { if (ch === "R") rojo.add(i + "," + j); }));
    CRUZ.forEach((f, j) => [...f].forEach((ch, i) => {
      let c = null;
      if (ch === "R") c = ROJO_CRUZ;
      else {
        for (let dy = -1; dy <= 1 && !c; dy++) for (let dx = -1; dx <= 1; dx++) if (rojo.has(i + dx + "," + (j + dy))) { c = BASE.K; break; }
      }
      if (c) { ctx.fillStyle = c; ctx.fillRect(x + i * k, y + j * k, k, k); }
    }));
  }
  return true;
}

function cara(nombre, extra) {
  const s = el("span", "cara" + (extra ? " " + extra : "") + (PERSONAS[nombre] && PERSONAS[nombre].fuera ? " fuera" : ""));
  s.innerHTML = svgCara(nombre);
  return s;
}

/* ---- Sonido: sintetizado con WebAudio, sin archivos ---- */
const Sonido = (() => {
  const CLAVE = "sonido_off";
  let ctx = null;
  let apagado = false;
  try { apagado = localStorage.getItem(CLAVE) === "1"; } catch (e) { /* sin almacenamiento */ }

  function contexto() {
    if (!ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      try { ctx = new C(); } catch (e) { return null; }
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  }

  // Cada nota: [frecuencia, inicio (s), duración (s), onda, volumen, frecuencia final]
  function nota(c, [f, t, d, onda = "square", vol = 0.045, f2]) {
    const o = c.createOscillator();
    const g = c.createGain();
    const t0 = c.currentTime + t;
    o.type = onda;
    o.frequency.setValueAtTime(f, t0);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + d);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    o.connect(g).connect(c.destination);
    o.start(t0);
    o.stop(t0 + d + 0.02);
  }

  const ARPEGIO = [523, 659, 784, 1047];
  const EFECTOS = {
    toque: [[660, 0, 0.05]],
    pestana: [[523, 0, 0.05], [784, 0.05, 0.07]],
    abrir: [[392, 0, 0.06], [587, 0.06, 0.06], [784, 0.12, 0.1]],
    cerrar: [[784, 0, 0.05], [523, 0.05, 0.05], [392, 0.1, 0.08]],
    tecla: [[1040, 0, 0.02, "square", 0.022]],
    moneda: [[988, 0, 0.07], [1319, 0.07, 0.22]],
    ok: ARPEGIO.map((f, i) => [f, i * 0.07, 0.09]),
    mal: [[247, 0, 0.14, "sawtooth", 0.05, 160], [165, 0.13, 0.26, "sawtooth", 0.05, 80]],
    revelar: [523, 659, 784, 659, 784, 1047, 1319].map((f, i) => [f, i * 0.085, 0.11]),
    fin_bien: [523, 523, 523, 659, 784, 659, 784, 1047].map((f, i) => [f, i * 0.1, 0.13]),
    fin_mal: [392, 349, 330, 262].map((f, i) => [f, i * 0.16, 0.2, "triangle", 0.06]),
    activar: [[784, 0, 0.06], [1047, 0.06, 0.1]],
  };

  return {
    get apagado() { return apagado; },
    poner(valor) {
      apagado = !valor;
      try { localStorage.setItem(CLAVE, apagado ? "1" : "0"); } catch (e) { /* idem */ }
      if (!apagado) this.tocar("activar");
    },
    tocar(nombre) {
      if (apagado) return;
      const notas = EFECTOS[nombre];
      const c = notas && contexto();
      if (!c) return;
      try { notas.forEach((n) => nota(c, n)); } catch (e) { /* un fallo de audio nunca debe romper la web */ }
    },
  };
})();

/* ---- Selector de personajes y burbujas de maldición ---- */
function iniciarElenco() {
  const raiz = $("#elenco");
  if (!raiz) return;

  const cab = el("div", "el-cab");
  cab.append(el("h2", "", "Las maldiciones"));
  const son = el("button", "el-son");
  son.type = "button";
  const pintarSon = () => {
    son.setAttribute("aria-pressed", Sonido.apagado ? "false" : "true");
    son.textContent = Sonido.apagado ? "Sonido: no" : "Sonido: sí";
  };
  pintarSon();
  son.onclick = () => { Sonido.poner(Sonido.apagado); pintarSon(); };
  cab.append(son);

  const pista = el("p", "el-pista", "Toca a alguien para ver su maldición");
  const rejilla = el("div", "el-rejilla");
  rejilla.setAttribute("role", "group");
  rejilla.setAttribute("aria-label", "Personajes");

  const marco = el("div", "el-marco");
  const interior = el("div", "el-interior");
  const bocadillo = el("div", "bocadillo");
  bocadillo.id = "bocadillo";
  bocadillo.setAttribute("role", "region");
  bocadillo.setAttribute("aria-live", "polite");
  const cola = el("span", "cola");
  cola.setAttribute("aria-hidden", "true");
  const quien = el("p", "bo-quien");
  const texto = el("p", "bo-texto");
  const flecha = el("span", "bo-flecha");
  flecha.setAttribute("aria-hidden", "true");
  bocadillo.append(cola, quien, texto, flecha);
  interior.append(bocadillo);
  marco.append(interior);

  let abierta = null;
  let escribiendo = 0;
  const fichas = new Map();

  function colocarCola() {
    if (!abierta) return;
    const f = fichas.get(abierta);
    const r = f.getBoundingClientRect();
    const m = marco.getBoundingClientRect();
    marco.style.setProperty("--x", Math.round(r.left - m.left + r.width / 2) + "px");
  }

  // El texto se escribe letra a letra, pero el hueco ya está reservado: nada se mueve mientras tanto
  function escribir(completo) {
    clearInterval(escribiendo);
    texto.replaceChildren();
    const visible = el("span", "bo-visible");
    const resto = el("span", "bo-resto", completo);
    const lector = el("span", "solo-lector", completo);
    visible.setAttribute("aria-hidden", "true");
    resto.setAttribute("aria-hidden", "true");
    texto.append(lector, visible, resto);
    if (quieto) { visible.textContent = completo; resto.textContent = ""; return; }
    let i = 0;
    escribiendo = setInterval(() => {
      i += 1;
      visible.textContent = completo.slice(0, i);
      resto.textContent = completo.slice(i);
      if (i % 2 === 0 && completo[i - 1] !== " ") Sonido.tocar("tecla");
      if (i >= completo.length) clearInterval(escribiendo);
    }, 22);
  }

  function abrir(nombre) {
    const m = MALDICIONES.find((x) => x.nombre === nombre);
    if (!m) return;
    const cambia = abierta && abierta !== nombre;
    abierta = nombre;
    fichas.forEach((f, n) => {
      f.setAttribute("aria-expanded", n === nombre ? "true" : "false");
      f.classList.toggle("activa", n === nombre);
    });
    marco.style.setProperty("--cc", (PERSONAS[nombre] || {}).acento || "#fff");
    quien.replaceChildren(cara(nombre, "mini"), el("span", "", nombre));
    escribir(m.maldicion);
    marco.classList.add("abierto");
    colocarCola();
    Sonido.tocar(cambia ? "toque" : "abrir");
  }

  function cerrar(sonido = true) {
    if (!abierta) return;
    clearInterval(escribiendo);
    const f = fichas.get(abierta);
    abierta = null;
    fichas.forEach((x) => { x.setAttribute("aria-expanded", "false"); x.classList.remove("activa"); });
    marco.classList.remove("abierto");
    if (sonido) Sonido.tocar("cerrar");
    return f;
  }

  MALDICIONES.forEach((m) => {
    const b = el("button", "el-ficha");
    b.type = "button";
    b.dataset.nombre = m.nombre;
    b.setAttribute("aria-expanded", "false");
    b.setAttribute("aria-controls", "bocadillo");
    const fuera = PERSONAS[m.nombre] && PERSONAS[m.nombre].fuera;
    if (fuera) b.setAttribute("aria-label", `${m.nombre}, ya no está en el grupo`);
    b.style.setProperty("--cc", (PERSONAS[m.nombre] || {}).acento || "#fff");
    b.append(cara(m.nombre), el("span", "el-nombre", m.nombre));
    b.onclick = () => (abierta === m.nombre ? cerrar() : abrir(m.nombre));
    fichas.set(m.nombre, b);
    rejilla.append(b);
  });

  raiz.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && abierta) { const f = cerrar(); if (f) f.focus(); }
  });
  addEventListener("resize", colocarCola);
  raiz.append(cab, pista, rejilla, marco);
}

iniciarElenco();

/* ---- Sonidos de la web: botones, juego y resultados ---- */
document.addEventListener("click", (e) => {
  const b = e.target.closest && e.target.closest("button");
  if (!b || b.disabled) return;
  if (b.closest("#recap") || b.closest(".el-cab") || b.classList.contains("el-ficha")) return;
  if (b.closest(".opciones")) return; // las respuestas del juego suenan al saber si son buenas o malas
  if (b.closest("nav")) return Sonido.tocar("pestana");
  if (b.classList.contains("sm-opcion") && b.closest(".sm-opciones")) return Sonido.tocar("moneda");
  Sonido.tocar("toque");
}, true);

const vigilar = (selector, opciones, fn) => {
  const raiz = $(selector);
  if (raiz) new MutationObserver(fn).observe(raiz, opciones);
};

// Juego: acierto o fallo, y pantalla final
vigilar("#juego", { subtree: true, childList: true, attributes: true, attributeFilter: ["class"] }, (lista) => {
  let bien = false, mal = false, final = null;
  lista.forEach((r) => {
    if (r.type === "attributes") {
      if (r.target.classList.contains("mal")) mal = true;
      else if (r.target.classList.contains("ok") && r.target.tagName === "BUTTON") bien = true;
    } else {
      r.addedNodes.forEach((n) => { if (n.nodeType === 1 && n.classList.contains("final")) final = n; });
    }
  });
  if (final) {
    const [a, b] = ((final.querySelector(".puntos") || {}).textContent || "0/1").split("/").map(Number);
    return Sonido.tocar(b && a / b >= 0.7 ? "fin_bien" : "fin_mal");
  }
  if (mal) Sonido.tocar("mal");
  else if (bien) Sonido.tocar("ok");
});

// Pregunta de la semana: se destapan los resultados
vigilar("#pregunta", { childList: true }, (lista) => {
  let habiaForm = false, hayGrafico = false;
  lista.forEach((r) => {
    r.removedNodes.forEach((n) => { if (n.nodeType === 1 && (n.matches(".sm-espera, .sm-form") || n.querySelector(".sm-espera, .sm-form"))) habiaForm = true; });
    r.addedNodes.forEach((n) => { if (n.nodeType === 1 && (n.matches(".sm-grafico") || n.querySelector(".sm-grafico"))) hayGrafico = true; });
  });
  if (habiaForm && hayGrafico) Sonido.tocar("revelar");
});

// Pregunta de desarrollo: se destapan las respuestas
vigilar("#desarrollo", { childList: true }, (lista) => {
  let habiaForm = false, hayCitas = false;
  lista.forEach((r) => {
    r.removedNodes.forEach((n) => { if (n.nodeType === 1 && (n.matches(".sm-espera, .sm-form") || n.querySelector(".sm-espera, .sm-form"))) habiaForm = true; });
    r.addedNodes.forEach((n) => { if (n.nodeType === 1 && (n.matches(".ds-citas") || n.querySelector(".ds-citas"))) hayCitas = true; });
  });
  if (habiaForm && hayCitas) Sonido.tocar("revelar");
});
