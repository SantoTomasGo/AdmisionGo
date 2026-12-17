// Ficha de la carrera para WhatsApp (1080×1620), compuesta en el navegador al momento de enviar:
// foto base de la carrera (sin textos) + logo oficial (archivo SVG sin modificar) + datos y valores vigentes
// de la plataforma, con los descuentos que aplique el ejecutivo. Si cambian los valores, la base se mantiene.
// Plantilla «B · blanco editorial» elegida por eduardo (referencia: scripts/disenos-ficha.py, función B).
import { INSTITUCIONES, pesos } from './formato.js';
import { calcular } from './propuesta.js';
import { duracionTexto } from './plantillas.js';

const VERDE = '#004F45', OSCURO = '#00362F', ACENTO = '#008272', CORAL = '#F26549', BLANCO = '#FFFFFF';
const W = 1080, H = 1620, M = 72;
export const INICIO_ONLINE_2027 = '15 de marzo de 2027'; // condición Sede Online 2027 (fuente secundaria MÍMIR)

export const rutaBase = (carrera) => (carrera?.id ? `imagenes/base/${carrera.id}.jpg` : null);
export const RUTA_LOGO = 'logos/logo-st-horizontal.svg';

// Datos de la ficha (sin dibujar): sirve para pruebas y para revisar qué se va a mostrar.
export function datosFicha({ carrera, valor, condiciones = {} }) {
  const online = (carrera.modalidades ?? []).some((m) => /online/i.test(m));
  const continuidad = Boolean(carrera.continuidad_estudios) || /continuidad/i.test(carrera.nombre);
  const nombre = carrera.nombre.replace(/\s*[–-]\s*(Carrera Online|Continuidad.*)$/i, '').trim();
  const jornadas = (carrera.jornadas ?? []).filter((j) => j && !/online|distancia/i.test(j));
  const datos = [
    ['Duración', duracionTexto(carrera)],
    ['Modalidad', online ? 'Online' : (carrera.modalidades ?? []).join(' y ')],
    ['Jornada', jornadas.join(' y ')],
    online && valor && ['Inicio de clases', INICIO_ONLINE_2027],
  ].filter((x) => x && x[1]);
  let valores = [], tituloValores = null, nota = null;
  const k = valor ? calcular(valor, condiciones) : null;
  if (k && k.arancel != null) {
    const conDesc = Boolean(k.da || k.dm);
    valores = [
      ['Matrícula', pesos(k.matriculaFinal), k.dm ? pesos(k.matricula) : null],
      ['Arancel anual', pesos(k.arancelFinal), k.da ? pesos(k.arancel) : null],
      k.cuota && [`${k.cuotas} cuotas de`, `${pesos(k.cuota)}*`, null],
    ].filter(Boolean);
    tituloValores = conDesc ? `VALORES ${valor.anio ?? 2027} · CON TU DESCUENTO` : `VALORES ${valor.anio ?? 2027} · SIN DESCUENTO`;
    nota = `*Valor aproximado. Valores ${valor.anio ?? 2027} ${conDesc ? 'con el descuento indicado' : 'sin descuento'}, referenciales${online ? ' de la Sede Online' : ''}, sujetos a confirmación.${conDesc ? '' : ' Pregúntame por los descuentos y beneficios vigentes para tu caso.'}`;
  }
  const etiqueta = [online ? 'CARRERA ONLINE' : null, continuidad ? 'PLAN CONTINUIDAD DE ESTUDIOS' : null].filter(Boolean).join(' · ') || 'ADMISIÓN 2027';
  return { nombre, institucion: INSTITUCIONES[carrera.institucion] ?? carrera.institucion, etiqueta, titulo: carrera.titulo || nombre, datos, valores, tituloValores, nota };
}

async function cargarImagen(url) {
  const r = await fetch(url, { cache: 'no-cache' });
  if (!r.ok) throw new Error(`No se encontró ${url}`);
  const blob = await r.blob();
  const u = URL.createObjectURL(blob); // mismo origen: el canvas se puede exportar
  try {
    const img = new Image();
    img.src = u;
    await img.decode();
    return img;
  } finally { setTimeout(() => URL.revokeObjectURL(u), 1000); }
}

async function fuentes() {
  if (!document.fonts) return;
  await Promise.all(['700 100px Oswald', '500 54px Oswald', '700 23px "Roboto Condensed"', '400 34px "Roboto Condensed"', '400 30px Roboto', '500 30px Roboto']
    .map((f) => document.fonts.load(f).catch(() => null)));
}

