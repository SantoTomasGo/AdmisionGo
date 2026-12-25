// Mensajes predeterminados y sugeridos para «Responder» en AdmisionGo Móvil (Eduardo, 25-12-2026).
// Reglas fijas y transparentes (sin IA): lee lo último que escribió el cliente y propone una plantilla de
// AdmisionGo o una respuesta de la guía de Admisión. Si no hay un tema claro, no sugiere nada: es preferible
// eso a proponer algo fuera de contexto. Nunca envía: solo deja el texto para revisar.
import guia from '../../data/respuestas-guia.json';
import { AUTO, BAJA } from './bandejas.js';
import { generar, ordenarPlantillas, plantillaPara } from './mensajes.js';
import { primerNombre } from './formato.js';
import { descuentoCampana } from './campana.js';
import { dentroDeUltimas24Horas, tieneSaludoInicial } from './saludos.js';

const norm = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const LLAMADA = 'Remarketing · ¿Te llamo?';

// [tema, expresión sobre el texto sin tildes, por qué se sugiere, qué se propone]
const TEMAS = [
  ['valores', /\bprecios?\b|\bvalor(es)?\b|\barancel|mensualidad|\bcuotas?\b|\bcostos?\b|\bcotiza|cuanto (cuesta|vale|sale|es\b|seria|hay que pagar|se paga|pago|tendria que pagar)/, 'Pregunta por valores', { categoria: 'cotizacion' }],
  ['gratuidad', /gratuidad|\bgratis\b/, 'Pregunta por gratuidad', { guia: 'gratuidad' }],
  ['beneficios', /\bbecas?\b|\bcae\b|\bfuas\b|\bdescuentos?\b|\bbeneficios?\b|financia|\bcreditos?\b/, 'Pregunta por becas o financiamiento', { guia: 'beneficios' }],
  ['paes', /\bpaes\b|\bpsu\b|\bpuntaje/, 'Pregunta por la PAES', { guia: 'paes' }],
  ['convalidar', /convalid|homolog|otra (universidad|institucion)|\bramos\b/, 'Pregunta por convalidar', { guia: 'convalidar' }],
  ['continuidad', /titulo tecnico|(soy|como) tecnic[oa]|tecnic[oa] titulad[oa]|continuidad/, 'Menciona un título técnico', { guia: 'continuidad' }],
  ['extranjero', /extranjer[oa]|otro pais|apostilla|pasaporte/, 'Menciona estudios en el extranjero', { guia: 'extranjero' }],
  ['practica', /\bpracticas?\b/, 'Pregunta por la práctica', { guia: 'practica' }],
  ['tiempo', /no tengo (mucho )?tiempo|poco tiempo|falta de tiempo|trabajo (y|todo|mucho|por|en|con) ?(no |el dia|turnos?)|\bturnos?\b/, 'Le preocupa el tiempo', { guia: 'tiempo' }],
  ['apoyo', /me da miedo|estudiar sol[oa]|nunca he estudiado (online|a distancia)|me cuesta estudiar/, 'Le preocupa estudiar a distancia', { guia: 'apoyo' }],
  ['inicio', /cuando (empieza|empiezan|comienza|comienzan|parten|parte|inicia|inician)|(inicio|fecha) de (clases|inicio)/, 'Pregunta cuándo comienzan las clases', { guia: 'inicio' }],
  ['validez', /validez|(titulo|online).{0,25}(es|son|sea) valid[oa]|mismo titulo/, 'Pregunta si el título es válido', { guia: 'validez' }],
  ['acreditacion', /acreditad|acreditacion/, 'Pregunta por la acreditación', { guia: 'acreditacion' }],
  ['modalidad', /\bhorarios?\b|modalidad|presencial|asincronic|(como|son|hay) (son )?(las )?clases|100 ?% online|es online|semipresencial/, 'Pregunta cómo son las clases', { guia: 'modalidad' }],
  ['matricula', /matricul|inscrib|inscripcion|postul|requisito|\bdocument|\bpapeles\b|que (se )?necesit/, 'Pregunta por requisitos o matrícula', { categoria: 'matricula' }],
  ['llamada', /llamame|llamarme|me (puede|puedes|podria|podrias) llamar|me llam(a|as|en|e)\b|por telefono/, 'Quiere que lo llamen', { plantilla: LLAMADA }],
  ['carrera', /\bmalla\b|cuanto dura|duracion|(mas|quiero|enviame|envieme|manda|necesito|solicito|recibir|tener) (la |mas |mucha )?info|me interesa|quiero estudiar|complete el formulario/, 'Pide información de la carrera', { categoria: 'presentacion_carrera' }],
];
const NO_INTERESA = /\bno (me interesa|estoy interesad[oa]|gracias)|ya no (quiero|me interesa)|ya me (matricule|inscribi)|ya estoy (matriculad|inscrit|estudiando)/;
const PAUSA = /lo voy a pensar|lo pensare|mas adelante|otro ano|proximo ano|por ahora no|no puedo (ahora|este ano)/;
const AFIRMA = /^(si|sii+|ok|okey|ya|dale|bueno|claro|perfecto|por favor|porfa|obvio|me parece|esta bien|de acuerdo|gracias|quiero|[,.!\s\u{1F300}-\u{1FAFF}]|\u{1F44D})+$/u;

