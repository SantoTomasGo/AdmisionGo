// Configuración aprendida por plantilla (Eduardo, 30-12-2026): cada mensaje recuerda cómo lo dejó el ejecutivo
// (ficha y malla). Al cambiarla se guarda sola en este navegador («Preferencia guardada») y se ofrece guardarla
// para todos los navegadores; esa confirmada tiene prioridad. Viaja con el registro compartido (archivo común en
// Documentos), que une por fecha la más reciente. Nunca se recuerda «Solo adjuntos»: esa casilla es siempre manual.
// Por defecto: ficha y malla marcadas.
export const CLAVE_LOCAL = 'st-admision-config-plantilla';
export const CLAVE_GLOBAL = 'st-admision-config-plantilla-global';
export const POR_DEFECTO = { ficha: true, malla: true };
const CAMPOS = ['ficha', 'malla'];

const leer = (k) => { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch { return {}; } };
const escribir = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sin almacenamiento */ } };
export const claveConfig = (plantillaId, canal) => `${plantillaId || 'general'}|${canal || 'whatsapp'}`;
const solo = (c = {}) => Object.fromEntries(CAMPOS.filter((k) => typeof c[k] === 'boolean').map((k) => [k, c[k]]));

// Manda la confirmada para todos los navegadores, salvo que en este navegador se haya cambiado después (lo último
// que hizo el ejecutivo aquí). En un navegador nuevo no hay local: carga la confirmada. Si no hay nada, por defecto.
export function configDe(plantillaId, canal) {
  const k = claveConfig(plantillaId, canal);
  const g = leer(CLAVE_GLOBAL)[k], l = leer(CLAVE_LOCAL)[k];
  const usarLocal = l && (!g || String(l.t || '') > String(g.t || ''));
  return { ...POR_DEFECTO, ...solo(usarLocal ? l : g), origen: usarLocal ? 'este' : g ? 'todos' : 'defecto' };
}
export function guardarLocal(plantillaId, canal, cambios) {
  const m = leer(CLAVE_LOCAL); const k = claveConfig(plantillaId, canal);
  m[k] = { ...solo(configDe(plantillaId, canal)), ...solo(cambios), t: new Date().toISOString() };
  escribir(CLAVE_LOCAL, m);
  return m[k];
}
export function guardarGlobal(plantillaId, canal, config) {
  const m = leer(CLAVE_GLOBAL); const k = claveConfig(plantillaId, canal);
  m[k] = { ...solo(config), t: new Date().toISOString() };
  escribir(CLAVE_GLOBAL, m);
  // La de este navegador queda igual, para que no compita con la confirmada.
  const l = leer(CLAVE_LOCAL); l[k] = { ...m[k] }; escribir(CLAVE_LOCAL, l);
  return m[k];
}
// ¿La de este navegador difiere de la confirmada para todos? (para ofrecer guardarla en todos)
export function distintaDeGlobal(plantillaId, canal) {
  const k = claveConfig(plantillaId, canal);
  const g = leer(CLAVE_GLOBAL)[k], l = leer(CLAVE_LOCAL)[k];
  if (!l) return false;
  return !g || CAMPOS.some((c) => g[c] !== l[c]);
}

// Une dos mapas por plantilla, quedándose con la más reciente (para el registro compartido).
export function unirConfig(a = {}, b = {}) {
  const out = { ...a };
  for (const [k, v] of Object.entries(b || {})) if (!out[k] || String(v?.t || '') > String(out[k]?.t || '')) out[k] = v;
  return out;
}
