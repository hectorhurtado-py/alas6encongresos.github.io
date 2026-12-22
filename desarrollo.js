/* ---------- Pregunta de desarrollo ---------- */
// Una pregunta a la semana para contestar escribiendo. Usa el mismo servidor y código que la pregunta de la semana.
// Las respuestas no salen del servidor hasta que han contestado todos (Julián es opcional).
// Se carga después de semanal.js (usa llamar, memoria, CODIGO_GRUPO, textoCierre, semanaTexto, fechaSemana y cara)
// y de arcade.js (usa Sonido, pintarCara y fondoArcade vía semanal.js).

const des = { datos: null, editando: false, enviando: false, cargando: false, clave: "", iniciado: false };
const MAX_DESARROLLO = 800;
const SEP_AUTOR = 64; // hueco entre el panel y el autor en la tarjeta

const ERRORES_DESARROLLO = {
  codigo: "El código del grupo no es correcto. Avisa a Héctor",
  demasiados_intentos: "Demasiados intentos seguidos. Espera un rato y vuelve a probar",
  cerrada: "Esta semana ya se han destapado las respuestas, no se puede cambiar",
  sin_pregunta: "Esta semana todavía no hay pregunta",
  texto_vacio: "Escribe algo antes de enviar",
  texto_largo: "El texto es demasiado largo",
  origen: "Esta web no tiene permiso para enviar respuestas",
};

// Quién soy: el mismo dato que usa la pregunta de la semana
const yoDesarrollo = (d) => {
  const q = memoria.leer("semanal_quien");
  return q && d.miembros.includes(q) ? q : null;
};
const claveBorrador = (d, quien) => `desarrollo_${d.semana}_${quien}`;

/* ---------- Carga ---------- */
async function cargarDesarrollo(silencioso) {
  if (des.cargando) return;
  des.cargando = true;
  try {
    const r = await llamar("/api/desarrollo");
    if (!r.ok || !r.cuerpo || !Array.isArray(r.cuerpo.miembros)) throw new Error("respuesta");
    const d = r.cuerpo;
    const claveNueva = d.semana + "|" + (d.pregunta ? d.pregunta.texto : "") + "|" + d.revelado + "|" + d.respondieron.join(",");
    const mismaSemana = des.clave.startsWith(d.semana + "|" + (d.pregunta ? d.pregunta.texto : "") + "|");
    des.datos = d;
    if (!silencioso || claveNueva !== des.clave) {
      des.clave = claveNueva;
      // Con el texto a medias no repintamos porque conteste otro: se perdería lo escrito
      if (!(silencioso && mismaSemana && !d.revelado && $("#desarrollo .ds-form"))) pintarDesarrollo();
    }
  } catch (e) {
    if (!des.datos) pintarErrorDesarrollo();
  } finally { des.cargando = false; }
}

function iniciarDesarrollo() {
  if (!des.iniciado) {
    des.iniciado = true;
    setInterval(() => {
      if (document.visibilityState === "visible" && !$("#desarrollo").hidden) cargarDesarrollo(true);
    }, 20000);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && !$("#desarrollo").hidden) cargarDesarrollo(true);
    });
    $("#desarrollo").replaceChildren(el("p", "sm-carga", "Cargando"));
  }
  cargarDesarrollo(false);
}

function cabeceraDesarrollo() {
  const t = el("div", "sm-cab");
  t.append(el("h2", "", "Pregunta de desarrollo"));
  t.append(el("p", "sm-sub", "Cambia cada lunes a las 5:00. Cada uno escribe su respuesta y se destapan cuando han contestado todos"));
  return t;
}

function pintarErrorDesarrollo() {
  const caja = el("div", "sm-aviso");
  caja.append(el("p", "", "No he podido conectar con el servidor"));
  const b = el("button", "boton", "Reintentar");
  b.type = "button";
  b.onclick = () => { $("#desarrollo").replaceChildren(el("p", "sm-carga", "Cargando")); cargarDesarrollo(false); };
  caja.append(b);
  $("#desarrollo").replaceChildren(cabeceraDesarrollo(), caja);
}

