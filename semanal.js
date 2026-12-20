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

async function imagenGrafico(res, pregunta, miembros, ausentes, semana, faltan = []) {
  await cargarFuentes();
  const W = 1080, M = 64, DENTRO = 40;
  const personas = miembros.filter((m) => res[m]);
  const medidor = document.createElement("canvas").getContext("2d");

  // Medidas: columna de etiquetas, columnas de personas y alto de cada fila
  const anchoCol = 126;
  const anchoEtiq = W - 2 * M - 2 * DENTRO - personas.length * anchoCol;
  medidor.font = `500 36px ${FUENTE_TEXTO}`;
  const etiquetas = pregunta.opciones.map((o) => partirLineas(medidor, o, anchoEtiq - 16));
  const altoFila = etiquetas.map((l) => Math.max(104, l.length * 44 + 28));
  medidor.font = `800 70px ${FUENTE_TITULOS}`;
  const titulo = partirLineas(medidor, pregunta.texto, W - 2 * M);
  const altoTitulo = titulo.length * 80;
  const altoCab = 70;
  const altoTabla = altoCab + altoFila.reduce((a, b) => a + b, 0);
  const notas = [faltan.length ? `Resultado parcial: faltan por votar ${faltan.join(" y ")}` : ausentes.length ? `${ausentes.join(" y ")} no ha participado esta semana` : "Han votado los cinco", "El número son los votos que ha recibido cada uno. El borde marca lo más votado."];

  const yTitulo = 150;
  const yCard = yTitulo + altoTitulo + 50;
  const altoCard = DENTRO * 2 + altoTabla;
  const yNotas = yCard + altoCard + 56;
  medidor.font = `500 34px ${FUENTE_TEXTO}`;
  const lineasNota = partirLineas(medidor, notas[1], W - 2 * M);
  const H = yNotas + 78 + lineasNota.length * 44 + 190;

  const lienzo = document.createElement("canvas");
  lienzo.width = W;
  lienzo.height = H;
  const ctx = lienzo.getContext("2d");
  ctx.fillStyle = "#ece8fe";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#3b3ff0";
  ctx.globalAlpha = 0.09;
  [[W + 80, 200, 330], [-50, H * 0.62, 240], [W * 0.8, H + 10, 190]].forEach(([cx, cy, r]) => { ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); });
  ctx.globalAlpha = 1;

  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  ctx.fillStyle = TINTA;
  ctx.font = `700 34px ${FUENTE_TEXTO}`;
  espaciado(ctx, 3);
  ctx.globalAlpha = 0.65;
  ctx.fillText("PREGUNTA DE LA SEMANA", M, 96);
  ctx.globalAlpha = 1;
  espaciado(ctx, -1);
  ctx.font = `800 70px ${FUENTE_TITULOS}`;
  titulo.forEach((l, i) => ctx.fillText(l, M, yTitulo + 62 + i * 80));
  espaciado(ctx, 0);

  // Tarjeta blanca con la tabla
  ctx.fillStyle = "#ffffff";
  rectRedondo(ctx, M, yCard, W - 2 * M, altoCard, 44);
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = TINTA;
  ctx.stroke();

  const x0 = M + DENTRO, y0 = yCard + DENTRO;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `700 29px ${FUENTE_TEXTO}`;
  ctx.fillStyle = TINTA;
  personas.forEach((m, j) => ctx.fillText(m, x0 + anchoEtiq + j * anchoCol + anchoCol / 2, y0 + altoCab / 2 - 6));

  const ganan = {};
  let tope = 1;
  personas.forEach((m) => {
    const g = ganadores(res[m].conteo);
    ganan[m] = g.max ? g.nombres : [];
    if (g.max > tope) tope = g.max;
  });
  let y = y0 + altoCab;
  pregunta.opciones.forEach((o, i) => {
    const h = altoFila[i];
    ctx.textAlign = "left";
    ctx.font = `500 36px ${FUENTE_TEXTO}`;
    ctx.fillStyle = TINTA;
    const l = etiquetas[i];
    l.forEach((t, k) => ctx.fillText(t, x0 + 4, y + h / 2 + (k - (l.length - 1) / 2) * 44));
    personas.forEach((m, j) => {
      const n = res[m].conteo[o] || 0;
      const cx = x0 + anchoEtiq + j * anchoCol + anchoCol / 2;
      const cy = y + h / 2;
      if (!n) {
        ctx.fillStyle = "rgba(28, 26, 51, 0.2)";
        ctx.beginPath(); ctx.arc(cx, cy, 8, 0, Math.PI * 2); ctx.fill();
        return;
      }
      const fuerza = 0.25 + 0.75 * n / tope;
      const lado = 92;
      ctx.fillStyle = `rgba(59, 63, 240, ${fuerza.toFixed(2)})`;
      rectRedondo(ctx, cx - lado / 2, cy - lado / 2 + 2, lado, lado - 8, 24);
      ctx.fill();
      if (ganan[m].includes(o)) { ctx.lineWidth = 6; ctx.strokeStyle = TINTA; ctx.stroke(); }
      ctx.fillStyle = fuerza < 0.55 ? TINTA : "#ffffff";
      ctx.textAlign = "center";
      ctx.font = `800 48px ${FUENTE_TITULOS}`;
      ctx.fillText(String(n), cx, cy - 1);
    });
    y += h;
  });

  // Notas y pie
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = TINTA;
  ctx.font = `700 40px ${FUENTE_TEXTO}`;
  ctx.fillText(notas[0], M, yNotas + 20);
  ctx.font = `500 34px ${FUENTE_TEXTO}`;
  ctx.globalAlpha = 0.7;
  lineasNota.forEach((t, i) => ctx.fillText(t, M, yNotas + 78 + i * 44));
  if (typeof NOMBRE_GRUPO === "string") {
    ctx.font = `600 34px ${FUENTE_TEXTO}`;
    ctx.textAlign = "center";
    ctx.globalAlpha = 0.6;
    const f = fechaSemana(semana);
    ctx.fillText(f ? `${NOMBRE_GRUPO}  ·  Semana del ${f}` : NOMBRE_GRUPO, W / 2, H - 80);
  }
  ctx.globalAlpha = 1;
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
