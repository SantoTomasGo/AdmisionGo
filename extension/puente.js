// Content script en la plataforma:
// 1) avisa que la extensión está instalada y pasa los pedidos de WhatsApp;
// 2) deja una copia de los datos de la plataforma para que la extensión los muestre al instante;
// 3) aplica en la plataforma lo que se registró desde la extensión (gestiones, contactos).
const CLAVE = 'st-admision-local-v1';
document.documentElement.dataset.admisionExt = chrome.runtime.getManifest().version;

// Correo para Outlook: la extensión guarda el .eml y lo abre con Outlook (sin pasar por la barra de descargas).
window.addEventListener('message', (e) => {
  if (e.source !== window || e.data?.fuente !== 'admision-st' || e.data.tipo !== 'correo') return;
  const { id, nombre, datos } = e.data;
  chrome.runtime.sendMessage({ tipo: 'st-correo', nombre, datos }, (r) => {
    window.postMessage({ fuente: 'admision-st-ext', id, ...(r ?? { ok: false, motivo: chrome.runtime.lastError?.message }) }, '*');
  });
});

window.addEventListener('message', (e) => {
  if (e.source !== window || e.data?.fuente !== 'admision-st' || e.data.tipo !== 'whatsapp') return;
  const { id, telefono, texto, imagen, documento } = e.data;
  chrome.runtime.sendMessage({ tipo: 'st-whatsapp', telefono, texto, imagen, documento }, (r) => {
    window.postMessage({ fuente: 'admision-st-ext', id, ...(r ?? { ok: false, motivo: chrome.runtime.lastError?.message }) }, '*');
  });
});

let ultimo = '';
function publicar() {
  const s = localStorage.getItem(CLAVE) ?? '';
  if (!s || s === ultimo) return;
  ultimo = s;
  chrome.storage.local.set({ datos: s, actualizado: Date.now() });
}

function aplicar(db, op) {
  if (op.op === 'interaccion') {
    if (!db.interacciones.some((i) => i.id === op.fila.id)) db.interacciones.push({ owner: 'local', created_at: op.fecha, updated_at: op.fecha, ...op.fila });
  } else if (op.op === 'postulante') {
    const p = db.postulantes.find((x) => x.id === op.id);
    if (p) Object.assign(p, op.cambios, { updated_at: op.fecha });
  }
}

let aplicando = false;
function aplicarPendientes() {
  if (aplicando) return;
  aplicando = true;
  chrome.storage.local.get('pendientes', ({ pendientes = [] }) => {
    try {
      const s = localStorage.getItem(CLAVE);
      if (!pendientes.length || !s) return;
      const db = JSON.parse(s);
      for (const op of pendientes) aplicar(db, op);
      localStorage.setItem(CLAVE, JSON.stringify(db));
      const hechos = new Set(pendientes.map((o) => o.uid));
      chrome.storage.local.get('pendientes', ({ pendientes: resto = [] }) => chrome.storage.local.set({ pendientes: resto.filter((o) => !hechos.has(o.uid)) }));
      publicar();
      // La plataforma relee sus datos al volver a la pestaña o al navegar.
      window.dispatchEvent(new Event('st-datos-externos'));
    } catch { /* se reintenta en el próximo ciclo */ } finally { aplicando = false; }
  });
}

aplicarPendientes();
publicar();
// Si la extensión se actualizó, esta copia antigua se detiene (la nueva se inyecta sola).
const ciclo = setInterval(() => {
  if (!chrome.runtime?.id) { clearInterval(ciclo); return; }
  try { aplicarPendientes(); publicar(); } catch { clearInterval(ciclo); }
}, 2000);
chrome.storage.onChanged.addListener((c) => { if (c.pendientes?.newValue?.length) aplicarPendientes(); });

