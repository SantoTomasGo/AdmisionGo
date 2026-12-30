// Propuesta rápida: cálculo y salida (Outlook HTML, texto WhatsApp).
// Los descuentos los ingresa el ejecutivo (autorizados para su caso); nunca se suponen.
import { pesos, primerNombre, INSTITUCIONES, tituloMasculino, masculino, sinEmojis } from './formato.js';
import { avisoValor, duracionTexto, requisitosMatricula } from './plantillas.js';

const VERDE = '#004F45';
const ACENTO = '#008272';
const CALIDO = '#F26549';

export function calcular(valor, { descArancel = 0, descMatricula = 0 } = {}) {
  if (!valor) return null;
  const pct = (x) => Math.min(100, Math.max(0, Number(x) || 0));
  const da = pct(descArancel);
  const dm = pct(descMatricula);
  const arancel = valor.arancel_anual ?? null;
  const matricula = valor.matricula ?? null;
  const arancelFinal = arancel != null ? Math.round(arancel * (1 - da / 100)) : null;
  const matriculaFinal = matricula != null ? Math.round(matricula * (1 - dm / 100)) : null;
  const cuotas = valor.cuotas || null;
  return {
    anio: valor.anio, matricula, arancel, da, dm, arancelFinal, matriculaFinal, cuotas,
    cuota: cuotas && arancelFinal != null ? Math.round(arancelFinal / cuotas) : null,
    ahorro: (arancel != null ? arancel - arancelFinal : 0) + (matricula != null ? matricula - matriculaFinal : 0),
  };
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function filasFicha(carrera) {
  return [
    ['Institución', INSTITUCIONES[carrera.institucion]],
    ['Título', tituloMasculino(carrera.titulo)],
    ['Duración', duracionTexto(carrera)],
    ['Modalidad', carrera.modalidades?.join(', ')],
  ].filter(([, v]) => v);
}

function filasValores(k) {
  if (!k) return [];
  const f = [];
  if (k.matricula != null) f.push([`Matrícula ${k.anio}`, k.dm ? `${pesos(k.matriculaFinal)} (antes ${pesos(k.matricula)}, -${k.dm}%)` : pesos(k.matricula)]);
  if (k.arancel != null) f.push([`Arancel anual ${k.anio}`, k.da ? `${pesos(k.arancelFinal)} (antes ${pesos(k.arancel)}, -${k.da}%)` : pesos(k.arancel)]);
  if (k.cuota) f.push(['Mensualidad', `${k.cuotas} cuotas de ${pesos(k.cuota)} aprox.`]);
  return f;
}

// Feriados legales de Chile (Eduardo, 25-12-2026: la vigencia se cuenta siempre en horas hábiles). Solo importan
// los que caen de lunes a viernes. Fuente: calendario legal de feriados de Chile; revisar cada año.
export const FERIADOS_CL = new Set([
  '2026-01-01', '2026-04-03', '2026-05-01', '2026-05-21', '2026-06-29', '2026-07-16', '2026-09-18', '2026-10-12', '2026-11-01', '2026-12-08', '2026-12-25',
  '2027-01-01', '2027-03-26', '2027-05-21', '2027-06-21', '2027-06-28', '2027-07-16', '2027-09-17', '2027-10-11', '2027-11-01', '2027-12-08', '2027-12-31',
]);
const diaIso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const esDiaHabil = (d) => d.getDay() !== 0 && d.getDay() !== 6 && !FERIADOS_CL.has(diaIso(d));
// Suma horas contando solo días hábiles (sin sábados, domingos ni feriados). Si se parte un día no hábil,
// el plazo empieza a correr el siguiente día hábil a las 00:00.
export function sumarHorasHabiles(desde, horas) {
  let t = new Date(desde);
  let quedan = horas * 3600000;
  for (let i = 0; i < 400 && quedan > 0; i += 1) {
    const finDia = new Date(t.getFullYear(), t.getMonth(), t.getDate() + 1);
    if (!esDiaHabil(t)) { t = finDia; continue; }
    const tramo = Math.min(quedan, finDia - t);
    t = new Date(t.getTime() + tramo);
    quedan -= tramo;
  }
  return t;
}

// Vigencia de la cotización: 24 o 48 horas HÁBILES desde que se prepara, o 0 = sin caducidad (no se menciona plazo).
// Con campaña vigente (Eduardo, 29-12-2026) no corre el plazo de 24/48 h: manda la fecha límite de la campaña.
export function textoVigencia(condiciones, ahora = new Date()) {
  if (condiciones?.campana?.hasta) return '';
  const h = Number(condiciones?.validez);
  if (![24, 48].includes(h)) return '';
  let hasta = sumarHorasHabiles(ahora, h);
  // Si termina justo a medianoche, se muestra como las 23:59 del día hábil anterior (más claro para el cliente).
  if (hasta.getHours() === 0 && hasta.getMinutes() === 0) hasta = new Date(hasta.getTime() - 60000);
  const dia = hasta.toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '');
  const hora = `${String(hasta.getHours()).padStart(2, '0')}:${String(hasta.getMinutes()).padStart(2, '0')}`;
  const f = `${dia} a las ${hora}`;
  return `Esta cotización es válida por ${h} horas hábiles (hasta el ${f}).`;
}

