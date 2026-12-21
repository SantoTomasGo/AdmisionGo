const WSP = 'https://web.whatsapp.com/*';
const workflows = new Map();

function stage(w, stage, detail = '') {
  w.stage = stage;
  if (w.originTabId != null) chrome.tabs.sendMessage(w.originTabId, { tipo: 'st-stage', id: w.id, stage, detail }).catch(() => {});
}

async function platformTab() {
  const tabs = await chrome.tabs.query({ url: ['https://santotomasgo.github.io/AdmisionGo/*', 'http://localhost/*', 'http://127.0.0.1/*'] });
  return tabs.find((t) => t.active) || tabs[0] || null;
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

chrome.runtime.onMessage.addListener((m, sender, respond) => {
  if (m?.tipo === 'st-platform-ready') return false;
  if (m?.tipo === 'st-whatsapp') {
    const w = { ...m, originTabId: sender.tab?.id ?? m.originTabId, stage: 'solicitud recibida' };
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
