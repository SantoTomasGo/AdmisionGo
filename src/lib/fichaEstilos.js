// Estilos de la ficha para WhatsApp: Revista, Tarjeta, Diagonal (22-12-2026), Duotono y Mosaico (23-12-2026)
// y Diagonal curva (23-12-2026). Arco y Polaroid se quitaron a pedido de Eduardo.
// Sin imports: recibe el lienzo, los datos (datosFicha), la foto y el logo oficial (SVG blanco, sin modificar;
// siempre va sobre fondo oscuro). Colores y fuentes del manual: tokens de Santo Tomás.
const VERDE = '#004F45', OSCURO = '#00362F', ACENTO = '#008272', MENTA = '#009C88', CORAL = '#F26549', BLANCO = '#FFFFFF';
const OSW = 'Oswald, "Arial Narrow", sans-serif', RC = '"Roboto Condensed", "Arial Narrow", sans-serif', RO = 'Roboto, Arial, sans-serif';
const CTA = 'RESPÓNDEME Y TE ASESORO';

// 23-12-2026 (Eduardo): sin Polaroid (informal); nueva Diagonal curva; Revista y Duotono sin teñir las caras; menos verde.
export const ESTILOS_NUEVOS = [['R', 'Región (campaña Admisión 2027)'], ['X', 'Experiencia (color de la institución)'], ['N', 'Etiquetas (títulos en barras)'], ['E', 'Revista']];
// Sombra neutra (casi negra, apenas verdosa) para oscurecer fotos sin teñir la piel de verde.
const SOMBRA = (a) => `rgba(12,22,21,${a})`;
// Acentos vistos en la gráfica oficial de santotomas.cl (círculos y etiquetas de campaña), 23-12-2026.
const VERDE_ST = '#009C88', LIMA = '#A6CE39', GREIGE = '#D8D7CC', TINTA_ST = '#262626';

