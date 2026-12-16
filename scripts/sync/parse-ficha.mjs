// Extrae campos de una ficha de carrera de tupuedes.cl.
// Diseñado para ser tolerante: si un campo no se encuentra, queda null (nunca se inventa).
import * as cheerio from 'cheerio';
import { createHash } from 'node:crypto';

const INST_POR_RUTA = {
  'universidad-santo-tomas': 'UST',
  'instituto-profesional': 'IP',
  'centro-de-formacion-tecnica': 'CFT',
};

export function institucionDesdeUrl(url) {
  const m = url.match(/\/carreras\/([^/]+)\/([^/]+)\/?$/);
  if (!m) return null;
  return { institucion: INST_POR_RUTA[m[1]] ?? null, slug: m[2] };
}

const limpiar = (s) => (s ?? '').replace(/\s+/g, ' ').trim() || null;

// Busca "Etiqueta: valor" o "Etiqueta\nvalor" dentro del texto plano.
function campo(texto, etiquetas, max = 160) {
  for (const et of etiquetas) {
    const re = new RegExp(`${et}\\s*[:\\n]\\s*([^\\n]{1,${max}})`, 'i');
    const m = texto.match(re);
    if (m) return limpiar(m[1]);
  }
  return null;
}

export function parseFicha(html, url) {
  const $ = cheerio.load(html);
  $('script, style, noscript, svg, header nav, footer').remove();
  const textoLineas = $('main').length ? $('main') : $('body');
  // Texto con saltos de línea por bloque, para que las etiquetas queden separadas del valor.
  textoLineas.find('br, p, li, h1, h2, h3, h4, h5, h6, div, dt, dd, span').each((_, el) => {
    $(el).append('\n');
  });
  const texto = textoLineas.text().replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n');

  const nombre = limpiar($('h1').first().text()) || limpiar($('meta[property="og:title"]').attr('content'));
  const durTxt = campo(texto, ['Duración', 'Duracion']);
  const durNum = durTxt?.match(/(\d{1,2})\s*semestres?/i);
  const durBim = durTxt?.match(/(\d{1,2})\s*bimestres?/i);
  const perfil = $('a[href$=".pdf"]').filter((_, a) => /perfil/i.test($(a).text() + $(a).attr('href'))).first().attr('href') ?? null;
  const areaLinea = texto.match(/\n\s*(Área de [^\n]{2,80})\n/);
  const malla = $('a[href$=".pdf"]').filter((_, a) => /malla|plan de estudio|_st\.pdf/i.test($(a).text() + $(a).attr('href'))).first().attr('href') ?? null;

  const ids = institucionDesdeUrl(url) ?? {};
  const datos = {
    institucion: ids.institucion,
    slug: ids.slug,
    nombre,
    area: limpiar(areaLinea?.[1]) ?? campo(texto, ['Facultad', 'Área', 'Area']),
    titulo: campo(texto, ['Título profesional', 'Título técnico', 'Título', 'Titulo']),
    grado: campo(texto, ['Grado académico', 'Grado']),
    duracion_semestres: durNum ? Number(durNum[1]) : null,
    duracion_bimestres: durBim ? Number(durBim[1]) : null,
    perfil_egreso_url: perfil ? new URL(perfil, url).href : null,
    modalidades: lista(campo(texto, ['Modalidad'])),
    jornadas: lista(campo(texto, ['Jornada', 'Jornadas'])),
    sedes: lista(campo(texto, ['Sedes', 'Sede'], 400)),
    requisitos: campo(texto, ['Requisitos de ingreso', 'Requisitos para matricularse', 'Requisitos'], 600),
    malla_url: malla ? new URL(malla, url).href : null,
    ficha_url: url,
    fuente_url: url,
  };
  const huella = createHash('sha256').update(texto).digest('hex');
  return { datos, huella };
}

function lista(v) {
  if (!v) return [];
  return v.split(/,|\/|\sy\s|·|\|/).map((s) => s.trim()).filter((s) => s && !/selecciona|^sedes?$/i.test(s));
}

// Compara datos actuales vs. propuestos y devuelve solo campos con diferencia real.
export function diferencias(actual, propuesto) {
  const out = {};
  for (const [k, v] of Object.entries(propuesto)) {
    if (v === null || (Array.isArray(v) && v.length === 0)) continue; // no borrar con datos vacíos
    const a = actual?.[k];
    if (JSON.stringify(a ?? null) !== JSON.stringify(v)) out[k] = v;
  }
  return out;
}
