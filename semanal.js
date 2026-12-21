/* ---------- Pregunta de la semana ---------- */
// Dirección del servidor y código del grupo. El código evita votos de desconocidos,
// pero al ir en una web pública no es un secreto: cualquiera que lea este archivo lo ve.
const API_SEMANAL = "https://alas6-semanal.alas6.workers.dev";
const CODIGO_GRUPO = "hn68ifGbXYbYufwR";

const sem = { datos: null, quien: null, elegidos: {}, editando: false, enviando: false, cargando: false, clave: "", iniciado: false, reloj: 0 };

const memoria = {
  leer(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  guardar(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* sin almacenamiento: no pasa nada */ } },
  borrar(k) { try { localStorage.removeItem(k); } catch (e) { /* idem */ } },
};

const fechaLarga = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const diaCorto = new Intl.DateTimeFormat("es-ES", { timeZone: "UTC", day: "numeric", month: "long" });
const semanaTexto = (iso) => "Semana del " + diaCorto.format(new Date(iso + "T00:00:00Z"));
const textoCierre = (ms) => {
  const p = Object.fromEntries(fechaLarga.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return `${p.weekday} ${p.day} de ${p.month} a las ${p.hour}:${p.minute}`;
};

async function llamar(ruta, opciones) {
  const control = new AbortController();
  const corte = setTimeout(() => control.abort(), 12000);
  try {
    const r = await fetch(API_SEMANAL + ruta, { ...opciones, signal: control.signal });
    let cuerpo = null;
    try { cuerpo = await r.json(); } catch (e) { /* respuesta sin JSON */ }
    return { ok: r.ok, estado: r.status, cuerpo };
  } finally { clearTimeout(corte); }
}

const ERRORES = {
  codigo: "El código del grupo no es correcto. Avisa a Héctor",
  demasiados_intentos: "Demasiados intentos seguidos. Espera un rato y vuelve a probar",
  cerrada: "Esta semana ya está cerrada, los resultados están listos",
  sin_pregunta: "Esta semana todavía no hay pregunta",
  votos: "Hay algún voto que no es válido, recarga la página",
  origen: "Esta web no tiene permiso para votar",
};

/* ---------- Carga ---------- */
async function cargarSemana(silencioso) {
  if (sem.cargando) return;
  sem.cargando = true;
  try {
    const r = await llamar("/api/semana");
    if (!r.ok || !r.cuerpo || !Array.isArray(r.cuerpo.miembros)) throw new Error("respuesta");
    const d = r.cuerpo;
    const base = d.semana + "|" + (d.pregunta ? d.pregunta.texto : "");
    const claveNueva = base + "|" + d.revelado + "|" + d.respondieron.join(",");
    const mismaBase = sem.clave.startsWith(base + "|");
    sem.datos = d;
    if (!silencioso || claveNueva !== sem.clave) {
      sem.clave = claveNueva;
      // Con el formulario abierto no lo repintamos por un voto ajeno: perdería lo que se está eligiendo
      if (!(silencioso && mismaBase && !d.revelado && formularioAbierto())) pintarSemana();
    }
  } catch (e) {
    if (!sem.datos) pintarError();
  } finally { sem.cargando = false; }
}

function iniciarSemanal() {
  if (!sem.iniciado) {
    sem.iniciado = true;
    sem.quien = memoria.leer("semanal_quien");
    sem.reloj = setInterval(() => {
      if (document.visibilityState === "visible" && !$("#pregunta").hidden) cargarSemana(true);
    }, 20000);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && !$("#pregunta").hidden) cargarSemana(true);
    });
    $("#pregunta").replaceChildren(el("p", "sm-carga", "Cargando"));
  }
  cargarSemana(false);
}

const formularioAbierto = () => !!$("#pregunta .sm-form");

/* ---------- Pintado ---------- */
function pintarError() {
  const caja = el("div", "sm-aviso");
  caja.append(el("p", "", "No he podido conectar con el servidor"));
  const b = el("button", "boton", "Reintentar");
  b.type = "button";
  b.onclick = () => { $("#pregunta").replaceChildren(el("p", "sm-carga", "Cargando")); cargarSemana(false); };
  caja.append(b);
  $("#pregunta").replaceChildren(titulo(), caja);
}

function titulo() {
  const t = el("div", "sm-cab");
  t.append(el("h2", "", "Pregunta de la semana"));
  t.append(el("p", "sm-sub", "Cambia cada lunes a las 5:00. Cada uno vota sobre los demás"));
  return t;
}

