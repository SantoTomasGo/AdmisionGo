// Cotización en PDF para adjuntar en WhatsApp (Eduardo, 25-12-2026): la ficha de imagen queda para el primer
// contacto; la cotización viaja como documento PDF con el mensaje como texto del adjunto.
// Se dibuja una hoja A4 en un canvas (colores, fuentes y logo oficial sin modificar) y se envuelve en un PDF
// mínimo con la imagen JPEG. Solo usa los datos ya calculados por el cotizador: nada inventado.
import { pesos, primerNombre, INSTITUCIONES, tituloMasculino } from './formato.js';
import { duracionTexto, requisitosMatricula } from './plantillas.js';
import { calcular, textoVigencia, ofertaCampana } from './propuesta.js';

const VERDE = '#004F45', OSCURO = '#00362F', ACENTO = '#008272', CORAL = '#F26549', GRIS = '#5C666F', LINEA = '#DCE6DD';
const W = 1240, H = 1754, M = 96; // A4 a 150 ppp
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

export async function componerCotizacion({ cliente, carrera, valor, condiciones, ejecutivo, ahora = new Date() }) {
  const k = calcular(valor, condiciones);
  if (document.fonts) await Promise.all(['700 60px Oswald', '500 34px Oswald', '400 28px Roboto', '700 28px Roboto'].map((f) => document.fonts.load(f).catch(() => null)));
  const logo = await imagen('logos/logo-st-horizontal.svg').catch(() => null);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d');
  c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, W, H);
  // Banda superior con logo oficial y línea coral.
  c.fillStyle = VERDE; c.fillRect(0, 0, W, 170);
  c.fillStyle = CORAL; c.fillRect(0, 170, W, 8);
  if (logo) { const lh = 74, lw = (logo.naturalWidth || 300) * lh / (logo.naturalHeight || 74); c.drawImage(logo, M, (170 - lh) / 2, lw, lh); }
  c.fillStyle = '#FFFFFF'; c.textAlign = 'right'; c.textBaseline = 'middle';
  c.font = `500 34px ${OSW}`; c.fillText('COTIZACIÓN', W - M, 70);
  c.font = `400 24px ${ROB}`; c.fillText(ahora.toLocaleDateString('es-CL', { day: 'numeric', month: 'long', year: 'numeric' }), W - M, 112);
  c.textAlign = 'left'; c.textBaseline = 'alphabetic';

  let y = 270;
  const nombre = primerNombre(cliente?.nombre);
  c.fillStyle = GRIS; c.font = `400 28px ${ROB}`;
  c.fillText(nombre ? `Preparada para ${String(cliente.nombre).trim()}` : 'Cotización de carrera', M, y);
  y += 70;
  c.fillStyle = VERDE; c.font = `700 60px ${OSW}`;
  for (const l of lineas(c, carrera.nombre, W - 2 * M)) { c.fillText(l, M, y); y += 72; }
  c.fillStyle = ACENTO; c.font = `500 30px ${ROB}`;
  c.fillText([INSTITUCIONES[carrera.institucion], carrera.modalidades?.join(', ')].filter(Boolean).join(' · '), M, y); y += 60;

  // Datos de la carrera.
  const fila = (a, b, opts = {}) => {
    c.strokeStyle = LINEA; c.lineWidth = 2; c.beginPath(); c.moveTo(M, y + 22); c.lineTo(W - M, y + 22); c.stroke();
    c.fillStyle = GRIS; c.font = `400 28px ${ROB}`; c.fillText(a, M, y);
    c.textAlign = 'right'; c.fillStyle = opts.color || '#222222'; c.font = `${opts.peso || 700} ${opts.tam || 30}px ${ROB}`; c.fillText(b, W - M, y);
    if (opts.antes) { const ancho = c.measureText(b).width; c.font = `400 24px ${ROB}`; c.fillStyle = GRIS; const t = opts.antes; const x = W - M - ancho - 20; c.fillText(t, x, y); const tw = c.measureText(t).width; c.strokeStyle = GRIS; c.beginPath(); c.moveTo(x - tw, y - 9); c.lineTo(x, y - 9); c.stroke(); }
    c.textAlign = 'left'; y += 64;
  };
  if (carrera.titulo) fila('Título', tituloMasculino(carrera.titulo), { peso: 500, tam: 26 });
  if (duracionTexto(carrera)) fila('Duración', duracionTexto(carrera), { peso: 500, tam: 26 });
  y += 30;

  // Valores con descuento.
  c.fillStyle = VERDE; c.font = `500 34px ${OSW}`; c.fillText(k ? `VALORES ${k.anio}` : 'VALORES', M, y); y += 56;
  if (k) {
    if (k.matricula != null) fila('Matrícula', pesos(k.matriculaFinal), k.dm ? { antes: pesos(k.matricula) } : {});
    if (k.arancel != null) fila(k.da ? `Arancel anual (con ${k.da}% de descuento)` : 'Arancel anual', pesos(k.arancelFinal), k.da ? { antes: pesos(k.arancel) } : {});
    if (k.cuota) {
      y += 10;
      c.fillStyle = '#EAF4F1'; c.fillRect(M, y - 50, W - 2 * M, 150);
      c.fillStyle = CORAL; c.fillRect(M, y - 50, 10, 150);
      c.fillStyle = VERDE; c.font = `400 28px ${ROB}`; c.fillText(`Mensualidad · ${k.cuotas} cuotas`, M + 40, y);
      c.font = `700 64px ${OSW}`; c.fillText(pesos(k.cuota), M + 40, y + 74);
      if (k.ahorro > 0) { c.textAlign = 'right'; c.fillStyle = CORAL; c.font = `700 28px ${ROB}`; c.fillText(`Ahorras ${pesos(k.ahorro)}`, W - M - 30, y + 60); c.textAlign = 'left'; }
      y += 160;
    }
  } else { c.fillStyle = '#222222'; c.font = `400 28px ${ROB}`; c.fillText('Valores por confirmar con la lista oficial vigente.', M, y); y += 60; }
  const vig = k ? textoVigencia(condiciones, ahora) : '';
  if (vig) { c.fillStyle = OSCURO; c.font = `700 26px ${ROB}`; for (const l of lineas(c, vig, W - 2 * M)) { c.fillText(l, M, y); y += 38; } }
  // Campaña vigente (29-12-2026): en vez del plazo de 24/48 h va la oferta con su fecha límite y condición.
  const oferta = condiciones?.campana ? ofertaCampana(valor, condiciones, { negrita: false }, ahora) : '';
  if (oferta) {
    c.font = `700 26px ${ROB}`;
    const ls = oferta.split('\n').flatMap((p) => lineas(c, p, W - 2 * M - 40));
    c.fillStyle = '#FDECE7'; c.fillRect(M, y - 34, W - 2 * M, ls.length * 38 + 30);
    c.fillStyle = CORAL; c.fillRect(M, y - 34, 8, ls.length * 38 + 30);
    c.fillStyle = OSCURO; for (const l of ls) { c.fillText(l, M + 26, y); y += 38; }
    y += 20;
  }
  y += 40;

  // Requisitos de matrícula.
  c.fillStyle = VERDE; c.font = `500 34px ${OSW}`; c.fillText('PARA MATRICULARTE', M, y); y += 52;
  c.font = `400 27px ${ROB}`;
  for (const r of requisitosMatricula(carrera)) {
    c.fillStyle = CORAL; c.beginPath(); c.arc(M + 8, y - 9, 6, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#222222';
    for (const l of lineas(c, r, W - 2 * M - 40)) { c.fillText(l, M + 32, y); y += 38; }
    y += 6;
  }

  // Pie: ejecutivo.
  c.fillStyle = VERDE; c.fillRect(0, H - 170, W, 170);
  c.fillStyle = '#FFFFFF';
  if (ejecutivo?.nombre) { c.font = `500 32px ${OSW}`; c.fillText(ejecutivo.nombre, M, H - 105); }
  c.font = `400 24px ${ROB}`;
  c.fillText([ejecutivo?.cargo, 'Santo Tomás'].filter(Boolean).join(' · '), M, H - 68);
  const contacto = [ejecutivo?.telefono, ejecutivo?.correo].filter(Boolean).join('  ·  ');
  if (contacto) c.fillText(contacto, M, H - 34);

  const jpg = await new Promise((ok, mal) => cv.toBlob((b) => (b ? ok(b) : mal(new Error('No se pudo crear la imagen'))), 'image/jpeg', 0.9));
  return pdfDesdeJpeg(new Uint8Array(await jpg.arrayBuffer()), W, H);
}

