// Banner superior del correo (600×220, dibujado al doble para pantallas nítidas).
// Cambia según la carrera: su foto base; si no tiene, la foto de su área (banners/contexto/<area>.jpg);
// si tampoco existe, solo el fondo verde institucional (nunca una imagen ajena).
// Solo muestra datos que ya existen en la plataforma: nombre, institución y modalidad.
import { INSTITUCIONES } from './formato.js';
import { rutaBase, fichaGeneral } from './ficha.js';
import { contextoCarrera, rutaContexto } from './contexto.js';

const VERDE = '#004F45', CORAL = '#F26549';
const W = 1200, H = 440;

export { contextoCarrera } from './contexto.js';

async function cargarImagen(url) {
  const r = await fetch(url, { cache: 'no-cache' });
  if (!r.ok) throw new Error(`No se encontró ${url}`);
  const bmp = await createImageBitmap(await r.blob());
  return bmp;
}

// Tres cortes limpios diseñados en Figma (23-12-2026): ninguno funde la foto con degradado.
//  ventana  → foto en tarjeta redondeada sobre el verde.
//  diagonal → corte recto en diagonal con filo coral.
//  partido  → panel blanco editorial, foto con borde recto y barra coral.
// 23-12-2026 (Eduardo): + Región, Experiencia y Etiquetas, con la misma gráfica que las fichas de WhatsApp
// (campaña Admisión 2027: fondo greige, título condensado, persona en B/N, bordes rectos, paleta Santo Tomás).
const BANNER_POR_ESTILO = { clasico: 'region', tarjeta: 'experiencia', boletin: 'etiquetas', destacado: 'diagonal', carta: 'partido', minimal: 'mitad-blanca', elegante: 'partido', academico: 'mitad' };
export const bannerDeEstilo = (estilo) => BANNER_POR_ESTILO[estilo] ?? 'region';
// Banner elegido a mano por el ejecutivo (independiente del diseño del correo). 'auto' = según el diseño.
export const BANNERS = [['auto', 'Según diseño'], ['region', 'Región'], ['experiencia', 'Experiencia'], ['etiquetas', 'Etiquetas'],
  ['mitad', 'Mitad verde'], ['mitad-blanca', 'Mitad blanca'], ['diagonal', 'Diagonal'], ['partido', 'Partido'], ['tipografico', 'Solo letras']];

const GREIGE = '#D8D7CC', TINTA = '#262626', MENTA = '#009C88', OSCURO = '#00362F';

