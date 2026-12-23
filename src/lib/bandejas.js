// Bandejas del CRM (Outbound y Meta) leídas por la extensión: prioridad y respuesta sugerida por lead.
// Reglas fijas y transparentes (sin IA, sin costo). Nunca inventa datos: solo sugiere qué plantilla de
// AdmisionGo usar y avisa cuando un asesor anterior ofreció beneficios que hay que confirmar si siguen vigentes.

export const PRIORIDADES = [
  ['responder', 'Responder ahora', 'Escribió y nadie le ha contestado', '#F26549'],
  ['nuevo_interes', 'Volvió a pedir información', 'Llenó el formulario y solo recibió la respuesta automática', '#E08A00'],
  ['matricula', 'Cerrar matrícula', 'Está en proceso de matrícula o esperando documentos', '#004F45'],
  ['retomar', 'Retomar conversación', 'Respondió antes; lo último lo enviamos nosotros', '#008272'],
  ['reactivar', 'Reactivar', 'Nunca ha respondido un mensaje', '#009C88'],
  ['esperar', 'Esperar', 'Se le escribió hace menos de 48 h (regla anti-spam del CRM)', '#8A9A96'],
  ['auto', 'Respuesta automática', 'Contestó un bot de WhatsApp Business, no una persona: no trabajar', '#a3263a'],
  ['baja', 'No contactar', 'Pidió la baja: la extensión ya no le escribe', '#a3263a'],
  ['cerrado', 'Cerrados', 'Matriculado o perdido', '#B5BFBC'],
];
const ORDEN = Object.fromEntries(PRIORIDADES.map(([id], i) => [id, i]));

const INTENCIONES = [
  ['cotizacion', /precio|valor|cu[aá]nto|arancel|mensualidad|cuota|costo|descuento|beca|beneficio|gratuidad|cae\b|financ/i, 'Pregunta por valores o beneficios: cotiza con el cotizador (valores con su fuente).'],
  ['matricula', /matr[ií]cul|inscrib|postul|document|pagar|pago|c[oó]mo (me )?(ingreso|entro)|requisito/i, 'Quiere avanzar: explícale los pasos de matrícula.'],
  ['objeciones', /no me interesa|no gracias|ya estudio|no puedo|m[aá]s adelante|otro a[nñ]o|no tengo (plata|tiempo|dinero)|lo voy a pensar|despu[eé]s/i, 'Tiene una objeción: respóndela sin presionar.'],
  ['consultas', /horario|clase|online|modalidad|duraci[oó]n|malla|t[ií]tulo|semestre|convalid|sede|presencial|\?/i, 'Hizo una pregunta: respóndela con la información de la carrera.'],
  ['presentacion_carrera', /s[ií],? ?confirmo|^s[ií]\b|me interesa|informaci[oó]n|quiero/i, 'Mostró interés: preséntale la carrera.'],
];

// Frases del cliente que significan «no me escriban más».
export const BAJA = /(d[ae]rme de baja|d[eé]nme de baja|dar de baja|de baja|^\s*(baja|stop|basta)\s*[.!]*\s*$|no me (escriban|escribas|contacten|contactes|llamen|molesten|manden|env[ií]en)|dejen de (escribir|mandar|enviar|llamar|molestar)|no quiero (recibir|que me)|no (me )?(sigan|vuelvan a) (escribi|envi|manda)|(eliminen|borren|eliminar|borrar) mis datos|unsubscribe)/i;

// Plantillas que recibió y quién las mandó: «Tu extensión» si coincide con un envío registrado por la
// extensión (±1 día), «Asesor X» si el texto lo firma, y si no «CRM automático» (el flujo del propio CRM).
export function plantillasDe(l, enviosExt = []) {
  const tel = nueve(l.telefono);
  const mios = enviosExt.filter((e) => e.tel === tel).map((e) => (Date.now() - e.fecha) / 864e5);
  const out = [];
  for (const m of l.mensajes || []) {
    if (m.dir !== 'out') continue;
    const nombre = m.plantilla || (/Plantilla de WhatsApp enviada: (\S+)/.exec(m.texto || '') || [])[1] || '';
    if (!nombre) continue;
    const firma = (/Mi nombre es ([A-ZÁÉÍÓÚÑ][a-záéíóúñ]+(?: [A-ZÁÉÍÓÚÑ][a-záéíóúñ]+)?)/.exec(m.texto || '') || [])[1];
    const ext = m.dias != null && mios.some((d) => Math.abs(d - m.dias) <= 1.2);
    out.push({ nombre, hace: m.hace, dias: m.dias, quien: ext ? 'Tu extensión' : firma ? `Asesor ${firma}` : 'CRM automático' });
  }
  // El CRM a veces muestra la misma plantilla dos veces (aviso + texto): se cuenta una por nombre y día.
  const vistas = new Set();
  return out.filter((x) => { const k = `${x.nombre}|${x.hace}`; if (vistas.has(k)) return false; vistas.add(k); return true; });
}

