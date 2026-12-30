// PDF de la solicitud de continuidad para elevarla (Eduardo, 30-12-2026). Hoja A4 dibujada en canvas con el logo
// oficial sin modificar, como la cotización. Solo muestra lo que el ejecutivo completó.
import { pdfDesdeJpeg } from './cotizacionPdf.js';
import { camposSolicitud, documentosContinuidad, necesitaExperiencia } from './continuidad.js';

const VERDE = '#004F45', ACENTO = '#008272', CORAL = '#F26549', GRIS = '#5C666F', LINEA = '#DCE6DD', TEXTO = '#1F2A28';
const W = 1240, H = 1754, M = 96;
const OSW = 'Oswald, "Roboto Condensed", Arial, sans-serif';
const ROB = 'Roboto, Arial, sans-serif';

async function imagen(url) {
  const r = await fetch(url, { cache: 'no-cache' });
  if (!r.ok) throw new Error(`No se encontró ${url}`);
  const u = URL.createObjectURL(await r.blob());
  try { const img = new Image(); img.src = u; await img.decode(); return img; } finally { setTimeout(() => URL.revokeObjectURL(u), 1000); }
}
function lineas(c, texto, ancho) {
  const out = []; let l = '';
  for (const p of String(texto || '').split(/\s+/)) {
    const prueba = l ? `${l} ${p}` : p;
    if (c.measureText(prueba).width > ancho && l) { out.push(l); l = p; } else l = prueba;
  }
  if (l) out.push(l);
  return out;
}

export async function pdfSolicitudContinuidad(d = {}, { recibidos = {}, ahora = new Date() } = {}) {
  if (document.fonts) await Promise.all(['700 52px Oswald', '500 30px Oswald', '400 26px Roboto', '700 26px Roboto'].map((f) => document.fonts.load(f).catch(() => null)));
  const logo = await imagen('logos/logo-st-horizontal.svg').catch(() => null);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d');
  c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, W, H);
  c.fillStyle = VERDE; c.fillRect(0, 0, W, 170);
  c.fillStyle = CORAL; c.fillRect(0, 170, W, 8);
  if (logo) { const lh = 74, lw = (logo.naturalWidth || 300) * lh / (logo.naturalHeight || 74); c.drawImage(logo, M, (170 - lh) / 2, lw, lh); }
  c.fillStyle = '#FFFFFF'; c.textAlign = 'right'; c.textBaseline = 'middle';
  c.font = `500 30px ${OSW}`; c.fillText('ADMISIÓN SEDE ONLINE', W - M, 70);
  c.font = `400 24px ${ROB}`; c.fillText(ahora.toLocaleDateString('es-CL', { day: 'numeric', month: 'long', year: 'numeric' }), W - M, 112);
  c.textAlign = 'left'; c.textBaseline = 'alphabetic';

  let y = 270;
  c.fillStyle = VERDE; c.font = `700 52px ${OSW}`; c.fillText('SOLICITUD DE CONTINUIDAD DE ESTUDIOS', M, y); y += 50;
  c.fillStyle = GRIS; c.font = `400 26px ${ROB}`; c.fillText('Ingreso vía continuidad de estudios · Tipo de postulante: Continuidad', M, y); y += 60;

  const campos = camposSolicitud(d, { recibidos, ahora }).filter(([k]) => !['Documentos', 'Documentos pendientes', 'Experiencia laboral', 'Tipo de Postulante'].includes(k));
  const colV = M + 380, anchoV = W - M - colV;
  for (const [k, v] of campos) {
    c.font = `700 26px ${ROB}`;
    const ls = lineas(c, v || '—', anchoV);
    c.font = `400 26px ${ROB}`;
    c.fillStyle = GRIS; c.fillText(k, M, y);
    c.fillStyle = TEXTO; c.font = `700 26px ${ROB}`;
    ls.forEach((l, i) => c.fillText(l, colV, y + i * 34));
    y += Math.max(1, ls.length) * 34 + 14;
    c.strokeStyle = LINEA; c.lineWidth = 2; c.beginPath(); c.moveTo(M, y - 30); c.lineTo(W - M, y - 30); c.stroke();
    y += 8;
  }

  y += 30;
  c.fillStyle = ACENTO; c.font = `500 30px ${OSW}`; c.fillText('DOCUMENTOS', M, y); y += 46;
  for (const x of documentosContinuidad({ experiencia: necesitaExperiencia(d.fechaTitulo, ahora) })) {
    const ok = !!recibidos[x.id];
    c.fillStyle = ok ? ACENTO : CORAL; c.fillRect(M, y - 24, 28, 28);
    c.fillStyle = '#FFFFFF'; c.font = `700 22px ${ROB}`; c.fillText(ok ? '✓' : '!', M + 7, y - 3);
    c.fillStyle = TEXTO; c.font = `400 26px ${ROB}`;
    const ld = lineas(c, `${x.cliente}${ok ? '' : ' (pendiente)'}`, W - 2 * M - 46);
    ld.forEach((l, i) => c.fillText(l, M + 46, y + i * 34));
    y += 44 + (ld.length - 1) * 34;
  }
  if (necesitaExperiencia(d.fechaTitulo, ahora)) {
    y += 20;
    c.fillStyle = '#FFF4F1'; c.fillRect(M, y - 34, W - 2 * M, 110);
    c.fillStyle = CORAL; c.fillRect(M, y - 34, 8, 110);
    c.fillStyle = TEXTO; c.font = `400 25px ${ROB}`;
    lineas(c, 'Titulado(a) hace más de 5 años: acredita más de 1 año de experiencia laboral en el área con contrato de trabajo o liquidaciones de sueldo y certificado de cotizaciones de AFP.', W - 2 * M - 40).forEach((l, i) => c.fillText(l, M + 28, y + i * 34));
  }

  c.fillStyle = GRIS; c.font = `400 22px ${ROB}`;
  c.fillText(`Asesor: ${d.asesor || ''} · Santo Tomás Sede Online`, M, H - 60);
  const jpg = await new Promise((ok, mal) => cv.toBlob((b) => (b ? ok(b) : mal(new Error('No se pudo crear la imagen'))), 'image/jpeg', 0.9));
  return pdfDesdeJpeg(new Uint8Array(await jpg.arrayBuffer()), W, H);
}
