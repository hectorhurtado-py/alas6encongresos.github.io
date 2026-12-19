const $ = (s) => document.querySelector(s);
const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;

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

const elegir = (lista) => lista[Math.floor(Math.random() * lista.length)];
const comillas = (t) => `“${t}”`;

/* ---------- Efectos ---------- */
function anima(e, frames, ms = 350) {
  if (!quieto) e.animate(frames, { duration: ms, easing: "ease-out" });
}

const POP = [{ transform: "scale(1)" }, { transform: "scale(1.15)" }, { transform: "scale(1)" }];
const SACUDIDA = [0, -10, 10, -8, 8, -4, 0].map((x) => ({ transform: `translateX(${x}px)` }));

function destello(color) {
  if (quieto) return;
  const d = el("div", "destello");
  d.style.background = color;
  document.body.append(d);
  d.animate([{ opacity: 0.4 }, { opacity: 0 }], { duration: 450 }).onfinish = () => d.remove();
}

function confeti(origen, cantidad = 24, colores = ["#3b3ff0", "#ff9ac1", "#ffe14d", "#5ce08f"]) {
  if (quieto) return;
  const r = origen.getBoundingClientRect();
  for (let i = 0; i < cantidad; i++) {
    const c = el("span", "confeti");
    c.style.left = r.left + r.width / 2 + "px";
    c.style.top = r.top + r.height / 2 + "px";
    c.style.background = colores[i % colores.length];
    document.body.append(c);
    const ang = Math.random() * Math.PI * 2;
    const dist = 70 + Math.random() * 120;
    c.animate(
      [
        { transform: "translate(0,0) rotate(0)", opacity: 1 },
        { transform: `translate(${Math.cos(ang) * dist}px, ${Math.sin(ang) * dist + 70}px) rotate(${Math.random() * 540}deg)`, opacity: 0 },
      ],
      { duration: 700 + Math.random() * 400, easing: "cubic-bezier(.2,.7,.3,1)" }
    ).onfinish = () => c.remove();
  }
}

const vibrar = (patron) => navigator.vibrate && navigator.vibrate(patron);

document.title = NOMBRE_GRUPO;
$("#titulo").textContent = NOMBRE_GRUPO;

/* ---------- Pestañas ---------- */
function mostrar(id) {
  for (const k of ["frases", "juego", "pregunta"]) {
    $("#" + k).hidden = k !== id;
    $("#tab-" + k).setAttribute("aria-selected", k === id);
  }
  if (id === "juego" && !partida) empezar();
  if (id === "pregunta" && typeof iniciarSemanal === "function") iniciarSemanal();
  history.replaceState(null, "", "#" + id);
}
$("#tab-frases").onclick = () => mostrar("frases");
$("#tab-juego").onclick = () => mostrar("juego");
$("#tab-pregunta").onclick = () => mostrar("pregunta");

/* ---------- Lista de frases (sin autores) ---------- */
FRASES.forEach((f) => {
  const li = el("li");
  li.append(el("p", "burbuja", comillas(f.texto)));
  $("#lista").append(li);
});

$("#btn-azar").onclick = () => {
  const caja = $("#azar");
  caja.hidden = false;
  caja.textContent = comillas(elegir(FRASES).texto);
  anima(caja, [{ transform: "scale(.9)", opacity: 0 }, { transform: "scale(1)", opacity: 1 }], 250);
};

/* ---------- Juego: ¿quién dijo esto? ---------- */
let partida = null;

const ACIERTOS = ["¡Correcto!", "¡Eso es!", "¡Bien!", "¡Crack!"];
const FALLOS = ["Uy, no era", "Fallaste", "Nope", "Casi"];

