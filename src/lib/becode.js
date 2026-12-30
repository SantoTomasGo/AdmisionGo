// Beneficios BECODE (becas, convenios y descuentos internos) de la Sede Online, según MÍMIR (fuente secundaria).
// Eduardo, 29-12-2026: ordenar los beneficios para saber cómo responder y compararlos con la promoción vigente.
// Reglas: los porcentajes son de referencia (confirmar 2027 antes de prometer), nunca se nombra MÍMIR ni los
// códigos al cliente, y si el beneficio no es compatible con otros se aplica el mayor (manual).
import datos from '../../data/catalogo/becode-mimir-2027.json';

export const BECODE = datos.beneficios;
export const BECODE_FUENTE = datos._procedencia;
export const TIPOS_BENEFICIO = ['Convenio', 'Descuento', 'Beca'];

export const beneficioPorCodigo = (codigo) => BECODE.find((b) => b.codigo === codigo) ?? null;

const sinTildes = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export function buscarBeneficios(q = '') {
  const t = sinTildes(q).trim();
  if (!t) return BECODE;
  return BECODE.filter((b) => sinTildes(`${b.codigo} ${b.nombre} ${b.tipo} ${b.requisitos.join(' ')}`).includes(t));
}

// Compara el beneficio con la promoción. Devuelve el % que conviene aplicar al arancel y por qué.
export function compararConPromo(b, promo = 0) {
  const p = Number(promo) || 0;
  const n = b?.porcentaje;
  if (!b || b.aplica_a !== 'Arancel') return { aplica: null, motivo: 'Este beneficio no es un descuento de arancel: confírmalo con Admisión.' };
  if (n == null) return { aplica: null, motivo: `Porcentaje variable (${b.detalle}): confírmalo con Admisión antes de cotizar.` };
  if (!p) return { aplica: n, gana: 'beneficio', motivo: `Sin promoción vigente: se aplica el ${n}% del beneficio.` };
  if (b.compatible) {
    const total = Math.round((1 - (1 - p / 100) * (1 - n / 100)) * 1000) / 10;
    return { aplica: total, gana: 'cascada', motivo: `Compatible: en cascada ${p}% + ${n}% = ${total}% (confirmar que la campaña lo permita).` };
  }
  if (p >= n) return { aplica: p, gana: 'promo', motivo: `No compatible: se aplica el mayor. La promoción (${p}%) conviene más que el beneficio (${n}%).` };
  return { aplica: n, gana: 'beneficio', motivo: `No compatible: se aplica el mayor. El beneficio (${n}%) conviene más que la promoción (${p}%).` };
}

// Mensaje al cliente (WhatsApp). Sin códigos, sin MÍMIR, con cierre de matrícula.
export function respuestaBeneficio(b, { promo = 0, hasta = '', carrera = '', nombre = '' } = {}) {
  if (!b) return '';
  const c = compararConPromo(b, promo);
  const quien = nombre ? `${nombre}, ` : '';
  const l = [];
  const queEs = b.tipo === 'Convenio' ? `el convenio *${b.nombre}*` : b.tipo === 'Beca' ? `la *${b.nombre}*` : `el descuento *${b.nombre}*`;
  if (b.porcentaje != null) l.push(`${quien}${queEs} considera un *${b.porcentaje}% de descuento* en el ${b.aplica_a === 'Matrícula' ? 'valor de la matrícula' : 'arancel'}.`);
  else l.push(`${quien}${queEs} tiene un porcentaje que depende de tu caso: te lo confirmo con Admisión.`);
  if (c.gana === 'promo') l.push('', `Hoy te conviene más la *promoción del ${promo}%*${hasta ? `, vigente hasta el *${hasta}*` : ''}, porque se aplica el descuento mayor${carrera ? ` en *${carrera}*` : ''}.`);
  if (c.gana === 'beneficio' && promo) l.push('', `Como es mayor que la promoción vigente, te conviene aplicar este beneficio${carrera ? ` en *${carrera}*` : ''}.`);
  if (c.gana === 'cascada') l.push('', `Además se puede sumar a la promoción vigente del *${promo}%*.`);
  if (b.documentos?.length && c.gana !== 'promo') l.push('', 'Para solicitarlo necesito:', ...b.documentos.map((d) => `• ${d}`));
  l.push('', 'Asegura hoy tu cupo con este beneficio: la matrícula es 100% en línea y yo me encargo de gestionarla contigo. ¿Comenzamos tu proceso de matrícula? Te guío paso a paso.');
  return l.join('\n');
}

// Texto para el proyecto de Claude (referencia interna).
export function becodeParaProyecto() {
  const l = ['# Beneficios internos Sede Online (BECODE, referencia interna)', '', `${BECODE_FUENTE.nota}`, '', `Regla: ${BECODE_FUENTE.regla_compatibilidad} ${BECODE_FUENTE.decision_ejecutivo}`, '', 'Al cliente: nombra el beneficio y su porcentaje, compáralo con la promoción vigente (si no es compatible, se aplica el mayor) y cierra pidiendo los documentos. Nunca nombres MÍMIR ni los códigos.', ''];
  for (const t of TIPOS_BENEFICIO) {
    l.push(`## ${t}s`, '');
    for (const b of BECODE.filter((x) => x.tipo === t)) {
      l.push(`### ${b.nombre} — ${b.detalle}`, `- Aplica a: ${b.aplica_a} · Carreras: ${b.carreras} · Compatible con otros beneficios: ${b.compatible === true ? 'Sí' : b.compatible === false ? 'No' : 'Por confirmar'}`);
      if (b.requisitos.length) l.push(`- Requisitos: ${b.requisitos.join(' ')}`);
      if (b.documentos.length) l.push(`- Documentos: ${b.documentos.join(' ')}`);
      l.push('');
    }
  }
  return l.join('\n');
}
