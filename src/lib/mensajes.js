// Genera el contenido final de una comunicación (WhatsApp u Outlook) a partir de:
// postulante + carrera + tipo de mensaje. Lo usan la plataforma y la extensión.
import { construirContexto, renderizar, textoAHtml, paraWhatsApp } from './plantillas.js';
import { propuestaHtml, propuestaTexto, propuestaWhatsApp } from './propuesta.js';
import { elegirValor, campos, DOCUMENTOS_BASE } from './plantillas.js';

// Datos que solo el ejecutivo conoce: se piden en pantalla con nombres simples.
export const PREGUNTAS = {
  consulta: { label: '¿Qué te preguntó? (opcional)', opcional: true, ejemplo: 'Ej.: horarios de clases' },
  objeciones: { label: '¿Cuál es su duda? (opcional)', opcional: true, ejemplo: 'Ej.: el valor de la mensualidad' },
  respuesta: { label: 'Tu respuesta', largo: true, ejemplo: 'Escribe lo que le quieres responder' },
  documentos_pendientes: { label: 'Documentos que le faltan', opciones: [...DOCUMENTOS_BASE, 'Resultados PAES 2026 o 2025 (solo Universidad)'] },
};

// Mensajes que van con la ficha de la carrera (imagen) por WhatsApp.
const CON_FICHA = ['propuesta', 'presentacion_carrera', 'primer_contacto', 'seguimiento', 'reactivacion', 'remarketing', 'beneficios'];
export const llevaFicha = (carrera, tipo) => Boolean(carrera?.id) && CON_FICHA.includes(tipo);

export const TIPOS = [
  { id: 'propuesta', nombre: 'Propuesta con valores', necesitaCarrera: true },
  { id: 'primer_contacto', nombre: 'Primer contacto' },
  { id: 'primer_contacto_general', nombre: 'Primer contacto · Sin carrera' },
  { id: 'presentacion_carrera', nombre: 'Información de la carrera', necesitaCarrera: true },
  { id: 'seguimiento', nombre: 'Seguimiento' },
  { id: 'matricula', nombre: 'Cómo matricularse' },
  { id: 'recordatorio', nombre: 'Recordatorio de documentos' },
  { id: 'beneficios', nombre: 'Beneficios y financiamiento' },
  { id: 'objeciones', nombre: 'Responder dudas' },
  { id: 'consultas', nombre: 'Responder consulta' },
  { id: 'reactivacion', nombre: 'Retomar contacto' },
  { id: 'remarketing', nombre: 'Remarketing', necesitaCarrera: true },
  { id: 'cierre', nombre: 'Bienvenida' },
];

// Orden de atención: desde el primer contacto hasta el cierre o la reactivación.
export const ORDEN_CATEGORIAS = [
  'primer_contacto', 'primer_contacto_general', 'presentacion_carrera', 'beneficios',
  'seguimiento', 'consultas', 'objeciones', 'propuesta', 'cotizacion', 'matricula',
  'recordatorio', 'cierre', 'reactivacion', 'remarketing',
];
export const ordenarPlantillas = (a, b) => {
  const categoria = (p) => ORDEN_CATEGORIAS.indexOf(p.categoria) < 0 ? 999 : ORDEN_CATEGORIAS.indexOf(p.categoria);
  return categoria(a) - categoria(b) || String(a.nombre ?? '').localeCompare(String(b.nombre ?? ''), 'es');
};

function plantillaPara(plantillas, canal, tipo, plantillaId = '') {
  const de = (c) => plantillas.filter((p) => p.canal === c && p.categoria === tipo);
  const elegida = de(canal).find((p) => p.id === plantillaId);
  if (elegida) return elegida;
  const propias = (l) => l.find((p) => p.owner) ?? l.find((p) => p.favorita) ?? l[0];
  return propias(de(canal)) ?? propias(de(canal === 'whatsapp' ? 'outlook' : 'whatsapp'));
}