function empezar() {
  const frases = mezclar(FRASES.filter((f) => f.enJuego !== false)).slice(0, RONDAS || undefined);
  partida = { frases, i: 0, puntos: 0, racha: 0 };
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

function marcar(boton, bien) {
  boton.classList.add(bien ? "ok" : "mal");
  boton.textContent = boton.dataset.nombre + (bien ? " ✓" : " ✗");
}

function pregunta() {
  const p = partida;
  const f = p.frases[p.i];
  const validas = [].concat(f.autor);
  const caja = $("#juego");
  caja.replaceChildren();

  const textoAciertos = () => `Aciertos: ${p.puntos}` + (p.racha >= 2 ? `, racha de ${p.racha}` : "");
  const contador = el("span", "", textoAciertos());
  const progreso = el("p", "progreso");
  progreso.append(el("span", "", `Frase ${p.i + 1} de ${p.frases.length}`), contador);
  const barra = el("div", "barra");
  const relleno = el("div");
  relleno.style.width = (p.i / p.frases.length) * 100 + "%";
  barra.append(relleno);

  const frase = el("p", "burbuja grande", comillas(f.texto));
  const opciones = el("div", "opciones");
  const aviso = el("div", "aviso");
  aviso.setAttribute("aria-live", "polite");

  const botones = opcionesDe(f, validas).map((nombre) => {
    const b = el("button", "", nombre);
    b.dataset.nombre = nombre;
    b.onclick = () => {
      const acierto = validas.includes(nombre);
      botones.forEach((x) => (x.disabled = true));

      if (acierto) {
        p.puntos++;
        p.racha++;
        marcar(b, true);
        anima(b, POP);
        confeti(b);
        destello("#5ce08f");
        vibrar(30);
      } else {
        p.racha = 0;
        marcar(b, false);
        anima(b, SACUDIDA, 400);
        anima(frase, SACUDIDA, 400);
        const bien = botones.find((x) => x.dataset.nombre === validas[0]);
        if (bien) { marcar(bien, true); anima(bien, POP, 500); }
        destello("#ff5c5c");
        vibrar([60, 40, 60]);
      }
      contador.textContent = textoAciertos();
      anima(contador, POP);

      const panel = el("div", "resultado " + (acierto ? "ok" : "mal"));
      const textos = el("div", "textos");
      const titulo = elegir(acierto ? ACIERTOS : FALLOS) + (acierto && p.racha >= 3 ? ` Racha de ${p.racha}` : "");
      textos.append(el("strong", "", titulo));
      if (f.nota && validas.length === 1) textos.append(el("p", "nota", f.nota));
      const ultima = p.i === p.frases.length - 1;
      const sig = el("button", "boton", ultima ? "Ver resultado" : "Siguiente");
      sig.onclick = () => { p.i++; ultima ? fin() : pregunta(); };
      panel.append(textos, sig);
      aviso.append(panel);
      anima(panel, [{ transform: "translateY(100%)" }, { transform: "translateY(0)" }], 250);
      sig.focus({ preventScroll: true });
    };
    opciones.append(b);
    return b;
  });

  caja.append(progreso, barra, frase, opciones, aviso);
  anima(frase, [{ transform: "scale(.92)", opacity: 0 }, { transform: "scale(1)", opacity: 1 }], 250);
  // En pantallas pequeñas, la frase y las opciones pasan a ocupar toda la pantalla
  if (innerHeight < 800) progreso.scrollIntoView({ block: "start" });
  else window.scrollTo({ top: 0 });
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
  const puntos = el("p", "puntos", `${p.puntos}/${p.frases.length}`);
  const otra = el("button", "boton", "Jugar otra vez");
  otra.onclick = empezar;
  final.append(puntos, el("p", "", mensaje), otra);
  caja.append(final);
  anima(puntos, [{ transform: "scale(.4)", opacity: 0 }, { transform: "scale(1.15)", opacity: 1 }, { transform: "scale(1)" }], 600);
  if (r >= 0.7) {
    confeti(puntos, 50);
    setTimeout(() => confeti(puntos, 40), 250);
  }
  window.scrollTo({ top: 0 });
}

/* ---------- Carrusel de maldiciones ---------- */
function iniciarCarrusel() {
  const marco = $("#carrusel");
  const pista = $("#pista");
  const hacerJuego = () =>
    MALDICIONES.map((m) => {
      const t = el("article", "maldicion c-" + m.color);
      t.append(el("h3", "", m.nombre), el("p", "", m.maldicion));
      return t;
    });

  pista.append(...hacerJuego());
  if (quieto) return; // sin movimiento: queda una fila que se desliza a mano

  // Dos copias más para que el bucle no tenga cortes
  for (let k = 0; k < 2; k++) {
    const copia = hacerJuego();
    copia.forEach((t) => t.setAttribute("aria-hidden", "true"));
    pista.append(...copia);
  }

  const n = MALDICIONES.length;
  const VELOCIDAD = 40; // píxeles por segundo
  let ancho = 0, pos = 0, listo = false, estabaActivo = false, ultimoSet = 0;
  let encima = false, tocando = false, enfoque = false, arrastrando = false, tAccion = 0;
  const ahora = () => performance.now();
  const activo = () => !encima && !tocando && !enfoque && !arrastrando && ahora() - tAccion > 1500;

  // Si el usuario mueve el carrusel (dedo, rueda, teclado), se espera antes de reanudar
  marco.addEventListener("scroll", () => {
    if (Math.abs(marco.scrollLeft - ultimoSet) > 1.5) tAccion = ahora();
  });
  marco.addEventListener("wheel", () => (tAccion = ahora()), { passive: true });
  marco.addEventListener("touchstart", () => (tocando = true), { passive: true });
  const sueltaDedo = () => { tocando = false; tAccion = ahora(); };
  marco.addEventListener("touchend", sueltaDedo);
  marco.addEventListener("touchcancel", sueltaDedo);
  marco.addEventListener("focusin", () => (enfoque = marco.matches(":focus-visible")));
  marco.addEventListener("focusout", () => { enfoque = false; tAccion = ahora(); });

  // Con el ratón: se pausa al pasar por encima y se arrastra
  let inicioX = 0, inicioScroll = 0;
  marco.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") encima = true; });
  marco.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") { encima = false; tAccion = ahora(); } });
  marco.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    arrastrando = true;
    inicioX = e.clientX;
    inicioScroll = marco.scrollLeft;
    marco.setPointerCapture(e.pointerId);
    marco.classList.add("arrastrando");
  });
  marco.addEventListener("pointermove", (e) => {
    if (arrastrando) marco.scrollLeft = inicioScroll - (e.clientX - inicioX);
  });
  const sueltaRaton = () => {
    if (!arrastrando) return;
    arrastrando = false;
    tAccion = ahora();
    marco.classList.remove("arrastrando");
  };
  marco.addEventListener("pointerup", sueltaRaton);
  marco.addEventListener("pointercancel", sueltaRaton);

  let anterior = ahora();
  function paso(t) {
    const dt = Math.min(t - anterior, 50);
    anterior = t;
    if ($("#frases").hidden) {
      listo = false; // al volver a la pestaña se recoloca
    } else if (!listo) {
      ancho = pista.children[n].offsetLeft - pista.children[0].offsetLeft;
      if (ancho > 0) {
        marco.scrollLeft = pos = ancho; // empieza en el juego central
        ultimoSet = marco.scrollLeft;
        listo = true;
      }
    } else if (activo()) {
      if (!estabaActivo) {
        pos = marco.scrollLeft;
        if (pos < ancho) pos += ancho;
        else if (pos >= 2 * ancho) pos -= ancho;
      }
      pos += (VELOCIDAD * dt) / 1000;
      if (pos >= 2 * ancho) pos -= ancho;
      marco.scrollLeft = pos;
      ultimoSet = marco.scrollLeft;
    }
    estabaActivo = listo && activo();
    requestAnimationFrame(paso);
  }
  requestAnimationFrame(paso);
}

