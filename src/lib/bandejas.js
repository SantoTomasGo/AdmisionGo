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

const real = (m) => m.dir === 'in' && !m.formulario;
const ultimo = (lista, f) => { for (let i = lista.length - 1; i >= 0; i--) if (f(lista[i])) return lista[i]; return null; };
export const nueve = (t) => String(t || '').replace(/\D/g, '').slice(-9);

export function clasificar(l, miNombre = '') {
  const ms = Array.isArray(l.mensajes) ? l.mensajes : [];
  const ultimoMsg = ms.at(-1) || null;
  const ultIn = ultimo(ms, real);
  const ultForm = ultimo(ms, (m) => m.formulario);
  const ultOut = ultimo(ms, (m) => m.dir === 'out');
  const col = String(l.columna || l.etapa || '');
  let prioridad;
  if (/matriculado|perdido/i.test(col)) prioridad = 'cerrado';
  else if ((ultimoMsg && real(ultimoMsg)) || /respondi[oó]|en conversaci[oó]n/i.test(col)) prioridad = 'responder';
  else if (/proceso de matr|espera de documentos/i.test(col)) prioridad = 'matricula';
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
  const comoEscribir = prioridad === 'cerrado' || prioridad === 'esperar' ? ''
    : ventanaAbierta ? 'Ventana de 24 h abierta: responde en el chat del CRM.'
    : sinWhatsApp ? 'No tiene conversación de WhatsApp: escríbele por WhatsApp Web o invítalo desde el CRM.'
    : 'Ventana cerrada: parte con la plantilla del CRM o por WhatsApp Web.';
  const yo = String(miNombre || '').split(' ')[0].toLowerCase();
  const asesoresPrevios = (l.asesores || []).filter((a) => !yo || !a.toLowerCase().startsWith(yo));
  // Ofertas que hizo otro asesor (porcentajes): confirmar vigencia antes de repetirlas.
  const ofertas = [...new Set(ms.filter((m) => m.dir === 'out').flatMap((m) => (m.texto || '').match(/\d{1,3} ?% [^.,\n]{0,40}/g) || []))].slice(0, 3);
  return { ...l, prioridad, categoria, motivo, ultimoMsg, ultIn, ultForm, ultOut, ventanaAbierta, sinWhatsApp, comoEscribir, asesoresPrevios, ofertas };
}

// Une Outbound y Meta, quita duplicados (mismo teléfono y carrera) y ordena por urgencia.
export function ordenar(bandejas, miNombre = '') {
  const todos = [];
  for (const origen of ['outbound', 'meta']) for (const l of bandejas?.[origen]?.leads || []) todos.push(clasificar({ ...l, origen }, miNombre));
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