// base: URL absoluta o relativa de la plataforma. Devuelve un Blob PNG.
export async function componerFicha({ carrera, valor, condiciones, base }) {
  const d = datosFicha({ carrera, valor, condiciones });
  const raiz = base ?? '';
  const [foto, logo] = await Promise.all([cargarImagen(raiz + rutaBase(carrera)), cargarImagen(raiz + RUTA_LOGO), fuentes()]);
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const c = cv.getContext('2d');
  c.textBaseline = 'top';
  // Plantilla oficial «B · blanco editorial» elegida por eduardo (17-12): 5 estilos de letra.
  const OSW = 'Oswald, "Arial Narrow", sans-serif', RC = '"Roboto Condensed", "Arial Narrow", sans-serif', RO = 'Roboto, Arial, sans-serif';
  const TIT = `700 100px ${OSW}`, SUB = `400 34px ${RC}`, TXT = `400 30px ${RO}`, TXTB = `500 30px ${RO}`, NUM = `500 54px ${OSW}`, LAB = `700 23px ${RC}`, NOTA = `400 21px ${RO}`;
  const esp = (x, y, t, font, color, track = 2.5) => { c.font = font; c.fillStyle = color; for (const ch of t) { c.fillText(ch, x, y); x += c.measureText(ch).width + track; } return x; };
  const espLen = (t, font, track = 2.5) => { c.font = font; return [...t].reduce((a, ch) => a + c.measureText(ch).width + track, 0) - track; };
  const envolver = (t, font, maxw) => {
    c.font = font; const out = []; let cur = '';
    for (const w of t.split(/\s+/)) { const p = (cur + ' ' + w).trim(); if (c.measureText(p).width <= maxw || !cur) cur = p; else { out.push(cur); cur = w; } }
    out.push(cur); return out;
  };
  const CLARO = '#B9DCD5', SUAVE = '#9FCFC6', GRISV = '#6B8F89';

  c.fillStyle = BLANCO; c.fillRect(0, 0, W, H);
  // Foto base: escalada a 1080 de ancho, recortada desde y=150, entre 118 y 660
  const FH = 660, e = W / foto.naturalWidth;
  c.save(); c.beginPath(); c.rect(0, 118, W, FH - 118); c.clip();
  c.drawImage(foto, 0, 118 - 150, W, foto.naturalHeight * e); c.restore();
  // Banda con logo oficial a la izquierda y «ADMISIÓN 2027» a la derecha
  c.fillStyle = VERDE; c.fillRect(0, 0, W, 118);
  const lh = 58, lw = (logo.naturalWidth || 300) * lh / (logo.naturalHeight || 58);
  c.drawImage(logo, M, (118 - lh) / 2, lw, lh);
  esp(W - M - espLen('ADMISIÓN 2027', LAB, 3), (118 - 28) / 2, 'ADMISIÓN 2027', LAB, CLARO, 3);
  // Etiqueta coral sobre la foto, abajo a la izquierda
  const tw = espLen(d.etiqueta, LAB, 3);
  c.fillStyle = CORAL; c.fillRect(0, FH - 62, M + tw + 36, 62); esp(M, FH - 46, d.etiqueta, LAB, BLANCO, 3);
  // Nombre de la carrera e institución
  let y = FH + 40;
  let tit = TIT, paso = 122, lineas = envolver(d.nombre.toUpperCase(), tit, W - 2 * M);
  for (let t = 92; lineas.length > 2 && t >= 64; t -= 8) { tit = `700 ${t}px ${OSW}`; paso = Math.round(t * 1.22); lineas = envolver(d.nombre.toUpperCase(), tit, W - 2 * M); }
  c.font = tit; c.fillStyle = VERDE; for (const l of lineas) { c.fillText(l, M, y); y += paso; }
  y += 26 + 4;
  c.font = SUB; c.fillStyle = ACENTO; c.fillText(d.institucion, M, y); y += 66;
  // Título, duración e inicio
  for (const [k, v] of [['Título', d.titulo], ...d.datos.filter(([k2]) => k2 !== 'Modalidad')]) {
    c.font = TXT; c.fillStyle = GRISV; c.fillText(k, M, y);
    c.font = TXTB; c.fillStyle = VERDE;
    const ls = envolver(v, TXTB, W - 2 * M - 230);
    ls.forEach((l, i) => c.fillText(l, M + 230, y + i * 38)); y += 46 + (ls.length - 1) * 38;
  }
  y += 28;
  // Tarjeta de valores
  if (d.valores.length) {
    c.fillStyle = VERDE; c.beginPath(); c.roundRect(M - 24, y, W - 2 * M + 48, 184, 24); c.fill();
    esp(M + 4, y + 20, d.tituloValores, LAB, CLARO, 2);
    const x0 = M + 4, w = W - 2 * M - 8, yv = y + 64;
    const pesosCol = d.valores.length === 3 ? [0.3, 0.4, 0.3] : d.valores.map(() => 1 / d.valores.length);
    const inicioCol = pesosCol.map((_, i) => x0 + w * pesosCol.slice(0, i).reduce((a, b) => a + b, 0));
    d.valores.forEach(([k, v, antes], i) => {
      const cx = inicioCol[i] + (i === 0 ? 0 : 28);
      if (i) { c.fillStyle = ACENTO; c.fillRect(inicioCol[i] - 1, yv + 4, 2, 92); }
      const fin = esp(cx, yv, k.toUpperCase().replace(' DE', ''), LAB, SUAVE, 1.5);
      if (antes) { c.font = `400 21px ${RO}`; c.fillStyle = SUAVE; const aw = c.measureText(antes).width; c.fillText(antes, fin + 10, yv + 2); c.fillRect(fin + 10, yv + 13, aw, 2); }
      c.font = NUM; c.fillStyle = BLANCO; c.fillText(v, cx, yv + 34);
    });
  }
  // Franja inferior: botón y nota
  const B0 = H - 176;
  c.fillStyle = OSCURO; c.fillRect(0, B0, W, 176);
  const tb = 'RESPÓNDEME Y TE ASESORO', fb = `700 34px ${RC}`, twb = espLen(tb, fb, 2), bx = (W - twb - 96) / 2;
  c.fillStyle = CORAL; c.beginPath(); c.roundRect(bx, B0 + 22, twb + 96, 80, 40); c.fill();
  esp(bx + 48, B0 + 22 + 19, tb, fb, BLANCO, 2);
  if (d.nota) {
    c.font = NOTA; c.fillStyle = SUAVE;
    envolver(d.nota, NOTA, W - 2 * M).forEach((l, i) => { c.font = NOTA; c.fillText(l, (W - c.measureText(l).width) / 2, B0 + 110 + i * 30); });
  }
  return new Promise((ok, mal) => cv.toBlob((b) => (b ? ok(b) : mal(new Error('No se pudo crear la imagen'))), 'image/png'));
}

export async function blobABase64(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
