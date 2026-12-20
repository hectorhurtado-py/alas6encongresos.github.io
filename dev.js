/* ---------- Modo desarrollador ---------- */
// El código va dentro de la web, así que no es seguro: solo aparta a los curiosos.
const CODIGO_DEV = "1309";

const DIA_MS = 86400000;
const fmtMadrid = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const fmtDiaISO = new Intl.DateTimeFormat("es-ES", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });
const diaISO = (iso) => fmtDiaISO.format(new Date(iso + "T00:00:00Z"));
const sumarDias = (iso, n) => new Date(Date.parse(iso) + n * DIA_MS).toISOString().slice(0, 10);

const dev = { panel: null, boton: null, form: null, informe: [] };

function lunesActualLocal() {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  let t = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour - 5);
  t -= ((new Date(t).getUTCDay() + 6) % 7) * DIA_MS;
  return new Date(t).toISOString().slice(0, 10);
}

function faltaTexto(ms) {
  const m = Math.max(0, Math.round(ms / 60000));
  const d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60);
  return d ? `${d} d ${h} h` : h ? `${h} h ${m % 60} min` : `${m} min`;
}

// Instante (ms) en que empieza la semana que abre el lunes `fecha` (AAAA-MM-DD): las 05:00 de España
function inicioSemanaMadrid(fecha) {
  const [y, m, d] = fecha.split("-").map(Number);
  const fmt = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const local = (t) => { const p = Object.fromEntries(fmt.formatToParts(new Date(t)).map((x) => [x.type, x.value])); return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute); };
  const guess = Date.UTC(y, m - 1, d, 5);
  let inst = guess - (local(guess) - guess);
  inst = guess - (local(inst) - inst);
  return inst;
}

// Tarjetas con lo que hay programado, en orden: la primera es la semana que viene
function tarjetasProgramadas(prog, idxActual, semanaSrv, lineas) {
  const caja = el("section", "dev-sec");
  caja.append(el("h3", "", "Próximas preguntas"));
  lineas.push("", "PROXIMAS PREGUNTAS");
  const futuras = prog.preguntas.slice(idxActual + 1);
  if (!futuras.length) {
    caja.append(el("p", "dev-aviso", "No queda ninguna pregunta programada. Hay que añadirlas a preguntas.json"));
    lineas.push("Sin preguntas programadas  <-- ATENCION");
    return caja;
  }
  const resumen = el("p", "dev-cargando", `${futuras.length} ${futuras.length === 1 ? "semana programada" : "semanas programadas"}. Cada lunes a las 05:00 la primera pasa a ser la pregunta de la semana y las demás suben un puesto, sin tocar nada`);
  caja.append(resumen);
  const lista = el("ol", "dev-cartas");
  futuras.forEach((q, k) => {
    const lunes = sumarDias(semanaSrv, 7 * (k + 1));
    const avisos = [];
    if (typeof q.texto !== "string" || !q.texto.trim()) avisos.push("falta el texto");
    else if (q.texto.length > 200) avisos.push("el texto pasa de 200 letras y se cortaría");
    const ops = Array.isArray(q.opciones) ? q.opciones : [];
    if (ops.length < 2) avisos.push("necesita al menos 2 opciones");
    if (ops.length > 12) avisos.push("tiene más de 12 opciones y el servidor la rechazaría");
    if (new Set(ops.map((o) => String(o).trim().toLowerCase())).size !== ops.length) avisos.push("hay opciones repetidas");
    if (ops.some((o) => String(o).length > 40)) avisos.push("alguna opción pasa de 40 letras y se cortaría");
    const li = el("li", "dev-carta" + (avisos.length ? " con-aviso" : ""));
    const cab = el("div", "dev-carta-cab");
    cab.append(el("b", "", k === 0 ? "La semana que viene" : `Dentro de ${k + 1} semanas`), el("span", "", `nº ${idxActual + k + 2}`));
    li.append(cab);
    const inicio = inicioSemanaMadrid(lunes);
    li.append(el("p", "dev-carta-fecha", `${diaISO(lunes).replace(/^./, (c) => c.toUpperCase())}, 05:00 (en ${faltaTexto(inicio - Date.now())})`));
    li.append(el("p", "dev-carta-texto", q.texto || "(sin texto)"));
    const chips = el("div", "dev-chips");
    ops.forEach((o) => chips.append(el("span", "", String(o))));
    li.append(chips);
    avisos.forEach((a) => li.append(el("p", "dev-aviso", "Revisar: " + a)));
    lista.append(li);
    lineas.push(`${k === 0 ? "Semana que viene" : "Dentro de " + (k + 1) + " semanas"} (${diaISO(lunes)}): ${q.texto} [${ops.join(" / ")}]${avisos.length ? "  <-- ATENCION: " + avisos.join(", ") : ""}`);
  });
  caja.append(lista);
  return caja;
}