const SALUDA = /^(hola+|holi|buen(os|as)|buen dia|dias|tardes|noches|que tal|como (esta|estas)|eduardo|don|[,.!?¿¡\s\u{1F300}-\u{1FAFF}])+$/u;

// Si solo contestó «sí» o «hola», el tema es lo último que le preguntamos nosotros.
const PREGUNTADO = [
  [/valores|cotizacion/, ['valores', { categoria: 'cotizacion' }]],
  [/fuas|financiamiento|beneficio|beca/, ['becas y financiamiento', { guia: 'beneficios' }]],
  [/continuidad/, ['continuidad de estudios', { guia: 'continuidad' }]],
  [/llamada|te llam|llamar/, ['una llamada', { plantilla: LLAMADA }]],
  [/matricul|completarla|reunir|documento/, ['la matrícula', { categoria: 'matricula' }]],
  [/informacion|\binfo\b|te la envio|dudas|te interesa/, ['información de la carrera', { categoria: 'presentacion_carrera' }]],
];

// Lo que está sin contestar: todos los mensajes seguidos del cliente después de nuestra última respuesta.
// Con una extensión anterior a 3.0.143 no viene la conversación: se usa solo el último mensaje.
// Si no está la conversación, nuestra última pregunta sale del historial de AdmisionGo (WhatsApp Web).
export function pendienteDe(aviso, historial = []) {
  const conv = Array.isArray(aviso?.conversacion) ? aviso.conversacion : [];
  let i = conv.length;
  while (i > 0 && conv[i - 1].dir === 'in') i -= 1;
  const entrantes = conv.slice(i).map((m) => m.texto).filter(Boolean);
  return { textos: entrantes.length ? entrantes : [aviso?.texto || ''], nuestro: (entrantes.length && i > 0 && conv[i - 1].texto) || historial.filter((h) => h.c === 'whatsapp').slice(0, 3).find((h) => /¿/.test(h.t || ''))?.t || '' };
}

// ¿Pidió la baja en algún mensaje de los que tenemos a la vista?
export const pidioBaja = (aviso) => [aviso?.texto, ...(aviso?.mensajes || []).map((m) => m.texto), ...(aviso?.conversacion || []).filter((m) => m.dir === 'in').map((m) => m.texto)].some((t) => BAJA.test(t || ''));

