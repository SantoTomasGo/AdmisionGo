// Contexto para IA (Eduardo, 23-12-2026): arma, para un cliente de Bandejas, un texto listo para pegar en
// Claude, ChatGPT, NotebookLM u otra IA. Trae un prompt fijo con las reglas, los datos del cliente, la
// conversación ordenada, las plantillas que recibió y la ficha de su carrera (MÍMIR, fuente secundaria,
// más el catálogo de AdmisionGo). No envía nada: se copia al portapapeles y el ejecutivo lo pega.
import conocimiento from '../../data/conocimiento/admision-2027.json';
import online from '../../data/catalogo/sede-online-2027-mimir.json';

export const DESTINOS = [
  ['Claude', 'https://claude.ai/new'],
  ['ChatGPT', 'https://chatgpt.com/'],
  ['NotebookLM', 'https://notebooklm.google.com/'],
  ['Gemini', 'https://gemini.google.com/app'],
];

const norm = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\bp\/c\b|plan continuidad.*/g, ' pc').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();

// Carrera del lead → programa de MÍMIR (exacto, o el que contiene/está contenido; si hay varios, ninguno).
export function programaMimir(carrera, programas = []) {
  const c = norm(carrera);
  if (!c) return null;
  const exacto = programas.find((p) => norm(p.programa) === c);
  if (exacto) return exacto;
  const cand = programas.filter((p) => { const n = norm(p.programa); return n.includes(c) || c.includes(n); });
  return cand.length === 1 ? cand[0] : null;
}

const lista = (v) => (Array.isArray(v) ? v.map((x) => (typeof x === 'object' ? Object.values(x).join(': ') : x)).join('\n  - ') : typeof v === 'object' && v ? Object.entries(v).map(([k, x]) => `${k}: ${Array.isArray(x) ? x.join(', ') : typeof x === 'object' ? JSON.stringify(x) : x}`).join('\n  - ') : String(v ?? ''));
const CAMPOS = [
  ['programa', 'Carrera'], ['titulo', 'Título'], ['institucion', 'Institución'], ['modalidad', 'Modalidad'], ['duracion_bimestres', 'Duración (bimestres)'],
  ['acreditacion_nivel', 'Acreditación'], ['perfil_egreso', 'Perfil de egreso'], ['campo_ocupacional', 'Campo ocupacional'], ['requisitos', 'Requisitos'],
  ['egreso_y_continuidad', 'Egreso y continuidad'], ['certificaciones_academicas', 'Certificaciones académicas'], ['malla_destacada', 'Malla destacada'],
  ['carga_horaria', 'Carga horaria'], ['fortalezas_stol', 'Fortalezas Santo Tomás'], ['mercado_laboral', 'Mercado laboral'], ['speech', 'Discurso sugerido'],
  ['perfiles_prospecto', 'Perfiles de interesado'], ['objeciones', 'Objeciones y respuestas'], ['comparativo_prioritario', 'Comparativo'],
];

const PROMPT = (ejecutivo) => `Eres asistente de ${ejecutivo || 'un ejecutivo'} de Admisión de Santo Tomás Online (Chile). Te paso el historial completo de un cliente del CRM y la ficha de su carrera. Tu tarea: decirme qué responderle y redactar el mensaje.

REGLAS (obligatorias):
1. Usa SOLO la información de este texto. No inventes precios, becas, descuentos, beneficios, fechas, requisitos ni datos de la carrera. Si algo no está aquí, dilo y sugiere confirmarlo.
2. Los datos de MÍMIR son fuente secundaria (no oficial). Si usas un valor o condición de ahí, indícalo para que yo lo confirme.
3. No repitas ofertas antiguas de otros asesores (ej. porcentajes de descuento): pueden no estar vigentes.
4. Si el cliente pidió la baja o no quiere que le escriban, NO redactes mensaje: responde solo «No contactar».
5. Si lo atendió otro asesor antes, preséntate como nuevo ejecutivo y retoma desde donde quedó, sin culpar a nadie.
6. Estilo WhatsApp: español de Chile, cercano y profesional, máximo 5 líneas, sin enlaces inventados, 1 pregunta al final para avanzar.
7. Si la ventana de 24 h de WhatsApp está cerrada, indícalo: el primer mensaje debe ir por plantilla aprobada del CRM o por WhatsApp Web.

ENTRÉGAME:
A) Qué quiere o necesita el cliente (1–2 líneas).
B) En qué etapa está y el siguiente paso recomendado.
C) Mensaje sugerido listo para copiar.
D) Una alternativa más breve.
E) Qué debo verificar antes de enviar (si aplica).`;

