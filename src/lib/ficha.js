// Ficha de la carrera para WhatsApp (1080×1620), compuesta en el navegador al momento de enviar:
// foto base de la carrera (sin textos) + logo oficial (archivo SVG sin modificar) + datos y valores vigentes
// de la plataforma, con los descuentos que aplique el ejecutivo. Si cambian los valores, la base se mantiene.
// Diseño revisado por eduardo (referencia: scripts/componer-imagen.py).
import { INSTITUCIONES, pesos } from './formato.js';
import { calcular } from './propuesta.js';
import { duracionTexto } from './plantillas.js';

const VERDE = '#004F45', OSCURO = '#00362F', ACENTO = '#008272', CORAL = '#F26549', BLANCO = '#FFFFFF';
const W = 1080, H = 1620, M = 64;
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
    nota = `*Valor aproximado. Valores ${valor.anio ?? 2027} referenciales${online ? ' de la Sede Online' : ''}, sujetos a confirmación.${conDesc ? '' : ' Pregúntame por los descuentos y beneficios vigentes para tu caso.'}`;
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
  await Promise.all(['700 100px Oswald', '600 42px Oswald', '700 38px "Roboto Condensed"', '400 34px Roboto', '700 34px Roboto']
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
  const f = (peso, size, fam) => { c.font = `${peso} ${size}px ${fam}`; };
  const OSW = 'Oswald, "Arial Narrow", sans-serif', RC = '"Roboto Condensed", "Arial Narrow", sans-serif', RO = 'Roboto, Arial, sans-serif';
  const envolver = (t, maxw) => {
    const out = []; let cur = '';
    for (const w of t.split(/\s+/)) { const p = (cur + ' ' + w).trim(); if (c.measureText(p).width <= maxw || !cur) cur = p; else { out.push(cur); cur = w; } }
    out.push(cur); return out;
  };
  const ajustar = (t, peso, size, fam, maxw, maxl) => {
    for (;;) { f(peso, size, fam); const l = envolver(t, maxw); if (l.length <= maxl || size < 30) return { l, size }; size -= 4; }
  };

  c.fillStyle = BLANCO; c.fillRect(0, 0, W, H);
  // 1. Foto, recortada desde arriba, con degradado verde abajo
  const FY0 = 110, BH = 290;
  const altoBlanco = 40 + 44 + Math.round(50 * 1.15) * 2 + 14 + 50 * d.datos.length + (d.valores.length ? 14 + 64 + 56 * d.valores.length + 20 : 0) + 30;
  const FY1 = Math.max(700, H - BH - altoBlanco);
  const esc = Math.max(W / foto.naturalWidth, (FY1 - FY0) / foto.naturalHeight);
  const fw = foto.naturalWidth * esc;
  c.save(); c.beginPath(); c.rect(0, FY0, W, FY1 - FY0); c.clip();
  c.drawImage(foto, (W - fw) / 2, FY0, fw, foto.naturalHeight * esc);
  const g = c.createLinearGradient(0, FY0, 0, FY1);
  g.addColorStop(0, 'rgba(0,79,69,0)'); g.addColorStop(0.38, 'rgba(0,79,69,0)'); g.addColorStop(1, 'rgba(0,79,69,1)');
  c.fillStyle = g; c.fillRect(0, FY0, W, FY1 - FY0); c.restore();

  // 2. Banda superior con el logo oficial (archivo SVG sin modificar)
  c.fillStyle = VERDE; c.fillRect(0, 0, W, FY0);
  const lh = 62, lw = (logo.naturalWidth || 300) * lh / (logo.naturalHeight || 62);
  c.drawImage(logo, (W - lw) / 2, (FY0 - lh) / 2, lw, lh);

  // 3. Portada: etiqueta, nombre e institución (de abajo hacia arriba)
  c.fillStyle = BLANCO;
  let y = FY1 - 48 - 44;
  f(500, 38, RC); c.fillText(d.institucion, M, y);
  const tl = ajustar(d.nombre.toUpperCase(), 700, 100, OSW, W - 2 * M, 2);
  const lhT = Math.round(tl.size * 1.08); y -= 14 + lhT * tl.l.length;
  tl.l.forEach((l, i) => c.fillText(l, M, y + i * lhT));
  if (d.etiqueta) {
    f(700, 30, RC); const tw = c.measureText(d.etiqueta).width;
    y -= 66; c.fillStyle = CORAL; c.beginPath(); c.roundRect(M, y, tw + 40, 50, 25); c.fill();
    c.fillStyle = BLANCO; c.fillText(d.etiqueta, M + 20, y + 9);
  }

  // 4. Sección blanca: título, datos y valores
  y = FY1 + 40;
  f(700, 30, RC); c.fillStyle = CORAL; c.fillText('TU TÍTULO', M, y); y += 44;
  const tt = ajustar(d.titulo, 700, 50, RC, W - 2 * M, 2);
  c.fillStyle = VERDE; for (const l of tt.l) { c.fillText(l, M, y); y += Math.round(tt.size * 1.15); }
  y += 14;
  for (const [k, v] of d.datos) {
    c.fillStyle = ACENTO; c.beginPath(); c.arc(M + 7, y + 19, 7, 0, Math.PI * 2); c.fill();
    c.fillStyle = VERDE; f(700, 34, RO); c.fillText(`${k}: `, M + 30, y);
    const kw = c.measureText(`${k}: `).width; f(400, 34, RO); c.fillText(v, M + 30 + kw, y); y += 50;
  }
  if (d.valores.length) {
    y += 14; const bh = 64 + 56 * d.valores.length + 12;
    c.fillStyle = '#E5F2EF'; c.beginPath(); c.roundRect(M - 16, y, W - 2 * M + 32, bh, 22); c.fill();
    f(700, 30, RC); c.fillStyle = ACENTO; c.fillText(d.tituloValores, M + 8, y + 18);
    let yy = y + 64;
    for (const [k, v, antes] of d.valores) {
      c.fillStyle = VERDE; f(400, 32, RO); c.fillText(k, M + 8, yy + 6);
      f(600, 42, OSW); const vw = c.measureText(v).width; c.fillText(v, W - M - 8 - vw, yy - 2);
      if (antes) {
        f(400, 28, RO); const aw = c.measureText(antes).width, ax = W - M - 8 - vw - 20 - aw;
        c.fillStyle = '#7A8A86'; c.fillText(antes, ax, yy + 8); c.fillRect(ax, yy + 24, aw, 2);
      }
      yy += 56;
    }
  }

  // 5. Banda inferior: llamado a la acción y nota
  const B0 = H - BH;
  c.fillStyle = OSCURO; c.fillRect(0, B0, W, BH);
  f(700, 86, OSW); c.fillStyle = BLANCO; let t = 'ADMISIÓN 2027'; c.fillText(t, (W - c.measureText(t).width) / 2, B0 + 22);
  f(700, 38, RC); t = 'RESPÓNDEME Y TE ASESORO'; const tw = c.measureText(t).width;
  const bx = (W - tw - 80) / 2, by = B0 + 132;
  c.fillStyle = CORAL; c.beginPath(); c.roundRect(bx, by, tw + 80, 72, 36); c.fill();
  c.fillStyle = BLANCO; c.fillText(t, bx + 40, by + 14);
  if (d.nota) {
    f(400, 22, RO); c.fillStyle = '#CFE5E0';
    envolver(d.nota, W - 2 * M).forEach((l, i) => c.fillText(l, (W - c.measureText(l).width) / 2, by + 90 + i * 28));
  }
  return new Promise((ok, mal) => cv.toBlob((b) => (b ? ok(b) : mal(new Error('No se pudo crear la imagen'))), 'image/png'));
}

export async function blobABase64(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
