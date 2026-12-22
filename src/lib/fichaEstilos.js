// Estilos nuevos de la ficha para WhatsApp (22-12-2026): Revista, Tarjeta, Diagonal y Arco.
// Sin imports: recibe el lienzo, los datos (datosFicha), la foto y el logo oficial (SVG blanco, sin modificar;
// siempre va sobre fondo oscuro). Colores y fuentes del manual: tokens de Santo Tomás.
const VERDE = '#004F45', OSCURO = '#00362F', ACENTO = '#008272', MENTA = '#009C88', CORAL = '#F26549', BLANCO = '#FFFFFF';
const OSW = 'Oswald, "Arial Narrow", sans-serif', RC = '"Roboto Condensed", "Arial Narrow", sans-serif', RO = 'Roboto, Arial, sans-serif';
const CTA = 'RESPÓNDEME Y TE ASESORO';

export const ESTILOS_NUEVOS = [['E', 'Revista'], ['F', 'Flotante (tarjeta blanca)'], ['G', 'Diagonal'], ['H', 'Arco']];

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
  const cubrir = (x, y, w, h, foco = 0.22) => {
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
    let g = c.createLinearGradient(0, 0, 0, 260); g.addColorStop(0, 'rgba(0,30,26,.7)'); g.addColorStop(1, 'rgba(0,30,26,0)'); c.fillStyle = g; c.fillRect(0, 0, W, 260);
    g = c.createLinearGradient(0, y0 - 420, 0, y0 + 90); g.addColorStop(0, 'rgba(0,54,47,0)'); g.addColorStop(.6, 'rgba(0,54,47,.86)'); g.addColorStop(1, 'rgba(0,54,47,.97)');
    c.fillStyle = g; c.fillRect(0, y0 - 420, W, 510); c.fillStyle = 'rgba(0,54,47,.97)'; c.fillRect(0, y0 + 90, W, H);
    dibujarLogo(M, 60, 56);
    esp(W - M - espLen('ADMISIÓN 2027', `700 24px ${RC}`, 3), 76, 'ADMISIÓN 2027', `700 24px ${RC}`, BLANCO, 3);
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
  } else if (estilo === 'G') {
    // G · Diagonal: foto arriba con corte en diagonal y franja coral; texto verde sobre blanco.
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
    c.save(); c.beginPath(); c.moveTo(0, 0); c.lineTo(W, 0); c.lineTo(W, FH - caida); c.lineTo(0, FH); c.closePath(); c.clip(); cubrir(0, 0, W, FH, 0.12); c.restore();
    c.fillStyle = CORAL; c.beginPath(); c.moveTo(0, FH); c.lineTo(W, FH - caida); c.lineTo(W, FH - caida + 16); c.lineTo(0, FH + 16); c.closePath(); c.fill();
    // Logo en una pestaña verde pegada al borde izquierdo.
    const lw = (logo?.naturalWidth || 300) * 52 / (logo?.naturalHeight || 58); rr(-40, 56, lw + M + 70, 92, 46, VERDE); dibujarLogo(M - 10, 76, 52);
    bloque(FH + 70);
    c.fillStyle = VERDE; c.fillRect(0, H - 20, W, 20);
  } else {
    // H · Arco: fondo menta claro, foto dentro de un arco y logo en una pastilla verde montada sobre él.
    const bloque = (y0) => {
      let y = y0;
      const fe = `700 22px ${RC}`; esp((W - espLen(d.etiqueta, fe, 3)) / 2, y, d.etiqueta, fe, CORAL, 3); y += 44;
      const t = ajustar(nombre, W - 2 * M, 108, 64); y = cen(t.ls, W / 2, y, t.f, VERDE, t.lh) + 12;
      y = cen([d.institucion], W / 2, y, `400 32px ${RC}`, ACENTO, 38) + 30;
      const fk = `700 19px ${RC}`, fv = `700 28px ${RC}`, gap = 16, n = hechos.length, tw = (W - 2 * M - gap * (n - 1)) / n;
      const cont = hechos.map(([, v]) => envolver(v, fv, tw - 32).slice(0, 3)), th = 52 + Math.max(...cont.map((l) => l.length)) * 34 + 18;
      hechos.forEach(([k], i) => {
        const x = M + i * (tw + gap); rr(x, y, tw, th, 22, BLANCO);
        esp(x + (tw - espLen(k.toUpperCase(), fk, 1.5)) / 2, y + 18, k.toUpperCase(), fk, MENTA, 1.5);
        cen(cont[i], x + tw / 2, y + 48, fv, OSCURO, 34);
      });
      y += th + 30;
      if (d.valores.length) { rr(M - 20, y, W - 2 * M + 40, 172, 24, BLANCO); y = filaValores(M, y + 26, W - 2 * M, ACENTO, VERDE, '#D5E6E2') + 40; }
      rr(M + 60, y, W - 2 * M - 120, 84, 42, VERDE);
      const fb = `700 32px ${RC}`; esp((W - espLen(CTA, fb, 2)) / 2, y + 24, CTA, fb, BLANCO, 2); y += 84 + 20;
      return nota(y, '#6B8F89') - y0;
    };
    const alto = medir(bloque), AX = 64, AW = W - 2 * AX, AY = 56, AH = Math.max(640, Math.min(1060, H - 44 - alto - 90 - AY));
    c.fillStyle = '#EAF4F1'; c.fillRect(0, 0, W, H);
    c.fillStyle = 'rgba(0,156,136,.10)'; c.beginPath(); c.arc(W - 40, H - 120, 260, 0, Math.PI * 2); c.fill();
    c.save(); c.beginPath(); c.roundRect(AX, AY, AW, AH, [AW / 2, AW / 2, 36, 36]); c.clip(); cubrir(AX, AY, AW, AH, 0.05); c.restore();
    const lw = (logo?.naturalWidth || 300) * 50 / (logo?.naturalHeight || 58) + 52; logoPastilla((W - lw) / 2, AY + AH - 40, 50, VERDE);
    bloque(AY + AH + 74);
  }
}