const firmaSimple = (perfil) => (perfil?.nombre
  ? `<p style="font-family:Arial,sans-serif;font-size:10.5pt;color:#222;margin:14px 0 0"><b style="color:#004F45">${esc(perfil.nombre)}</b><br>${esc([perfil.cargo || 'Admisión', perfil.institucion_firma || 'Santo Tomás'].join(' · '))}${perfil.sede ? `<br>Sede ${esc(perfil.sede)}` : ''}${[perfil.telefono, perfil.correo].filter(Boolean).length ? `<br>${esc([perfil.telefono, perfil.correo].filter(Boolean).join(' · '))}` : ''}</p>`
  : '');
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Las comunicaciones mantienen al postulante dentro de la conversación:
// la malla se entrega como PDF adjunto, nunca como enlace.
const sinEnlaces = (s) => String(s ?? '')
  .replace(/^\s*(?:[📄📎]\s*)?Malla\s*:\s*\S+\s*$/gim, '')
  .replace(/^\s*Puedes revisar la malla curricular[^\n]*$/gim, '')
  .replace(/https?:\/\/\S+|www\.\S+|\b[\w-]+\.(?:cl|com|org)(?:\/\S*)?/gi, '')
  .replace(/\n{3,}/g, '\n\n').trim();

// Devuelve { asunto, texto, html, faltan: [] }. Nunca inventa: lo que falta queda listado en "faltan".
export function generar({ tipo, canal, postulante = {}, carrera = null, valores = [], perfil = {}, plantillas = [], condiciones = {}, mensaje = '', extra = {} }) {
  const firmaHtml = perfil?.firma_html || firmaSimple(perfil);
  if (tipo === 'propuesta' && carrera) {
    const valor = elegirValor(valores, { sede: postulante.sede, jornada: postulante.jornada });
    const datos = { cliente: postulante, carrera, valor, condiciones, mensaje, ejecutivo: { nombre: perfil?.nombre, cargo: perfil?.cargo, correo: perfil?.correo } };
    return canal === 'whatsapp'
      ? { asunto: '', texto: propuestaWhatsApp(datos), html: '', faltan: [], pide: [] }
      : { asunto: `${postulante.nombre?.split(' ')[0] ?? ''}, tu propuesta para estudiar ${carrera.nombre}`.replace(/^, /, 'Tu '), texto: propuestaTexto(datos), html: propuestaHtml({ ...datos, firmaHtml }), firma: firmaHtml, faltan: [], pide: [] };
  }
  const tpl = plantillaPara(plantillas, canal, tipo, extra.plantilla_id);
  if (!tpl) return { asunto: '', texto: '', html: '', faltan: ['mensaje'], pide: [] };
  const base = construirContexto({ postulante, carrera, valores, perfil });
  const usados = campos(`${tpl.asunto ?? ''} ${tpl.cuerpo}`);
  const pide = usados.filter((k) => PREGUNTAS[k]).map((k) => ({ id: k, ...PREGUNTAS[k], valor: extra[k] ?? base[k] ?? '' }));
  const ctx = { ...base };
  for (const p of pide) {
    const v = Array.isArray(p.valor) ? p.valor.map((d) => `- ${d}`).join('\n') : String(p.valor ?? '').trim();
    ctx[p.id] = v || null;
  }
  let texto = renderizar(tpl.cuerpo, { ...ctx, firma: canal === 'outlook' ? '§FIRMA§' : ctx.firma });
  texto = sinEnlaces(texto);
  if (mensaje?.trim()) texto = texto.replace(/\n\n/, `\n\n${mensaje.trim()}\n\n`);
  const faltan = [...new Set([...texto.matchAll(/\[([a-záéíóúñ ]+)\]/gi)].map((m) => m[1]))];
  if (canal === 'whatsapp') return { asunto: '', texto: paraWhatsApp(texto), html: '', faltan, pide };
  const asunto = tpl.asunto ? renderizar(tpl.asunto, ctx) : '';
  const html = textoAHtml(texto).replace(/<p[^>]*>§FIRMA§<\/p>|§FIRMA§/, firmaHtml);
  return { asunto, texto: texto.replace('§FIRMA§', ctx.firma), html, firma: firmaHtml, faltan, pide };
}
