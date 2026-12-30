// Continuidad de estudios (Eduardo, 30-12-2026). Regla informada por Admisión/Rectoría para la Sede Online:
// - Quien tiene título técnico de nivel superior afín puede ingresar por Continuidad (plan P/C): parte desde el
//   tercer año y la carrera queda en 2 años (10 bimestres).
// - Si se tituló hace más de 5 años, debe acreditar al menos 1 año de experiencia laboral en el área: basta el
//   contrato de trabajo o las liquidaciones de sueldo (no se pide certificado de la jefatura). El certificado de
//   cotizaciones de AFP respalda que trabajó en ese período.
// - Con los documentos completos, Rectoría aprueba la continuidad.
// Formato interno de la solicitud: el correo tipo de un compañero (Jorge Pablo Pérez, 30-12-2026).
// Aquí no hay datos de postulantes: todo se llena en el navegador del ejecutivo.

export const ANIOS_SIN_EXPERIENCIA = 5;
// «Ingeniería en Logística P/C» o «Ingeniería en Logística – Plan Continuidad de Estudios» → «Ingeniería en Logística».
export const sinPlan = (c) => String(c || '').replace(/\s*(?:P\/C|[–-]\s*Plan (?:de )?Continuidad.*)$/i, '').trim();

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

// Años completos desde la fecha de titulación (acepta 2021-01-06, 06-01-2021 o solo el año).
export function aniosDesde(fecha, ahora = new Date()) {
  const s = String(fecha || '').trim();
  let d = null;
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) d = new Date(+m[1], +m[2] - 1, +m[3]);
  else if ((m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/))) d = new Date(+m[3], +m[2] - 1, +m[1]);
  else if ((m = s.match(/^(\d{4})$/))) d = new Date(+m[1], 0, 1);
  if (!d || Number.isNaN(+d)) return null;
  let a = ahora.getFullYear() - d.getFullYear();
  if (ahora.getMonth() < d.getMonth() || (ahora.getMonth() === d.getMonth() && ahora.getDate() < d.getDate())) a -= 1;
  return a;
}
export const necesitaExperiencia = (fecha, ahora = new Date()) => {
  const a = aniosDesde(fecha, ahora);
  return a != null && a >= ANIOS_SIN_EXPERIENCIA;
};

// Documentos que se piden. id → texto para el cliente y abreviatura para la solicitud interna.
export function documentosContinuidad({ experiencia = false } = {}) {
  const l = [
    { id: 'ci', cliente: 'Cédula de identidad por ambos lados', corto: 'CI' },
    { id: 'lem', cliente: 'Licencia de enseñanza media', corto: 'LEM' },
    { id: 'nem', cliente: 'Concentración de notas de enseñanza media', corto: 'NEM' },
    { id: 'titulo', cliente: 'Certificado de título técnico', corto: 'Certificado de título' },
    { id: 'notas', cliente: 'Concentración de notas de la carrera técnica', corto: 'Concentración de notas carrera técnica' },
  ];
  if (experiencia) l.push(
    { id: 'contrato', cliente: 'Contrato de trabajo o liquidaciones de sueldo donde se vean tus funciones en el área', corto: 'Contrato de trabajo / liquidaciones' },
    { id: 'afp', cliente: 'Certificado de cotizaciones de AFP del mismo período', corto: 'Cotizaciones de AFP' },
  );
  return l;
}

// Lee el texto pegado del certificado de título (o del correo) y propone los datos. Nada se inventa: lo que no
// aparece queda vacío para completarlo a mano.
// Líneas «Etiqueta: valor» (la respuesta de ChatGPT/Claude con el prompt de AdmisionGo, o el correo tipo).
const ETIQUETAS = [
  [/^nombre(?: del)? postulante$|^nombre$/i, 'nombre'], [/^rut$/i, 'rut'], [/^(correo|mail(?: de postulante)?|e-?mail)$/i, 'email'],
  [/^(tel[eé]fono|fono(?: postulante)?|celular)$/i, 'telefono'], [/^carrera t[eé]cnica(?: titulado\(a\))?$/i, 'tecnica'],
  [/^instituci[oó]n$/i, 'institucion'], [/^fecha de titulaci[oó]n$/i, 'fechaTitulo'], [/^(carrera de inter[eé]s|carrera postulaci[oó]n)$/i, 'carreraInteres'],
  [/^(documentos(?: recibidos| entregados)?)$/i, 'documentos'],
];
const DOC_PALABRAS = [['ci', /c[eé]dula|\bci\b/i], ['lem', /licencia|\blem\b/i], ['nem', /notas de (la )?ense[nñ]anza media|\bnem\b/i], ['titulo', /certificado de t[ií]tulo|\bt[ií]tulo\b/i],
  ['notas', /notas de la carrera|concentraci[oó]n de notas (de la )?carrera|notas carrera t[eé]cnica/i], ['contrato', /contrato|liquidaci/i], ['afp', /\bafp\b|cotizaciones/i]];