function pintarSemana() {
  const d = sem.datos;
  const raiz = $("#pregunta");
  const partes = [titulo()];
  if (sem.quien && !d.miembros.includes(sem.quien)) sem.quien = null;

  if (!d.pregunta) {
    const c = el("div", "sm-aviso");
    c.append(el("p", "", "Esta semana todavía no hay pregunta"));
    c.append(el("p", "sm-sub", "Cuando Héctor la añada aparecerá aquí"));
    partes.push(c);
  } else {
    const q = el("p", "burbuja grande sm-pregunta", d.pregunta.texto);
    partes.push(q);
    if (d.revelado) {
      partes.push(el("p", "sm-sub", textoVotaron(d)));
      partes.push(grafico(d.resultados, d.pregunta, d.miembros, d.ausentes, d.semana));
      partes.push(el("h3", "sm-h3", "Quién ha votado qué"));
      partes.push(resultados(d.resultados, d.pregunta, d.miembros, true, d.semana));
    } else if (sem.quien && d.respondieron.includes(sem.quien) && !sem.editando) {
      partes.push(esperando(d));
    } else {
      partes.push(formulario(d));
    }
  }

  if (d.anterior) partes.push(anterior(d.anterior, d.miembros));
  raiz.replaceChildren(...partes);
  const nuevo = raiz.querySelector(".sm-pasos");
  if (nuevo) animarEntrada(nuevo.children, 70);
}

function animarEntrada(hijos, paso) {
  if (quieto) return;
  [...hijos].forEach((h, i) => h.animate([{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }], { duration: 320, delay: i * paso, easing: "ease-out", fill: "backwards" }));
}

/* ---------- Formulario ---------- */
function formulario(d) {
  const cont = el("div", "sm-form");
  const estado = el("p", "sm-estado");
  estado.setAttribute("role", "status");

  if (!sem.quien) {
    cont.append(el("h3", "sm-h3", "¿Quién eres?"));
    const fila = el("div", "sm-quien");
    d.miembros.forEach((m) => {
      const b = el("button", "sm-opcion sm-persona");
      b.type = "button";
      b.append(cara(m), el("span", "sm-nom", m));
      if (d.respondieron.includes(m)) b.append(el("small", "", "ya votó"));
      b.onclick = () => {
        sem.quien = m;
        memoria.guardar("semanal_quien", m);
        sem.elegidos = {};
        pintarSemana();
      };
      fila.append(b);
    });
    cont.append(fila);
    return cont;
  }

  const yo = sem.quien;
  const cab = el("div", "sm-yo");
  cab.append(cara(yo, "mini"), el("span", "", "Votando como "), el("b", "", yo));
  const cambiar = el("button", "sm-enlace", "No soy " + yo);
  cambiar.type = "button";
  cambiar.onclick = () => { memoria.borrar("semanal_quien"); sem.quien = null; sem.elegidos = {}; sem.editando = false; pintarSemana(); };
  cab.append(cambiar);
  cont.append(cab);

  const otros = d.miembros.filter((m) => m !== yo);
  const progreso = el("p", "sm-progreso");
  const enviar = el("button", "boton sm-enviar", "Enviar votos");
  enviar.type = "button";

  const actualizar = () => {
    const hechos = otros.filter((o) => sem.elegidos[o]).length;
    progreso.textContent = `${hechos} de ${otros.length}`;
    const listo = hechos === otros.length && !sem.enviando;
    enviar.disabled = !listo;
  };

  const pasos = el("div", "sm-pasos");
  otros.forEach((o, n) => {
    const caja = el("fieldset", "sm-caja sm-c" + (n % 4));
    const leyenda = el("legend");
    leyenda.append(cara(o, "mini"), el("span", "", o));
    caja.append(leyenda);
    const rejilla = el("div", "sm-opciones");
    d.pregunta.opciones.forEach((op) => {
      const b = el("button", "sm-opcion", op);
      b.type = "button";
      b.setAttribute("aria-pressed", sem.elegidos[o] === op ? "true" : "false");
      b.onclick = () => {
        sem.elegidos[o] = op;
        rejilla.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", x === b ? "true" : "false"));
        anima(b, POP, 200);
        vibrar(8);
        estado.textContent = "";
        actualizar();
      };
      rejilla.append(b);
    });
    caja.append(rejilla);
    pasos.append(caja);
  });
  cont.append(pasos);

  const pie = el("div", "sm-pie");
  pie.append(progreso, enviar);
  cont.append(pie, estado);
  actualizar();

  enviar.onclick = async () => {
    if (sem.enviando) return;
    sem.enviando = true;
    enviar.disabled = true;
    enviar.textContent = "Enviando";
    estado.textContent = "";
    try {
      const r = await llamar("/api/votar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ codigo: CODIGO_GRUPO, quien: yo, votos: sem.elegidos }),
      });
      if (r.ok && r.cuerpo && r.cuerpo.ok) {
        vibrar([20, 40, 20]);
        sem.editando = false;
        sem.elegidos = {};
        sem.enviando = false;
        sem.datos.respondieron = r.cuerpo.respondieron;
        sem.clave = "";
        await cargarSemana(false);
        return;
      }
      estado.textContent = (r.cuerpo && ERRORES[r.cuerpo.error]) || "No se han podido enviar los votos, inténtalo de nuevo";
    } catch (e) {
      estado.textContent = "Sin conexión con el servidor, inténtalo de nuevo";
    }
    sem.enviando = false;
    enviar.textContent = "Enviar votos";
    anima(enviar, SACUDIDA, 350);
    vibrar([30, 40, 30]);
    actualizar();
  };
  return cont;
}

