/* ---------- Guardar una diapositiva del recap como imagen ---------- */
// Dibuja una tarjeta vertical de 1080 x 1920 (formato de historia) en un lienzo, sin librerías.
// Siempre sale la diapositiva terminada, con todo ya revelado.
const TARJETA = { ancho: 1080, alto: 1920, margen: 96, hueco: 56, pie: true };
const FUENTE_TITULOS = '"Bricolage Grotesque", "Trebuchet MS", sans-serif';
const FUENTE_TEXTO = '"DM Sans", system-ui, sans-serif';
const TINTA = "#1c1a33";

// radios: un número, o [sup-izq, sup-der, inf-der, inf-izq]
function rectRedondo(ctx, x, y, w, h, radios) {
  const [a, b, c, d] = Array.isArray(radios) ? radios : [radios, radios, radios, radios];
  ctx.beginPath();
  ctx.moveTo(x + a, y);
  ctx.lineTo(x + w - b, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + b);
  ctx.lineTo(x + w, y + h - c);
  ctx.quadraticCurveTo(x + w, y + h, x + w - c, y + h);
  ctx.lineTo(x + d, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - d);
  ctx.lineTo(x, y + a);
  ctx.quadraticCurveTo(x, y, x + a, y);
  ctx.closePath();
}

function partirLineas(ctx, texto, anchoMax) {
  const lineas = [];
  texto.split("\n").forEach((parrafo) => {
    let linea = "";
    parrafo.split(/\s+/).filter(Boolean).forEach((pal) => {
      const prueba = linea ? linea + " " + pal : pal;
      if (!linea || ctx.measureText(prueba).width <= anchoMax) linea = prueba;
      else { lineas.push(linea); linea = pal; }
    });
    lineas.push(linea);
  });
  return lineas;
}

function espaciado(ctx, px) { if ("letterSpacing" in ctx) ctx.letterSpacing = px + "px"; }

// Un texto que se ajusta al ancho: baja el tamaño hasta que cabe (ninguna palabra se corta)
function bloqueTexto(ctx, texto, o) {
  const ancho = o.ancho || TARJETA.ancho - 2 * TARJETA.margen;
  const peso = o.peso || 800;
  const familia = o.familia || FUENTE_TITULOS;
  let tam = o.tam, lineas;
  for (;;) {
    ctx.font = `${peso} ${tam}px ${familia}`;
    espaciado(ctx, (o.espaciado || 0) * tam);
    lineas = partirLineas(ctx, texto, ancho);
    const masAncha = Math.max(...texto.split(/\s+/).filter(Boolean).map((p) => ctx.measureText(p).width), 0);
    if ((masAncha <= ancho && lineas.length <= (o.maxLineas || 99)) || tam <= (o.minTam || 40)) break;
    tam -= 4;
  }
  const lh = tam * (o.interlineado || 1.1);
  return {
    alto: lineas.length * lh,
    dibujar(y) {
      ctx.font = `${peso} ${tam}px ${familia}`;
      espaciado(ctx, (o.espaciado || 0) * tam);
      ctx.fillStyle = o.color;
      ctx.globalAlpha = o.alfa == null ? 1 : o.alfa;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      lineas.forEach((l, i) => ctx.fillText(l, TARJETA.margen, y + lh * i + lh / 2));
      ctx.globalAlpha = 1;
    },
  };
}

