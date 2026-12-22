/* ---------- Modo desarrollador ---------- */
// El código va dentro de la web, así que no es seguro: solo aparta a los curiosos.
const CODIGO_DEV = "1309";

const DIA_MS = 86400000;
const fmtMadrid = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const fmtDiaISO = new Intl.DateTimeFormat("es-ES", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });
const fmtDiaMadrid = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", weekday: "long", day: "numeric", month: "long" });
const horaMadrid = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const diaISO = (iso) => fmtDiaISO.format(new Date(iso + "T00:00:00Z"));
const sumarDias = (iso, n) => new Date(Date.parse(iso) + n * DIA_MS).toISOString().slice(0, 10);

const dev = { panel: null, boton: null, form: null, informe: {}, vista: "semanal" };
// El informe se guarda por bloques para que cada parte (algunas llegan del servidor más tarde) quede en su sitio
const ORDEN_INFORME = ["cab", "recap", "semanal", "desarrollo", "web", "disp"];
const textoInforme = () => ORDEN_INFORME.flatMap((k) => dev.informe[k] || []).join("\n");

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
function tarjetasProgramadas(prog, idxActual, semanaSrv, lineas, programado) {
  const caja = el("section", "dev-sec");
  caja.append(el("h3", "", "Próximas preguntas de la semana"));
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
    const auto = programado && programado.semana === lunes;
    const inicio = auto ? programado.desde : inicioSemanaMadrid(lunes);
    const cuando = auto ? `${fmtDiaMadrid.format(new Date(inicio))}, ${horaMadrid.format(new Date(inicio))}` : `${diaISO(lunes)}, 05:00`;
    li.append(el("p", "dev-carta-fecha", `${cuando.replace(/^./, (c) => c.toUpperCase())} (en ${faltaTexto(inicio - Date.now())})` + (auto ? ". Cambio automático programado" : "")));
    li.append(el("p", "dev-carta-texto", q.texto || "(sin texto)"));
    const chips = el("div", "dev-chips");
    ops.forEach((o) => chips.append(el("span", "", String(o))));
    li.append(chips);
    avisos.forEach((a) => li.append(el("p", "dev-aviso", "Revisar: " + a)));
    lista.append(li);
    lineas.push(`${k === 0 ? "Semana que viene" : "Dentro de " + (k + 1) + " semanas"} (${cuando}${auto ? ", programado" : ""}): ${q.texto} [${ops.join(" / ")}]${avisos.length ? "  <-- ATENCION: " + avisos.join(", ") : ""}`);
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

function seccion(titulo, destino) {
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

const VISTAS = [["semanal", "Semanal"], ["desarrollo", "Desarrollo"], ["recap", "Recap"], ["sistema", "Sistema"]];

function pintarPanel() {
  dev.informe = { cab: [`Informe de desarrollador, ${fmtMadrid.format(new Date())} (hora de Madrid)`], recap: [], semanal: [], desarrollo: [], web: [], disp: [] };
  const raiz = dev.panel;
  const guardada = memoria.leer("dev_vista");
  if (VISTAS.some(([id]) => id === guardada)) dev.vista = guardada;
  const vistas = Object.fromEntries(VISTAS.map(([id]) => [id, el("div", "dev-vista")]));

  // Recap
  const r = seccion("Recap", dev.informe.recap);
  const bloqueadoParaTodos = Date.now() < desbloqueo;
  r.fila("Se desbloquea", fmtMadrid.format(new Date(desbloqueo)) + " (Madrid)");
  r.fila("Para los demás", bloqueadoParaTodos ? `Bloqueado, faltan ${faltaTexto(desbloqueo - Date.now())}` : "Desbloqueado");
  r.fila("Para ti ahora", devActivo() ? "Desbloqueado por el modo desarrollador" : bloqueadoParaTodos ? "Bloqueado (vista normal)" : "Desbloqueado");
  r.fila("Código del recap", typeof RECAP_CODIGO === "string" ? `${RECAP_CODIGO} (${leerLocal("recap_ok") === "1" ? "ya introducido en este móvil" : "aún no introducido aquí"})` : "desactivado");
  r.fila("Diapositivas", RECAP.length);
  r.s.append(botones([
    ["Abrir recap", () => { abrirRecap(); }],
    [memoria.leer("dev_normal") === "1" ? "Volver al modo desarrollador" : "Ver el bloqueo como los demás", () => {
      if (memoria.leer("dev_normal") === "1") memoria.borrar("dev_normal"); else memoria.guardar("dev_normal", "1");
      aplicarBloqueoRecap();
      pintarPanel();
    }],
  ]));
  vistas.recap.append(r.s);

  // Pregunta semanal y pregunta de desarrollo (llegan del servidor)
  const sv = el("section", "dev-sec");
  sv.append(el("h3", "", "Pregunta semanal"), el("p", "dev-cargando", "Cargando"));
  vistas.semanal.append(sv);
  const ds = el("section", "dev-sec");
  ds.append(el("h3", "", "Pregunta de desarrollo"), el("p", "dev-cargando", "Cargando"));
  vistas.desarrollo.append(ds);

  // Web y dispositivo
  const w = seccion("Web", dev.informe.web);
  w.fila("Versión de caché", typeof V === "string" ? "v" + V : "desconocida");
  w.fila("Frases", `${FRASES.length} (${FRASES.filter((f) => f.enJuego !== false).length} en el juego)`);
  w.fila("Maldiciones", MALDICIONES.length);
  vistas.sistema.append(w.s);

  const d = seccion("Este dispositivo", dev.informe.disp);
  d.fila("Pantalla", `${innerWidth} x ${innerHeight} px, densidad ${devicePixelRatio}`);
  d.fila("Movimiento reducido", quieto ? "sí" : "no");
  d.fila("Zona horaria", Intl.DateTimeFormat().resolvedOptions().timeZone);
  d.fila("Hora del dispositivo", new Date().toLocaleString("es-ES"));
  d.fila("Hora en Madrid", fmtMadrid.format(new Date()));
  d.fila("Navegador", navigator.userAgent.slice(0, 110));
  d.fila("Guardado en el móvil", `soy ${memoria.leer("semanal_quien") || "nadie"}`);
  vistas.sistema.append(d.s);

  // Navegación por secciones
  const nav = el("div", "dev-tabs");
  nav.setAttribute("role", "tablist");
  nav.setAttribute("aria-label", "Secciones del modo desarrollador");
  const pestanas = {};
  const mostrarVista = (id) => {
    dev.vista = id;
    memoria.guardar("dev_vista", id);
    VISTAS.forEach(([k]) => {
      vistas[k].hidden = k !== id;
      pestanas[k].setAttribute("aria-selected", k === id ? "true" : "false");
      pestanas[k].tabIndex = k === id ? 0 : -1;
    });
  };
  VISTAS.forEach(([id, texto]) => {
    const b = el("button", "dev-tab", texto);
    b.type = "button";
    b.setAttribute("role", "tab");
    b.onclick = () => mostrarVista(id);
    b.onkeydown = (e) => {
      const i = VISTAS.findIndex(([k]) => k === id);
      const j = e.key === "ArrowRight" ? (i + 1) % VISTAS.length : e.key === "ArrowLeft" ? (i + VISTAS.length - 1) % VISTAS.length : -1;
      if (j >= 0) { e.preventDefault(); mostrarVista(VISTAS[j][0]); pestanas[VISTAS[j][0]].focus(); }
    };
    pestanas[id] = b;
    nav.append(b);
  });

  // Herramientas (siempre a la vista, debajo de las secciones)
  const h = el("section", "dev-sec dev-herr");
  h.append(el("h3", "", "Herramientas"));
  h.append(botones([
    ["Actualizar", () => pintarPanel()],
    ["Copiar informe", (b) => copiarInforme(b)],
    ["Recargar sin caché", () => { location.href = location.pathname + "?v=" + Date.now() + location.hash; }],
    ["Borrar mis datos locales", (b) => borrarLocales(b)],
    ["Salir del modo desarrollador", () => salirDev()],
  ]));

  raiz.replaceChildren(nav, ...VISTAS.map(([id]) => vistas[id]), h);
  mostrarVista(dev.vista);
  cargarServidor(sv);
  cargarDesarrolloDev(ds);
}

async function cargarServidor(caja) {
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
    if (srv.programado && prog && Array.isArray(prog.preguntas)) {
      const pq = prog.preguntas[Math.round((Date.parse(srv.programado.semana) - Date.parse(prog.inicio)) / (7 * DIA_MS))];
      const t = srv.programado.desde;
      s.fila("Cambio automático", `${fmtDiaMadrid.format(new Date(t))}, ${horaMadrid.format(new Date(t))} (en ${faltaTexto(t - Date.now())}): ${pq ? pq.texto : "SIN PREGUNTA PARA ESA SEMANA"}`, !pq);
    }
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
    cartas = tarjetasProgramadas(prog, idx, semanaSrv, lineasCartas, srv ? srv.programado : null);
  }
  if (srv && srv.pregunta) s.s.append(herramientasSemana(srv, prog));
  dev.informe.semanal = [...lineas, ...lineasCartas];
  if (cartas) caja.replaceWith(s.s, cartas); else caja.replaceWith(s.s);
}

/* ---------- Pregunta de desarrollo ---------- */
// Una fila por persona con su botón para bajar la tarjeta. Solo pueden bajarse las respuestas que existen.
function listaDescargas(miembros, respuestas, pregunta, semana, soloContestadas) {
  const lista = el("ul", "dev-descargas");
  miembros.filter((m) => !soloContestadas || respuestas.some((x) => x.quien === m)).forEach((m) => {
    const resp = respuestas.find((x) => x.quien === m);
    const li = el("li", "dev-descarga" + (resp ? "" : " falta"));
    const quien = el("span", "dev-desc-quien");
    quien.append(cara(m, "mini"), el("b", "", m));
    const estado = el("small", "", resp ? `${[...resp.texto].length} letras` : "No ha contestado");
    const b = el("button", "dev-boton", "Descargar tarjeta");
    b.type = "button";
    b.disabled = !resp;
    if (resp) b.onclick = () => descargarCita(b, resp, pregunta, semana);
    li.append(quien, estado, b);
    lista.append(li);
  });
  return lista;
}

async function cargarDesarrolloDev(caja) {
  const lineas = [];
  const s = seccion("Pregunta de desarrollo", lineas);
  let pub = null, adm = null, errAdm = "", prog = null, ms = null;
  const t0 = performance.now();
  try {
    const r = await llamar("/api/desarrollo");
    ms = Math.round(performance.now() - t0);
    if (r.ok && r.cuerpo && r.cuerpo.miembros) pub = r.cuerpo;
  } catch (e) { /* sin respuesta */ }
  try {
    const r = await llamarDev("/api/dev/desarrollo", {});
    if (r.ok && r.cuerpo && r.cuerpo.miembros) adm = r.cuerpo;
    else errAdm = (r.cuerpo && ERRORES_DEV[r.cuerpo.error]) || "El servidor no ha entregado las respuestas";
  } catch (e) { errAdm = "Sin conexión con el servidor"; }
  try {
    const r = await fetch("desarrollo.json?t=" + Date.now(), { cache: "no-store" });
    if (r.ok) prog = await r.json();
  } catch (e) { /* sin archivo */ }

  s.fila("Servidor", pub ? `responde en ${ms} ms` : "no responde", !pub);
  s.fila("Archivo de preguntas", prog && Array.isArray(prog.preguntas) ? `${prog.preguntas.length} ${prog.preguntas.length === 1 ? "pregunta" : "preguntas"}` : "no se ha podido leer desarrollo.json", !prog);
  if (pub) {
    s.fila("Semana", diaISO(pub.semana).replace(/^./, (c) => c.toUpperCase()));
    s.fila("Pregunta", pub.pregunta ? pub.pregunta.texto : "ninguna", !pub.pregunta);
    s.fila("Han contestado", `${pub.respondieron.length} de ${pub.miembros.length}${pub.respondieron.length ? " (" + pub.respondieron.join(", ") + ")" : ""}`);
    const faltan = pub.miembros.filter((m) => !pub.respondieron.includes(m) && !pub.opcionales.includes(m));
    if (faltan.length && faltan.length < pub.miembros.length) s.fila("Faltan", faltan.join(", "));
    if (pub.opcionales.length) s.fila("Opcionales", pub.opcionales.join(", "));
    s.fila("Respuestas para el grupo", pub.revelado ? "ya destapadas" : "ocultas hasta que contesten todos");
    s.fila("La semana cierra", textoCierre(pub.cierre) + ` (dentro de ${faltaTexto(pub.cierre - Date.now())})`);
    s.fila("Semana pasada", pub.anterior ? `contestaron ${pub.anterior.respondieron.length} de ${pub.miembros.length}` : "sin datos");
  }
  if (prog && Array.isArray(prog.preguntas) && pub) {
    const idx = Math.round((Date.parse(pub.semana) - Date.parse(prog.inicio)) / (7 * DIA_MS));
    const siguiente = prog.preguntas[idx + 1];
    s.fila(`Siguiente (${diaISO(sumarDias(pub.semana, 7))}, 05:00)`, siguiente ? siguiente.texto : "SIN PROGRAMAR: hay que añadirla a desarrollo.json", !siguiente);
    s.fila("Quedan por usar", Math.max(0, prog.preguntas.length - idx - 1));
  }

  if (!caja.isConnected) return;

  // Descargas: lo primero que se ve en esta sección
  const d = el("section", "dev-sec dev-bajadas");
  d.append(el("h3", "", "Descargar respuestas"));
  if (adm && adm.pregunta) {
    d.append(el("p", "dev-ayuda", `Una tarjeta por persona con su texto. ${adm.respondieron.length ? "Valen las respuestas que ya existen, aunque falten por contestar" : "Todavía no ha contestado nadie"}`));
    d.append(listaDescargas(adm.miembros, adm.respuestas, adm.pregunta.texto, adm.semana));
    lineas.push(`Descargas: ${adm.respondieron.length} respuestas disponibles`);
  } else {
    d.append(el("p", "dev-aviso", adm ? "Esta semana todavía no hay pregunta de desarrollo" : errAdm || "No se han podido pedir las respuestas"));
  }
  if (pub && pub.anterior && pub.anterior.respuestas.length) {
    d.append(el("h4", "dev-subtitulo", `Semana anterior (${diaCorto.format(new Date(pub.anterior.semana + "T00:00:00Z"))})`));
    d.append(listaDescargas(pub.miembros, pub.anterior.respuestas, pub.anterior.pregunta.texto, pub.anterior.semana, true));
  }
  dev.informe.desarrollo = lineas;
  caja.replaceWith(d, s.s);
}

/* ---------- Herramientas de la pregunta semanal ---------- */
const ERRORES_DEV = {
  codigo: "El código del grupo no es correcto",
  codigo_dev: "Código de desarrollador incorrecto",
  demasiados_intentos: "Demasiados intentos. Espera una hora y vuelve a probar",
  sin_pregunta: "No hay más preguntas programadas. Añade más en preguntas.json",
  ya_cambiada: "La pregunta ya había cambiado. Actualiza el panel",
  origen: "Esta web no tiene permiso para hacer esto",
};

async function llamarDev(ruta, extra) {
  const r = await llamar(ruta, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ codigo: CODIGO_GRUPO, dev: CODIGO_DEV, ...extra }) });
  return r;
}

