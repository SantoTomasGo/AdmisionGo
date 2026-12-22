(() => {
  'use strict';
  // Al actualizarse la extensión este archivo se vuelve a cargar en la pestaña abierta: la copia
  // anterior queda sin conexión y la más nueva (última marca) es la única que responde.
  const marca = crypto.randomUUID();
  const vigente = () => document.documentElement.dataset.admisiongoCrmInstancia === marca;
  document.documentElement.dataset.admisiongoCrmInstancia = marca;
  document.querySelectorAll('#admisiongo-crm-status, [data-admisiongo-crm-fallback], button[data-admisiongo-crm]').forEach((e) => e.remove());

  const { leer, esPanel } = globalThis.AdmisionGoLead;
  const capsule = document.createElement('aside');
  capsule.id = 'admisiongo-crm-status';
  capsule.textContent = 'AdmisionGo · CRM listo';
  Object.assign(capsule.style, { position: 'fixed', right: '18px', bottom: '68px', zIndex: '2147483647', width: '300px', padding: '10px 12px', borderRadius: '10px', background: '#004f45', color: '#fff', font: '13px Arial,sans-serif', boxShadow: '0 4px 18px #0004' });
  document.documentElement.appendChild(capsule);
  const setCapsule = (stage, detail = '') => { capsule.textContent = detail ? `${stage}: ${detail}` : stage; capsule.style.background = stage === 'error' ? '#8b1e2d' : '#004f45'; };
  chrome.runtime.onMessage.addListener((message) => {
    if (message?.tipo === 'st-stage') setCapsule(message.stage, message.detail);
  });

  // Nunca falla en silencio: si la extensión perdió la conexión, lo dice en pantalla.
  function avisarExtension(mensaje) {
    const sinConexion = () => setCapsule('error', 'la extensión se actualizó. Recarga esta página con F5 y vuelve a intentar.');
    try { chrome.runtime.sendMessage(mensaje).catch((e) => { if (/invalidated|establish connection/i.test(e?.message ?? '')) sinConexion(); }); } catch { sinConexion(); }
  }

  const visible = (e) => e.getClientRects().length > 0;
  const panel = () => Array.from(document.querySelectorAll('[role="dialog"], [aria-modal="true"]')).filter(visible).at(-1) ?? null;
  const leadDelPanel = (dialog) => (dialog ? leer(dialog.innerText || '', dialog.querySelector('h2')?.textContent) : null);
  const claveDe = (lead) => `${lead.nombre}|${lead.telefono}|${lead.email}|${lead.carrera}`;

  let ultimo = { clave: '', hora: 0 };
  function abrirAdmisionGo(lead) {
    // Un doble clic (o Ctrl+C repetido) no debe abrir dos veces al mismo cliente.
    const clave = claveDe(lead);
    if (ultimo.clave === clave && Date.now() - ultimo.hora < 1500) return;
    ultimo = { clave, hora: Date.now() };
    setCapsule('CRM mapeado', `${lead.nombre} · enviando a AdmisionGo`);
    avisarExtension({ tipo: 'st-open-admisiongo', lead, origen: location.href });
  }

  function mapearActual() {
    const lead = leadDelPanel(panel()) ?? leer(window.getSelection()?.toString());
    if (!lead) return setCapsule('error', 'no encontré nombre y teléfono o correo. Selecciona el panel completo del lead y vuelve a intentar.');
    abrirAdmisionGo(lead);
  }

  function instalarBotonRespaldo() {
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.dataset.admisiongoCrmFallback = 'true';
    boton.textContent = 'Mapear CRM → AdmisionGo';
    boton.title = 'También puedes seleccionar el panel y usar Ctrl+C o Ctrl+Shift+A';
    Object.assign(boton.style, { position: 'fixed', right: '18px', bottom: '18px', zIndex: '2147483647', padding: '10px 13px', border: 0, borderRadius: '9px', background: '#004f45', color: '#fff', font: '600 13px Arial,sans-serif', cursor: 'pointer', boxShadow: '0 3px 14px #0004' });
    // Sin esto, el clic en el botón borraría la selección antes de leerla.
    boton.addEventListener('mousedown', (e) => e.preventDefault());
    boton.addEventListener('click', mapearActual);
    document.documentElement.appendChild(boton);
  }

  // El CRM reutiliza el mismo panel para varios clientes: los datos se leen al hacer clic, no antes.
  function instalarBoton() {
    if (!vigente()) return;
    const dialog = panel();
    const lead = leadDelPanel(dialog);
    if (!lead) return;
    const clave = claveDe(lead);
    if (dialog.dataset.admisiongoLeadKey !== clave) {
      dialog.dataset.admisiongoLeadKey = clave;
      setCapsule('CRM detectado', lead.nombre);
      avisarExtension({ tipo: 'st-crm-lead', lead, origen: location.href });
    }
    if (dialog.querySelector('button[data-admisiongo-crm]')) return;
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.dataset.admisiongoCrm = 'true';
    boton.textContent = 'Enviar a AdmisionGo';
    Object.assign(boton.style, { margin: '10px 0', padding: '9px 12px', border: 0, borderRadius: '8px', background: '#004f45', color: '#fff', fontWeight: '600', cursor: 'pointer' });
    boton.title = 'Prepara un mensaje de remarketing con los datos de este lead';
    boton.addEventListener('click', mapearActual);
    const heading = dialog.querySelector('h2');
    (heading?.parentElement ?? dialog).appendChild(boton);
  }

  let espera = null;
  new MutationObserver(() => { if (espera) return; espera = setTimeout(() => { espera = null; instalarBoton(); }, 150); })
    .observe(document.body, { childList: true, subtree: true, characterData: true });
  document.addEventListener('keydown', (event) => {
    if (vigente() && event.ctrlKey && event.shiftKey && event.key.toLowerCase() === 'a') { event.preventDefault(); mapearActual(); }
  });
  // Seleccionar todo el panel y copiarlo (Ctrl+C) también lo mapea.
  document.addEventListener('copy', () => {
    if (!vigente()) return;
    const texto = window.getSelection()?.toString() ?? '';
    if (!esPanel(texto)) return;
    const lead = leadDelPanel(panel()) ?? leer(texto);
    if (lead) abrirAdmisionGo(lead);
  });
  instalarBotonRespaldo();
  instalarBoton();
})();
