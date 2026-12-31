// Responder con IA (Eduardo, 31-12-2026): arma la respuesta para un chat de WhatsApp Web a partir de la
// conversación completa (lo leído en el chat + el historial guardado en AdmisionGo).
// Modo gratis (para todo el equipo): detecta qué pidió el cliente, elige la plantilla que corresponde entre las
// que ya existen y la completa con los datos de la carrera. Nunca inventa: si falta un dato, lo informa.
// Modo Claude (opcional): si hay una clave de la API en Mi cuenta, Claude redacta la respuesta con las mismas
// reglas; si falla o se acaban los créditos, vuelve solo al modo gratis.
import { generar } from './mensajes.js';
import { quitarSaludo, quitarPresentacion, tieneSaludoInicial, tienePresentacion } from './saludos.js';
import { descuentoCampana } from './campana.js';

const plano = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

// Qué quiere el cliente, de lo más importante a lo más general. Cada intención usa una plantilla existente.
export const INTENCIONES = [
  { id: 'baja', nombre: 'Pidió la baja', re: /(dar(me)? de baja|no me (escriban|contacten|manden)|deja(r)? de (escribir|enviar)|borr(en|ar) mi (numero|dato)|stop\b|no molest)/, clase: 'baja' },
  { id: 'no_interesa', nombre: 'No le interesa', re: /(no (me |le |nos )?interesa|no (va a |vamos a |voy a )?estudiar|no estudiara|no quiere estudiar|no gracias|ya (estoy estudiando|estudio|me matricule)|otra (universidad|institucion)|no por ahora|no puedo por ahora|mas adelante|el proximo ano)/, clase: 'no interesado', categoria: 'objeciones' },
  { id: 'beca', nombre: 'Pregunta por la beca', re: /(beca|descuento|rebaja|promocion|oferta)/, clase: 'interesado', nombre_plantilla: /respuesta: ¿cu[aá]l es la beca/i, categoria: 'remarketing' },
  { id: 'valores', nombre: 'Pregunta valores', re: /(precio|valor|cuanto (sale|cuesta|es|vale)|arancel|mensualidad|cuota|matricula cuesta|costo)/, clase: 'interesado', categoria: 'cotizacion', nombre_plantilla: /env[ií]o de cotizaci[oó]n/i, necesitaCarrera: true },
  { id: 'financiamiento', nombre: 'Pregunta financiamiento', re: /(financ|\bcae\b|credito|gratuidad|pagar en cuotas|forma de pago)/, clase: 'interesado', categoria: 'beneficios' },
  { id: 'requisitos', nombre: 'Pregunta requisitos', re: /(requisito|documento|que necesito|licencia|concentracion de notas|certificado)/, clase: 'interesado', categoria: 'remarketing', nombre_plantilla: /requisitos y documentos/i },
  { id: 'matricula', nombre: 'Quiere matricularse', re: /(matricul|inscrib|postul|como (empiezo|parto|comienzo)|si,? confirmo|confirmo|quiero (estudiar|entrar|empezar)|me interesa|si me interesa)/, clase: 'interesado', categoria: 'remarketing', nombre_plantilla: /comenzar matr[ií]cula/i },
  { id: 'horario', nombre: 'Pregunta modalidad u horario', re: /(horario|online|en linea|presencial|clases|trabaj|tiempo|cuando empieza|inicio de clases|fecha)/, clase: 'interesado', categoria: 'remarketing', nombre_plantilla: /estudiar y trabajar/i },
  { id: 'malla', nombre: 'Pregunta por la carrera', re: /(malla|ramos|asignaturas|que se estudia|duracion|cuanto dura|titulo)/, clase: 'interesado', categoria: 'presentacion_carrera', necesitaCarrera: true },
  { id: 'consulta', nombre: 'Otra consulta', re: /\?|consult|duda|info/, clase: 'interesado', categoria: 'consultas' },
];
const SIN_RESPUESTA = { id: 'retomar', nombre: 'No ha respondido', clase: 'sin respuesta', categoria: 'remarketing', nombre_plantilla: /retomar contacto/i };
const SALUDO_SOLO = { id: 'saludo', nombre: 'Solo saludó', clase: 'interesado', categoria: 'consultas' };