/* ---------- Pintado ---------- */
function pintarDesarrollo() {
  const d = des.datos;
  const raiz = $("#desarrollo");
  const partes = [cabeceraDesarrollo()];
  const yo = yoDesarrollo(d);

  if (!d.pregunta) {
    const c = el("div", "sm-aviso");
    c.append(el("p", "", "Esta semana todavía no hay pregunta"));
    c.append(el("p", "sm-sub", "Cuando Héctor la añada aparecerá aquí"));
    partes.push(c);
  } else {
    partes.push(el("p", "burbuja grande sm-pregunta", d.pregunta.texto));
    // Atajo del modo desarrollador: las tarjetas se bajan desde su panel, aunque falte gente por contestar
    if (devActivo() && typeof abrirPanel === "function") {
      const atajo = el("button", "boton ds-atajo", "Descargar respuestas (modo desarrollador)");
      atajo.type = "button";
      atajo.onclick = () => { memoria.guardar("dev_vista", "desarrollo"); abrirPanel(); };
      partes.push(atajo);
    }
    if (d.revelado) {
      partes.push(el("p", "sm-sub", textoContestaron(d)));
      partes.push(listaCitas(d.respuestas, d.pregunta.texto, d.semana));
    } else if (yo && d.respondieron.includes(yo) && !des.editando) {
      partes.push(esperandoDesarrollo(d, yo));
    } else {
      partes.push(formularioDesarrollo(d, yo));
    }
  }

  if (d.anterior && d.anterior.respondieron.length) partes.push(anteriorDesarrollo(d.anterior));
  raiz.replaceChildren(...partes);
}

function textoContestaron(d) {
  const faltan = d.miembros.filter((m) => !d.respuestas.some((r) => r.quien === m));
  return faltan.length ? `Han contestado todos menos ${faltan.join(" y ")}` : "Han contestado los cinco";
}

/* ---------- Formulario ---------- */
function formularioDesarrollo(d, yo) {
  const cont = el("div", "sm-form ds-form");
  if (!yo) {
    cont.append(el("h3", "sm-h3", "¿Quién eres?"));
    const fila = el("div", "sm-quien");
    d.miembros.forEach((m) => {
      const b = el("button", "sm-opcion sm-persona");
      b.type = "button";
      b.append(cara(m), el("span", "sm-nom", m));
      if (d.respondieron.includes(m)) b.append(el("small", "", "listo"));
      b.onclick = () => {
        memoria.guardar("semanal_quien", m);
        if (typeof sem !== "undefined") { sem.quien = m; sem.elegidos = {}; }
        pintarDesarrollo();
      };
      fila.append(b);
    });
    cont.append(fila);
    return cont;
  }

  const cab = el("div", "sm-yo");
  cab.append(cara(yo, "mini"), el("span", "", "Contestando como "), el("b", "", yo));
  const cambiar = el("button", "sm-enlace", "No soy " + yo);
  cambiar.type = "button";
  cambiar.onclick = () => {
    memoria.borrar("semanal_quien");
    if (typeof sem !== "undefined") { sem.quien = null; sem.elegidos = {}; sem.editando = false; }
    des.editando = false;
    pintarDesarrollo();
  };
  cab.append(cambiar);
  cont.append(cab);

  const area = el("textarea", "ds-area");
  area.rows = 8;
  area.maxLength = MAX_DESARROLLO;
  area.placeholder = "Escribe aquí tu respuesta";
  area.setAttribute("aria-label", "Tu respuesta");
  area.value = memoria.leer(claveBorrador(d, yo)) || "";
  const contador = el("p", "ds-contador");
  const estado = el("p", "sm-estado");
  estado.setAttribute("role", "status");
  const enviar = el("button", "boton sm-enviar", d.respondieron.includes(yo) ? "Guardar cambios" : "Enviar respuesta");
  enviar.type = "button";

  const actualizar = () => {
    const n = [...area.value].length;
    contador.textContent = `${n} de ${MAX_DESARROLLO}`;
    contador.classList.toggle("lleno", n >= MAX_DESARROLLO);
    enviar.disabled = des.enviando || !area.value.trim();
  };
  let ultimaTecla = 0;
  area.addEventListener("input", () => {
    const t = performance.now();
    if (t - ultimaTecla > 60) { Sonido.tocar("tecla"); ultimaTecla = t; }
    estado.textContent = "";
    actualizar();
  });
  cont.append(area);
  const pie = el("div", "sm-pie");
  pie.append(contador, enviar);
  cont.append(pie, estado);
  actualizar();

  enviar.onclick = async () => {
    if (des.enviando || !area.value.trim()) return;
    des.enviando = true;
    enviar.disabled = true;
    const rotulo = enviar.textContent;
    enviar.textContent = "Enviando";
    estado.textContent = "";
    const texto = area.value;
    try {
      const r = await llamar("/api/desarrollo/responder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ codigo: CODIGO_GRUPO, quien: yo, texto }),
      });
      if (r.ok && r.cuerpo && r.cuerpo.ok) {
        // El servidor no devuelve las respuestas hasta destaparlas: guardamos la tuya aquí para poder editarla
        memoria.guardar(claveBorrador(d, yo), texto.trim());
        vibrar([20, 40, 20]);
        Sonido.tocar("ok");
        des.editando = false;
        des.enviando = false;
        des.clave = "";
        await cargarDesarrollo(false);
        return;
      }
      estado.textContent = (r.cuerpo && ERRORES_DESARROLLO[r.cuerpo.error]) || "No se ha podido enviar la respuesta, inténtalo de nuevo";
    } catch (e) {
      estado.textContent = "Sin conexión con el servidor, inténtalo de nuevo";
    }
    des.enviando = false;
    enviar.textContent = rotulo;
    Sonido.tocar("mal");
    anima(enviar, SACUDIDA, 350);
    vibrar([30, 40, 30]);
    actualizar();
  };
  return cont;
}

