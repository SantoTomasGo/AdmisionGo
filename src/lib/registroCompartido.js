// Registro compartido entre navegadores (23-12-2026): Edge y Chrome (y otros PC si Documentos está en OneDrive)
// suman sus registros en un archivo común: Documentos\Santo Tomás\AdmisionGo Datos\registro-compartido.json.
// Cada 20 s: si el archivo cambió, se une (suma) con lo de este navegador; si aquí hay algo nuevo, se escribe
// la unión. Nunca se borra nada: solo se escribe una unión hecha sobre la última versión del archivo (rev);
// si otro navegador escribió antes, el conector la rechaza y se vuelve a unir en la siguiente vuelta.
import { exportarCompartido, importarRespaldo } from './datos-local.js';

const CLAVE = 'stsync-registro'; // fuera de los prefijos del respaldo: no viaja entre navegadores
let estado = { activo: false, manual: true, texto: 'Sin sincronizar todavía', ultima: null, error: null };
const oyentes = new Set();
const avisar = (e) => { estado = { ...estado, ...e }; for (const f of oyentes) f(estado); };
export const estadoRegistro = () => estado;
export function escucharRegistro(f) { oyentes.add(f); f(estado); return () => oyentes.delete(f); }

function pedir(pedido, ms = 20000) {
  return new Promise((listo) => {
    const id = `reg-${Date.now()}-${Math.random()}`;
    const fin = setTimeout(() => { window.removeEventListener('message', m); listo({ ok: false, motivo: 'la extensión no respondió' }); }, ms);
    function m(e) {
      if (e.source !== window || e.data?.fuente !== 'admision-st-ext' || e.data.tipo !== 'registro-compartido-respuesta' || e.data.id !== id) return;
      clearTimeout(fin); window.removeEventListener('message', m); listo(e.data);
    }
    window.addEventListener('message', m);
    window.postMessage({ fuente: 'admision-st', tipo: 'registro-compartido', id, pedido }, '*');
  });
}
const leerMemo = () => { try { return JSON.parse(localStorage.getItem(CLAVE) || '{}'); } catch { return {}; } };
const guardarMemo = (m) => { try { localStorage.setItem(CLAVE, JSON.stringify(m)); } catch { /* sin almacenamiento */ } };
const huella = (t) => { const s = t.replace(/"fecha":"[^"]*",/, ''); let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return `${s.length}:${h}`; };

async function leerTodo() {
  let texto = '', desde = 0, rev = null;
  for (let vuelta = 0; vuelta < 400; vuelta++) {
    const r = await pedir({ op: 'leer', desde });
    if (!r.ok) throw new Error(r.motivo || 'no se pudo leer');
    if (rev === null) rev = r.rev; else if (r.rev !== rev) { texto = ''; desde = 0; rev = r.rev; continue; } // cambió a medio leer
    texto += r.parte || ''; desde += (r.parte || '').length;
    if (r.fin) return { texto, rev };
  }
  throw new Error('archivo demasiado grande');
}

let corriendo = false;
export async function sincronizarRegistro() { await vuelta(); return estado; }
async function vuelta() {
  if (corriendo || !document.documentElement.dataset.admisionExt) {
    if (!document.documentElement.dataset.admisionExt) avisar({ activo: false, texto: 'Registro compartido: necesita la extensión' });
    return;
  }
  corriendo = true;
  try {
    const memo = leerMemo();
    const info = await pedir({ op: 'info' });
    if (!info.ok) {
      avisar({ activo: false, error: info.motivo, texto: info.sinConector ? 'Registro compartido: instala con el instalador oficial' : `Registro compartido: ${info.motivo}` });
      return;
    }
    let rev = info.rev;
    let cambios = 0;
    if (rev && rev !== memo.rev) {
      const { texto, rev: r } = await leerTodo();
      rev = r;
      if (texto) { const u = importarRespaldo(texto); cambios = u.nuevos + u.contactos; }
      memo.rev = rev; guardarMemo(memo);
      if (cambios) window.dispatchEvent(new Event('st-datos-externos'));
    }
    const mio = exportarCompartido();
    const h = huella(mio);
    if (h !== memo.escrito || !rev) {
      const w = await pedir({ op: 'escribir', rev: rev || '', texto: mio }, 60000);
      if (w.ok) { memo.rev = w.rev; memo.escrito = h; guardarMemo(memo); }
      else if (!w.conflicto) throw new Error(w.motivo || 'no se pudo escribir');
    }
    avisar({ activo: true, error: null, ultima: Date.now(), texto: cambios ? `Registro compartido ✓ · ${cambios} nuevos de otro navegador` : 'Registro compartido ✓' });
  } catch (e) {
    avisar({ activo: false, error: e.message, texto: `Registro compartido: ${e.message}` });
  } finally { corriendo = false; }
}

let iniciado = false;
export function iniciarRegistroCompartido() {
  if (iniciado) return; iniciado = true;
  // 30-12-2026 (Eduardo: «se volvió inavegable por lo lento»): ya no corre solo cada 20 s (armaba todo el registro
  // en la página y llamaba al conector de Windows). Se sincroniza solo con el botón «⟳ Sincronizar navegadores».
}
