// Dirección fija de la plataforma: la extensión no necesita configuración.
export const PLATAFORMA = 'https://santotomasgo.github.io/AdmisionGo/';

// Reutiliza la pestaña de la plataforma si ya está abierta (no acumula pestañas).
export async function abrirPlataforma(ruta = '') {
  const url = `${PLATAFORMA}#/${ruta}`;
  const [tab] = await chrome.tabs.query({ url: `${PLATAFORMA}*` });
  if (tab) {
    await chrome.tabs.update(tab.id, { url, active: true });
    await chrome.windows.update(tab.windowId, { focused: true });
  } else await chrome.tabs.create({ url });
}