export function documentosDeTexto(v = '') {
  const r = {};
  for (const parte of String(v).split(/[,;\n]+/)) for (const [id, re] of DOC_PALABRAS) if (re.test(parte)) { r[id] = true; break; }
  return r;
}
function etiquetados(texto) {
  const out = {};
  for (const linea of String(texto).split(/\r?\n/)) {
    const m = linea.replace(/^[\s*>•-]+/, '').replace(/\*\*/g, '').match(/^([^:]{2,40}):\s*(.*)$/);
    if (!m || !m[2].trim()) continue;
    const e = ETIQUETAS.find(([re]) => re.test(m[1].trim()));
    if (e && !out[e[1]]) out[e[1]] = m[2].trim();
  }
  if (out.fechaTitulo) { const f = out.fechaTitulo.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/); out.fechaTitulo = f ? `${f[3]}-${f[2].padStart(2, '0')}-${f[1].padStart(2, '0')}` : /^\d{4}-\d{2}-\d{2}$/.test(out.fechaTitulo) ? out.fechaTitulo : ''; }
  if (out.documentos) { out.recibidos = documentosDeTexto(out.documentos); delete out.documentos; }
  if (out.telefono) out.telefono = out.telefono.replace(/[^\d+]/g, '');
  return out;
}

export function extraerDatos(texto = '') {
  const et = etiquetados(texto);
  const t = String(texto).replace(/\s+/g, ' ');
  const out = {};
  const rut = t.match(/\b(\d{1,2}\.?\d{3}\.?\d{3}-[\dkK])\b/);
  if (rut) out.rut = rut[1].replace(/\./g, '').toUpperCase().replace(/^(\d{1,2})(\d{3})(\d{3})-/, '$1.$2.$3-');
  const nom = t.match(/\b(?:doña|don)\s+((?:(?!Rut\b|RUT\b|R\.U\.T)[A-ZÁÉÍÓÚÑ][\p{L}'-]+\s*){2,5})/u);
  if (nom) out.nombre = nom[1].trim();
  const tit = t.match(/T[ií]tulo\s+(?:de\s+)?(T[ée]cnic[oa][^.]*?)(?=\s+N[úu]mero|\s+Registro|\.|$)/i);
  if (tit) out.tecnica = tit[1].trim();
  const f = t.match(/con fecha\s+(\d{1,2})\s+de\s+([a-záéíóú]+)\s+de\s+(\d{4})/i);
  if (f) { const mes = MESES.indexOf(f[2].toLowerCase()); if (mes >= 0) out.fechaTitulo = `${f[3]}-${String(mes + 1).padStart(2, '0')}-${f[1].padStart(2, '0')}`; }
  const inst = t.match(/(CENTRO DE FORMACI[ÓO]N T[ÉE]CNICA\s+[A-ZÁÉÍÓÚÑ]+|INSTITUTO PROFESIONAL\s+[A-ZÁÉÍÓÚÑ]+|INACAP|DUOC\s?UC|AIEP|IPCHILE|SANTO TOM[ÁA]S)/i);
  if (inst) out.institucion = inst[1].replace(/\s+/g, ' ').trim();
  const mail = t.match(/[\w.+-]+@[\w-]+\.[\w.]+/);
  if (mail) out.email = mail[0];
  const fono = t.match(/(?:\+?56\s?)?9\s?\d{4}\s?\d{4}/);
  if (fono) out.telefono = fono[0].replace(/\s/g, '');
  for (const [k, v] of Object.entries(et)) if (v && (typeof v !== 'string' || v.trim())) out[k] = v;
  return out;
}

const fechaTexto = (iso) => {
  const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${+m[3]} de ${MESES[+m[2] - 1]} de ${m[1]}` : String(iso || '');
};

// Campos de la solicitud interna, en el orden del correo tipo.
export function camposSolicitud(d = {}, { recibidos = {}, ahora = new Date() } = {}) {
  const exp = necesitaExperiencia(d.fechaTitulo, ahora);
  const docs = documentosContinuidad({ experiencia: exp });
  const anios = aniosDesde(d.fechaTitulo, ahora);
  return [
    ['Nombre Postulante', d.nombre],
    ['RUT', d.rut],
    ['Carrera postulación', d.carrera],
    ['Carrera técnica titulado(a)', [d.tecnica, d.institucion && `(${d.institucion})`].filter(Boolean).join(' ')],
    ['Fecha de titulación', d.fechaTitulo ? `${fechaTexto(d.fechaTitulo)}${anios != null ? ` (hace ${anios} año${anios === 1 ? '' : 's'})` : ''}` : ''],
    ['Bimestre de ingreso', d.bimestre],
    ['Tipo de Postulante', 'Continuidad'],
    ['Documentos', docs.filter((x) => recibidos[x.id]).map((x) => x.corto).join(', ')],
    ...(docs.some((x) => !recibidos[x.id]) ? [['Documentos pendientes', docs.filter((x) => !recibidos[x.id]).map((x) => x.corto).join(', ')]] : []),
    ...(exp ? [['Experiencia laboral', `Titulado(a) hace más de ${ANIOS_SIN_EXPERIENCIA} años: acredita más de 1 año de experiencia en el área con contrato de trabajo y cotizaciones de AFP.`]] : []),
    ['Fono Postulante', d.telefono],
    ['Mail de postulante', d.email],
    ['Asesor', d.asesor],
  ];
}

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Correo interno para elevar la solicitud (texto plano y HTML con etiquetas en negrita, como el correo tipo).
export function solicitudTexto(d, opts) {
  return ['Estimados, buenos días.', '', 'Solicito de su ayuda para poder ver la posibilidad del ingreso vía continuidad de estudios del siguiente caso.', '',
    ...camposSolicitud(d, opts).map(([k, v]) => `${k}: ${v || ''}`), '', 'Quedo atento a los comentarios y desde ya muchas gracias,', '', 'Saludos.'].join('\n');
}
export function solicitudHtml(d, opts) {
  const F = 'font-family:Calibri,Arial,sans-serif;font-size:11pt;color:#222';
  return `<div style="${F}"><p>Estimados, buenos días.</p><p>Solicito de su ayuda para poder ver la posibilidad del ingreso vía <b>continuidad</b> de estudios del siguiente caso.</p><p>${
    camposSolicitud(d, opts).map(([k, v]) => `<b>${esc(k)}:</b> ${esc(v)}`).join('<br>')
  }</p><p>Quedo atento a los comentarios y desde ya muchas gracias,</p><p>Saludos.</p></div>`;
}

// Respuesta al cliente (con *negrita* de WhatsApp; para correo se convierte a HTML con formato).
export function respuestaCliente(d = {}, { recibidos = {}, oferta = '', ejecutivo = '', ahora = new Date() } = {}) {
  const nom = String(d.nombre || '').trim().split(/\s+/)[0] || '';
  const exp = necesitaExperiencia(d.fechaTitulo, ahora);
  const faltan = documentosContinuidad({ experiencia: exp }).filter((x) => !recibidos[x.id]);
  const carrera = d.carrera ? `*${sinPlan(d.carrera)}*` : 'la ingeniería de tu área';
  const l = [`Hola${nom ? ` ${nom}` : ''}:`, '',
    `Tengo una muy buena noticia: con tu título de ${d.tecnica ? `*${d.tecnica}*` : 'técnico de nivel superior'} puedes ingresar por *Continuidad de Estudios* a ${carrera} en modalidad *100% online*.`, '',
    '> Partes desde el *tercer año*: tu carrera queda en solo *2 años (10 bimestres)*.'];
  if (exp) l.push('', `Como te titulaste hace más de ${ANIOS_SIN_EXPERIENCIA} años, debes acreditar *al menos 1 año de experiencia laboral en el área*. Basta con tu contrato de trabajo o tus liquidaciones de sueldo: no necesitas un certificado de tu jefatura.`);
  if (faltan.length) l.push('', recibidos.titulo ? 'Ya tengo tu certificado de título. Para solicitar la aprobación de tu continuidad me faltan:' : 'Para solicitar la aprobación de tu continuidad necesito:', '', ...faltan.map((x) => `• ${x.cliente}`));
  l.push('', faltan.length ? 'Con estos documentos elevo tu solicitud y te confirmo apenas esté aprobada.' : 'Ya tengo todo: elevo tu solicitud y te confirmo apenas esté aprobada.');
  if (oferta) l.push('', oferta);
  l.push('', '¿Comenzamos tu proceso de matrícula? Te guío paso a paso.');
  if (ejecutivo) l.push('', ejecutivo);
  return l.join('\n');
}

export const nombrePdfSolicitud = (d = {}) => `Solicitud continuidad ${d.nombre || ''}`.trim().replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, ' ') + '.pdf';
