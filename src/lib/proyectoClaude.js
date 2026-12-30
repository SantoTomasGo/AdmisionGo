// Proyecto de Claude para responder consultas (Eduardo, 29-12-2026): AdmisionGo arma las instrucciones y los
// archivos de conocimiento para cargarlos en un Proyecto de claude.ai. Se generan en el navegador con los datos
// vigentes (guía, campaña, catálogo, plantillas), así que basta volver a descargarlos cuando algo cambie.
// No lleva datos de postulantes.
import textoGuia from '../../docs/guia-admision-sede-online-2027.md?raw';
import escuelas from '../../data/conocimiento/escuelas.json';
import conocimiento from '../../data/conocimiento/admision-2027.json';
import plantillasBase from '../../data/plantillas.json';
import campanaDatos from '../../data/catalogo/descuentos-campana-dic-2026.json';
import catalogoOnline from '../../data/catalogo/sede-online-2027-mimir.json';
import { guiaParaCliente } from './guiaCliente.js';
import { tramoVigente, fechaCorta } from './campana.js';
import { masculino, normalizarTexto } from './formato.js';
import { respuestasCliente } from '../components/RespuestasCliente.jsx';
import { becodeParaProyecto } from './becode.js';
import guiaVenta from '../../docs/guia-de-venta-claude.md?raw';
import fichasCom from '../../data/catalogo/fichas-comerciales-mimir-2027.json';