iniciarCarrusel();

/* ---------- Recap ---------- */
let recapI = 0, recapDir = 1, recapTimers = [], recapRaf = 0;
// Avance automático: tiempo total y restante de la diapositiva, y si el reloj corre ahora mismo
let recapPausa = quieto, recapAuto = 0, recapAutoIni = 0, recapAutoTotal = 0, recapAutoResto = 0, recapCorre = false, recapAnimBarra = null;
const COLORES_CLAROS = ["#bf2c68", "#ffe14d", "#ff9ac1", "#3b3ff0", "#5ce08f", "#1c1a33"];
const COLORES_RECAP = ["#ffffff", "#ffe14d", "#ff9ac1", "#5ce08f", "#3b3ff0", "#1c1a33"];

// Cómo entra cada palabra del texto grande (se elige con "efecto" en recap.js)
const EFECTOS = {
  subir: { desde: { transform: "translateY(70%)", opacity: 0 }, ms: 500, paso: 80, curva: "cubic-bezier(.2,.8,.2,1)" },
  pop: { desde: { transform: "scale(0) rotate(-12deg)", opacity: 0 }, ms: 600, paso: 120, curva: "cubic-bezier(.34,1.56,.64,1)" },
  golpe: { desde: { transform: "translateY(-130%) scale(1.5) rotate(-5deg)", opacity: 0 }, ms: 420, paso: 150, curva: "cubic-bezier(.3,1.5,.5,1)" },
  lento: { desde: { transform: "translateY(12px)", opacity: 0 }, ms: 800, paso: 170, curva: "ease-out" },
};

const miles = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
const porcentaje = (n, total) => ((n / total) * 100).toFixed(1).replace(".", ",") + "\u00a0%";