// Oferta de campaña para el cliente (Eduardo, 29-12-2026: 35% en arancel con contrato firmado y pagado al 4 de enero).
// La cotización va con el descuento que elijas (en esta campaña, 0%); la oferta se muestra aparte, con el arancel
// que quedaría. condiciones.campana = { porcentaje, mensaje_cliente } (viene de data/catalogo/descuentos-campana-*.json).
export function ofertaCampana(valor, condiciones = {}, { negrita = true, integrado = false, carrera = '', categoria = '' } = {}, ahora = new Date()) {
  const c = condiciones?.campana;
  // Aunque la cotización ya lleve el descuento de la promoción, se explica su plazo y condición.
  if (!c?.porcentaje) return '';
  const k = calcular(valor, { descArancel: c.porcentaje, descMatricula: 0 });
  const b = (t) => (negrita ? `*${t}*` : t);
  // Contexto completo: qué es, sobre qué se aplica, el plazo exacto, cuánto falta y cuánto queda pagando.
  const fin = c.hasta ? new Date(`${c.hasta}T23:59:00`) : null;
  const dia = fin ? fin.toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '') : '';
  const dias = fin ? Math.ceil((new Date(`${c.hasta}T00:00:00`) - new Date(ahora.toDateString())) / 86400000) : null;
  const quedan = dias == null ? '' : dias <= 0 ? ' ¡Hoy es el último día!' : dias === 1 ? ' Queda solo 1 día.' : ` Quedan solo ${dias} días.`;
  // Texto propio (editor de promoción): {porcentaje} {fecha} {dias} {arancel} {cuotas} {cuota} {arancel_normal}.
  if (c.texto_cliente) {
    const v = { porcentaje: `${c.porcentaje}%`, fecha: dia, dias: dias == null ? '' : String(Math.max(dias, 0)), arancel: k?.arancelFinal != null ? pesos(k.arancelFinal) : '', cuotas: k?.cuotas ?? '', cuota: k?.cuota ? pesos(k.cuota) : '', arancel_normal: k ? pesos(k.arancel) : '' };
    const t = String(c.texto_cliente).replace(/\{(\w+)\}/g, (m, n) => (n in v ? v[n] : m));
    return negrita ? t : t.replace(/\*/g, '');
  }
  // Integrado en el mensaje (Eduardo, 29-12-2026): un párrafo que se lee como parte de la conversación, no un bloque pegado.
  if (integrado) {
    const abre = /cotiza|propuesta/.test(categoria) ? 'Y lo mejor:' : 'Además, te tengo una buena noticia:';
    const nombre = String(c.titulo || 'Promoción especial').toLowerCase();
    const resta = dias == null ? '' : dias <= 0 ? ', y hoy es el último día' : dias === 1 ? ', y queda solo 1 día' : `, y quedan solo ${dias} días`;
    const o = [`${abre} ${dia ? `hasta el ${b(dia)} ` : ''}tenemos una ${b(`${nombre} de ${c.porcentaje}% de descuento en el arancel`)}${carrera ? ` de ${carrera}` : ''}.`];
    if (k?.arancelFinal != null && Number(condiciones.descArancel || 0) !== Number(c.porcentaje)) o.push(`Con ella, tu arancel anual queda en ${b(pesos(k.arancelFinal))}${k.cuota ? ` (${k.cuotas} cuotas de ${b(pesos(k.cuota))} aprox.)` : ''} en vez de ${pesos(k.arancel)}.`);
    if (dia) o.push(`Eso sí, solo aplica si tu contrato queda ${b('firmado y pagado')} a más tardar ese día${resta}.`);
    return o.join(' ');
  }
  const l = [`${b(`${c.titulo || 'Promoción especial'}: ${c.porcentaje}% de descuento en el arancel`)} de tu carrera.`];
  if (dia) l.push(`Es una promoción por tiempo limitado: solo aplica si tu contrato queda ${b(`firmado y pagado a más tardar el ${dia}`)}.${quedan}`);
  const yaAplicado = Number(condiciones.descArancel || 0) === Number(c.porcentaje);
  if (k?.arancelFinal != null && !yaAplicado) l.push(`Con este descuento, tu arancel anual queda en ${b(pesos(k.arancelFinal))}${k.cuota ? ` (${k.cuotas} cuotas de ${b(pesos(k.cuota))} aprox.)` : ''}, en vez de ${pesos(k.arancel)}.`);
  return l.join('\n');
}

