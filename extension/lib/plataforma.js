// Dirección de la plataforma: la publicada, o la copia local (http://localhost) si es la última que se
// abrió con la extensión activa (la guarda fondo.js en admisiongoBase).
export const PLATAFORMA_PUBLICADA = 'https://santotomasgo.github.io/AdmisionGo/';
export let PLATAFORMA = PLATAFORMA_PUBLICADA;
export async function basePlataforma() {
  try {
    // Si hay una copia local abierta, manda esa; si no, la última usada; si no, la publicada.
    const [local] = await chrome.tabs.query({ url: ['http://localhost/*', 'http://127.0.0.1/*'] });
    if (local?.url) { PLATAFORMA = new URL(local.url).origin + '/'; return PLATAFORMA; }
    const { admisiongoBase: b } = await chrome.storage.local.get('admisiongoBase');
    if (b) PLATAFORMA = b;
  } catch { /* sin acceso: publicada */ }
  return PLATAFORMA;
}
basePlataforma();

// Reutiliza la pestaña de la plataforma si ya está abierta (no acumula pestañas).
export async function abrirPlataforma(ruta = '') {
  const base = await basePlataforma();
  const url = `${base}#/${ruta}`;
  const [tab] = await chrome.tabs.query({ url: `${base}*` });
  if (tab) {
    await chrome.tabs.update(tab.id, { url, active: true });
    await chrome.windows.update(tab.windowId, { focused: true });
  } else await chrome.tabs.create({ url });
}
