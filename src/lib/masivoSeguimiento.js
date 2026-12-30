// Masivo de seguimiento desde Postulantes (Eduardo, 29-12-2026): toma el filtro que está a la vista (atrasados,
// para hoy, cotizados, interesados…) y arma un mensaje por cliente según ese contexto, con los valores reales de su
// carrera y la promoción vigente. La extensión lo recorre en el CRM: busca al cliente, envía y tipifica.
import { resumenValores } from './proyectoClaude.js';
import { CERRADAS } from './seguimiento.js';
import { arreglarCarrera } from './nombres.js';

const primerNombre = (n) => { const x = String(n || '').trim().split(/\s+/)[0] || ''; return x ? x[0].toUpperCase() + x.slice(1).toLowerCase() : ''; };
const nueve = (t) => String(t || '').replace(/\D/g, '').slice(-9);

// Contexto de cada filtro: cómo se abre el mensaje.
export const CONTEXTOS = {
  cotizado: { titulo: 'Cotizados', apertura: (c) => `te escribo por la cotización de ${c} que te envié.` },
  interesado: { titulo: 'Interesados', apertura: (c) => `retomo tu interés en ${c}.` },
  postulando: { titulo: 'Postulando', apertura: (c) => `te escribo para terminar tu postulación a ${c}.` },
  documentacion: { titulo: 'Documentación', apertura: (c) => `te escribo para completar tu matrícula en ${c}: solo nos faltan tus documentos.` },
  sin_respuesta: { titulo: 'No contesta', apertura: (c) => `vuelvo a escribirte por ${c}, por si no alcanzaste a ver mi mensaje anterior.` },
  contactado: { titulo: 'Contactados', apertura: (c) => `te escribo para retomar tu consulta por ${c}.` },
  nuevo: { titulo: 'Nuevos', apertura: (c) => `te escribo por tu interés en ${c}.` },
  vencido: { titulo: 'Atrasados', apertura: (c) => `retomo tu postulación a ${c}.` },
  hoy: { titulo: 'Para hoy', apertura: (c) => `te escribo como quedamos, por ${c}.` },
  semana: { titulo: 'Próximos 7 días', apertura: (c) => `te escribo para seguir con tu postulación a ${c}.` },
  sin_fecha: { titulo: 'Sin fecha', apertura: (c) => `retomo tu consulta por ${c}.` },
  escribio: { titulo: 'Me escribieron', apertura: (c) => `hace un tiempo me escribiste consultando por ${c} y quiero retomar tu consulta.` },
  todos: { titulo: 'Todos', apertura: (c) => `te escribo por ${c}.` },
};
// El contexto de la etapa manda sobre el de la agenda (es más específico).
export const contextoDe = ({ agenda = 'todos', etapa = '' } = {}) => (etapa && CONTEXTOS[etapa] ? etapa : CONTEXTOS[agenda] ? agenda : 'todos');