// El número sube desde 0 hasta la meta
function contar(e, meta, ms, retraso) {
  if (quieto) return;
  const t0 = performance.now() + retraso;
  const paso = (t) => {
    const k = Math.min(Math.max((t - t0) / ms, 0), 1);
    e.textContent = miles(Math.round(meta * (1 - Math.pow(1 - k, 3))));
    if (k < 1) recapRaf = requestAnimationFrame(paso);
  };
  recapRaf = requestAnimationFrame(paso);
}

const cita = (fn, ms) => recapTimers.push(setTimeout(fn, ms));

function entra(e, desde, ms, retraso, curva = "ease-out") {
  if (quieto) return;
  e.animate([desde, { transform: "none", opacity: 1 }], { duration: ms, delay: retraso, easing: curva, fill: "backwards" });
}

// Convierte *texto* en cursiva
function rico(texto) {
  const f = document.createDocumentFragment();
  texto.split(/\*(.+?)\*/).forEach((t, k) => f.append(k % 2 ? el("em", "", t) : t));
  return f;
}

// Igual, pero cada palabra va en su propio span para poder animarla
function palabras(texto) {
  const f = document.createDocumentFragment();
  texto.split(/\*(.+?)\*/).forEach((t, k) => {
    t.split(/(\s+)/).forEach((w) => {
      if (!w) return;
      if (/^\s+$/.test(w)) return f.append(" ");
      const sp = el("span", "pal");
      sp.append(k % 2 ? el("em", "", w) : w);
      f.append(sp);
    });
  });
  return f;
}

function conTexto(tag, clase, texto, porPalabras) {
  const e = el(tag, clase);
  e.append(porPalabras ? palabras(texto) : rico(texto));
  return e;
}

function coreografia(d, p) {
  const ef = EFECTOS[d.efecto || "subir"];
  let fin = 150;
  if (p.tEl) entra(p.tEl, { transform: "translateY(-18px)", opacity: 0 }, 400, 0);
  if (p.gEl && d.contador != null) {
    entra(p.gEl, { transform: "scale(.4)", opacity: 0 }, 600, 100, EFECTOS.pop.curva);
    contar(p.gEl, d.contador, 1800, 250);
    fin = 2100;
  } else if (p.gEl) {
    const pals = p.gEl.querySelectorAll(".pal");
    pals.forEach((w, i) => entra(w, ef.desde, ef.ms, 150 + i * ef.paso, ef.curva));
    fin = 150 + (pals.length - 1) * ef.paso + ef.ms;
  }
  if (p.uEl) {
    const n = p.uEl.children.length;
    [...p.uEl.children].forEach((li, i) => {
      const lado = i % 2 ? 1 : -1;
      entra(li, { transform: `translateX(${lado * 120}%) rotate(${lado * 6}deg)`, opacity: 0 }, 600, 200 + i * 300, "cubic-bezier(.34,1.4,.64,1)");
    });
    fin = 200 + (n - 1) * 300 + 600;
  }
  if (p.rEl) {
    const unoAUno = d.puesto != null; // las ya reveladas se quedan quietas
    [...p.rEl.children].forEach((li, i) => {
      const nueva = li.classList.contains("nueva");
      if (unoAUno && !nueva) return;
      const retraso = unoAUno ? 600 : 150 + i * 160;
      entra(li, nueva ? { transform: "scale(.6) translateY(30px)", opacity: 0 } : { transform: "translateX(-60px)", opacity: 0 },
        nueva ? 650 : 450, retraso, nueva ? EFECTOS.pop.curva : "cubic-bezier(.2,.8,.2,1)");
      if (!quieto) {
        li.querySelector(".rc-relleno").animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }],
          { duration: 800, delay: retraso + 300, easing: "cubic-bezier(.2,.8,.2,1)", fill: "backwards" });
      }
    });
    const primera = p.rEl.querySelector(".nueva");
    if (d.puesto === 1 && primera) {
      entra(primera.querySelector("strong"), { transform: "scale(.3) rotate(-6deg)", opacity: 0 }, 700, 900, EFECTOS.pop.curva);
      cita(() => { anima(primera.querySelector("strong"), POP, 400); vibrar([40, 30, 40]); }, 1600);
      if (d.confeti !== false) cita(() => confeti(primera, 70, COLORES_CLAROS), 1300);
      if (d.confeti !== false) cita(() => confeti(primera, 50, COLORES_CLAROS), 1650);
    }
  }
  if (p.hEl) {
    [...p.hEl.children].forEach((li, i) => {
      entra(li, { transform: "translateY(24px) scale(.92)", opacity: 0 }, 380, 250 + i * 650, EFECTOS.pop.curva);
      cita(() => vibrar(10), 250 + i * 650);
    });
    fin = 250 + (p.hEl.children.length - 1) * 650 + 380;
  }
  if (p.gEl && d.puntos) {
    [...p.gEl.querySelectorAll(".punto")].forEach((pt, i) => {
      entra(pt, { transform: "translateY(60%) scale(.3)", opacity: 0 }, 350, fin + 250 + i * 550, EFECTOS.pop.curva);
      cita(() => vibrar(15), fin + 250 + i * 550);
    });
    fin += 250 + 3 * 550;
  }
  if (p.cEl) {
    const barras = [...p.cEl.querySelectorAll(".rc-b")];
    barras.forEach((b, i) => entra(b, { transform: "scaleY(0)" }, 550, 200 + i * 45, "cubic-bezier(.2,.8,.2,1)"));
    const t = 200 + (barras.length - 1) * 45 + 550;
    [...p.cEl.leyenda.querySelectorAll("li")].forEach((li, i) => entra(li, { transform: "translateY(14px)", opacity: 0 }, 400, t + i * 200));
    cita(() => barras.filter((b) => b.classList.contains("pico")).forEach((b) => anima(b, [{ filter: "brightness(1)" }, { filter: "brightness(1.5)" }, { filter: "brightness(1)" }], 500)), t);
    fin = t + 600;
  }
  if (p.nEl) entra(p.nEl, { transform: "translateY(14px)", opacity: 0 }, 500, fin - 100);
  if (d.efecto === "golpe" && p.gEl) cita(() => { anima(p.gEl, SACUDIDA, 400); vibrar([40, 30, 40]); }, fin);
  if (d.confeti && p.gEl) {
    const t0 = d.contador != null ? fin - 300 : 400;
    cita(() => confeti(p.gEl, 60, COLORES_RECAP), t0);
    cita(() => confeti(p.gEl, 40, COLORES_RECAP), t0 + 350);
  }
  return fin;
}