// Burbujas de chat o de frases
function bloqueBurbujas(ctx, items, tam) {
  const W = TARJETA.ancho - 2 * TARJETA.margen;
  const padX = 52, padY = 38, hueco = 34, etiqueta = 34;
  const medidas = items.map((it) => {
    ctx.font = `700 ${tam}px ${FUENTE_TEXTO}`;
    espaciado(ctx, 0);
    const lineas = partirLineas(ctx, it.texto, W - 2 * padX - (it.etiqueta ? 0 : 0));
    const ancho = Math.min(W, Math.max(...lineas.map((l) => ctx.measureText(l).width)) + 2 * padX);
    const lh = tam * 1.18;
    const alto = lineas.length * lh + 2 * padY;
    return { it, lineas, ancho, lh, alto, extra: it.etiqueta ? etiqueta + 8 : 0 };
  });
  const total = medidas.reduce((s, m) => s + m.alto + m.extra, 0) + hueco * (medidas.length - 1);
  return {
    alto: total,
    dibujar(y0) {
      let y = y0;
      medidas.forEach((m) => {
        const x = m.it.derecha ? TARJETA.ancho - TARJETA.margen - m.ancho : TARJETA.margen;
        if (m.it.etiqueta) {
          ctx.font = `800 ${etiqueta - 4}px ${FUENTE_TEXTO}`;
          ctx.fillStyle = m.it.fg;
          ctx.globalAlpha = .85;
          ctx.textBaseline = "middle";
          ctx.textAlign = m.it.derecha ? "right" : "left";
          ctx.fillText(m.it.etiqueta, m.it.derecha ? TARJETA.ancho - TARJETA.margen - 12 : x + 12, y + etiqueta / 2);
          ctx.globalAlpha = 1;
          y += m.extra;
        }
        rectRedondo(ctx, x, y, m.ancho, m.alto, m.it.derecha ? [52, 52, 12, 52] : [52, 52, 52, 12]);
        ctx.fillStyle = m.it.fondo;
        ctx.fill();
        ctx.lineWidth = 5;
        ctx.strokeStyle = m.it.borde;
        ctx.stroke();
        ctx.font = `700 ${tam}px ${FUENTE_TEXTO}`;
        ctx.fillStyle = m.it.texto_;
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        m.lineas.forEach((l, i) => ctx.fillText(l, x + padX, y + padY + m.lh * i + m.lh / 2));
        y += m.alto + hueco;
      });
    },
  };
}

function bloqueRanking(ctx, d, cap, fg) {
  const W = TARJETA.ancho - 2 * TARJETA.margen;
  const filas = [];
  d.ranking.forEach(([nombre, n], i) => {
    const pos = i + 1;
    let estado = "";
    if (d.puesto != null) estado = pos < d.puesto ? "oculta" : pos === d.puesto ? "nueva" : d.puesto > 1 ? "previa" : "";
    if (estado === "oculta") return;
    const valor = d.total ? `${miles(n)} (${porcentaje(n, d.total)})` : `${miles(n)} ${d.unidad || ""}`.trim();
    filas.push({ nombre, n, valor, previa: estado === "previa", ganadora: pos === 1 && d.puesto === 1, vivo: cap.vivos[i] || fg });
  });
  const max = Math.max(...d.ranking.map((r) => r[1]));
  ctx.font = `800 64px ${FUENTE_TITULOS}`;
  espaciado(ctx, 0);
  const colNombre = Math.min(460, Math.max(280, ...filas.filter((f) => !f.ganadora).map((f) => ctx.measureText(f.nombre).width + 44)));
  const gran = filas.find((f) => f.ganadora) ? bloqueTexto(ctx, filas.find((f) => f.ganadora).nombre, { tam: 230, minTam: 100, color: fg, espaciado: -0.03, interlineado: 1 }) : null;
  const altoFila = (f) => (f.ganadora ? gran.alto + 18 + 44 + 18 + 58 : 78 + 16 + 46);
  const hueco = 58;
  const total = filas.reduce((s, f) => s + altoFila(f), 0) + hueco * (filas.length - 1);
  return {
    alto: total,
    dibujar(y0) {
      let y = y0;
      filas.forEach((f) => {
        ctx.globalAlpha = f.previa ? 0.5 : 1;
        const x0 = TARJETA.margen;
        if (f.ganadora) {
          gran.dibujar(y);
          const yb = y + gran.alto + 18;
          pista(ctx, x0, yb, W, 44, f.n / max, f.vivo);
          ctx.font = `600 50px ${FUENTE_TEXTO}`;
          ctx.fillStyle = fg;
          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          espaciado(ctx, 0);
          ctx.fillText(f.valor, x0, yb + 44 + 18 + 29);
        } else {
          ctx.font = `800 64px ${FUENTE_TITULOS}`;
          espaciado(ctx, -0.01 * 64);
          ctx.fillStyle = fg;
          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.fillText(f.nombre, x0, y + 39);
          const xb = x0 + colNombre;
          pista(ctx, xb, y + 39 - 15, W - colNombre, 30, f.n / max, f.vivo);
          ctx.font = `600 40px ${FUENTE_TEXTO}`;
          espaciado(ctx, 0);
          ctx.globalAlpha = (f.previa ? 0.5 : 1) * 0.8;
          ctx.fillText(f.valor, xb, y + 78 + 16 + 23 - 6);
        }
        ctx.globalAlpha = 1;
        y += altoFila(f) + hueco;
      });
    },
  };
}