/* ---------- Pie y acceso ---------- */
function montarPie() {
  const pie = $("#pie");
  dev.boton = el("button", "dev-enlace", "Desarrollador");
  dev.boton.type = "button";
  dev.boton.setAttribute("aria-expanded", "false");
  dev.boton.onclick = () => {
    if (memoria.leer("dev") === "1") alternarPanel();
    else alternarForm();
  };
  pie.append(dev.boton);
  if (memoria.leer("dev") === "1") dev.boton.textContent = "Desarrollador (activo)";
}

function alternarForm() {
  if (dev.form) { dev.form.remove(); dev.form = null; dev.boton.setAttribute("aria-expanded", "false"); return; }
  const f = el("form", "dev-form");
  f.setAttribute("aria-label", "Código de desarrollador");
  const campo = el("input");
  campo.type = "password";
  campo.inputMode = "numeric";
  campo.autocomplete = "off";
  campo.maxLength = 8;
  campo.placeholder = "Código";
  campo.setAttribute("aria-label", "Código de desarrollador");
  const ok = el("button", "dev-boton", "Entrar");
  ok.type = "submit";
  const msg = el("span", "dev-msg");
  msg.setAttribute("role", "status");
  f.append(campo, ok, msg);
  f.onsubmit = (e) => {
    e.preventDefault();
    if (campo.value.trim() === CODIGO_DEV) {
      memoria.guardar("dev", "1");
      memoria.borrar("dev_normal");
      aplicarBloqueoRecap();
      f.remove(); dev.form = null;
      dev.boton.textContent = "Desarrollador (activo)";
      vibrar(15);
      abrirPanel();
    } else {
      msg.textContent = "Código incorrecto";
      campo.value = "";
      anima(f, SACUDIDA, 350);
      vibrar([30, 40, 30]);
      campo.focus();
    }
  };
  f.addEventListener("keydown", (e) => { if (e.key === "Escape") alternarForm(); });
  $("#pie").append(f);
  dev.boton.setAttribute("aria-expanded", "true");
  campo.focus({ preventScroll: false });
}

/* ---------- Panel ---------- */
function alternarPanel() { dev.panel ? cerrarPanel() : abrirPanel(); }

function cerrarPanel() {
  if (dev.panel) dev.panel.remove();
  dev.panel = null;
  dev.boton.setAttribute("aria-expanded", "false");
}

function abrirPanel() {
  if (!dev.panel) {
    dev.panel = el("div", "dev-panel");
    $("#pie").append(dev.panel);
  }
  dev.boton.setAttribute("aria-expanded", "true");
  pintarPanel();
  dev.panel.scrollIntoView({ block: "nearest", behavior: quieto ? "auto" : "smooth" });
}

function seccion(titulo, destino = dev.informe) {
  const s = el("section", "dev-sec");
  s.append(el("h3", "", titulo));
  const dl = el("dl");
  s.append(dl);
  destino.push("", titulo.toUpperCase());
  return {
    s,
    fila(clave, valor, aviso) {
      const k = el("dt", "", clave);
      const v = el("dd", aviso ? "dev-aviso" : "", String(valor));
      dl.append(k, v);
      destino.push(`${clave}: ${valor}${aviso ? "  <-- ATENCION" : ""}`);
      return v;
    },
  };
}

function botones(lista) {
  const fila = el("div", "dev-botones");
  lista.forEach(([texto, fn]) => {
    const b = el("button", "dev-boton", texto);
    b.type = "button";
    b.onclick = () => fn(b);
    fila.append(b);
  });
  return fila;
}