// Últimos mensajes del cliente después de nuestro último mensaje (lo que hay que responder).
export function porResponder(mensajes = []) {
  const out = [];
  for (let i = mensajes.length - 1; i >= 0; i -= 1) { if (mensajes[i].dir === 'out') break; if (mensajes[i].dir === 'in') out.unshift(mensajes[i]); }
  return out;
}

export function detectarIntencion(mensajes = []) {
  const ultimos = porResponder(mensajes);
  const algunaVez = mensajes.some((m) => m.dir === 'in');
  if (!ultimos.length) return algunaVez ? { ...SIN_RESPUESTA, id: 'seguimiento', nombre: 'Esperando su respuesta', categoria: 'seguimiento', nombre_plantilla: null } : SIN_RESPUESTA;
  const t = plano(ultimos.map((m) => m.texto).join('\n'));
  // La baja se busca en toda la conversación: si alguna vez la pidió, nunca más se le escribe.
  if (INTENCIONES[0].re.test(plano(mensajes.filter((m) => m.dir === 'in').map((m) => m.texto).join('\n')))) return INTENCIONES[0];
  const hit = INTENCIONES.slice(1).find((i) => i.re.test(t));
  if (hit) return hit;
  if (/^(hola|buen(as|os)|saludos|ok|gracias|si|ya|dale)\b/.test(t.trim()) && t.length < 40) return SALUDO_SOLO;
  return INTENCIONES.find((i) => i.id === 'consulta');
}

// ¿Ya hablamos hoy o en las últimas 24 h? Entonces no se saluda ni se presenta de nuevo (error típico de las IA).
export function conversacionEnCurso(mensajes = [], ahora = Date.now()) {
  const salientes = mensajes.filter((m) => m.dir === 'out' && m.fecha);
  const ult = salientes.at(-1);
  if (!ult) return false;
  return ahora - Date.parse(ult.fecha) < 24 * 3600000;
}

function elegirPlantilla(plantillas, intencion) {
  const wsp = plantillas.filter((p) => p.canal === 'whatsapp');
  if (intencion.nombre_plantilla) { const p = wsp.find((x) => intencion.nombre_plantilla.test(x.nombre || '')); if (p) return p; }
  return wsp.find((x) => x.categoria === intencion.categoria && !x.noPorDefecto) || wsp.find((x) => x.categoria === intencion.categoria) || null;
}