export function contextoIA(l, { mimir = [], ejecutivo = '', anonimo = true } = {}) {
  const primer = String(l.nombre || '').split(' ')[0];
  const nombre = anonimo ? (primer || 'el cliente') : l.nombre;
  const p = programaMimir(l.carrera, mimir);
  const out = [PROMPT(ejecutivo), '', '════════ CLIENTE ════════'];
  out.push(`Nombre: ${nombre}${anonimo ? ' (datos personales ocultos)' : ''}`);
  if (!anonimo) { if (l.telefono) out.push(`Teléfono: ${l.telefono}`); if (l.email) out.push(`Correo: ${l.email}`); }
  out.push(`Carrera de interés: ${l.carrera || 'no indicada'}`);
  out.push(`Origen: ${l.origen === 'meta' ? 'Meta (Facebook/Instagram)' : 'Outbound'} · columna del CRM: «${l.columna}»`);
  if (l.asesoresPrevios?.length) out.push(`Lo atendieron antes: ${l.asesoresPrevios.join(', ')}`);
  if (l.baja) out.push(`⛔ PIDIÓ LA BAJA: «${l.baja}»`);
  out.push(`Ventana de 24 h: ${l.ventanaAbierta ? 'abierta (escribió hace menos de un día)' : 'cerrada'}`);
  if (l.avisos?.length) out.push(`Avisos del CRM: ${l.avisos.join(' | ')}`);
  if (l.ofertas?.length) out.push(`Ofertas que hizo otro asesor (verificar vigencia): ${l.ofertas.join(' | ')}`);
  out.push(`Plantillas recibidas: ${l.plantillas?.length || 0}${l.sinRespuesta >= 3 ? ` (${l.sinRespuesta} seguidas sin responder)` : ''}`);

  out.push('', '════════ CONVERSACIÓN (de la más antigua a la más reciente) ════════');
  const quitar = (t) => (anonimo ? String(t || '').replace(/(\+?56)?\s?9[\s\d]{8,10}/g, '[teléfono]').replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[correo]').replace(/\b\d{1,2}\.?\d{3}\.?\d{3}-[\dkK]\b/g, '[RUT]') : String(t || ''));
  for (const m of l.mensajes || []) {
    const quien = m.dir === 'in' ? (m.formulario ? 'CLIENTE (formulario)' : 'CLIENTE') : m.plantilla ? `SANTO TOMÁS (plantilla ${m.plantilla})` : 'SANTO TOMÁS';
    out.push(`[${m.hace || 's/f'}] ${quien}${m.canal ? ` · ${m.canal}` : ''}:\n${quitar(m.texto)}\n`);
  }
  if (!l.mensajes?.length) out.push('(sin mensajes en el CRM)');

  out.push('', '════════ FICHA DE LA CARRERA ════════');
  if (p) {
    out.push(`Fuente: MÍMIR (secundaria, no oficial) · corte ${p.fecha_corte || 's/f'}`);
    for (const [k, t] of CAMPOS) if (p[k] != null && p[k] !== '') out.push(`${t}:\n  - ${lista(p[k])}`);
  } else out.push(`No encontré en MÍMIR una ficha única para «${l.carrera || 'sin carrera'}». Pregúntale al cliente qué carrera le interesa antes de dar detalles.`);
  const v = programaMimir(p?.programa || l.carrera, (online.programas || []).map((x) => ({ ...x, programa: x.nombre })));
  const pesos = (n) => `$${Number(n).toLocaleString('es-CL')}`;
  if (v?.valor_2027) out.push('', `Valores 2027 Sede Online SIN descuento (MÍMIR, secundaria, consulta ${online._procedencia?.fecha_consulta || ''}): matrícula ${pesos(v.valor_2027.matricula)}, arancel anual ${pesos(v.valor_2027.arancel_anual)}${v.valor_2027.cuotas ? ` en ${v.valor_2027.cuotas} cuotas` : ''}. Confirmar antes de enviar.`);

  const reglas = (conocimiento.articulos || []).filter((a) => a.institucion !== 'UST').slice(0, 6);
  if (reglas.length) { out.push('', '════════ REGLAS DE ADMISIÓN 2027 ════════'); for (const a of reglas) out.push(`• ${a.titulo}${a.institucion ? ` (${a.institucion})` : ''}: ${a.contenido}`); }
  return out.join('\n');
}