function pintarPanel() {
  dev.informe = [`Informe de desarrollador, ${fmtMadrid.format(new Date())} (hora de Madrid)`];
  const raiz = dev.panel;
  const partes = [];

  // Recap
  const r = seccion("Recap");
  const bloqueadoParaTodos = Date.now() < desbloqueo;
  r.fila("Se desbloquea", fmtMadrid.format(new Date(desbloqueo)) + " (Madrid)");
  r.fila("Para los demás", bloqueadoParaTodos ? `Bloqueado, faltan ${faltaTexto(desbloqueo - Date.now())}` : "Desbloqueado");
  r.fila("Para ti ahora", devActivo() ? "Desbloqueado por el modo desarrollador" : bloqueadoParaTodos ? "Bloqueado (vista normal)" : "Desbloqueado");
  r.fila("Código del recap", typeof RECAP_CODIGO === "string" ? `${RECAP_CODIGO} (${leerLocal("recap_ok") === "1" ? "ya introducido en este móvil" : "aún no introducido aquí"})` : "desactivado");
  r.fila("Diapositivas", RECAP.length);
  const posServidor = dev.informe.length;
  r.s.append(botones([
    ["Abrir recap", () => { abrirRecap(); }],
    [memoria.leer("dev_normal") === "1" ? "Volver al modo desarrollador" : "Ver el bloqueo como los demás", () => {
      if (memoria.leer("dev_normal") === "1") memoria.borrar("dev_normal"); else memoria.guardar("dev_normal", "1");
      aplicarBloqueoRecap();
      pintarPanel();
    }],
  ]));
  partes.push(r.s);

  // Servidor y preguntas (asíncrono)
  const sv = el("section", "dev-sec");
  sv.append(el("h3", "", "Pregunta semanal"), el("p", "dev-cargando", "Cargando"));
  partes.push(sv);

  // Web
  const w = seccion("Web");
  w.fila("Versión de caché", typeof V === "string" ? "v" + V : "desconocida");
  w.fila("Frases", `${FRASES.length} (${FRASES.filter((f) => f.enJuego !== false).length} en el juego)`);
  w.fila("Maldiciones", MALDICIONES.length);
  partes.push(w.s);

  // Dispositivo
  const d = seccion("Este dispositivo");
  d.fila("Pantalla", `${innerWidth} x ${innerHeight} px, densidad ${devicePixelRatio}`);
  d.fila("Movimiento reducido", quieto ? "sí" : "no");
  d.fila("Zona horaria", Intl.DateTimeFormat().resolvedOptions().timeZone);
  d.fila("Hora del dispositivo", new Date().toLocaleString("es-ES"));
  d.fila("Hora en Madrid", fmtMadrid.format(new Date()));
  d.fila("Navegador", navigator.userAgent.slice(0, 110));
  d.fila("Guardado en el móvil", `soy ${memoria.leer("semanal_quien") || "nadie"}`);
  partes.push(d.s);

  // Herramientas
  const h = el("section", "dev-sec");
  h.append(el("h3", "", "Herramientas"));
  h.append(botones([
    ["Actualizar", () => pintarPanel()],
    ["Copiar informe", (b) => copiarInforme(b)],
    ["Recargar sin caché", () => { location.href = location.pathname + "?v=" + Date.now() + location.hash; }],
    ["Borrar mis datos locales", (b) => borrarLocales(b)],
    ["Salir del modo desarrollador", () => salirDev()],
  ]));
  partes.push(h);

  raiz.replaceChildren(...partes);
  cargarServidor(sv, posServidor);
}

