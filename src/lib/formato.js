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