export function dibujarEstilo(estilo, { c, d, foto, logo, W = 1080, H = 1620 }) {
  const M = 72;
  c.textBaseline = 'top';
  // ---------- utilidades ----------
  const espLen = (t, font, tr = 2) => { c.font = font; return [...t].reduce((a, ch) => a + c.measureText(ch).width + tr, 0) - tr; };
  const esp = (x, y, t, font, color, tr = 2) => { c.font = font; c.fillStyle = color; for (const ch of t) { c.fillText(ch, x, y); x += c.measureText(ch).width + tr; } return x; };
  const envolver = (t, font, maxw) => {
    c.font = font; const out = []; let cur = '';
    for (const w of String(t).split(/\s+/)) { const p = (cur + ' ' + w).trim(); if (c.measureText(p).width <= maxw || !cur) cur = p; else { out.push(cur); cur = w; } }
    out.push(cur); return out;
  };
  const ajustar = (t, maxw, desde, hasta, lineas = 2, peso = 700, fam = OSW, alto = 1.04) => {
    for (let s = desde; s >= hasta; s -= 6) {
      const f = `${peso} ${s}px ${fam}`, ls = envolver(t, f, maxw);
      if (ls.length <= lineas) return { f, ls, lh: Math.round(s * alto) };
    }
    const f = `${peso} ${hasta}px ${fam}`; return { f, ls: envolver(t, f, maxw).slice(0, lineas), lh: Math.round(hasta * alto) };
  };
  const izq = (ls, x, y, f, color, lh) => { c.font = f; c.fillStyle = color; ls.forEach((l, i) => c.fillText(l, x, y + i * lh)); return y + ls.length * lh; };
  const cen = (ls, cx, y, f, color, lh) => { c.font = f; c.fillStyle = color; ls.forEach((l, i) => c.fillText(l, cx - c.measureText(l).width / 2, y + i * lh)); return y + ls.length * lh; };
  const rr = (x, y, w, h, r, color) => { c.fillStyle = color; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
  // Foto que cubre la zona sin deformarse; foco = qué parte vertical se privilegia (0 arriba, 1 abajo).
  // foco = parte del sobrante que se recorta arriba. 0 = la foto parte desde su borde superior: nunca corta la cabeza (23-12-2026).
  const cubrir = (x, y, w, h, foco = 0) => {
    if (!foto) {
      const g = c.createLinearGradient(x, y, x + w, y + h);
      g.addColorStop(0, MENTA); g.addColorStop(.55, ACENTO); g.addColorStop(1, OSCURO);
      c.fillStyle = g; c.fillRect(x, y, w, h);
      c.save(); c.globalAlpha = .12; c.strokeStyle = BLANCO; c.lineWidth = 3;
      for (let r = 120; r < 1500; r += 90) { c.beginPath(); c.arc(x + w * .85, y + h * .2, r, 0, Math.PI * 2); c.stroke(); }
      c.restore(); return;
    }
    const e = Math.max(w / foto.naturalWidth, h / foto.naturalHeight), dw = foto.naturalWidth * e, dh = foto.naturalHeight * e;
    c.drawImage(foto, x + (w - dw) / 2, y - (dh - h) * foco, dw, dh);
  };
  // Logo oficial (sin modificar su forma) teñido de un color plano, para fondos claros como en la campaña 2027.
  const logoColor = (x, y, h, color) => {
    if (!logo) return 0;
    const w = (logo.naturalWidth || 300) * h / (logo.naturalHeight || 58), k = document.createElement('canvas');
    k.width = Math.ceil(w * 2); k.height = Math.ceil(h * 2); const t = k.getContext('2d');
    t.drawImage(logo, 0, 0, k.width, k.height); t.globalCompositeOperation = 'source-in'; t.fillStyle = color; t.fillRect(0, 0, k.width, k.height);
    c.drawImage(k, x, y, w, h); return w;
  };
  const dibujarLogo = (x, y, h) => { const w = (logo?.naturalWidth || 300) * h / (logo?.naturalHeight || 58); if (logo) c.drawImage(logo, x, y, w, h); return w; };
  const logoPastilla = (x, y, h = 50, color = 'rgba(0,54,47,.9)') => {
    const w = (logo?.naturalWidth || 300) * h / (logo?.naturalHeight || 58), pad = 26;
    rr(x, y, w + pad * 2, h + 30, (h + 30) / 2, color); dibujarLogo(x + pad, y + 15, h); return w + pad * 2;
  };
  const hechos = [[d.rotuloTitulo ?? 'Título', d.titulo], ...d.datos.filter(([k]) => k !== 'Modalidad')].filter(([, v]) => v).slice(0, 3);
  const nota = (y, color, cx = W / 2) => { if (!d.nota) return y; const f = `400 23px ${RO}`; return cen(envolver(d.nota, f, W - 2 * M), cx, y, f, color, 30) + 4; };
  // Fila de valores (solo propuesta): etiqueta chica, número grande; la cuota en coral.
  const filaValores = (x, y, w, colLab, colNum, colDiv) => {
    const n = d.valores.length, cw = w / n;
    d.valores.forEach(([k, v, antes], i) => {
      const cx = x + i * cw + cw / 2;
      if (i) { c.fillStyle = colDiv; c.fillRect(x + i * cw - 1, y + 6, 2, 96); }
      cen([k.toUpperCase()], cx, y, `700 22px ${RC}`, colLab, 0);
      cen([v], cx, y + 32, `700 54px ${OSW}`, i === n - 1 && n === 3 ? CORAL : colNum, 0);
      if (antes) { c.font = `400 22px ${RO}`; const aw = c.measureText(antes).width; c.fillStyle = colLab; c.fillText(antes, cx - aw / 2, y + 100); c.fillRect(cx - aw / 2, y + 112, aw, 2); }
    });
    return y + (d.valores.some(([, , a]) => a) ? 136 : 108);
  };
  // Mide un bloque dibujándolo en un lienzo aparte (para dar a la foto todo el espacio libre).
  const medir = (fn) => { const real = c; const b = document.createElement('canvas'); b.width = W; b.height = H * 2; c = b.getContext('2d'); c.textBaseline = 'top'; const alto = fn(0); c = real; return alto; };
  const nombre = d.nombre.toUpperCase();

  if (estilo === 'E') {
    // E · Revista: foto a sangre completa, logo sobre la foto y texto blanco sobre un degradado profundo.
    const bloque = (y0) => {
      let y = y0;
      c.fillStyle = CORAL; c.fillRect(M, y + 8, 56, 6); esp(M + 76, y, d.etiqueta, `700 24px ${RC}`, CORAL, 3); y += 54;
      const t = ajustar(nombre, W - 2 * M, 124, 70); y = izq(t.ls, M, y, t.f, BLANCO, t.lh) + 18;
      y = izq([d.institucion], M, y, `400 34px ${RC}`, '#CFE5E0', 40) + 30;
      // Datos como chips de borde fino.
      let x = M; const fk = `700 20px ${RC}`, fv = `500 28px ${RO}`;
      for (const [k, v] of hechos) {
        const kw = espLen(k.toUpperCase(), fk, 1.5); c.font = fv; const vw = c.measureText(v).width, cw = kw + vw + 64;
        if (x + cw > W - M && x > M) { x = M; y += 78; }
        c.strokeStyle = 'rgba(255,255,255,.42)'; c.lineWidth = 2; c.beginPath(); c.roundRect(x, y, cw, 62, 31); c.stroke();
        esp(x + 26, y + 21, k.toUpperCase(), fk, '#9FCFC6', 1.5); c.font = fv; c.fillStyle = BLANCO; c.fillText(v, x + 38 + kw, y + 16);
        x += cw + 14;
      }
      y += 98;
      if (d.valores.length) { rr(M - 20, y, W - 2 * M + 40, 176, 26, 'rgba(255,255,255,.10)'); filaValores(M, y + 26, W - 2 * M, '#9FCFC6', BLANCO, 'rgba(255,255,255,.2)'); y += 204; }
      rr(M, y, W - 2 * M, 88, 44, CORAL);
      const fb = `700 34px ${RC}`; esp((W - espLen(CTA, fb, 2)) / 2, y + 24, CTA, fb, BLANCO, 2); y += 88 + 22;
      return nota(y, '#B9DCD5') - y0;
    };
    const alto = medir(bloque), y0 = Math.max(700, H - alto - 56);
    cubrir(0, 0, W, H, 0.12);
    // Degradado corto y neutro: oscurece solo justo encima del texto, sin teñir las caras de verde.
    let g = c.createLinearGradient(0, 0, 0, 220); g.addColorStop(0, SOMBRA(.55)); g.addColorStop(1, SOMBRA(0)); c.fillStyle = g; c.fillRect(0, 0, W, 220);
    // Degradado largo con curva suave (sin línea de corte visible) y más peso abajo a la izquierda, donde va el texto.
    const gi = Math.max(0, y0 - 560), gf = Math.min(H, y0 + 120);
    g = c.createLinearGradient(0, gi, 0, gf);
    for (let k = 0; k <= 12; k++) { const t = k / 12; g.addColorStop(t, SOMBRA(.9 * (t * t * (3 - 2 * t)))); }
    c.fillStyle = g; c.fillRect(0, gi, W, gf - gi); c.fillStyle = SOMBRA(.9); c.fillRect(0, gf, W, H - gf);
    const rg = c.createRadialGradient(0, H, 0, 0, H, W * 1.25); rg.addColorStop(0, SOMBRA(.38)); rg.addColorStop(.6, SOMBRA(.16)); rg.addColorStop(1, SOMBRA(0));
    c.fillStyle = rg; c.fillRect(0, 0, W, H);
    dibujarLogo(M, 56, 80);
    esp(W - M - espLen('ADMISIÓN 2027', `700 24px ${RC}`, 3), 84, 'ADMISIÓN 2027', `700 24px ${RC}`, BLANCO, 3);
    bloque(y0);
  } else if (estilo === 'F') {
    // F · Tarjeta flotante: foto a sangre y una tarjeta blanca redondeada que flota abajo.
    const X = 44, CW = W - 2 * X, P = 56;
    const bloque = (y0) => {
      let y = y0 + P;
      const fe = `700 22px ${RC}`, ew = espLen(d.etiqueta, fe, 2.5) + 44; rr(X + P, y, ew, 46, 23, CORAL); esp(X + P + 22, y + 11, d.etiqueta, fe, BLANCO, 2.5); y += 74;
      const t = ajustar(nombre, CW - 2 * P, 104, 64); y = izq(t.ls, X + P, y, t.f, VERDE, t.lh) + 12;
      y = izq([d.institucion], X + P, y, `500 32px ${RC}`, ACENTO, 38) + 32;
      c.fillStyle = '#E3EEEB'; c.fillRect(X + P, y, CW - 2 * P, 2); y += 30;
      const n = hechos.length, cw = (CW - 2 * P) / n; let hmax = 0;
      hechos.forEach(([k, v], i) => {
        const x = X + P + i * cw + (i ? 26 : 0);
        if (i) { c.fillStyle = '#E3EEEB'; c.fillRect(X + P + i * cw, y, 2, 92); }
        esp(x, y, k.toUpperCase(), `700 20px ${RC}`, '#6B8F89', 1.5);
        const ls = envolver(v, `700 30px ${RC}`, cw - 34).slice(0, 3); izq(ls, x, y + 34, `700 30px ${RC}`, OSCURO, 36); hmax = Math.max(hmax, 34 + ls.length * 36);
      });
      y += hmax + 34;
      if (d.valores.length) { rr(X + P - 20, y, CW - 2 * P + 40, 172, 24, '#EEF6F4'); y = filaValores(X + P, y + 26, CW - 2 * P, ACENTO, VERDE, '#D5E6E2') + 40; }
      rr(X + P, y, CW - 2 * P, 86, 43, VERDE);
      const fb = `700 32px ${RC}`; esp(X + (CW - espLen(CTA, fb, 2)) / 2, y + 25, CTA, fb, BLANCO, 2);
      c.fillStyle = CORAL; c.beginPath(); c.arc(X + CW - P - 43, y + 43, 14, 0, Math.PI * 2); c.fill(); y += 86 + 24;
      return nota(y, '#6B8F89', W / 2) + P - 24 - y0;
    };
    const alto = medir(bloque), y0 = H - 44 - alto;
    cubrir(0, 0, W, H, 0.1);
    c.fillStyle = '#F4F8F7'; c.fillRect(0, y0 + 260, W, H);
    const g = c.createLinearGradient(0, y0 - 200, 0, y0 + 260); g.addColorStop(0, 'rgba(244,248,247,0)'); g.addColorStop(1, 'rgba(244,248,247,1)'); c.fillStyle = g; c.fillRect(0, y0 - 200, W, 460);
    logoPastilla(M - 16, 52);
    c.save(); c.shadowColor = 'rgba(0,40,35,.28)'; c.shadowBlur = 50; c.shadowOffsetY = 18; rr(X, y0, CW, alto, 40, BLANCO); c.restore();
    bloque(y0);
  } else if (estilo === 'G' || estilo === 'L') {
    // G · Diagonal: foto arriba con corte en diagonal y franja coral; texto verde sobre blanco.
    // L · Diagonal curva: lo mismo, con el corte en una sola curva amplia y un filo coral fino.
    const bloque = (y0) => {
      let y = y0;
      esp(M, y, d.etiqueta, `700 24px ${RC}`, CORAL, 3); y += 46;
      const t = ajustar(nombre, W - 2 * M, 112, 66); y = izq(t.ls, M, y, t.f, VERDE, t.lh) + 14;
      y = izq([d.institucion], M, y, `400 34px ${RC}`, ACENTO, 40) + 34;
      for (const [k, v] of hechos) {
        c.fillStyle = CORAL; c.beginPath(); c.arc(M + 9, y + 18, 9, 0, Math.PI * 2); c.fill();
        c.font = `400 30px ${RO}`; c.fillStyle = '#6B8F89'; const kw = c.measureText(k + ':  ').width; c.fillText(k + ':', M + 34, y);
        const ls = envolver(v, `500 30px ${RO}`, W - 2 * M - 34 - kw); izq(ls, M + 34 + kw, y, `500 30px ${RO}`, OSCURO, 38); y += 18 + ls.length * 38;
      }
      y += 22;
      if (d.valores.length) { rr(M - 20, y, W - 2 * M + 40, 172, 24, '#EEF6F4'); y = filaValores(M, y + 26, W - 2 * M, ACENTO, VERDE, '#D5E6E2') + 40; }
      rr(M, y, W - 2 * M, 88, 44, CORAL);
      const fb = `700 34px ${RC}`; esp((W - espLen(CTA, fb, 2)) / 2, y + 24, CTA, fb, BLANCO, 2); y += 88 + 22;
      return nota(y, '#6B8F89') - y0;
    };
    const alto = medir(bloque), FH = Math.max(640, Math.min(1080, H - 40 - alto - 70)), caida = 150;
    c.fillStyle = BLANCO; c.fillRect(0, 0, W, H);
    // Borde inferior de la foto: recto (G) o en onda (L), de (0, FH) a (W, FH - caida).
    const borde = (dy, ida = true) => {
      if (estilo !== 'L') { if (ida) c.lineTo(W, FH - caida + dy); else c.lineTo(0, FH + dy); return; }
      // Una sola curva amplia y suave (23-12-2026: la onda en S parecía de PowerPoint).
      if (ida) c.quadraticCurveTo(W * 0.5, FH + 10 + dy, W, FH - caida + dy);
      else c.quadraticCurveTo(W * 0.5, FH + 10 + dy, 0, FH + dy);
    };
    c.save(); c.beginPath(); c.moveTo(0, 0); c.lineTo(W, 0); c.lineTo(W, FH - caida); borde(0, false); c.closePath(); c.clip(); cubrir(0, 0, W, FH + 40, 0); c.restore();
    const filo = estilo === 'L' ? 9 : 16; c.fillStyle = CORAL; c.beginPath(); c.moveTo(0, FH); borde(0); c.lineTo(W, FH - caida + filo); borde(filo, false); c.closePath(); c.fill();
    // Logo en una pestaña verde pegada al borde izquierdo.
    const lw = (logo?.naturalWidth || 300) * 52 / (logo?.naturalHeight || 58); rr(-40, 56, lw + M + 70, 92, 46, VERDE); dibujarLogo(M - 10, 76, 52);
    bloque(FH + 70);
    c.fillStyle = CORAL; c.fillRect(0, H - 14, W, 14);
  } else if (estilo === 'J') {
    // J · Blanco y negro (antes Duotono): la foto en escala de grises, sin tinte verde, y todo el texto en el
    // panel blanco de abajo: nada tapa la cara.
    const PAD = 56;
    const bloque = (y0) => {
      let y = y0 + PAD;
      const fe = `700 24px ${RC}`, ew = espLen(d.etiqueta, fe, 3) + 40; rr(M, y, ew, 46, 23, CORAL); esp(M + 20, y + 11, d.etiqueta, fe, BLANCO, 3); y += 72;
      const t = ajustar(nombre, W - 2 * M, 104, 62); y = izq(t.ls, M, y, t.f, OSCURO, t.lh) + 10;
      y = izq([d.institucion], M, y, `400 32px ${RC}`, ACENTO, 38) + 30;
      const n = hechos.length, cw = (W - 2 * M) / n; let hmax = 0;
      hechos.forEach(([k, v], i) => {
        const x = M + i * cw + (i ? 24 : 0);
        if (i) { c.fillStyle = '#E6ECEB'; c.fillRect(M + i * cw, y, 2, 96); }
        esp(x, y, k.toUpperCase(), `700 20px ${RC}`, CORAL, 1.5);
        const ls = envolver(v, `700 30px ${RC}`, cw - 34).slice(0, 3); izq(ls, x, y + 34, `700 30px ${RC}`, '#26302E', 36); hmax = Math.max(hmax, 34 + ls.length * 36);
      });
      y += hmax + 34;
      if (d.valores.length) { rr(M - 20, y, W - 2 * M + 40, 172, 24, '#F3F5F4'); y = filaValores(M, y + 26, W - 2 * M, ACENTO, VERDE, '#DDE4E2') + 40; }
      rr(M, y, W - 2 * M, 88, 44, CORAL);
      const fb = `700 34px ${RC}`; esp((W - espLen(CTA, fb, 2)) / 2, y + 24, CTA, fb, BLANCO, 2); y += 88 + 20;
      return nota(y, '#6B7775') + PAD - 30 - y0;
    };
    const alto = medir(bloque), y0 = Math.max(560, H - alto);
    cubrir(0, 0, W, y0 + 60, 0);
    if (foto) {
      c.save();
      // Escala de grises pura (23-12-2026, Eduardo): sin tinte verde sobre la foto.
      c.globalCompositeOperation = 'saturation'; c.fillStyle = '#808080'; c.fillRect(0, 0, W, y0 + 60);
      c.restore();
    }
    const g = c.createLinearGradient(0, 0, 0, 200); g.addColorStop(0, SOMBRA(.55)); g.addColorStop(1, SOMBRA(0)); c.fillStyle = g; c.fillRect(0, 0, W, 200);
    dibujarLogo(M, 56, 54);
    c.save(); c.shadowColor = 'rgba(0,0,0,.25)'; c.shadowBlur = 40; c.shadowOffsetY = -8; rr(0, y0, W, alto + 40, 44, BLANCO); c.restore();
    c.fillStyle = BLANCO; c.fillRect(0, y0 + 44, W, alto);
    bloque(y0);
  } else if (estilo === 'R') {
    // R · Región (rehecha 23-12-2026). Toma de la campaña Admisión 2027: fondo greige, título condensado en tinta con
    // remate verde intenso y persona en blanco y negro. Formas limpias: la foto es un rectángulo con UN corte diagonal
    // y un borde verde desplazado detrás (sin picos que recorten la cara). Datos en dos columnas bajo la foto.
    const sinInst = /^santo tom[aá]s$/i.test(String(d.institucion).trim());
    const titulo = (y0) => {
      let y = y0;
      esp(M, y, d.etiqueta, `700 26px ${RC}`, TINTA_ST, 3); y += 48;
      // Título más contenido (30-12-2026, Eduardo: «la modelo quedó muy tapada»): deja más alto para la foto.
      const t = ajustar(nombre, W - 2 * M, 100, 60, 3, 700, OSW, 1.0);
      t.ls.forEach((l, k) => { izq([l], M, y, t.f, k === t.ls.length - 1 && t.ls.length > 1 ? VERDE_ST : TINTA_ST, t.lh); y += t.lh; });
      if (!sinInst) y = izq([d.institucion.toUpperCase()], M, y + 14, `700 28px ${RC}`, '#55544D', 34);
      return y;
    };
    const abajo = (y0) => {
      let y = y0;
      const col = (W - 2 * M - 48) / 2;
      for (let i = 0; i < hechos.length; i += 2) {
        let alto = 0;
        for (let k = 0; k < 2 && i + k < hechos.length; k++) {
          const [et, v] = hechos[i + k], x = M + k * (col + 48);
          c.fillStyle = VERDE_ST; c.fillRect(x, y + 4, 6, 22);
          esp(x + 18, y, et.toUpperCase(), `700 22px ${RC}`, '#55544D', 2);
          const ls = envolver(v, `500 32px ${RC}`, col); izq(ls, x, y + 36, `500 32px ${RC}`, TINTA_ST, 38);
          alto = Math.max(alto, 36 + ls.length * 38);
        }
        y += alto + 28;
      }
      y += 6;
      if (d.valores.length) { c.fillStyle = BLANCO; c.fillRect(M - 20, y, W - 2 * M + 40, 172); y = filaValores(M, y + 26, W - 2 * M, ACENTO, TINTA_ST, '#D8D7CC') + 40; }
      c.fillStyle = VERDE_ST; c.fillRect(M, y, W - 2 * M, 86);
      const fb = `700 34px ${RC}`; esp((W - espLen(CTA, fb, 2)) / 2, y + 24, CTA, fb, BLANCO, 2); y += 86 + 26;
      const yN = nota(y, '#6E6D66');
      c.font = `700 40px ${OSW}`; const aw = c.measureText('ADMISIÓN').width, w27 = c.measureText('27').width;
      const xs = W - M - aw - 4 - w27; c.fillStyle = TINTA_ST; c.fillText('ADMISIÓN', xs, y - 2); c.fillStyle = VERDE_ST; c.fillText('27', xs + aw + 4, y - 2);
      return Math.max(yN, y + 44) - y0;
    };
    c.fillStyle = GREIGE; c.fillRect(0, 0, W, H);
    logoColor(M, 56, 86, VERDE);
    const yT = titulo(176);
    const altoA = medir(abajo), yF = yT + 44, yA = H - 60 - altoA, FH = Math.max(520, yA - 40 - yF);
    const D = 26, x0 = M + D, CUT = 96;
    const forma = (dx, dy) => { c.beginPath(); c.moveTo(x0 + dx, yF + CUT + dy); c.lineTo(x0 + CUT + dx, yF + dy); c.lineTo(W, yF + dy); c.lineTo(W, yF + FH + dy); c.lineTo(x0 + dx, yF + FH + dy); c.closePath(); };
    c.fillStyle = VERDE_ST; forma(-D, -D); c.fill();
    c.save(); forma(0, 0); c.clip(); cubrir(x0, yF, W - x0, FH, 0);
    c.globalCompositeOperation = 'saturation'; c.fillStyle = '#808080'; c.fillRect(x0, yF, W - x0, FH); c.restore();
    abajo(yF + FH + 40);
  } else if (estilo === 'X') {
    // X · Experiencia (23-12-2026), según las piezas por carrera de la campaña oficial: foto a color arriba, franja con
    // el color de la institución (IP celeste, CFT morado, UST burdeo, como en sus anuncios) y el nombre en blanco.
    // Siempre en la paleta Santo Tomás (decisión de Eduardo, 23-12-2026): franja verde institucional, acentos turquesa.
    const COLOR = VERDE, ACENTO_X = '#009C88';
    const generica = /^santo tom[aá]s$/i.test(String(d.institucion).trim());
    const lineaInst = generica ? '' : ((/^universidad/i.test(d.institucion) ? 'En la ' : 'En el ') + d.institucion).toUpperCase();
    const banda = (y0) => {
      const t = ajustar(nombre, W - 2 * M, 100, 60, 3, 700, OSW, 1.02);
      return { t, alto: 56 + t.ls.length * t.lh + 44 };
    };
    const resto = (y0) => {
      let y = y0;
      if (lineaInst) y = izq(envolver(lineaInst, `700 28px ${RC}`, W - 2 * M), M, y, `700 28px ${RC}`, TINTA_ST, 34) + 28;
      for (const [k, v] of hechos) {
        c.fillStyle = ACENTO_X; c.fillRect(M, y + 10, 10, 22);
        c.font = `700 28px ${RC}`; c.fillStyle = '#6E6D66'; const kw = c.measureText(k.toUpperCase() + '   ').width; c.fillText(k.toUpperCase(), M + 26, y);
        const ls = envolver(v, `500 30px ${RC}`, W - 2 * M - 26 - kw); izq(ls, M + 26 + kw, y - 1, `500 30px ${RC}`, TINTA_ST, 36); y += 14 + ls.length * 36;
      }
      y += 20;
      if (d.valores.length) { c.fillStyle = BLANCO; c.fillRect(M - 20, y, W - 2 * M + 40, 172); y = filaValores(M, y + 26, W - 2 * M, ACENTO, TINTA_ST, '#D8D7CC') + 36; }
      c.fillStyle = CORAL; c.fillRect(M, y, W - 2 * M, 84);
      const fb = `700 34px ${RC}`; esp((W - espLen(CTA, fb, 2)) / 2, y + 22, CTA, fb, BLANCO, 2); y += 84 + 26;
      y = nota(y, '#6E6D66');
      c.font = `700 44px ${OSW}`; c.fillStyle = TINTA_ST; c.fillText('ADMISIÓN', M, y + 4); const aw = c.measureText('ADMISIÓN').width; c.fillStyle = VERDE_ST; c.fillText('27', M + aw + 4, y + 4);
      return y + 60 - y0;
    };
    const { t, alto: altoB } = banda(0);
    const altoR = medir(resto);
    const PH = Math.max(560, H - altoB - altoR - 50 - 18);
    c.fillStyle = GREIGE; c.fillRect(0, 0, W, H);
    c.save(); c.beginPath(); c.rect(0, 0, W, PH); c.clip(); cubrir(0, 0, W, PH, 0); c.restore();
    const g = c.createLinearGradient(0, 0, 0, 200); g.addColorStop(0, SOMBRA(.5)); g.addColorStop(1, SOMBRA(0)); c.fillStyle = g; c.fillRect(0, 0, W, 200);
    dibujarLogo(M, 52, 84);
    // Etiqueta sobre la foto, abajo a la izquierda, sobre una barra para que se lea siempre.
    c.font = `700 30px ${RC}`; const ew = espLen(d.etiqueta, `700 30px ${RC}`, 2);
    c.fillStyle = CORAL; c.fillRect(M - 16, PH - 66, ew + 32, 50); esp(M, PH - 57, d.etiqueta, `700 30px ${RC}`, BLANCO, 2);
    c.fillStyle = COLOR; c.fillRect(0, PH, W, altoB);
    izq(t.ls, M, PH + 56, t.f, BLANCO, t.lh);
    resto(PH + altoB + 50);
    c.fillStyle = COLOR; c.fillRect(0, H - 18, W, 18);
  } else if (estilo === 'N') {
    // N · Etiquetas (23-12-2026), como las piezas «Puedes más» de Santo Tomás: foto a color a sangre y cada línea
    // del título sobre su propia barra sólida. Solo una sombra neutra abajo, sobre el cuerpo, nunca sobre la cara.
    const PX = 22;
    const barra = (x, y, texto, font, fondo, color, alto) => { c.font = font; const w = c.measureText(texto).width; c.fillStyle = fondo; c.fillRect(x, y, w + PX * 2, alto); c.fillStyle = color; c.textBaseline = 'alphabetic'; const m = c.measureText(texto), as = m.actualBoundingBoxAscent, de = m.actualBoundingBoxDescent; c.fillText(texto, x + PX, y + alto / 2 + (as - de) / 2); c.textBaseline = 'top'; return y + alto; }; // texto centrado por su caja real
    const bloque = (y0) => {
      let y = y0;
      y = barra(M - PX, y, d.etiqueta, `700 26px ${RC}`, VERDE_ST, BLANCO, 50) + 10;
      const t = ajustar(nombre, W - 2 * M - 2 * PX, 104, 62, 3, 700, OSW, 1);
      const altoT = Math.round(parseInt(t.f.split(' ')[1], 10) * 1.36);
      for (const l of t.ls) y = barra(M - PX, y, l, t.f, OSCURO, BLANCO, altoT) + 10;
      y = barra(M - PX, y + 4, d.institucion, `500 30px ${RC}`, BLANCO, VERDE, 52) + 26;
      const fk = `500 28px ${RO}`;
      for (const [k, v] of hechos) { const tx = `${k}: ${v}`; const ls = envolver(tx, fk, W - 2 * M - 2 * PX); for (const l of ls) y = barra(M - PX, y, l, fk, 'rgba(0,54,47,.88)', BLANCO, 46); y += 6; }
      y += 18;
      if (d.valores.length) { rr(M - 20, y, W - 2 * M + 40, 172, 6, BLANCO); y = filaValores(M, y + 26, W - 2 * M, ACENTO, VERDE, '#D5E6E2') + 34; }
      rr(M - PX, y, W - 2 * M + 2 * PX, 88, 0, VERDE_ST);
      const fb = `700 34px ${RC}`; esp((W - espLen(CTA, fb, 2)) / 2, y + 24, CTA, fb, BLANCO, 2); y += 88 + 18;
      return nota(y, BLANCO) - y0;
    };
    const alto = medir(bloque), y0 = H - 64 - alto;
    cubrir(0, 0, W, H, 0);
    const g = c.createLinearGradient(0, Math.max(y0 - 160, H * 0.5), 0, H); g.addColorStop(0, SOMBRA(0)); g.addColorStop(1, SOMBRA(.7));
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    logoPastilla(M - 26, 48, 68, VERDE);
    bloque(y0);
  } else {
    // K · Portada (23-12-2026; reemplaza a Mosaico, que Eduardo encontró fome): foto grande a sangre y un bloque
    // verde que se monta sobre ella, con un acento coral grueso y el título grande en blanco.
    const P = 44;
    const bloque = (y0) => {
      let y = y0;
      esp(M, y, d.etiqueta, `700 24px ${RC}`, CORAL, 3); y += 48;
      const t = ajustar(nombre, W - 2 * M, 128, 72); y = izq(t.ls, M, y, t.f, BLANCO, t.lh) + 16;
      y = izq([d.institucion], M, y, `400 34px ${RC}`, '#B9DCD5', 40) + 30;
      for (const [k, v] of hechos) {
        c.fillStyle = CORAL; c.fillRect(M, y + 14, 18, 4);
        c.font = `400 30px ${RO}`; c.fillStyle = '#9CC7BF'; const kw = c.measureText(k + ':  ').width; c.fillText(k + ':', M + 34, y);
        const ls = envolver(v, `500 30px ${RO}`, W - 2 * M - 34 - kw); izq(ls, M + 34 + kw, y, `500 30px ${RO}`, BLANCO, 38); y += 16 + ls.length * 38;
      }
      y += 24;
      if (d.valores.length) { rr(M - 20, y, W - 2 * M + 40, 172, 20, 'rgba(255,255,255,.08)'); y = filaValores(M, y + 26, W - 2 * M, '#9CC7BF', BLANCO, 'rgba(255,255,255,.18)') + 40; }
      rr(M, y, W - 2 * M, 88, 44, CORAL);
      const fb = `700 34px ${RC}`; esp((W - espLen(CTA, fb, 2)) / 2, y + 24, CTA, fb, BLANCO, 2); y += 88 + 22;
      return nota(y, '#9CC7BF') - y0;
    };
    const alto = medir(bloque), top = Math.max(560, H - alto - 110), monta = 150;
    c.fillStyle = BLANCO; c.fillRect(0, 0, W, H);
    cubrir(0, 0, W, top + monta, 0);
    c.fillStyle = OSCURO; c.fillRect(P, top, W - P, H - top);
    c.fillStyle = CORAL; c.fillRect(P, top - 18, 260, 18);
    logoPastilla(M - 26, 52);
    bloque(top + 64);
  }
}