export function mensajeSeguimiento(p, ctx = 'todos', { ejecutivo = '', promo = true } = {}) {
  const nom = primerNombre(p.nombre);
  const carrera = p.carreras?.nombre || arreglarCarrera(p.carrera_texto) || '';
  const v0 = carrera ? resumenValores(carrera) : null;
  const v = v0 && !promo ? { ...v0, pct: 0 } : v0;
  const yo = ejecutivo ? `soy *${ejecutivo}*, ejecutivo de Admisión de *Santo Tomás Online*` : 'te escribe Admisión de *Santo Tomás Online*';
  const l = [`Hola${nom ? ` ${nom}` : ''}, ${yo}.`];
  if (!carrera && ctx === 'escribio') {
    l.push(`Hace un tiempo me escribiste consultando por estudiar online. ¿Sigues con esa idea? Cuéntame qué carrera te interesa y te envío sus valores${promo ? ' con la promoción vigente' : ''}.`);
    return l.join('\n\n');
  }
  if (!carrera) {
    l.push(`¿Sigues interesado en estudiar una carrera online? Cuéntame cuál te interesa y te envío sus valores${promo ? ' con la promoción vigente' : ''}.`);
    return l.join('\n\n');
  }
  const c = `*${v?.nombre || carrera}*`;
  const ap = (CONTEXTOS[ctx] || CONTEXTOS.todos).apertura(c);
  l[0] = `${l[0].replace(/\.$/, '')}: ${ap}`;
  if (v?.pct && v.cuota) l.push(`Hasta el *${v.hasta}* sigue la promoción de *${v.pct}% de descuento en el arancel*: quedarías en *${v.cuotas} cuotas de ${v.cuota}* aprox.${v.matricula ? `, más matrícula de ${v.matricula}` : ''}. Es con contrato firmado y pagado dentro del plazo${v.dias != null ? `; quedan ${v.dias} día${v.dias === 1 ? '' : 's'}` : ''}.`);
  else if (v?.pct) l.push(`Hasta el *${v.hasta}* sigue la promoción de *${v.pct}% de descuento en el arancel*, con contrato firmado y pagado dentro del plazo.`);
  // Sin pedir documentos de golpe (Eduardo, 30-12-2026: «muy agresivo»): se invita a conversar y se cierra con
  // la frase acordada. Solo en Documentación (ya está en esa etapa) se recuerdan, en tono suave.
  const enDocs = ctx === 'documentacion' || p.estado === 'documentacion';
  l.push(enDocs
    ? 'Estás a un paso de asegurar tu cupo. Cuando puedas, envíamelos por aquí y yo me encargo del resto.'
    : 'Todavía estás a tiempo de asegurar tu cupo para el próximo inicio de clases. La matrícula es 100% en línea y te acompaño en cada paso.\n\n¿Comenzamos tu proceso de matrícula? Te guío paso a paso.');
  return l.join('\n\n');
}

// Registro de a quién ya se le escribió por un masivo de seguimiento (en este navegador), para no repetir
// entre filtros: un mismo cliente puede estar en Atrasados y en Cotizados (Eduardo, 29-12-2026: «para no aburrirlo»).
const CLAVE_ENVIADOS = 'st-seguimiento-enviados';
export const DIAS_SIN_REPETIR = 3;
export function enviadosSeguimiento() { try { return JSON.parse(localStorage.getItem(CLAVE_ENVIADOS) || '{}'); } catch { return {}; } }
export function marcarEnviados(telefonos = []) {
  const e = enviadosSeguimiento(); const ahora = Date.now();
  for (const t of telefonos) { const k = nueve(t); if (k) e[k] = ahora; }
  for (const [k, f] of Object.entries(e)) if (ahora - f > 30 * 86400000) delete e[k];
  try { localStorage.setItem(CLAVE_ENVIADOS, JSON.stringify(e)); } catch { /* sin almacenamiento */ }
}
const ENTRANTE = /cliente escribi|te escribi|respondi[oó] el cliente|mensaje del cliente/i;

// Quiénes entran: con teléfono (y correo si es por correo), sin baja, sin etapa cerrada, sin repetir, y sin
// contacto tuyo en los últimos días (si el cliente te escribió, sí entra: hay que responderle).
// Devuelve la lista y cuántos se saltan por cada motivo.
// incluirRecientes (Eduardo, 30-12-2026): el ejecutivo puede decidir volver a escribir a los ya contactados.
export function candidatos(lista = [], { medio = 'web', noContactar = {}, dias = DIAS_SIN_REPETIR, ahora = Date.now(), incluirRecientes = false } = {}) {
  const vistos = new Set(); const env = enviadosSeguimiento();
  const saltados = { cerrado: 0, baja: 0, sinDato: 0, repetido: 0, reciente: 0 };
  const lim = ahora - dias * 86400000;
  const van = lista.filter((p) => {
    if (CERRADAS.includes(p.estado)) { saltados.cerrado += 1; return false; }
    const t = nueve(p.telefono);
    if (t && noContactar[t]) { saltados.baja += 1; return false; }
    const conTel = t.length === 9, conMail = /@/.test(p.email || '');
    if (!conTel || (medio === 'correo' && !conMail)) { saltados.sinDato += 1; return false; }
    if (vistos.has(t)) { saltados.repetido += 1; return false; }
    vistos.add(t);
    const u = p.ultima; const fu = u?.created_at ? +new Date(u.created_at) : 0;
    if (((env[t] && env[t] > lim) || (fu > lim && !ENTRANTE.test(u.asunto || ''))) && !incluirRecientes) { saltados.reciente += 1; return false; }
    return true;
  });
  return { van, saltados };
}