/* ---------- Esperando al resto ---------- */
function esperando(d) {
  const c = el("div", "sm-espera");
  c.append(el("h3", "sm-h3", "Votos enviados"));
  const ausentes = d.ausentes || [];
  const faltan = d.miembros.filter((m) => !ausentes.includes(m) && !d.respondieron.includes(m)).length;
  const quienes = ausentes.length ? "todos menos " + ausentes.join(" y ") : "los cinco";
  c.append(el("p", "sm-sub", `Faltan ${faltan} por votar. Los resultados salen cuando voten ${quienes} o el ${textoCierre(d.cierre)}`));
  const lista = el("ul", "sm-estados");
  d.miembros.forEach((m) => {
    const ya = d.respondieron.includes(m);
    const fuera = !ya && ausentes.includes(m);
    const li = el("li", ya ? "hecho" : "falta");
    const quien = el("span", "sm-quien-fila");
    quien.append(cara(m, "mini"), el("span", "", m));
    li.append(quien, el("b", "", ya ? "Ha votado" : fuera ? "No participa" : "Falta"));
    lista.append(li);
  });
  c.append(lista);
  const b = el("button", "sm-enlace", "Cambiar mis votos");
  b.type = "button";
  b.onclick = () => { sem.editando = true; sem.elegidos = {}; pintarSemana(); };
  c.append(b);
  return c;
}

/* ---------- Resultados ---------- */
function textoVotaron(d) {
  const aus = d.ausentes || [];
  return aus.length ? `Han votado todos menos ${aus.join(" y ")}` : "Han votado los cinco";
}

// Una línea por persona: qué opción le ha tocado, o "Empate" si hay varias igual de votadas
function tiraGanadores(res, miembros) {
  const lista = el("ul", "sm-tira");
  miembros.forEach((m) => {
    const r = res[m];
    if (!r) return;
    const { max, nombres } = ganadores(r.conteo);
    const li = el("li", "sm-tira-item" + (nombres.length === 1 ? "" : " empate"));
    li.append(cara(m, "mini"));
    const quien = el("span", "sm-tira-quien", m);
    let gran, peque;
    if (!nombres.length) { gran = "Sin votos"; peque = ""; }
    else if (nombres.length === 1) { gran = nombres[0]; peque = `${max} ${max === 1 ? "voto" : "votos"}`; }
    else if (nombres.length === 2) { gran = "Empate"; peque = nombres.join(" y "); }
    else { gran = "Empate"; peque = max === 1 ? "Todos distintos" : `${nombres.length} opciones a ${max}`; }
    const res2 = el("span", "sm-tira-res");
    res2.append(el("b", "", gran));
    if (peque) res2.append(el("small", "", peque));
    li.append(quien, res2);
    lista.append(li);
  });
  return lista;
}