// Detalle de la «beca aprobada» del masivo (Eduardo, 30-12-2026: clientes que responden «¿cuál es la beca?»).
// Es la campaña vigente (comunicado interno de Admisión): % en el arancel con contrato firmado y pagado al plazo.
// Sale siempre que haya campaña, aunque la casilla de promoción esté desmarcada: es justo lo que el cliente pregunta.
export function detalleBeca(valor, campana, { negrita = true } = {}, ahora = new Date()) {
  const c = campana;
  if (!c?.porcentaje) return '';
  const b = (t) => (negrita ? `*${t}*` : t);
  const fin = c.hasta ? new Date(`${c.hasta}T23:59:00`) : null;
  const dia = fin ? fin.toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '') : '';
  const dias = fin ? Math.ceil((new Date(`${c.hasta}T00:00:00`) - new Date(ahora.toDateString())) / 86400000) : null;
  const quedan = dias == null ? '' : dias <= 0 ? ' Hoy es el último día.' : dias === 1 ? ' Queda solo 1 día.' : ` Quedan solo ${dias} días.`;
  const k = calcular(valor, { descArancel: c.porcentaje, descMatricula: 0 });
  const l = [`Corresponde a un ${b(`${c.porcentaje}% de descuento en el arancel`)} de tu carrera.`];
  if (k?.arancelFinal != null) l.push(`Con la beca, tu arancel anual queda en ${b(pesos(k.arancelFinal))}${k.cuota ? ` (${k.cuotas} cuotas de ${b(pesos(k.cuota))} aprox.)` : ''}, en vez de ${pesos(k.arancel)}.`);
  if (dia) l.push(`Para mantenerla, tu contrato debe quedar ${b('firmado y pagado')} a más tardar el ${b(dia)}.${quedan}`);
  return l.join('\n\n');
}

