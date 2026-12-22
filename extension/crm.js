(() => {
  'use strict';
  // Al actualizarse la extensión este archivo se vuelve a cargar en la pestaña abierta: la copia
  // anterior queda sin conexión y la más nueva (última marca) es la única que responde.
  const marca = crypto.randomUUID();
  const vigente = () => document.documentElement.dataset.admisiongoCrmInstancia === marca;
  document.documentElement.dataset.admisiongoCrmInstancia = marca;
  document.querySelectorAll('#admisiongo-crm-status, [data-admisiongo-crm-fallback], button[data-admisiongo-crm]').forEach((e) => e.remove());

  const { leer, esPanel, fechaManana, mismoTelefono } = globalThis.AdmisionGoLead;
  // Cápsula del CRM: se arrastra por su encabezado, se minimiza y recuerda posición y estado.
  const capsule = document.createElement('aside');
  capsule.id = 'admisiongo-crm-status';
  capsule.innerHTML = '<div data-cab><b>AdmisionGo · CRM</b><button type="button" data-min></button></div><div data-cuerpo><div data-texto>CRM listo</div><div data-botones></div><ol data-log></ol></div>';
  Object.assign(capsule.style, { position: 'fixed', right: '18px', bottom: '68px', zIndex: '2147483647', width: '280px', padding: '8px 10px', borderRadius: '10px', background: '#004f45', color: '#fff', font: '13px Arial,sans-serif', boxShadow: '0 4px 18px #0004', userSelect: 'none' });
  const cab = capsule.querySelector('[data-cab]');
  Object.assign(cab.style, { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', cursor: 'move', font: '600 12px Arial,sans-serif', opacity: '.9' });
  const minimizar = cab.querySelector('[data-min]');
  Object.assign(minimizar.style, { border: 0, borderRadius: '5px', padding: '0 7px', background: '#d9fdd3', color: '#004f45', font: '700 14px Arial', lineHeight: '18px', cursor: 'pointer' });
  const textoEstado = capsule.querySelector('[data-texto]');
  textoEstado.style.cssText = 'margin-top:4px;line-height:1.35';
  const cuerpo = capsule.querySelector('[data-cuerpo]');
  const zonaBotones = capsule.querySelector('[data-botones]');
  zonaBotones.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin-top:8px';
  const listaLog = capsule.querySelector('[data-log]');
  listaLog.style.cssText = 'display:none;max-height:140px;overflow:auto;margin:8px 0 0;padding:6px 6px 6px 22px;background:#0003;border-radius:6px;font:11px/1.35 Consolas,monospace';
  const plegar = (si) => { capsule.dataset.min = si ? '1' : '0'; minimizar.textContent = si ? '+' : '−'; cuerpo.style.display = si ? 'none' : 'block'; capsule.style.width = si ? 'auto' : '280px'; };
  const guardar = () => { const r = capsule.getBoundingClientRect(); chrome.storage.local.set({ admisiongoCrmCapsula: { left: r.left, top: r.top, min: capsule.dataset.min === '1' } }).catch(() => {}); };
  const ubicar = (left, top) => {
    capsule.style.left = `${Math.max(4, Math.min(innerWidth - capsule.offsetWidth - 4, left))}px`;
    capsule.style.top = `${Math.max(4, Math.min(innerHeight - capsule.offsetHeight - 4, top))}px`;
    capsule.style.right = 'auto'; capsule.style.bottom = 'auto';
  };
  minimizar.onclick = (e) => { e.stopPropagation(); plegar(capsule.dataset.min !== '1'); guardar(); };
  cab.onpointerdown = (e) => {
    if (e.target === minimizar) return;
    const r = capsule.getBoundingClientRect(); const dx = e.clientX - r.left, dy = e.clientY - r.top;
    const mover = (ev) => ubicar(ev.clientX - dx, ev.clientY - dy);
    const soltar = () => { removeEventListener('pointermove', mover); guardar(); };
    addEventListener('pointermove', mover); addEventListener('pointerup', soltar, { once: true });
    e.preventDefault();
  };
  document.documentElement.appendChild(capsule);
  plegar(false);
  chrome.storage.local.get('admisiongoCrmCapsula').then(({ admisiongoCrmCapsula: m }) => {
    if (!m) return;
    plegar(Boolean(m.min));
    if (Number.isFinite(m.left) && Number.isFinite(m.top)) ubicar(m.left, m.top);
  }).catch(() => {});
  // Registro de todo lo que pasa (se puede copiar para reportar un error).
  const log = [];
  const setCapsule = (stage, detail = '') => {
    const linea = detail ? `${stage}: ${detail}` : stage;
    textoEstado.textContent = linea;
    log.push(`${new Date().toLocaleTimeString('es-CL')} ${linea}`); if (log.length > 200) log.shift();
    const li = document.createElement('li'); li.textContent = log.at(-1); listaLog.appendChild(li); listaLog.scrollTop = listaLog.scrollHeight;
    capsule.style.background = stage === 'error' ? '#8b1e2d' : '#004f45';
    if (stage === 'error') plegar(false);
  };
  const botonCapsula = (texto, accion, principal = false) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = texto;
    Object.assign(b.style, { border: 0, borderRadius: '6px', padding: '5px 8px', cursor: 'pointer', font: '600 12px Arial,sans-serif', background: principal ? '#F26549' : '#d9fdd3', color: principal ? '#fff' : '#004f45' });
    b.addEventListener('mousedown', (e) => e.preventDefault()); // no borra la selección del panel
    b.addEventListener('click', (e) => { e.stopPropagation(); accion(b); });
    zonaBotones.appendChild(b);
    return b;
  };
  const copiar = async (texto, que) => {
    try { await navigator.clipboard.writeText(texto); setCapsule('copiado', que); } catch { setCapsule('error', `no pude copiar ${que}`); }
  };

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

  // Botones fijos dentro de la cápsula (antes era un botón flotante aparte que tapaba el CRM).
  function instalarBotonesCapsula() {
    botonCapsula('Mapear → AdmisionGo', mapearActual).title = 'También: selecciona el panel y Ctrl+C, o Ctrl+Shift+A';
    botonCapsula('Ver log', (b) => { const ver = listaLog.style.display === 'none'; listaLog.style.display = ver ? 'block' : 'none'; b.textContent = ver ? 'Ocultar log' : 'Ver log'; });
    botonCapsula('Copiar log', () => copiar(log.join('\n'), 'el log'));
  }

  // ---------- Tipificar después de enviar por WhatsApp ----------
  // Cambia el estado a Contactado, elige WhatsApp, agenda para mañana 09:00 y pega el mensaje enviado
  // como nota. Lo último ("Agendar y cambiar estado") lo confirma el ejecutivo.
  const esperar = (fn, ms = 8000, paso = 150) => new Promise((ok) => {
    const fin = Date.now() + ms;
    const t = setInterval(() => { const r = fn(); if (r || Date.now() > fin) { clearInterval(t); ok(r || null); } }, paso);
  });
  const textoDe = (e) => (e?.innerText || e?.textContent || '').replace(/\s+/g, ' ').trim();
  const fijarValor = (el, valor) => {
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, valor);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const clic = (el) => { el.scrollIntoView?.({ block: 'center' }); for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, view: window })); };
  const opcionVisible = (re) => Array.from(document.querySelectorAll('[role="option"],[role="menuitem"],[role="menuitemradio"],li,button,[data-value]')).find((e) => visible(e) && re.test(textoDe(e)) && !e.closest('#admisiongo-crm-status'));
  const dialogoAgendar = () => Array.from(document.querySelectorAll('[role="dialog"],[aria-modal="true"],form,div')).filter(visible).find((d) => /Agendar pr[oó]xima llamada/i.test(textoDe(d.querySelector('h1,h2,h3,[class*="title"]') || d).slice(0, 80)) && d.querySelector('textarea'));
  const controlDeEtiqueta = (raiz, re) => {
    const etiqueta = Array.from(raiz.querySelectorAll('label,span,p,div')).find((e) => re.test(textoDe(e)) && textoDe(e).length < 30 && e.children.length <= 1);
    if (!etiqueta) return null;
    if (etiqueta.htmlFor) { const c = document.getElementById(etiqueta.htmlFor); if (c) return c; }
    let n = etiqueta;
    for (let i = 0; i < 4 && n; i++, n = n.parentElement) {
      const c = n.querySelector('select,input,textarea,button[role="combobox"],[role="combobox"]');
      if (c && c !== etiqueta) return c;
    }
    return null;
  };

  let envioPendiente = null;
  let botonTipificar = null;
  async function ofrecerTipificar(envio) {
    if (!envio?.texto || Date.now() - (envio.fecha || 0) > 3 * 3600000) return;
    envioPendiente = envio;
    plegar(false);
    const medio = envio.medio === 'correo' ? 'Correo' : 'WhatsApp';
    const quien = envio.nombre || envio.telefono || envio.email;
    if (envio.medio === 'correo') setCapsule('correo listo', `${quien}: cuando lo envíes, tipifica como Contactado`);
    else if (envio.preparado) setCapsule('WhatsApp preparado', `${quien}: cuando lo envíes, tipifica como Contactado`);
    else setCapsule('WhatsApp enviado', `${quien}: ¿tipificar como Contactado?`);
    if (!botonTipificar) {
      botonTipificar = botonCapsula('Tipificar', () => tipificar().catch((e) => setCapsule('error', e.message)), true);
      botonCapsula('Copiar nota', () => copiar(envioPendiente?.texto || '', 'la nota'));
    }
    botonTipificar.textContent = `Tipificar: Contactado (${medio})`;
    botonTipificar.title = `Contactado · ${medio} · mañana 09:00 · nota = mensaje enviado`;
  }

  async function llenarAgendamiento(dialogo, envio) {
    const medio = envio.medio === 'correo' ? 'Correo' : 'WhatsApp';
    const reMedio = envio.medio === 'correo' ? /^Correo$/i : /^WhatsApp$/i;
    setCapsule('agendamiento', `eligiendo ${medio}`);
    const tipo = controlDeEtiqueta(dialogo, /^Tipo$/i);
    if (tipo instanceof HTMLSelectElement) {
      const op = Array.from(tipo.options).find((o) => reMedio.test(o.textContent.trim()));
      if (!op) throw new Error(`el campo Tipo no tiene la opción ${medio}`);
      fijarValor(tipo, op.value);
    } else if (tipo) {
      clic(tipo);
      const op = await esperar(() => opcionVisible(reMedio), 3000);
      if (!op) throw new Error(`no encontré ${medio} en el campo Tipo; elígelo tú`);
      clic(op);
    } else throw new Error(`no encontré el campo Tipo; elige ${medio} tú`);

    setCapsule('agendamiento', 'fecha: mañana 09:00');
    const fecha = dialogo.querySelector('input[type="datetime-local"]') || controlDeEtiqueta(dialogo, /^Fecha y hora$/i);
    if (fecha instanceof HTMLInputElement) {
      const valor = fecha.type === 'datetime-local' ? fechaManana() : fechaManana().replace(/^(\d+)-(\d+)-(\d+)T/, '$3-$2-$1 ');
      fijarValor(fecha, valor);
    } else setCapsule('aviso', 'no encontré la fecha; revisa que quede para mañana');

    setCapsule('agendamiento', 'pegando el mensaje enviado en Notas');
    const nota = dialogo.querySelector('textarea');
    if (!nota) throw new Error('no encontré el campo Notas; usa Copiar nota y pégalo tú');
    fijarValor(nota, envio.texto);
    if (nota.value !== envio.texto) throw new Error('la nota no quedó igual al mensaje; usa Copiar nota');

    const confirmar = Array.from(dialogo.querySelectorAll('button')).find((b) => /Agendar y cambiar estado/i.test(textoDe(b)));
    if (confirmar) { confirmar.style.outline = '3px solid #F26549'; confirmar.style.outlineOffset = '2px'; }
    setCapsule('listo para confirmar', 'revisa y presiona "Agendar y cambiar estado"');
    const b = botonCapsula('Confirmar en CRM', () => { b.remove(); if (confirmar?.isConnected) { clic(confirmar); setCapsule('confirmando', 'esperando al CRM'); } else setCapsule('error', 'el popup ya se cerró'); }, true);
    // Monitorea el cierre del popup y el nuevo estado del lead.
    const cerrado = await esperar(() => !dialogo.isConnected || !visible(dialogo), 10 * 60000, 400);
    b.remove();
    if (!cerrado) return setCapsule('aviso', 'el popup sigue abierto');
    const ok = await esperar(() => /\bContactado\b/.test(textoDe(panel())), 6000);
    if (ok) { setCapsule('tipificado', `Contactado · ${medio} · agendado para mañana`); envioPendiente = null; botonTipificar?.remove(); botonTipificar = null; }
    else setCapsule('aviso', 'el popup se cerró; revisa que el estado diga Contactado');
  }

  async function tipificar() {
    const envio = envioPendiente;
    if (!envio) throw new Error('no hay un envío reciente para tipificar');
    const dialog = panel();
    const lead = leadDelPanel(dialog);
    if (!lead) throw new Error('abre el panel del lead en el CRM y vuelve a presionar Tipificar');
    const mismoCorreo = envio.email && lead.email && envio.email.trim().toLowerCase() === lead.email.trim().toLowerCase();
    if (!mismoCorreo && envio.telefono && lead.telefono && !mismoTelefono(envio.telefono, lead.telefono)) throw new Error(`el panel abierto es de ${lead.nombre}, no de ${envio.nombre || envio.telefono}`);
    let agendar = dialogoAgendar();
    if (!agendar) {
      setCapsule('estado', `cambiando ${lead.estado || 'estado'} → Contactado`);
      const actual = lead.estado ? Array.from(dialog.querySelectorAll('select,button,[role="combobox"],[role="button"],span,div')).find((e) => visible(e) && textoDe(e) === lead.estado && (e.matches('select,button,[role="combobox"],[role="button"]') || getComputedStyle(e).cursor === 'pointer')) : null;
      const select = Array.from(dialog.querySelectorAll('select')).find((s) => Array.from(s.options).some((o) => /^Contactado$/i.test(o.textContent.trim())));
      if (select) fijarValor(select, Array.from(select.options).find((o) => /^Contactado$/i.test(o.textContent.trim())).value);
      else if (actual) {
        clic(actual);
        const op = await esperar(() => opcionVisible(/^Contactado$/i), 3000);
        if (op) clic(op);
      }
      agendar = await esperar(dialogoAgendar, 6000);
      if (!agendar) {
        setCapsule('falta un paso', 'cambia tú el estado a Contactado; yo completo el popup');
        agendar = await esperar(dialogoAgendar, 5 * 60000, 300);
        if (!agendar) throw new Error('no apareció el popup "Agendar próxima llamada"');
      }
    }
    await llenarAgendamiento(agendar, envio);
  }

  // Si el ejecutivo cambia el estado a mano y aparece el popup, también se completa.
  let ultimoPopup = null;
  function vigilarPopup() {
    const d = dialogoAgendar();
    if (!d || d === ultimoPopup || !envioPendiente) return;
    ultimoPopup = d;
    if (d.querySelector('textarea')?.value) return;
    llenarAgendamiento(d, envioPendiente).catch((e) => setCapsule('error', e.message));
  }

  chrome.runtime.onMessage.addListener((m) => { if (m?.tipo === 'st-ofrecer-tipificar') ofrecerTipificar(m.envio); });
  chrome.storage.local.get('admisiongoUltimoEnvio').then(({ admisiongoUltimoEnvio: e }) => ofrecerTipificar(e)).catch(() => {});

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
  new MutationObserver(() => { if (espera) return; espera = setTimeout(() => { espera = null; instalarBoton(); if (vigente()) vigilarPopup(); }, 150); })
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
  instalarBotonesCapsula();
  instalarBoton();
})();