function pista(ctx, x, y, w, h, fraccion, color) {
  rectRedondo(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = "rgba(28, 26, 51, .14)";
  ctx.fill();
  rectRedondo(ctx, x, y, Math.max(h, w * fraccion), h, h / 2);
  ctx.fillStyle = color;
  ctx.fill();
}

function bloqueGrafico(ctx, d, fg) {
  const W = TARJETA.ancho - 2 * TARJETA.margen;
  const meses = d.grafico === "meses";
  const datos = meses ? d.meses : d.horas;
  const n = datos.length;
  const max = Math.max(...datos);
  const alto = 640, hueco = 7;
  const anchoBarra = (W - hueco * (n - 1)) / n;
  const ejeAlto = 50, aniosAlto = meses ? 48 : 0;
  const leyendaItems = d.picos.map((i) => ({ etiqueta: meses ? nombreMes(i) : String(i).padStart(2, "0") + ":00", valor: `${miles(datos[i])} mensajes` }));
  const leyendaAlto = 70;
  return {
    alto: alto + ejeAlto + aniosAlto + 44 + leyendaAlto,
    dibujar(y0) {
      const base = y0 + alto;
      datos.forEach((v, i) => {
        const h = v ? Math.max((v / max) * alto, 8) : 0;
        const x = TARJETA.margen + i * (anchoBarra + hueco);
        ctx.globalAlpha = d.picos.includes(i) ? 1 : 0.28;
        ctx.fillStyle = fg;
        if (h) { rectRedondo(ctx, x, base - h, anchoBarra, h, [Math.min(8, anchoBarra / 2), Math.min(8, anchoBarra / 2), 0, 0]); ctx.fill(); }
      });
      ctx.globalAlpha = 1;
      ctx.fillStyle = fg;
      ctx.fillRect(TARJETA.margen, base, W, 5);
      ctx.textBaseline = "middle";
      ctx.textAlign = "center";
      ctx.font = `700 ${meses ? 34 : 34}px ${FUENTE_TEXTO}`;
      espaciado(ctx, 0);
      datos.forEach((_, i) => {
        const etiqueta = meses ? nombreMes(i).charAt(0) : i % 6 === 0 ? String(i).padStart(2, "0") : "";
        if (etiqueta) ctx.fillText(etiqueta, TARJETA.margen + i * (anchoBarra + hueco) + anchoBarra / 2, base + 32);
      });
      if (meses) {
        ctx.font = `600 30px ${FUENTE_TEXTO}`;
        for (let i = 0; i < n; ) {
          let j = i;
          while (j < n && anioMes(j) === anioMes(i)) j++;
          const x1 = TARJETA.margen + i * (anchoBarra + hueco), x2 = TARJETA.margen + j * (anchoBarra + hueco) - hueco;
          ctx.globalAlpha = 0.8;
          ctx.fillRect(x1, base + ejeAlto + 6, x2 - x1, 4);
          ctx.fillText(String(anioMes(i)), (x1 + x2) / 2, base + ejeAlto + 36);
          ctx.globalAlpha = 1;
          i = j;
        }
      }
      // Leyenda de los picos, en una fila (o en varias si no cabe)
      let x = TARJETA.margen, y = base + ejeAlto + aniosAlto + 70;
      ctx.textAlign = "left";
      leyendaItems.forEach((it) => {
        ctx.font = `800 58px ${FUENTE_TITULOS}`;
        const w1 = ctx.measureText(it.etiqueta).width;
        ctx.font = `600 38px ${FUENTE_TEXTO}`;
        const w2 = ctx.measureText(it.valor).width;
        if (x + w1 + 16 + w2 > TARJETA.ancho - TARJETA.margen && x > TARJETA.margen) { x = TARJETA.margen; y += 66; }
        ctx.font = `800 58px ${FUENTE_TITULOS}`;
        ctx.fillText(it.etiqueta, x, y);
        ctx.font = `600 38px ${FUENTE_TEXTO}`;
        ctx.globalAlpha = 0.85;
        ctx.fillText(it.valor, x + w1 + 16, y + 4);
        ctx.globalAlpha = 1;
        x += w1 + 16 + w2 + 56;
      });
    },
  };
}

// Colores y datos que dependen de lo que se ve en pantalla: se leen al pulsar, antes de cualquier espera
function capturarRecap() {
  const r = $("#recap");
  const cs = getComputedStyle(r);
  const cap = {
    bg: cs.getPropertyValue("--bg").trim() || "#3b3ff0",
    fg: cs.getPropertyValue("--fg").trim() || "#ffffff",
    chat: [], vivos: [],
  };
  document.querySelectorAll("#rc-cuerpo .rc-chat li").forEach((li) => {
    const c = getComputedStyle(li);
    cap.chat.push({ fondo: c.getPropertyValue("--fondo-c").trim() || "#ffffff", borde: c.getPropertyValue("--borde-c").trim() || TINTA, texto: c.getPropertyValue("--texto-c").trim() || TINTA });
  });
  document.querySelectorAll("#rc-cuerpo .rc-ranking li").forEach((li) => {
    cap.vivos.push(getComputedStyle(li).getPropertyValue("--vivo-c").trim());
  });
  return cap;
}

async function cargarFuentes() {
  if (!document.fonts || !document.fonts.load) return;
  const pedir = Promise.all([
    document.fonts.load(`800 100px ${FUENTE_TITULOS}`),
    document.fonts.load(`700 40px ${FUENTE_TEXTO}`),
    document.fonts.load(`500 40px ${FUENTE_TEXTO}`),
    document.fonts.load(`600 40px ${FUENTE_TEXTO}`),
  ]).catch(() => {});
  await Promise.race([pedir, new Promise((r) => setTimeout(r, 1500))]);
}

async function dibujarTarjeta(d, cap) {
  await cargarFuentes();
  const lienzo = document.createElement("canvas");
  lienzo.width = TARJETA.ancho;
  lienzo.height = TARJETA.alto;
  const ctx = lienzo.getContext("2d");
  const { bg, fg } = cap;

  // Fondo y círculos decorativos
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, TARJETA.ancho, TARJETA.alto);
  ctx.fillStyle = fg;
  ctx.globalAlpha = 0.09;
  [[TARJETA.ancho + 100, 280, 400], [-60, TARJETA.alto * 0.7, 270], [TARJETA.ancho * 0.78, TARJETA.alto + 10, 200]].forEach(([cx, cy, r]) => {
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  });
  ctx.globalAlpha = 1;

  // Bloques de arriba abajo, igual que en la diapositiva
  const bloques = [];
  if (d.titulo) bloques.push(bloqueTexto(ctx, d.titulo, { tam: 92, minTam: 56, color: fg, espaciado: -0.02, interlineado: 1.08, maxLineas: 4 }));
  const maldicion = d.maldicion ? (MALDICIONES.find((m) => m.nombre === d.maldicion) || {}).maldicion : null;
  let grande = maldicion || d.grande;
  if (grande) {
    grande = grande.replace(/\*/g, "");
    if (d.puntos) grande += "...";
    const largo = grande.length > 40;
    bloques.push(bloqueTexto(ctx, grande, { tam: d.enorme ? 560 : largo ? 120 : 200, minTam: 70, color: fg, espaciado: -0.03, interlineado: d.enorme ? 0.9 : largo ? 1.05 : 0.98, maxLineas: d.enorme ? 1 : 99 }));
  }
  if (d.contador != null) bloques.push(bloqueTexto(ctx, miles(d.contador), { tam: 340, minTam: 120, color: fg, espaciado: -0.03, interlineado: 1, maxLineas: 1 }));
  if (d.grafico) bloques.push(bloqueGrafico(ctx, d, fg));
  if (d.ranking) bloques.push(bloqueRanking(ctx, d, cap, fg));
  if (d.chat) {
    const primero = d.chat[0][0];
    bloques.push(bloqueBurbujas(ctx, d.chat.map(([nombre, texto], i) => ({
      texto, etiqueta: nombre, derecha: nombre !== primero, fg,
      fondo: (cap.chat[i] || {}).fondo || "#fff", borde: (cap.chat[i] || {}).borde || TINTA, texto_: (cap.chat[i] || {}).texto || TINTA,
    })), 58));
  }
  if (d.frases) {
    const textos = Array.isArray(d.frases) ? d.frases : FRASES.filter((f) => f.recap === d.frases).map((f) => f.texto);
    const estilos = [["#ffffff", TINTA], ["#3b3ff0", "#ffffff"], ["#ffe14d", TINTA]];
    bloques.push(bloqueBurbujas(ctx, textos.map((t, i) => ({ texto: comillas(t), fondo: estilos[i % 3][0], texto_: estilos[i % 3][1], borde: TINTA })), 64));
  }
  if (d.nota) bloques.push(bloqueTexto(ctx, d.nota.replace(/\*/g, ""), { tam: 52, minTam: 40, peso: 500, familia: FUENTE_TEXTO, color: fg, interlineado: 1.4 }));

  const total = bloques.reduce((s, b) => s + b.alto, 0) + TARJETA.hueco * Math.max(0, bloques.length - 1);
  let y = Math.max(150, (TARJETA.alto - total) / 2 - 40);
  bloques.forEach((b) => { b.dibujar(y); y += b.alto + TARJETA.hueco; });

  if (TARJETA.pie && typeof NOMBRE_GRUPO === "string") {
    ctx.font = `600 36px ${FUENTE_TEXTO}`;
    espaciado(ctx, 0);
    ctx.fillStyle = fg;
    ctx.globalAlpha = 0.6;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`${NOMBRE_GRUPO}  ·  Recap 2026`, TARJETA.ancho / 2, TARJETA.alto - 110);
    ctx.globalAlpha = 1;
  }
  return lienzo;
}

async function guardarTarjeta() {
  const boton = $("#rc-guardar");
  if (boton.disabled) return;
  const indice = recapI;
  const d = RECAP[indice];
  const cap = capturarRecap();
  boton.disabled = true;
  const corria = recapCorre;
  if (corria) detenerAuto();
  try {
    const lienzo = await dibujarTarjeta(d, cap);
    const blob = await new Promise((res) => lienzo.toBlob(res, "image/png"));
    if (!blob) throw new Error("sin imagen");
    const nombre = `recap-2026-${String(indice + 1).padStart(2, "0")}.png`;
    const archivo = new File([blob], nombre, { type: "image/png" });
    // En el móvil se abre el menú de compartir (permite "Guardar imagen"); en el ordenador, descarga directa
    const movil = matchMedia("(pointer: coarse)").matches;
    let hecho = false;
    if (movil && navigator.canShare && navigator.canShare({ files: [archivo] })) {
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
    destello("#ffffff");
    anima(boton, POP, 300);
  } catch (e) {
    anima(boton, SACUDIDA, 350);
  } finally {
    boton.disabled = false;
    if (corria && !recapPausa && !$("#recap").hidden) arrancarAuto();
  }
}

$("#rc-guardar").onclick = guardarTarjeta;
