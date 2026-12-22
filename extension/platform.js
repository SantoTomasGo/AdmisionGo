(() => {
  'use strict';
  // Si la extensión se actualiza con la página abierta, este archivo se carga otra vez:
  // solo responde la copia más nueva (la anterior ya no tiene conexión).
  const marca = crypto.randomUUID();
  const vigente = () => document.documentElement.dataset.admisionGoInstancia === marca;
  document.documentElement.dataset.admisionGoInstancia = marca;
  document.querySelectorAll('#admisiongo-extension-322-status, [data-admisiongo-flotante]').forEach((e) => e.remove());

  const extensionVersion = chrome.runtime.getManifest().version;
  // La plataforma cambia de cliente sin recargar: el flujo se lee cada vez, no una sola vez al abrir.
  const flujoActual = () => new URLSearchParams(location.hash.includes('?') ? location.hash.slice(location.hash.indexOf('?') + 1) : location.search).get('flujo') || null;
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
  let mallaActual = null;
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
    fichaButton.dataset.admisiongoFlotante = 'ficha';
    fichaButton.textContent = 'Copiar ficha PNG';
    Object.assign(fichaButton.style, { position: 'fixed', right: '18px', bottom: '76px', zIndex: '2147483647', padding: '10px 12px', border: 0, borderRadius: '9px', background: '#087f5b', color: '#fff', font: '600 13px Arial', cursor: 'pointer' });
    fichaButton.onclick = async () => { fichaButton.disabled = true; try { await copiarFicha(); fichaButton.textContent = 'Ficha PNG copiada ✓ · copiar otra vez'; } catch (e) { setStatus('error', e.message); } finally { if (fichaButton) fichaButton.disabled = false; } };
    document.documentElement.appendChild(fichaButton);
  };
  const showMalla = () => {
    if (mallaButton || !mallaActual) return;
    mallaButton = document.createElement('button');
    mallaButton.type = 'button';
    mallaButton.dataset.admisiongoFlotante = 'malla';
    mallaButton.textContent = 'Preparar malla PDF en WhatsApp';
    Object.assign(mallaButton.style, { position: 'fixed', right: '18px', bottom: '122px', zIndex: '2147483647', padding: '10px 12px', border: 0, borderRadius: '9px', background: '#087f5b', color: '#fff', font: '600 13px Arial', cursor: 'pointer' });
    mallaButton.onclick = () => { mallaButton.disabled = true; pedir({ tipo: 'st-prepare-malla', id: workflowId, documento: mallaActual }); };
    document.documentElement.appendChild(mallaButton);
  };
  const hideMalla = () => { if (mallaButton) { mallaButton.remove(); mallaButton = null; } };
  // Cada cliente parte con sus propios botones: nunca quedan los del anterior.
  const limpiarBotones = () => { hideMalla(); if (fichaButton) { fichaButton.remove(); fichaButton = null; } fichaActual = null; mallaActual = null; };
  const SIN_CONEXION = 'La extensión se actualizó. Recarga esta página con F5 y vuelve a enviar.';
  function pedir(mensaje, responder = () => {}) {
    try {
      chrome.runtime.sendMessage(mensaje, (result) => { const error = chrome.runtime.lastError; responder(result, error?.message); });
    } catch { setStatus('error', SIN_CONEXION); responder(null, SIN_CONEXION); }
  }
  chrome.runtime.onMessage.addListener((message) => {
    if (message?.tipo !== 'st-stage') return;
    workflowId = message.id || workflowId;
    setStatus(message.stage, message.detail);
    if (message.stage === 'texto enviado; puedes preparar la malla') showMalla();
    if (message.stage === 'malla preparada') hideMalla();
    if (message.stage === 'error' && mallaButton) mallaButton.disabled = false; // se puede reintentar
  });
  window.addEventListener('message', (event) => {
    if (!vigente() || event.source !== window || event.data?.fuente !== 'admision-st' || event.data.tipo !== 'whatsapp' || !event.data.id) return;
    const { id, telefono, texto, imagen, documento } = event.data;
    limpiarBotones();
    workflowId = id;
    fichaActual = imagen || null;
    mallaActual = documento || null;
    showFicha();
    setStatus('solicitud recibida');
    pedir({ tipo: 'st-whatsapp', id, crmFlowId: flujoActual(), telefono, texto, imagen, documento }, (result, error) => {
      window.postMessage({ fuente: 'admision-st-ext', id, ...(result || { ok: false, motivo: error || 'La extensión no respondió' }) }, '*');
    });
  });
  let flujoAvisado = null;
  function avisarListo() {
    const flujo = flujoActual();
    if (!vigente() || (flujoAvisado !== null && flujo === flujoAvisado)) return;
    if (flujoAvisado !== null) limpiarBotones();
    flujoAvisado = flujo ?? '';
    pedir({ tipo: 'st-platform-ready', version: extensionVersion, flujo });
  }
  window.addEventListener('hashchange', avisarListo);
  avisarListo();
})();
