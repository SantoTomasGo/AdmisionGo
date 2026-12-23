// Preferencias de estilo y envío (23-12-2026, pedido de Eduardo).
// Solo configuración de WhatsApp y correo: NUNCA datos de postulantes, mensajes con nombres, firma ni datos personales.
//  - exportarPreferencias(): descarga un JSON con esa configuración (para respaldar o para enviarla como recomendada).
//  - aplicarPreferencias(json): la carga en este navegador.
//  - configuración recomendada: public/preferencias-recomendadas.json (la de Eduardo). Se carga sola la primera vez
//    que alguien abre AdmisionGo; quien ya la usaba mantiene la suya y puede elegir «Usar la recomendada» en Mi cuenta.
import { perfil as perfilApi } from './datos.js';

// Claves de localStorage que son solo configuración (las de saludos, memorias por contacto y vistas con texto quedan fuera).
// Solo estilos y opciones de envío de WhatsApp y correo (Eduardo, 23-12-2026): NO entra la preferencia troncal /
// remarketing de cada ejecutivo, ni la plantilla, ni el orden propio de plantillas.
const CLAVES = ['st-admision-adjuntos'];
const CAMPOS_PERFIL = ['estilo_ficha', 'estilo_correo', 'estilo_banner'];
const ORIGEN = 'stpref-origen'; // fuera de los prefijos del respaldo general

export const origenPreferencias = () => { try { return localStorage.getItem(ORIGEN) || ''; } catch { return ''; } };

export async function leerPreferencias() {
  const local = {};
  for (const k of CLAVES) { try { const v = localStorage.getItem(k); if (v != null) local[k] = v; } catch { /* sin almacenamiento */ } }
  const p = await perfilApi.mio().catch(() => ({}));
  const perfil = Object.fromEntries(CAMPOS_PERFIL.filter((k) => p?.[k]).map((k) => [k, p[k]]));
  return { tipo: 'preferencias-admisiongo', version: 1, fecha: new Date().toISOString(), local, perfil };
}

export async function exportarPreferencias() {
  const j = await leerPreferencias();
  const url = URL.createObjectURL(new Blob([JSON.stringify(j, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a'); a.href = url; a.download = 'preferencias-admisiongo.json'; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function aplicarPreferencias(j, origen = 'archivo') {
  if (!j || j.tipo !== 'preferencias-admisiongo') throw new Error('El archivo no es un respaldo de preferencias de AdmisionGo.');
  for (const [k, v] of Object.entries(j.local ?? {})) if (CLAVES.includes(k) && typeof v === 'string') { try { localStorage.setItem(k, v); } catch { /* sin almacenamiento */ } }
  const perfil = Object.fromEntries(Object.entries(j.perfil ?? {}).filter(([k, v]) => CAMPOS_PERFIL.includes(k) && typeof v === 'string'));
  if (Object.keys(perfil).length) await perfilApi.guardar(perfil);
  try { localStorage.setItem(ORIGEN, origen); } catch { /* sin almacenamiento */ }
  // La extensión vuelve la cápsula a su lugar y estilo recomendados (si está instalada).
  if (origen === 'recomendada') window.postMessage({ fuente: 'admision-st', tipo: 'capsula-recomendada' }, '*');
}

export async function recomendadas() {
  const r = await fetch(`${import.meta.env.BASE_URL || './'}preferencias-recomendadas.json`, { cache: 'no-cache' });
  if (!r.ok) throw new Error('No se pudo leer la configuración recomendada.');
  return r.json();
}

export async function usarRecomendadas() { await aplicarPreferencias(await recomendadas(), 'recomendada'); }
export const mantenerPropias = () => { try { localStorage.setItem(ORIGEN, 'propia'); } catch { /* sin almacenamiento */ } };

// Primera vez en este navegador: si no hay ninguna preferencia guardada, se carga la recomendada.
// Quien ya usaba AdmisionGo queda con la suya (origen «propia»). Devuelve true si cargó algo.
export async function iniciarPreferencias() {
  if (origenPreferencias()) return false;
  const yaUsa = CLAVES.some((k) => { try { return localStorage.getItem(k) != null; } catch { return false; } });
  if (yaUsa) { mantenerPropias(); return false; }
  try { await usarRecomendadas(); return true; } catch { return false; }
}
