// Planilla de seguimiento: etapas con color y tipificaciones de cada gestión.
// Una tipificación queda en el historial del postulante y, si corresponde, mueve la etapa
// y agenda el próximo contacto (el ejecutivo puede cambiar la fecha después).

export const ETAPAS = [
  { id: 'nuevo', nombre: 'Nuevo', color: '#5b6b7a', fondo: '#eef1f4' },
  { id: 'contactado', nombre: 'Contactado', color: '#1d5fa8', fondo: '#e6effa' },
  { id: 'interesado', nombre: 'Interesado', color: '#00766a', fondo: '#dff3ef' },
  { id: 'cotizado', nombre: 'Cotizado', color: '#b4421f', fondo: '#fdebe4' },
  { id: 'postulando', nombre: 'Postulando', color: '#6b3fa0', fondo: '#f0e9f8' },
  { id: 'documentacion', nombre: 'Documentación', color: '#946200', fondo: '#fbf1d9' },
  { id: 'matriculado', nombre: 'Matriculado', color: '#1f7a3d', fondo: '#dcf3e3' },
  { id: 'sin_respuesta', nombre: 'No contesta', color: '#6f6f6f', fondo: '#ededed' },
  { id: 'descartado', nombre: 'Desiste', color: '#a3263a', fondo: '#f9e3e6' },
];
export const ETAPA = Object.fromEntries(ETAPAS.map((e) => [e.id, e]));
export const CERRADAS = ['matriculado', 'descartado'];

// dias: en cuántos días se agenda el próximo contacto (null = no cambia; 0 = sin fecha).
export const TIPIFICACIONES = [
  { id: 'contesta_interesado', nombre: 'Contesta · interesado', etapa: 'interesado', dias: 2 },
  { id: 'volver_llamar', nombre: 'Pide que lo llamen después', etapa: null, dias: 1 },
  { id: 'cotizacion_enviada', nombre: 'Se envió cotización', etapa: 'cotizado', dias: 2 },
  { id: 'evaluando', nombre: 'Lo está evaluando', etapa: null, dias: 3 },
  { id: 'postulo', nombre: 'Postuló', etapa: 'postulando', dias: 2 },
  { id: 'faltan_documentos', nombre: 'Faltan documentos', etapa: 'documentacion', dias: 2 },
  { id: 'matriculado', nombre: 'Se matriculó', etapa: 'matriculado', dias: 0 },
  { id: 'no_contesta', nombre: 'No contesta', etapa: 'sin_respuesta', dias: 1 },
  { id: 'buzon', nombre: 'Buzón de voz', etapa: 'sin_respuesta', dias: 1 },
  { id: 'numero_equivocado', nombre: 'Número equivocado', etapa: 'descartado', dias: 0 },
  { id: 'otra_institucion', nombre: 'Eligió otra institución', etapa: 'descartado', dias: 0 },
  { id: 'no_interesado', nombre: 'No le interesa', etapa: 'descartado', dias: 0 },
  { id: 'sin_financiamiento', nombre: 'Sin financiamiento por ahora', etapa: 'descartado', dias: 0 },
];
export const TIPIFICACION = Object.fromEntries(TIPIFICACIONES.map((t) => [t.id, t]));

// Fecha del próximo contacto: salta sábado y domingo, a las 10:00.
export function enDias(n, desde = new Date()) {
  const d = new Date(desde);
  d.setHours(10, 0, 0, 0);
  let k = n;
  while (k > 0) { d.setDate(d.getDate() + 1); if (d.getDay() !== 0 && d.getDay() !== 6) k -= 1; }
  return d.toISOString();
}

// Cambios que provoca una tipificación sobre el postulante.
export function aplicarTipificacion(p, tipId, desde = new Date()) {
  const t = TIPIFICACION[tipId];
  if (!t) return {};
  const cambios = {};
  if (t.etapa && !(p.estado === 'matriculado' && t.etapa !== 'matriculado')) cambios.estado = t.etapa;
  if (t.dias === 0) cambios.proximo_seguimiento = null;
  else if (t.dias) cambios.proximo_seguimiento = enDias(t.dias, desde);
  return cambios;
}

