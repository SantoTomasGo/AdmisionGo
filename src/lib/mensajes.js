import { firmaInstitucional } from './firma.js';
// Genera el contenido final de una comunicación (WhatsApp u Outlook) a partir de:
// postulante + carrera + tipo de mensaje. Lo usan la plataforma y la extensión.
import { construirContexto, renderizar, textoAHtml, paraWhatsApp } from './plantillas.js';
import { propuestaHtml, propuestaTexto, propuestaWhatsApp, ofertaCampana, detalleBeca } from './propuesta.js';
import { elegirValor, campos, DOCUMENTOS_BASE, DOCUMENTOS_CONTINUIDAD } from './plantillas.js';

// Datos que solo el ejecutivo conoce: se piden en pantalla con nombres simples.
export const PREGUNTAS = {
  consulta: { label: '¿Qué te preguntó? (opcional)', opcional: true, ejemplo: 'Ej.: horarios de clases' },
  objeciones: { label: '¿Cuál es su duda? (opcional)', opcional: true, ejemplo: 'Ej.: el valor de la mensualidad' },
  respuesta: { label: 'Tu respuesta', largo: true, ejemplo: 'Escribe lo que le quieres responder' },
  documentos_pendientes: { label: 'Documentos que le faltan', opciones: [...DOCUMENTOS_BASE, ...DOCUMENTOS_CONTINUIDAD.map((d) => `${d} (continuidad)`), 'Resultados PAES 2026 o 2025 (solo Universidad)'] },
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
  return categoria(a) - categoria(b) || (a.orden ?? 99) - (b.orden ?? 99) || String(a.nombre ?? '').localeCompare(String(b.nombre ?? ''), 'es');
};

// Plantilla que se usará. Si el canal no tiene mensajes de ese tipo, se toma la del otro canal.
export function plantillaPara(plantillas, canal, tipo, plantillaId = '', elegida = '') {
  const de = (c) => plantillas.filter((p) => p.canal === c && p.categoria === tipo);
  const propias = de(canal);
  // Plantillas «solo si la eliges» (noPorDefecto, ej.: Masivo Jeannette): no reemplazan a las del otro canal ni
  // pasan a ser la plantilla por defecto.
  const lista = propias.every((p) => p.noPorDefecto)
    ? [...propias, ...de(canal === 'whatsapp' ? 'outlook' : 'whatsapp').filter((p) => !propias.some((q) => q.nombre === p.nombre))]
    : propias;
  return lista.find((p) => p.id === plantillaId) ?? (elegida ? lista.find((p) => p.id === elegida) : undefined) ?? lista.find((p) => p.owner) ?? lista.find((p) => p.favorita) ?? lista.find((p) => !p.noPorDefecto) ?? lista[0];
}

// Sin firma pegada en Mi cuenta: firma institucional con los datos del ejecutivo y el banner de acreditación.
const firmaSimple = (perfil) => firmaInstitucional(perfil);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Las comunicaciones mantienen al postulante dentro de la conversación:
// la malla se entrega como PDF adjunto, nunca como enlace.
const sinEnlaces = (s) => String(s ?? '')
  .replace(/^\s*(?:[📄📎]\s*)?Malla\s*:\s*\S+\s*$/gim, '')
  .replace(/^\s*Puedes revisar la malla curricular[^\n]*$/gim, '')
  // Se quita el enlace completo junto con el "en" o ":" que lo introduce; los correos se conservan.
  .replace(/(?:[ \t]+en[ \t]+|:[ \t]*|[ \t]+)?(?<![@\w.-])(?:https?:\/\/\S+|www\.\S+|(?:[\w-]+\.)+(?:cl|com|org)\b(?:\/\S*)?)/gi, '')
  .replace(/\n{3,}/g, '\n\n').trim();