export function propuestaTexto({ cliente, carrera, valor, condiciones, mensaje, ejecutivo }) {
  const k = calcular(valor, condiciones);
  const l = [`Hola ${primerNombre(cliente?.nombre) || ''}:`.replace(' :', ':'), ''];
  l.push(mensaje?.trim() || `Te dejo el detalle de *${carrera.nombre}* para que lo revises con calma.`, '');
  for (const [a, b] of filasFicha(carrera)) l.push(`• ${a}: ${b}`);
  if (k) { l.push(''); for (const [a, b] of filasValores(k)) l.push(`• ${a}: ${b}`); }
  else l.push('', '• Valores: por confirmar con la lista oficial vigente.');
  if (k && ofertaCampana(valor, condiciones, { negrita: false })) l.push('', ofertaCampana(valor, condiciones, { negrita: false }));
  if (k && textoVigencia(condiciones)) l.push('', textoVigencia(condiciones));
  l.push('', 'Para matricularte necesitas:', ...requisitosMatricula(carrera).map((d) => `• ${d}`));
  l.push('', '¿Comenzamos tu proceso de matrícula? Envíame estos documentos y yo gestiono tu matrícula.');
  if (ejecutivo?.nombre) l.push('', ejecutivo.nombre, [ejecutivo.cargo, 'Santo Tomás'].filter(Boolean).join(' · '));
  return sinEmojis(masculino(l.join('\n')));
}

// HTML con tablas y estilos en línea: es lo que Outlook de escritorio (motor de Word) respeta al pegar.
export function propuestaHtml({ cliente, carrera, valor, condiciones, mensaje, ejecutivo, firmaHtml }) {
  const k = calcular(valor, condiciones);
  const td = 'font-family:Arial,sans-serif;font-size:10.5pt;color:#222;padding:6px 10px;border-bottom:1px solid #DCE6DD';
  const fila = ([a, b]) => `<tr><td style="${td};color:#5C666F;width:38%">${esc(a)}</td><td style="${td};font-weight:bold">${esc(b)}</td></tr>`;
  // Descuento protagonista (Eduardo, 29-12-2026): grande a la derecha del recuadro de la mensualidad.
  const pctDest = k?.da || Number(condiciones?.campana?.porcentaje) || 0;
  const destacado = k?.cuota
    ? `<tr><td colspan="2" style="padding:14px 10px;background:#EAF4F1"><table cellpadding="0" cellspacing="0" border="0" width="100%" style="border-collapse:collapse"><tr><td style="font-family:Arial,sans-serif;color:${VERDE};vertical-align:middle"><span style="font-size:10pt">Tu mensualidad</span><br><span style="font-size:20pt;font-weight:bold">${esc(pesos(k.cuota))}</span><span style="font-size:10pt"> x ${k.cuotas} cuotas aprox.</span>${k.ahorro > 0 ? `<br><span style="font-size:10pt;color:${CALIDO};font-weight:bold">Ahorro total con tus descuentos: ${esc(pesos(k.ahorro))}</span>` : ''}</td>${pctDest ? `<td align="right" style="font-family:Arial,sans-serif;color:${CALIDO};text-align:right;vertical-align:middle;white-space:nowrap"><span style="font-size:32pt;font-weight:bold;line-height:1">${pctDest}%</span><br><span style="font-size:9.5pt;font-weight:bold">de descuento en tu arancel</span></td>` : ''}</tr></table></td></tr>`
    : '';
  const firma = firmaHtml || (ejecutivo?.nombre ? `<p style="font-family:Arial,sans-serif;font-size:10.5pt;color:#222;margin:12px 0 0"><b style="color:${VERDE}">${esc(ejecutivo.nombre)}</b><br>${esc([ejecutivo.cargo, 'Santo Tomás'].filter(Boolean).join(' · '))}${ejecutivo.correo ? `<br>${esc(ejecutivo.correo)}` : ''}</p>` : '');
  return `<div style="font-family:Arial,sans-serif;font-size:10.5pt;color:#222">
<p style="margin:0 0 10px">Hola ${esc(primerNombre(cliente?.nombre))}:</p>
<p style="margin:0 0 14px">${esc(mensaje?.trim() || `Te dejo el detalle de ${carrera.nombre} para que lo revises con calma: valores, cómo se estudia y lo que necesitas para matricularte.`).replace(/\n/g, '<br>')}</p>
<table cellpadding="0" cellspacing="0" border="0" width="560" style="width:560px;border-collapse:collapse;border:1px solid #DCE6DD">
<tr><td colspan="2" bgcolor="${VERDE}" style="background:${VERDE};padding:12px 10px;border-bottom:3px solid ${CALIDO};font-family:Arial,sans-serif;color:#FFFFFF"><span style="font-size:9pt">Propuesta personalizada · Santo Tomás</span><br><span style="font-size:14pt;font-weight:bold">${esc(carrera.nombre)}</span></td></tr>
${filasFicha(carrera).map(fila).join('')}
${k ? filasValores(k).map(fila).join('') : fila(['Valores', 'Por confirmar con la lista oficial vigente'])}
${destacado}
</table>
${k && ofertaCampana(valor, condiciones, { negrita: false }) ? `<p style="margin:12px 0 0;padding:8px 10px;border-left:4px solid #F26549;background:#FFF3EF;font-size:10.5pt;color:#00362F"><b>${esc(ofertaCampana(valor, condiciones, { negrita: false })).replace(/\n/g, '<br>')}</b></p>` : ''}
${k && textoVigencia(condiciones) ? `<p style="margin:12px 0 0;font-size:10pt;color:#00362F"><b>${esc(textoVigencia(condiciones))}</b></p>` : ''}
${seccionesCorreo(carrera, valor)}
<p style="margin:18px 0 0">¿Comenzamos tu proceso de matrícula? Responde este correo con tus documentos y yo gestiono tu matrícula.</p>
${firma}
</div>`;
}

