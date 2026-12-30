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

// Promoción propia (Eduardo, 29-12-2026): editable en «Mensajes listos» sin tocar el código. Si está activa y hoy
// cae entre sus fechas, manda sobre la del archivo. Fuera de fechas, los mensajes vuelven solos a la normalidad.
// Si el ejecutivo quitó la promoción de los mensajes (casilla «Incluir promoción»), queda así hasta que la vuelva a marcar.
const CLAVE_PROMO_ON = 'st-admision-promo-en-mensajes';
export const promoGuardada = () => { try { return localStorage.getItem(CLAVE_PROMO_ON) === '1'; } catch { return false; } }; // 30-12-2026: desactivada salvo que se marque
export const guardarPromo = (v) => { try { localStorage.setItem(CLAVE_PROMO_ON, v ? '1' : '0'); } catch { /* sin almacenamiento */ } };
export const CLAVE_PROMO = 'st-promo-propia';
export function promoPropia() {
  try { return typeof localStorage === 'undefined' ? null : JSON.parse(localStorage.getItem(CLAVE_PROMO) || 'null'); } catch { return null; }
}
export function guardarPromoPropia(p) {
  if (typeof localStorage === 'undefined') return;
  if (p) localStorage.setItem(CLAVE_PROMO, JSON.stringify(p)); else localStorage.removeItem(CLAVE_PROMO);
  try { window.dispatchEvent(new Event('st-promo')); } catch { /* sin ventana */ }
}
export function tramoVigente(fecha = new Date()) {
  const h = dia(fecha);
  const p = promoPropia();
  if (p && p.activa !== false && Number(p.porcentaje) > 0 && p.desde && p.hasta) {
    if (h >= p.desde && h <= p.hasta) return { ...p, porcentaje: Number(p.porcentaje), todas_online: p.todas_online !== false, propia: true };
    if (p.reemplaza) return null; // la promoción propia reemplaza a la del archivo aunque ya no esté vigente
  }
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
