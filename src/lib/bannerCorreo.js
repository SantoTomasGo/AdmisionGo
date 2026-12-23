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
const BANNER_POR_ESTILO = { clasico: 'mitad', tarjeta: 'mitad', destacado: 'diagonal', boletin: 'diagonal', carta: 'partido', minimal: 'partido', elegante: 'partido', academico: 'partido' };
export const bannerDeEstilo = (estilo) => BANNER_POR_ESTILO[estilo] ?? 'mitad';

export async function componerBannerCorreo({ carrera, genero = null, base = '', modo = '', estilo = '' } = {}) {
  const tipo = bannerDeEstilo(estilo);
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