// Cómo leer la tabla, con un ejemplo de cada símbolo
function leyendaGrafico() {
  const c = el("div", "sm-leyenda");
  c.append(el("p", "", "Cada fila es una opción. Cada columna es la persona sobre la que se ha votado. El número son los votos que ha recibido esa persona con esa opción."));
  const claves = el("ul", "sm-claves");
  [["sm-celda", "2", "votos"], ["sm-celda gana", "3", "lo más votado"], ["sm-celda cero", "", "ninguno"]].forEach(([clase, n, texto]) => {
    const li = el("li");
    li.append(el("span", clase, n), el("span", "", texto));
    claves.append(li);
  });
  c.append(claves);
  return c;
}

// Gráfico: una fila por opción y una columna por persona; cada casilla cuenta cuántos votos recibió
// esa persona con esa opción. La opción (u opciones) más votada de cada persona va marcada.
function grafico(res, pregunta, miembros, ausentes, semana) {
  const caja = el("section", "sm-grafico");
  caja.setAttribute("aria-label", "Gráfico de resultados");
  caja.append(el("h3", "sm-h3", "Lo más votado de cada uno"));
  caja.append(tiraGanadores(res, miembros));
  caja.append(el("h3", "sm-h3", "Todos los votos"));
  caja.append(leyendaGrafico());
  const largas = pregunta.opciones.some((o) => o.length > 12);
  const tabla = el("table", "sm-tabla" + (largas ? " largas" : ""));
  const cab = el("tr");
  cab.append(el("td"));
  const ganan = {};
  let tope = 1;
  miembros.forEach((m) => {
    if (!res[m]) return;
    const g = ganadores(res[m].conteo);
    ganan[m] = g.max ? g.nombres : [];
    if (g.max > tope) tope = g.max;
    const th = el("th");
    th.scope = "col";
    th.append(cara(m, "mini"), el("span", "corto", m.slice(0, 3)), el("span", "largo", m));
    th.title = m;
    cab.append(th);
  });
  const cabecera = el("thead");
  cabecera.append(cab);
  tabla.append(cabecera);
  const cuerpo = el("tbody");
  pregunta.opciones.forEach((o) => {
    const fila = el("tr");
    const lado = el("th", "", o);
    lado.scope = "row";
    fila.append(lado);
    miembros.forEach((m) => {
      if (!res[m]) return;
      const n = res[m].conteo[o] || 0;
      const td = el("td");
      const fuerza = n ? 0.25 + 0.75 * n / tope : 0;
      const c = el("span", "sm-celda" + (n ? "" : " cero") + (n && fuerza < 0.55 ? " claro" : "") + (n && ganan[m].includes(o) ? " gana" : ""), n ? String(n) : "");
      if (n) {
        c.style.setProperty("--i", fuerza.toFixed(2));
        c.setAttribute("aria-label", `${m}: ${o}, ${n} ${n === 1 ? "voto" : "votos"}`);
      }
      td.append(c);
      fila.append(td);
    });
    cuerpo.append(fila);
  });
  tabla.append(cuerpo);
  caja.append(tabla);
  const nota = [];
  if (ausentes && ausentes.length) nota.push(`${ausentes.join(" y ")} no ha participado esta semana, así que no ha votado`);
  if (nota.length) caja.append(el("p", "sm-nota", nota.join(". ")));
  const boton = el("button", "boton sm-imagen", "Descargar imagen");
  boton.type = "button";
  boton.onclick = () => descargarGrafico(boton, res, pregunta, miembros, ausentes || [], semana);
  caja.append(boton);
  return caja;
}

/* ---------- Imagen del gráfico (para guardar o compartir) ---------- */
function fechaSemana(semana) {
  const f = new Date(semana + "T12:00:00");
  return isNaN(f) ? "" : f.toLocaleDateString("es-ES", { day: "numeric", month: "long" });
}

// Letra arcade (la misma de la web). Si no cargan a tiempo, el lienzo usa la letra de reserva.
const A_TEXTO = '"Arcade Texto", "Courier New", monospace';
const A_TITULO = '"Arcade Titulo", "Courier New", monospace';
async function cargarFuentesArcade() {
  if (!document.fonts || !document.fonts.load) return;
  const pedir = Promise.all([document.fonts.load(`700 40px ${A_TITULO}`), document.fonts.load(`400 40px ${A_TEXTO}`)]).catch(() => {});
  await Promise.race([pedir, new Promise((r) => setTimeout(r, 2000))]);
}

