// Propuesta rápida: cálculo y salida (Outlook HTML, texto WhatsApp).
// Los descuentos los ingresa el ejecutivo (autorizados para su caso); nunca se suponen.
import { pesos, primerNombre, INSTITUCIONES } from './formato.js';
import { avisoValor, duracionTexto } from './plantillas.js';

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
    ['Título', carrera.titulo],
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

export function propuestaTexto({ cliente, carrera, valor, condiciones, mensaje, ejecutivo }) {
  const k = calcular(valor, condiciones);
  const l = [`Hola ${primerNombre(cliente?.nombre) || ''}:`.replace(' :', ':'), ''];
  l.push(mensaje?.trim() || `Te comparto tu propuesta personalizada para estudiar *${carrera.nombre}*.`, '');
  for (const [a, b] of filasFicha(carrera)) l.push(`• ${a}: ${b}`);
  if (k) { l.push(''); for (const [a, b] of filasValores(k)) l.push(`• ${a}: ${b}`); }
  else l.push('', '• Valores: por confirmar con la lista oficial vigente.');
  l.push('', `_${avisoValor(valor)}_`);
  if (carrera.ficha_url) l.push('', `Más información: ${carrera.ficha_url}`);
  l.push('', '¿Te ayudo a reservar tu cupo?');
  if (ejecutivo?.nombre) l.push('', ejecutivo.nombre, [ejecutivo.cargo, 'Santo Tomás'].filter(Boolean).join(' · '));
  return l.join('\n');
}

// HTML con tablas y estilos en línea: es lo que Outlook de escritorio (motor de Word) respeta al pegar.
export function propuestaHtml({ cliente, carrera, valor, condiciones, mensaje, ejecutivo, firmaHtml }) {
  const k = calcular(valor, condiciones);
  const td = 'font-family:Arial,sans-serif;font-size:10.5pt;color:#222;padding:6px 10px;border-bottom:1px solid #DCE6DD';
  const fila = ([a, b]) => `<tr><td style="${td};color:#5C666F;width:38%">${esc(a)}</td><td style="${td};font-weight:bold">${esc(b)}</td></tr>`;
  const destacado = k?.cuota
    ? `<tr><td colspan="2" style="padding:14px 10px;background:#EAF4F1;font-family:Arial,sans-serif;color:${VERDE}"><span style="font-size:10pt">Tu mensualidad</span><br><span style="font-size:20pt;font-weight:bold">${esc(pesos(k.cuota))}</span><span style="font-size:10pt"> x ${k.cuotas} cuotas aprox.</span>${k.ahorro > 0 ? `<br><span style="font-size:10pt;color:${CALIDO};font-weight:bold">Ahorro total con tus descuentos: ${esc(pesos(k.ahorro))}</span>` : ''}</td></tr>`
    : '';
  const firma = firmaHtml || (ejecutivo?.nombre ? `<p style="font-family:Arial,sans-serif;font-size:10.5pt;color:#222;margin:12px 0 0"><b style="color:${VERDE}">${esc(ejecutivo.nombre)}</b><br>${esc([ejecutivo.cargo, 'Santo Tomás'].filter(Boolean).join(' · '))}${ejecutivo.correo ? `<br>${esc(ejecutivo.correo)}` : ''}</p>` : '');
  return `<div style="font-family:Arial,sans-serif;font-size:10.5pt;color:#222">
<p style="margin:0 0 10px">Hola ${esc(primerNombre(cliente?.nombre))}:</p>
<p style="margin:0 0 14px">${esc(mensaje?.trim() || `Te comparto tu propuesta personalizada para estudiar ${carrera.nombre}.`).replace(/\n/g, '<br>')}</p>
<table cellpadding="0" cellspacing="0" border="0" width="560" style="width:560px;border-collapse:collapse;border:1px solid #DCE6DD">
<tr><td colspan="2" bgcolor="${VERDE}" style="background:${VERDE};padding:12px 10px;border-bottom:3px solid ${CALIDO};font-family:Arial,sans-serif;color:#FFFFFF"><span style="font-size:9pt">Propuesta personalizada · Santo Tomás</span><br><span style="font-size:14pt;font-weight:bold">${esc(carrera.nombre)}</span></td></tr>
${filasFicha(carrera).map(fila).join('')}
${k ? filasValores(k).map(fila).join('') : fila(['Valores', 'Por confirmar con la lista oficial vigente'])}
${destacado}
<tr><td colspan="2" style="padding:8px 10px;font-family:Arial,sans-serif;font-size:8.5pt;color:#5C666F">${esc(avisoValor(valor))}${carrera.ficha_url ? ` · <a href="${esc(carrera.ficha_url)}" style="color:${ACENTO}">Ver ficha de la carrera</a>` : ''}</td></tr>
</table>
<p style="margin:14px 0 0">¿Te ayudo a reservar tu cupo? Respondo este correo o por WhatsApp.</p>
${firma}
</div>`;
}

// Versión nativa para WhatsApp: párrafos cortos, *negrita*, _cursiva_, ~tachado~ y pocos íconos.
export function propuestaWhatsApp({ cliente, carrera, valor, condiciones, mensaje, ejecutivo }) {
  const k = calcular(valor, condiciones);
  const nombre = primerNombre(cliente?.nombre);
  const l = [`Hola${nombre ? ` ${nombre}` : ''} 👋`, ''];
  if (mensaje?.trim()) l.push(mensaje.trim(), '');
  l.push('Te comparto tu *propuesta personalizada* para estudiar:', `🎓 *${carrera.nombre}*`);
  l.push(`_${[INSTITUCIONES[carrera.institucion], carrera.modalidades?.join(', ')].filter(Boolean).join(' · ')}_`, '');
  if (carrera.titulo) l.push(`📜 Título: ${carrera.titulo}`);
  const dur = duracionTexto(carrera);
  if (dur) l.push(`⏱️ Duración: ${dur}`);
  l.push('');
  if (k) {
    l.push(`💳 *Valores ${k.anio}*`);
    if (k.matricula != null) l.push(`• Matrícula: ${k.dm ? `*${pesos(k.matriculaFinal)}* ~${pesos(k.matricula)}~ (-${k.dm}%)` : pesos(k.matricula)}`);
    if (k.arancel != null) l.push(`• Arancel anual: ${k.da ? `*${pesos(k.arancelFinal)}* ~${pesos(k.arancel)}~ (-${k.da}%)` : pesos(k.arancel)}`);
    if (k.cuota) l.push(`• *Mensualidad: ${k.cuotas} cuotas de ${pesos(k.cuota)}* aprox.`);
    if (k.ahorro > 0) l.push(`✅ Ahorras *${pesos(k.ahorro)}* con tus descuentos`);
  } else l.push('💳 Valores: por confirmar con la lista oficial vigente.');
  l.push('', `_${avisoValor(valor)}_`);
  if (carrera.ficha_url) l.push('', `Más información: ${carrera.ficha_url}`);
  l.push('', '¿Te ayudo a reservar tu cupo? 🙌');
  if (ejecutivo?.nombre) l.push('', `*${ejecutivo.nombre}*`, [ejecutivo.cargo, 'Santo Tomás'].filter(Boolean).join(' · '));
  return l.join('\n');
}
