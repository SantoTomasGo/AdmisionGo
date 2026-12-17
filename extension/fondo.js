import { abrirPlataforma, PLATAFORMA } from './lib/plataforma.js';
import { portapapeles } from './lib/conectores.js';

chrome.runtime.onInstalled.addListener((info) => {
  chrome.alarms.create('version', { periodInMinutes: 30 });
  // Al instalar o actualizar: las pestañas ya abiertas reciben los scripts sin tener que recargarlas.
  if (info.reason === 'install' || info.reason === 'update') reinyectar();
  chrome.contextMenus.create({ id: 'propuesta', title: 'Crear propuesta con lo seleccionado', contexts: ['selection'] });
  chrome.contextMenus.create({ id: 'programa', title: 'Buscar programa: "%s"', contexts: ['selection'] });
});

chrome.contextMenus.onClicked.addListener((info) => {
  const sel = info.selectionText ?? '';
  if (info.menuItemId === 'programa') abrirPlataforma(`atender?programa=${encodeURIComponent(sel)}`);
  if (info.menuItemId === 'propuesta') {
    const d = portapapeles.extraerDeTexto(sel);
    abrirPlataforma(`atender?${new URLSearchParams(Object.entries(d).filter(([, v]) => v))}`);
  }
});

// WhatsApp: reutiliza la pestaña de WhatsApp Web (sin recargarla). Solo si no hay ninguna abre una.
chrome.runtime.onMessage.addListener((m, _s, responder) => {
  if (m?.tipo !== 'st-whatsapp') return false;
  abrirEnWhatsApp(m).then(responder).catch((e) => responder({ ok: false, motivo: String(e?.message ?? e) }));
  return true;
});

// Descarga la imagen de la carrera (publicada en la plataforma). Si no existe, se sigue solo con texto.
async function traerImagen(url) {
  if (url?.datos) return url; // ficha ya compuesta (base64)
  if (typeof url !== 'string' || !url.startsWith(PLATAFORMA)) return null;
  try {
    const r = await fetch(url, { cache: 'no-cache' });
    const tipo = r.headers.get('content-type') ?? '';
    if (!r.ok || !tipo.startsWith('image/')) return null;
    const bytes = new Uint8Array(await r.arrayBuffer());
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return { datos: btoa(bin), tipo, nombre: decodeURIComponent(url.split('/').pop()) };
  } catch { return null; }
}

async function abrirEnWhatsApp({ telefono, texto, imagen }) {
  const archivo = await traerImagen(imagen);
  let [tab] = await chrome.tabs.query({ url: 'https://web.whatsapp.com/*' });
  if (!tab) {
    tab = await chrome.tabs.create({ url: 'https://web.whatsapp.com/' });
    await new Promise((ok) => {
      const fn = (id, info) => { if (id === tab.id && info.status === 'complete') { chrome.tabs.onUpdated.removeListener(fn); ok(); } };
      chrome.tabs.onUpdated.addListener(fn);
    });
  }
  await chrome.tabs.update(tab.id, { active: true });
  await chrome.windows.update(tab.windowId, { focused: true });
  const pedido = { tipo: 'st-abrir-chat', telefono, texto, imagen: archivo };
  try {
    return await chrome.tabs.sendMessage(tab.id, pedido);
  } catch {
    // Pestaña abierta antes de instalar la extensión: se inyecta el script y se reintenta.
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['whatsapp.js'] });
    return chrome.tabs.sendMessage(tab.id, pedido);
  }
}

// ---------- Actualización automática y centralizada ----------
// El instalador (ext/instalar-admision.bat, publicado en la plataforma) programa en Windows una tarea
// que cada 2 horas deja la versión nueva en la carpeta de la extensión. Aquí se detecta y se activa sola
// (si la ventanita no está abierta). Si en internet hay una más nueva que en la carpeta, se avisa en la ventanita.
const mayor = (a, b) => {
  const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  return false;
};
async function revisarVersion() {
  const usada = chrome.runtime.getManifest().version;
  try {
    const disco = await fetch(chrome.runtime.getURL('manifest.json') + '?v=' + Date.now(), { cache: 'no-store' }).then((r) => r.json());
    if (disco.version && mayor(disco.version, usada)) {
      const abiertas = await chrome.runtime.getContexts({ contextTypes: ['POPUP'] }).catch(() => []);
      if (!abiertas.length) { chrome.runtime.reload(); return; }
    }
  } catch { /* sigue con la revisión en internet */ }
  try {
    const web = await fetch(`${PLATAFORMA}ext/version.json?v=${Date.now()}`, { cache: 'no-store' }).then((r) => r.json());
    await chrome.storage.local.set({ version_web: web.version ?? null });
  } catch { /* sin internet: se revisa en el próximo ciclo */ }
}
chrome.alarms.onAlarm.addListener((a) => { if (a.name === 'version') revisarVersion(); });
chrome.runtime.onStartup.addListener(() => { chrome.alarms.create('version', { periodInMinutes: 30 }); setTimeout(revisarVersion, 15000); });
chrome.runtime.onMessage.addListener((m) => {
  if (m?.tipo === 'st-revisar-version') revisarVersion();
  if (m?.tipo === 'st-activar') setTimeout(() => chrome.runtime.reload(), 300);
  return false;
});

// Tras actualizarse, las pestañas ya abiertas (plataforma y WhatsApp Web) reciben los scripts nuevos sin recargarlas.
async function reinyectar() {
  for (const [url, archivo] of [[`${PLATAFORMA}*`, 'puente.js'], ['https://web.whatsapp.com/*', 'whatsapp.js']]) {
    for (const t of await chrome.tabs.query({ url })) chrome.scripting.executeScript({ target: { tabId: t.id }, files: [archivo] }).catch(() => {});
  }
}
