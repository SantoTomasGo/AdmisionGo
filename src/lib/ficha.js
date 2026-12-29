// Ficha de la carrera para WhatsApp (1080×1620), compuesta en el navegador al momento de enviar:
// foto base de la carrera (sin textos) + logo oficial (archivo SVG sin modificar) + datos y valores vigentes
// de la plataforma, con los descuentos que aplique el ejecutivo. Si cambian los valores, la base se mantiene.
// Plantilla «B · blanco editorial» elegida por eduardo (referencia: scripts/disenos-ficha.py, función B).
import { INSTITUCIONES, pesos, tituloMasculino } from './formato.js';
import { calcular } from './propuesta.js';
import { duracionTexto } from './plantillas.js';
import { ESTILOS_NUEVOS, dibujarEstilo } from './fichaEstilos.js';

const VERDE = '#004F45', OSCURO = '#00362F', ACENTO = '#008272', CORAL = '#F26549', BLANCO = '#FFFFFF';
const W = 1080, H = 1620, M = 72;
export const INICIO_ONLINE_2027 = '15 de marzo de 2027'; // condición Sede Online 2027 (fuente secundaria MÍMIR)

// genero 'f' usa la foto con una mujer (<slug>-mujer.jpg) si existe; si no, la foto normal.
export const rutaBase = (carrera, genero) => (carrera?.id ? `imagenes/base/${carrera.id}${genero === 'f' ? '-mujer' : ''}.jpg` : null);
export const RUTA_LOGO = 'logos/logo-st-horizontal.svg';
// Sin foto propia de la carrera se usa la foto de su área (personas, sin logos); nunca otra imagen.

// Datos de la ficha (sin dibujar): sirve para pruebas y para revisar qué se va a mostrar.
// Ficha para leads sin carrera: foto propia (lámina 13) y solo datos generales, sin valores ni duración.
// modo 'remarketing' usa la foto del adulto en su trabajo; el resto, la del adulto estudiando en casa.
export const fichaGeneral = (modo) => ({
  id: modo === 'remarketing' ? 'general/remarketing' : 'general/estudiar-online',
  general: true, nombre: 'Estudia online', institucion: '', modalidades: ['Online'],
});

export function datosFicha({ carrera, valor, condiciones = {} }) {
  if (carrera?.general) {
    return { nombre: carrera.nombre, institucion: 'Santo Tomás', etiqueta: 'ADMISIÓN 2027', rotuloTitulo: 'Carreras', titulo: 'Técnicas y profesionales',
      datos: [['Modalidad', 'Online'], ['Horario', 'Compatible con tu trabajo']], valores: [], tituloValores: null, nota: null };
  }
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
    nota = conDesc ? '' : 'Pregúntame por los descuentos y beneficios vigentes para tu caso.';
  }
  const etiqueta = [online ? 'CARRERA ONLINE' : null, continuidad ? 'PLAN CONTINUIDAD DE ESTUDIOS' : null].filter(Boolean).join(' · ') || 'ADMISIÓN 2027';
  return { nombre, institucion: INSTITUCIONES[carrera.institucion] ?? carrera.institucion, etiqueta, titulo: tituloMasculino(carrera.titulo) || nombre, datos, valores, tituloValores, nota, descuento: k?.da || 0 };
}