/* ---------- Esperando al resto ---------- */
function esperandoDesarrollo(d, yo) {
  const c = el("div", "sm-espera");
  c.append(el("h3", "sm-h3", "Respuesta enviada"));
  const faltan = d.miembros.filter((m) => !d.opcionales.includes(m) && !d.respondieron.includes(m)).length;
  const opc = d.opcionales.length ? ` (${d.opcionales.join(" y ")} es opcional)` : "";
  c.append(el("p", "sm-sub", `Faltan ${faltan} por contestar${opc}. Las respuestas se destapan cuando hayan contestado todos`));

  const mia = memoria.leer(claveBorrador(d, yo));
  if (mia) {
    const caja = el("blockquote", "ds-mia");
    caja.append(el("small", "", "Tu respuesta"), el("p", "", mia));
    c.append(caja);
  }

  const lista = el("ul", "sm-estados");
  d.miembros.forEach((m) => {
    const ya = d.respondieron.includes(m);
    const opcional = !ya && d.opcionales.includes(m);
    const li = el("li", ya ? "hecho" : "falta");
    const quien = el("span", "sm-quien-fila");
    quien.append(cara(m, "mini"), el("span", "", m));
    li.append(quien, el("b", "", ya ? "Ha contestado" : opcional ? "Opcional" : "Falta"));
    lista.append(li);
  });
  c.append(lista);
  const b = el("button", "sm-enlace", "Cambiar mi respuesta");
  b.type = "button";
  b.onclick = () => { des.editando = true; pintarDesarrollo(); };
  c.append(b);
  return c;
}

/* ---------- Respuestas destapadas ---------- */
// Dos comillas de apertura en píxeles (7 x 7 cada una)
const COMILLA = ["...XXXX", "..XXXX.", ".XXXX..", "XXXXXX.", "XXXXXX.", "XXXXXX.", ".XXXX.."];