// Devuelve { asunto, texto, html, faltan: [] }. Nunca inventa: lo que falta queda listado en "faltan".
export function generar({ tipo, canal, postulante = {}, carrera = null, valores = [], perfil = {}, plantillas = [], condiciones = {}, mensaje = '', extra = {} }) {
  // Una sola firma para todos: la institucional (se ignora cualquier firma pegada antes).
  const firmaHtml = firmaSimple(perfil);
  if (tipo === 'propuesta' && carrera) {
    const valor = elegirValor(valores, { sede: postulante.sede, jornada: postulante.jornada });
    const datos = { cliente: postulante, carrera, valor, condiciones, mensaje, ejecutivo: { nombre: perfil?.nombre, cargo: perfil?.cargo, correo: perfil?.correo } };
    return canal === 'whatsapp'
      ? { asunto: '', texto: propuestaWhatsApp(datos), html: '', faltan: [], pide: [] }
      : { asunto: `${postulante.nombre?.split(' ')[0] ?? ''}, tu propuesta para estudiar ${carrera.nombre}`.replace(/^, /, 'Tu '), texto: propuestaTexto(datos), html: propuestaHtml({ ...datos, firmaHtml }), firma: firmaHtml, faltan: [], pide: [] };
  }
  const tpl = plantillaPara(plantillas, canal, tipo, extra.plantilla_id);
  if (!tpl) return { asunto: '', texto: '', html: '', faltan: ['mensaje'], pide: [] };
  // Remarketing no tiene versión de correo: usa el asunto del correo de "Recuperación de prospecto" y la firma.
  const asuntoTpl = tpl.asunto || (canal === 'outlook' && tipo === 'remarketing' ? plantillas.find((p) => p.canal === 'outlook' && p.categoria === 'reactivacion')?.asunto : '') || '';
  const cuerpoTpl = canal === 'outlook' && tpl.canal !== 'outlook' && !tpl.cuerpo.includes('{{firma}}') ? `${tpl.cuerpo}\n\n{{firma}}` : tpl.cuerpo;
  const base = construirContexto({ postulante, carrera, valores, perfil });
  const usados = campos(`${asuntoTpl} ${cuerpoTpl}`);
  const pide = usados.filter((k) => PREGUNTAS[k]).map((k) => ({ id: k, ...PREGUNTAS[k], valor: extra[k] ?? base[k] ?? '' }));
  // Solo la cotización muestra los valores con el descuento; ahí la promo no repite el monto.
  const descReal = tipo === 'propuesta' || tpl?.categoria === 'cotizacion' ? condiciones?.descArancel || 0 : 0;
  const ctx = { ...base, oferta_campana: ofertaCampana(base.valor_usado, { ...(condiciones?.campana ? { campana: condiciones.campana } : {}), descArancel: descReal }, { negrita: canal === 'whatsapp' }) || null };
  // {{oferta_campana_beca}}: detalle de la beca del masivo, con o sin la casilla de promoción (30-12-2026).
  // condiciones.campanaBeca la pasa Enviar siempre (sin importar campana.js: la extensión copia este archivo solo).
  if (cuerpoTpl.includes('oferta_campana_beca')) ctx.oferta_campana_beca = detalleBeca(base.valor_usado, condiciones?.campana || condiciones?.campanaBeca, { negrita: true }) || null;
  for (const p of pide) {
    const v = Array.isArray(p.valor) ? p.valor.map((d) => `- ${d}`).join('\n') : String(p.valor ?? '').trim();
    ctx[p.id] = v || null;
  }
  let texto = renderizar(cuerpoTpl, { ...ctx, firma: canal === 'outlook' ? '§FIRMA§' : ctx.firma });
  texto = sinEnlaces(texto);
  // Campaña vigente (Eduardo, 29-12-2026): la oferta con su contexto y plazo va en todo mensaje de la carrera,
  // aunque la plantilla no la nombre. Se pone antes de la pregunta final (o antes de la firma en correo).
  if (ctx.oferta_campana && !cuerpoTpl.includes('oferta_campana') && !['cierre', 'primer_contacto_general'].includes(tpl.categoria)) {
    const bloques = texto.split(/\n{2,}/);
    let pos = bloques.findIndex((x) => x.includes('§FIRMA§'));
    if (pos < 0) pos = bloques.length;
    const preg = bloques.slice(0, pos).map((x, i) => [x, i]).reverse().find(([x]) => /\?[^\w]*$/.test(x.trim()));
    if (preg) {
      pos = preg[1];
      // Si la pregunta final viene pegada a una frase de contexto («Vi que te interesa X. ¿Te ayudo…?»), se separan:
      // la promoción va después del contexto y justo antes de la pregunta, para que el texto siga un hilo.
      const b = bloques[pos]; const q = b.lastIndexOf('¿');
      if (q > 0 && b.slice(0, q).trim()) { bloques.splice(pos, 1, b.slice(0, q).trim(), b.slice(q).trim()); pos += 1; }
    } else if (pos > 0 && /^(quedo|saludos|un abrazo)/i.test(bloques[pos - 1].trim())) pos -= 1;
    // No repite el nombre de la carrera si el texto ya lo dijo.
    const yaNombra = carrera?.nombre && bloques.slice(0, pos).join(' ').includes(carrera.nombre);
    const integrada = ofertaCampana(base.valor_usado, { campana: condiciones.campana, descArancel: descReal }, { negrita: canal === 'whatsapp', integrado: true, carrera: yaNombra ? '' : carrera?.nombre || '', categoria: tpl.categoria || tipo });
    bloques.splice(Math.max(1, pos), 0, integrada || ctx.oferta_campana);
    texto = bloques.join('\n\n');
  }
  if (mensaje?.trim()) texto = texto.replace(/\n\n/, `\n\n${mensaje.trim()}\n\n`);
  const faltan = [...new Set([...texto.matchAll(/\[([a-záéíóúñ ]+)\]/gi)].map((m) => m[1]))];
  if (canal === 'whatsapp') return { asunto: '', texto: paraWhatsApp(texto), html: '', faltan, pide };
  // El asunto nunca lleva un dato sin completar (29-12-2026: salió «¿sigues pensando en estudiar [carrera]?»).
  const asunto = asuntoTpl ? renderizar(asuntoTpl, ctx).replace(/\s+(?:de|sobre|en|para)?\s*\[[^\]]+\]/gi, '').replace(/\s+([?!,.])/g, '$1').trim() : '';
  const html = textoAHtml(texto).replace(/<p[^>]*>§FIRMA§<\/p>|§FIRMA§/, firmaHtml);
  // Botón «Escríbeme por WhatsApp» del correo (Eduardo, 30-12-2026): mensaje del cliente al ejecutivo, ligado a este correo.
  const wspTpl = tpl.wsp_cliente || 'Hola {{ejecutivo_nombre}}, recibí tu correo{{#si carrera}} sobre {{carrera}}{{/si}} y quiero más información para matricularme.';
  const wspCliente = renderizar(wspTpl, ctx).replace(/\[[^\]]+\]/g, '').replace(/\*/g, '').replace(/\s+/g, ' ').trim();
  return { asunto, texto: texto.replace('§FIRMA§', ctx.firma), html, firma: firmaHtml, wspCliente, firmaTexto: canal === 'outlook' && texto.includes('§FIRMA§') ? ctx.firma : '', faltan, pide };
}

