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

export async function componerBannerCorreo({ carrera, genero = null, base = '', modo = '' } = {}) {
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
  c.fillStyle = VERDE; c.fillRect(0, 0, W, H);
  // Foto a la derecha (60 % del ancho), recortada para cubrir sin deformar y centrada en el rostro (tercio superior).
  if (foto) {
    const x0 = W * 0.4, ancho = W - x0;
    const e = Math.max(ancho / foto.width, H / foto.height);
    const fw = foto.width * e, fh = foto.height * e;
    c.drawImage(foto, x0 + (ancho - fw) / 2, Math.min(0, (H - fh) * 0.3), fw, fh);
  }
  // Degradado corto que solo funde el borde de la foto con el panel (23-12-2026: antes era ancho y tapaba las caras).
  const g = c.createLinearGradient(W * 0.4, 0, W * 0.47, 0);
  g.addColorStop(0, VERDE); g.addColorStop(1, 'rgba(0,79,69,0)');
  c.fillStyle = g; c.fillRect(W * 0.4, 0, W * 0.07, H);
  c.fillStyle = VERDE; c.fillRect(0, 0, W * 0.4 + 1, H);
  c.fillStyle = CORAL; c.fillRect(0, H - 10, W, 10);

  const OSW = 'Oswald, "Arial Narrow", sans-serif', RC = '"Roboto Condensed", "Arial Narrow", sans-serif';
  const X = 64, maxW = W * 0.4 - 90;
  c.textBaseline = 'top';
  // Etiqueta: modalidad o campaña.
  const etiqueta = carrera ? (online ? 'CARRERA ONLINE' : 'ADMISIÓN 2027') : 'ADMISIÓN 2027';
  c.font = `700 22px ${RC}`;
  const ew = c.measureText(etiqueta).width + [...etiqueta].length * 2.5;
  c.fillStyle = CORAL; c.beginPath(); c.roundRect(X, 70, ew + 32, 40, 20); c.fill();
  c.fillStyle = '#fff'; let x = X + 16; for (const ch of etiqueta) { c.fillText(ch, x, 79); x += c.measureText(ch).width + 2.5; }
  // Título en hasta 3 líneas, reduciendo el tamaño si hace falta.
  const titulo = (nombre || 'Tu futuro profesional').toUpperCase();
  const envolver = (font) => { c.font = font; const out = []; let cur = ''; for (const w of titulo.split(/\s+/)) { const p = `${cur} ${w}`.trim(); if (c.measureText(p).width <= maxW || !cur) cur = p; else { out.push(cur); cur = w; } } out.push(cur); return out; };
  let t = 72, lineas = envolver(`700 ${t}px ${OSW}`);
  while ((lineas.length > 3 || lineas.some((l) => c.measureText(l).width > maxW)) && t > 40) { t -= 6; lineas = envolver(`700 ${t}px ${OSW}`); }
  let y = 136;
  c.fillStyle = '#fff'; c.font = `700 ${t}px ${OSW}`;
  for (const l of lineas) { c.fillText(l, X, y); y += Math.round(t * 1.12); }
  c.font = `400 26px ${RC}`; c.fillStyle = '#B9DCD5';
  c.fillText(carrera ? (INSTITUCIONES[carrera.institucion] ?? carrera.institucion ?? 'Santo Tomás') : 'Santo Tomás', X, Math.min(y + 12, H - 56));
  return new Promise((res) => cv.toBlob(res, 'image/jpeg', 0.82));
}