// Cuadro arcade: borde blanco grueso y sombra roja dura
function cuadroArcade(ctx, x, y, w, h, relleno, borde, grosor, sombra) {
  if (sombra) { ctx.fillStyle = "#e0375f"; ctx.fillRect(x + sombra, y + sombra, w, h); }
  ctx.fillStyle = borde;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = relleno;
  ctx.fillRect(x + grosor, y + grosor, w - 2 * grosor, h - 2 * grosor);
}

// Cielo de noche con estrellas, luna y ciudad
function fondoArcade(ctx, W, H) {
  ctx.fillStyle = "#14123a";
  ctx.fillRect(0, 0, W, H);
  let semilla = 7;
  const azar = () => { semilla = (semilla * 1664525 + 1013904223) % 4294967296; return semilla / 4294967296; };
  const colores = ["#ffffff", "#ffd84d", "#8fd3ff", "#ff8fbf"];
  for (let n = 0; n < Math.round(H / 14); n++) {
    const t = azar() < 0.2 ? 8 : 4;
    ctx.globalAlpha = 0.25 + azar() * 0.55;
    ctx.fillStyle = colores[Math.floor(azar() * colores.length)];
    ctx.fillRect(Math.floor(azar() * (W / 4)) * 4, Math.floor(azar() * (H / 4)) * 4, t, t);
  }
  ctx.globalAlpha = 1;
  // Luna en cuarto creciente, hecha de píxeles
  const cx = W - 118, cy = 84, r = 40, u = 8;
  for (let yy = -r; yy < r; yy += u) for (let xx = -r; xx < r; xx += u) {
    const dentro = (xx + u / 2) ** 2 + (yy + u / 2) ** 2 <= r * r;
    const corte = (xx + u / 2 - 18) ** 2 + (yy + u / 2 + 10) ** 2 <= (r - 4) ** 2;
    if (dentro && !corte) { ctx.fillStyle = "#fff3b0"; ctx.fillRect(cx + xx, cy + yy, u, u); }
  }
  // Ciudad al fondo
  const base = H;
  let x = 0;
  while (x < W) {
    const ancho = 40 + Math.floor(azar() * 4) * 16;
    const alto = 40 + Math.floor(azar() * 6) * 16;
    ctx.fillStyle = "#1f1c5c";
    ctx.fillRect(x, base - alto, ancho, alto);
    ctx.fillStyle = "#ffd84d";
    for (let wy = base - alto + 12; wy < base - 12; wy += 20) for (let wx = x + 10; wx < x + ancho - 12; wx += 16) {
      if (azar() < 0.28) { ctx.globalAlpha = 0.85; ctx.fillRect(wx, wy, 8, 8); }
    }
    ctx.globalAlpha = 1;
    x += ancho + 4;
  }
}

