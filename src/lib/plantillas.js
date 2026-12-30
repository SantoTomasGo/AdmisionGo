// Motor de plantillas y construcción de contexto del postulante.
// Sintaxis:
//   {{campo}}                     reemplazo
//   {{#si cond}} ... {{/si}}      se incluye solo si cond es verdadero / no vacío
//   {{#no cond}} ... {{/no}}      se incluye solo si cond es falso / vacío
// Regla: ningún precio ni beneficio se escribe en la plantilla; se toman del catálogo
// con su estado de verificación y, si no hay dato, se deja un marcador visible.
import { INSTITUCIONES, pesos, primerNombre, normalizarTexto, fecha, tituloMasculino, masculino , sinEmojis } from './formato.js';
import { capitalizar, generoDe, generoPostulante, segun, arreglarCarrera } from './nombres.js';

const PRIORIDAD = { verificado: 3, secundario: 2, pendiente: 1, desactualizado: 0 };

export function renderizar(plantilla, ctx0) {
  // Ningún valor puede salir como «[object Object]»: un objeto se lee por su nombre o queda vacío y la plantilla
  // usa su versión genérica (sin carrera). Eduardo, 28-12-2026.
  const ctx = {};
  for (const [k, v] of Object.entries(ctx0 ?? {})) {
    let x = v;
    if (x && typeof x === 'object' && !Array.isArray(x)) x = x.nombre || x.label || x.texto || '';
    if (typeof x === 'string' && /\[object \w+\]|^(undefined|null)$/i.test(x.trim())) x = '';
    ctx[k] = x;
  }
  let s = String(plantilla ?? '');
  // Condicionales (permite anidar repitiendo hasta que no cambie)
  let previo;
  do {
    previo = s;
    s = s.replace(/\{\{#si\s+([\w.]+)\}\}((?:(?!\{\{#si)[\s\S])*?)\{\{\/si\}\}/g, (_, k, body) => (verdadero(ctx[k]) ? body : ''));
    s = s.replace(/\{\{#no\s+([\w.]+)\}\}((?:(?!\{\{#no)[\s\S])*?)\{\{\/no\}\}/g, (_, k, body) => (verdadero(ctx[k]) ? '' : body));
  } while (s !== previo);
  s = s.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, k) => {
    const v = ctx[k];
    return v === undefined || v === null || v === '' ? `[${k.replace(/_/g, ' ')}]` : String(v);
  });
  return sinEmojis(masculino(s)).replace(/\n{3,}/g, '\n\n').trim();
}

const verdadero = (v) => (Array.isArray(v) ? v.length > 0 : Boolean(v) && v !== 'false');

export function campos(plantilla) {
  return [...new Set([...String(plantilla ?? '').matchAll(/\{\{\s*(?:#si\s+|#no\s+)?([\w.]+)\s*\}\}/g)].map((m) => m[1]))];
}

// Elige el mejor valor disponible para una carrera según sede/jornada.
export function elegirValor(valores = [], { sede, jornada } = {}) {
  const vigentes = valores.filter((v) => v.estado !== 'desactualizado');
  if (!vigentes.length) return null;
  const puntaje = (v) =>
    (sede && v.sede && normalizarTexto(v.sede) === normalizarTexto(sede) ? 100 : v.sede ? 0 : 10) +
    (jornada && v.jornada && normalizarTexto(v.jornada) === normalizarTexto(jornada) ? 50 : v.jornada ? 0 : 5) +
    PRIORIDAD[v.estado] * 1000 + (v.anio ?? 0);
  return [...vigentes].sort((a, b) => puntaje(b) - puntaje(a))[0];
}

export function avisoValor(v) {
  if (!v) return 'Valores por confirmar.';
  return `Valores ${v.anio}`;
}

function bloqueValores(v, corto = false) {
  if (!v) return corto ? 'Valores: por confirmar con lista oficial.' : 'Valores: por confirmar con la lista oficial vigente.';
  const lineas = [];
  if (v.matricula != null) lineas.push(`${corto ? '• ' : '- '}Matrícula ${v.anio}: ${pesos(v.matricula)}`);
  if (v.arancel_anual != null) lineas.push(`${corto ? '• ' : '- '}Arancel anual ${v.anio}: ${pesos(v.arancel_anual)}`);
  if (v.cuotas && v.arancel_anual != null) lineas.push(`${corto ? '• ' : '- '}Arancel en ${v.cuotas} cuotas de ${pesos(Math.round(v.arancel_anual / v.cuotas))} aprox.`);
  if (v.sede || v.jornada) lineas.push(`${corto ? '• ' : '- '}${[v.sede, v.jornada].filter(Boolean).join(' · ')}`);
  return `${corto ? '' : `Valores ${v.anio}\n`}${lineas.join('\n')}`;
}

export function duracionTexto(c) {
  if (!c) return null;
  if (c.duracion_bimestres) return `${c.duracion_bimestres} bimestres`;
  if (c.duracion_semestres) return `${c.duracion_semestres} semestres`;
  return null;
}

function fichaCarrera(c, corto = false) {
  if (!c) return '';
  const p = corto ? '• ' : '- ';
  const l = [
    c.institucion && `${p}Institución: ${INSTITUCIONES[c.institucion]}`,
    c.titulo && `${p}Título: ${tituloMasculino(c.titulo)}`,
    c.grado && !corto && `${p}Grado: ${c.grado}`,
    duracionTexto(c) && `${p}Duración: ${duracionTexto(c)}`,
    c.modalidades?.length && `${p}Modalidad: ${c.modalidades.join(', ')}`,
    c.jornadas?.length && `${p}Jornada: ${c.jornadas.join(', ')}`,
    c.sedes?.length && !corto && `${p}Sedes: ${c.sedes.join(', ')}`,
  ].filter(Boolean);
  return l.join('\n');
}

export const DOCUMENTOS_BASE = [
  'Cédula de identidad o pasaporte (fotocopia)',
  'Licencia de Enseñanza Media (original o descargada desde el sitio del MINEDUC)',
  'Concentración de Notas de Enseñanza Media',
];
export const REQUISITO_EDAD = 'Ser mayor de 18 años';
export const DOCUMENTOS_CONTINUIDAD = [
  'Certificado de título técnico de nivel superior (original o fotocopia legalizada, con nota de titulación)',
  'Concentración de notas del título técnico',
];
// Lista única para todos los mensajes (decisión de Eduardo, 22-12-2026): mayor de 18 para todos,
// los 3 documentos base, los de continuidad solo en planes de continuidad y la PAES solo en Universidad.
export function requisitosMatricula(carrera = null, institucion = carrera?.institucion ?? null) {
  const l = [REQUISITO_EDAD, ...DOCUMENTOS_BASE];
  if (carrera?.continuidad_estudios) l.push(...DOCUMENTOS_CONTINUIDAD);
  if (institucion === 'UST' && !carrera?.continuidad_estudios) l.push('Resultados PAES 2026 o 2025 (solo Universidad)');
  return l;
}

// 30-12-2026 (Eduardo: «pides datos sensibles sin incentivar»): ya no se piden documentos en mensajes automáticos;
// se incentiva a asegurar el cupo y se cierra con la frase acordada. Los documentos se piden cuando el cliente dice que sí.
// Cierre según la etapa (Eduardo, 29-12-2026: «un correo de la nada pidiendo documentos sensibles se lee agresivo»).
// Los documentos se piden directo solo cuando el cliente ya avanzó (interesado, cotizado, postulando, documentación).
// En el primer contacto se informa qué se necesita, sin exigirlo, o se invita a responder para avanzar.
export const ETAPAS_AVANZADAS = ['interesado', 'cotizado', 'postulando', 'documentacion'];
export const avanzado = (estado) => ETAPAS_AVANZADAS.includes(String(estado || '').toLowerCase());
export function pedirDocumentos(carrera = null, { directo = true } = {}) {
  const extra = carrera?.continuidad_estudios ? ', y tu certificado de título técnico con su concentración de notas' : '';
  void extra;
  if (!directo) return 'La matrícula se hace 100% en línea y yo te acompaño en cada paso. ¿Comenzamos tu proceso de matrícula? Te guío paso a paso.';
  return 'Asegura hoy tu cupo: la matrícula es 100% en línea y yo me encargo de gestionarla contigo. ¿Comenzamos tu proceso de matrícula? Te guío paso a paso.';
}
export const INVITAR_AVANZAR = '¿Te interesa avanzar? Respóndeme y te explico los pasos para asegurar tu cupo. Todo el proceso es en línea y te acompaño en cada uno.';

export function construirContexto({ postulante = {}, carrera = null, valores = [], perfil = {}, beneficios = [] } = {}) {
  const valor = elegirValor(valores, { sede: postulante.sede, jornada: postulante.jornada });
  const textoSituacion = normalizarTexto(`${postulante.situacion_academica ?? ''} ${postulante.experiencia_laboral ?? ''} ${postulante.disponibilidad ?? ''}`);
  const institucion = carrera?.institucion ?? postulante.institucion ?? null;
  const docs = requisitosMatricula(carrera, institucion);

  const benef = beneficios.filter((b) => b.estado !== 'desactualizado' && (!b.institucion || b.institucion === institucion));
  const firma = perfil.firma_texto || [perfil.nombre, perfil.cargo, perfil.institucion_firma, perfil.sede && `Sede ${perfil.sede}`, perfil.telefono, perfil.correo].filter(Boolean).join('\n');

  const g = generoPostulante(postulante);
  const gEj = generoDe(perfil.nombre);
  return {
    nombre: capitalizar(postulante.nombre),
    // Trato según género (neutro si no se sabe)
    bienvenido: segun(g, 'Bienvenido', 'Bienvenida', 'Te damos la bienvenida'),
    // Sin género conocido: «Hola», porque «Estimado(a)» quedaba «Estimado» al pasar a masculino (30-12-2026, «Estimado Cinthia»).
    estimado: segun(g, 'Estimado', 'Estimada', 'Hola'),
    sigues_interesado: segun(g, 'sigues interesado en', 'sigues interesada en', 'aún te interesa'),
    atento_ej: segun(gEj, 'atento', 'atenta', 'pendiente'),
    primer_nombre: primerNombre(postulante.nombre),
    rut: postulante.rut,
    telefono: postulante.telefono,
    email: postulante.email,
    mes_interes: postulante.mes_interes,
    anio_interes: postulante.anio_interes,
    carrera: carrera?.nombre ?? arreglarCarrera(postulante.carrera_texto),
    institucion: institucion,
    institucion_nombre: institucion ? INSTITUCIONES[institucion] : null,
    sede: postulante.sede,
    jornada: postulante.jornada,
    modalidad: postulante.modalidad,
    titulo: tituloMasculino(carrera?.titulo),
    grado: carrera?.grado,
    duracion: duracionTexto(carrera),
    malla_url: carrera?.malla_url,
    ficha_url: carrera?.ficha_url,
    objeciones: postulante.objeciones,
    observaciones: postulante.observaciones,
    matricula: valor?.matricula != null ? pesos(valor.matricula) : null,
    arancel: valor?.arancel_anual != null ? pesos(valor.arancel_anual) : null,
    aviso_valores: avisoValor(valor),
    bloque_valores: bloqueValores(valor),
    bloque_valores_corto: bloqueValores(valor, true),
    ficha_carrera: fichaCarrera(carrera),
    ficha_carrera_corta: fichaCarrera(carrera, true),
    documentos_matricula: docs.map((d) => `- ${d}`).join('\n'),
    // Cierre de venta (Eduardo, 29-12-2026): pedir los documentos para que el ejecutivo gestione la matrícula.
    pedir_documentos: pedirDocumentos(carrera, { directo: avanzado(postulante.estado) }),
    invitar_avanzar: avanzado(postulante.estado) ? pedirDocumentos(carrera) : INVITAR_AVANZAR,
    beneficios_resumen: benef.length
      ? benef.map((b) => `• ${b.nombre}${b.estado !== 'verificado' ? ' (por confirmar)' : ''}`).join('\n')
      : '• Gratuidad, becas y créditos del Estado: postulación vía FUAS en portal.beneficiosestudiantiles.cl\n• Beneficios internos de Santo Tomás: te confirmo cuáles aplican a tu caso.',
    ejecutivo_nombre: perfil.nombre,
    ejecutivo_cargo: perfil.cargo || segun(gEj, 'Ejecutivo de Admisión', 'Ejecutiva de Admisión', 'Equipo de Admisión'),
    ejecutivo_telefono: perfil.whatsapp || perfil.telefono,
    ejecutivo_correo: perfil.correo,
    firma,
    // Banderas para personalización contextual
    trabaja: /trabaj|labor|empleo|turno/.test(textoSituacion),
    necesita_financiamiento: Boolean(postulante.necesidades_economicas?.trim()),
    tiene_objeciones: Boolean(postulante.objeciones?.trim()),
    es_ust: institucion === 'UST',
    es_ip_cft: institucion === 'IP' || institucion === 'CFT',
    carrera_online: Boolean(carrera?.modalidades?.some((m) => /online|distancia/i.test(m))),
    carrera_vespertina: Boolean(carrera?.jornadas?.some((j) => /vespertin/i.test(j))),
    valores_verificados: valor?.estado === 'verificado',
    valores_disponibles: Boolean(valor),
    valor_usado: valor,
  };
}

// Convierte texto de plantilla a HTML para Outlook (párrafos, listas, enlaces, negritas *x*).
export function textoAHtml(texto, { firmaHtml } = {}) {
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const enlaces = (s) => s.replace(/(https?:\/\/[^\s)]+)/g, '<a href="$1">$1</a>');
  const negrita = (s) => s.replace(/\*([^*\n]+)\*/g, '<strong>$1</strong>');
  const bloques = String(texto).split(/\n{2,}/);
  const html = bloques.map((b) => {
    const lineas = b.split('\n');
    // Bloque destacado del correo (30-12-2026): líneas que empiezan con «> » van en un recuadro verde.
    if (lineas.length && lineas.every((l) => /^\s*>\s?/.test(l))) {
      return `<div style="margin:6px 0 16px;padding:14px 18px;border:2px solid #008272;border-radius:10px;background:#EEF7F5;text-align:center;color:#00362F">${lineas.map((l) => negrita(enlaces(esc(l.replace(/^\s*>\s?/, ''))))).join('<br>')}</div>`;
    }
    if (lineas.every((l) => /^\s*[-•]\s+/.test(l))) {
      return `<ul style="margin:0 0 12px 18px;padding:0">${lineas.map((l) => `<li>${negrita(enlaces(esc(l.replace(/^\s*[-•]\s+/, ''))))}</li>`).join('')}</ul>`;
    }
    return `<p style="margin:0 0 12px">${lineas.map((l) => negrita(enlaces(esc(l)))).join('<br>')}</p>`;
  }).join('');
  return `<div style="font-family:Calibri,Arial,sans-serif;font-size:11pt;line-height:1.45;color:#222">${html}${firmaHtml ?? ''}</div>`;
}

// WhatsApp: *negrita*, _cursiva_; quita marcadores markdown no compatibles.
export function paraWhatsApp(texto) {
  return String(texto).replace(/^\s*-\s+/gm, '• ').replace(/\*\*([^*]+)\*\*/g, '*$1*');
}
