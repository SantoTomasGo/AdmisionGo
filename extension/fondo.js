import { abrirPlataforma, PLATAFORMA } from './lib/plataforma.js';
import { portapapeles } from './lib/conectores.js';

chrome.runtime.onInstalled.addListener(() => {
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
  if (!url || !url.startsWith(PLATAFORMA)) return null;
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
