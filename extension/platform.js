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
  // Cápsula única (capsula.js): misma posición, estado y registro en la web, el CRM y WhatsApp.
  // Archivos nuevos con la versión anterior aún activa (Edge no la recargó): se pide activarla y se
  // detiene aquí para no fallar a medias. Al activarse, la página vuelve a cargar este script completo.
  if (!globalThis.AdmisionGoCapsula) { try { chrome.runtime.sendMessage({ tipo: 'st-activar' }).catch(() => {}); } catch {} return; }
  const cap = globalThis.AdmisionGoCapsula.crear('plataforma');
  const setStatus = (stage, detail = '') => cap.estado(stage, detail);
  const botones = cap.zona;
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
    botones.appendChild(fichaButton);
  };
  const showMalla = () => {
    if (mallaButton || !mallaActual) return;
    mallaButton = document.createElement('button');
    mallaButton.type = 'button';
    mallaButton.dataset.admisiongoFlotante = 'malla';
    mallaButton.textContent = 'Preparar malla PDF en WhatsApp';
    Object.assign(mallaButton.style, { padding: '7px 10px', border: 0, borderRadius: '7px', background: '#d9fdd3', color: '#004f45', font: '600 12px Arial', cursor: 'pointer', textAlign: 'left' });
    mallaButton.onclick = () => { mallaButton.disabled = true; pedir({ tipo: 'st-prepare-malla', id: workflowId, documento: mallaActual }); };
    botones.appendChild(mallaButton); cap.abrir(); // la malla requiere atención: se muestra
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
  // «Responder con IA» (31-12-2026): WhatsApp Web pide la respuesta; la arma la página (historial + plantillas o Claude).
  chrome.runtime.onMessage.addListener((message, _s, responder) => {
    if (message?.tipo !== 'st-ia-pedido' || !vigente()) return false;
    const id = message.id;
    const fin = setTimeout(() => { window.removeEventListener('message', oir); responder({ ok: false, motivo: 'AdmisionGo no respondió a tiempo.' }); }, 45000);
    function oir(e) { if (e.source !== window || e.data?.fuente !== 'admision-st' || e.data.tipo !== 'ia-respuesta' || e.data.id !== id) return; clearTimeout(fin); window.removeEventListener('message', oir); const { fuente, tipo, ...r } = e.data; responder(r); }
    window.addEventListener('message', oir);
    window.postMessage({ fuente: 'admision-st-ext', tipo: 'ia-pedido', id, telefono: message.telefono, titulo: message.titulo, mensajes: message.mensajes || [], categoria: message.categoria || '', sub: message.sub || '' }, '*');
    return true;
  });
  chrome.runtime.onMessage.addListener((message) => {
    if (message?.tipo !== 'st-stage') return;
    workflowId = message.id || workflowId;
    if (message.stage === 'texto enviado; puedes preparar la malla') showMalla();
    if (message.stage === 'malla preparada') hideMalla();
    if (message.stage === 'error' && mallaButton) mallaButton.disabled = false; // se puede reintentar
  });
  // Envíos por el WhatsApp del CRM (los lee crm.js): se entregan a AdmisionGo para el registro personal.
  const entregarExternos = async () => {
    if (!vigente()) return;
    const { admisiongoRegistroExterno: items = [] } = await chrome.storage.local.get('admisiongoRegistroExterno').catch(() => ({}));
    if (items.length) window.postMessage({ fuente: 'admision-st-ext', tipo: 'registro-externo', items }, '*');
  };
  window.addEventListener('message', async (event) => {
    if (!vigente() || event.source !== window || event.data?.fuente !== 'admision-st' || event.data.tipo !== 'registro-externo-ok') return;
    const ok = new Set(event.data.ids || []);
    const { admisiongoRegistroExterno: items = [] } = await chrome.storage.local.get('admisiongoRegistroExterno').catch(() => ({}));
    await chrome.storage.local.set({ admisiongoRegistroExterno: items.filter((x) => !ok.has(x.id)) }).catch(() => {});
    if (ok.size) setStatus('registro actualizado', `${ok.size} WhatsApp del CRM anotados en tu registro`);
  });
  chrome.storage.onChanged.addListener((c, area) => { if (area === 'local' && c.admisiongoRegistroExterno?.newValue?.length) setTimeout(entregarExternos, 1500); });
  setTimeout(entregarExternos, 3000);
  // Avisa a la extensión qué AdmisionGo se está usando (publicado o copia local) para abrir siempre el mismo.
  if (!/\/ext\//.test(location.pathname)) pedir({ tipo: 'st-base', base: location.origin + location.pathname });
  // Registro compartido entre navegadores: AdmisionGo pide leer/escribir el archivo común.
  // WhatsApp pendientes (cola del masivo) visibles en Actividad, con Enviar por cliente o todos (23-12-2026).
  const publicarCola = (cola) => window.postMessage({ fuente: 'admision-st-ext', tipo: 'cola-wsp', cola: Array.isArray(cola) ? cola : [] }, '*');
  chrome.storage.local.get('admisiongoColaWsp').then((r) => publicarCola(r.admisiongoColaWsp)).catch(() => {});
  chrome.storage.onChanged.addListener((c, area) => { if (area === 'local' && 'admisiongoColaWsp' in c) publicarCola(c.admisiongoColaWsp.newValue); });
  window.addEventListener('message', (event) => {
    if (!vigente() || event.source !== window || event.data?.fuente !== 'admision-st') return;
    if (event.data.tipo === 'cola-wsp-pedir') chrome.storage.local.get('admisiongoColaWsp').then((r) => publicarCola(r.admisiongoColaWsp)).catch(() => {});
    if (event.data.tipo === 'cola-wsp-agregar') {
      const t9 = (t) => String(t || '').replace(/\D/g, '').slice(-9);
      chrome.storage.local.get(['admisiongoColaWsp', 'admisiongoNoContactar']).then((r) => {
        const cola = r.admisiongoColaWsp || []; const nc = r.admisiongoNoContactar || {};
        for (const it of event.data.items || []) {
          const k = t9(it.telefono); if (!k || nc[k]) continue;
          const i = cola.findIndex((c) => t9(c.telefono) === k);
          // Masivo de seguimiento (29-12-2026): trae su propio mensaje por cliente; reemplaza al pendiente anterior.
          if (i >= 0 && event.data.reemplazar) cola[i] = { ...it, fecha: Date.now(), intentos: 0, origen: it.origen || 'bandejas' }; // el pedido nuevo manda entero: no hereda el texto del anterior
          else if (i < 0) cola.push({ ...it, fecha: Date.now(), intentos: 0, origen: it.origen || 'bandejas' });
        }
        return chrome.storage.local.set({ admisiongoColaWsp: cola });
      }).catch(() => {});
    }
    if (event.data.tipo === 'cola-wsp-quitar') {
      const fuera = new Set((event.data.telefonos || []).map((t) => String(t || '').replace(/\D/g, '').slice(-9)));
      chrome.storage.local.get('admisiongoColaWsp').then((r) => chrome.storage.local.set({ admisiongoColaWsp: (r.admisiongoColaWsp || []).filter((c) => !fuera.has(String(c.telefono || '').replace(/\D/g, '').slice(-9))) })).catch(() => {});
    }
    if (event.data.tipo === 'cola-wsp-enviar') {
      pedir({ tipo: 'st-recorrido', accion: 'repaso-cola', telefono: event.data.telefono || '', telefonos: event.data.telefonos || [], directo: Boolean(event.data.directo), titulo: event.data.titulo || '' }, (r, err) => window.postMessage({ fuente: 'admision-st-ext', tipo: 'cola-wsp-respuesta', ok: Boolean(r && !r.error && !err), error: r?.error || err || '' }, '*'));
    }
  });
  // Bandejas del CRM (Outbound / Meta) para la sección «Bandejas» de AdmisionGo (23-12-2026).
  const publicarBandejas = (b) => window.postMessage({ fuente: 'admision-st-ext', tipo: 'bandejas', bandejas: b || {} }, '*');
  // «No contactar» (pidieron la baja): AdmisionGo lo muestra en Bandejas y avisa antes de escribirles.
  const publicarNoContactar = () => chrome.storage.local.get('admisiongoNoContactar').then((r) => window.postMessage({ fuente: 'admision-st-ext', tipo: 'no-contactar', lista: r.admisiongoNoContactar || {} }, '*')).catch(() => {});
  chrome.storage.onChanged.addListener((c, area) => { if (area === 'local' && c.admisiongoNoContactar) publicarNoContactar(); });
  chrome.storage.onChanged.addListener((c, area) => { const r = area === 'local' && c.admisiongoFinalizarResultado?.newValue; if (r && vigente()) window.postMessage({ fuente: 'admision-st-ext', tipo: 'crm-finalizar', paso: 'resultado', ...r }, '*'); });
  const publicarEstadoBandeja = (e) => window.postMessage({ fuente: 'admision-st-ext', tipo: 'bandejas-estado', estado: e || null }, '*');
  chrome.storage.onChanged.addListener((c, area) => { if (area === 'local' && c.admisiongoBandejaEstado) publicarEstadoBandeja(c.admisiongoBandejaEstado.newValue); });
  const publicarEnviosExt = () => chrome.storage.local.get('admisiongoEnviosExt').then((r) => window.postMessage({ fuente: 'admision-st-ext', tipo: 'envios-ext', lista: r.admisiongoEnviosExt || [] }, '*')).catch(() => {});
  chrome.storage.local.get('admisiongoBandejas').then((r) => publicarBandejas(r.admisiongoBandejas)).catch(() => {});
  chrome.storage.onChanged.addListener((c, area) => { if (area === 'local' && 'admisiongoBandejas' in c) publicarBandejas(c.admisiongoBandejas.newValue); });
  // «Por responder» en Inicio (31-12-2026): WhatsApp Web, revisión del CRM, «Nuevo mensaje» del CRM y Outlook.
  const CLAVES_PR = ['admisiongoRespuestasWsp', 'admisiongoRespuestasCrm', 'admisiongoCrmNuevos', 'admisiongoCorreosPorResponder', 'admisiongoNoContactar', 'admisiongoEnviosExt', 'admisiongoAtendidos'];
  const publicarPorResponder = () => chrome.storage.local.get(CLAVES_PR).then((r) => window.postMessage({ fuente: 'admision-st-ext', tipo: 'por-responder', wsp: r.admisiongoRespuestasWsp || null, crm: r.admisiongoRespuestasCrm || null, crmNuevos: r.admisiongoCrmNuevos || null, correos: r.admisiongoCorreosPorResponder || null, noContactar: r.admisiongoNoContactar || {}, envios: (r.admisiongoEnviosExt || []).slice(-600).map((x) => [x.tel, x.fecha]), atendidos: r.admisiongoAtendidos || [] }, '*')).catch(() => {});
  chrome.storage.onChanged.addListener((c, area) => { if (area === 'local' && CLAVES_PR.some((k) => k in c)) publicarPorResponder(); });
  chrome.storage.onChanged.addListener((c, area) => { if (area === 'local' && ('admisiongoRecorridoResp' in c || 'admisiongoHistorialFlujos' in c || 'admisiongoRespAuto' in c)) chrome.storage.local.get(['admisiongoRespAuto', 'admisiongoRecorridoResp', 'admisiongoHistorialFlujos']).then((x) => window.postMessage({ fuente: 'admision-st-ext', tipo: 'respuestas-resultado', ok: true, config: x.admisiongoRespAuto || {}, estado: x.admisiongoRecorridoResp || null, historial: x.admisiongoHistorialFlujos || [] }, '*')).catch(() => {}); });
  window.addEventListener('message', (event) => {
    if (!vigente() || event.source !== window || event.data?.fuente !== 'admision-st') return;
    if (event.data.tipo === 'por-responder-pedir') publicarPorResponder();
    // Historial de AdmisionGo para las marcas de la lista de chats de WhatsApp Web (31-12-2026).
    if (event.data.tipo === 'masivo-programar') { const p = event.data; chrome.storage.local.get('admisiongoMasivosProgramados').then(({ admisiongoMasivosProgramados: l = [] }) => chrome.storage.local.set({ admisiongoMasivosProgramados: p.fecha ? [...l.filter((x) => !(x.fecha === String(p.fecha) && x.desde === String(p.desde || '12:00'))), { fecha: String(p.fecha), desde: String(p.desde || '12:00'), hasta: String(p.hasta || '18:00'), hecho: false }] : [] })).catch(() => {}); chrome.runtime.sendMessage({ tipo: 'st-log', entrada: { t: Date.now(), pagina: 'crm', stage: 'masivo programado', detail: p.fecha ? `${p.fecha} de ${p.desde} a ${p.hasta}` : 'programación borrada' } }).catch(() => {}); }
    if (event.data.tipo === 'tope-hoy') { const n = Math.max(0, Math.min(150, Number(event.data.limite) || 0)); chrome.storage.local.set({ admisiongoTopeHoy: n ? { fecha: new Date().toLocaleDateString('sv-SE'), limite: n } : null }).catch(() => {}); chrome.runtime.sendMessage({ tipo: 'st-log', entrada: { t: Date.now(), pagina: 'crm', stage: 'tope de hoy', detail: n ? `tope de WhatsApp Web de hoy: ${n} (pedido por el ejecutivo)` : 'tope de hoy vuelve al normal' } }).catch(() => {}); }
    if (event.data.tipo === 'trabajados' && event.data.m && typeof event.data.m === 'object') chrome.storage.local.set({ admisiongoTrabajadosWeb: { fecha: Date.now(), m: event.data.m } }).catch(() => {});
    if (event.data.tipo === 'respuestas') pedir({ ...event.data, tipo: 'st-respuestas', fuente: undefined }, (r, err) => window.postMessage({ fuente: 'admision-st-ext', tipo: 'respuestas-resultado', pid: event.data.pid, ...(r || { error: err || 'sin respuesta de la extensión' }) }, '*'));
    if (event.data.tipo === 'bandejas-pedir') { chrome.storage.local.get('admisiongoBandejas').then((r) => publicarBandejas(r.admisiongoBandejas)).catch(() => {}); publicarNoContactar(); publicarEnviosExt(); }
    if (event.data.tipo === 'crm-buscar') chrome.storage.local.set({ admisiongoCrmBuscar: { telefono: event.data.telefono || '', nombre: event.data.nombre || '', email: event.data.email || '', origen: event.data.origen || '', hasta: Date.now() + 2 * 60000 } }).then(() => { if (event.data.origen === 'remarketing') pedir({ tipo: 'st-ir', destino: 'crm' }); }).catch(() => {});
    // «Ver correos» (31-12-2026): Outlook web al frente con la búsqueda del correo del cliente.
    if (event.data.tipo === 'outlook-buscar') pedir({ tipo: 'st-owa-buscar', q: event.data.q || '' }, () => {});
    if (event.data.tipo === 'bandejas-control') chrome.storage.local.set({ admisiongoBandejaControl: event.data.accion === 'seguir' ? '' : event.data.accion });
    if (event.data.tipo === 'crm-finalizar') pedir({ tipo: 'st-crm-finalizar', telefono: event.data.telefono, nombre: event.data.nombre, estado: event.data.estado, motivo: event.data.motivo, nota: event.data.nota }, (r, err) => window.postMessage({ fuente: 'admision-st-ext', tipo: 'crm-finalizar', paso: 'enviado', ...(r || { ok: false, motivo: err || 'La extensión no respondió' }) }, '*'));
    if (event.data.tipo === 'abrir-claude') pedir({ tipo: 'st-abrir-claude', url: event.data.url }, () => {});
    if (event.data.tipo === 'mimir-pedir') pedir({ tipo: 'st-mimir', forzar: Boolean(event.data.forzar) }, (r, err) => window.postMessage({ fuente: 'admision-st-ext', tipo: 'mimir', ...(r || {}), error: r?.error || err || '' }, '*'));
    if (event.data.tipo === 'no-contactar') pedir({ tipo: 'st-no-contactar', telefono: event.data.telefono, nombre: event.data.nombre, email: event.data.email, frase: event.data.frase, quitar: Boolean(event.data.quitar), origen: 'manual' }, () => publicarNoContactar());
    if (event.data.tipo === 'bandejas-leer') pedir({ tipo: 'st-bandejas-pedir', cola: event.data.cola, modo: event.data.modo }, (r, err) => window.postMessage({ fuente: 'admision-st-ext', tipo: 'bandejas-respuesta', ok: Boolean(r && !r.error && !err), error: r?.error || err || '' }, '*'));
  });
  // AdmisionGo Celular: conectar Google desde la web con la cuenta indicada (se guarda solo en este PC).
  window.addEventListener('message', (event) => {
    if (!vigente() || event.source !== window || event.data?.fuente !== 'admision-st' || event.data.tipo !== 'celular-conectar') return;
    pedir({ tipo: 'st-celular-conectar', cuenta: event.data.cuenta || '', soloSilencio: Boolean(event.data.soloSilencio) }, (r, err) => window.postMessage({ fuente: 'admision-st-ext', tipo: 'celular-respuesta', ...(r || {}), error: r?.error || err || '' }, '*'));
  });
  // «Configuración recomendada» en AdmisionGo: la cápsula olvida tamaño, plegado y lugares propios y vuelve a los recomendados.
  window.addEventListener('message', (event) => {
    if (!vigente() || event.source !== window || event.data?.fuente !== 'admision-st' || event.data.tipo !== 'capsula-recomendada') return;
    chrome.storage.local.remove(['admisiongoCapsula', 'admisiongoCapsulaLugar']).catch(() => {});
  });
  window.addEventListener('message', (event) => {
    if (!vigente() || event.source !== window || event.data?.fuente !== 'admision-st' || event.data.tipo !== 'registro-compartido') return;
    const { id, pedido } = event.data;
    pedir({ tipo: 'st-registro', pedido }, (r) => window.postMessage({ fuente: 'admision-st-ext', tipo: 'registro-compartido-respuesta', id, ...(r || { ok: false, motivo: 'la extensión no respondió' }) }, '*'));
  });
  // Mensaje recordado por canal (Atender lo deja en localStorage): se copia a la extensión para que el CRM
  // muestre antes de cada masivo qué les llegará a los clientes (23-12-2026).
  let vistaPrevia = ''; let listaPrevia = ''; let promoPrevia = null;
  const copiarVista = () => {
    if (!vigente()) return;
    const v = { whatsapp: localStorage.getItem('st-admision-vista-whatsapp'), outlook: localStorage.getItem('st-admision-vista-outlook') };
    const pls = localStorage.getItem('st-admision-plantillas');
    // «Incluir promoción» de AdmisionGo: el masivo lo anota en cada cliente en cola (30-12-2026).
    const promo = localStorage.getItem('st-admision-promo-en-mensajes') === '1';
    if (promo !== promoPrevia) { promoPrevia = promo; chrome.storage.local.set({ admisiongoPromoMensajes: promo }).catch(() => {}); }
    if (pls && pls !== listaPrevia) { listaPrevia = pls; try { chrome.storage.local.set({ admisiongoListaPlantillas: JSON.parse(pls) }).catch(() => {}); } catch { /* lista inválida */ } }
    const firma = JSON.stringify(v);
    if (firma === vistaPrevia) return;
    vistaPrevia = firma;
    const leer = (t) => { try { return t ? JSON.parse(t) : null; } catch { return null; } };
    chrome.storage.local.set({ admisiongoVistaMensajes: { whatsapp: leer(v.whatsapp), outlook: leer(v.outlook) } }).catch(() => {});
  };
  copiarVista(); setInterval(copiarVista, 2000);
  // «Cambiar» desde el CRM: al elegir (o mantener) la plantilla, AdmisionGo avisa y se vuelve al CRM.
  window.addEventListener('message', (event) => {
    // «← Volver al CRM» de Enviar (30-12-2026): vuelve a la pestaña del CRM que ya existe.
    if (vigente() && event.source === window && event.data?.fuente === 'admision-st' && event.data.tipo === 'ir-crm') return pedir({ tipo: 'st-ir', destino: 'crm' });
    if (!vigente() || event.source !== window || event.data?.fuente !== 'admision-st' || event.data.tipo !== 'masivo-plantilla-lista') return;
    vistaPrevia = ''; copiarVista();
    setTimeout(() => {
      chrome.storage.local.set({ admisiongoPlantillaConfirmada: { t: Date.now(), canal: event.data.canal || '', plantilla: event.data.plantilla || '' } }).catch(() => {});
      pedir({ tipo: 'st-ir-crm' });
    }, 400);
  });
  // Correo: la extensión guarda el .eml y lo abre en Outlook (evita el aviso de Edge al descargar).
  // Check "También WhatsApp CRM" de AdmisionGo: el CRM lo lee al terminar un envío.
  window.addEventListener('message', (event) => {
    if (!vigente() || event.source !== window || event.data?.fuente !== 'admision-st' || event.data.tipo !== 'wsp-crm') return;
    chrome.storage.local.set({ admisiongoWspCrm: Boolean(event.data.activo) }).catch(() => {});
  });
  window.addEventListener('message', (event) => {
    if (!vigente() || event.source !== window || event.data?.fuente !== 'admision-st' || event.data.tipo !== 'abrir-eml') return;
    const { id, nombre, eml } = event.data;
    window.postMessage({ fuente: 'admision-st-ext', tipo: 'eml-recibido', id }, '*');
    pedir({ tipo: 'st-eml', nombre, eml }, (r) => window.postMessage({ fuente: 'admision-st-ext', tipo: 'eml-listo', id, ...(r || {}) }, '*'));
  });
  // Flujo uno a uno completo: AdmisionGo manda qué pasos hacer después del primer envío.
  window.addEventListener('message', (event) => {
    if (!vigente() || event.source !== window || event.data?.fuente !== 'admision-st' || event.data.tipo !== 'flujo-uno') return;
    const { tipo: _t, fuente: _f, ...f } = event.data;
    const cambios = { admisiongoFlujoUno: { ...f, hasta: Date.now() + 20 * 60000 } };
    if (f.correoSolo && f.email) cambios.admisiongoCorreoAuto = { email: f.email, hasta: Date.now() + 20 * 60000 };
    // «Enviar el WhatsApp solo» del uno a uno (decisión de Eduardo, 22-12-2026): whatsapp.js presiona Enviar para este número.
    if (f.wspAuto && f.telefono) cambios.admisiongoEnvioAuto = { telefono: f.telefono, hasta: Date.now() + 4 * 60000 };
    chrome.storage.local.set(cambios).catch(() => {});
  });
  // Recorrido: AdmisionGo avisa que no pudo preparar el mensaje de este lead (falta carrera o un dato).
  window.addEventListener('message', (event) => {
    if (!vigente() || event.source !== window || event.data?.fuente !== 'admision-st' || event.data.tipo !== 'auto-falla') return;
    chrome.storage.local.set({ admisiongoAutoFalla: { telefono: event.data.telefono || '', email: event.data.email || '', motivo: String(event.data.motivo || 'faltan datos'), fecha: Date.now() } }).catch(() => {});
  });
  // Uno a uno semiautomático: el ejecutivo marca «Enviar el correo solo» y/o «Tipificar solo en el CRM».
  window.addEventListener('message', (event) => {
    if (!vigente() || event.source !== window || event.data?.fuente !== 'admision-st' || event.data.tipo !== 'auto-uno') return;
    const { email, telefono, correo, tipificar } = event.data;
    const hasta = Date.now() + 10 * 60000;
    const cambios = {};
    if (correo && email) cambios.admisiongoCorreoAuto = { email, hasta };
    if (tipificar) cambios.admisiongoTipificarAuto = { email: email || '', telefono: telefono || '', hasta };
    chrome.storage.local.set(cambios).catch(() => {});
  });
  // Correo por Outlook web: AdmisionGo manda el correo armado y la extensión lo redacta en Outlook web.
  window.addEventListener('message', (event) => {
    if (!vigente() || event.source !== window || event.data?.fuente !== 'admision-st' || event.data.tipo !== 'outlook-web') return;
    const { id, ...correo } = event.data;
    pedir({ ...correo, tipo: 'st-owa' }, (r) => window.postMessage({ fuente: 'admision-st-ext', tipo: 'outlook-web-listo', id, ...(r || { ok: false, motivo: 'la extensión no respondió' }) }, '*'));
  });
  // Registro de AdmisionGo -> lista de leads trabajados (teléfono/correo y fecha), para marcar la bandeja del CRM.
  window.addEventListener('message', async (event) => {
    if (!vigente() || event.source !== window || event.data?.fuente !== 'admision-st' || event.data.tipo !== 'trabajados') return;
    const { admisiongoTrabajados: t = {} } = await chrome.storage.local.get('admisiongoTrabajados').catch(() => ({}));
    for (const [k, f] of Object.entries(event.data.items || {})) if (!t[k] || t[k] < f) t[k] = f;
    await chrome.storage.local.set({ admisiongoTrabajados: t }).catch(() => {});
  });
  // AdmisionGo Móvil: copia de clientes e historial que la extensión sube al Drive privado (celular.js).
  window.addEventListener('message', async (event) => {
    if (!vigente() || event.source !== window || event.data?.fuente !== 'admision-st' || event.data.tipo !== 'respaldo-movil' || !event.data.datos) return;
    await chrome.storage.local.set({ admisiongoRespaldoMovil: event.data.datos }).catch(() => {});
  });
  // Registro único: todas las gestiones de AdmisionGo para el registro en la nube (celular.js lo mezcla y sube).
  window.addEventListener('message', async (event) => {
    if (!vigente() || event.source !== window || event.data?.fuente !== 'admision-st' || event.data.tipo !== 'registro-pc' || !event.data.datos) return;
    await chrome.storage.local.set({ admisiongoRegistroPc: event.data.datos }).catch(() => {});
  });
  // Barrido general automático (CRM + WhatsApp Web) desde AdmisionGo.
  window.addEventListener('message', (event) => {
    if (!vigente() || event.source !== window || event.data?.fuente !== 'admision-st' || event.data.tipo !== 'barrido-auto') return;
    const { id, ...m } = event.data;
    chrome.runtime.sendMessage({ ...m, tipo: 'st-barrido-auto' }).then((r) => window.postMessage({ fuente: 'admision-st-ext', tipo: 'barrido-auto-respuesta', id, ...(r || {}) }, '*')).catch((e) => window.postMessage({ fuente: 'admision-st-ext', tipo: 'barrido-auto-respuesta', id, error: e.message }, '*'));
  });
  // «⟳ Sincronizar navegadores» (solo a mano, 30-12-2026): une la configuración de la extensión con el otro navegador.
  window.addEventListener('message', (event) => {
    if (!vigente() || event.source !== window || event.data?.fuente !== 'admision-st' || event.data.tipo !== 'sincronizar-ext') return;
    const { id } = event.data;
    pedir({ tipo: 'st-sincronizar' }, (r, err) => window.postMessage({ fuente: 'admision-st-ext', tipo: 'sincronizar-ext-respuesta', id, ...(r || { ok: false, motivo: err || 'la extensión no respondió' }) }, '*'));
  });
  // Recorrido de la base controlado desde AdmisionGo.
  window.addEventListener('message', async (event) => {
    if (event.source !== window || event.data?.fuente !== 'admision-st' || event.data.tipo !== 'recorrido') return;
    const { id, accion, config } = event.data;
    const responder = (r) => window.postMessage({ fuente: 'admision-st-ext', tipo: 'recorrido-respuesta', id, ...(r || {}) }, '*');
    if (!vigente()) return responder({ error: 'La extensión se actualizó: recarga esta página.' });
    if (accion === 'leer-config') return responder({ config: (await chrome.storage.local.get('admisiongoRecorridoConfig').catch(() => ({}))).admisiongoRecorridoConfig || null });
    if (config) await chrome.storage.local.set({ admisiongoRecorridoConfig: config }).catch(() => {});
    if (accion === 'guardar') return responder({ ok: true });
    pedir({ tipo: 'st-recorrido', accion, ...(accion === 'lanzar' ? { config } : {}) }, (r, err) => responder(r || { error: err || 'sin respuesta de la extensión' }));
  });
  // Pasar AdmisionGo a otro navegador (Eduardo, 29-12-2026: «no quiero hacer todo desde cero»): el respaldo de
  // Mi cuenta también lleva la configuración de la extensión. Solo ajustes y listas de trabajo; nunca claves ni enlaces
  // con el celular. Al cargar, lo que ya existe aquí se respeta, salvo las bajas, que siempre se suman.
  const CLAVES_RESPALDO = ['admisiongoRecorridoConfig', 'admisiongoNoContactar', 'admisiongoColaWsp', 'admisiongoTrabajados', 'admisiongoPorTipificar', 'admisiongoRegistroExterno', 'admisiongoConversaciones', 'admisiongoBandejas', 'admisiongoBandejasRespaldo', 'admisiongoRespuestasWsp', 'admisiongoRespuestasCrm', 'admisiongoCapsula', 'admisiongoCapsulaLugar', 'admisiongoRitmo', 'admisiongoRelojChico', 'admisiongoTipificarAuto', 'admisiongoAlertaWsp', 'admisiongoFlotante', 'admisiongoWspDiario', 'admisiongoTramosCrm'];
  window.addEventListener('message', async (event) => {
    if (event.source !== window || event.data?.fuente !== 'admision-st' || !['ext-respaldo-pedir', 'ext-respaldo-cargar'].includes(event.data.tipo)) return;
    const responder = (r) => window.postMessage({ fuente: 'admision-st-ext', tipo: 'ext-respaldo-respuesta', ...r }, '*');
    if (!vigente()) return responder({ error: 'La extensión se actualizó: recarga esta página.' });
    const actual = await chrome.storage.local.get(CLAVES_RESPALDO).catch(() => ({}));
    if (event.data.tipo === 'ext-respaldo-pedir') return responder({ datos: actual, version: chrome.runtime.getManifest().version });
    const nuevo = event.data.datos || {}; const poner = {};
    for (const k of CLAVES_RESPALDO) {
      if (!(k in nuevo)) continue;
      if (k === 'admisiongoNoContactar') poner[k] = { ...(nuevo[k] || {}), ...(actual[k] || {}) };
      else if (actual[k] == null) poner[k] = nuevo[k];
    }
    await chrome.storage.local.set(poner).catch(() => {});
    responder({ ok: true, cargados: Object.keys(poner).length });
  });
  // 💾 Plantilla fija de los masivos (Eduardo, 29-12-2026): guarda la plantilla de WhatsApp Web o de correo en la
  // configuración del masivo, para que venga elegida siempre (igual se puede cambiar en «Iniciar masivo»).
  window.addEventListener('message', async (event) => {
    if (event.source !== window || event.data?.fuente !== 'admision-st' || event.data.tipo !== 'plantilla-fija') return;
    const { canal, id = '' } = event.data;
    const clave = canal === 'outlook' ? 'plantillaCorreo' : 'plantillaWsp';
    if (!vigente()) return window.postMessage({ fuente: 'admision-st-ext', tipo: 'plantilla-fija-respuesta', ok: false, error: 'La extensión se actualizó: recarga esta página.' }, '*');
    const r = await chrome.storage.local.get('admisiongoRecorridoConfig').catch(() => ({}));
    await chrome.storage.local.set({ admisiongoRecorridoConfig: { ...(r.admisiongoRecorridoConfig || {}), [clave]: String(id) } }).catch(() => {});
    window.postMessage({ fuente: 'admision-st-ext', tipo: 'plantilla-fija-respuesta', ok: true, canal, id }, '*');
  });
  // Botón "Actualizar aplicación" de la web: fuerza la extensión a la última versión publicada.
  window.addEventListener('message', (event) => {
    if (event.source !== window || event.data?.fuente !== 'admision-st' || event.data.tipo !== 'actualizar-todo') return;
    const avisar = (detalle, fin = false) => window.postMessage({ fuente: 'admision-st-ext', tipo: 'actualizar-estado', detalle, fin }, '*');
    if (!vigente()) return avisar('', true);
    avisar('Revisando extensión…');
    pedir({ tipo: 'st-actualizar', forzar: true }, (r) => {
      if (r?.alDia) return avisar(`Extensión ${r.version} al día`, true);
      if (r?.llega) return avisar(`Extensión ${r.version}: la ${r.publicada} llega sola en segundo plano`, true);
      if (r?.error) return avisar(r.error, true);
      avisar(`Activando extensión ${r?.version || ''}…`, true);
    });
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
    const { id, telefono, texto, imagen, documento, soloAbrir, leerChat } = event.data;
    limpiarBotones();
    workflowId = id;
    fichaActual = imagen || null;
    mallaActual = documento || null;
    showFicha();
    setStatus('solicitud recibida');
    pedir({ tipo: 'st-whatsapp', id, crmFlowId: flujoActual(), telefono, texto, imagen, documento, ...(soloAbrir ? { soloAbrir: true, forzarBaja: true } : {}), ...(leerChat ? { leerChat: true } : {}) }, (result, error) => {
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