function herramientasSemana(srv, prog) {
  const caja = el("div", "dev-semana");
  const estado = el("p", "dev-estado");
  estado.setAttribute("role", "status");
  const idx = prog && Array.isArray(prog.preguntas) ? Math.round((Date.parse(srv.semana) - Date.parse(prog.inicio)) / (7 * DIA_MS)) : -1;
  const siguiente = idx >= 0 ? prog.preguntas[idx + 1] : null;

  const confirmar = el("form", "dev-confirmar");
  confirmar.hidden = true;
  confirmar.setAttribute("aria-label", "Confirmar adelanto de la pregunta");

  const fila = botones([
    ["Descargar gráfico ahora", (b) => descargarParcial(b, estado)],
    ["Adelantar a la siguiente pregunta", () => {
      confirmar.hidden = !confirmar.hidden;
      if (!confirmar.hidden) { estado.textContent = ""; confirmar.querySelector("input").focus(); }
    }],
  ]);
  fila.querySelectorAll("button")[1].disabled = !siguiente;
  caja.append(fila);
  if (!siguiente) caja.append(el("p", "dev-aviso", "No hay pregunta siguiente en preguntas.json, así que no se puede adelantar"));

  if (siguiente) {
    const aviso = el("p", "dev-confirmar-texto");
    aviso.append(el("b", "", "Esto cambia la pregunta para todos, ahora mismo. "));
    aviso.append(`«${srv.pregunta.texto}» pasa a semana anterior con los votos que tenga y sale «${siguiente.texto}». Desde la web no se puede deshacer.`);
    const campo = el("input");
    campo.type = "password";
    campo.inputMode = "numeric";
    campo.autocomplete = "off";
    campo.maxLength = 8;
    campo.placeholder = "Código de desarrollador";
    campo.setAttribute("aria-label", "Código de desarrollador para confirmar");
    const si = el("button", "dev-boton dev-peligro", "Adelantar ahora");
    si.type = "submit";
    const no = el("button", "dev-boton", "Cancelar");
    no.type = "button";
    no.onclick = () => { confirmar.hidden = true; campo.value = ""; };
    const botonesC = el("div", "dev-botones");
    botonesC.append(si, no);
    confirmar.append(aviso, campo, botonesC);
    confirmar.onsubmit = async (e) => {
      e.preventDefault();
      if (si.disabled) return;
      if (campo.value.trim() !== CODIGO_DEV) {
        estado.textContent = "Código de desarrollador incorrecto";
        campo.value = "";
        anima(confirmar, SACUDIDA, 350);
        vibrar([30, 40, 30]);
        campo.focus();
        return;
      }
      si.disabled = true;
      si.textContent = "Adelantando";
      estado.textContent = "";
      try {
        const r = await llamarDev("/api/dev/adelantar", { semana: srv.semana });
        if (r.ok && r.cuerpo && r.cuerpo.ok) {
          vibrar([20, 40, 20]);
          sem.clave = "";
          cargarSemana(false);
          pintarPanel();
          return;
        }
        estado.textContent = (r.cuerpo && ERRORES_DEV[r.cuerpo.error]) || "No se ha podido adelantar la pregunta";
      } catch (err) {
        estado.textContent = "Sin conexión con el servidor, inténtalo de nuevo";
      }
      si.disabled = false;
      si.textContent = "Adelantar ahora";
    };
    caja.append(confirmar);
  }
  caja.append(estado);
  return caja;
}