// Respuesta gratis. Devuelve { texto, intencion, clasificacion, plantilla, avisos[] }.
export function respuestaGratis({ mensajes = [], postulante = {}, carrera = null, valores = [], perfil = {}, plantillas = [], forzarCategoria = '', forzarSub = '' }) {
  const SUB = { beca: /respuesta: ¿cu[aá]l es la beca/i, requisitos: /requisitos y documentos/i, matricula: /comenzar matr[ií]cula/i, trabajar: /estudiar y trabajar/i, retomar: /retomar contacto/i };
  const intencion = forzarCategoria ? { id: 'elegida', nombre: 'Elegida por ti', clase: 'interesado', categoria: forzarCategoria, nombre_plantilla: SUB[forzarSub] || null } : detectarIntencion(mensajes);
  const avisos = [];
  if (intencion.clase === 'baja') return { texto: '', intencion, clasificacion: 'baja', avisos: ['Pidió la baja: no se le escribe. Queda en «No contactar».'] };
  let elegida = intencion;
  if (intencion.necesitaCarrera && !carrera) { avisos.push('No sé la carrera: respondo como consulta general.'); elegida = INTENCIONES.find((i) => i.id === 'consulta'); }
  // Sin valores oficiales cargados no se cotiza: se responde con la beca vigente (que sí tiene sus datos).
  if (elegida.id === 'valores' && !valores.length) { avisos.push('No hay valores oficiales cargados para esta carrera: respondo con la beca.'); elegida = INTENCIONES.find((i) => i.id === 'beca'); }
  let tpl = elegirPlantilla(plantillas, elegida);
  if (!tpl) return { texto: '', intencion, clasificacion: intencion.clase, avisos: [...avisos, `No hay una plantilla de WhatsApp para «${elegida.nombre}».`] };
  const pregunta = porResponder(mensajes).map((m) => m.texto).join(' ').slice(0, 200);
  const campana = descuentoCampana(carrera?.nombre);
  const armar = (t) => generar({ tipo: t.categoria, canal: 'whatsapp', postulante, carrera, valores, perfil, plantillas, condiciones: { campanaBeca: campana }, extra: { plantilla_id: t.id, consulta: '', objeciones: '' } });
  let gen = armar(tpl);
  // Sin carrera conocida (31-12-2026): una plantilla que necesita la carrera se cambia por una que no la pide
  // (primer contacto sin carrera o responder consulta), en vez de dejar al ejecutivo sin respuesta.
  if (!carrera && /\[[^\]]*carrera/i.test(gen.texto || '')) {
    const wsp = plantillas.filter((p) => p.canal === 'whatsapp');
    for (const alt of [wsp.find((p) => p.categoria === 'primer_contacto_general'), wsp.find((p) => p.categoria === 'consultas')].filter(Boolean)) {
      const g = armar(alt);
      if (g.texto && !/\[[^\]]*carrera/i.test(g.texto)) { tpl = alt; gen = g; avisos.push('No sé su carrera: usé una respuesta que se la pregunta.'); break; }
    }
  }
  let texto = gen.texto || '';
  const enCurso = conversacionEnCurso(mensajes);
  if (enCurso) {
    if (tieneSaludoInicial(texto)) texto = quitarSaludo(texto);
    if (tienePresentacion(texto)) texto = quitarPresentacion(texto);
  }
  // Una sola pregunta de cierre: la plantilla y la campaña a veces la traen dos veces.
  const CIERRE = '¿Comenzamos tu proceso de matrícula? Te guío paso a paso.';
  if (texto.includes(CIERRE)) { const i = texto.lastIndexOf(CIERRE); texto = texto.slice(0, i).replace(/¿Comenzamos tu proceso de matr[ií]cula\?\s*/g, '') + texto.slice(i); }
  // Sin nombre guardado se saluda sin nombre («Hola:»), nunca con «[primer nombre]».
  texto = texto.replace(/[ \t]*\[primer nombre\]/gi, '').replace(/[ \t]*\[nombre\]/gi, '');
  // Solo cuenta si un mensaje nuestro NOMBRA una carrera («Técnico en …», «Ingeniería en …»); pedir «indícame tu carrera»
  // no es nombrarla (31-12-2026: bloqueaba el seguimiento a quien nunca dijo su carrera).
  const NOMBRA_CARRERA = /\b(t[eé]cnico(\s+de\s+nivel\s+superior)?\s+en|ingenier[ií]a\s+(en|de)|licenciatura\s+en|contador\s+(p[uú]blico|auditor)|carrera\s+de\s+[A-ZÁÉÍÓÚ])/i;
  // Regla (Eduardo, 31-12-2026): un mensaje ambiguo o con datos sin completar nunca se deja preparado.
  const faltan = [...new Set([...texto.matchAll(/\[([^\]\n]{2,40})\]/g)].map((m) => m[1]))];
  if (faltan.length) {
    avisos.push(faltan.includes('respuesta')
      ? `No lo dejé preparado: la plantilla no sabe responder «${pregunta.slice(0, 80)}». Escríbelo tú o activa Claude en Mi cuenta.`
      : `No lo dejé preparado: falta ${faltan.join(', ')}. Complétalo en la ficha del cliente.`);
    return { texto: '', intencion, clasificacion: intencion.clase, plantilla: { id: tpl.id, nombre: tpl.nombre }, saludo: !enCurso, avisos, incompleto: true };
  }
  if (!carrera && /qu[eé] carrera te interesa/i.test(texto) && mensajes.some((m) => m.dir === 'out' && NOMBRA_CARRERA.test(m.texto || ''))) {
    avisos.push('No lo dejé preparado: ya le hablaste de una carrera y no la encontré en el catálogo. Guarda la carrera en la ficha del cliente.');
    return { texto: '', intencion, clasificacion: intencion.clase, plantilla: { id: tpl.id, nombre: tpl.nombre }, saludo: !enCurso, avisos, incompleto: true };
  }
  return { texto: texto.trim(), intencion, clasificacion: intencion.clase, plantilla: { id: tpl.id, nombre: tpl.nombre }, saludo: !enCurso, avisos };
}