function verRecap() {
  recapTimers.forEach(clearTimeout);
  recapTimers = [];
  cancelAnimationFrame(recapRaf);
  clearTimeout(recapAuto);
  recapCorre = false;
  recapAnimBarra = null;
  const d = RECAP[recapI];
  $("#recap").className = "recap rc-" + (d.color || "azul");
  const barras = $("#rc-barras");
  barras.replaceChildren(...RECAP.map((_, k) => el("span", k <= recapI ? "lleno" : "")));
  barras.children[recapI].classList.add("actual");
  barras.children[recapI].append(el("i"));

  const p = {};
  const items = [];
  if (d.titulo) items.push((p.tEl = conTexto("h2", "rc-titulo", d.titulo)));
  const grande = d.maldicion
    ? (MALDICIONES.find((m) => m.nombre === d.maldicion) || {}).maldicion
    : d.grande;
  if (grande) items.push((p.gEl = conTexto("p", "rc-grande" + (grande.length > 40 ? " larga" : "") + (d.enorme ? " enorme" : ""), grande, true)));
  if (d.puntos && p.gEl) {
    for (let k = 0; k < 3; k++) p.gEl.append(el("span", "punto", "."));
  }
  if (d.grafico === "horas") {
    const max = Math.max(...d.horas);
    const caja = el("div", "rc-grafico");
    const barras = el("div", "rc-barrash");
    d.horas.forEach((n, h) => {
      const b = el("i", "rc-b" + (d.picos.includes(h) ? " pico" : ""));
      b.style.height = Math.max((n / max) * 100, 1.5) + "%";
      b.title = `${String(h).padStart(2, "0")}:00, ${miles(n)} mensajes`;
      barras.append(b);
    });
    const eje = el("div", "rc-ejeh");
    d.horas.forEach((_, h) => eje.append(el("span", "", h % 6 === 0 ? String(h).padStart(2, "0") : "")));
    const ley = el("ul", "rc-leyenda");
    d.picos.forEach((h) => {
      const li = el("li");
      li.append(el("strong", "", String(h).padStart(2, "0") + ":00"), el("span", "", `${miles(d.horas[h])} mensajes`));
      ley.append(li);
    });
    caja.append(barras, eje);
    items.push((p.cEl = caja), ley);
    p.cEl.leyenda = ley;
  }
  if (d.grafico === "meses") {
    const max = Math.max(...d.meses);
    const columnas = `repeat(${d.meses.length}, 1fr)`;
    const caja = el("div", "rc-grafico");
    const barras = el("div", "rc-barrash");
    barras.style.gridTemplateColumns = columnas;
    d.meses.forEach((n, i) => {
      const b = el("i", "rc-b" + (d.picos.includes(i) ? " pico" : ""));
      b.style.height = (n ? Math.max((n / max) * 100, 1.5) : 0) + "%";
      b.title = `${nombreMes(i)} ${anioMes(i)}, ${miles(n)} mensajes`;
      barras.append(b);
    });
    const eje = el("div", "rc-ejeh");
    eje.style.gridTemplateColumns = columnas;
    d.meses.forEach((_, i) => eje.append(el("span", "", nombreMes(i).charAt(0))));
    const anios = el("div", "rc-ejeh rc-anios");
    anios.style.gridTemplateColumns = columnas;
    for (let i = 0; i < d.meses.length; ) {
      let j = i;
      while (j < d.meses.length && anioMes(j) === anioMes(i)) j++;
      const a = el("span", "", String(anioMes(i)));
      a.style.gridColumn = `${i + 1} / span ${j - i}`;
      anios.append(a);
      i = j;
    }
    const ley = el("ul", "rc-leyenda");
    d.picos.forEach((i) => {
      const li = el("li");
      li.append(el("strong", "", nombreMes(i)), el("span", "", `${miles(d.meses[i])} mensajes`));
      ley.append(li);
    });
    caja.append(barras, eje, anios);
    items.push((p.cEl = caja), ley);
    p.cEl.leyenda = ley;
  }
  if (d.contador != null) items.push((p.gEl = el("p", "rc-grande num", miles(quieto ? d.contador : 0))));
  if (d.ranking) {
    const max = Math.max(...d.ranking.map((r) => r[1]));
    const ul = el("ul", "rc-ranking" + (d.ancho ? " rc-ancho" : ""));
    d.ranking.forEach(([nombre, n], i) => {
      const m = MALDICIONES.find((x) => x.nombre === nombre);
      const pos = i + 1;
      let estado = "";
      if (d.puesto != null) estado = pos < d.puesto ? " oculta" : pos === d.puesto ? " nueva" : d.puesto > 1 ? " previa" : "";
      const ganadora = pos === 1 && d.puesto === 1 ? " ganadora" : "";
      const li = el("li", (m ? "c-" + m.color : "") + estado + ganadora);
      const pista = el("div", "rc-pista");
      const relleno = el("i", "rc-relleno");
      relleno.style.width = (n / max) * 100 + "%";
      pista.append(relleno);
      li.append(el("strong", "", nombre), pista, el("span", "", d.total ? `${miles(n)} (${porcentaje(n, d.total)})` : `${miles(n)} ${d.unidad || ""}`.trim()));
      ul.append(li);
    });
    items.push((p.rEl = ul));
  }
  if (d.chat) {
    const ul = el("ul", "rc-burbujas rc-chat");
    const primero = d.chat[0][0];
    d.chat.forEach(([nombre, texto]) => {
      const m = MALDICIONES.find((x) => x.nombre === nombre);
      const li = el("li", (m ? "c-" + m.color : "") + (nombre === primero ? "" : " der"));
      li.append(el("span", "rc-quien", nombre), el("p", "burbuja", texto));
      ul.append(li);
    });
    items.push((p.hEl = ul));
  }
  if (d.frases) {
    const ul = el("ul", "rc-burbujas");
    // d.frases es una lista de frases (o, como alternativa, una etiqueta "recap" de frases.js)
    const textos = Array.isArray(d.frases) ? d.frases : FRASES.filter((f) => f.recap === d.frases).map((f) => f.texto);
    textos.forEach((t) => {
      const li = el("li");
      li.append(el("p", "burbuja", comillas(t)));
      ul.append(li);
    });
    items.push((p.uEl = ul));
  }
  if (d.nota) items.push((p.nEl = conTexto("p", "rc-nota", d.nota)));

  const cuerpo = $("#rc-cuerpo");
  cuerpo.replaceChildren(...items);
  anima(cuerpo, [{ opacity: 0, transform: `translateX(${40 * recapDir}px)` }, { opacity: 1, transform: "none" }], 280);
  programarAuto(d, coreografia(d, p));
}