async function descargarParcial(boton, estado) {
  if (boton.disabled) return;
  estado.textContent = "";
  boton.disabled = true;
  const texto = boton.textContent;
  boton.textContent = "Pidiendo los votos...";
  let r = null;
  try { r = await llamarDev("/api/dev/parcial", {}); } catch (e) { /* sin conexión */ }
  boton.disabled = false;
  boton.textContent = texto;
  if (!r || !r.ok || !r.cuerpo || !r.cuerpo.resultados) {
    estado.textContent = !r ? "Sin conexión con el servidor, inténtalo de nuevo" : (r.cuerpo && ERRORES_DEV[r.cuerpo.error]) || "No se han podido pedir los votos";
    return;
  }
  const d = r.cuerpo;
  if (!d.respondieron.length) { estado.textContent = "Todavía no ha votado nadie, no hay nada que dibujar"; return; }
  estado.textContent = d.faltan.length ? `Resultado parcial: ${d.respondieron.length} votaron, faltan ${d.faltan.join(" y ")}` : "Han votado todos, es el resultado completo";
  await descargarGrafico(boton, d.resultados, d.pregunta, d.miembros, d.ausentes, d.semana, d.faltan);
}

/* ---------- Herramientas ---------- */
async function copiarInforme(boton) {
  const texto = textoInforme();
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