// ---------- Claude (opcional, con la clave de la API del ejecutivo) ----------
const CLAVE_API = 'st-claude-api';
export const claudeConfig = () => { try { return JSON.parse(localStorage.getItem(CLAVE_API) || 'null'); } catch { return null; } };
export const guardarClaudeConfig = (c) => { try { if (c?.clave) localStorage.setItem(CLAVE_API, JSON.stringify(c)); else localStorage.removeItem(CLAVE_API); } catch { /* sin almacenamiento */ } };

const REGLAS = `Eres ejecutivo de Admisión de Santo Tomás Sede Online (Chile). Respondes por WhatsApp a un posible estudiante.
Reglas:
- Español de Chile, cercano y profesional. Mensajes cortos (máximo 90 palabras), sin emojis, sin listas largas.
- Venta consultiva: responde exactamente lo que preguntó, con un beneficio concreto, y termina con una sola pregunta que lo lleve a matricularse. Cierre preferido: «¿Comenzamos tu proceso de matrícula? Te guío paso a paso.»
- Nunca inventes precios, becas, fechas, requisitos ni datos de carreras: usa solo los DATOS que vienen abajo. Si no está el dato, di que se lo confirmas y pregunta lo que necesitas.
- Solo se vende modalidad online. Títulos en masculino. Horas en formato 24 h. No ofrezcas llamadas.
- Si ya conversaron en las últimas 24 horas, NO saludes ni te presentes de nuevo: continúa la conversación.
- No pidas cédula, licencia ni notas.
- Nunca menciones fuentes internas.
- Usa siempre los datos cruzados: si ya se sabe la carrera, nombra la carrera; nunca preguntes algo que ya está en DATOS o en la conversación. Nada ambiguo ni genérico.
- Nunca dejes textos entre corchetes ni datos por completar. Si falta un dato imprescindible, responde solo: FALTA <qué dato>.
- Si pidió la baja o no quiere que le escriban, responde solo: BAJA.
Devuelve únicamente el texto del mensaje.`;

