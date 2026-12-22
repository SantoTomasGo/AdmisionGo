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
  // Cápsula del flujo: se arrastra por su encabezado, se minimiza con − y recuerda posición y estado.
  // Parte abajo a la izquierda para no tapar el botón Enviar de la plataforma.
  const status = document.createElement('aside');
  status.id = 'admisiongo-extension-322-status';
  status.innerHTML = '<div data-cab><b></b><button type="button" data-min></button></div><div data-texto></div><div data-botones></div>';
  Object.assign(status.style, { position: 'fixed', left: '14px', bottom: '14px', zIndex: '2147483647', width: '270px', padding: '8px 10px', borderRadius: '10px', background: '#004f45', color: '#fff', font: '13px Arial,sans-serif', boxShadow: '0 5px 20px #0004', userSelect: 'none' });
  const cab = status.querySelector('[data-cab]');
  Object.assign(cab.style, { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', cursor: 'move', font: '600 12px Arial,sans-serif', opacity: '.9' });
  cab.querySelector('b').textContent = `AdmisionGo ${extensionVersion}`;
  const minimizar = cab.querySelector('[data-min]');
  Object.assign(minimizar.style, { border: 0, borderRadius: '5px', padding: '0 7px', background: '#d9fdd3', color: '#004f45', font: '700 14px Arial', lineHeight: '18px', cursor: 'pointer' });
  const textoEstado = status.querySelector('[data-texto]');
  textoEstado.style.cssText = 'margin-top:4px;line-height:1.35';
  const botones = status.querySelector('[data-botones]');
  botones.style.cssText = 'display:flex;flex-direction:column;gap:5px;margin-top:6px';
  const plegar = (si) => {
    status.dataset.min = si ? '1' : '0';
    minimizar.textContent = si ? '+' : '−';
    minimizar.title = si ? 'Mostrar detalle' : 'Minimizar';
    textoEstado.style.display = si ? 'none' : 'block';
    botones.style.display = si || !botones.children.length ? 'none' : 'flex';
    status.style.width = si ? 'auto' : '270px';
  };
  const guardar = () => { const r = status.getBoundingClientRect(); chrome.storage.local.set({ admisiongoPlataformaCapsula: { left: r.left, top: r.top, min: status.dataset.min === '1' } }).catch(() => {}); };
  const ubicar = (left, top) => {
    status.style.left = `${Math.max(4, Math.min(innerWidth - status.offsetWidth - 4, left))}px`;
    status.style.top = `${Math.max(4, Math.min(innerHeight - status.offsetHeight - 4, top))}px`;
    status.style.right = 'auto'; status.style.bottom = 'auto';
  };
  minimizar.onclick = (e) => { e.stopPropagation(); plegar(status.dataset.min !== '1'); guardar(); };
  cab.onpointerdown = (e) => {
    if (e.target === minimizar) return;
    const r = status.getBoundingClientRect(); const dx = e.clientX - r.left, dy = e.clientY - r.top;
    const mover = (ev) => ubicar(ev.clientX - dx, ev.clientY - dy);
    const soltar = () => { removeEventListener('pointermove', mover); guardar(); };
    addEventListener('pointermove', mover); addEventListener('pointerup', soltar, { once: true });
    e.preventDefault();
  };
  document.documentElement.appendChild(status);
  plegar(false);
  chrome.storage.local.get('admisiongoPlataformaCapsula').then(({ admisiongoPlataformaCapsula: m }) => {
    if (!m) return;
    plegar(Boolean(m.min));
    if (Number.isFinite(m.left) && Number.isFinite(m.top)) ubicar(m.left, m.top);
  }).catch(() => {});
  addEventListener('resize', () => { if (status.style.top) ubicar(parseFloat(status.style.left), parseFloat(status.style.top)); });
  const setStatus = (stage, detail = '') => { textoEstado.textContent = detail ? `${stage}: ${detail}` : stage; status.style.background = stage === 'error' ? '#8b1e2d' : '#004f45'; if (stage === 'error' && status.dataset.min === '1') plegar(false); };
  setStatus('extensión conectada');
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
    Object.assign(fichaButton.style, { padding: '7px 10px', border: 0, borderRadius: '7px', background: '#d9fdd3', color: '#004f45', font: '600 12px Arial', cursor: 'pointer', textAlign: 'left' });
    fichaButton.onclick = async () => { fichaButton.disabled = true; try { await copiarFicha(); fichaButton.textContent = 'Ficha PNG copiada ✓ · copiar otra vez'; } catch (e) { setStatus('error', e.message); } finally { if (fichaButton) fichaButton.disabled = false; } };
    botones.appendChild(fichaButton); plegar(status.dataset.min === '1');
  };
  const showMalla = () => {
    if (mallaButton || !mallaActual) return;
    mallaButton = document.createElement('button');
    mallaButton.type = 'button';
    mallaButton.dataset.admisiongoFlotante = 'malla';
    mallaButton.textContent = 'Preparar malla PDF en WhatsApp';
    Object.assign(mallaButton.style, { padding: '7px 10px', border: 0, borderRadius: '7px', background: '#d9fdd3', color: '#004f45', font: '600 12px Arial', cursor: 'pointer', textAlign: 'left' });
    mallaButton.onclick = () => { mallaButton.disabled = true; pedir({ tipo: 'st-prepare-malla', id: workflowId, documento: mallaActual }); };
    botones.appendChild(mallaButton); plegar(false); // la malla requiere atención: se muestra
  };
  const hideMalla = () => { if (mallaButton) { mallaButton.remove(); mallaButton = null; plegar(status.dataset.min === '1'); } };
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
    if (vigente() && event.source === window && event.data?.fuente === 'admision-st' && event.data.tipo === 'correo-enviado') {
      const { nombre, telefono, email, texto } = event.data;
      pedir({ tipo: 'st-enviado', medio: 'correo', nombre, telefono, email, texto }, () => {});
      setStatus('correo listo', 'en el CRM puedes tipificar como Contactado (Correo)');
    }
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
