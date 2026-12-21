const WSP = 'https://web.whatsapp.com/*';
const workflows = new Map();

function stage(w, stage, detail = '') {
  w.stage = stage;
  if (w.originTabId != null) chrome.tabs.sendMessage(w.originTabId, { tipo: 'st-stage', id: w.id, stage, detail }).catch(() => {});
  if (w.crmTabId != null) chrome.tabs.sendMessage(w.crmTabId, { tipo: 'st-stage', id: w.id, stage, detail }).catch(() => {});
}

async function platformTab() {
  const tabs = await chrome.tabs.query({ url: ['https://santotomasgo.github.io/AdmisionGo/*', 'http://localhost/*', 'http://127.0.0.1/*'] });
  return tabs.find((t) => t.active) || tabs[0] || null;
}

async function abrirOReutilizarAdmisionGo(url) {
  const tab = await platformTab();
  if (tab?.id != null) {
    await chrome.tabs.update(tab.id, { url, active: true });
    if (tab.windowId != null) await chrome.windows.update(tab.windowId, { focused: true });
    return tab;
  }
  return chrome.tabs.create({ url, active: true });
}

function limpiarFlujosActivos(exceptId = '') {
  for (const [id, w] of workflows) {
    if (id === exceptId) continue;
    stage(w, 'Reemplazado', 'se recibió un cliente nuevo desde el CRM');
  }
  workflows.clear();
}

async function sendStageToOrigin(w, stageName, detail = '') {
  if (w.originTabId == null) { const t = await platformTab(); w.originTabId = t?.id ?? null; }
  stage(w, stageName, detail);
}

async function findOrOpenWhatsApp(w) {
  let tabs = await chrome.tabs.query({ url: WSP });
  let tab = tabs.find((t) => t.active) || tabs[0];
  if (!tab) tab = await chrome.tabs.create({ url: 'https://web.whatsapp.com/', active: true });
  await chrome.tabs.update(tab.id, { active: true });
  if (tab.windowId != null) await chrome.windows.update(tab.windowId, { focused: true });
  w.waTabId = tab.id;
  await sendStageToOrigin(w, 'WhatsApp Web encontrado');
  return tab;
}

