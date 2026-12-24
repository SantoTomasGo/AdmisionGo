// Gestiones registradas en el celular. Se guardan primero en el teléfono (funciona sin señal) y se suben
// a admisiongo-movil-registros.json en el Drive privado; la extensión del PC las anota en AdmisionGo
// (registro externo) con su fecha y hora reales. Se conservan 30 días en el archivo.
import { leer, escribir } from './drive.js';

const CLAVE = 'mv-registros';
const ARCHIVO = 'admisiongo-movil-registros.json';
const DIAS = 30;

export function locales() {
  try { return JSON.parse(localStorage.getItem(CLAVE) || '[]'); } catch { return []; }
}
function guardarLocales(l) { localStorage.setItem(CLAVE, JSON.stringify(l.slice(-500))); }

// item: { canal, nombre, telefono, email, asunto, contenido, carrera, etapa?, proximo? }
export function registrar(item) {
  const it = { ...item, id: `movil|${Date.now()}|${Math.random().toString(36).slice(2, 7)}`, fecha: new Date().toISOString(), origen: 'movil', subido: false };
  guardarLocales([...locales(), it]);
  return it;
}

// Sube lo pendiente mezclando con lo que ya está en Drive (otro celular pudo haber escrito).
export async function sincronizar() {
  const l = locales();
  const pend = l.filter((x) => !x.subido);
  if (!pend.length) return { subidos: 0 };
  const d = (await leer(ARCHIVO)) || { items: [] };
  const limite = Date.now() - DIAS * 86400000;
  const porId = new Map((d.items || []).filter((x) => new Date(x.fecha).getTime() > limite).map((x) => [x.id, x]));
  for (const x of pend) { const { subido: _s, ...limpio } = x; porId.set(x.id, limpio); }
  await escribir(ARCHIVO, { fecha: Date.now(), items: [...porId.values()] });
  const subidos = new Set(pend.map((x) => x.id));
  guardarLocales(locales().map((x) => (subidos.has(x.id) ? { ...x, subido: true } : x)));
  return { subidos: pend.length };
}