// Secciones del correo de propuesta. Contenido tomado del correo tipo que usa Admisión Online
// (Dirección de Admisión y Marketing, 16-12-2026) y de MÍMIR para Sede Online 2027; nada inventado.
const ONLINE_2027 = { inicio: '15 de marzo de 2027', primera_cuota: '25 de abril de 2027' };
function seccion(titulo, cuerpo) {
  return `<table cellpadding="0" cellspacing="0" border="0" width="560" style="width:560px;border-collapse:collapse;margin:18px 0 0">
<tr><td style="border-left:4px solid ${CALIDO};padding:2px 0 2px 10px;font-family:Arial,sans-serif;font-size:10pt;font-weight:bold;letter-spacing:1px;text-transform:uppercase;color:${VERDE}">${esc(titulo)}</td></tr>
<tr><td style="padding:8px 0 0 14px;font-family:Arial,sans-serif;font-size:10.5pt;line-height:1.5;color:#222">${cuerpo}</td></tr></table>`;
}
const lista = (items) => `<ul style="margin:0;padding:0 0 0 18px">${items.map((t) => `<li style="margin:0 0 4px">${esc(t)}</li>`).join('')}</ul>`;
export function seccionesCorreo(carrera, valor) {
  const online = (carrera.modalidades ?? []).some((m) => /online/i.test(m)) || valor?.sede === 'Sede Online';
  const out = [];
  if (online) {
    out.push(seccion('Cómo se estudia', `<p style="margin:0 0 6px">Modalidad 100% online y asincrónica, organizada en bimestres: el año académico se divide en 5 módulos de 8 semanas, con un máximo de 3 asignaturas por módulo. Cada asignatura tiene dos pruebas parciales y una final.</p><p style="margin:0">Obtienes el mismo título que en la carrera presencial.</p>`));
    if (valor?.anio === 2027 && valor?.sede === 'Sede Online') {
      out.push(seccion('Fechas clave', lista([`Inicio de clases: ${ONLINE_2027.inicio}`, `Primera mensualidad: ${ONLINE_2027.primera_cuota}`])));
    }
  }
  out.push(seccion('Formas de pago', lista(['Matrícula: pago al contado al momento de matricularte, por Webpay con débito o crédito (con crédito puedes dejarla en cuotas con tu banco).', 'Arancel: en mensualidades, como se indica arriba.'])));
  out.push(seccion('Crédito con Aval del Estado (CAE)', '<p style="margin:0">Si postulaste al FUAS y quedas seleccionado con el CAE, el beneficio se aplica internamente cuando INGRESA publique los resultados.</p>'));
  const docs = requisitosMatricula(carrera);
  out.push(seccion('Documentos para matricularte', lista(docs) + (carrera.continuidad_estudios ? '<p style="margin:6px 0 0;font-size:9.5pt;color:#5C666F">Plan de continuidad: según tu título y su antigüedad pueden pedirse requisitos adicionales; te los confirmo.</p>' : '')));
  out.push(seccion('Para reservar tu cupo, envíame', lista(['Nombres y apellidos', 'RUT', 'Correo electrónico y teléfono', 'Dirección, comuna y región', 'Fecha de nacimiento'])));
  return out.join('\n');
}