async function imagenGrafico(res, pregunta, miembros, ausentes, semana, faltan = []) {
  await cargarFuentesArcade();
  const W = 1080, M = 40, SOMBRA = 12, BORDE = 8, DENTRO = 28;
  const personas = miembros.filter((m) => res[m]);
  const medidor = document.createElement("canvas").getContext("2d");

  const anchoPanel = W - 2 * M - SOMBRA;
  const anchoCol = 136;
  const anchoEtiq = anchoPanel - 2 * BORDE - 2 * DENTRO - personas.length * anchoCol;
  medidor.font = `400 36px ${A_TEXTO}`;
  const etiquetas = pregunta.opciones.map((o) => partirLineas(medidor, o, anchoEtiq - 12));
  const votantes = (m, o) => ((res[m] && res[m].votos) || []).filter((v) => v.valor === o).map((v) => v.quien);
  const LADO_VOTO = 32, ALTO_CASILLA = 64;
  const altoFila = etiquetas.map((l, i) => {
    const mas = Math.max(0, ...personas.map((m) => votantes(m, pregunta.opciones[i]).length));
    const altoCaras = mas > 3 ? 2 * LADO_VOTO + 2 : mas ? LADO_VOTO : 0;
    return Math.max(mas ? ALTO_CASILLA + 10 + altoCaras + 30 : 108, l.length * 46 + 32);
  });
  medidor.font = `700 60px ${A_TITULO}`;
  const titulo = partirLineas(medidor, pregunta.texto, W - 2 * M);
  const altoTitulo = titulo.length * 72;
  const altoCab = 152;
  const altoTabla = altoCab + altoFila.reduce((a, b) => a + b, 0);
  const nota = faltan.length ? `Resultado parcial: faltan por votar ${faltan.join(" y ")}` : ausentes.length ? `${ausentes.join(" y ")} no ha participado esta semana` : "Han votado los cinco";
  medidor.font = `400 44px ${A_TEXTO}`;
  const lineasTitNota = partirLineas(medidor, nota, W - 2 * M);
  medidor.font = `400 34px ${A_TEXTO}`;
  const lineasNota = partirLineas(medidor, "El número son los votos que ha recibido cada uno, y debajo van las caras de quienes se los han dado.", W - 2 * M);
  const yNotas2 = (lineasTitNota.length - 1) * 50;

  const yTitulo = 150;
  const yPanel = yTitulo + altoTitulo + 40;
  const altoPanel = 2 * BORDE + 2 * DENTRO + altoTabla;
  const yNotas = yPanel + altoPanel + SOMBRA + 64;
  const yLeyenda = yNotas + yNotas2 + 62 + lineasNota.length * 42;
  const yPie = yLeyenda + 92;
  const H = yPie + 40 + 150;

  const lienzo = document.createElement("canvas");
  lienzo.width = W;
  lienzo.height = H;
  const ctx = lienzo.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  fondoArcade(ctx, W, H);

  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffd84d";
  ctx.font = `700 32px ${A_TITULO}`;
  espaciado(ctx, 3);
  ctx.fillText("PREGUNTA DE LA SEMANA", M, 100);
  espaciado(ctx, 0);
  ctx.fillStyle = "#ffffff";
  ctx.font = `700 60px ${A_TITULO}`;
  titulo.forEach((l, i) => ctx.fillText(l, M, yTitulo + 56 + i * 72));

  // Panel con la tabla
  cuadroArcade(ctx, M, yPanel, anchoPanel, altoPanel, "#1f1c5c", "#ffffff", BORDE, SOMBRA);
  const x0 = M + BORDE + DENTRO, y0 = yPanel + BORDE + DENTRO;
  const ladoCara = 80;
  personas.forEach((m, j) => {
    const cx = x0 + anchoEtiq + j * anchoCol + anchoCol / 2;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(cx - ladoCara / 2 - 4, y0 - 4, ladoCara + 8, ladoCara + 8);
    pintarCara(ctx, m, cx - ladoCara / 2, y0, ladoCara);
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.font = `400 29px ${A_TEXTO}`;
    ctx.fillStyle = (PERSONAS[m] && PERSONAS[m].acento) || "#ffffff";
    ctx.fillText(m, cx, y0 + ladoCara + 40);
  });

  const ganan = {};
  let tope = 1;
  personas.forEach((m) => {
    const g = ganadores(res[m].conteo);
    ganan[m] = g.max ? g.nombres : [];
    if (g.max > tope) tope = g.max;
  });
  let y = y0 + altoCab;
  const ancho = anchoPanel - 2 * BORDE - 2 * DENTRO;
  // Línea gruesa bajo los nombres
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(x0, y - 8, ancho, 4);
  pregunta.opciones.forEach((o, i) => {
    const h = altoFila[i];
    if (i > 0) {
      ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
      for (let px = 0; px < ancho; px += 12) ctx.fillRect(x0 + px, y, 4, 4);
    }
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.font = `400 36px ${A_TEXTO}`;
    ctx.fillStyle = "#ffffff";
    const l = etiquetas[i];
    l.forEach((t, k) => ctx.fillText(t, x0 + 4, y + h / 2 + (k - (l.length - 1) / 2) * 46));
    personas.forEach((m, j) => {
      const n = res[m].conteo[o] || 0;
      const cx = x0 + anchoEtiq + j * anchoCol + anchoCol / 2;
      const cy = y + h / 2;
      if (!n) {
        ctx.fillStyle = "#4a4590";
        ctx.fillRect(cx - 4, cy - 4, 8, 8);
        return;
      }
      const gana = ganan[m].includes(o);
      const fuerza = 0.25 + 0.75 * n / tope;
      const quienes = votantes(m, o);
      const masFila = Math.max(0, ...personas.map((p) => votantes(p, o).length));
      const bloque = ALTO_CASILLA + 10 + (masFila > 3 ? 2 * LADO_VOTO + 2 : LADO_VOTO);
      const arriba = y + (h - bloque) / 2;
      const lado = ALTO_CASILLA, ccy = arriba + lado / 2;
      const relleno = gana ? "#ffd84d" : mezclaHex("#3a3590", "#8fd3ff", fuerza);
      if (gana) cuadroArcade(ctx, cx - lado / 2, arriba, lado, lado, relleno, "#ffffff", 6, 6);
      else { ctx.fillStyle = relleno; ctx.fillRect(cx - lado / 2, arriba, lado, lado); }
      ctx.fillStyle = gana || fuerza >= 0.6 ? "#14123a" : "#ffffff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `700 40px ${A_TITULO}`;
      ctx.fillText(String(n), cx, ccy + 2);
      // Las caras de quienes han votado esto, justo debajo
      const hueco = 2;
      // Hasta 3 en una fila; con 4, dos filas de dos para que no se toquen con las de la columna de al lado
      const porFila = quienes.length > 3 ? 2 : quienes.length;
      quienes.forEach((q, k) => {
        const fila = Math.floor(k / porFila), col = k % porFila;
        const enFila = Math.min(porFila, quienes.length - fila * porFila);
        const ancho = enFila * LADO_VOTO + (enFila - 1) * hueco;
        pintarCara(ctx, q, cx - ancho / 2 + col * (LADO_VOTO + hueco), arriba + lado + 10 + fila * (LADO_VOTO + hueco), LADO_VOTO);
      });
    });
    y += h;
  });

  // Notas, leyenda y pie
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = faltan.length ? "#ff8fbf" : "#ffd84d";
  ctx.font = `400 44px ${A_TEXTO}`;
  lineasTitNota.forEach((t, i) => ctx.fillText(t, M, yNotas + i * 50));
  ctx.fillStyle = "#d9d4ff";
  ctx.font = `400 34px ${A_TEXTO}`;
  lineasNota.forEach((t, i) => ctx.fillText(t, M, yNotas + yNotas2 + 50 + i * 42));
  cuadroArcade(ctx, M, yLeyenda - 30, 36, 36, "#ffd84d", "#ffffff", 4, 4);
  ctx.fillStyle = "#d9d4ff";
  ctx.fillText("Lo más votado de cada uno", M + 58, yLeyenda);
  if (typeof NOMBRE_GRUPO === "string") {
    ctx.font = `400 34px ${A_TEXTO}`;
    ctx.textAlign = "center";
    ctx.fillStyle = "#8fd3ff";
    const f = fechaSemana(semana);
    ctx.fillText(f ? `${NOMBRE_GRUPO}  -  Semana del ${f}` : NOMBRE_GRUPO, W / 2, yPie);
  }
  return lienzo;
}

