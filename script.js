const $ = (s) => document.querySelector(s);

function el(tag, clase, texto) {
  const e = document.createElement(tag);
  if (clase) e.className = clase;
  if (texto !== undefined) e.textContent = texto;
  return e;
}

function mezclar(lista) {
  const a = [...lista];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const comillas = (t) => `“${t}”`;

document.title = NOMBRE_GRUPO;
$("#titulo").textContent = NOMBRE_GRUPO;

/* ---------- Pestañas ---------- */
function mostrar(id) {
  for (const k of ["frases", "juego"]) {
    $("#" + k).hidden = k !== id;
    $("#tab-" + k).setAttribute("aria-selected", k === id);
  }
  if (id === "juego" && !partida) empezar();
  history.replaceState(null, "", "#" + id);
}
$("#tab-frases").onclick = () => mostrar("frases");
$("#tab-juego").onclick = () => mostrar("juego");

/* ---------- Lista de frases (sin autores) ---------- */
FRASES.forEach((f) => {
  const li = el("li");
  li.append(el("p", "burbuja", comillas(f.texto)));
  $("#lista").append(li);
});

$("#btn-azar").onclick = () => {
  const f = FRASES[Math.floor(Math.random() * FRASES.length)];
  const caja = $("#azar");
  caja.hidden = false;
  caja.textContent = comillas(f.texto);
};

/* ---------- Juego: ¿quién dijo esto? ---------- */
let partida = null;

function empezar() {
  const frases = mezclar(FRASES.filter((f) => f.enJuego !== false)).slice(0, RONDAS);
  partida = { frases, i: 0, puntos: 0 };
  pregunta();
}

function opcionesDe(f, validas) {
  if (f.opciones) return mezclar(f.opciones);
  const huecos = Math.max(0, 4 - validas.length);
  const falsas = mezclar(GRUPO.filter((n) => !validas.includes(n))).slice(0, huecos);
  const raras = mezclar(OCASIONALES.filter((n) => !validas.includes(n)));
  // De vez en cuando, una falsa habitual se cambia por una ocasional
  if (falsas.length && raras.length && Math.random() < PROB_OCASIONAL) {
    falsas[Math.floor(Math.random() * falsas.length)] = raras[0];
  }
  return mezclar(validas.concat(falsas));
}

function pregunta() {
  const p = partida;
  const f = p.frases[p.i];
  const validas = [].concat(f.autor);
  const caja = $("#juego");
  caja.replaceChildren();

  const progreso = el("p", "progreso");
  progreso.append(el("span", "", `Frase ${p.i + 1} de ${p.frases.length}`), el("span", "", `Aciertos: ${p.puntos}`));
  const barra = el("div", "barra");
  const relleno = el("div");
  relleno.style.width = (p.i / p.frases.length) * 100 + "%";
  barra.append(relleno);

  const frase = el("p", "burbuja grande", comillas(f.texto));
  const opciones = el("div", "opciones");
  const aviso = el("div");
  aviso.setAttribute("aria-live", "polite");

  const botones = opcionesDe(f, validas).map((nombre) => {
    const b = el("button", "", nombre);
    b.onclick = () => {
      const acierto = validas.includes(nombre);
      botones.forEach((x) => (x.disabled = true));
      if (acierto) {
        b.classList.add("ok");
        b.textContent = nombre + " ✓";
        p.puntos++;
      } else {
        b.classList.add("mal");
        b.textContent = nombre + " ✗";
        const bien = botones.find((x) => x.dataset.nombre === validas[0]);
        bien.classList.add("ok");
        bien.textContent = validas[0] + " ✓";
      }
      if (f.nota && validas.length === 1) aviso.append(el("p", "nota", f.nota));
      const ultima = p.i === p.frases.length - 1;
      const sig = el("button", "boton", ultima ? "Ver resultado" : "Siguiente");
      sig.onclick = () => { p.i++; ultima ? fin() : pregunta(); };
      aviso.append(sig);
      sig.focus();
    };
    b.dataset.nombre = nombre;
    opciones.append(b);
    return b;
  });

  caja.append(progreso, barra, frase, opciones, aviso);
}

function fin() {
  const p = partida;
  const r = p.puntos / p.frases.length;
  const mensaje =
    r === 1 ? "Perfecto. Os conocéis demasiado bien." :
    r >= 0.7 ? "Muy bien, casi sin fallos." :
    r >= 0.4 ? "Aprobado justo." :
    "Toca leer el chat más a menudo.";
  const caja = $("#juego");
  caja.replaceChildren();
  const final = el("div", "final");
  const otra = el("button", "boton", "Jugar otra vez");
  otra.onclick = empezar;
  final.append(el("p", "puntos", `${p.puntos}/${p.frases.length}`), el("p", "", mensaje), otra);
  caja.append(final);
}

if (location.hash === "#juego") mostrar("juego");