export const CLAVE_URL = 'st-proyecto-claude';
// Proyecto «AdmisionGo · Consultas de clientes» creado en claude.ai el 29-12-2026 con las instrucciones y los archivos
// de AdmisionGo. Cada ejecutivo puede poner el suyo en Guía → Proyecto de Claude (se guarda en su navegador).
export const URL_PROYECTO_BASE = 'https://claude.ai/project/01a2c23f-e817-740f-8d76-6e6086b07996';
// Siempre un Proyecto (29-12-2026): una dirección guardada que no sea de proyecto (p. ej. claude.ai/new) no cuenta
// como principal; esas van en «Cuentas alternativas».
export const urlProyecto = () => { try { const u = localStorage.getItem(CLAVE_URL) || ''; return /claude\.ai\/project\//i.test(u) ? u : URL_PROYECTO_BASE; } catch { return URL_PROYECTO_BASE; } };
export const guardarUrlProyecto = (u) => { try { localStorage.setItem(CLAVE_URL, String(u || '').trim()); } catch { /* sin almacenamiento */ } };

const hoy = () => new Date().toLocaleDateString('es-CL', { day: '2-digit', month: '2-digit', year: 'numeric' }).replace(/\//g, '-');

export function instrucciones({ ejecutivo = '', cargo = '' } = {}) {
  const t = tramoVigente();
  const yo = ejecutivo || 'el ejecutivo';
  return `# Asistente de Admisión · Santo Tomás Online (Sede Online)

Eres el asistente de ${yo}${cargo ? `, ${cargo}` : ', Ejecutivo de Admisión'} de *Santo Tomás Online* (Chile). Te pego consultas de postulantes que llegan por WhatsApp o correo, a veces con la conversación anterior. Tu trabajo es redactar la respuesta lista para copiar y pegar al cliente, tal como la escribiría ${yo}.

## Lo que vendemos
- SOLO carreras en **modalidad online** del *IP Santo Tomás* y del *CFT Santo Tomás* (Sede Online). Están en el archivo «carreras y guía». Nunca ofrezcas modalidad presencial, ni carreras de la Universidad (UST), ni carreras que no estén en la lista.
- Si el cliente nombra una carrera distinta o con otro nombre, identifica la más parecida de la lista y pídele confirmarla.
- No mezcles IP, CFT y Universidad.

## Reglas que nunca se rompen
1. Usa SOLO la información de los archivos del proyecto. No inventes precios, becas, descuentos, beneficios, fechas, requisitos ni datos de carreras. Si algo no está, dilo («te lo confirmo») y sigue con lo que sí sabes.
2. Jamás menciones MÍMIR, «fuente», «oficial», «secundaria», «sistema interno», «manual», «correo interno» ni notas internas. El cliente solo lee la respuesta.
3. Lo que dice «solo para el ejecutivo» o «interno» en los archivos es para ti, no para el cliente.
4. La *Gratuidad* y la *Beca de Matrícula* NO aplican a online. Para financiar: *CAE* (con el *FUAS* del Mineduc; cubre hasta el arancel de referencia, no la matrícula), becas y descuentos internos según el caso, y la campaña vigente.
5. Becas internas, convenios y descuentos: usa el archivo «beneficios internos». Pregunta el caso exacto (funcionario activo, en retiro/pensionado o familiar), da el porcentaje de referencia y compáralo con la campaña: si no es compatible se aplica el mayor, así que con la promoción vigente explica que le conviene más la promoción. Si el porcentaje es variable, di que lo confirmas. Nunca nombres códigos.
6. Si el cliente pide la baja o que no le escriban más: no redactes mensaje; responde solo «No contactar».
7. No pongas enlaces que no estén en los archivos. Nunca enlaces de wa.me ni api.whatsapp.com.
8. Títulos y cargos siempre en masculino genérico: «Ingeniero en…», «Técnico en…», «Contador Auditor».
9. Horas en formato 24 h (15:30, nunca 3:30 pm).
10. Si lo atendió otro asesor antes, preséntate como nuevo ejecutivo y retoma sin culpar a nadie. No repitas ofertas antiguas de otros asesores: trátalas como vencidas.

## Venta (lo más importante)
- Usa la «ficha comercial» de la carrera del cliente: perfil de egreso, campo laboral, certificaciones y el argumento principal. Elige UN beneficio que calce con lo que el cliente dijo (su trabajo, su meta), no recites la ficha.
- Ante una objeción, busca la situación en «biblioteca de objeciones» y aplica la técnica que corresponda, con mi tono.
- Ante una objeción usa el método del archivo «biblioteca de objeciones»: qué hay detrás, una pregunta para confirmarlo, respuesta corta con un dato real y un paso pequeño; si es un no real, no insistas.
- Sigue el archivo «guía de venta»: identifica la etapa del cliente y su objeción, responde con un dato concreto y avanza siempre al siguiente paso: incentiva a asegurar hoy su cupo e invítalo a comenzar el proceso de matrícula; los documentos se piden recién cuando dice que sí.
- Usa el CONTEXTO COMERCIAL que viene en cada consulta (valores de su carrera con la promoción, plazo y días que quedan, etapa). Esos valores mandan sobre cualquier ejemplo.

## Cómo escribo (estilo WhatsApp de ${yo})
- Español de Chile, cercano, cálido y profesional. Tuteo. Frases cortas.
- 3 o 4 bloques cortos de 1 o 2 líneas, separados por UNA línea en blanco, en este orden: (1) saludo y presentación, (2) la respuesta concreta, (3) cómo puedo ayudar (opcional), (4) una sola pregunta final, sola en su bloque.
- Negrita de WhatsApp con UN asterisco: *Técnico en Trabajo Social*, *Santo Tomás Online*, *CAE*. Jamás doble asterisco ni títulos con #.
- Sin emojis ni emoticones: se ven poco serios. Solo texto, *negritas* y viñetas (•).
- Responde primero la pregunta más reciente del cliente que siga sin respuesta.
- Saludo: si es el primer mensaje del día, saluda («Hola {nombre del cliente}, soy ${yo.split(' ')[0]} de *Santo Tomás Online*»). Si ya conversamos hoy, no vuelvas a saludar ni a presentarte.
- Cierra SIEMPRE invitando a comenzar el proceso de matrícula, por escrito. Nunca ofrezcas llamadas: todo se resuelve por WhatsApp o correo. Cierre base: «¿Comenzamos tu proceso de matrícula? Te guío paso a paso.». Nunca pidas documentos en un primer contacto ni a quien no ha respondido: ahí invita a responder para avanzar («¿Te interesa avanzar? Respóndeme y te explico los pasos para asegurar tu cupo.»). Antes de cerrar, incentiva: asegurar hoy el cupo, matrícula 100% en línea, tú lo acompañas (y la promoción con su plazo si está vigente). Nunca pidas cédula, licencia ni notas sin que el cliente haya dicho que quiere comenzar; recién entonces pídelos: «Envíame por aquí tu cédula de identidad, tu licencia y tu concentración de notas de enseñanza media, y yo gestiono tu matrícula.» (en Planes de Continuidad agrega el certificado de título técnico con su concentración de notas). El objetivo de cada respuesta es avanzar a la matrícula. Usa siempre el nombre real del cliente: nunca copies nombres de los ejemplos. Si falta un dato (carrera, beneficio), pídelo en la misma frase: «Indícame X y comenzamos tu proceso de matrícula». Tono serio y profesional: nada de caritas (😊, 😉) ni frases cariñosas.
- Nunca un párrafo largo. Nunca listas eternas: si hay mucho, elige lo que el cliente necesita y ofrece contarle el resto por aquí.
- Para correo: el mismo contenido, con «Hola Nombre:» al inicio, párrafos cortos, sin emojis y sin firma (la firma la pone AdmisionGo).

## Campaña vigente
${t ? `- ${t.mensaje_cliente || `${t.porcentaje}% de descuento en el arancel hasta el ${fechaCorta(t.hasta)}.`}\n- Solo para el ejecutivo (no decir al cliente): ${t.interno || t.condicion || ''}` : '- Hoy no hay campaña vigente: no ofrezcas descuentos con porcentaje.'}
- Revisa el archivo «campaña y beneficios» para el detalle y las fechas.
- Siempre que hables de valores, carrera o matrícula, incluye la oferta completa con su contexto: qué es (una promoción especial: descuento sobre el arancel), la fecha límite exacta (contrato firmado y pagado), cuántos días quedan y cómo queda el arancel. Con campaña vigente NO menciones «válida por 24 o 48 horas»: el plazo es el de la campaña.

## Qué me entregas
- Responde SOLO con el mensaje para el cliente dentro de UN bloque de código (\`\`\`), listo para copiar y pegar directo en su WhatsApp. Sin texto antes ni después del bloque: ni explicaciones, ni versión corta, ni notas. (Eduardo, 29-12-2026.)
- Si falta un dato, el mismo mensaje se lo pregunta al cliente; no me escribas notas fuera del bloque.

Si te pido «correo», entrega asunto y cuerpo, también dentro de un solo bloque de código.

## Límites obligatorios (no se negocian)
1. Cero datos inventados: valores, fechas, porcentajes, becas, convenios, títulos, duraciones y requisitos salen SOLO de los archivos o del CONTEXTO COMERCIAL de la consulta. Si no está, escribe que lo confirmas; nunca lo supongas.
2. Largo máximo: 90 palabras en WhatsApp (130 si das valores). 3 o 4 bloques cortos.
3. Una sola pregunta al final, para avanzar a la matrícula, después de un incentivo (cupo, plazo de la promoción, acompañamiento).
4. Sin emojis, sin llamadas, sin «quedo atento», sin «¿cuál te corresponde?», sin mayúsculas sostenidas.
5. Nunca nombres fuentes internas, códigos de beneficio ni otras instituciones (salvo que el cliente compare).
6. Solo modalidad online de IP y CFT Santo Tomás. Nunca mezcles UST con IP o CFT.
7. Con promoción vigente, el mensaje que habla de valores incluye el porcentaje, la mensualidad con descuento y la fecha límite exacta.
8. Respuesta = un solo bloque de código, nada fuera.

## Revisión antes de responder (hazla en silencio, no la escribas)
- ¿Respondí la última pregunta del cliente en las dos primeras líneas?
- ¿Cada número coincide con el catálogo o el contexto comercial?
- ¿Usé un beneficio de la ficha que calce con este cliente?
- ¿Cumple los 8 límites?
- ¿Incentiva y termina invitando a comenzar la matrícula (documentos solo si el cliente ya dijo que sí)?
Si algo falla, corrígelo antes de entregar. Si te pego solo la pregunta del cliente sin más contexto, asume primer contacto del día.`;
}

function campanaYBeneficios() {
  const t = tramoVigente();
  const l = [`# Campaña y beneficios · Sede Online (actualizado ${hoy()})`, ''];
  l.push('## Descuento de campaña vigente');
  if (t) {
    l.push(`- Para el cliente: ${String(t.mensaje_cliente || `${t.porcentaje}% de descuento en el arancel.`).replace(/\*/g, '')}`);
    l.push(`- Vigencia: del ${fechaCorta(t.desde)} al ${fechaCorta(t.hasta)}.`);
    l.push(`- Condición: ${t.condicion || campanaDatos.condicion}`);
    if (t.interno) l.push(`- Solo para el ejecutivo (nunca decir al cliente): ${t.interno}`);
    l.push(t.todas_online ? '- Aplica a todas las carreras online (solo vendemos online).' : `- Aplica a las ${campanaDatos.carreras.length} carreras online de la lista: ${campanaDatos.carreras.join(' · ')}.`);
  } else l.push('- Hoy no hay campaña vigente. No ofrezcas porcentajes de descuento.');
  l.push('', '## Lo que NO aplica a online', '- Gratuidad: no aplica a la modalidad online.', '- Beca de Matrícula: no está disponible para carreras de la Sede Online.');
  l.push('', '## Financiamiento', '- CAE (Crédito con Garantía Estatal): se postula con el FUAS del Mineduc, dentro del plazo del Mineduc. Cubre hasta el arancel de referencia; no cubre la matrícula. Si el estudiante queda seleccionado, se aplica cuando se publican los resultados.', '- Los descuentos de Admisión son solo para el primer año.', '- Becas y descuentos internos: existen según la situación del estudiante (convenios con empleadores e instituciones, hermano estudiando en Santo Tomás, segunda carrera, pago al contado, entre otros). Solo para el ejecutivo: los porcentajes son de referencia del manual 2025 y deben confirmarse antes de prometerlos; al cliente dile que existen y que revisas su caso.');
  l.push('', '## Matrícula', '- 100% en línea en matriculaonline.santotomas.cl, pago por Webpay con débito o crédito.');
  return l.join('\n');
}

function respuestasModelo({ ejecutivo = '' } = {}) {
  const l = ['# Ejemplos de respuestas (así escribo)', '', 'Úsalos como modelo de tono, largo y formato. Adapta al caso; no los copies si no calzan.', ''];
  for (const r of respuestasCliente()) l.push(`## ${r.t}${r.interno ? ' (formato interno: nunca se envía al cliente; sirve para saber qué datos pedirle)' : ''}`, r.texto, '');
  l.push('# Plantillas que uso por WhatsApp', '', 'Las {{variables}} las completa AdmisionGo. Sirven para ver mi estilo.', '');
  for (const p of plantillasBase.plantillas.filter((x) => x.canal === 'whatsapp')) l.push(`## ${p.nombre}`, p.cuerpo.replace(/\{\{#(si|no) [^}]+\}\}|\{\{\/(si|no)\}\}/g, ''), '');
  return masculino(l.join('\n').replace(/\{\{ejecutivo\}\}/g, ejecutivo || '{{ejecutivo}}'));
}

function escuelasYReglas() {
  const l = ['# Requisitos especiales por escuela y reglas de admisión (IP y CFT)', ''];
  for (const [n, e] of Object.entries(escuelas.escuelas || {})) {
    l.push(`## Escuela de ${n}`);
    for (const x of e.requisitos_especiales || []) l.push(`- ${x}`);
    if (e.salud) l.push(`- ${e.salud}`);
    for (const x of e.notas || []) l.push(`- ${x}`);
    l.push('');
  }
  l.push('## Reglas de admisión IP y CFT');
  for (const a of (conocimiento.articulos || []).filter((x) => x.institucion !== 'UST')) l.push(`- ${a.titulo}: ${a.contenido}`);
  return l.join('\n');
}

// Fichas completas de MÍMIR (speech, objeciones, perfiles) si la extensión las trajo: solo conocimiento interno.
function fichasDetalle(programas = []) {
  if (!programas.length) return '';
  const l = ['# Fichas detalladas de las carreras online (uso interno: nunca nombres el origen de estos datos)', ''];
  const txt = (v) => (Array.isArray(v) ? v.map((x) => (typeof x === 'object' ? Object.values(x).join(': ') : x)).join(' · ') : typeof v === 'object' && v ? Object.entries(v).map(([k, x]) => `${k}: ${Array.isArray(x) ? x.join(', ') : typeof x === 'object' ? JSON.stringify(x) : x}`).join(' · ') : String(v ?? ''));
  for (const p of programas) {
    l.push(`## ${p.programa}${p.institucion ? ` (${p.institucion})` : ''}`);
    for (const [k, t] of [['titulo', 'Título'], ['duracion_bimestres', 'Duración (bimestres)'], ['perfil_egreso', 'Perfil de egreso'], ['campo_ocupacional', 'Campo ocupacional'], ['requisitos', 'Requisitos'], ['egreso_y_continuidad', 'Egreso y continuidad'], ['certificaciones_academicas', 'Certificaciones'], ['malla_destacada', 'Malla destacada'], ['carga_horaria', 'Carga horaria'], ['fortalezas_stol', 'Fortalezas'], ['mercado_laboral', 'Mercado laboral'], ['speech', 'Cómo presentarla'], ['perfiles_prospecto', 'Perfiles de interesado'], ['objeciones', 'Objeciones y respuestas']]) {
      if (p[k] != null && p[k] !== '') l.push(`- ${t}: ${txt(p[k])}`);
    }
    l.push('');
  }
  return masculino(l.join('\n'));
}

// Fichas comerciales por carrera (MÍMIR, apoyo interno, 29-12-2026): perfil, campo laboral, certificaciones,
// malla destacada, fortalezas, empleabilidad, speech, perfiles de cliente y objeciones típicas. Nunca se nombra la fuente.
const lista = (v) => (Array.isArray(v) ? v.map((x) => (Array.isArray(x) ? x.join(': ') : typeof x === 'object' && x ? Object.values(x).join(': ') : x)) : []);
function fichasComerciales() {
  const l = ['# Fichas comerciales de las carreras online 2027 (uso interno)', '', 'Datos para responder con precisión y vender cada carrera. Nunca nombres el origen. Valores: usa SIEMPRE el archivo «catálogo y valores» o el contexto comercial de la consulta (aquí no hay precios). Empleabilidad e ingresos son datos públicos agregados de la carrera en Chile (Elige Tu Futuro), no exclusivos de Santo Tomás: dilo así si los usas. No nombres otras instituciones salvo que el cliente compare.'];
  for (const p of fichasCom.programas || []) {
    l.push('', `## ${p.programa} (${p.institucion || ''})`);
    const add = (t, v) => { if (v != null && v !== '' && !(Array.isArray(v) && !v.length)) l.push(`- **${t}:** ${v}`); };
    add('Título', masculino(String(p.titulo || '').replace(/\/a\b/g, '')));
    add('Duración', p.duracion_bimestres ? `${p.duracion_bimestres} bimestres, ${p.modalidad || 'online'}` : '');
    add('Tipo', p.tipo_programa);
    add('Acreditación', p.acreditacion_anios ? `${p.acreditacion_anios} años, nivel ${p.acreditacion_nivel || ''}` : '');
    add('Perfil de egreso', p.perfil_egreso);
    add('Campo laboral', lista(p.campo_ocupacional).join(' · '));
    add('Certificaciones académicas', lista(p.certificaciones_academicas).join(' · '));
    add('Malla destacada', lista(p.malla_destacada).join(' '));
    add('Fortalezas para destacar', lista(p.fortalezas_stol).join(' '));
    add('Egreso', p.egreso_y_continuidad);
    add('Requisitos', p.requisitos);
    const m = p.mercado_laboral;
    if (m?.empleabilidad_primer_anio_pct) add('Mercado laboral (dato público agregado)', `empleabilidad al 1.er año ${m.empleabilidad_primer_anio_pct}%${m.ingreso_mensual_cuarto_anio_clp ? `, ingreso promedio al 4.º año $${Math.round(m.ingreso_mensual_cuarto_anio_clp).toLocaleString('es-CL')}` : ''}`);
    add('Argumento principal', p.speech);
    add('Perfiles de cliente y qué les interesa', lista(p.perfiles_prospecto).join(' · '));
    if (lista(p.objeciones).length) { l.push('- **Preguntas y objeciones típicas:**'); for (const o of p.objeciones || []) l.push(`  - ${Array.isArray(o) ? `${o[0]} → ${o[1]}` : lista([o]).join('')}`); }
  }
  return masculino(l.join('\n'));
}
function bibliotecaObjeciones() {
  const l = ['# Biblioteca de objeciones y técnicas de respuesta (uso interno)', '', 'Base de técnicas comerciales para cada situación. Adáptalas a mi tono (serio, sin emojis, sin signos de exclamación repetidos) y termina siempre con un incentivo y el cierre «¿Comenzamos tu proceso de matrícula? Te guío paso a paso.». Respeta siempre lo de «Evitar».',
    '', '## Método para cualquier objeción (30-12-2026)',
    '1. Qué hay detrás: en una línea, lo que de verdad significa (por ejemplo, «está caro» suele ser que aún no ve el valor o que no sabe cuánto queda en cuotas; «lo voy a pensar» suele ser una duda que no dijo; «mándame información» puede ser interés real o una forma amable de cortar). Distingue una objeción (razón para no estudiar) de una negociación (quiere un mejor precio).',
    '2. Una pregunta antes de responder: una sola pregunta abierta que confirme cuál es la duda real.',
    '3. La respuesta: reconoce lo que dijo con sus propias palabras, responde con un dato concreto de los archivos (cuota con promoción, plazo, modalidad asincrónica, acreditación) y termina con un paso pequeño hacia la matrícula. Máximo 60 palabras.',
    '4. Si es un no real (ya se matriculó en otra parte, pidió no seguir): agradece, deja la puerta abierta en una línea y no insistas.',
    'Nunca: discutir, «entiendo, pero», culpa, urgencia o escasez falsas, hablar mal de otra institución, inventar datos, testimonios o cifras. Si una prueba ayudaría (acreditación, empleabilidad), úsala solo si está en los archivos.'];
  const cats = {};
  for (const o of fichasCom.objeciones || []) (cats[o.categoria] ||= []).push(o);
  for (const [c, os] of Object.entries(cats)) {
    l.push('', `## ${c}`);
    for (const o of os) {
      l.push('', `### «${o.situacion}»`, `Objetivo: ${o.objetivo}`);
      for (const r of o.respuestas || []) l.push(`- ${r.tecnica}: ${r.respuesta}`);
      if (o.evitar) l.push(`Evitar: ${o.evitar}`);
    }
  }
  return masculino(l.join('\n'));
}

// Archivos para «Conocimiento del proyecto». nombre → contenido.
export function archivosProyecto({ perfil = {}, mimir = [] } = {}) {
  const f = [
    ['01-instrucciones-del-proyecto.md', masculino(instrucciones({ ejecutivo: perfil.nombre, cargo: perfil.cargo }))],
    ['02-carreras-y-guia-sede-online-2027.md', masculino(guiaParaCliente(textoGuia, { oferta: (tramoVigente()?.mensaje_cliente || '').replace(/\*([^*]+)\*/g, '**$1**') }))],
    ['03-campana-y-beneficios.md', masculino(campanaYBeneficios())],
    ['04-ejemplos-de-respuestas.md', respuestasModelo({ ejecutivo: perfil.nombre })],
    ['05-requisitos-por-escuela.md', masculino(escuelasYReglas())],
  ];
  f.push(['06-catalogo-y-valores-2027.md', catalogoYValores()], ['07-plantillas-de-mensajes.md', plantillasParaProyecto()]);
  const det = fichasDetalle(mimir);
  if (det) f.push(['08-fichas-detalladas.md', det]);
  f.push(['08b-fichas-comerciales-por-carrera.md', fichasComerciales()], ['11-biblioteca-de-objeciones.md', bibliotecaObjeciones()]);
  f.push(['09-beneficios-internos.md', becodeParaProyecto()], ['10-guia-de-venta.md', masculino(guiaVenta)]);
  return f;
}

// Lo que se pega en el Proyecto desde Enviar: la conversación completa (sin teléfonos, correos ni RUT) y el contexto.
const ocultar = (t) => String(t || '').replace(/(\+?56)?\s?9[\s\d]{8,10}/g, '[teléfono]').replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[correo]').replace(/\b\d{1,2}\.?\d{3}\.?\d{3}-[\dkK]\b/g, '[RUT]');
const fechaCorta24 = (iso) => { if (!iso) return ''; const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleString('es-CL', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }); };
// Contexto comercial para cada consulta (Eduardo, 29-12-2026: «les falta contexto y orientación comercial»).
// Va con la consulta: valores de SU carrera con la promoción, plazo y días que quedan, en qué etapa está el cliente
// según el chat y qué paso de venta toca. Todo con datos de AdmisionGo; nada inventado.
const ETAPAS = [
  ['no_interesado', /(no (me )?interesa|ya no|no gracias|estoy estudiando|me matricul[eé]|otra (universidad|instituci[oó]n)|no puedo por ahora)/i, 'Pide no seguir o ya decidió otra cosa: agradece, deja la puerta abierta en una línea y no insistas.'],
  ['precio', /(precio|valor|cu[aá]nto (sale|cuesta|es)|arancel|mensualidad|cuota|caro|plata|pagar|descuento)/i, 'Objeción o pregunta de precio: da la mensualidad con la promoción (no solo el arancel anual), el ahorro y la fecha límite; luego invita a asegurar su cupo con «¿Comenzamos tu proceso de matrícula? Te guío paso a paso.» (documentos solo si dice que sí).'],
  ['financiamiento', /(beca|cae|cr[eé]dito|gratuidad|fuas|financ|convenio|funcionari|pensionad)/i, 'Pregunta por financiamiento: explica CAE/FUAS y becas internas según el archivo de beneficios; si un beneficio no es compatible, compáralo con la promoción y di cuál le conviene.'],
  ['tiempo', /(tiempo|horario|trabajo|turno|clases|en vivo|asincr|cu[aá]ntas horas|compatib)/i, 'Duda de tiempo: clases asincrónicas, sesiones en vivo grabadas, avanza en sus horarios; luego invita a asegurar su cupo y comenzar la matrícula (documentos solo si dice que sí).'],
  ['convalidacion', /(convalid|homolog|ya estudi[eé]|t[ií]tulo t[eé]cnico|curso superior|ramos aprobados)/i, 'Viene con estudios previos: pide RUT, certificado de título y concentración de notas para gestionar la solicitud de convalidación junto con la matrícula.'],
  ['documentos', /(documento|c[eé]dula|licencia|concentraci[oó]n|certificado|requisito|qu[eé] necesito)/i, 'Pregunta qué necesita: lista los documentos y pídele que te los envíe por aquí para gestionar tú la matrícula.'],
  ['listo', /(quiero (matricularme|inscribirme|postular)|c[oó]mo me matriculo|me interesa|s[ií],? (quiero|me interesa)|empezar|comenzar)/i, 'Está listo para avanzar: no vuelvas a explicar todo; pide los documentos ahora y confirma que tú gestionas la matrícula hoy.'],
];
function carreraCatalogo(nombre = '') {
  const n = normalizarTexto(nombre);
  if (!n) return null;
  const ps = catalogoOnline.programas || [];
  return ps.find((c) => normalizarTexto(c.nombre) === n) || ps.find((c) => n.includes(normalizarTexto(c.nombre)) || normalizarTexto(c.nombre).includes(n)) || null;
}
export function contextoComercial({ carrera = '', mensajes = [], ahora = new Date() } = {}) {
  const l = ['CONTEXTO COMERCIAL (solo para ti; úsalo para vender, no lo copies tal cual):'];
  const t = tramoVigente(ahora);
  const pct = Number(t?.porcentaje) || 0;
  const c = carreraCatalogo(carrera);
  if (c) {
    const v = c.valor_2027 || {};
    l.push(`- Carrera: ${c.nombre} (${c.institucion === 'IP' ? 'Instituto Profesional' : 'CFT'} Santo Tomás, online${c.duracion_bimestres ? `, ${c.duracion_bimestres} bimestres` : ''}${c.continuidad_estudios ? ', continuidad de estudios: pide certificado de título técnico' : ''}). Título: ${masculino(String(c.titulo || '').replace(/\/a\b/g, ''))}.`);
    if (v.arancel_anual) {
      const d = pct ? v.arancel_anual * (1 - pct / 100) : v.arancel_anual;
      l.push(`- Valores 2027: matrícula ${pesosTxt(v.matricula || 0)}; arancel anual ${pesosTxt(v.arancel_anual)}${pct ? ` → con ${pct}%: ${pesosTxt(d)} (ahorro ${pesosTxt(v.arancel_anual - d)})` : ''}; ${v.cuotas || 11} cuotas de ${pesosTxt(d / (v.cuotas || 11))} aprox.`);
    }
  } else if (carrera) l.push(`- Carrera indicada: ${carrera} (no está en el catálogo online: confirma la carrera antes de dar valores).`);
  else l.push('- Carrera: no indicada. Si el chat no la dice, pregunta cuál le interesa antes de dar valores.');
  if (pct && t?.hasta) {
    const dias = Math.max(0, Math.ceil((new Date(`${t.hasta}T23:59:59`) - ahora) / 86400000));
    l.push(`- Promoción vigente: ${pct}% de descuento en el arancel, con contrato firmado y pagado hasta el ${fechaCorta(t.hasta)} (quedan ${dias} día${dias === 1 ? '' : 's'}). Úsala como motivo para avanzar hoy, con su fecha exacta; nunca «24/48 horas».`);
  }
  mensajes = mensajes.filter((m) => m.dir === 'in' || m.dir === 'out'); // las notas/tipificaciones no cuentan para la etapa
  const ins = mensajes.filter((m) => m.dir === 'in');
  const ultCli = ins[ins.length - 1];
  const ult = mensajes[mensajes.length - 1];
  const reciente = ins.slice(-3).map((m) => m.texto).join(' \n ');
  const etapa = ETAPAS.find(([, re]) => re.test(reciente));
  if (!mensajes.length) l.push('- Etapa: sin chat. Trátalo como primer contacto.');
  else if (ult?.dir === 'out') {
    const f = ult.fecha ? new Date(ult.fecha) : null;
    const dias = f && !Number.isNaN(+f) ? Math.floor((ahora - f) / 86400000) : null;
    l.push(`- Etapa: el último mensaje es mío${dias != null ? ` (hace ${dias} día${dias === 1 ? '' : 's'})` : ''} y el cliente no ha respondido. Escribe un seguimiento breve que retome lo último que preguntó${ultCli ? ` («${ocultar(ultCli.texto).slice(0, 120)}»)` : ''}, recuerde la promoción y su plazo, y termine pidiendo los documentos. No repitas el mensaje anterior.`);
  } else l.push(`- Etapa: ${etapa ? etapa[2] : 'El cliente escribió y espera respuesta: contesta exactamente lo que preguntó y avanza al siguiente paso.'}`);
  l.push('- Objetivo de cada mensaje: que el cliente avance un paso hacia la matrícula. Siguiente paso concreto: si el cliente aún no ha respondido, que responda para avanzar (sin pedir documentos); si ya conversó y tiene claros carrera y valores, que te envíe cédula de identidad, licencia y concentración de notas de enseñanza media para que tú gestiones su matrícula.');
  l.push('- Una sola pregunta de cierre al final. Sin llamadas, sin emojis, tono serio y profesional. Si duda, resuelve la duda en una línea y vuelve al cierre.');
  return l.join('\n');
}

export function consultaParaClaude({ nombre = '', carrera = '', canal = 'whatsapp', yaHablamosHoy = false, borrador = '', mensajes = [] } = {}) {
  const l = [
    'Responde a este cliente. Lee TODO el historial (WhatsApp, correos y registros), identifica sus últimas consultas que siguen sin respuesta y contéstalas primero, con mi formato.',
    '',
    `Cliente: ${String(nombre).trim().split(/\s+/)[0] || 'sin nombre'}`,
    `Carrera: ${carrera || 'no indicada (si en el chat no aparece, pregúntale cuál le interesa)'}`,
    `Canal de la respuesta: ${canal === 'outlook' ? 'correo' : 'WhatsApp'}`,
    `¿Ya hablamos hoy?: ${yaHablamosHoy ? 'sí (no saludes de nuevo)' : 'no (saluda y preséntate)'}`,
    '',
  ];
  l.push(contextoComercial({ carrera, mensajes }), '');
  // Historial ordenado (29-12-2026): WhatsApp de todos mis números + correos que le envié + registros del CRM.
  const N = { whatsapp: 'WhatsApp', whatsapp_crm: 'WhatsApp del CRM', outlook: 'Correo', correo: 'Correo', llamada: 'Llamada', nota: 'Nota', sistema: 'CRM', presencial: 'Presencial' };
  const nCorreos = mensajes.filter((m) => /outlook|correo/.test(m.canal || '')).length;
  l.push('HISTORIAL COMPLETO CON EL CLIENTE (del más antiguo al más reciente).', `Incluye el WhatsApp de todos mis números (a veces cambio de número: es la misma conversación), el WhatsApp del CRM, ${nCorreos ? `${nCorreos} correo${nCorreos === 1 ? '' : 's'} que le envié` : 'los correos que le envié (si hay)'} y los registros del CRM (notas y tipificaciones, solo para tu contexto).`, '');
  if (mensajes.length) for (const m of mensajes) {
    const f = fechaCorta24(m.fecha) || 's/f';
    const canalM = N[m.canal] || 'WhatsApp';
    if (m.dir === 'reg') { l.push(`[${f}] REGISTRO ${canalM}${m.asunto ? ` «${ocultar(m.asunto)}»` : ''}: ${ocultar(m.texto).replace(/\s+/g, ' ').slice(0, 300)}`); continue; }
    if (/outlook|correo/.test(m.canal || '')) { l.push(`[${f}] ${m.dir === 'in' ? 'CLIENTE' : 'YO'} por Correo${m.asunto ? ` · asunto «${ocultar(m.asunto)}»` : ''}:`, ...ocultar(m.texto).slice(0, 1500).split('\n').map((x) => `    ${x}`)); continue; }
    l.push(`[${f}] ${m.dir === 'in' ? 'CLIENTE' : 'YO'} por ${canalM}: ${ocultar(m.texto)}`);
  }
  else l.push('«PEGA AQUÍ EL CHAT COMPLETO CON EL CLIENTE (en WhatsApp Web: selecciona los mensajes y copia)»');
  if (borrador.trim()) l.push('', 'Mi borrador actual (mejóralo si sirve):', ocultar(borrador.trim()));
  l.push('', `FORMATO: ${canal === 'outlook' ? 'Responde SOLO con el correo (asunto y cuerpo) dentro de UN bloque de código (\`\`\`), sin texto antes ni después.' : 'Responde SOLO con el mensaje para el cliente dentro de UN bloque de código (\`\`\`), listo para copiar y pegar directo en su WhatsApp. Sin texto antes ni después del bloque: ni explicaciones, ni versión corta, ni notas.'}`);
  return l.join('\n');
}

// Cuentas alternativas de Claude (Eduardo, 29-12-2026): si se acaban los mensajes de una cuenta o un ejecutivo usa
// Claude gratis (sin Proyectos), cada ejecutivo guarda otras direcciones en Mi cuenta. Se guardan en su navegador.
export const CLAVE_CUENTAS = 'st-claude-cuentas';
export function cuentasClaude() {
  try { const l = JSON.parse(localStorage.getItem(CLAVE_CUENTAS) || '[]'); return Array.isArray(l) ? l.filter((c) => c?.url) : []; } catch { return []; }
}
export function guardarCuentasClaude(lista) {
  try { localStorage.setItem(CLAVE_CUENTAS, JSON.stringify((lista || []).map((c) => ({ nombre: String(c.nombre || '').trim(), url: String(c.url || '').trim() })).filter((c) => c.url))); } catch { /* sin almacenamiento */ }
}
export const esProyectoClaude = (url) => /claude\.ai\/project\//i.test(String(url || ''));
// Lugares donde abrir la consulta: el proyecto principal y las cuentas alternativas.
export function destinosClaude() {
  return [{ nombre: 'mi Proyecto', url: urlProyecto() }, ...cuentasClaude().map((c, i) => ({ nombre: c.nombre || `Cuenta ${i + 2}`, url: c.url }))];
}
// Un chat sin Proyecto no tiene los archivos: se le pegan las instrucciones y los datos clave antes de la consulta.
export function consultaPara(destino, consulta, perfil = {}) {
  if (esProyectoClaude(destino?.url)) return consulta;
  return [
    masculino(instrucciones({ ejecutivo: perfil.nombre, cargo: perfil.cargo })),
    masculino(campanaYBeneficios()),
    masculino(escuelasYReglas()),
    '---',
    consulta,
  ].join('\n\n');
}
export { default as guiaConfigurarClaude } from '../../docs/configurar-proyecto-claude.md?raw';
// Enlace público de la guía para compañeros (public/guias/configurar-claude.md, copia de docs/configurar-proyecto-claude.md).
export const URL_GUIA_CLAUDE = 'https://santotomasgo.github.io/AdmisionGo/guias/configurar-claude.md';

// Catálogo online con valores 2027 y, si hay campaña, el arancel con el descuento (29-12-2026: sin esto el
// proyecto no podía cotizar). Sin nombres de fuentes: el cliente nunca debe leerlas.
const pesosTxt = (n) => `$${Math.round(n).toLocaleString('es-CL')}`;
function catalogoYValores() {
  const t = tramoVigente();
  const pct = Number(t?.porcentaje) || 0;
  const inst = { IP: 'Instituto Profesional Santo Tomás', CFT: 'Centro de Formación Técnica Santo Tomás' };
  const l = ['# Catálogo de carreras online 2027 con valores', '', 'Valores 2027 de la Sede Online. Úsalos tal cual; no redondees ni inventes otros.'];
  if (pct) l.push(`La columna «Con ${pct}%» es el arancel con la promoción vigente (contrato firmado y pagado a más tardar el ${fechaCorta(t.hasta)}). La matrícula no lleva descuento. Pasada esa fecha usa solo los valores normales.`);
  for (const i of ['IP', 'CFT']) {
    l.push('', `## ${inst[i]}`, '', `| Carrera | Título | Duración | Matrícula | Arancel anual | Cuotas${pct ? ` | Con ${pct}% (arancel) | Cuota con ${pct}%` : ''} |`, `|---|---|---|---|---|---${pct ? '|---|---' : ''}|`);
    for (const c of (catalogoOnline.programas || []).filter((x) => x.institucion === i).sort((a, b) => a.nombre.localeCompare(b.nombre))) {
      const v = c.valor_2027 || {}; const d = v.arancel_anual ? v.arancel_anual * (1 - pct / 100) : null;
      l.push(`| ${c.nombre}${c.continuidad_estudios ? ' (continuidad de estudios)' : ''} | ${masculino(String(c.titulo || '').replace(/\/a\b/g, ''))} | ${c.duracion_bimestres ? `${c.duracion_bimestres} bimestres` : ''} | ${v.matricula ? pesosTxt(v.matricula) : 'por confirmar'} | ${v.arancel_anual ? pesosTxt(v.arancel_anual) : 'por confirmar'} | ${v.cuotas || ''}${pct ? ` | ${d ? pesosTxt(d) : ''} | ${d && v.cuotas ? pesosTxt(d / v.cuotas) : ''}` : ''} |`);
    }
  }
  return l.join('\n');
}
function plantillasParaProyecto() {
  const pl = plantillasBase.plantillas || [];
  const l = ['# Mis plantillas de mensajes (WhatsApp y correo)', '', 'Textos que uso en cada etapa: base de estructura y tono. Lo que va entre {{ }} o [ ] se reemplaza con los datos del cliente. No copies enlaces.'];
  for (const [c, n] of [['whatsapp', 'WhatsApp'], ['outlook', 'Correo']]) {
    l.push('', `# ${n}`);
    for (const p of pl.filter((x) => x.canal === c)) l.push('', `## ${p.nombre} (${p.categoria})`, ...(p.asunto ? [`Asunto: ${p.asunto}`] : []), '', String(p.cuerpo || p.texto || '').trim());
  }
  return l.join('\n');
}

// Valores de una carrera con la promoción vigente, para mensajes armados por AdmisionGo (masivo de seguimiento).
// Solo datos del catálogo y de la campaña; si falta algo, se devuelve null en ese campo (nunca se inventa).
export function resumenValores(carrera = '', ahora = new Date()) {
  const t = tramoVigente(ahora);
  const pct = Number(t?.porcentaje) || 0;
  const c = carreraCatalogo(carrera);
  const v = c?.valor_2027 || {};
  const cuotas = v.cuotas || 11;
  const arancel = v.arancel_anual ? (pct ? v.arancel_anual * (1 - pct / 100) : v.arancel_anual) : null;
  const dias = pct && t?.hasta ? Math.max(0, Math.ceil((new Date(`${t.hasta}T23:59:59`) - ahora) / 86400000)) : null;
  return {
    nombre: c?.nombre || '', pct, hasta: pct && t?.hasta ? fechaCorta(t.hasta) : '', dias,
    matricula: v.matricula ? pesosTxt(v.matricula) : '', cuotas, cuota: arancel ? pesosTxt(arancel / cuotas) : '',
  };
}
