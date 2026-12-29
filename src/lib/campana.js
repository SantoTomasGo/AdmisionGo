// Descuento de campaña (correo interno de Admisión, 22-12-2026): mismo % para todas las carreras listadas,
// según la semana. Solo contra contrato enviado en sistema y con firma. Nunca se aplica a carreras no listadas.
import d from '../../data/catalogo/descuentos-campana-dic-2026.json';

export const CAMPANA = d;
// "P/C", "/PC" y "Plan Continuidad de Estudios" son lo mismo.
export const claveCarrera = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/[–-]\s*plan (de )?continuidad( de estudios)?/g, ' pc').replace(/plan (de )?continuidad( de estudios)?/g, ' pc')
  .replace(/\s*\/\s*p\s*\/?\s*c\b|\bp\s*\/\s*c\b/g, ' pc').replace(/[^a-z0-9]+/g, ' ').trim();
const LISTA = new Set(d.carreras.map(claveCarrera));
const dia = (f) => new Date(f).toLocaleDateString('sv-SE');

export function tramoVigente(fecha = new Date()) {
  const h = dia(fecha);
  return d.tramos.find((t) => h >= t.desde && h <= t.hasta) || null;
}
export const proximoTramo = (fecha = new Date()) => d.tramos.find((t) => t.desde > dia(fecha)) || null;
export const enCampana = (nombre) => LISTA.has(claveCarrera(nombre));

// { porcentaje, desde, hasta, condicion } si la carrera está en la lista y hoy hay tramo vigente.
export function descuentoCampana(nombre, fecha = new Date()) {
  const t = tramoVigente(fecha);
  // El 35% (29-12-2026) aplica a todas las carreras online, no solo a la lista (todas_online en el tramo).
  return t && (t.todas_online || enCampana(nombre)) ? { ...t, condicion: t.condicion || d.condicion } : null;
}
export const fechaCorta = (iso) => { const [y, m, dd] = iso.split('-'); return `${dd}-${m}${y !== '2026' ? `-${y}` : ''}`; };
