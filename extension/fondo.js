import { leerConfig } from './lib/config.js';
import { portapapeles } from './lib/conectores.js';

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({ id: 'buscar', title: 'Buscar carrera en Admisión ST: "%s"', contexts: ['selection'] });
  chrome.contextMenus.create({ id: 'registrar', title: 'Registrar postulante con lo seleccionado', contexts: ['selection'] });
});

chrome.contextMenus.onClicked.addListener(async (info) => {
  const { plataformaUrl } = await leerConfig();
  if (!plataformaUrl) return chrome.runtime.openOptionsPage();
  const sel = info.selectionText ?? '';
  if (info.menuItemId === 'buscar') chrome.tabs.create({ url: `${plataformaUrl}/#/catalogo?q=${encodeURIComponent(sel)}` });
  if (info.menuItemId === 'registrar') {
    const d = portapapeles.extraerDeTexto(sel);
    const q = new URLSearchParams({ ...Object.fromEntries(Object.entries(d).filter(([, v]) => v)), origen: 'Extensión', observaciones: d.nombre || d.rut ? '' : sel.slice(0, 300) });
    chrome.tabs.create({ url: `${plataformaUrl}/#/postulantes/nuevo?${q}` });
  }
});