// PDF de una página A4 con una imagen JPEG a página completa.
export function pdfDesdeJpeg(jpeg, ancho, alto) {
  const enc = new TextEncoder();
  const partes = []; const offs = []; let largo = 0;
  const add = (x) => { const b = typeof x === 'string' ? enc.encode(x) : x; partes.push(b); largo += b.length; };
  const PW = 595.28, PH = 841.89;
  const contenido = `q ${PW} 0 0 ${PH} 0 0 cm /Im0 Do Q`;
  add('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  const obj = (n, cuerpo) => { offs[n] = largo; add(`${n} 0 obj\n`); for (const p of [].concat(cuerpo)) add(p); add('\nendobj\n'); };
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`);
  obj(4, [`<< /Type /XObject /Subtype /Image /Width ${ancho} /Height ${alto} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`, jpeg, '\nendstream']);
  obj(5, `<< /Length ${contenido.length} >>\nstream\n${contenido}\nendstream`);
  const xref = largo;
  add(`xref\n0 6\n0000000000 65535 f \n${[1, 2, 3, 4, 5].map((n) => `${String(offs[n]).padStart(10, '0')} 00000 n \n`).join('')}`);
  add(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(partes, { type: 'application/pdf' });
}

export const nombrePdfCotizacion = (carrera, cliente) => `Cotización ${carrera?.nombre || ''}${primerNombre(cliente?.nombre) ? ` - ${primerNombre(cliente.nombre)}` : ''}.pdf`.replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, ' ').trim();