// Lo último que llegó es el saludo automático de una empresa: no hay a quién responder.
export const esAutomatico = (aviso) => AUTO.test(pendienteDe(aviso).textos.at(-1));
// Más de 24 horas desde que escribió: el chat del CRM ya no deja enviar texto libre.
export const ventanaCerrada = (aviso) => (aviso?.dias != null ? aviso.dias >= 1 : /ayer|\bd[ií]as?\b|semana|mes|a[nñ]o/i.test(aviso?.hace || ''));

const vigente = (g, ahora) => !g.hasta || new Date(ahora).toLocaleDateString('sv-SE') < g.hasta;

// Todas las opciones: respuestas de la guía + plantillas de WhatsApp de AdmisionGo.
export function opciones(plantillas, ahora = Date.now()) {
  const wsp = plantillas.filter((p) => p.canal === 'whatsapp').sort(ordenarPlantillas);
  return [
    ...guia.respuestas.filter((g) => vigente(g, ahora)).map((g) => ({ id: `g:${g.id}`, grupo: 'Respuestas de la guía de Admisión', nombre: g.nombre, categoria: g.categoria, guia: g })),
    ...wsp.filter((p) => p.categoria !== 'remarketing').map((p) => ({ id: p.id, grupo: 'Plantillas de WhatsApp', nombre: p.nombre, categoria: p.categoria, plantilla: p })),
    ...wsp.filter((p) => p.categoria === 'remarketing').map((p) => ({ id: p.id, grupo: 'Remarketing', nombre: p.nombre.replace(/^Remarketing · /, ''), categoria: p.categoria, plantilla: p })),
  ];
}

// { sugeridas: [{ ...opción, motivo }], alerta, nota }. Como máximo 3 sugeridas.
export function sugerir(aviso, plantillas, ahora = Date.now(), historial = []) {
  const { textos, nuestro } = pendienteDe(aviso, historial);
  if (textos.some((t) => BAJA.test(t))) return { sugeridas: [], alerta: 'Pidió que no le escriban más. No le respondas.', nota: '' };
  if (AUTO.test(textos.at(-1))) return { sugeridas: [], alerta: 'Parece la respuesta automática de una empresa, no del cliente.', nota: '' };
  const t = norm(textos.join(' \n '));
  if (NO_INTERESA.test(t)) return { sugeridas: [], alerta: 'Dice que no le interesa o que ya se matriculó: no insistas con una plantilla.', nota: '' };
  const lista = opciones(plantillas, ahora);
  const buscar = (que) => {
    if (que.guia) return lista.find((o) => o.id === `g:${que.guia}`);
    if (que.plantilla) return lista.find((o) => o.plantilla?.nombre === que.plantilla);
    const wsp = plantillas.filter((p) => p.canal === 'whatsapp' && p.categoria === que.categoria);
    const p = wsp.length ? plantillaPara(plantillas, 'whatsapp', que.categoria) : null;
    return p && lista.find((o) => o.id === p.id);
  };
  let hallados = TEMAS.filter(([, re]) => re.test(t)).map(([tema, , motivo, que]) => ({ tema, motivo, que }));
  // «Me interesa, ¿cuánto vale?»: manda la pregunta concreta, no el interés general.
  if (hallados.length > 1) hallados = hallados.filter((h) => h.tema !== 'carrera' || /\bmalla\b|dura/.test(t));
  // «¿Hay beca o gratuidad?»: la respuesta de beneficios ya incluye la gratuidad.
  if (hallados.some((h) => h.tema === 'beneficios')) hallados = hallados.filter((h) => h.tema !== 'gratuidad');
  if (!hallados.length && PAUSA.test(t)) hallados = [{ motivo: 'Quiere dejarlo para después: completa tú la respuesta', que: { categoria: 'objeciones' } }];
  const saluda = SALUDA.test(t);
  if (!hallados.length && (saluda || AFIRMA.test(t))) {
    if (!nuestro && !saluda) return { sugeridas: [], alerta: '', nota: 'Contestó muy corto y no tengo a la vista qué le preguntaste. Revisa el chat antes de elegir un mensaje.' };
    // La pregunta final de nuestro mensaje es la que está contestando.
    const pregunta = norm((nuestro.match(/¿[^?]*\?/g) || []).at(-1) || '');
    const de = PREGUNTADO.filter(([re]) => re.test(pregunta));
    // «directo»: no preguntó nada, así que la respuesta va sin «Gracias por tu consulta».
    hallados = de.map(([, [tema, que]]) => ({ tema, que, directo: true, motivo: `${!/[a-z]/.test(t) ? 'Espera tu respuesta' : saluda ? 'Te saludó' : 'Dijo que sí'}: le habías preguntado por ${tema}` }));
    if (hallados.length > 1) hallados = hallados.filter((h) => h.tema !== 'información de la carrera');
  }
  const vistos = new Set();
  const sugeridas = hallados.map(({ motivo, que, directo }) => { const o = buscar(que); return o && { ...o, motivo, directo }; })
    .filter((o) => o && !vistos.has(o.id) && vistos.add(o.id)).slice(0, 3);
  return { sugeridas, alerta: '', nota: sugeridas.length ? '' : 'No hay un mensaje que calce claramente con lo que escribió. Elige uno de la lista o escribe tu respuesta.' };
}

