import { capitalizar } from './nombres.js';

export const INSTITUCIONES = {
  UST: 'Universidad Santo Tomás',
  IP: 'Instituto Profesional Santo Tomás',
  CFT: 'Centro de Formación Técnica Santo Tomás',
};

export const ESTADOS_DATO = {
  verificado: { etiqueta: 'Dato oficial', clase: 'ok' },
  secundario: { etiqueta: 'Valor', clase: 'ok' },
  pendiente: { etiqueta: 'Por confirmar', clase: 'pend' },
  desactualizado: { etiqueta: 'Desactualizado', clase: 'bad' },
};

export const ESTADOS_POSTULANTE = {
  nuevo: 'Nuevo',
  contactado: 'Contactado',
  interesado: 'Interesado',
  cotizado: 'Cotizado',
  postulando: 'Postulando',
  documentacion: 'Documentación',
  matriculado: 'Matriculado',
  sin_respuesta: 'No contesta',
  descartado: 'Desiste',
};

const clp = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 });
export const pesos = (n) => (n === null || n === undefined || n === '' ? null : clp.format(Number(n)));

export const fecha = (d) => (d ? new Date(d).toLocaleDateString('es-CL', { day: '2-digit', month: 'short', year: 'numeric' }) : '');
// Día y hora siempre visibles en los registros (Eduardo, 24-12-2026): «mié 24 dic 2026, 16:05».
export const fechaHora = (d) => (d ? new Date(d).toLocaleString('es-CL', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric', hourCycle: 'h23', hour: '2-digit', minute: '2-digit' }) : '');

export const primerNombre = (n) => capitalizar(String(n ?? '').trim().split(/\s+/)[0] ?? '');

export function normalizarTexto(s) {
  return String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

export function telefonoWhatsApp(t) {
  let d = String(t ?? '').replace(/\D/g, '');
  if (d.length === 9 && d.startsWith('9')) d = `56${d}`;
  return d || null;
}

// Títulos profesionales siempre en masculino genérico, sin «(a)» (decisión de Eduardo, 23-12-2026: el título
// no tiene género, aunque el trato al cliente sea femenino). «Ingeniero(a) Agrónomo(a)» → «Ingeniero Agrónomo».
// Masculino genérico en todo texto (decisión de Eduardo, 23-12-2026: «en masculino, sin o/a, en todos lados»):
// «Ingeniero(a)», «Enfermero (a)», «Administrador/a Público/a», «el/la», «los/las» → forma masculina.
// Solo toca marcas pegadas a una palabra: una viñeta «(a)» al inicio de línea no cambia.
export function masculino(t) {
  if (typeof t !== 'string') return t;
  return t
    .replace(/(\p{L}) ?\((?:a|as)\)/giu, '$1')
    .replace(/(\p{L})\/(?:a|as)(?!\p{L})/giu, '$1')
    .replace(/\b(el|El|EL)\/(?:la|LA)\b/g, '$1')
    .replace(/\b(los|Los|LOS)\/(?:las|LAS)\b/g, '$1')
    .replace(/[ \t]{2,}/g, ' ');
}
export const tituloMasculino = (t) => (typeof t === 'string' ? masculino(t).trim() : t);

// Buscadores (Eduardo, 29-12-2026): si se pega un número en cualquier formato («+56 9 6448 4163», «56964484163»,
// «(9) 6448-4163»), se quitan espacios, signos y el +56, y se comparan los últimos 9 dígitos.
export function busquedaTelefono(q) {
  const s = String(q ?? '').trim();
  if (!/^[+\d\s().\-]+$/.test(s)) return '';
  const d = s.replace(/\D/g, '');
  if (d.length < 4) return '';
  return d.length > 9 ? d.slice(-9) : d;
}
export const coincideTelefono = (q, ...telefonos) => {
  const d = busquedaTelefono(q);
  return Boolean(d) && telefonos.some((t) => String(t ?? '').replace(/\D/g, '').includes(d));
};

// Tono serio (Eduardo, 29-12-2026: «los emoticones se ven poco serios y chabacanos»): ningún mensaje al cliente
// lleva emojis. Se quitan al final de cada mensaje generado; se mantienen viñetas (•), negritas y tachados.
export function sinEmojis(t) {
  return String(t ?? '')
    .replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{1F3FB}-\u{1F3FF}]\uFE0F?/gu, '')
    .replace(/[\uFE0F\u200D\u20E3]/g, '')
    .replace(/[ \t]+([,.:;!?])/g, '$1')
    .replace(/^[ \t]+/gm, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/[ \t]+$/gm, '');
}
