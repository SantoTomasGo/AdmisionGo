// Content script en la plataforma: avisa que la extensión está instalada y pasa los pedidos de WhatsApp.
document.documentElement.dataset.admisionExt = chrome.runtime.getManifest().version;
window.addEventListener('message', (e) => {
  if (e.source !== window || e.data?.fuente !== 'admision-st' || e.data.tipo !== 'whatsapp') return;
  const { id, telefono, texto } = e.data;
  chrome.runtime.sendMessage({ tipo: 'st-whatsapp', telefono, texto }, (r) => {
    window.postMessage({ fuente: 'admision-st-ext', id, ...(r ?? { ok: false, motivo: chrome.runtime.lastError?.message }) }, '*');
  });
});