// Urgencia del próximo contacto: vencido, hoy, semana, futuro o sin fecha.
export function urgencia(p, hoy = new Date()) {
  if (CERRADAS.includes(p.estado)) return 'cerrado';
  if (!p.proximo_seguimiento) return 'sin_fecha';
  const d = new Date(p.proximo_seguimiento);
  const ini = new Date(hoy); ini.setHours(0, 0, 0, 0);
  const fin = new Date(hoy); fin.setHours(23, 59, 59, 999);
  if (d < ini) return 'vencido';
  if (d <= fin) return 'hoy';
  const sem = new Date(ini); sem.setDate(sem.getDate() + 7);
  return d < sem ? 'semana' : 'futuro';
}

// Planilla para Excel (separador ; y BOM, como lo abre Excel en Chile).
export function planillaCSV(filas) {
  const c = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const cab = ['Nombre', 'RUT', 'Teléfono', 'Correo', 'Institución', 'Carrera', 'Etapa', 'Última gestión', 'Fecha última gestión', 'Próximo contacto', 'Notas'];
  const f = (d) => (d ? new Date(d).toLocaleDateString('es-CL') : '');
  const lineas = filas.map((p) => [p.nombre, p.rut, p.telefono, p.email, p.carreras?.institucion, p.carreras?.nombre, ETAPA[p.estado ?? 'nuevo']?.nombre,
    p.ultima?.asunto ?? '', f(p.ultima?.created_at), f(p.proximo_seguimiento), p.observaciones].map(c).join(';'));
  return `\uFEFF${[cab.map(c).join(';'), ...lineas].join('\r\n')}`;
}

// Texto predefinido de la nota de tipificación (el mismo que se deja en el CRM). Concatena la
// tipificación, el canal, la carrera, el próximo contacto y el último mensaje enviado al cliente.
const DETALLE_TIPIFICACION = {
  cotizacion_enviada: 'Se le envió la cotización (PDF con valores, descuento, vigencia en horas hábiles y requisitos).',
  contesta_interesado: 'El cliente contesta y muestra interés.',
  volver_llamar: 'Pide que lo contacten más adelante.',
  evaluando: 'Lo está evaluando; queda en seguimiento.',
  postulo: 'El cliente postuló.',
  faltan_documentos: 'Faltan documentos para completar la matrícula.',
  matriculado: 'El cliente se matriculó.',
  no_contesta: 'No contesta.',
  buzon: 'Llamada al buzón de voz.',
  numero_equivocado: 'Número equivocado.',
  otra_institucion: 'Eligió otra institución.',
  no_interesado: 'No le interesa.',
  sin_financiamiento: 'Sin financiamiento por ahora.',
};
const NOMBRE_CANAL_NOTA = { llamada: 'llamada', whatsapp: 'WhatsApp', nota: 'nota', outlook: 'correo' };
export function notaTipificacion({ tipificacion, canal = 'whatsapp', carrera = '', proximo = null, ultimoEnvio = '', ahora = new Date() }) {
  const t = TIPIFICACION[tipificacion];
  if (!t) return '';
  const f = (d) => new Date(d).toLocaleString('es-CL', { weekday: 'short', day: '2-digit', month: '2-digit', hourCycle: 'h23', hour: '2-digit', minute: '2-digit' });
  return [
    `${t.nombre} · ${NOMBRE_CANAL_NOTA[canal] || canal} (${f(ahora)}).`,
    carrera ? `Carrera: ${carrera}.` : '',
    DETALLE_TIPIFICACION[t.id] || '',
    proximo ? `Próximo contacto: ${f(proximo)}.` : 'Sin próximo contacto.',
    ultimoEnvio ? `\nMensaje enviado:\n${String(ultimoEnvio).trim()}` : '',
  ].filter(Boolean).join('\n');
}