async function cargarServidor(caja, pos) {
  const lineas = [];
  const s = seccion("Pregunta semanal", lineas);
  let semanaSrv = null, srv = null, ms = null;
  const t0 = performance.now();
  try {
    const r = await llamar("/api/semana");
    ms = Math.round(performance.now() - t0);
    if (r.ok && r.cuerpo && r.cuerpo.miembros) srv = r.cuerpo;
  } catch (e) { /* sin respuesta */ }

  s.fila("Servidor", srv ? `responde en ${ms} ms` : "no responde", !srv);

  let prog = null;
  try {
    const r = await fetch("preguntas.json?t=" + Date.now(), { cache: "no-store" });
    if (r.ok) prog = await r.json();
  } catch (e) { /* sin archivo */ }
  s.fila("Archivo de preguntas", prog ? `${prog.preguntas.length} preguntas` : "no se ha podido leer preguntas.json", !prog);

  semanaSrv = srv ? srv.semana : lunesActualLocal();
  s.fila("Semana actual", diaISO(semanaSrv).replace(/^./, (c) => c.toUpperCase()) + (srv ? "" : " (calculada en el móvil)"));

  if (srv) {
    s.fila("Pregunta del servidor", srv.pregunta ? srv.pregunta.texto : "ninguna", !srv.pregunta);
    s.fila("Han votado", `${srv.respondieron.length} de ${srv.miembros.length}${srv.respondieron.length ? " (" + srv.respondieron.join(", ") + ")" : ""}`);
    const aus = srv.ausentes || [];
    if (aus.length) s.fila("No participan", aus.join(", "));
    const faltan = srv.miembros.filter((m) => !srv.respondieron.includes(m) && !aus.includes(m));
    if (faltan.length && faltan.length < srv.miembros.length) s.fila("Faltan", faltan.join(", "));
    s.fila("Resultados", srv.revelado ? "ya revelados" : "ocultos");
    s.fila("La semana cierra", textoCierre(srv.cierre) + ` (dentro de ${faltaTexto(srv.cierre - Date.now())})`);
    s.fila("Semana pasada", srv.anterior ? `votaron ${srv.anterior.respondieron.length} de ${srv.miembros.length}` : "sin datos");
  }

  if (prog && Array.isArray(prog.preguntas)) {
    const n = prog.preguntas.length;
    const idx = Math.round((Date.parse(semanaSrv) - Date.parse(prog.inicio)) / (7 * DIA_MS));
    const actual = prog.preguntas[idx];
    const siguiente = prog.preguntas[idx + 1];
    const lunesSig = sumarDias(semanaSrv, 7);
    s.fila("Esta semana en el archivo", actual ? `nº ${idx + 1}: ${actual.texto}` : "no hay pregunta para esta semana", !actual);
    if (srv && srv.pregunta && actual && srv.pregunta.texto !== actual.texto) {
      s.fila("Diferencia", "el servidor guardó otra pregunta distinta a la del archivo (una vez empieza la semana no cambia)", true);
    }
    s.fila(`Siguiente (${diaISO(lunesSig)}, 05:00)`, siguiente ? siguiente.texto : "SIN PROGRAMAR: hay que añadirla a preguntas.json", !siguiente);
    s.fila("Quedan por usar", Math.max(0, n - idx - 1));
    s.fila("Archivo cubre hasta", diaISO(sumarDias(prog.inicio, n * 7 - 1)));
  }

  // Si el panel se actualizó mientras tanto, esta respuesta ya no vale
  if (!caja.isConnected) return;
  const lineasCartas = [];
  let cartas = null;
  if (prog && Array.isArray(prog.preguntas)) {
    const idx = Math.round((Date.parse(semanaSrv) - Date.parse(prog.inicio)) / (7 * DIA_MS));
    cartas = tarjetasProgramadas(prog, idx, semanaSrv, lineasCartas);
  }
  dev.informe.splice(pos, 0, ...lineas, ...lineasCartas);
  if (cartas) caja.replaceWith(s.s, cartas); else caja.replaceWith(s.s);
}

/* ---------- Herramientas ---------- */
async function copiarInforme(boton) {
  const texto = dev.informe.join("\n");
  let ok = false;
  try { await navigator.clipboard.writeText(texto); ok = true; } catch (e) {
    const a = el("textarea");
    a.value = texto;
    a.style.cssText = "position:fixed;opacity:0;top:0";
    document.body.append(a);
    a.select();
    try { ok = document.execCommand("copy"); } catch (e2) { ok = false; }
    a.remove();
  }
  const antes = boton.textContent;
  boton.textContent = ok ? "Copiado" : "No se pudo copiar";
  setTimeout(() => { boton.textContent = antes; }, 1800);
}

function borrarLocales(boton) {
  try {
    Object.keys(localStorage).filter((k) => k.startsWith("semanal_") || k === "recap_ok").forEach((k) => localStorage.removeItem(k));
  } catch (e) { /* sin almacenamiento */ }
  sem.quien = null;
  sem.elegidos = {};
  sem.editando = false;
  if (sem.datos) pintarSemana();
  boton.textContent = "Borrado";
  setTimeout(() => pintarPanel(), 900);
}

function salirDev() {
  memoria.borrar("dev");
  memoria.borrar("dev_normal");
  if (!$("#recap").hidden) cerrarRecap();
  aplicarBloqueoRecap();
  cerrarPanel();
  dev.boton.textContent = "Desarrollador";
}

montarPie();