// Plan para Inicio: qué filtros recorrer hoy y en qué orden (lo más cerca de matricular primero).
export function planSeguimiento(filas = []) {
  const abiertos = filas.filter((p) => !CERRADAS.includes(p.estado));
  const n = (f) => abiertos.filter(f).length;
  const urg = (p) => p.urg === 'vencido' || p.urg === 'hoy';
  return [
    { id: 'documentacion', etapa: 'documentacion', titulo: 'Documentación', motivo: 'Están a un paso: pide los documentos que faltan.', n: n((p) => p.estado === 'documentacion') },
    { id: 'postulando', etapa: 'postulando', titulo: 'Postulando', motivo: 'Termina su postulación antes del plazo de la promoción.', n: n((p) => p.estado === 'postulando') },
    { id: 'cotizado', etapa: 'cotizado', titulo: 'Cotizados', motivo: 'Ya tienen valores: recuérdales la promoción y su fecha.', n: n((p) => p.estado === 'cotizado') },
    { id: 'interesado', etapa: 'interesado', titulo: 'Interesados', motivo: 'Mostraron interés: dales los valores con promoción.', n: n((p) => p.estado === 'interesado') },
    { id: 'hoy', agenda: 'hoy', titulo: 'Para hoy', motivo: 'Les prometiste contacto hoy.', n: n((p) => p.urg === 'hoy') },
    { id: 'vencido', agenda: 'vencido', titulo: 'Atrasados', motivo: 'Se te pasó la fecha: reitera antes de que se enfríen.', n: n((p) => p.urg === 'vencido') },
    { id: 'escribio', agenda: 'escribio', titulo: 'Me escribieron', motivo: 'Alguna vez te escribieron: ya conversaron contigo, retómalos.', n: n((p) => Boolean(p.escribio)) },
    { id: 'sin_respuesta', etapa: 'sin_respuesta', titulo: 'No contesta', motivo: 'Un último intento por otro medio (correo).', n: n((p) => p.estado === 'sin_respuesta' && urg(p)) },
  ].filter((x) => x.n > 0);
}

// Malla pendiente (29-12-2026): clientes a los que el WhatsApp les dijo «Te adjunto la malla» pero la malla no salió
// (envíos automáticos antes de la extensión 3.0.172). Se descartan los que después recibieron «Te dejo la malla».
const DIJO_MALLA = /te adjunto (la|tu) malla/i;
const MANDO_MALLA = /te dejo (la ficha y )?la malla/i;
export function mallaPendiente(lista = [], gestiones = [], { dias = 3, ahora = Date.now() } = {}) {
  const lim = ahora - dias * 86400000;
  const porP = new Map();
  for (const g of gestiones) {
    if (g.canal !== 'whatsapp' || !g.postulante_id) continue;
    const f = +new Date(g.created_at || 0);
    const x = porP.get(g.postulante_id) || { dijo: 0, mando: 0 };
    if (f >= lim && DIJO_MALLA.test(g.contenido || '')) x.dijo = Math.max(x.dijo, f);
    if (MANDO_MALLA.test(g.contenido || '')) x.mando = Math.max(x.mando, f);
    porP.set(g.postulante_id, x);
  }
  const vistos = new Set();
  return lista.filter((p) => {
    const x = porP.get(p.id); const t = nueve(p.telefono);
    if (!x || !x.dijo || x.mando >= x.dijo || t.length !== 9 || vistos.has(t) || CERRADAS.includes(p.estado)) return false;
    vistos.add(t); return true;
  });
}
