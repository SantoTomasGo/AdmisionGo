// Contexto para IA (Eduardo, 23-12-2026): arma, para un cliente de Bandejas, un texto listo para pegar en
// Claude, ChatGPT, NotebookLM u otra IA. Trae un prompt fijo con las reglas, los datos del cliente, la
// conversación ordenada, las plantillas que recibió y la ficha de su carrera (MÍMIR, fuente secundaria,
// más el catálogo de AdmisionGo). No envía nada: se copia al portapapeles y el ejecutivo lo pega.
import conocimiento from '../../data/conocimiento/admision-2027.json';
import online from '../../data/catalogo/sede-online-2027-mimir.json';
import escuelas from '../../data/conocimiento/escuelas.json';

export const DESTINOS = [
  ['Claude', 'https://claude.ai/new'],
  ['ChatGPT', 'https://chatgpt.com/'],
  ['NotebookLM', 'https://notebooklm.google.com/'],
  ['Gemini', 'https://gemini.google.com/app'],
  ['Microsoft Copilot', 'https://copilot.microsoft.com/'],
  ['Perplexity', 'https://www.perplexity.ai/'],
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

// Escuela (área) de cada carrera: la de MÍMIR («area_consulta») y, sin MÍMIR, una aproximación por palabras.
const AREAS = [
  ['Educación', /educaci|psicopedag|parvul/], ['Ciencias sociales', /servicio social|trabajo social/], ['Administración pública', /administracion publica/],
  ['Informática y tecnología', /informatic|programador|ciberseg|inteligencia artificial|marketing digital/], ['Logística y comercio exterior', /logistic|comercio exterior/],
  ['Industria, minería y medio ambiente', /automatizaci|mineria|prevencion|geomensura|medio ambiente|industrial/], ['Gastronomía', /gastronom/],
  ['Administración y negocios', /administraci|contab|contador|finanzas|recursos humanos|empresas/],
];
const areaDe = (nombre) => AREAS.find(([, re]) => re.test(norm(nombre)))?.[0] || 'Otras';

// Listado completo de carreras online: MÍMIR (si la extensión lo trajo) + catálogo de AdmisionGo, sin repetir.
export function catalogoOnline(mimir = []) {
  const m = new Map();
  for (const p of mimir) m.set(norm(p.programa), { programa: p.programa, institucion: p.institucion, area: p.area_consulta || areaDe(p.programa), titulo: p.titulo || '', mimir: p });
  for (const p of online.programas || []) if (!m.has(norm(p.nombre))) m.set(norm(p.nombre), { programa: p.nombre, institucion: p.institucion, area: areaDe(p.nombre), titulo: p.titulo || '' });
  return [...m.values()].sort((a, b) => a.area.localeCompare(b.area) || a.programa.localeCompare(b.programa));
}

// Palabras que los clientes usan distinto al nombre oficial (solo para acercar; la IA debe confirmar).
const SINONIMOS = { especial: 'inclusiva', diferencial: 'inclusiva', parvulos: 'parvularia', basico: 'basica', basicos: 'basica', parvularia: 'parvularia', rrhh: 'recursos humanos', ciber: 'ciberseguridad', ia: 'inteligencia artificial', contabilidad: 'contador', auditoria: 'contador auditor', prevencionista: 'prevencion riesgos' };
const VACIAS = new Set(['en', 'de', 'del', 'y', 'la', 'el', 'los', 'las', 'a', 'sede', 'online', 'carrera', 'pc']);
const tokens = (t) => norm(t).split(' ').flatMap((w) => (SINONIMOS[w] || w).split(' ')).filter((w) => w.length > 1 && !VACIAS.has(w));

// Qué carrera quiere: la del CRM si existe tal cual; si no, la más parecida a lo que se nombra en la conversación.
export function detectarCarrera(l, catalogo) {
  const exacta = catalogo.find((c) => norm(c.programa) === norm(l.carrera));
  if (exacta) return { exacta, candidatos: [exacta], dicho: l.carrera };
  const frases = [l.carrera, l.plantillaInicial, ...(l.mensajes || []).map((x) => x.texto)].filter(Boolean)
    .flatMap((t) => [...String(t).matchAll(/(?:sobre|carrera(?: de)?|estudiar|informaci[oó]n de)\s+([A-ZÁÉÍÓÚÑ][^.,;:\n()¿?!]{3,60})/g)].map((r) => r[1].replace(/\s+en Santo Tom[aá]s.*$/i, '').trim()))
    .concat(l.carrera ? [String(l.carrera)] : []) // el nombre del CRM también cuenta tal cual (p. ej. «… 1° y 2° Básico»)
    .filter((f) => !/^sin especificar$/i.test(f));
  let mejor = { score: 0, candidatos: [], dicho: '' };
  for (const f of [...new Set(frases)]) {
    const q = tokens(f);
    if (!q.length) continue;
    const pts = catalogo.map((c) => { const t = new Set(tokens(c.programa)); const hit = q.filter((w) => t.has(w)).length; return { c, s: hit / Math.max(q.length, t.size * 0.75) }; }).filter((x) => x.s > 0).sort((a, b) => b.s - a.s);
    if (pts[0] && pts[0].s > mejor.score) mejor = { score: pts[0].s, candidatos: pts.filter((x) => x.s >= pts[0].s - 0.08).slice(0, 3).map((x) => x.c), dicho: f };
  }
  return { exacta: null, candidatos: mejor.score >= 0.34 ? mejor.candidatos : [], dicho: mejor.dicho || l.carrera || '' };
}

const PROMPT = (ejecutivo) => `Eres asistente de ${ejecutivo || 'un ejecutivo'} de Admisión de Santo Tomás Online (Chile). Te paso el historial completo de un cliente del CRM, el listado completo de carreras online que impartimos, la ficha de su carrera y el marco de su escuela. Tu tarea: decirme qué responderle y redactar el mensaje.

REGLAS (obligatorias):
1. Usa SOLO la información de este texto. No inventes precios, becas, descuentos, beneficios, fechas, requisitos ni datos de la carrera. Si algo no está aquí, dilo y sugiere confirmarlo.
2. Los datos de MÍMIR son fuente secundaria (no oficial). Si usas un valor o condición de ahí, indícalo para que yo lo confirme.
3. No repitas ofertas antiguas de otros asesores (porcentajes, matrícula rebajada, fechas límite): si la fecha ya pasó o no hay fecha, trátala como vencida.
4. Si el cliente pidió la baja o no quiere que le escriban, NO redactes mensaje: responde solo «No contactar».
5. Si lo atendió otro asesor antes, preséntate como nuevo ejecutivo y retoma desde donde quedó, sin culpar a nadie.
6. Estilo WhatsApp: español de Chile, cercano y profesional, breve (ver formato en la regla 12), sin enlaces inventados, 1 pregunta al final para avanzar.
7. Si la ventana de 24 h de WhatsApp está cerrada, indícalo: el primer mensaje debe ir por plantilla aprobada del CRM o por WhatsApp Web.
8. Carrera: solo ofrecemos las del LISTADO DE CARRERAS ONLINE. Si el cliente la nombra distinto o con un nombre que no existe, identifica la más parecida del listado, dile el nombre correcto y pídele confirmarla. Nunca ofrezcas una carrera que no esté en el listado.
9. Si la carrera pertenece a una escuela con MARCO DE LA ESCUELA, usa ese marco para requisitos especiales (por ejemplo, certificados para trabajar con niños) y responde la duda del cliente con él.
10. Responde primero la pregunta más reciente del cliente que siga sin respuesta.
11. Negritas de WhatsApp: el nombre de la carrera, mi nombre (${ejecutivo || 'el ejecutivo'}) y el de la institución (*Santo Tomás*, *Santo Tomás Online*, *IP Santo Tomás*, *CFT Santo Tomás*) van SIEMPRE entre asteriscos simples, por ejemplo *Contador Auditor*. JAMÁS uses doble asterisco (**así**): WhatsApp no lo muestra como negrita.
12. Formato del mensaje (D y E): 3 o 4 bloques cortos de 1 o 2 líneas cada uno, separados por UNA línea en blanco, en este orden: (1) saludo y presentación, (2) el contenido, (3) cómo puedo ayudar (opcional), (4) la pregunta final, sola en su bloque. Nunca un párrafo largo ni líneas seguidas sin espacio.

ENTRÉGAME:
A) Qué quiere o necesita el cliente (1–2 líneas) y qué pregunta quedó sin responder.
B) Carrera correcta del listado (y si hay que confirmarla) y escuela.
C) En qué etapa está y el siguiente paso recomendado.
D) Mensaje sugerido listo para copiar.
E) Una alternativa más breve.
F) Qué debo verificar antes de enviar (si aplica).`;

export function contextoIA(l, { mimir = [], ejecutivo = '', anonimo = true } = {}) {
  const primer = String(l.nombre || '').split(' ')[0];
  const nombre = anonimo ? (primer || 'el cliente') : l.nombre;
  const catalogo = catalogoOnline(mimir);
  const det = detectarCarrera(l, catalogo);
  const elegida = det.exacta || (det.candidatos.length === 1 ? det.candidatos[0] : null);
  const p = elegida?.mimir || programaMimir(elegida?.programa || l.carrera, mimir);
  const out = [PROMPT(ejecutivo), '', '════════ CLIENTE ════════'];
  out.push(`Nombre: ${nombre}${anonimo ? ' (datos personales ocultos)' : ''}`);
  if (!anonimo) { if (l.telefono) out.push(`Teléfono: ${l.telefono}`); if (l.email) out.push(`Correo: ${l.email}`); }
  out.push(`Carrera según el CRM: ${l.carrera || 'no indicada'}`);
  if (det.exacta) out.push(`Carrera en el listado: ${det.exacta.programa} (${det.exacta.institucion}) · escuela ${det.exacta.area}`);
  else if (det.candidatos.length) out.push(`Carrera probable: el cliente/CRM la nombra «${det.dicho}», que NO está tal cual en el listado. Más parecida(s): ${det.candidatos.map((c) => `${c.programa} (${c.institucion}, escuela ${c.area})`).join(' o ')}. Confírmala con el cliente.`);
  else out.push('Carrera: no se pudo identificar. Pregúntale qué carrera del listado le interesa.');
  out.push(`Origen: ${l.origen === 'meta' ? 'Meta (Facebook/Instagram)' : 'Outbound'} · columna del CRM: «${l.columna}»`);
  if (l.asesoresPrevios?.length) out.push(`Lo atendieron antes: ${l.asesoresPrevios.join(', ')}`);
  if (l.baja) out.push(`⛔ PIDIÓ LA BAJA: «${l.baja}»`);
  out.push(`Ventana de 24 h: ${l.ventanaAbierta ? 'abierta (escribió hace menos de un día)' : 'cerrada'}`);
  if (l.avisos?.length) out.push(`Avisos del CRM: ${l.avisos.join(' | ')}`);
  if (l.ofertas?.length) out.push(`Ofertas que hizo otro asesor (verificar vigencia; probablemente vencidas): ${l.ofertas.join(' | ')}`);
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
    out.push(`Fuente: MÍMIR (secundaria, no oficial) · corte ${p.fecha_corte || 's/f'}${det.exacta ? '' : ' · carrera probable, confirmar'}`);
    for (const [k, t] of CAMPOS) if (p[k] != null && p[k] !== '') out.push(`${t}:\n  - ${lista(p[k])}`);
  } else if (det.candidatos.length > 1) out.push('Hay más de una carrera parecida: confirma cuál es antes de dar detalles de la ficha.');
  else out.push('No hay ficha de MÍMIR disponible para esta carrera (abre AdmisionGo con la extensión activa para traerla).');
  const v = programaMimir(elegida?.programa || l.carrera, (online.programas || []).map((x) => ({ ...x, programa: x.nombre })));
  const pesos = (n) => `$${Number(n).toLocaleString('es-CL')}`;
  if (v?.valor_2027) out.push('', `Valores 2027 Sede Online SIN descuento (MÍMIR, secundaria, consulta ${online._procedencia?.fecha_consulta || ''}): matrícula ${pesos(v.valor_2027.matricula)}, arancel anual ${pesos(v.valor_2027.arancel_anual)}${v.valor_2027.cuotas ? ` en ${v.valor_2027.cuotas} cuotas` : ''}. Confirmar antes de enviar.`);

  // Marco de la escuela: requisitos especiales confirmados (data/conocimiento/escuelas.json) y sus carreras.
  const areas = [...new Set((elegida ? [elegida] : det.candidatos).map((c) => c.area))];
  for (const a of areas) {
    const e = escuelas.escuelas?.[a];
    out.push('', `════════ MARCO DE LA ESCUELA: ${a.toUpperCase()} ════════`);
    out.push(`Carreras online de esta escuela: ${catalogo.filter((c) => c.area === a).map((c) => `${c.programa} (${c.institucion})`).join(' · ')}`);
    if (e) {
      out.push(`Fuente: ${escuelas._procedencia?.fuente || 'interna'} (${escuelas._procedencia?.fecha_consulta || ''})`);
      if (e.requisitos_especiales?.length) out.push(`Requisitos especiales:\n  - ${e.requisitos_especiales.join('\n  - ')}`);
      if (e.salud) out.push(`Salud: ${e.salud}`);
      if (e.notas?.length) out.push(`Notas:\n  - ${e.notas.join('\n  - ')}`);
    } else out.push('Sin requisitos especiales registrados para esta escuela: si el cliente pregunta por requisitos especiales, sugiere confirmarlo.');
  }

  out.push('', '════════ LISTADO DE CARRERAS ONLINE (las únicas que ofrecemos) ════════');
  let area = '';
  for (const c of catalogo) { if (c.area !== area) { area = c.area; out.push(`${area}:`); } out.push(`  - ${c.programa} (${c.institucion})${c.titulo ? ` · título: ${c.titulo}` : ''}`); }

  const reglas = (conocimiento.articulos || []).filter((a) => a.institucion !== 'UST').slice(0, 6);
  if (reglas.length) { out.push('', '════════ REGLAS DE ADMISIÓN 2027 ════════'); for (const a of reglas) out.push(`• ${a.titulo}${a.institucion ? ` (${a.institucion})` : ''}: ${a.contenido}`); }
  return out.join('\n');
}