// Versión nativa para WhatsApp: párrafos cortos, *negrita*, _cursiva_, ~tachado~ y pocos íconos.
export function propuestaWhatsApp({ cliente, carrera, valor, condiciones, mensaje, ejecutivo }) {
  const k = calcular(valor, condiciones);
  const nombre = primerNombre(cliente?.nombre);
  const l = [`Hola${nombre ? ` ${nombre}` : ''}:`, ''];
  if (mensaje?.trim()) l.push(mensaje.trim(), '');
  l.push('Te dejo el detalle de la carrera:', '', `*${carrera.nombre}*`);
  l.push(`_${[INSTITUCIONES[carrera.institucion], carrera.modalidades?.join(', ')].filter(Boolean).join(' · ')}_`, '');
  if (carrera.titulo) l.push(`Título: ${tituloMasculino(carrera.titulo)}`);
  const dur = duracionTexto(carrera);
  if (dur) l.push(`Duración: ${dur}`);
  l.push('');
  if (k) {
    // Descuento protagonista (Eduardo, 29-12-2026): el porcentaje va en su propia línea, antes de los valores.
    // Descuento destacado en el título de los valores, sin mayúsculas ni íconos (tono serio, 29-12-2026).
    l.push(`*Valores ${k.anio}${k.da || k.dm ? ` con ${[k.da ? `${k.da}% de descuento en el arancel` : '', k.dm ? `${k.dm}% en la matrícula` : ''].filter(Boolean).join(' y ')}` : ''}*`);
    if (k.matricula != null) l.push(`• Matrícula: ${k.dm ? `*${pesos(k.matriculaFinal)}* ~${pesos(k.matricula)}~ (-${k.dm}%)` : pesos(k.matricula)}`);
    if (k.arancel != null) l.push(`• Arancel anual: ${k.da ? `*${pesos(k.arancelFinal)}* ~${pesos(k.arancel)}~ (-${k.da}%)` : pesos(k.arancel)}`);
    if (k.cuota) l.push(`• *Mensualidad: ${k.cuotas} cuotas de ${pesos(k.cuota)}* aprox.`);
    if (k.ahorro > 0) l.push(`• Ahorro en el primer año: *${pesos(k.ahorro)}*`);
  } else l.push('Valores: por confirmar con la lista oficial vigente.');
  if (k && ofertaCampana(valor, condiciones)) l.push('', ofertaCampana(valor, condiciones));
  if (k && textoVigencia(condiciones)) l.push('', `_${textoVigencia(condiciones)}_`);
  l.push('', '*Para matricularte necesitas:*', ...requisitosMatricula(carrera).map((d) => `• ${d}`));
  l.push('', '¿Comenzamos tu proceso de matrícula? Envíame por aquí estos documentos y yo gestiono tu matrícula.');
  if (ejecutivo?.nombre) l.push('', `*${ejecutivo.nombre}*`, [ejecutivo.cargo, 'Santo Tomás'].filter(Boolean).join(' · '));
  return sinEmojis(masculino(l.join('\n')));
}