// Sello del descuento (Eduardo, 29-12-2026): el porcentaje tiene protagonismo en la ficha, en todos los estilos.
function selloDescuento(c, pct) {
  if (!pct) return;
  const r = 118, x = W - M - r + 18, y = 300;
  c.save();
  c.translate(x, y); c.rotate(-0.17);
  c.shadowColor = 'rgba(0,0,0,.28)'; c.shadowBlur = 22; c.shadowOffsetY = 8;
  c.fillStyle = CORAL; c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.fill();
  c.shadowColor = 'transparent';
  c.strokeStyle = BLANCO; c.lineWidth = 5; c.beginPath(); c.arc(0, 0, r - 12, 0, Math.PI * 2); c.stroke();
  c.fillStyle = BLANCO; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = '700 92px Oswald'; c.fillText(`${pct}%`, 0, -14);
  c.font = '700 25px "Roboto Condensed"'; c.fillText('DE DESCUENTO', 0, 52);
  c.font = '400 21px "Roboto Condensed"'; c.fillText('EN TU ARANCEL', 0, 80);
  c.restore();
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
// Los estilos nuevos (22-12) van primero; los anteriores siguen disponibles.
export const ESTILOS_FICHA = [...ESTILOS_NUEVOS, ['B', 'Blanco editorial']];
export const ESTILO_FICHA_DEFECTO = 'N';

export async function componerFicha({ carrera, valor, condiciones, base, estilo = ESTILO_FICHA_DEFECTO, genero = null }) {
  // Un estilo que ya no existe (p. ej. el Arco, quitado el 23-12-2026) vuelve al estilo por defecto.
  if (!ESTILOS_FICHA.some(([id]) => id === estilo)) estilo = ESTILO_FICHA_DEFECTO;
  const d = datosFicha({ carrera, valor, condiciones });
  const raiz = base ?? '';
  const [foto, logo] = await Promise.all([
    cargarImagen(raiz + rutaBase(carrera, genero))
      .catch(() => cargarImagen(raiz + rutaBase(carrera)))
      // Solo fotos propias de la carrera: una foto "de área" genérica no calza con la profesión.
      // Sin foto propia, la ficha sale con fondo verde y sin personas.
      .catch(() => null),
    cargarImagen(raiz + RUTA_LOGO), fuentes()]);
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const real = cv.getContext('2d');
  let c = real;
  if (ESTILOS_NUEVOS.some(([id]) => id === estilo)) {
    dibujarEstilo(estilo, { c: real, d, foto, logo, W, H });
    selloDescuento(real, d.descuento);
    return new Promise((ok, mal) => cv.toBlob((b) => (b ? ok(b) : mal(new Error('No se pudo crear la imagen'))), 'image/png'));
  }
  c.textBaseline = 'top';
  // Mide cuánto alto ocupa un bloque de texto dibujándolo en un lienzo aparte:
  // así la foto toma todo el espacio libre y la ficha nunca queda con huecos.
  const medir = (dibujar) => {
    const borrador = document.createElement('canvas'); borrador.width = W; borrador.height = H * 2;
    c = borrador.getContext('2d'); c.textBaseline = 'top';
    const alto = dibujar(0);
    c = real;
    return alto;
  };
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

  // ---- piezas comunes de las 3 plantillas (scripts/disenos-ficha.py) ----
  // Foto recortada para cubrir la zona sin deformarse. y0Base = 0 en todos: la foto parte desde su borde
  // superior y nunca corta la frente (23-12-2026).
  // Sin foto: degradado verde institucional.
  const foto_ = (y0Base, yDestino, alto) => {
    c.save(); c.beginPath(); c.rect(0, yDestino, W, alto); c.clip();
    if (foto) {
      const e = Math.max(W / foto.naturalWidth, alto / foto.naturalHeight);
      const dw = foto.naturalWidth * e, dh = foto.naturalHeight * e;
      c.drawImage(foto, (W - dw) / 2, yDestino - Math.max(0, Math.min(y0Base, dh - alto)), dw, dh);
    } else {
      // Sin foto propia de la carrera: composición gráfica institucional (nunca una foto ajena).
      const g = c.createLinearGradient(0, yDestino, W, yDestino + alto);
      g.addColorStop(0, '#009C88'); g.addColorStop(.55, ACENTO); g.addColorStop(1, OSCURO);
      c.fillStyle = g; c.fillRect(0, yDestino, W, alto);
      // Círculos concéntricos y trama diagonal suaves.
      c.globalAlpha = .13; c.strokeStyle = '#ffffff'; c.lineWidth = 3;
      for (let r = 120; r < 1400; r += 90) { c.beginPath(); c.arc(W * .86, yDestino + alto * .18, r, 0, Math.PI * 2); c.stroke(); }
      c.globalAlpha = .07; c.lineWidth = 2;
      for (let x = -alto; x < W; x += 34) { c.beginPath(); c.moveTo(x, yDestino + alto); c.lineTo(x + alto, yDestino); c.stroke(); }
      // Iniciales de la carrera, grandes y translúcidas.
      const ini = String(d.nombre || '').split(/\s+/).filter((w) => w.length > 3 && !/^(carrera|t[eé]cnico|ingenier[ií]a|en|de|del|la|las|los|y|para)$/i.test(w)).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || 'ST';
      c.globalAlpha = .16; c.fillStyle = '#ffffff'; c.font = `700 ${Math.round(alto * .62)}px ${OSW}`;
      c.textBaseline = 'alphabetic'; c.fillText(ini, M - 10, yDestino + alto * .86);
      // Acento coral.
      c.globalAlpha = 1; c.fillStyle = '#F26549'; c.beginPath(); c.arc(W - M - 40, yDestino + alto - 70, 22, 0, Math.PI * 2); c.fill();
      c.globalAlpha = 1;
    }
    c.restore();
  };
  const bandaLogo = () => {
    c.fillStyle = VERDE; c.fillRect(0, 0, W, 118);
    const lh = 58, lw = (logo.naturalWidth || 300) * lh / (logo.naturalHeight || 58);
    c.drawImage(logo, M, (118 - lh) / 2, lw, lh);
    esp(W - M - espLen('ADMISIÓN 2027', LAB, 3), (118 - 28) / 2, 'ADMISIÓN 2027', LAB, CLARO, 3);
  };
  const titulo = (y, color) => {
    let tit = TIT, paso = 122, lineas = envolver(d.nombre.toUpperCase(), tit, W - 2 * M);
    for (let t = 92; lineas.length > 2 && t >= 64; t -= 8) { tit = `700 ${t}px ${OSW}`; paso = Math.round(t * 1.22); lineas = envolver(d.nombre.toUpperCase(), tit, W - 2 * M); }
    c.font = tit; c.fillStyle = color; for (const l of lineas) { c.fillText(l, M, y); y += paso; }
    return y + 26;
  };
  const hechos = (y, color, colk) => {
    for (const [k, v] of [[d.rotuloTitulo ?? 'Título', d.titulo], ...d.datos.filter(([k2]) => k2 !== 'Modalidad')]) {
      c.font = TXT; c.fillStyle = colk; c.fillText(k, M, y);
      c.font = TXTB; c.fillStyle = color;
      const ls = envolver(v, TXTB, W - 2 * M - 230);
      ls.forEach((l, i) => c.fillText(l, M + 230, y + i * 38)); y += 46 + (ls.length - 1) * 38;
    }
    return y;
  };
  const valores = (x0, yv, w, colLab, colNum, colDiv) => {
    const pesosCol = d.valores.length === 3 ? [0.3, 0.4, 0.3] : d.valores.map(() => 1 / d.valores.length);
    const inicioCol = pesosCol.map((_, i) => x0 + w * pesosCol.slice(0, i).reduce((a, b) => a + b, 0));
    d.valores.forEach(([k, v, antes], i) => {
      const cx = inicioCol[i] + (i === 0 ? 0 : 28);
      if (i) { c.fillStyle = colDiv; c.fillRect(inicioCol[i] - 1, yv + 4, 2, 92); }
      const fin = esp(cx, yv, k.toUpperCase().replace(' DE', ''), LAB, colLab, 1.5);
      if (antes) { c.font = `400 21px ${RO}`; c.fillStyle = colLab; const aw = c.measureText(antes).width; c.fillText(antes, fin + 10, yv + 2); c.fillRect(fin + 10, yv + 13, aw, 2); }
      c.font = NUM; c.fillStyle = colNum; c.fillText(v, cx, yv + 34);
    });
    return yv + 110;
  };
  const cta = (y) => {
    const tb = 'RESPÓNDEME Y TE ASESORO', fb = `700 34px ${RC}`, twb = espLen(tb, fb, 2), bx = (W - twb - 96) / 2;
    c.fillStyle = CORAL; c.beginPath(); c.roundRect(bx, y, twb + 96, 80, 40); c.fill();
    esp(bx + 48, y + 19, tb, fb, BLANCO, 2);
    return y + 80;
  };
  const nota = (y, color) => {
    if (!d.nota) return;
    c.font = NOTA; c.fillStyle = color;
    envolver(d.nota, NOTA, W - 2 * M).forEach((l, i) => { c.font = NOTA; c.fillText(l, (W - c.measureText(l).width) / 2, y + i * 30); });
  };

  const recortar = (v, min, max) => Math.max(min, Math.min(max, v));
  const centrado = (t, y, font, color) => { c.font = font; c.fillStyle = color; c.fillText(t, (W - c.measureText(t).width) / 2, y); };
  const espCentrado = (t, y, font, color, track = 2.5) => esp((W - espLen(t, font, track)) / 2, y, t, font, color, track);
  if (estilo === 'D') {
    // D · tarjetas (propuesta hecha en Canva, aprobada por Eduardo el 22-12): foto arriba con la etiqueta coral,
    // título centrado, tres tarjetas con los datos, valores con la cuota en coral y botón blanco.
    const TARJ = '#0B4A41', LABT = '#2FBFA9';
    const tarjetas = [[d.rotuloTitulo ?? 'Título', d.titulo], ...d.datos.filter(([k]) => k !== 'Modalidad')].slice(0, 3);
    const bloque = (y0) => {
      let y = y0;
      // Título centrado (hasta 2 líneas; se achica si no cabe).
      let tit = `700 104px ${OSW}`, paso = 112, lineas = envolver(d.nombre.toUpperCase(), tit, W - 2 * M);
      for (let t = 96; lineas.length > 2 && t >= 64; t -= 8) { tit = `700 ${t}px ${OSW}`; paso = Math.round(t * 1.08); lineas = envolver(d.nombre.toUpperCase(), tit, W - 2 * M); }
      for (const l of lineas) { centrado(l, y, tit, BLANCO); y += paso; }
      y += 22;
      centrado(d.institucion, y, `400 34px ${RO}`, BLANCO); y += 70;
      // Tarjetas de datos, del mismo alto.
      const gap = 18, n = tarjetas.length, tw = (W - 2 * 60 - gap * (n - 1)) / n, FV = `700 32px ${RC}`;
      const contenidos = tarjetas.map(([, v]) => envolver(v, FV, tw - 36).slice(0, 4));
      const th = 64 + Math.max(...contenidos.map((ls) => ls.length)) * 38 + 22;
      tarjetas.forEach(([k], i) => {
        const x = 60 + i * (tw + gap);
        c.fillStyle = TARJ; c.beginPath(); c.roundRect(x, y, tw, th, 22); c.fill();
        const lab = k.toUpperCase();
        esp(x + (tw - espLen(lab, LAB, 1.5)) / 2, y + 22, lab, LAB, LABT, 1.5);
        c.font = FV; c.fillStyle = BLANCO;
        contenidos[i].forEach((l, j) => c.fillText(l, x + (tw - c.measureText(l).width) / 2, y + 62 + j * 38));
      });
      y += th + 34;
      if (d.valores.length) {
        espCentrado(d.tituloValores.replace(' · ', ' '), y, LAB, CORAL, 2); y += 48;
        const cw = (W - 2 * 60) / d.valores.length;
        d.valores.forEach(([k, v, antes], i) => {
          const cx = 60 + i * cw + cw / 2;
          if (i) { c.fillStyle = '#1F6B60'; c.fillRect(60 + i * cw - 1, y + 4, 2, 100); }
          c.font = `400 28px ${RO}`; c.fillStyle = CLARO; const kw = c.measureText(k).width; c.fillText(k, cx - kw / 2, y);
          const ultimo = i === d.valores.length - 1 && d.valores.length === 3;
          c.font = `700 58px ${OSW}`; c.fillStyle = ultimo ? CORAL : BLANCO; const vw = c.measureText(v).width; c.fillText(v, cx - vw / 2, y + 40);
          if (antes) { c.font = `400 22px ${RO}`; c.fillStyle = SUAVE; const aw = c.measureText(antes).width; c.fillText(antes, cx - aw / 2, y + 110); c.fillRect(cx - aw / 2, y + 122, aw, 2); }
        });
        y += d.valores.some(([, , a]) => a) ? 150 : 124;
      }
      c.fillStyle = '#1F6B60'; c.fillRect(60, y, W - 120, 2); y += 28;
      // Botón blanco a todo el ancho.
      c.fillStyle = BLANCO; c.beginPath(); c.roundRect(60, y, W - 120, 80, 40); c.fill();
      espCentrado('RESPÓNDEME Y TE ASESORO', y + 20, `700 36px ${RC}`, OSCURO, 1.5); y += 80 + 22;
      if (d.nota) { centrado(d.nota, y, `400 25px ${RO}`, BLANCO); y += 36; }
      return y - y0;
    };
    const alto = medir(bloque);
    const FH = recortar(H - alto - 60, 480, 1020);
    c.fillStyle = OSCURO; c.fillRect(0, 0, W, H);
    const horizontal = foto && foto.naturalWidth > foto.naturalHeight;
    if (horizontal) {
      // Foto de área (horizontal): sin agrandarla de más; se funde con el verde hacia el texto.
      const banda = Math.min(FH - 118, Math.round(W * foto.naturalHeight / foto.naturalWidth * 1.75));
      foto_(0, 118, banda);
      const g = c.createLinearGradient(0, 118 + banda - 240, 0, 118 + banda);
      g.addColorStop(0, 'rgba(0,54,47,0)'); g.addColorStop(1, 'rgba(0,54,47,1)');
      c.fillStyle = g; c.fillRect(0, 118 + banda - 240, W, 240);
    } else foto_(0, 118, FH - 118);
    bandaLogo();
    // Etiqueta coral montada sobre el borde inferior de la foto.
    const et = d.etiqueta, ew = espLen(et, `700 27px ${RC}`, 2) + 80;
    c.fillStyle = CORAL; c.beginPath(); c.roundRect(60, FH - 34, ew, 66, 33); c.fill();
    esp(100, FH - 16, et, `700 27px ${RC}`, OSCURO, 2);
    bloque(FH + 66);
  } else if (estilo === 'A') {
    // A · panel verde: foto arriba hasta donde empieza el texto, que queda pegado abajo.
    const bloque = (y0) => {
      let y = y0;
      esp(M, y, d.etiqueta, LAB, CORAL, 3); y += 40;
      y = titulo(y, BLANCO) + 4;
      c.font = SUB; c.fillStyle = CLARO; c.fillText(d.institucion, M, y); y += 70;
      y = hechos(y, BLANCO, SUAVE) + 22;
      if (d.valores.length) { c.fillStyle = ACENTO; c.fillRect(M, y, W - 2 * M, 2); y += 30; y = valores(M, y, W - 2 * M, SUAVE, BLANCO, ACENTO) + 26; }
      y = cta(y) + 22;
      if (d.nota) y += 36;
      return y - y0;
    };
    const FH = recortar(H - medir(bloque) - 60, 560, 1060);
    c.fillStyle = VERDE; c.fillRect(0, 0, W, H);
    foto_(0, 118, FH - 118); bandaLogo();
    const y = FH + 50 + bloque(FH + 50);
    nota(y - 36, SUAVE);
  } else if (estilo === 'C') {
    // C · foto completa: la foto ocupa todo y el texto sube o baja según lo que haya que mostrar.
    const datos = d.datos.filter(([k]) => k !== 'Modalidad').map(([, v]) => v).join('   ·   ');
    const bloque = (y0) => {
      let y = y0;
      const tw = espLen(d.etiqueta, LAB, 3);
      c.fillStyle = CORAL; c.beginPath(); c.roundRect(M, y, tw + 40, 46, 23); c.fill(); esp(M + 20, y + 10, d.etiqueta, LAB, BLANCO, 3); y += 72;
      y = titulo(y, BLANCO) + 2;
      c.font = SUB; c.fillStyle = '#CFE5E0';
      const sub = envolver(`${d.institucion}  ·  ${d.titulo}`, SUB, W - 2 * M).slice(0, 2);
      sub.forEach((l, i) => c.fillText(l, M, y + i * 42)); y += 28 + sub.length * 42;
      if (d.valores.length) {
        const ch = 250; c.fillStyle = BLANCO; c.beginPath(); c.roundRect(M - 24, y, W - 2 * M + 48, ch, 28); c.fill();
        c.font = TXTB; c.fillStyle = VERDE; c.fillText(datos, M + 4, y + 26);
        c.fillStyle = '#D9E8E5'; c.fillRect(M + 4, y + 82, W - 2 * M - 8, 2);
        valores(M + 4, y + 110, W - 2 * M - 8, ACENTO, VERDE, '#D9E8E5'); y += ch + 34;
      } else if (datos) {
        c.font = TXTB; c.fillStyle = BLANCO; c.fillText(datos, M, y); y += 70;
      }
      y = cta(y) + 22;
      if (d.nota) y += 36;
      return y - y0;
    };
    const alto = medir(bloque);
    const y0 = recortar(H - alto - 48, 620, 1180);
    c.fillStyle = OSCURO; c.fillRect(0, 0, W, H);
    // Foto horizontal (foto de área): solo ocupa la franja sobre el texto, para no agrandar las caras.
    const horizontal = foto && foto.naturalWidth > foto.naturalHeight;
    const banda = horizontal ? Math.min(y0 + 40 - 118, Math.round(W * foto.naturalHeight / foto.naturalWidth * 1.35)) : H - 118;
    foto_(0, 118, banda);
    const gIni = horizontal ? 118 + banda - 320 : y0 - 260, gFin = horizontal ? 118 + banda : y0 + 160;
    const g = c.createLinearGradient(0, gIni, 0, gFin);
    g.addColorStop(0, 'rgba(0,54,47,0)'); g.addColorStop(1, 'rgba(0,54,47,1)');
    c.fillStyle = g; c.fillRect(0, gIni, W, gFin - gIni); c.fillStyle = OSCURO; c.fillRect(0, gFin, W, H - gFin);
    bandaLogo();
    const y = y0 + bloque(y0);
    nota(y - 36, CLARO);
  } else {
    // B · blanco editorial (por defecto): la tarjeta blanca mide lo justo y la foto llena el resto.
    const B0 = H - 176;
    const bloque = (y0) => {
      let y = titulo(y0, VERDE) + 4;
      c.font = SUB; c.fillStyle = ACENTO; c.fillText(d.institucion, M, y); y += 66;
      y = hechos(y, VERDE, GRISV) + 28;
      if (d.valores.length) {
        c.fillStyle = VERDE; c.beginPath(); c.roundRect(M - 24, y, W - 2 * M + 48, 184, 24); c.fill();
        esp(M + 4, y + 20, d.tituloValores, LAB, CLARO, 2);
        valores(M + 4, y + 64, W - 2 * M - 8, SUAVE, BLANCO, ACENTO);
        y += 184 + 24;
      }
      return y - y0;
    };
    const alto = medir(bloque);
    const FH = recortar(B0 - 18 - alto - 40, 560, 1080);
    c.fillStyle = '#F4F7F5'; c.fillRect(0, 0, W, H);
    foto_(0, 118, FH - 118); bandaLogo();
    const cardH = B0 - 18 - (FH + 18);
    c.fillStyle = BLANCO; c.beginPath(); c.roundRect(M - 24, FH + 18, W - 2 * M + 48, cardH, 28); c.fill();
    c.fillStyle = CORAL; c.fillRect(M - 24, FH + 18, 8, cardH);
    const tw = espLen(d.etiqueta, LAB, 3);
    c.fillStyle = CORAL; c.fillRect(0, FH - 62, M + tw + 36, 62); esp(M, FH - 46, d.etiqueta, LAB, BLANCO, 3);
    bloque(FH + 40);
    c.fillStyle = OSCURO; c.fillRect(0, B0, W, 176);
    cta(B0 + 22); nota(B0 + 110, SUAVE);
  }
  selloDescuento(real, d.descuento);
  return new Promise((ok, mal) => cv.toBlob((b) => (b ? ok(b) : mal(new Error('No se pudo crear la imagen'))), 'image/png'));
}

export async function blobABase64(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
