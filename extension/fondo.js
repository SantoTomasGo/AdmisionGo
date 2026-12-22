import { prepararChat, soloMalla } from './wa-goex.js';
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

// Igual que GoExt (Claro Go): el código se inyecta con executeScript({ func }) en cada envío.
// Primero el modo rápido (Nuevo chat + en la pestaña ya abierta). Si no calza, la MISMA pestaña
// navega a web.whatsapp.com/send?phone= y, cuando carga el chat, se prepara la ficha y el texto.
const MOTIVOS = {
  'sin-sesion': 'WhatsApp Web no muestra tus chats (¿sesión cerrada o aún cargando?)',
  'sin-caja': 'el chat no terminó de abrir',
  borrador: 'ese chat tenía un borrador que no pude borrar; bórralo y vuelve a intentar',
  'sin-texto': 'se abrió el chat, pero WhatsApp no dejó escribir: pega el texto con Ctrl+V',
};
const LISTO = {
  ok: 'Ficha y texto listos como una sola publicación. Revisa y presiona Enviar.',
  'ok-texto': 'Texto listo en el chat. Revisa y presiona Enviar.',
  'ok-sin-ficha': 'Texto listo en el chat, pero WhatsApp no aceptó la ficha: usa "Copiar ficha PNG" y pégala con Ctrl+V.',
  'ok-sin-pie': 'Ficha lista, pero el texto no quedó como comentario: pégalo con Ctrl+V (ya está copiado) y presiona Enviar.',
};
const esperarMs = (ms) => new Promise((r) => setTimeout(r, ms));
async function inyectar(tabId, abrir, w) {
  const [r] = await chrome.scripting.executeScript({
    target: { tabId },
    func: prepararChat,
    args: [digitos(w.telefono), String(w.texto || ''), prepareImage(w.imagen), w.documento?.datos ? w.documento : null, abrir, w.id],
  });
  return r?.result ?? 'sin-respuesta';
}
const digitos = (s) => String(s ?? '').replace(/\D/g, '');
function respuesta(res, w) {
  if (!String(res).startsWith('ok')) return null;
  const clave = res === 'ok' && !prepareImage(w.imagen) ? 'ok-texto' : res;
  const malla = w.documento?.datos ? ' Cuando lo envíes, aparece la malla PDF: presiona Enviar otra vez.' : '';
  return { ok: true, motivo: LISTO[clave] + malla };
}

async function execute(w) {
  const tab = await findOrOpenWhatsApp(w);
  const numero = digitos(w.telefono);
  if (numero.length < 8) throw new Error('El número no es válido');
  // Pestaña recién abierta: se espera a que cargue la lista de chats.
  let res = 'sin-sesion';
  for (let i = 0; i < 40; i++) {
    try { res = await inyectar(tab.id, true, w); } catch (e) { res = 'error: ' + e.message; }
    if (res !== 'sin-sesion' && !String(res).startsWith('error:')) break;
    await esperarMs(1000);
  }
  stage(w, 'modo rápido', res);
  const rapida = respuesta(res, w);
  if (rapida) return rapida;
  if (res === 'sin-sesion' || res === 'borrador' || res === 'sin-texto') throw new Error(MOTIVOS[res]);
  // Respaldo de GoExt: la misma pestaña abre el chat con el enlace de WhatsApp (sin texto en el enlace,
  // para que el texto vaya solo en el comentario de la ficha y no quede duplicado en la caja).
  stage(w, 'abriendo el chat con el enlace de WhatsApp');
  await chrome.tabs.update(tab.id, { url: `https://web.whatsapp.com/send?phone=${numero}`, active: true });
  await esperarMs(2500);
  for (let i = 0; i < 30; i++) {
    try {
      const t = await chrome.tabs.get(tab.id);
      if (t.status === 'complete') {
        res = await inyectar(tab.id, false, w);
        const lista = respuesta(res, w);
        if (lista) return lista;
        if (res === 'borrador' || res === 'sin-texto') throw new Error(MOTIVOS[res]);
      }
    } catch (e) { if (Object.values(MOTIVOS).includes(e.message)) throw e; }
    await esperarMs(1500);
  }
  throw new Error('El chat no abrió. Revisa que el número tenga WhatsApp');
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
    if (!w.documento?.datos) { stage(w, 'error', 'No se seleccionó una malla PDF'); return false; }
    chrome.scripting.executeScript({ target: { tabId: w.waTabId }, func: soloMalla, args: [w.documento] })
      .then(([r]) => stage(w, r?.result === 'ok' ? 'malla preparada' : 'error', r?.result === 'ok' ? 'revisa y presiona Enviar' : `malla: ${r?.result}`))
      .catch((e) => stage(w, 'error', `malla: ${e.message}`));
    return false;
  }
  if (m?.tipo === 'st-stage-from-wa') {
    const w = workflows.get(m.id);
    if (w) stage(w, m.stage, m.detail);
    return false;
  }
  return false;
 });
