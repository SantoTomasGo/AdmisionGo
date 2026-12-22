// Banner superior del correo (600×220, dibujado al doble para pantallas nítidas).
// Cambia según el contexto de la carrera: usa la foto del área (banners/contexto/<area>.jpg) si existe;
// si no, la foto base de la carrera; si no, la foto institucional de respaldo.
// Solo muestra datos que ya existen en la plataforma: nombre, institución y modalidad.
import { INSTITUCIONES } from './formato.js';
import { rutaBase, RUTA_FOTO_RESPALDO } from './ficha.js';

const VERDE = '#004F45', OSCURO = '#00362F', CORAL = '#F26549';
const W = 1200, H = 440;

// Cuatro contextos de carrera. El orden importa: el primero que coincide gana.
export const CONTEXTOS = [
  ['salud', /enfermer|salud|kinesi|nutrici|odonto|fonoaudi|terapia|farmac|laboratorio|radiolog|param[eé]dic|podolog|obstetr|medic/i],
  ['tecnologia', /inform[aá]tic|program|ingenier|automatiz|electr[oó]n|el[eé]ctric|mec[aá]nic|miner|redes|ciberseg|datos|inteligencia artificial|construcci|industrial|telecom|computaci|software|log[ií]stic|prevenci[oó]n de riesgos/i],
  ['social', /educaci|p[aá]rvul|pedagog|trabajo social|psicolog|derecho|jur[ií]dic|social|deporte|entrenador|asistente de la educaci|criminal|seguridad p/i],
  ['negocios', /./],
];
export const contextoCarrera = (nombre = '') => CONTEXTOS.find(([, re]) => re.test(nombre))?.[0] ?? 'negocios';
export const rutaContexto = (contexto) => `banners/contexto/${contexto}.jpg`;

async function cargarImagen(url) {
  const r = await fetch(url, { cache: 'no-cache' });
  if (!r.ok) throw new Error(`No se encontró ${url}`);
  const bmp = await createImageBitmap(await r.blob());
  return bmp;
}

export async function componerBannerCorreo({ carrera, genero = null, base = '' } = {}) {
  const online = (carrera?.modalidades ?? []).some((m) => /online/i.test(m));
  const nombre = (carrera?.nombre ?? '').replace(/\s*[–-]\s*(Carrera Online|Continuidad.*)$/i, '').trim();
  const contexto = contextoCarrera(nombre);
  const foto = await cargarImagen(base + rutaContexto(contexto))
    .catch(() => (carrera ? cargarImagen(base + rutaBase(carrera, genero)) : Promise.reject()))
    .catch(() => (carrera ? cargarImagen(base + rutaBase(carrera)) : Promise.reject()))
    .catch(() => cargarImagen(base + RUTA_FOTO_RESPALDO))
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
  // Degradado verde que funde la foto con el panel de texto.
  const g = c.createLinearGradient(W * 0.36, 0, W * 0.72, 0);
  g.addColorStop(0, VERDE); g.addColorStop(0.55, 'rgba(0,79,69,.78)'); g.addColorStop(1, 'rgba(0,79,69,0)');
  c.fillStyle = g; c.fillRect(W * 0.36, 0, W * 0.4, H);
  c.fillStyle = VERDE; c.fillRect(0, 0, W * 0.36 + 1, H);
  c.fillStyle = CORAL; c.fillRect(0, H - 10, W, 10);

  const OSW = 'Oswald, "Arial Narrow", sans-serif', RC = '"Roboto Condensed", "Arial Narrow", sans-serif';
  const X = 64, maxW = W * 0.56;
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
  return new Promise((res) => cv.toBlob(res, 'image/jpeg', 0.88));
}