function svgComillas() {
  const filas = COMILLA.map((f) => f + ".." + f);
  const rutas = trazos(filas, (ch) => (ch === "X" ? "#ffd84d" : null));
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("viewBox", "0 0 16 7");
  s.setAttribute("shape-rendering", "crispEdges");
  s.setAttribute("aria-hidden", "true");
  s.setAttribute("class", "ds-comillas");
  s.innerHTML = rutas;
  return s;
}

function listaCitas(respuestas, pregunta, semana) {
  const lista = el("div", "ds-citas");
  respuestas.forEach((r, i) => lista.append(citaDesarrollo(r, pregunta, semana, i)));
  return lista;
}

function citaDesarrollo(r, pregunta, semana, i) {
  const t = el("article", "ds-cita ds-c" + (i % 4));
  t.append(svgComillas());
  t.append(el("p", "ds-texto", r.texto));
  const pie = el("footer", "ds-cita-pie");
  const quien = el("span", "ds-quien");
  const nombre = el("b", "", r.quien);
  if (PERSONAS[r.quien]) nombre.style.color = PERSONAS[r.quien].acento;
  quien.append(cara(r.quien), nombre);
  pie.append(quien);
  // Descargar la tarjeta es cosa del modo desarrollador
  if (devActivo()) {
    const b = el("button", "boton ds-bajar", "Descargar tarjeta");
    b.type = "button";
    b.onclick = () => descargarCita(b, r, pregunta, semana);
    pie.append(b);
  }
  t.append(pie);
  return t;
}

function anteriorDesarrollo(a) {
  const cont = el("section", "sm-anteriores");
  cont.append(el("h3", "sm-h3", "Semana anterior"));
  const det = el("details", "sm-prev");
  const sum = el("summary");
  sum.append(el("small", "", semanaTexto(a.semana)), el("span", "", a.pregunta.texto));
  det.append(sum);
  const n = a.respuestas.length;
  det.append(el("p", "sm-sub", `Contestaron ${n} de 5`));
  det.append(listaCitas(a.respuestas, a.pregunta.texto, a.semana));
  cont.append(det);
  return cont;
}

/* ---------- Tarjeta de cita para guardar o compartir ---------- */
// Parte el texto en líneas del ancho dado. Respeta los saltos de línea y corta las palabras más largas que la línea.
function partirTextoLargo(ctx, texto, ancho) {
  const lineas = [];
  texto.split("\n").forEach((parrafo) => {
    if (!parrafo.trim()) { lineas.push(""); return; }
    let linea = "";
    parrafo.split(/\s+/).filter(Boolean).forEach((pal) => {
      let palabra = pal;
      while (ctx.measureText(palabra).width > ancho) {
        // La palabra no cabe sola en una línea: se corta por donde llegue
        if (linea) { lineas.push(linea); linea = ""; }
        let n = palabra.length;
        while (n > 1 && ctx.measureText(palabra.slice(0, n)).width > ancho) n--;
        lineas.push(palabra.slice(0, n));
        palabra = palabra.slice(n);
      }
      const prueba = linea ? linea + " " + palabra : palabra;
      if (!linea || ctx.measureText(prueba).width <= ancho) linea = prueba;
      else { lineas.push(linea); linea = palabra; }
    });
    lineas.push(linea);
  });
  return lineas;
}

function comillasLienzo(ctx, x, y, k, color, girar) {
  ctx.fillStyle = color;
  const filas = COMILLA.map((f) => f + ".." + f);
  const ancho = filas[0].length, alto = filas.length;
  filas.forEach((fila, j) => [...fila].forEach((ch, i) => {
    if (ch !== "X") return;
    const px = girar ? ancho - 1 - i : i, py = girar ? alto - 1 - j : j;
    ctx.fillRect(x + px * k, y + py * k, k, k);
  }));
  return { ancho: ancho * k, alto: alto * k };
}