function abrirRecap() {
  if (recapBloqueado()) return avisarBloqueo();
  if (!recapConAcceso()) return pedirCodigoRecap();
  recapI = 0;
  recapDir = 1;
  recapPausa = quieto; // con "reducir movimiento" no avanza solo, pero se puede activar
  actualizarBotonPausa();
  $("#recap").hidden = false;
  document.body.style.overflow = "hidden";
  $("header").inert = true;
  $("main").inert = true;
  $("#pie").inert = true;
  anima($("#recap"), [{ opacity: 0, transform: "scale(1.06)" }, { opacity: 1, transform: "none" }], 300);
  verRecap();
  $("#rc-cerrar").focus({ preventScroll: true });
}

function cerrarRecap() {
  recapTimers.forEach(clearTimeout);
  recapTimers = [];
  clearTimeout(recapAuto);
  recapCorre = false;
  cancelAnimationFrame(recapRaf);
  $("#recap").hidden = true;
  document.body.style.overflow = "";
  $("header").inert = false;
  $("main").inert = false;
  $("#pie").inert = false;
  $("#btn-recap").focus({ preventScroll: true });
}

function irRecap(paso, auto) {
  const n = recapI + paso;
  if (n < 0) return;
  if (n >= RECAP.length) return cerrarRecap();
  recapDir = paso;
  recapI = n;
  if (!auto) vibrar(12);
  verRecap();
}

