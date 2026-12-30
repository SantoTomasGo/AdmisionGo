import { exportarRespaldo, importarRespaldo, resumenRespaldo } from './datos-local.js';

// Respaldo completo (AdmisionGo + configuración de la extensión), usado en Mi cuenta y en la Bienvenida
// (Eduardo, 30-12-2026: «debería aparecer una opción de importar configuración»).
export const conExt = (tipo, datos) => new Promise((ok) => {
  if (!document.documentElement.dataset.admisionExt) return ok(null);
  const t = setTimeout(() => { window.removeEventListener('message', m); ok(null); }, 4000);
  const m = (e) => { if (e.source === window && e.data?.fuente === 'admision-st-ext' && e.data.tipo === 'ext-respaldo-respuesta') { clearTimeout(t); window.removeEventListener('message', m); ok(e.data); } };
  window.addEventListener('message', m);
  window.postMessage({ fuente: 'admision-st', tipo, datos }, '*');
});

export async function descargarRespaldo(avisar) {
  const ext = await conExt('ext-respaldo-pedir');
  const j = JSON.parse(exportarRespaldo()); if (ext?.datos) j.extension = ext.datos;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(j)], { type: 'application/json' }));
  a.download = `respaldo-admisiongo-${new Date().toLocaleDateString('sv-SE')}.json`;
  a.click();
  avisar('Respaldo descargado: perfil, configuración e historial. Contiene datos de postulantes: guárdalo solo en tus cosas.');
}

// Se UNE con lo que ya hay (no borra nada) y recarga la página.
export async function restaurarRespaldo(e, avisar) {
  const f = e.target.files?.[0];
  e.target.value = '';
  if (!f) return;
  try {
    const texto = await f.text();
    const r = resumenRespaldo(texto);
    const fecha = r.fecha ? new Date(r.fecha).toLocaleString('es-CL', { hourCycle: 'h23' }) : 'sin fecha';
    if (!window.confirm(`Respaldo del ${fecha}: ${r.postulantes} postulantes, ${r.interacciones} contactos y ${r.config} ajustes.\n\nSe UNE con lo que hay en este computador (no se borra nada). Los postulantes repetidos (mismo RUT o teléfono) quedan una sola vez, con todos sus contactos. ¿Unirlo?`)) return;
    const n = importarRespaldo(texto);
    const ext = JSON.parse(texto).extension ? await conExt('ext-respaldo-cargar', JSON.parse(texto).extension) : null;
    avisar(`Respaldo unido: ${n.nuevos} postulantes nuevos, ${n.unidos} unificados y ${n.contactos} contactos agregados${ext?.ok ? ` · extensión: ${ext.cargados} ajustes y listas (bajas incluidas)` : JSON.parse(texto).extension ? ' · instala la extensión y vuelve a importar para traer su configuración' : ''}`); setTimeout(() => window.location.reload(), 900);
  } catch (err) { avisar(err.message); }
}
