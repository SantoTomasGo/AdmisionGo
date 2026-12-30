// Trámite de matrícula guardado en la ficha del postulante (Eduardo, 30-12-2026): vía (regular o continuidad),
// documentos que ha ido enviando, carpeta en Documentos, solicitud elevada y registro en el CRM. Así, al entrar a su
// ficha se ve en qué va. Queda solo en este navegador, como el resto de los postulantes.
import { documentosContinuidad, necesitaExperiencia } from './continuidad.js';

export const VIAS = { regular: 'Vía regular', continuidad: 'Continuidad de estudios' };

// Documentos de la vía regular: guía de Admisión Sede Online 2027 (oficial).
const REGULAR = [
  { id: 'ci', cliente: 'Cédula de identidad (o pasaporte) por ambos lados', corto: 'CI' },
  { id: 'lem', cliente: 'Licencia de enseñanza media', corto: 'LEM' },
  { id: 'nem', cliente: 'Concentración de notas de enseñanza media', corto: 'NEM' },
];

export function documentosTramite(t = {}, ahora = new Date()) {
  return t.via === 'continuidad' ? documentosContinuidad({ experiencia: necesitaExperiencia(t.fechaTitulo, ahora) }) : REGULAR;
}
export const faltantes = (t = {}, ahora) => documentosTramite(t, ahora).filter((x) => !t.recibidos?.[x.id]);
export const completo = (t = {}, ahora) => faltantes(t, ahora).length === 0;

// Pasos del avance, en orden. «hecho» sale solo de lo registrado.
export function avance(t = {}, estado = '', ahora = new Date()) {
  const docs = documentosTramite(t, ahora);
  const n = docs.filter((x) => t.recibidos?.[x.id]).length;
  const pasos = [
    { id: 'docs', t: `Documentos (${n} de ${docs.length})`, hecho: n === docs.length },
    ...(t.via === 'continuidad' ? [
      { id: 'solicitud', t: 'Solicitud de continuidad elevada', hecho: !!t.solicitud },
      { id: 'aprobada', t: 'Continuidad aprobada', hecho: !!t.aprobada },
    ] : []),
    { id: 'crm', t: 'Registrado en el CRM', hecho: !!t.crm },
    { id: 'matricula', t: 'Matriculado', hecho: estado === 'matriculado' },
  ];
  return { pasos, hechos: pasos.filter((p) => p.hecho).length };
}

// Nombre de la carpeta del cliente: RUT y nombre (sin caracteres que Windows no acepta).
export function carpetaCliente(p = {}) {
  const rut = String(p.rut || '').replace(/\./g, '').toUpperCase();
  return [rut, p.nombre].filter(Boolean).join(' - ').replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, ' ').trim() || 'Cliente sin RUT';
}

const primer = (n) => String(n || '').trim().split(/\s+/)[0] || '';
const sinPC = (c) => String(c || '').replace(/\s*P\/C$/i, '');

// WhatsApp con lo que falta (amable, con incentivo; sin presionar).
export function mensajeFaltan(p = {}, t = {}, ahora) {
  const f = faltantes(t, ahora);
  if (!f.length) return '';
  const recibi = documentosTramite(t, ahora).filter((x) => t.recibidos?.[x.id]);
  return [`Hola${primer(p.nombre) ? ` ${primer(p.nombre)}` : ''}, gracias por enviarme tus documentos.`, '',
    recibi.length ? `Ya tengo: ${recibi.map((x) => x.corto).join(', ')}.` : null,
    `Para completar tu proceso${t.carrera ? ` en *${sinPC(t.carrera)}*` : ''} me falta${f.length === 1 ? '' : 'n'}:`, '',
    ...f.map((x) => `• ${x.cliente}`), '',
    'Puedes enviármelos por aquí, en foto o PDF. Apenas los tenga, avanzo con tu matrícula.'].filter((x) => x !== null).join('\n');
}

// WhatsApp de «ya comenzamos el trámite» (solo cuando están todos los documentos).
export function mensajeIniciado(p = {}, t = {}) {
  const via = t.via === 'continuidad'
    ? `Ya elevé tu solicitud de *Continuidad de Estudios*${t.carrera ? ` para *${sinPC(t.carrera)}*` : ''}. Apenas esté aprobada te aviso para seguir con tu matrícula.`
    : `Ya comencé tu proceso de matrícula${t.carrera ? ` en *${sinPC(t.carrera)}*` : ''}.`;
  return [`Hola${primer(p.nombre) ? ` ${primer(p.nombre)}` : ''}, ¡buenas noticias! Recibí todos tus documentos.`, '', via, '',
    'Cualquier duda, escríbeme por aquí. Yo te acompaño en cada paso.'].join('\n');
}

// Nota para el CRM (queda el lead «En Proceso» a nombre del ejecutivo).
export function notaCrm(p = {}, t = {}, ahora) {
  const docs = documentosTramite(t, ahora);
  const r = docs.filter((x) => t.recibidos?.[x.id]).map((x) => x.corto);
  const f = docs.filter((x) => !t.recibidos?.[x.id]).map((x) => x.corto);
  return [t.via === 'continuidad' ? `${t.solicitud ? 'Solicitud de continuidad de estudios elevada' : 'Continuidad de estudios en trámite (reuniendo documentos)'}${t.carrera ? ` (${t.carrera})` : ''}.` : `Trámite de matrícula en curso${t.carrera ? ` (${t.carrera})` : ''}.`,
    t.tecnica ? `Título técnico: ${t.tecnica}${t.institucion ? `, ${t.institucion}` : ''}.` : '',
    `Documentos recibidos: ${r.join(', ') || 'ninguno'}.`, f.length ? `Pendientes: ${f.join(', ')}.` : 'Documentación completa.'].filter(Boolean).join(' ');
}

// Prompt para ChatGPT o Claude: ordena el texto pegado («el cachureo») en el formato exacto que AdmisionGo lee.
export const CAMPOS_IA = ['Nombre Postulante', 'RUT', 'Correo', 'Teléfono', 'Carrera técnica titulado(a)', 'Institución', 'Fecha de titulación', 'Carrera de interés', 'Documentos recibidos'];
export function promptIA(texto) {
  return ['Eres asistente de un ejecutivo de admisión de Santo Tomás Sede Online. Abajo va texto copiado de correos, certificados y WhatsApp de un postulante.',
    'Extrae sus datos y respóndeme SOLO con estas líneas, en este orden y con estas etiquetas exactas, dentro de un bloque de código:', '',
    ...CAMPOS_IA.map((c) => `${c}: `), '',
    'Reglas:',
    '- No inventes nada: si un dato no aparece, deja la línea con la etiqueta y vacía.',
    '- RUT con puntos y guion (12.345.678-9). Teléfono chileno como 569XXXXXXXX.',
    '- Fecha de titulación como DD-MM-AAAA (la fecha en que obtuvo el título, no la de emisión del certificado).',
    '- Carrera técnica: el nombre completo del título tal como aparece en el certificado.',
    '- Documentos recibidos: solo los que se ven adjuntos o enviados, separados por coma, usando estas palabras: cédula, licencia de enseñanza media, notas de enseñanza media, certificado de título, notas de la carrera técnica, contrato o liquidaciones, AFP.',
    '- Sin comentarios antes ni después del bloque.', '',
    'TEXTO:', '"""', String(texto || '').trim(), '"""'].join('\n');
}
