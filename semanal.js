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
      partes.push(grafico(d.resultados, d.pregunta, d.miembros, d.ausentes));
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
      const b = el("button", "sm-opcion", m);
      b.type = "button";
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
  cab.append(el("span", "", "Votando como "), el("b", "", yo));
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
    caja.append(el("legend", "", o));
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
    li.append(el("span", "", m), el("b", "", ya ? "Ha votado" : fuera ? "No participa" : "Falta"));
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

// Gráfico: una fila por opción y una columna por persona; cada casilla cuenta cuántos votos recibió
// esa persona con esa opción. La opción (u opciones) más votada de cada persona va marcada.
function grafico(res, pregunta, miembros, ausentes) {
  const caja = el("section", "sm-grafico");
  caja.setAttribute("aria-label", "Gráfico de resultados");
  caja.append(el("h3", "sm-h3", "Así ha quedado"));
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
    th.append(el("span", "corto", m.slice(0, 3)), el("span", "largo", m));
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
  nota.push("El número son los votos que ha recibido cada uno. El borde marca lo más votado");
  if (ausentes && ausentes.length) nota.push(`${ausentes.join(" y ")} no ha participado esta semana, así que no ha votado`);
  caja.append(el("p", "sm-nota", nota.join(". ")));
  return caja;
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
  cab.append(el("h3", "", m));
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
  if (n) det.append(grafico(s.resultados, s.pregunta, miembros, aus), resultados(s.resultados, s.pregunta, miembros, false, s.semana));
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