async function descargarGrafico(boton, res, pregunta, miembros, ausentes, semana, faltan = []) {
  if (boton.disabled) return;
  boton.disabled = true;
  const texto = boton.textContent;
  boton.textContent = "Preparando...";
  try {
    const lienzo = await imagenGrafico(res, pregunta, miembros, ausentes, semana, faltan);
    const blob = await new Promise((r) => lienzo.toBlob(r, "image/png"));
    if (!blob) throw new Error("sin imagen");
    const nombre = `pregunta-semanal-${semana}${faltan.length ? "-parcial" : ""}.png`;
    const archivo = new File([blob], nombre, { type: "image/png" });
    // En el móvil se abre el menú de compartir (permite "Guardar imagen"); en el ordenador, descarga directa
    let hecho = false;
    if (matchMedia("(pointer: coarse)").matches && navigator.canShare && navigator.canShare({ files: [archivo] })) {
      try { await navigator.share({ files: [archivo] }); hecho = true; } catch (e) { if (e && e.name === "AbortError") hecho = true; }
    }
    if (!hecho) {
      const url = URL.createObjectURL(blob);
      const a = el("a");
      a.href = url;
      a.download = nombre;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    }
    boton.textContent = "Imagen lista";
  } catch (e) {
    boton.textContent = "No se pudo crear la imagen";
  }
  setTimeout(() => { boton.textContent = texto; boton.disabled = false; }, 1800);
}

function ganadores(conteo) {
  let max = 0;
  Object.values(conteo).forEach((n) => { if (n > max) max = n; });
  return { max, nombres: max ? Object.keys(conteo).filter((k) => conteo[k] === max) : [] };
}