// Respuestas automáticas de WhatsApp Business (saludo de una empresa), no de una persona.
export const AUTO = /gracias por (comunicarte|contactarte|escribirnos|tu mensaje|su mensaje)|este es un mensaje autom[aá]tico|respuesta autom[aá]tica|nuestro horario de atenci[oó]n|(te|le) responderemos (a la brevedad|pronto|lo antes)|en este momento no (podemos|estamos)|fuera de(l)? horario/i;
const esAuto = (m) => m.dir === 'in' && !m.formulario && AUTO.test(m.texto || '');
const real = (m) => !esAuto(m) && m.dir === 'in' && !m.formulario;
const ultimo = (lista, f) => { for (let i = lista.length - 1; i >= 0; i--) if (f(lista[i])) return lista[i]; return null; };
export const nueve = (t) => String(t || '').replace(/\D/g, '').slice(-9);

export function clasificar(l, miNombre = '', noContactar = {}, enviosExt = []) {
  const ms = Array.isArray(l.mensajes) ? l.mensajes : [];
  const ultimoMsg = ms.at(-1) || null;
  const ultIn = ultimo(ms, real);
  const ultForm = ultimo(ms, (m) => m.formulario);
  const ultOut = ultimo(ms, (m) => m.dir === 'out');
  const col = String(l.columna || l.etapa || '');
  const msgBaja = ms.find((m) => real(m) && BAJA.test(m.texto || ''));
  const baja = noContactar[nueve(l.telefono)]?.frase || l.baja || (msgBaja ? `${msgBaja.texto.slice(0, 120)} (${msgBaja.hace})` : '');
  const plantillas = plantillasDe(l, enviosExt);
  // Plantillas seguidas sin que el cliente responda entre medio.
  let sinRespuesta = 0;
  for (const m of ms) { if (real(m)) sinRespuesta = 0; else if (m.dir === 'out' && (m.plantilla || /Plantilla de WhatsApp enviada/.test(m.texto || ''))) sinRespuesta += 1; }
  // Lo último que llegó del lead es un saludo automático de empresa (y nada escrito por una persona después).
  const ultInAny = ultimo(ms, (m) => m.dir === 'in' && !m.formulario);
  const auto = ultInAny && esAuto(ultInAny) ? ultInAny : null;
  let prioridad;
  if (baja) prioridad = 'baja';
  else if (auto) prioridad = 'auto';
  else if (/matriculado|perdido/i.test(col)) prioridad = 'cerrado';
  // Respondió y nadie le contestó: lo último es suyo, o el CRM marca «Pendiente de respuesta», o está en la
  // columna «Respondió / En conversación» sin que lo último sea nuestro (si ya le contestamos, no es urgente).
  else if ((ultimoMsg && real(ultimoMsg)) || /pendiente de respuesta/i.test(l.estadoTarjeta || '') || (/respondi[oó]|en conversaci[oó]n/i.test(col) && ultimoMsg?.dir !== 'out')) prioridad = 'responder';
  else if (/proceso de matr|espera de documentos/i.test(col)) prioridad = 'matricula';
  // Meta: pidió información y ningún ejecutivo le ha escrito (solo el bot del CRM) → contactarlo.
  else if (l.origen === 'meta' && !(l.asesores || []).length && !ms.some((m) => m.dir === 'out' && (m.plantilla || /Plantilla de WhatsApp enviada|Mi nombre es/.test(m.texto || '')))) prioridad = 'nuevo_interes';
  else if (ultForm && (!ultIn || (ultIn.dias ?? 999) >= (ultForm.dias ?? 0)) && (ultForm.dias ?? 999) <= 90) prioridad = 'nuevo_interes';
  else if (ultOut && (ultOut.dias ?? 99) < 2) prioridad = 'esperar';
  else if (ultIn) prioridad = 'retomar';
  else prioridad = 'reactivar';

  let categoria = { responder: 'consultas', nuevo_interes: l.carrera ? 'primer_contacto' : 'primer_contacto_general', matricula: 'recordatorio', retomar: 'seguimiento', reactivar: 'reactivacion' }[prioridad] || '';
  let motivo = PRIORIDADES.find(([id]) => id === prioridad)?.[2] || '';
  if (ultIn && ['responder', 'retomar'].includes(prioridad)) {
    const it = INTENCIONES.find(([, re]) => re.test(ultIn.texto || ''));
    if (it) { categoria = it[0]; motivo = it[2]; }
  }
  // Ventana de 24 h de WhatsApp: abierta solo si el lead escribió hace menos de un día.
  const ventanaAbierta = Boolean(ultIn && (ultIn.dias ?? 99) < 1);
  const sinWhatsApp = (l.avisos || []).some((a) => /aún no tiene conversación/i.test(a));
  // Meta: la ventana de Messenger/Instagram se cerró → se le escribe por WhatsApp Web.
  const metaCerrada = l.origen === 'meta' && (l.avisos || []).some((a) => /ventana de mensajer[ií]a de meta cerrada|debe escribir primero/i.test(a));
  const comoEscribir = ['cerrado', 'esperar', 'baja', 'auto'].includes(prioridad) ? ''
    : metaCerrada ? 'Ventana de Meta cerrada (Instagram/Messenger): respóndele por WhatsApp Web, con «Responder por WhatsApp Web».'
    : ventanaAbierta ? 'Ventana de 24 h abierta: responde en el chat del CRM.'
    : sinWhatsApp ? 'No tiene conversación de WhatsApp: escríbele por WhatsApp Web o invítalo desde el CRM.'
    : 'Ventana cerrada: parte con la plantilla del CRM o por WhatsApp Web.';
  const yo = String(miNombre || '').split(' ')[0].toLowerCase();
  const asesoresPrevios = (l.asesores || []).filter((a) => !yo || !a.toLowerCase().startsWith(yo));
  // Ofertas que hizo otro asesor (porcentajes): confirmar vigencia antes de repetirlas.
  const ofertas = [...new Set(ms.filter((m) => m.dir === 'out').flatMap((m) => (m.texto || '').match(/\d{1,3} ?% [^.,\n]{0,40}/g) || []))].slice(0, 3);
  if (prioridad === 'baja') { categoria = ''; motivo = `Pidió la baja: «${baja}». No le escribas.`; }
  if (prioridad === 'auto') { categoria = ''; motivo = 'Le contestó un mensaje automático de WhatsApp Business (otra empresa o número equivocado), no una persona. No lo trabajes.'; }
  return { ...l, metaCerrada, baja, auto, noTrabajar: ['baja', 'auto'].includes(prioridad), plantillas, sinRespuesta, prioridad, categoria, motivo, ultimoMsg, ultIn, ultForm, ultOut, ventanaAbierta, sinWhatsApp, comoEscribir, asesoresPrevios, ofertas };
}