// Devuelve los datos que quedaron como «[campo]» sin completar (no toma enlaces [texto](url) ni casillas [ ] / [x]).
export function datosSinCompletar(texto = '') {
  return [...new Set([...String(texto).matchAll(/\[([a-záéíóúñ][a-záéíóúñ ]{2,40})\](?!\()/gi)].map((x) => `«[${x[1]}]»`))];
}

// Correo con malla (Eduardo, 30-12-2026): no se anuncia «Te adjunto la malla»; se invita a escribir.
export const invitaCorreo = (carrera = '') => `¿Quieres saber más${carrera ? ` sobre *${carrera}*` : ''}? Escríbeme y te cuento todo sobre la malla, el arancel, las becas, los plazos y el inicio de clases.`;
// Pone la línea de adjuntos/invitación antes del párrafo del botón de WhatsApp; si no hay, antes de la firma.
export function ponerLineaAdjunto(texto, linea, firmaTexto = '') {
  if (!linea || texto.includes('Te adjunto ') || texto.includes('Escríbeme y te cuento todo')) return texto;
  if (/\n\n[^\n]*bot[oó]n de WhatsApp/.test(texto)) return texto.replace(/\n\n([^\n]*bot[oó]n de WhatsApp)/, `\n\n${linea}\n\n$1`);
  if (firmaTexto && texto.includes(firmaTexto)) return texto.replace(firmaTexto, `${linea}\n\n${firmaTexto}`);
  return `${texto}\n\n${linea}`;
}