const pesos = (n) => (Number(n) > 0 ? `${Math.round(Number(n)).toLocaleString('es-CL')}` : '');
export async function respuestaClaude({ mensajes = [], postulante = {}, carrera = null, valores = [], perfil = {}, base = null }) {
  const cfg = claudeConfig();
  if (!cfg?.clave) return null;
  // Se cuidan los tokens: solo los últimos 16 mensajes (recortados) y los datos de la carrera en pocas líneas.
  const conv = mensajes.slice(-16).map((m) => `${m.dir === 'in' ? 'Cliente' : m.dir === 'out' ? 'Ejecutivo' : 'Registro'}${m.fecha ? ` (${String(m.fecha).slice(0, 16).replace('T', ' ')})` : ''}: ${String(m.texto || '').replace(/\s+/g, ' ').slice(0, 400)}`).join('\n');
  // Siempre toda la información cruzada (Eduardo, 31-12-2026): cliente, carrera, valores, beca vigente y plazos.
  const v = valores.find((x) => x.anio === 2027) || valores[0];
  const camp = descuentoCampana(carrera?.nombre);
  const datos = [
    `Ejecutivo: ${perfil?.nombre || ''}`,
    `Cliente: ${postulante?.nombre || 'sin nombre (saluda sin nombre)'}${postulante?.estado ? ` · Estado en el seguimiento: ${postulante.estado}` : ''}${postulante?.trato ? ` · Trato: ${postulante.trato}` : ''}`,
    carrera ? `Carrera de interés: ${carrera.nombre}${carrera.institucion ? ` · ${carrera.institucion}` : ''} · Online${carrera.titulo ? ` · Título: ${carrera.titulo}` : ''}${carrera.duracion ? ` · Duración: ${carrera.duracion}` : ''}` : 'Carrera de interés: no se sabe aún (pregúntala)',
    v ? `Valores ${v.anio || ''} sin descuento: matrícula ${pesos(v.matricula)} · arancel anual ${pesos(v.arancel_anual)}${v.cuotas ? ` · ${v.cuotas} cuotas` : ''}` : '',
    camp ? `Beca/promoción vigente: ${camp.porcentaje}% de descuento en el arancel${camp.hasta ? ` · contrato firmado y pagado a más tardar el ${camp.hasta}` : ''}${camp.condicion ? ` · Condición: ${camp.condicion}` : ''}` : 'Beca/promoción vigente: ninguna (no ofrezcas descuentos)',
    base?.texto ? `Respuesta base aprobada (úsala como fuente de datos; no agregues datos que no estén aquí):\n${base.texto}` : '',
    `Conversación en curso (últimas 24 h): ${conversacionEnCurso(mensajes) ? 'sí' : 'no'}`,
  ].filter(Boolean).join('\n');
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': cfg.clave, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
    body: JSON.stringify({ model: cfg.modelo || 'claude-haiku-5-5', max_tokens: 400, system: REGLAS, messages: [{ role: 'user', content: `DATOS:\n${datos}\n\nCONVERSACIÓN:\n${conv}\n\nEscribe la respuesta al último mensaje del cliente.` }] }),
  });
  if (!r.ok) throw new Error(r.status === 401 ? 'La clave de Claude no es válida.' : r.status === 429 || r.status === 529 ? 'Claude está saturado o sin créditos.' : `Claude respondió ${r.status}.`);
  const j = await r.json();
  const texto = (j.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('').trim();
  return texto;
}

// Una sola entrada: intenta Claude (si está configurado) y siempre tiene el modo gratis de respaldo.
// Red de seguridad (31-12-2026, «Gracias por responder» a quien no respondió): un mensaje marcado como del cliente
// que trae nuestra presentación («Soy Eduardo Pérez, de Santo Tomás») o la firma del ejecutivo es nuestro.
export function corregirDireccion(mensajes = [], perfil = {}) {
  const nom = plano(String(perfil?.nombre || '').trim());
  const re = /\bsoy\s+[a-z]+(\s+[a-z]+)?,?\s+(ejecutiv[oa]\s+de\s+admision\s+)?de\s+santo\s+tomas\b/;
  return mensajes.map((m) => { if (m.dir !== 'in') return m; const t = plano(m.texto || ''); return re.test(t) || (nom.length > 5 && t.includes(nom)) ? { ...m, dir: 'out' } : m; });
}

export async function armarRespuesta(args0) {
  const args = { ...args0, mensajes: corregirDireccion(args0.mensajes, args0.perfil) };
  const base = respuestaGratis(args);
  if (base.clasificacion === 'baja' || args.soloGratis || args.forzarCategoria) return { ...base, fuente: 'plantilla' };
  if (!claudeConfig()?.clave) return { ...base, fuente: 'plantilla' };
  try {
    const t = await respuestaClaude({ ...args, base });
    if (/^\s*BAJA\s*$/i.test(t || '')) return { ...base, texto: '', clasificacion: 'baja', fuente: 'claude', avisos: ['Claude detectó que pidió la baja.'] };
    const falta = /^\s*FALTA\b(.*)/i.exec(t || '');
    if (falta || /\[[^\]\n]{2,40}\]/.test(t || '')) return { ...base, texto: '', fuente: 'claude', incompleto: true, avisos: [...base.avisos, `No lo dejé preparado: falta${falta ? falta[1] : ' completar datos'}.`] };
    if (t) return { ...base, texto: t, fuente: 'claude' };
  } catch (e) { base.avisos.push(`${e.message} Usé la plantilla.`); }
  return { ...base, fuente: 'plantilla' };
}