// Texto final de una opción con los datos del cliente. notas = lo que conviene revisar antes de enviar.
export function armar(opcion, { postulante, carrera = null, valores = [], perfil = {}, plantillas }) {
  const g = opcion.guia;
  const tpl = g ? plantillaPara(plantillas, 'whatsapp', g.categoria) : opcion.plantilla;
  const r = generar({ tipo: tpl?.categoria || opcion.categoria, canal: 'whatsapp', postulante, carrera, valores, perfil, plantillas,
    extra: { plantilla_id: tpl?.id, ...(g ? { respuesta: g.texto, consulta: g.tema, objeciones: g.tema } : {}) } });
  const notas = [];
  if (g?.fuente === 'secundaria') notas.push('Dato de MÍMIR (no oficial): confírmalo antes de prometer.');
  if (opcion.categoria === 'cotizacion' && carrera) {
    if (!valores.length) notas.push('No hay valores cargados para esta carrera.');
    else {
      if (valores.some((v) => v.estado !== 'verificado')) notas.push('Valores de MÍMIR (no oficial), sin descuento: confírmalos.');
      const c = descuentoCampana(carrera.nombre);
      if (c) notas.push(`Hay campaña vigente de ${c.porcentaje}% y no está incluida en el mensaje.`);
    }
  }
  if (opcion.categoria === 'beneficios') notas.push('Ojo: esta plantilla nombra la gratuidad, que no aplica a carreras online.');
  const texto = g && opcion.directo ? `Hola${postulante.nombre ? ` ${primerNombre(postulante.nombre)}` : ''} 👋\n\n${g.texto}` : r.texto;
  return { texto, notas };
}

// Espacios sin completar: «[respuesta]», «[carrera]». Con uno de estos no se puede enviar.
export const porCompletar = (texto) => [...new Set([...String(texto ?? '').matchAll(/\[([a-záéíóúñ ]+)\]/gi)].map((m) => m[1]))];

// ¿Ya lo saludamos en las últimas 24 horas? (conversación del CRM o historial de AdmisionGo)
export const yaSaludado = (aviso, historial = [], ahora = Date.now()) =>
  (aviso?.conversacion || []).some((m) => m.dir === 'out' && m.dias != null && m.dias < 1 && tieneSaludoInicial(m.texto))
  || historial.some((h) => ['whatsapp', 'outlook'].includes(h.c) && dentroDeUltimas24Horas(h.f, ahora) && tieneSaludoInicial(h.t));

// Plantillas del celular + las que Eduardo creó o editó en el PC (mandan estas últimas).
export function unirPlantillas(base = [], delPc = []) {
  const ids = new Set(delPc.map((p) => p.id));
  return [...base.filter((p) => !ids.has(p.id)), ...delPc];
}