/* ---------- Código para ver el recap ---------- */
// Se pide una sola vez por móvil. El modo desarrollador no lo necesita.
const recapConAcceso = () => typeof RECAP_CODIGO !== "string" || devActivo() || leerLocal("recap_ok") === "1";

function pedirCodigoRecap() {
  if ($(".rc-codigo")) return;
  const capa = el("div", "rc-codigo");
  const caja = el("form", "rc-codigo-caja");
  caja.setAttribute("role", "dialog");
  caja.setAttribute("aria-modal", "true");
  caja.setAttribute("aria-label", "Código del recap");
  const titulo = el("h2", "", "Código del recap");
  const aviso = el("p", "rc-codigo-aviso", "Pídele a Héctor que te dé el código para ver el recap o revisa el grupo por si ya lo ha dado. Si ya lo ha dado, estará fijado.");
  const campo = el("input");
  campo.type = "text";
  campo.autocomplete = "off";
  campo.autocapitalize = "characters";
  campo.spellcheck = false;
  campo.maxLength = 20;
  campo.placeholder = "Código";
  campo.setAttribute("aria-label", "Código del recap");
  const msg = el("p", "rc-codigo-msg");
  msg.setAttribute("role", "status");
  const fila = el("div", "rc-codigo-botones");
  const entrar = el("button", "boton", "Entrar");
  entrar.type = "submit";
  const cancelar = el("button", "rc-codigo-cancelar", "Cancelar");
  cancelar.type = "button";
  fila.append(cancelar, entrar);
  caja.append(titulo, aviso, campo, msg, fila);
  capa.append(caja);

  const cerrar = () => {
    capa.remove();
    $("header").inert = false;
    $("main").inert = false;
    $("#pie").inert = false;
    $("#btn-recap").focus({ preventScroll: true });
  };
  cancelar.onclick = cerrar;
  capa.addEventListener("keydown", (e) => { if (e.key === "Escape") cerrar(); });
  capa.addEventListener("click", (e) => { if (e.target === capa) cerrar(); });
  caja.onsubmit = (e) => {
    e.preventDefault();
    if (campo.value.trim().toUpperCase() === RECAP_CODIGO.toUpperCase()) {
      try { localStorage.setItem("recap_ok", "1"); } catch (err) { /* sin almacenamiento: lo pedirá otra vez */ }
      capa.remove();
      $("header").inert = false;
      $("main").inert = false;
      $("#pie").inert = false;
      abrirRecap();
    } else {
      msg.textContent = "Código incorrecto";
      campo.value = "";
      anima(caja, SACUDIDA, 350);
      vibrar([30, 40, 30]);
      campo.focus();
    }
  };
  $("header").inert = true;
  $("main").inert = true;
  $("#pie").inert = true;
  document.body.append(capa);
  anima(caja, [{ opacity: 0, transform: "translateY(16px) scale(.97)" }, { opacity: 1, transform: "none" }], 220);
  campo.focus();
}

/* ---------- Avance automático ---------- */
// Cuánto se queda cada diapositiva: lo que tarda su animación, más un rato para leerla
// (según cuánto texto tenga) y un extra si es un gráfico o un ranking. Se puede forzar con "espera" (ms).
function duracionRecap(d, fin) {
  if (d.espera) return d.espera;
  const maldicion = d.maldicion ? (MALDICIONES.find((m) => m.nombre === d.maldicion) || {}).maldicion : "";
  const textos = [d.titulo, d.grande, d.nota, maldicion, ...(Array.isArray(d.frases) ? d.frases : []), ...(d.chat || []).map((c) => c[1])];
  const letras = textos.filter(Boolean).join(" ").length;
  let ms = fin + 1600 + Math.min(letras, 180) * 48;
  if (d.grafico) ms += 2500;
  if (d.ranking) ms += 1300;
  return Math.min(Math.max(ms, 5000), 14000);
}