function tarjeta(m, r, opciones, n) {
  const t = el("article", "sm-res sm-c" + (n % 4));
  const { max, nombres } = ganadores(r.conteo);
  const cab = el("div", "sm-res-cab");
  const nombre = el("h3", "sm-nombre");
  nombre.append(cara(m, "mini"), el("span", "", m));
  cab.append(nombre);
  cab.append(el("span", "sm-total", r.votos.length ? `${r.votos.length} ${r.votos.length === 1 ? "voto" : "votos"}` : "Sin votos"));
  t.append(cab);
  if (nombres.length) {
    if (nombres.length >= 3) {
      t.append(el("p", "sm-gana", max === 1 ? "Todos distintos" : `Empate a ${max}`));
    } else {
      t.append(el("p", "sm-gana" + (nombres.length === 2 ? " dos" : ""), nombres.join(" / ")));
      if (nombres.length === 2) t.append(el("p", "sm-empate", "Empate"));
    }
    const barras = el("ul", "sm-barras");
    opciones.filter((o) => r.conteo[o] > 0).sort((a, b) => r.conteo[b] - r.conteo[a]).forEach((o) => {
      const li = el("li");
      li.append(el("span", "", o));
      const pista = el("i");
      const relleno = el("em");
      relleno.style.width = (r.conteo[o] / max) * 100 + "%";
      pista.append(relleno);
      li.append(pista, el("b", "", String(r.conteo[o])));
      barras.append(li);
    });
    t.append(barras);
    const votos = el("ul", "sm-votos");
    r.votos.forEach((v) => {
      const li = el("li");
      li.append(el("span", "", v.quien), el("b", "", v.valor));
      votos.append(li);
    });
    t.append(votos);
  }
  return t;
}

function resultados(res, pregunta, miembros, animado, semana) {
  const cont = el("div", "sm-resultados");
  miembros.forEach((m, n) => { if (res[m]) cont.append(tarjeta(m, res[m], pregunta.opciones, n)); });
  const clave = "semanal_visto_" + semana;
  if (animado && !quieto && !memoria.leer(clave)) {
    memoria.guardar(clave, "1");
    const hijos = [...cont.children];
    hijos.forEach((h) => { h.style.opacity = "0"; });
    hijos.forEach((h, i) => setTimeout(() => {
      h.style.opacity = "";
      h.animate([{ opacity: 0, transform: "scale(.88) translateY(18px)" }, { opacity: 1, transform: "scale(1.03)" }, { opacity: 1, transform: "scale(1)" }], { duration: 480, easing: "cubic-bezier(.2,.8,.3,1)" });
      vibrar(12);
      if (i === hijos.length - 1) confeti(h, 26);
    }, 350 + i * 650));
  } else if (animado) {
    memoria.guardar(clave, "1");
  }
  return cont;
}

/* ---------- Semanas anteriores ---------- */
function bloqueSemana(s, miembros, abierta) {
  const det = el("details", "sm-prev");
  if (abierta) det.open = true;
  const sum = el("summary");
  sum.append(el("small", "", semanaTexto(s.semana)), el("span", "", s.pregunta.texto));
  det.append(sum);
  const n = s.respondieron.length;
  const aus = s.ausentes || [];
  det.append(el("p", "sm-sub", n === 0 ? "Nadie votó esta semana" : `Votaron ${n} de ${miembros.length}` + (aus.length ? `. ${aus.join(" y ")} no participa` : "")));
  if (n) det.append(grafico(s.resultados, s.pregunta, miembros, aus, s.semana), resultados(s.resultados, s.pregunta, miembros, false, s.semana));
  return det;
}

function anterior(a, miembros) {
  const cont = el("section", "sm-anteriores");
  cont.append(el("h3", "sm-h3", "Semanas anteriores"));
  const lista = el("div", "sm-lista");
  lista.append(bloqueSemana(a, miembros, false));
  cont.append(lista);
  const mas = el("button", "sm-enlace", "Ver más semanas");
  mas.type = "button";
  mas.onclick = async () => {
    mas.disabled = true;
    mas.textContent = "Cargando";
    try {
      const r = await llamar("/api/historial");
      if (!r.ok || !r.cuerpo) throw new Error("respuesta");
      const otras = r.cuerpo.semanas.filter((s) => s.semana !== a.semana);
      otras.forEach((s) => lista.append(bloqueSemana(s, miembros, false)));
      mas.remove();
      if (!otras.length) cont.append(el("p", "sm-sub", "No hay más semanas todavía"));
    } catch (e) {
      mas.disabled = false;
      mas.textContent = "No se ha podido cargar, reintentar";
    }
  };
  cont.append(mas);
  return cont;
}

if (location.hash === "#pregunta") mostrar("pregunta");