export async function componerBannerCorreo({ carrera, genero = null, base = '', modo = '', estilo = '', banner = 'auto' } = {}) {
  let tipo = banner && banner !== 'auto' && BANNERS.some(([id]) => id === banner) ? banner : bannerDeEstilo(estilo);
  // Sin carrera elegida se usa la foto general (con su versión mujer), igual que la ficha de WhatsApp:
  // así el selector Ella / Él / Neutro también cambia el banner del correo.
  const general = carrera ? null : fichaGeneral(modo);
  const online = (carrera?.modalidades ?? []).some((m) => /online/i.test(m));
  const nombre = (carrera?.nombre ?? '').replace(/\s*[–-]\s*(Carrera Online|Continuidad.*)$/i, '').trim();
  const contexto = contextoCarrera(nombre);
  // Foto: la propia de la carrera; si no tiene, la de su área; si no hay, solo el fondo verde.
  const foto = await (carrera ? cargarImagen(base + rutaBase(carrera, genero)) : Promise.reject())
    .catch(() => (carrera ? cargarImagen(base + rutaBase(carrera)) : Promise.reject()))
    .catch(() => (general ? cargarImagen(base + rutaBase(general, genero)) : Promise.reject()))
    .catch(() => (general ? cargarImagen(base + rutaBase(general)) : Promise.reject()))
    .catch(() => cargarImagen(base + rutaContexto(contexto)))
    .catch(() => null);
  // Región, Experiencia y Etiquetas viven de la foto: sin foto se usa «Solo letras», que está pensado para eso.
  if (!foto && ['region', 'experiencia', 'etiquetas'].includes(tipo)) tipo = 'tipografico';
  if (document.fonts) await Promise.all(['700 64px Oswald', '700 22px "Roboto Condensed"', '400 26px "Roboto Condensed"'].map((f) => document.fonts.load(f).catch(() => null)));

  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d');
  const blanco = tipo === 'partido' || tipo === 'mitad-blanca';
  // Foto que cubre la zona sin deformarse, centrada en el rostro (tercio superior).
  const cubrir = (x, y, w, h) => {
    if (!foto) { c.fillStyle = VERDE; c.fillRect(x, y, w, h); return; }
    const e = Math.max(w / foto.width, h / foto.height), fw = foto.width * e, fh = foto.height * e;
    c.drawImage(foto, x + (w - fw) / 2, y + Math.min(0, (h - fh) * 0.12), fw, fh); // 0.12: deja aire sobre la cabeza (antes 0.3 cortaba la frente)
  };
  c.fillStyle = blanco ? '#FFFFFF' : VERDE; c.fillRect(0, 0, W, H);
  const OSW_ = 'Oswald, "Arial Narrow", sans-serif', RC_ = '"Roboto Condensed", "Arial Narrow", sans-serif';
  const institucion = carrera ? (INSTITUCIONES[carrera.institucion] ?? carrera.institucion ?? 'Santo Tomás') : '';
  const etiq = carrera && online ? 'CARRERA ONLINE' : 'ADMISIÓN 2027';
  const tituloTxt = (nombre || general?.nombre || 'Estudia en Santo Tomás').toUpperCase();
  c.textBaseline = 'top';
  // Título en hasta `max` líneas dentro de `ancho`, bajando el tamaño si hace falta.
  const partir = (ancho, desde, hasta, max) => {
    for (let t = desde; ; t -= 4) {
      c.font = `700 ${t}px ${OSW_}`; const ls = []; let cur = '';
      for (const w of tituloTxt.split(/\s+/)) { const p = `${cur} ${w}`.trim(); if (c.measureText(p).width <= ancho || !cur) cur = p; else { ls.push(cur); cur = w; } }
      ls.push(cur);
      if ((ls.length <= max && ls.every((l) => c.measureText(l).width <= ancho)) || t <= hasta) return { t, ls: ls.slice(0, max) };
    }
  };
  const espaciado = (txt, x, y, font, color, tr = 2.5) => { c.font = font; c.fillStyle = color; for (const ch of txt) { c.fillText(ch, x, y); x += c.measureText(ch).width + tr; } return x; };
  const gris = (x, y, w, h) => { c.save(); c.globalCompositeOperation = 'saturation'; c.fillStyle = '#808080'; c.fillRect(x, y, w, h); c.restore(); };
  if (tipo === 'region') {
    // Fondo greige; foto B/N con un solo corte diagonal y borde turquesa desplazado detrás.
    c.fillStyle = GREIGE; c.fillRect(0, 0, W, H);
    const x0 = 720, y0 = 46, CUT = 96, D = 20;
    const forma = (dx, dy) => { c.beginPath(); c.moveTo(x0 + dx, y0 + CUT + dy); c.lineTo(x0 + CUT + dx, y0 + dy); c.lineTo(W, y0 + dy); c.lineTo(W, H); c.lineTo(x0 + dx, H); c.closePath(); };
    c.fillStyle = MENTA; forma(-D, -D); c.fill();
    c.save(); forma(0, 0); c.clip(); cubrir(x0, y0, W - x0, H - y0); gris(x0, y0, W - x0, H - y0); c.restore();
    espaciado(etiq, 64, 62, `700 22px ${RC_}`, TINTA);
    const { t, ls } = partir(600, 64, 38, 3); let y = 104;
    ls.forEach((l, k) => { c.font = `700 ${t}px ${OSW_}`; c.fillStyle = k === ls.length - 1 && ls.length > 1 ? MENTA : TINTA; c.fillText(l, 64, y); y += Math.round(t * 1.04); });
    if (institucion) c.fillStyle = MENTA, c.fillRect(64, y + 14, 6, 26), espaciado(institucion.toUpperCase(), 84, y + 16, `700 22px ${RC_}`, '#55544D', 1.5);
    c.font = `700 30px ${OSW_}`; const aw = c.measureText('ADMISIÓN').width; c.fillStyle = TINTA; c.fillText('ADMISIÓN', 64, H - 60); c.fillStyle = MENTA; c.fillText('27', 64 + aw + 4, H - 60);
    return new Promise((res) => cv.toBlob(res, 'image/jpeg', 0.84));
  }
  if (tipo === 'experiencia') {
    // Fondo greige, foto a color a la derecha y franja verde institucional con el título en blanco.
    c.fillStyle = GREIGE; c.fillRect(0, 0, W, H);
    cubrir(700, 0, W - 700, H);
    const { t, ls } = partir(600, 60, 36, 3); const lh = Math.round(t * 1.06), fh = ls.length * lh + 56, fy = Math.round((H - fh) / 2) + 10;
    c.fillStyle = VERDE; c.fillRect(0, fy, 740, fh);
    c.font = `700 22px ${RC_}`; const ew = c.measureText(etiq).width + etiq.length * 2.5;
    c.fillStyle = CORAL; c.fillRect(64 - 14, fy - 44, ew + 28, 44); espaciado(etiq, 64, fy - 34, `700 22px ${RC_}`, '#fff');
    c.font = `700 ${t}px ${OSW_}`; c.fillStyle = '#fff'; ls.forEach((l, k) => c.fillText(l, 64, fy + 28 + k * lh));
    if (institucion) espaciado(institucion.toUpperCase(), 64, fy + fh + 22, `700 22px ${RC_}`, TINTA, 1.5);
    c.fillStyle = VERDE; c.fillRect(0, H - 10, W, 10);
    return new Promise((res) => cv.toBlob(res, 'image/jpeg', 0.84));
  }
  if (tipo === 'etiquetas') {
    // Panel verde a la izquierda, foto a color a la derecha y cada línea del título sobre su barra oscura,
    // montada sobre el borde de la foto (como las piezas «Puedes más»).
    c.fillStyle = GREIGE; c.fillRect(0, 0, W, H);
    cubrir(480, 0, W - 480, H);
    const { t, ls } = partir(640, 56, 34, 3); const alto = Math.round(t * 1.34);
    let y = Math.max(70, Math.round((H - (ls.length * (alto + 8) + 110)) / 2) + 40);
    c.font = `700 22px ${RC_}`; const ew = c.measureText(etiq).width + etiq.length * 2.5;
    c.fillStyle = MENTA; c.fillRect(64 - 18, y - 52, ew + 36, 42); espaciado(etiq, 64, y - 42, `700 22px ${RC_}`, '#fff');
    for (const l of ls) {
      c.font = `700 ${t}px ${OSW_}`; const w = c.measureText(l).width; c.fillStyle = OSCURO; c.fillRect(64 - 18, y, w + 36, alto);
      c.fillStyle = '#fff'; c.textBaseline = 'alphabetic'; const m = c.measureText(l); c.fillText(l, 64, y + alto / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2); c.textBaseline = 'top';
      y += alto + 8;
    }
    if (institucion) { c.font = `500 24px ${RC_}`; const iw = c.measureText(institucion).width; c.fillStyle = VERDE; c.fillRect(64 - 18, y + 4, iw + 36, 44); c.fillStyle = '#fff'; c.fillText(institucion, 64, y + 14); }
    return new Promise((res) => cv.toBlob(res, 'image/jpeg', 0.84));
  }
  let maxW;
  if (tipo === 'ventana') {
    c.save(); c.beginPath(); c.roundRect(688, 36, 476, 368, 28); c.clip(); cubrir(688, 36, 476, 368); c.restore();
    c.fillStyle = CORAL; c.fillRect(0, H - 10, W, 10);
    maxW = 580;
  } else if (tipo === 'diagonal') {
    c.save(); c.beginPath(); c.moveTo(660, 0); c.lineTo(W, 0); c.lineTo(W, H); c.lineTo(560, H); c.closePath(); c.clip(); cubrir(560, 0, W - 560, H); c.restore();
    c.strokeStyle = CORAL; c.lineWidth = 10; c.beginPath(); c.moveTo(660, -5); c.lineTo(560, H + 5); c.stroke();
    maxW = 470;
  } else if (tipo === 'mitad' || tipo === 'mitad-blanca') {
    // Foto a ras, de borde a borde en la mitad derecha: sin marco, sin línea, sin degradado.
    cubrir(660, 0, W - 660, H);
    maxW = 540;
  } else if (tipo === 'tipografico') {
    // Sin foto: solo tipografía grande y una línea coral fina.
    maxW = 1000;
  } else {
    cubrir(720, 0, W - 720, H);
    c.fillStyle = CORAL; c.fillRect(708, 0, 12, H);
    c.fillStyle = VERDE; c.fillRect(0, 0, 12, H);
    maxW = 600;
  }

  const OSW = 'Oswald, "Arial Narrow", sans-serif', RC = '"Roboto Condensed", "Arial Narrow", sans-serif';
  const X = 64;
  c.textBaseline = 'top';
  // Etiqueta: modalidad o campaña.
  const etiqueta = carrera ? (online ? 'CARRERA ONLINE' : 'ADMISIÓN 2027') : 'ADMISIÓN 2027';
  c.font = `700 22px ${RC}`;
  const ew = c.measureText(etiqueta).width + [...etiqueta].length * 2.5;
  c.fillStyle = blanco ? VERDE : CORAL; c.beginPath(); c.roundRect(X, 64, ew + 32, 40, 20); c.fill();
  c.fillStyle = '#fff'; let x = X + 16; for (const ch of etiqueta) { c.fillText(ch, x, 73); x += c.measureText(ch).width + 2.5; }
  // Título en hasta 3 líneas, reduciendo el tamaño si hace falta.
  const titulo = (nombre || 'Tu futuro profesional').toUpperCase();
  const envolver = (font) => { c.font = font; const out = []; let cur = ''; for (const w of titulo.split(/\s+/)) { const p = `${cur} ${w}`.trim(); if (c.measureText(p).width <= maxW || !cur) cur = p; else { out.push(cur); cur = w; } } out.push(cur); return out; };
  let t = 56, lineas = envolver(`700 ${t}px ${OSW}`);
  while ((lineas.length > 3 || lineas.some((l) => c.measureText(l).width > maxW)) && t > 36) { t -= 4; lineas = envolver(`700 ${t}px ${OSW}`); }
  let y = 128;
  c.fillStyle = blanco ? '#00362F' : '#fff'; c.font = `700 ${t}px ${OSW}`;
  for (const l of lineas) { c.fillText(l, X, y); y += Math.round(t * 1.12); }
  if (tipo === 'mitad' || tipo === 'mitad-blanca' || tipo === 'tipografico') { c.fillStyle = CORAL; c.fillRect(X, y + 10, 90, 6); y += 26; }
  c.font = `400 26px ${RC}`; c.fillStyle = blanco ? '#008272' : '#B9DCD5';
  c.fillText(carrera ? (INSTITUCIONES[carrera.institucion] ?? carrera.institucion ?? 'Santo Tomás') : 'Santo Tomás', X, Math.min(y + 14, H - 60));
  return new Promise((res) => cv.toBlob(res, 'image/jpeg', 0.82));
}
