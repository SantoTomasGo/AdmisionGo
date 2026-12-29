// Historial completo para «Preguntar a la IA» (Eduardo, 29-12-2026): a veces cambia el número de WhatsApp Web, así
// que el chat que se lee hoy no trae todo. Se parte SIEMPRE del registro guardado en AdmisionGo (WhatsApp de todos
// los números, WhatsApp del CRM, correos enviados, llamadas, notas y tipificaciones), se le suma lo leído ahora sin
// duplicar, se guarda lo nuevo en el registro y se entrega todo en orden para Claude.
import { postulantes, interacciones } from './datos.js';

const nueve = (x) => String(x ?? '').replace(/\D/g, '').slice(-9);
const plano = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9ñ]+/g, ' ').trim();
const ENTRANTE = /cliente escribi|te escribi|respondi[oó] el cliente|mensaje del cliente/i;
const sinHtml = (t) => String(t || '').replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<br\s*\/?>|<\/p>|<\/div>|<\/li>|<\/tr>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();

const CANAL = { whatsapp: 'WhatsApp', whatsapp_crm: 'WhatsApp del CRM', outlook: 'Correo', correo: 'Correo', llamada: 'Llamada', nota: 'Nota', sistema: 'CRM', presencial: 'Presencial' };

// Registro → mensajes { dir: 'in'|'out'|'reg', canal, fecha, texto, asunto }.
export function aMensajes(it) {
  const canal = it.canal === 'whatsapp' && /\bCRM\b/.test(it.asunto || '') ? 'whatsapp_crm' : it.canal || 'nota';
  const texto = canal === 'outlook' || /<\w+[^>]*>/.test(it.contenido || '') ? sinHtml(it.contenido) : String(it.contenido || '').trim();
  const lineas = texto.split('\n').filter(Boolean);
  const re = /^(Tú|Cliente)(?: \(([^)]*)\))?: ([\s\S]*)$/; // conversaciones leídas por el barrido
  if (re.test(lineas[0] || '')) {
    const out = [];
    for (const l of lineas) { const m = l.match(re); if (m) out.push({ dir: m[1] === 'Tú' ? 'out' : 'in', canal, fecha: it.created_at, texto: m[3] }); else if (out.length) out[out.length - 1].texto += `\n${l}`; }
    return out;
  }
  const dir = ENTRANTE.test(it.asunto || '') || it.entrante ? 'in' : ['whatsapp', 'whatsapp_crm', 'outlook', 'correo'].includes(canal) ? 'out' : 'reg';
  return [{ dir, canal, fecha: it.created_at, texto: texto || it.asunto || '', asunto: canal === 'outlook' ? it.asunto || '' : dir === 'reg' ? it.asunto || '' : '' }];
}

// Suma sin duplicar: mismo sentido y mismo comienzo de texto = mismo mensaje (aunque venga de otro número o sin hora).
export function fusionar(registro = [], leidos = []) {
  const clave = (m) => `${m.dir}|${plano(m.texto).slice(0, 70)}`;
  const vistos = new Map();
  for (const m of [...registro, ...leidos]) {
    if (!m?.texto) continue;
    const k = clave(m);
    const previo = vistos.get(k);
    if (!previo) vistos.set(k, m);
    else if (!previo.fecha && m.fecha) vistos.set(k, { ...previo, fecha: m.fecha });
  }
  return [...vistos.values()].sort((a, b) => String(a.fecha || '').localeCompare(String(b.fecha || '')));
}

async function fichasDelCliente({ telefono = '', email = '', postulanteId = '' }) {
  const t = nueve(telefono); const e = String(email || '').trim().toLowerCase();
  const todos = await postulantes.lista().catch(() => []);
  return todos.filter((p) => p.id === postulanteId || (t.length === 9 && nueve(p.telefono) === t) || (e && String(p.email || '').toLowerCase() === e));
}

// Historial listo para la consulta. Guarda en el registro lo leído ahora que no estaba.
export async function historialParaClaude({ telefono = '', email = '', postulanteId = '', leidos = [] } = {}) {
  const fichas = await fichasDelCliente({ telefono, email, postulanteId });
  const its = (await Promise.all(fichas.map((f) => interacciones.de(f.id).catch(() => [])))).flat();
  const registro = its.flatMap(aMensajes);
  const nuevos = leidos.map((m) => ({ ...m, canal: m.canal || 'whatsapp' })).filter((m) => m.texto && !fusionar(registro, []).some((r) => r.dir === m.dir && plano(r.texto).slice(0, 70) === plano(m.texto).slice(0, 70)));
  const destino = fichas.find((f) => f.id === postulanteId) || fichas[0];
  if (destino && nuevos.length) {
    for (const m of nuevos) {
      await interacciones.registrar({ postulante_id: destino.id, canal: 'whatsapp', tipo: 'chat', asunto: m.dir === 'in' ? 'El cliente escribió (WhatsApp Web)' : 'Mensaje enviado (WhatsApp Web)', contenido: m.texto, ...(m.fecha && !Number.isNaN(+new Date(m.fecha)) ? { created_at: new Date(m.fecha).toISOString() } : {}) }).catch(() => {});
    }
  }
  const mensajes = fusionar(registro, nuevos);
  const correos = mensajes.filter((m) => m.canal === 'outlook' || m.canal === 'correo').length;
  return { mensajes, nuevos: nuevos.length, correos, registro: registro.length };
}
export const nombreCanal = (c) => CANAL[c] || c || 'WhatsApp';
