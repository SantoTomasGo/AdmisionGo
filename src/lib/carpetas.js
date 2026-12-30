// Carpeta de cada cliente en el PC del ejecutivo (Eduardo, 30-12-2026): «creo una carpeta en mis Documentos dentro
// de cada cliente con su RUT». Edge y Chrome permiten que la página cree carpetas dentro de una carpeta que el
// ejecutivo elige una vez (por ejemplo Documentos\Postulantes). El permiso se recuerda en este navegador.
const DB = 'admisiongo-carpetas', ST = 'h', CLAVE = 'base';

function abrir() {
  return new Promise((ok, mal) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(ST); r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error); });
}
async function leerBase() {
  try { const db = await abrir(); return await new Promise((ok) => { const q = db.transaction(ST).objectStore(ST).get(CLAVE); q.onsuccess = () => ok(q.result || null); q.onerror = () => ok(null); }); } catch { return null; }
}
async function guardarBase(h) {
  try { const db = await abrir(); await new Promise((ok) => { const tx = db.transaction(ST, 'readwrite'); tx.objectStore(ST).put(h, CLAVE); tx.oncomplete = ok; tx.onerror = ok; }); } catch { /* sin almacenamiento */ }
}

export const carpetasDisponibles = () => typeof window !== 'undefined' && 'showDirectoryPicker' in window;
export async function nombreBase() { return (await leerBase())?.name || ''; }

// Pide (o recuerda) la carpeta base. «cambiar» obliga a elegirla de nuevo.
async function base(cambiar = false) {
  let h = cambiar ? null : await leerBase();
  if (h) {
    const q = await h.queryPermission?.({ mode: 'readwrite' });
    if (q !== 'granted' && (await h.requestPermission?.({ mode: 'readwrite' })) !== 'granted') h = null;
  }
  if (!h) { h = await window.showDirectoryPicker({ id: 'admisiongo-postulantes', mode: 'readwrite', startIn: 'documents' }); await guardarBase(h); }
  return h;
}

// Crea (o abre) la carpeta del cliente y guarda ahí los archivos dados. Devuelve la ruta para mostrarla.
export async function carpetaDelCliente(nombre, archivos = [], { cambiar = false } = {}) {
  if (!carpetasDisponibles()) throw new Error('Este navegador no permite crear carpetas. Usa Edge o Chrome.');
  const b = await base(cambiar);
  const c = await b.getDirectoryHandle(nombre, { create: true });
  for (const a of archivos) {
    const fh = await c.getFileHandle(a.nombre, { create: true });
    const w = await fh.createWritable(); await w.write(a.blob); await w.close();
  }
  return `${b.name}\\${nombre}`;
}