function programarAuto(d, fin) {
  recapAutoTotal = recapAutoResto = duracionRecap(d, fin);
  if (!recapPausa && !document.hidden) arrancarAuto();
}

function arrancarAuto() {
  clearTimeout(recapAuto);
  if (recapI >= RECAP.length - 1 || recapCorre) return; // la última se queda
  const relleno = $("#rc-barras .actual i");
  if (relleno && !recapAnimBarra) {
    recapAnimBarra = relleno.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: recapAutoTotal, easing: "linear", fill: "both" });
    recapAnimBarra.currentTime = recapAutoTotal - recapAutoResto;
  } else if (recapAnimBarra) {
    recapAnimBarra.play();
  }
  recapCorre = true;
  recapAutoIni = Date.now();
  recapAuto = setTimeout(() => { recapCorre = false; irRecap(1, true); }, recapAutoResto);
}

function detenerAuto() {
  clearTimeout(recapAuto);
  if (recapCorre) recapAutoResto = Math.max(0, recapAutoResto - (Date.now() - recapAutoIni));
  recapCorre = false;
  if (recapAnimBarra) recapAnimBarra.pause();
}

function actualizarBotonPausa() {
  const b = $("#rc-pausa");
  b.classList.toggle("pausado", recapPausa);
  b.setAttribute("aria-label", recapPausa ? "Activar el avance automático" : "Pausar el avance automático");
}

$("#rc-pausa").onclick = () => {
  recapPausa = !recapPausa;
  if (recapPausa) detenerAuto();
  else arrancarAuto();
  actualizarBotonPausa();
};

// Con la pestaña en segundo plano el recap no avanza
document.addEventListener("visibilitychange", () => {
  if ($("#recap").hidden || recapPausa) return;
  if (document.hidden) detenerAuto();
  else arrancarAuto();
});

$("#btn-recap").onclick = abrirRecap;
$("#rc-cerrar").onclick = cerrarRecap;
$("#rc-ant").onclick = () => irRecap(-1);
$("#rc-sig").onclick = () => irRecap(1);
document.addEventListener("keydown", (e) => {
  if ($("#recap").hidden) return;
  if (e.key === "ArrowRight") irRecap(1);
  else if (e.key === "ArrowLeft") irRecap(-1);
  else if (e.key === "Escape") cerrarRecap();
  else if (e.key === "p" || e.key === "P") $("#rc-pausa").click();
});

/* ---------- Candado del recap ---------- */
const desbloqueo = typeof RECAP_DESBLOQUEO === "string" ? Date.parse(RECAP_DESBLOQUEO) : 0;
const leerLocal = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
// Modo desarrollador (se activa con el código del pie de la página): salta el candado del recap
const devActivo = () => leerLocal("dev") === "1" && leerLocal("dev_normal") !== "1";
const recapBloqueado = () => !devActivo() && Date.now() < desbloqueo;
let reloj = null;

function avisarBloqueo() {
  vibrar([60, 40, 60]);
  anima($("#btn-recap"), SACUDIDA, 400);
}

function actualizarCandado() {
  const falta = desbloqueo - Date.now();
  if (falta <= 0) {
    clearInterval(reloj);
    const btn = $("#btn-recap");
    btn.classList.remove("bloqueado");
    btn.setAttribute("aria-disabled", "false");
    $("#bloqueo").hidden = true;
    anima(btn, POP, 450);
    return;
  }
  const seg = Math.ceil(falta / 1000);
  const dos = (n) => String(n).padStart(2, "0");
  $("#c-h").textContent = dos(Math.floor(seg / 3600));
  $("#c-m").textContent = dos(Math.floor((seg % 3600) / 60));
  $("#c-s").textContent = dos(seg % 60);
}

function aplicarBloqueoRecap() {
  clearInterval(reloj);
  const bloqueado = recapBloqueado();
  const btn = $("#btn-recap");
  btn.classList.toggle("bloqueado", bloqueado);
  btn.setAttribute("aria-disabled", String(bloqueado));
  $("#bloqueo").hidden = !bloqueado;
  if (bloqueado) {
    actualizarCandado();
    reloj = setInterval(actualizarCandado, 250);
  }
}
aplicarBloqueoRecap();

if (location.hash === "#juego") mostrar("juego");