async function imagenCita(r, pregunta, semana) {
  await cargarFuentesArcade();
  const W = 1080, M = 56, SOMBRA = 12, BORDE = 8, DENTRO = 48;
  const medidor = document.createElement("canvas").getContext("2d");
  const anchoPanel = W - 2 * M - SOMBRA;
  const anchoTexto = anchoPanel - 2 * BORDE - 2 * DENTRO;

  // Cuanto más largo el texto, más pequeña la letra (nunca por debajo de 34)
  const n = [...r.texto].length;
  const tam = n <= 90 ? 68 : n <= 200 ? 58 : n <= 380 ? 48 : n <= 600 ? 41 : 36;
  const interlineado = Math.round(tam * 1.18);
  medidor.font = `400 ${tam}px ${A_TEXTO}`;
  const lineas = partirTextoLargo(medidor, r.texto, anchoTexto);

  medidor.font = `400 46px ${A_TEXTO}`;
  const titulo = partirLineas(medidor, pregunta, W - 2 * M);
  const altoTitulo = titulo.length * 54;

  const k = 8;
  const altoComillas = 7 * k;
  const altoTextoBloque = lineas.length * interlineado;
  const altoPanel = 2 * BORDE + 2 * DENTRO + altoComillas + 28 + altoTextoBloque + 20 + altoComillas;
  const yTitulo = 150;
  const yPanel = yTitulo + altoTitulo + 40;
  const yAutor = yPanel + altoPanel + SOMBRA + SEP_AUTOR;
  const yPie = yAutor + 96 + 90;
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
  ctx.fillText("PREGUNTA DE DESARROLLO", M, 100);
  espaciado(ctx, 0);
  ctx.fillStyle = "#ffffff";
  ctx.font = `400 46px ${A_TEXTO}`;
  titulo.forEach((l, i) => ctx.fillText(l, M, yTitulo + 40 + i * 54));

  cuadroArcade(ctx, M, yPanel, anchoPanel, altoPanel, "#1f1c5c", "#ffffff", BORDE, SOMBRA);
  const x0 = M + BORDE + DENTRO;
  let y = yPanel + BORDE + DENTRO;
  comillasLienzo(ctx, x0, y, k, "#ffd84d", false);
  y += altoComillas + 28;
  ctx.fillStyle = "#ffffff";
  ctx.font = `400 ${tam}px ${A_TEXTO}`;
  ctx.textBaseline = "top";
  lineas.forEach((l, i) => ctx.fillText(l, x0, y + i * interlineado));
  y += altoTextoBloque + 20;
  comillasLienzo(ctx, M + anchoPanel - BORDE - DENTRO - 16 * k, y, k, "#ffd84d", true);

  // Quién lo ha dicho
  const lado = 96;
  const xa = M;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(xa - 4, yAutor - 4, lado + 8, lado + 8);
  pintarCara(ctx, r.quien, xa, yAutor, lado);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.font = `400 64px ${A_TEXTO}`;
  ctx.fillStyle = (PERSONAS[r.quien] && PERSONAS[r.quien].acento) || "#ffffff";
  ctx.fillText(r.quien, xa + lado + 32, yAutor + lado / 2 + 4);

  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "center";
  ctx.font = `400 34px ${A_TEXTO}`;
  ctx.fillStyle = "#8fd3ff";
  const f = fechaSemana(semana);
  ctx.fillText(f ? `${NOMBRE_GRUPO}  -  Semana del ${f}` : NOMBRE_GRUPO, W / 2, yPie);
  return lienzo;
}

async function descargarCita(boton, r, pregunta, semana) {
  if (boton.disabled) return;
  boton.disabled = true;
  const texto = boton.textContent;
  boton.textContent = "Preparando...";
  try {
    const lienzo = await imagenCita(r, pregunta, semana);
    const blob = await new Promise((ok) => lienzo.toBlob(ok, "image/png"));
    if (!blob) throw new Error("sin imagen");
    const quien = r.quien.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const nombre = `pregunta-desarrollo-${semana}-${quien}.png`;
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
    Sonido.tocar("moneda");
    boton.textContent = "Tarjeta lista";
  } catch (e) {
    boton.textContent = "No se pudo crear la imagen";
  }
  setTimeout(() => { boton.textContent = texto; boton.disabled = false; }, 1800);
}
if (location.hash === "#desarrollo") mostrar("desarrollo");