async function waitForWhatsAppScript(tabId, timeout = 30000) {
  const until = Date.now() + timeout;
  while (Date.now() < until) {
    try {
      const r = await chrome.tabs.sendMessage(tabId, { tipo: 'st-ping' });
      if (r?.listo) return true;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  return false;
}

function prepareImage(x) {
  if (!x?.datos) return null;
  return { datos: x.datos, tipo: x.tipo || 'image/png', nombre: x.nombre || 'ficha.png' };
}

async function guardarLeadCrm(lead, origen) {
  if (!lead?.nombre || !lead?.telefono) return;
  const { admisiongoCrmHistorial = [] } = await chrome.storage.local.get('admisiongoCrmHistorial');
  const clave = `${lead.telefono}|${lead.email}|${lead.carrera}`;
  const entrada = { ...lead, clave, origen: origen || '', mapeado_at: new Date().toISOString() };
  const siguiente = [entrada, ...admisiongoCrmHistorial.filter((x) => x.clave !== clave)].slice(0, 500);
  await chrome.storage.local.set({ admisiongoCrmHistorial: siguiente, admisiongoUltimoLead: entrada });
}

function urlAdmisionGo(lead) {
  const query = new URLSearchParams({ nombre: lead.nombre || '', telefono: lead.telefono || '', email: lead.email || '', programa: lead.carrera || '', tipo: 'seguimiento', canal: 'whatsapp', remarketing: '1', flujo: lead.flujo || '' });
  return `https://santotomasgo.github.io/AdmisionGo/#/atender?${query}`;
}

async function execute(w) {
  const tab = await findOrOpenWhatsApp(w);
  if (!await waitForWhatsAppScript(tab.id)) throw new Error('WhatsApp Web todavía está cargando. Espera a que aparezcan tus chats y vuelve a intentar.');
  const request = { tipo: 'st-abrir-chat', id: w.id, telefono: w.telefono, texto: w.texto, imagen: prepareImage(w.imagen), documento: w.documento?.datos ? w.documento : null };
  let response;
  try { response = await chrome.tabs.sendMessage(tab.id, request); }
  catch (e) { throw new Error(`No pude comunicarme con WhatsApp Web: ${e.message}`); }
  if (!response?.ok) throw new Error(response?.motivo || 'WhatsApp no pudo abrir el chat');
  return response;
}

chrome.runtime.onMessage.addListener((m, sender, respond) => { // listener principal
  if (m?.tipo === 'st-activar') {
    // La carpeta ya fue reemplazada por el actualizador de Windows. Recargar
    // la extensión hace que Edge vuelva a leer manifest.json y sus archivos.
    chrome.storage.local.remove(['version_web']).then(() => {
      setTimeout(() => chrome.runtime.reload(), 150);
    }).catch(() => chrome.runtime.reload());
    respond?.({ ok: true });
    return true;
  }
  if (m?.tipo === 'st-platform-ready') {
    const w = m.flujo ? workflows.get(m.flujo) : null;
    if (w) { w.originTabId = sender.tab?.id ?? w.originTabId; stage(w, 'AdmisionGo abierta', 'ficha lista para revisar'); }
    return false;
  }
  if (m?.tipo === 'st-crm-lead') {
    guardarLeadCrm(m.lead, m.origen).catch(() => {});
    if (sender.tab?.id != null) chrome.tabs.sendMessage(sender.tab.id, { tipo: 'st-stage', stage: 'CRM mapeado', detail: 'historial guardado' }).catch(() => {});
    return false;
  }
  if (m?.tipo === 'st-open-admisiongo' && typeof m.url === 'string' && m.url.startsWith('https://santotomasgo.github.io/AdmisionGo/')) {
    limpiarFlujosActivos();
    abrirOReutilizarAdmisionGo(m.url).catch(() => {});
    return false;
  }
  if (m?.tipo === 'st-open-admisiongo' && m.lead) {
    limpiarFlujosActivos();
    const flujo = `crm-${crypto.randomUUID()}`;
    const lead = { ...m.lead, flujo };
    const w = { id: flujo, crmTabId: sender.tab?.id ?? null, lead, stage: 'CRM mapeado' };
    workflows.set(flujo, w);
    stage(w, 'Datos guardados', 'abriendo AdmisionGo');
    guardarLeadCrm(lead, m.origen).then(() => abrirOReutilizarAdmisionGo(urlAdmisionGo(lead))).catch((e) => stage(w, 'error', e.message));
    return false;
  }
  if (m?.tipo === 'st-whatsapp') {
    const linked = m.crmFlowId ? workflows.get(m.crmFlowId) : null;
    // El vínculo CRM vive en memoria y puede perderse cuando Edge recarga la
    // extensión. AdmisionGo ya trae los datos completos del cliente, por lo que
    // la solicitud actual es suficiente para continuar de forma segura.
    const w = linked
      ? Object.assign(linked, m, { originTabId: sender.tab?.id ?? linked.originTabId })
      : { ...m, originTabId: sender.tab?.id ?? m.originTabId, stage: 'solicitud recibida' };
    workflows.set(w.id, w);
    stage(w, 'solicitud recibida');
    execute(w).then((r) => respond({ ok: true, motivo: r.motivo || 'Imagen visible; esperando envío manual.' })).catch((e) => { stage(w, 'error', `${w.stage}: ${e.message}`); respond({ ok: false, motivo: `${w.stage}: ${e.message}` }); });
    return true;
  }
  if (m?.tipo === 'st-prepare-malla') {
    const w = workflows.get(m.id);
    if (!w) return false;
    chrome.tabs.sendMessage(w.waTabId, { tipo: 'st-preparar-malla', documento: w.documento }).catch((e) => stage(w, 'error', `malla: ${e.message}`));
    return false;
  }
  if (m?.tipo === 'st-stage-from-wa') {
    const w = workflows.get(m.id);
    if (w) stage(w, m.stage, m.detail);
    return false;
  }
  return false;
 });
/*
const WSP = 'https://web.whatsapp.com/*';
const workflows = new Map();

function stage(w, stage, detail = '') {
  w.stage = stage;
  if (w.originTabId != null) chrome.tabs.sendMessage(w.originTabId, { tipo: 'st-stage', id: w.id, stage, detail }).catch(() => {});
  if (w.crmTabId != null) chrome.tabs.sendMessage(w.crmTabId, { tipo: 'st-stage', id: w.id, stage, detail }).catch(() => {});
}

async function platformTab() {
  const tabs = await chrome.tabs.query({ url: ['https://santotomasgo.github.io/AdmisionGo/*', 'http://localhost/*', 'http://127.0.0.1/*'] });
  return tabs.find((t) => t.active) || tabs[0] || null;
}

async function abrirOReutilizarAdmisionGo(url) {
  const tab = await platformTab();
  if (tab?.id != null) {
    await chrome.tabs.update(tab.id, { url, active: true });
    if (tab.windowId != null) await chrome.windows.update(tab.windowId, { focused: true });
    return tab;
  }
  return chrome.tabs.create({ url, active: true });
}

function limpiarFlujosActivos(exceptId = '') {
  for (const [id, w] of workflows) {
    if (id === exceptId) continue;
    stage(w, 'Reemplazado', 'se recibió un cliente nuevo desde el CRM');
  }
  workflows.clear();
}

async function sendStageToOrigin(w, stageName, detail = '') {
  if (w.originTabId == null) { const t = await platformTab(); w.originTabId = t?.id ?? null; }
  stage(w, stageName, detail);
}

async function findOrOpenWhatsApp(w) {
  let tabs = await chrome.tabs.query({ url: WSP });
  let tab = tabs.find((t) => t.active) || tabs[0];
  if (!tab) tab = await chrome.tabs.create({ url: 'https://web.whatsapp.com/', active: true });
  await chrome.tabs.update(tab.id, { active: true });
  if (tab.windowId != null) await chrome.windows.update(tab.windowId, { focused: true });
  w.waTabId = tab.id;
  await sendStageToOrigin(w, 'WhatsApp Web encontrado');
  return tab;
}

async function waitForWhatsAppScript(tabId, timeout = 30000) {
  const until = Date.now() + timeout;
  while (Date.now() < until) {
    try {
      const r = await chrome.tabs.sendMessage(tabId, { tipo: 'st-ping' });
      if (r?.listo) return true;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  return false;
}

function prepareImage(x) {
  if (!x?.datos) return null;
  return { datos: x.datos, tipo: x.tipo || 'image/png', nombre: x.nombre || 'ficha.png' };
}

async function guardarLeadCrm(lead, origen) {
  if (!lead?.nombre || !lead?.telefono) return;
  const { admisiongoCrmHistorial = [] } = await chrome.storage.local.get('admisiongoCrmHistorial');
  const clave = `${lead.telefono}|${lead.email}|${lead.carrera}`;
  const entrada = { ...lead, clave, origen: origen || '', mapeado_at: new Date().toISOString() };
  const siguiente = [entrada, ...admisiongoCrmHistorial.filter((x) => x.clave !== clave)].slice(0, 500);
  await chrome.storage.local.set({ admisiongoCrmHistorial: siguiente, admisiongoUltimoLead: entrada });
}

function urlAdmisionGo(lead) {
  const query = new URLSearchParams({ nombre: lead.nombre || '', telefono: lead.telefono || '', email: lead.email || '', programa: lead.carrera || '', tipo: 'seguimiento', canal: 'whatsapp', remarketing: '1', flujo: lead.flujo || '' });
  return `https://santotomasgo.github.io/AdmisionGo/#/atender?${query}`;
}

async function execute(w) {
  const tab = await findOrOpenWhatsApp(w);
  if (!await waitForWhatsAppScript(tab.id)) throw new Error('WhatsApp Web todavía está cargando. Espera a que aparezcan tus chats y vuelve a intentar.');
  const request = { tipo: 'st-abrir-chat', id: w.id, telefono: w.telefono, texto: w.texto, imagen: prepareImage(w.imagen), documento: w.documento?.datos ? w.documento : null };
  let response;
  try { response = await chrome.tabs.sendMessage(tab.id, request); }
  catch (e) { throw new Error(`No pude comunicarme con WhatsApp Web: ${e.message}`); }
  if (!response?.ok) throw new Error(response?.motivo || 'WhatsApp no pudo abrir el chat');
  return response;
}

*/
chrome.runtime.onMessage.addListener((m, sender, respond) => {
  if (m?.tipo === 'st-platform-ready') {
    const w = m.flujo ? workflows.get(m.flujo) : null;
    if (w) { w.originTabId = sender.tab?.id ?? w.originTabId; stage(w, 'AdmisionGo abierta', 'ficha lista para revisar'); }
    return false;
  }
  if (m?.tipo === 'st-crm-lead') {
    guardarLeadCrm(m.lead, m.origen).catch(() => {});
    if (sender.tab?.id != null) chrome.tabs.sendMessage(sender.tab.id, { tipo: 'st-stage', stage: 'CRM mapeado', detail: 'historial guardado' }).catch(() => {});
    return false;
  }
  if (m?.tipo === 'st-open-admisiongo' && typeof m.url === 'string' && m.url.startsWith('https://santotomasgo.github.io/AdmisionGo/')) {
    limpiarFlujosActivos();
    abrirOReutilizarAdmisionGo(m.url).catch(() => {});
    return false;
  }
  if (m?.tipo === 'st-open-admisiongo' && m.lead) {
    limpiarFlujosActivos();
    const flujo = `crm-${crypto.randomUUID()}`;
    const lead = { ...m.lead, flujo };
    const w = { id: flujo, crmTabId: sender.tab?.id ?? null, lead, stage: 'CRM mapeado' };
    workflows.set(flujo, w);
    stage(w, 'Datos guardados', 'abriendo AdmisionGo');
    guardarLeadCrm(lead, m.origen).then(() => abrirOReutilizarAdmisionGo(urlAdmisionGo(lead))).catch((e) => stage(w, 'error', e.message));
    return false;
  }
  if (m?.tipo === 'st-whatsapp') {
    const linked = m.crmFlowId ? workflows.get(m.crmFlowId) : null;
    // El vínculo CRM vive en memoria y puede perderse cuando Edge recarga la
    // extensión. AdmisionGo ya trae los datos completos del cliente, por lo que
    // la solicitud actual es suficiente para continuar de forma segura.
    const w = linked
      ? Object.assign(linked, m, { originTabId: sender.tab?.id ?? linked.originTabId })
      : { ...m, originTabId: sender.tab?.id ?? m.originTabId, stage: 'solicitud recibida' };
    workflows.set(w.id, w);
    stage(w, 'solicitud recibida');
    execute(w).then((r) => respond({ ok: true, motivo: r.motivo || 'Imagen visible; esperando envío manual.' })).catch((e) => { stage(w, 'error', `${w.stage}: ${e.message}`); respond({ ok: false, motivo: `${w.stage}: ${e.message}` }); });
    return true;
  }
  if (m?.tipo === 'st-prepare-malla') {
    const w = workflows.get(m.id);
    if (!w) return false;
    chrome.tabs.sendMessage(w.waTabId, { tipo: 'st-preparar-malla', documento: w.documento }).catch((e) => stage(w, 'error', `malla: ${e.message}`));
    return false;
  }
  if (m?.tipo === 'st-stage-from-wa') {
    const w = workflows.get(m.id);
    if (w) stage(w, m.stage, m.detail);
    return false;
  }
  return false;
});
