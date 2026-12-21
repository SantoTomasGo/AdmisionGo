(() => {
  'use strict';
  if (window.__ADMISIONGO_EXTENSION_301__) return;
  window.__ADMISIONGO_EXTENSION_301__ = true;

  const extensionVersion = chrome.runtime.getManifest().version;
  const routeParams = new URLSearchParams(location.hash.includes('?') ? location.hash.slice(location.hash.indexOf('?') + 1) : location.search);
  const crmFlowId = routeParams.get('flujo') || null;
  document.documentElement.dataset.admisionExt = extensionVersion;
  document.documentElement.dataset.admisionGoExtension = 'ready';
  const status = document.createElement('aside');
  status.id = 'admisiongo-extension-322-status';
  status.textContent = `AdmisionGo WhatsApp ${extensionVersion} · extensión detectada`;
  Object.assign(status.style, { position: 'fixed', right: '18px', bottom: '18px', zIndex: '2147483647', width: '300px', padding: '12px 14px', borderRadius: '12px', background: '#004f45', color: '#fff', font: '13px Arial,sans-serif', boxShadow: '0 5px 24px #0004' });
  document.documentElement.appendChild(status);
  const setStatus = (stage, detail = '') => { status.textContent = detail ? `${stage}: ${detail}` : stage; status.style.background = stage === 'error' ? '#8b1e2d' : '#004f45'; };
  let workflowId = null;
  let mallaButton = null;
  let fichaButton = null;
  let fichaActual = null;
  const copiarFicha = async () => {
    if (!fichaActual?.datos) throw new Error('No hay una ficha PNG disponible');
    const tipo = fichaActual.tipo || 'image/png';
    const bytes = Uint8Array.from(atob(fichaActual.datos), (c) => c.charCodeAt(0));
    const blob = new Blob([bytes], { type: tipo });
    if (!navigator.clipboard?.write || !window.ClipboardItem) throw new Error('El navegador bloqueó el portapapeles de imágenes');
    await navigator.clipboard.write([new ClipboardItem({ [tipo]: blob })]);
    setStatus('ficha PNG copiada', 'Ahora puedes pegarla con Ctrl+V en el chat de WhatsApp');
  };
  const showFicha = () => {
    if (fichaButton || !fichaActual) return;
    fichaButton = document.createElement('button');
    fichaButton.type = 'button';
    fichaButton.textContent = 'Copiar ficha PNG';
    Object.assign(fichaButton.style, { position: 'fixed', right: '18px', bottom: '76px', zIndex: '2147483647', padding: '10px 12px', border: 0, borderRadius: '9px', background: '#087f5b', color: '#fff', font: '600 13px Arial', cursor: 'pointer' });
    fichaButton.onclick = async () => { fichaButton.disabled = true; try { await copiarFicha(); fichaButton.textContent = 'Ficha PNG copiada ✓'; } catch (e) { setStatus('error', e.message); fichaButton.disabled = false; } };
    document.documentElement.appendChild(fichaButton);
  };
  const showMalla = () => {
    if (mallaButton) return;
    mallaButton = document.createElement('button');
    mallaButton.type = 'button';
    mallaButton.textContent = 'Preparar malla PDF en WhatsApp';
    Object.assign(mallaButton.style, { position: 'fixed', right: '18px', bottom: '18px', zIndex: '2147483647', padding: '10px 12px', border: 0, borderRadius: '9px', background: '#087f5b', color: '#fff', font: '600 13px Arial', cursor: 'pointer' });
    mallaButton.onclick = () => { mallaButton.disabled = true; chrome.runtime.sendMessage({ tipo: 'st-prepare-malla', id: workflowId }).catch(() => {}); };
    document.documentElement.appendChild(mallaButton);
  };
  const hideMalla = () => { if (mallaButton) { mallaButton.remove(); mallaButton = null; } };
  chrome.runtime.onMessage.addListener((message) => {
    if (message?.tipo !== 'st-stage') return;
    workflowId = message.id || workflowId;
    setStatus(message.stage, message.detail);
    if (message.stage === 'texto enviado; puedes preparar la malla') showMalla();
    if (message.stage === 'malla preparada' || message.stage === 'error') hideMalla();
  });
  window.addEventListener('message', (event) => {
    if (event.source !== window || event.data?.fuente !== 'admision-st' || event.data.tipo !== 'whatsapp' || !event.data.id) return;
    workflowId = event.data.id;
    fichaActual = event.data.imagen || null;
    showFicha();
    setStatus('solicitud recibida');
    chrome.runtime.sendMessage({ tipo: 'st-whatsapp', id: event.data.id, crmFlowId, telefono: event.data.telefono, texto: event.data.texto, imagen: event.data.imagen, documento: event.data.documento }, (result) => {
      const error = chrome.runtime.lastError;
      window.postMessage({ fuente: 'admision-st-ext', id: event.data.id, ...(result || { ok: false, motivo: error?.message || 'La extensión no respondió' }) }, '*');
    });
  });
  chrome.runtime.sendMessage({ tipo: 'st-platform-ready', version: extensionVersion, flujo: crmFlowId });
})();