// Une Outbound y Meta, quita duplicados (mismo teléfono y carrera) y ordena por urgencia.
export function ordenar(bandejas, miNombre = '', noContactar = {}, enviosExt = []) {
  const todos = [];
  for (const origen of ['outbound', 'meta']) for (const l of bandejas?.[origen]?.leads || []) todos.push(clasificar({ ...l, origen }, miNombre, noContactar, enviosExt));
  const unicos = new Map();
  for (const l of todos) { const k = `${nueve(l.telefono)}|${String(l.carrera || '').toLowerCase()}|${l.origen}`; const p = unicos.get(k); if (!p || (p.mensajes?.length || 0) < (l.mensajes?.length || 0)) unicos.set(k, l); }
  return [...unicos.values()].sort((a, b) => ORDEN[a.prioridad] - ORDEN[b.prioridad] || ((a.ultIn?.dias ?? a.ultimoMsg?.dias ?? 999) - (b.ultIn?.dias ?? b.ultimoMsg?.dias ?? 999)));
}

// Enlace a «Enviar información» con el cliente y la plantilla sugerida ya cargados.
export function enlaceAtender(l) {
  const q = new URLSearchParams();
  if (l.nombre) q.set('nombre', l.nombre);
  if (l.telefono) q.set('telefono', l.telefono);
  if (l.email) q.set('email', l.email);
  if (l.carrera) q.set('programa', l.carrera);
  if (l.categoria) q.set('tipo', l.categoria === 'cotizacion' ? 'propuesta' : l.categoria);
  q.set('flujo', 'bandeja');
  return `/atender?${q.toString()}`;
}

// Informe simple para la pestaña: cuántas plantillas salieron, de quién y cuáles se repiten más.
export function informe(lista) {
  const porQuien = {}, porPlantilla = {};
  let total = 0, insistidos = 0;
  for (const l of lista) {
    for (const p of l.plantillas || []) { total += 1; const q = p.quien.startsWith('Asesor') ? 'Otros asesores' : p.quien; porQuien[q] = (porQuien[q] || 0) + 1; porPlantilla[p.nombre] = (porPlantilla[p.nombre] || 0) + 1; }
    if ((l.sinRespuesta || 0) >= 3) insistidos += 1;
  }
  return { total, porQuien, porPlantilla: Object.entries(porPlantilla).sort((a, b) => b[1] - a[1]), insistidos, bajas: lista.filter((l) => l.prioridad === 'baja').length };
}

// Plan de acción: pasos en orden de prioridad, con minutos estimados por cliente.
export const PLAN = [
  ['matricula', 'Cerrar matrícula', 'Están a un paso: confirma documentos y pago.', 4],
  ['responder', 'Responder a quien te escribió', 'Te hablaron y nadie les contestó.', 3],
  ['nuevo_interes', 'Contactar a quien pidió información', 'Llenaron el formulario y ningún ejecutivo les ha escrito.', 4],
  ['retomar', 'Retomar conversaciones', 'Respondieron antes; lo último lo enviamos nosotros.', 3],
];
export function planDeAccion(lista) {
  const pasos = PLAN.map(([id, titulo, detalle, min]) => { const clientes = lista.filter((l) => l.prioridad === id); return { id, titulo, detalle, min, clientes, minutos: clientes.length * min }; });
  return { pasos, cola: pasos.flatMap((p) => p.clientes.map((c) => ({ ...c, paso: p.titulo }))), minutos: pasos.reduce((a, p) => a + p.minutos, 0) };
}
