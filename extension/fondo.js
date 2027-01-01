import { pestanasCrm, hablarCrm, ejecutarOrden } from './celular.js';
import { iniciarSincronizacion, sincronizarAhora, navegador } from './sincronizar.js';
const WSP = 'https://web.whatsapp.com/*';
const workflows = new Map();

// Chrome apaga este proceso tras unos segundos sin uso y se pierde la memoria: los vínculos entre
// pestañas (nunca los mensajes ni archivos) se guardan mientras el navegador esté abierto.
function recordar(w) {
  chrome.storage.session.set({ [`flujo:${w.id}`]: { id: w.id, crmTabId: w.crmTabId ?? null, originTabId: w.originTabId ?? null, waTabId: w.waTabId ?? null } }).catch(() => {});
}
async function buscarFlujo(id) {
  if (!id) return null;
  if (workflows.has(id)) return workflows.get(id);
  const clave = `flujo:${id}`;
  const w = (await chrome.storage.session.get(clave).catch(() => ({})))[clave] ?? null;
  if (w) workflows.set(id, w);
  return w;
}

// Al instalarse o actualizarse, las pestañas ya abiertas quedan con la versión anterior y sin conexión.
// Se conectan de nuevo sin recargarlas, para no interrumpir la atención.
// Al actualizar: la pestaña del CRM se RECARGA (si no hay masivo en curso). Reinyectar los scripts ahí no sirve:
// quedan los de la versión anterior en el mismo mundo aislado y nadie contesta las órdenes del celular
// («Receiving end does not exist», caso real 25-12-2026). Las demás páginas se reinyectan como antes.
chrome.runtime.onInstalled.addListener(async () => {
  const { admisiongoRecorriendo } = await chrome.storage.local.get('admisiongoRecorriendo').catch(() => ({}));
  for (const { matches, js } of chrome.runtime.getManifest().content_scripts) {
    for (const tab of await chrome.tabs.query({ url: matches })) {
      if (tab.discarded) continue;
      if (/crmstol\.com/.test(tab.url || '') && !admisiongoRecorriendo) { chrome.tabs.reload(tab.id).catch(() => {}); continue; }
      chrome.scripting.executeScript({ target: { tabId: tab.id }, files: js }).catch(() => {});
    }
  }
});

// Registro único del flujo (lo muestran todas las cápsulas). Se escribe en orden, uno a la vez.
let colaLog = Promise.resolve();
const RUIDO_LOG = new Set(['CRM detectado', 'CRM mapeado', 'bandejas', 'registro actualizado']);
function registrar(entrada) {
  colaLog = colaLog.then(async () => {
    let { admisiongoLog: l = [] } = await chrome.storage.local.get('admisiongoLog');
    // 31-12-2026: la lectura de bandejas escribía 3 líneas por lead y borraba todo lo demás del registro.
    // Las líneas repetitivas se resumen: queda solo la última de cada tipo de los últimos 3 minutos.
    if (RUIDO_LOG.has(entrada.stage)) l = l.filter((e) => !(e.stage === entrada.stage && entrada.t - e.t < 180000));
    l.push(entrada);
    await chrome.storage.local.set({ admisiongoLog: l.slice(-300) });
  }).catch(() => {});
}

function stage(w, stage, detail = '', { log = true } = {}) {
  w.stage = stage;
  if (log) registrar({ t: Date.now(), pagina: 'flujo', stage, detail: String(detail ?? '') });
  if (w.originTabId != null) chrome.tabs.sendMessage(w.originTabId, { tipo: 'st-stage', id: w.id, stage, detail }).catch(() => {});
  if (w.crmTabId != null) chrome.tabs.sendMessage(w.crmTabId, { tipo: 'st-stage', id: w.id, stage, detail }).catch(() => {});
}

async function platformTab() {
  const tabs = await chrome.tabs.query({ url: ['https://santotomasgo.github.io/AdmisionGo/*', 'http://localhost/*', 'http://127.0.0.1/*'] });
  // La página del instalador (/ext/) no es el cotizador: no se reemplaza.
  const app = tabs.filter((t) => !/\/AdmisionGo\/ext\//.test(t.url ?? ''));
  // Se usa solo la que eligió el ejecutivo en la extensión: la publicada (por defecto) o la copia local
  // (opción para bloqueos temporales de la red). Nunca se mezclan las dos en un mismo flujo.
  const lista = app.filter((t) => esLocal(t.url) === (sitio === 'local'));
  return lista.find((t) => t.active) || lista[0] || null;
}

async function abrirOReutilizarAdmisionGo(url) {
  const tab = await platformTab();
  url = aSitio(url);
  if (tab?.id != null) {
    await chrome.tabs.update(tab.id, { url, active: true, autoDiscardable: false }).catch(() => chrome.tabs.update(tab.id, { url, active: true }));
    // 01-01-2027: con la ventana minimizada la página quedaba dormida y el WhatsApp del masivo salía 4 min tarde (o nunca).
    await mostrarTab(tab);
    return tab;
  }
  return chrome.tabs.create({ url, active: true });
}

async function sendStageToOrigin(w, stageName, detail = '') {
  if (w.originTabId == null) { const t = await platformTab(); w.originTabId = t?.id ?? null; }
  stage(w, stageName, detail);
}

// Pone al frente la pestaña que está trabajando (restaura la ventana si estaba minimizada):
// así el ejecutivo ve en todo momento qué hace el recorrido.
async function mostrarTab(tab) {
  if (!tab?.id) return;
  await chrome.tabs.update(tab.id, { active: true }).catch(() => {});
  if (tab.windowId == null) return;
  const v = await chrome.windows.get(tab.windowId).catch(() => null);
  await chrome.windows.update(tab.windowId, { focused: true, ...(v?.state === 'minimized' ? { state: 'normal' } : {}) }).catch(() => {});
}

async function findOrOpenWhatsApp(w) {
  let tabs = await chrome.tabs.query({ url: WSP });
  let tab = tabs.find((t) => t.active) || tabs[0];
  // «Preguntar a la IA» (29-12-2026): leer el chat no cambia de pestaña; el ejecutivo sigue en AdmisionGo.
  const fondo = Boolean(w?.leerChat);
  if (!tab) tab = await chrome.tabs.create({ url: 'https://web.whatsapp.com/', active: !fondo });
  if (!fondo) await mostrarTab(tab);
  w.waTabId = tab.id;
  await sendStageToOrigin(w, 'WhatsApp Web encontrado');
  return tab;
}

async function ping(tabId) {
  try { return await chrome.tabs.sendMessage(tabId, { tipo: 'st-ping' }); } catch { return null; }
}
// distintaDe: marca de la página anterior, para no confundirla con la que se está cargando.
async function waitForWhatsAppScript(tabId, timeout = 30000, distintaDe = null) {
  const inicio = Date.now();
  let inyectado = false;
  while (Date.now() - inicio < timeout) {
    const r = await ping(tabId);
    if (r?.listo && (!distintaDe || r.marca !== distintaDe)) return r;
    // Pestaña abierta antes de instalar la extensión: se conecta aquí.
    if (!r && !inyectado && Date.now() - inicio > 3000) {
      inyectado = true;
      await chrome.scripting.executeScript({ target: { tabId }, files: ['whatsapp.js'] }).catch(() => {});
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  return null;
}

function prepareImage(x) {
  if (!x?.datos) return null;
  return { datos: x.datos, tipo: x.tipo || 'image/png', nombre: x.nombre || 'ficha.png' };
}

async function guardarLeadCrm(lead, origen) {
  if (!lead?.nombre || !(lead.telefono || lead.email)) return;
  const { admisiongoCrmHistorial = [] } = await chrome.storage.local.get('admisiongoCrmHistorial');
  const clave = `${lead.telefono}|${lead.email}|${lead.carrera}`;
  const entrada = { ...lead, clave, origen: origen || '', mapeado_at: new Date().toISOString() };
  const siguiente = [entrada, ...admisiongoCrmHistorial.filter((x) => x.clave !== clave)].slice(0, 500);
  await chrome.storage.local.set({ admisiongoCrmHistorial: siguiente, admisiongoUltimoLead: entrada });
}

// Dirección de AdmisionGo: la publicada o la copia local (http://localhost) si es la última que se usó.
const BASE_PAGES = 'https://santotomasgo.github.io/AdmisionGo/';
// Opción del ejecutivo (ventana de la extensión): 'publicada' por defecto o 'local' ante bloqueos temporales.
let sitio = 'publicada';
let baseLocal = 'http://localhost:5174/';
const esLocal = (u) => /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(u ?? '');
chrome.storage.local.get(['admisiongoSitio', 'admisiongoBaseLocal']).then((r) => { if (r.admisiongoSitio === 'local') sitio = 'local'; if (esLocal(r.admisiongoBaseLocal)) baseLocal = r.admisiongoBaseLocal; }).catch(() => {});
chrome.storage.onChanged.addListener((c, area) => {
  if (area !== 'local') return;
  if (c.admisiongoSitio) sitio = c.admisiongoSitio.newValue === 'local' ? 'local' : 'publicada';
  if (esLocal(c.admisiongoBaseLocal?.newValue)) baseLocal = c.admisiongoBaseLocal.newValue;
});
const baseActual = () => (sitio === 'local' ? baseLocal : BASE_PAGES);
// Cambio solo a la copia local (31-12-2026: la red de la oficina bloqueó github-pages y el masivo quedó esperando
// a una página «Application Blocked»). Cada 2 min revisa la publicada; si no responde JSON y la local sí, usa la local.
// Si el cambio fue automático, vuelve sola a la publicada cuando la red la deja pasar.
async function revisarSitio() {
  const prueba = async (u) => { try { const r = await fetch(`${u}version-web.json?t=${Date.now()}`, { cache: 'no-store' }); const t = await r.text(); return r.ok && /^\s*\{/.test(t); } catch { return false; } };
  const { admisiongoSitio: actual, admisiongoSitioAuto: auto } = await chrome.storage.local.get(['admisiongoSitio', 'admisiongoSitioAuto']).catch(() => ({}));
  const pub = await prueba(BASE_PAGES);
  if (!pub && actual !== 'local' && await prueba(baseLocal)) {
    await chrome.storage.local.set({ admisiongoSitio: 'local', admisiongoSitioAuto: true });
    registrar({ t: Date.now(), pagina: 'flujo', stage: 'copia local', detail: 'la red bloquea la página publicada: uso la copia local (localhost) hasta que vuelva' });
  } else if (false && pub && actual === 'local' && auto) { // 31-12-2026: el service worker alcanza Pages aunque la red bloquee la página; no volver sola
    await chrome.storage.local.set({ admisiongoSitio: 'publicada', admisiongoSitioAuto: false });
    registrar({ t: Date.now(), pagina: 'flujo', stage: 'página publicada', detail: 'la red volvió a dejar pasar la página publicada: la uso de nuevo' });
  }
}
setTimeout(() => revisarSitio().catch(() => {}), 4000);
setInterval(() => revisarSitio().catch(() => {}), 120000);
// Pasa cualquier enlace de AdmisionGo (publicado o local) a la dirección elegida.
function aSitio(url) {
  let resto = null;
  if (url.startsWith(BASE_PAGES)) resto = url.slice(BASE_PAGES.length);
  else if (esLocal(url)) resto = url.replace(/^http:\/\/[^/]+\//, '');
  return resto == null ? url : baseActual() + resto;
}
const baseValida = (u) => typeof u === 'string' && (u.startsWith(BASE_PAGES) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(u));
// La carrera puede venir del CRM como objeto: nunca debe llegar «[object Object]» al mensaje (Eduardo, 28-12-2026).
// Mayúscula después de cada tilde («TéCnico En EducacióN») o todo en mayúsculas desde el CRM: se escribe bien (30-12-2026).
const CONECTORES = new Set(['en', 'de', 'del', 'la', 'las', 'los', 'el', 'y', 'e', 'o', 'u', 'para', 'con', 'a', 'al', 'por']);
const arreglarCarrera = (texto) => { const t = String(texto ?? '').trim().replace(/\s+/g, ' '); if (!t || !(/\p{Ll}\p{Lu}/u.test(t) || /^\p{Ll}/u.test(t) || (t === t.toLocaleUpperCase('es-CL') && /\p{L}{4}/u.test(t)) || /(^| )(En|De|Del|La|Las|Los|Y|Para|Con) /.test(t))) return t; return t.toLocaleLowerCase('es-CL').split(' ').map((p, i) => (i > 0 && CONECTORES.has(p) ? p : p.replace(/\p{L}/u, (c) => c.toLocaleUpperCase('es-CL')))).join(' '); };
const textoCarrera = (v) => { const t = typeof v === 'string' ? v : v && typeof v === 'object' ? v.nombre || v.label || v.texto || v.name || '' : ''; return /\[object|^undefined$|^null$/i.test(String(t)) ? '' : arreglarCarrera(String(t).trim()); };
function urlAdmisionGo(lead) {
  const query = new URLSearchParams({ nombre: lead.nombre || '', telefono: lead.telefono || '', email: lead.email || '', programa: textoCarrera(lead.carrera), mes_interes: lead.mes_interes || '', anio_interes: lead.anio_interes || '', tipo: 'seguimiento', canal: lead.canal || 'whatsapp', remarketing: '1', flujo: lead.flujo || '' });
  // Recorrido de la base: plantilla elegida y preparación automática (sin enviar).
  if (lead.plantilla) query.set('plantilla', lead.plantilla);
  if (lead.promo != null) query.set('promo', lead.promo ? '1' : '0'); // la promoción con que partió ese masivo
  if (lead.auto) query.set('auto', '1');
  // Cotización pedida desde AdmisionGo Móvil: se arma como propuesta (cotizador) con el descuento elegido.
  if (lead.tipo) { query.set('tipo', lead.tipo); query.delete('remarketing'); }
  if (lead.desc != null && lead.desc !== '') query.set('desc', String(lead.desc));
  if (lead.validez != null && lead.validez !== '') query.set('validez', String(lead.validez)); // 0 = sin caducidad
  if (lead.textoFinal) query.set('textofinal', String(lead.textoFinal).slice(0, 4000)); // lo editado en el celular se envía tal cual
  if (lead.owa) query.set('owa', '1');
  if (lead.adjunto) query.set('adjunto', String(lead.adjunto)); // solo la malla (malla pendiente) // recorrido: correo por Outlook web
  // En el recorrido la pestaña se carga de nuevo (?v=…): si cambiara solo el #, seguiría con la versión
  // vieja en memoria (la que bajaba un .eml en vez de usar Outlook web). Entre leads no hay envío en curso.
  if (lead.auto) return `${baseActual()}?v=${Date.now()}#/atender?${query}`;
  return `${baseActual()}#/atender?${query}`;
}

// AdmisionGo Móvil responde por WhatsApp Web a través de este mismo flujo (celular.js).
globalThis.ejecutarWhatsApp = (w) => execute(w);
async function execute(w) {
  const tab = await findOrOpenWhatsApp(w);
  const listo = await waitForWhatsAppScript(tab.id);
  if (!listo) throw new Error('WhatsApp Web todavía está cargando. Espera a que aparezcan tus chats y vuelve a intentar.');
  const request = { tipo: 'st-abrir-chat', id: w.id, telefono: w.telefono, texto: w.texto, imagen: prepareImage(w.imagen), documento: w.documento?.datos ? w.documento : null, soloAbrir: Boolean(w.soloAbrir), leerChat: Boolean(w.leerChat) };
  const pedir = async (extra = {}) => {
    try { return await chrome.tabs.sendMessage(tab.id, { ...request, ...extra }); }
    catch (e) { throw new Error(`No pude comunicarme con WhatsApp Web: ${e.message}`); }
  };
  let response = await pedir();
  if (response?.usarEnlace) {
    // "Nuevo chat" no mostró el número (pasa con contactos guardados): mismo chat, misma pestaña.
    stage(w, 'WhatsApp', 'abriendo el chat por el número en la misma pestaña');
    await chrome.tabs.update(tab.id, { url: `https://web.whatsapp.com/send?phone=${String(w.telefono).replace(/\D/g, '')}` });
    if (!await waitForWhatsAppScript(tab.id, 60000, listo.marca)) throw new Error('WhatsApp Web no terminó de cargar el chat.');
    response = await pedir({ chatAbierto: true });
  }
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
    buscarFlujo(m.flujo).then((w) => {
      if (!w) return;
      w.originTabId = sender.tab?.id ?? w.originTabId;
      recordar(w);
      stage(w, 'AdmisionGo abierta', 'ficha lista para revisar');
    });
    return false;
  }
  if (m?.tipo === 'st-crm-lead') {
    guardarLeadCrm(m.lead, m.origen).catch(() => {});
    registrar({ t: Date.now(), pagina: 'crm', stage: 'CRM mapeado', detail: 'historial guardado' });
    return false;
  }
  if (m?.tipo === 'st-base' && baseValida(m.base) && !/\/ext\//.test(m.base)) {
    // Solo se recuerda el puerto de la copia local; qué dirección se usa lo decide la opción del ejecutivo.
    if (esLocal(m.base)) { baseLocal = new URL(m.base).origin + '/'; chrome.storage.local.set({ admisiongoBaseLocal: baseLocal }).catch(() => {}); }
    return false;
  }
  if (m?.tipo === 'st-open-admisiongo' && typeof m.url === 'string' && baseValida(m.url)) {
    workflows.clear();
    abrirOReutilizarAdmisionGo(m.url).catch(() => {});
    return false;
  }
  if (m?.tipo === 'st-open-admisiongo' && m.lead) {
    workflows.clear();
    const flujo = `crm-${crypto.randomUUID()}`;
    const lead = { ...m.lead, flujo };
    const w = { id: flujo, crmTabId: sender.tab?.id ?? null, lead, stage: 'CRM mapeado' };
    workflows.set(flujo, w);
    recordar(w);
    stage(w, 'Datos guardados', 'abriendo AdmisionGo');
    guardarLeadCrm(lead, m.origen).then(() => abrirOReutilizarAdmisionGo(urlAdmisionGo(lead))).catch((e) => stage(w, 'error', e.message));
    return false;
  }
  // «No contactar» (Eduardo, 23-12-2026): quien pidió la baja nunca vuelve a recibir mensajes de la extensión.
  if (m?.tipo === 'st-envio-ext') { anotarEnvioExt(m); return false; }
  // Sincronizar ahora entre Edge y Chrome (30-12-2026).
  if (m?.tipo === 'st-sincronizar') { sincronizarAhora(true).then((r) => respond?.(r)); return true; }
  // MÍMIR (fuente secundaria): ficha comercial de cada carrera Sede Online, para el contexto de IA de AdmisionGo.
  // Se lee el catálogo que trae la página (script id="catalog") y se guarda 24 h en este computador.
  if (m?.tipo === 'st-mimir') {
    (async () => {
      const { admisiongoMimir: c } = await chrome.storage.local.get('admisiongoMimir').catch(() => ({}));
      if (c?.programas?.length && !m.forzar && Date.now() - c.fecha < 864e5) return respond(c);
      try {
        const html = await (await fetch('https://mimir-stol.victoracosta83.workers.dev/', { cache: 'no-store' })).text();
        const j = html.match(/<script[^>]*id=["']catalog["'][^>]*>([\s\S]*?)<\/script>/i);
        const d = JSON.parse(j ? j[1] : '{}');
        if (!d.programas?.length) throw new Error('MÍMIR no trajo carreras');
        const r = { fecha: Date.now(), fecha_corte: d.programas[0]?.fecha_corte || '', programas: d.programas };
        await chrome.storage.local.set({ admisiongoMimir: r });
        respond(r);
      } catch (e) { respond(c?.programas?.length ? { ...c, aviso: `no pude actualizar MÍMIR (${e.message}); uso la copia del ${new Date(c.fecha).toLocaleDateString('es-CL')}` } : { error: `No pude leer MÍMIR: ${e.message}` }); }
    })();
    return true;
  }
  // «Responder con IA» (31-12-2026): WhatsApp Web → AdmisionGo (arma la respuesta) → WhatsApp Web (la escribe).
  if (m?.tipo === 'st-ia-pedir') {
    (async () => {
      // 31-12-2026: para armar la respuesta sirve cualquier AdmisionGo abierto (publicado o copia local), no solo el elegido.
      const tab = (await platformTab()) || (await chrome.tabs.query({ url: ['https://santotomasgo.github.io/AdmisionGo/*', 'http://localhost/*', 'http://127.0.0.1/*'] })).find((t) => !/\/AdmisionGo\/ext\//.test(t.url ?? ''));
      if (!tab?.id) return respond?.({ ok: false, motivo: 'Abre AdmisionGo en este navegador: ahí se arma la respuesta con el historial del cliente.' });
      const r = await chrome.tabs.sendMessage(tab.id, { ...m, tipo: 'st-ia-pedido', id: Math.random().toString(36).slice(2) }).catch((e) => ({ ok: false, motivo: `AdmisionGo no contestó (${e.message}). Recarga la pestaña de AdmisionGo.` }));
      respond?.(r || { ok: false, motivo: 'AdmisionGo no contestó.' });
    })();
    return true;
  }
  if (m?.tipo === 'st-no-contactar') {
    (async () => {
      const { admisiongoNoContactar: l = {} } = await chrome.storage.local.get('admisiongoNoContactar').catch(() => ({}));
      const k = String(m.telefono || '').replace(/\D/g, '').slice(-9);
      if (k.length === 9) {
        const ya = l[k];
        if (m.quitar) delete l[k]; else l[k] = { fecha: Date.now(), frase: String(m.frase || 'marcado a mano').slice(0, 160), origen: m.origen || 'manual' };
        await chrome.storage.local.set({ admisiongoNoContactar: l });
        // Queda en el historial del cliente en AdmisionGo (Seguimiento), con fecha y lo que dijo.
        if (m.quitar || !ya) {
          const ahora = new Date().toISOString();
          const donde = { whatsapp: 'en WhatsApp Web', masivo: 'en la ficha del CRM (masivo)', bandejas: 'en la bandeja del CRM', manual: 'a mano' }[m.origen || 'manual'] || '';
          const item = m.quitar
            ? { id: `contactar|${k}|${ahora}`, canal: 'otro', nombre: m.nombre || '', telefono: k, asunto: 'Vuelve a ser contactable', contenido: 'Se quitó de «No contactar»: la extensión puede volver a escribirle.', fecha: ahora }
            : { id: `baja|${k}`, canal: 'otro', baja: true, nombre: m.nombre || '', telefono: k, email: m.email || '', asunto: 'No contactar: pidió la baja', contenido: `Detectado ${donde}: «${l[k].frase}». La extensión ya no le enviará WhatsApp, plantillas ni correos.`, fecha: ahora };
          const { admisiongoRegistroExterno: cola = [] } = await chrome.storage.local.get('admisiongoRegistroExterno').catch(() => ({}));
          if (!cola.some((x) => x.id === item.id)) await chrome.storage.local.set({ admisiongoRegistroExterno: [...cola, item].slice(-500) }).catch(() => {});
        }
      }
      respond({ ok: k.length === 9 });
    })();
    return true;
  }
  if (m?.tipo === 'st-crm-finalizar') {
    // «Tipificar en CRM» desde la ficha del postulante: el CRM pasa al frente y hace el flujo completo.
    (async () => {
      let tabs = await pestanasCrm();
      if (!tabs.length) { await chrome.tabs.create({ url: 'https://www.crmstol.com/remarketing', active: true }); await new Promise((r) => setTimeout(r, 12000)); tabs = await pestanasCrm(); }
      const tab = tabs[0];
      if (tab) { await chrome.tabs.update(tab.id, { active: true }).catch(() => {}); if (tab.windowId != null) chrome.windows.update(tab.windowId, { focused: true }).catch(() => {}); }
      const t9 = String(m.telefono || '').replace(/\D/g, '').slice(-9);
      if (t9.length !== 9) return respond({ ok: false, motivo: 'falta un teléfono válido' });
      try { const { r } = await hablarCrm({ tipo: 'st-recorrido', accion: 'finalizar-lead', telefono: t9, nombre: m.nombre || '', estado: m.estado, motivo: m.motivo || '', nota: m.nota || '' }); respond(r?.error ? { ok: false, motivo: r.error } : { ok: true }); }
      catch (e) { respond({ ok: false, motivo: `el CRM no responde: ${e.message}` }); }
    })();
    return true;
  }
  if (m?.tipo === 'st-abrir-claude') {
    // Abre Claude desde la extensión: el navegador no lo bloquea aunque la lectura del chat haya tardado.
    const url = /^https:\/\/claude\.ai\//.test(String(m.url || '')) ? m.url : 'https://claude.ai/new';
    chrome.tabs.create({ url, active: true, ...(sender.tab?.windowId != null ? { windowId: sender.tab.windowId, index: sender.tab.index + 1 } : {}) }).then(() => respond({ ok: true })).catch((e) => respond({ ok: false, motivo: e.message }));
    return true;
  }
  if (m?.tipo === 'st-whatsapp') {
    // El vínculo con el CRM es opcional: AdmisionGo ya trae los datos completos del cliente.
    (async () => {
      const { admisiongoNoContactar: nc = {} } = await chrome.storage.local.get('admisiongoNoContactar').catch(() => ({}));
      const baja = nc[String(m.telefono || '').replace(/\D/g, '').slice(-9)];
      if (baja && !m.forzarBaja) { respond({ ok: false, baja: true, motivo: `No envío: este cliente pidió la baja («${baja.frase}»). Si volvió a pedir información, quítalo de «No contactar» en Bandejas.` }); return; }
      const linked = await buscarFlujo(m.crmFlowId);
      const w = { ...m, id: m.id || crypto.randomUUID(), crmTabId: linked?.crmTabId ?? null, originTabId: sender.tab?.id ?? linked?.originTabId ?? null };
      workflows.set(w.id, w);
      stage(w, 'solicitud recibida');
      try {
        const r = await execute(w);
        respond({ ok: true, motivo: r.motivo || 'Imagen visible; esperando envío manual.', ...(r.mensajes ? { mensajes: r.mensajes } : {}) });
      } catch (e) {
        stage(w, 'error', e.message);
        respond({ ok: false, motivo: e.message });
      } finally {
        recordar(w);
        w.imagen = null; w.documento = null; // no retener archivos en memoria
      }
    })();
    return true;
  }
  if (m?.tipo === 'st-prepare-malla') {
    // La malla viaja con la solicitud: funciona aunque haya pasado un rato desde el envío.
    buscarFlujo(m.id).then(async (previo) => {
      const w = previo ?? { id: m.id };
      w.originTabId = sender.tab?.id ?? w.originTabId;
      try {
        const tab = await findOrOpenWhatsApp(w);
        if (!await waitForWhatsAppScript(tab.id)) throw new Error('WhatsApp Web todavía está cargando');
        await chrome.tabs.sendMessage(tab.id, { tipo: 'st-preparar-malla', id: m.id, documento: m.documento });
      } catch (e) { stage(w, 'error', `malla: ${e.message}`); }
    });
    return false;
  }
  if (m?.tipo === 'st-enviado') {
    // Mensaje preparado/enviado (WhatsApp) o correo abierto en Outlook: se ofrece tipificar en el CRM
    // con el mismo texto como nota y el medio correspondiente.
    (async () => {
      const w = await buscarFlujo(m.id);
      const envio = { id: m.id ?? null, medio: m.medio || 'whatsapp', preparado: Boolean(m.preparado), telefono: m.telefono || w?.telefono || '', email: m.email || '', nombre: m.nombre || w?.nombre || w?.lead?.nombre || '', texto: m.texto || w?.texto || '', fecha: Date.now() };
      await chrome.storage.local.set({ admisiongoUltimoEnvio: envio }).catch(() => {});
      if (!envio.preparado) anotarEnvioExt({ telefono: envio.telefono, medio: envio.medio });
      if (!envio.preparado) anotarTrabajado(envio);
      const crm = await chrome.tabs.query({ url: 'https://www.crmstol.com/*' });
      const tabs = w?.crmTabId != null ? [{ id: w.crmTabId }] : crm;
      // Después de cada envío real el CRM pasa al frente, siempre: el ejecutivo ve la tipificación.
      if (!envio.preparado) {
        const destino = crm.find((t) => t.id === w?.crmTabId) || crm.find((t) => /\/remarketing/.test(t.url || '')) || crm.find((t) => t.active) || crm[0];
        if (destino) await mostrarTab(destino);
      }
      for (const t of tabs) chrome.tabs.sendMessage(t.id, { tipo: 'st-ofrecer-tipificar', envio }).catch(() => {});
      if (w && !envio.preparado) stage(w, 'enviado', 'puedes tipificar en el CRM');
      respond?.({ ok: true });
    })();
    return true;
  }
  // Respuesta tuya en el chat de un cliente (whatsapp.js, vigía de respuestas, 31-12-2026):
  // 1) historial de AdmisionGo al tiro, 2) sale de «Por responder», 3) tipificación agrupada: una por hora
  // de conversación (admisiongoTipifHora, alarma st-tipif-hora), 4) vuelves al listado con el cliente destacado.
  // Botón «Tipificar en CRM» de la cápsula de WhatsApp: tipifica ahora y saca a ese cliente de la espera de 1 hora.
  if (m?.tipo === 'st-tipificar-ahora') {
    (async () => {
      const t9 = String(m.telefono || '').replace(/\D/g, '').slice(-9);
      const { admisiongoTipifHora: th = {} } = await chrome.storage.local.get('admisiongoTipifHora').catch(() => ({}));
      const textos = (m.textos || []).length ? m.textos : th[t9]?.textos || [];
      const texto = `Conversación por WhatsApp Web (${textos.length} ${textos.length === 1 ? 'mensaje' : 'mensajes'} de hoy):\n${textos.join('\n')}`;
      const r = await ejecutarOrden({ accion: 'tipificar-crm', telefono: t9, texto }).catch((e) => ({ error: e.message }));
      if (!r?.error) { delete th[t9]; await chrome.storage.local.set({ admisiongoTipifHora: th }).catch(() => {}); }
      registrar({ t: Date.now(), pagina: 'crm', stage: 'tipificar desde WhatsApp', detail: `+56${t9}: ${r?.error || r?.msg || 'tipificando'}` });
      respond?.(r?.error ? r : { ok: true, msg: r?.msg || 'tipificando' });
    })();
    return true;
  }
  // Clasificación a mano de un chat de WhatsApp Web: «Trabajar mañana», «No trabajar» o quitarla.
  if (m?.tipo === 'st-clasificar-chat') {
    (async () => {
      const t9 = String(m.telefono || '').replace(/\D/g, '').slice(-9);
      if (t9.length !== 9) return respond({ error: 'número no válido' });
      const manana = new Date(Date.now() + 86400000).toLocaleDateString('sv-SE');
      const NOM = { manana: 'Trabajar mañana', no: 'No trabajar', ninguna: 'Sin clasificar' };
      const estado = NOM[m.estado] ? m.estado : 'ninguna';
      const { admisiongoClasifChats: c = {}, admisiongoRegistroExterno: cola = [] } = await chrome.storage.local.get(['admisiongoClasifChats', 'admisiongoRegistroExterno']).catch(() => ({}));
      c[t9] = { estado, fecha: Date.now(), ...(estado === 'manana' ? { dia: manana } : {}) };
      const ahora = new Date().toISOString();
      const item = { id: `clasif|${t9}|${ahora}`, canal: 'otro', telefono: `56${t9}`, asunto: `WhatsApp Web: ${NOM[estado]}`, contenido: estado === 'manana' ? `Clasificado para trabajar el ${manana.split('-').reverse().join('-')}.` : estado === 'no' ? 'Clasificado como «No trabajar» en WhatsApp Web.' : 'Se quitó la clasificación del chat.', fecha: ahora };
      await chrome.storage.local.set({ admisiongoClasifChats: c, admisiongoRegistroExterno: [...cola, item].slice(-500) });
      registrar({ t: Date.now(), pagina: 'whatsapp', stage: 'clasificado', detail: `+56${t9}: ${NOM[estado]}` });
      respond({ ok: true, msg: estado === 'manana' ? 'Marcado para mañana. Mañana saldrá destacado en la lista.' : estado === 'no' ? 'Marcado «No trabajar»: queda apagado en la lista.' : 'Marca quitada.' });
    })();
    return true;
  }
  if (m?.tipo === 'st-wsp-respondido') {
    (async () => {
      const t9 = String(m.telefono || '').replace(/\D/g, '').slice(-9);
      if (t9.length !== 9) return;
      const ahora = Date.now(); const iso = new Date(ahora).toISOString();
      await anotarEnvioExt({ telefono: t9, medio: 'whatsapp' });
      const { admisiongoRegistroExterno: cola = [], admisiongoTipifHora: th = {}, admisiongoAtendidos: at = [] } = await chrome.storage.local.get(['admisiongoRegistroExterno', 'admisiongoTipifHora', 'admisiongoAtendidos']).catch(() => ({}));
      const texto = String(m.texto || '').slice(0, 1500);
      const item = { id: `wspresp|${t9}|${ahora}`, canal: 'whatsapp', nombre: '', telefono: `56${t9}`, email: '', asunto: m.ia ? 'Respuesta por WhatsApp Web (con IA)' : 'Respuesta por WhatsApp Web', contenido: texto, fecha: iso };
      const g = th[t9] || { desde: ahora, textos: [] };
      g.hasta = ahora; g.textos = [...g.textos, `${new Date(ahora).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })} ${texto.slice(0, 400)}`].slice(-12);
      th[t9] = g;
      const hoy = new Date().toDateString();
      const atendidos = [{ tel: t9, titulo: m.titulo || '', fecha: ahora, ia: !!m.ia }, ...at.filter((x) => x.tel !== t9 && new Date(x.fecha).toDateString() === hoy)].slice(0, 80);
      await chrome.storage.local.set({ admisiongoRegistroExterno: [...cola, item].slice(-500), admisiongoTipifHora: th, admisiongoAtendidos: atendidos }).catch(() => {});
      registrar({ t: ahora, pagina: 'whatsapp', stage: 'respuesta enviada', detail: `+56${t9}: anotada en el historial; tipificación en el CRM a las ${new Date(g.desde + 3600000).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })}` });
      // Volver al listado: AdmisionGo pasa a la pestaña WhatsApp (31-12-2026; antes Inicio) con el cliente destacado (no si estás escribiendo en «Enviar»).
      setTimeout(async () => {
        const tab = await platformTab().catch(() => null);
        if (!tab) return;
        const [base, hash = ''] = String(tab.url || '').split('#');
        if (/^\/atender/.test(hash) || m.auto) return; // envío automático: no se cambia de pestaña
        if (!/^\/whatsapp(\?.*)?$/.test(hash)) await chrome.tabs.update(tab.id, { url: `${base}#/whatsapp` }).catch(() => {});
        await mostrarTab(tab);
      }, 2500);
    })();
    return false;
  }
  // El número no tiene WhatsApp: aviso para el recorrido y anotación en el registro personal.
  if (m?.tipo === 'st-sin-whatsapp') {
    (async () => {
      const w = await buscarFlujo(m.id).catch(() => null);
      const tel = String(m.telefono || '').replace(/\D/g, '');
      const ahora = new Date().toISOString();
      await chrome.storage.local.set({ admisiongoSinWhatsApp: { telefono: tel, fecha: Date.now() } }).catch(() => {});
      const { admisiongoRegistroExterno: cola = [] } = await chrome.storage.local.get('admisiongoRegistroExterno').catch(() => ({}));
      const item = { id: `sinwsp|${tel}|${ahora.slice(0, 10)}`, canal: 'whatsapp', sinWhatsApp: true, nombre: w?.nombre || w?.lead?.nombre || '', telefono: tel, email: w?.email || w?.lead?.email || '', asunto: 'Sin WhatsApp', contenido: `El número +${tel} no está en WhatsApp.`, fecha: ahora };
      if (!cola.some((x) => x.id === item.id)) await chrome.storage.local.set({ admisiongoRegistroExterno: [...cola, item].slice(-500) }).catch(() => {});
    })();
    return false;
  }
  // Registro compartido entre navegadores (23-12-2026): AdmisionGo lee y escribe un archivo común por el
  // conector local que deja el instalador oficial (cl.admisionst.registro). Sin conector, responde el motivo.
  if (m?.tipo === 'st-registro') {
    chrome.runtime.sendNativeMessage('cl.admisionst.registro', m.pedido || {}, (r) => {
      const error = chrome.runtime.lastError?.message;
      respond?.(error ? { ok: false, sinConector: true, motivo: error } : (r || { ok: false, motivo: 'sin respuesta del conector' }));
    });
    return true;
  }
  // Antes del masivo, «Cambiar» en el CRM: abre AdmisionGo con la plantilla recordada en marco neón.
  if (m?.tipo === 'st-cambiar-plantilla') {
    abrirOReutilizarAdmisionGo(`${baseActual()}#/atender?resaltar=${m.canal === 'outlook' ? 'outlook' : 'whatsapp'}&t=${Date.now()}`).then(() => respond?.({ ok: true }), (e) => respond?.({ error: e.message }));
    return true;
  }
  // Vuelta al CRM después de elegir la plantilla.
  if (m?.tipo === 'st-ir-crm') {
    chrome.tabs.query({ url: 'https://www.crmstol.com/*' }).then((t) => { const tab = t.find((x) => /\/remarketing/.test(x.url || '')) || t[0]; if (tab) mostrarTab(tab); });
    respond?.({ ok: true });
    return false;
  }
  if (m?.tipo === 'st-enfocar' && sender.tab?.id != null) {
    // El recorrido vuelve a la pestaña del CRM para tipificar.
    mostrarTab(sender.tab);
    respond?.({ ok: true });
    return false;
  }
  if (m?.tipo === 'st-revisar-version') {
    revisarVersion().then(respond, () => respond({}));
    return true;
  }
  // Bandejas del CRM (Outbound / Meta): AdmisionGo pide leerlas; se abre una pestaña del CRM aparte (no se
  // toca la que el ejecutivo usa para el masivo), se leen en orden y al terminar se cierra y se vuelve a AdmisionGo.
  if (m?.tipo === 'st-bandejas-pedir') {
    (async () => {
      const { admisiongoRecorriendo } = await chrome.storage.local.get('admisiongoRecorriendo').catch(() => ({}));
      if (admisiongoRecorriendo) return respond({ error: 'Hay un masivo en curso en el CRM: espera que termine para leer las bandejas.' });
      const cola = (Array.isArray(m.cola) && m.cola.length ? m.cola : ['outbound', 'meta']).filter((x) => ['outbound', 'meta'].includes(x));
      await chrome.storage.local.set({ admisiongoBandejaPedido: { cola, modo: m.modo === 'todo' ? 'todo' : 'rapido', hasta: Date.now() + 20 * 60000, desde: sender.tab?.id ?? null } });
      const ruta = cola[0] === 'meta' ? 'flujo-meta-sales-managers' : 'flujo-outbound-sales-managers';
      await chrome.tabs.create({ url: `https://www.crmstol.com/${ruta}`, active: true });
      respond({ ok: true });
    })();
    return true;
  }
  if (m?.tipo === 'st-bandejas-listo' && sender.tab?.id != null) {
    (async () => {
      const { admisiongoBandejaPedido: p } = await chrome.storage.local.get('admisiongoBandejaPedido').catch(() => ({}));
      const volver = p?.desde ?? null;
      chrome.tabs.remove(sender.tab.id).catch(() => {});
      if (volver != null) { const t = await chrome.tabs.get(volver).catch(() => null); if (t) mostrarTab(t); }
      else { const [t] = await chrome.tabs.query({ url: ['https://santotomasgo.github.io/AdmisionGo/*', 'http://localhost/*'] }); if (t) mostrarTab(t); }
    })();
    return false;
  }
  if (m?.tipo === 'st-recorrido') {
    // AdmisionGo controla el recorrido que corre en la pestaña del CRM (vista previa, iniciar, pausar, detener).
    // «▶ Lanzar masivo» (Eduardo, 30-12-2026): igual que la orden del celular: abre el CRM si hace falta y parte
    // con la configuración guardada, sin ventanas.
    if (m.accion === 'lanzar') { ejecutarOrden({ accion: 'masivo-iniciar', config: m.config || {} }).then((r) => respond(r), (e) => respond({ error: e.message })); return true; }
    (async () => {
      const [tab] = await pestanasCrm();
      if (!tab) return respond({ error: 'Abre el CRM en la bandeja de leads (filtrada como quieras) y vuelve a intentar.' });
      if (m.accion === 'iniciar' || m.accion === 'repaso-cola') { await chrome.tabs.update(tab.id, { active: true }).catch(() => {}); if (tab.windowId != null) chrome.windows.update(tab.windowId, { focused: true }).catch(() => {}); }
      try { respond((await hablarCrm({ tipo: 'st-recorrido', accion: m.accion, telefono: m.telefono || '' })).r); }
      catch (e) { respond({ error: `El CRM no responde (${e.message}): recarga la pestaña del CRM (F5) y vuelve a intentar.` }); }
    })();
    return true;
  }
  // Botón ✉ de la cápsula: solo lleva a Outlook web (la pestaña abierta o una nueva si no hay).
  if (m?.tipo === 'st-ir') {
    // «Ir a» de la cápsula: usa la pestaña que ya existe; solo si no hay, la abre.
    (async () => {
      const d = m.destino;
      let tab = null;
      if (d === 'crm') [tab] = await pestanasCrm();
      else if (d === 'whatsapp') [tab] = await chrome.tabs.query({ url: WSP });
      else if (d === 'outlook') [tab] = await chrome.tabs.query({ url: ['https://outlook.cloud.microsoft/*', 'https://outlook.office.com/*', 'https://outlook.office365.com/*'] });
      else if (d === 'admisiongo') tab = await platformTab();
      // AdmisionGo con ruta (⚙ Configurar masivo): cambia solo el #, sin recargar la página.
      if (tab && d === 'admisiongo' && m.ruta) { const u = String(tab.url || '').split('#')[0]; await chrome.tabs.update(tab.id, { url: `${u}#${m.ruta}` }).catch(() => {}); }
      if (tab) await mostrarTab(tab);
      else if (d === 'admisiongo' && m.ruta) await chrome.tabs.create({ url: `${baseActual().split('#')[0]}#${m.ruta}`, active: true });
      else await chrome.tabs.create({ url: { crm: 'https://www.crmstol.com/remarketing', whatsapp: 'https://web.whatsapp.com/', outlook: 'https://outlook.cloud.microsoft/mail/' }[d] || baseActual(), active: true });
      respond?.({ ok: true });
    })().catch((e) => respond?.({ ok: false, motivo: e.message }));
    return true;
  }
  // «Ver correos» desde Postulantes (31-12-2026): Outlook web al frente y su buscador con el correo del cliente.
  if (m?.tipo === 'st-owa-buscar') {
    (async () => {
      const URLS = ['https://outlook.cloud.microsoft/*', 'https://outlook.office.com/*', 'https://outlook.office365.com/*'];
      let [tab] = await chrome.tabs.query({ url: URLS });
      if (!tab) tab = await chrome.tabs.create({ url: 'https://outlook.cloud.microsoft/mail/', active: true }); else await mostrarTab(tab);
      let r = null;
      for (let i = 0; i < 40 && !r?.ok; i++) { r = await chrome.tabs.sendMessage(tab.id, { tipo: 'st-owa-buscar', q: m.q }).catch(() => null); if (!r?.ok) await new Promise((x) => setTimeout(x, 500)); }
      respond?.(r || { ok: false, motivo: 'Outlook web no respondió' });
    })().catch((e) => respond?.({ ok: false, motivo: e.message }));
    return true;
  }
  if (m?.tipo === 'st-ir-owa') {
    (async () => {
      const [tab] = await chrome.tabs.query({ url: ['https://outlook.cloud.microsoft/*', 'https://outlook.office.com/*', 'https://outlook.office365.com/*'] });
      if (tab) await mostrarTab(tab); else await chrome.tabs.create({ url: 'https://outlook.cloud.microsoft/mail/', active: true });
      respond?.({ ok: true });
    })().catch((e) => respond?.({ ok: false, motivo: e.message }));
    return true;
  }
  // Outlook web: busca (o abre) la pestaña de Outlook y le pide redactar el correo.
  if (m?.tipo === 'st-owa') {
    (async () => {
      const URLS = ['https://outlook.cloud.microsoft/*', 'https://outlook.office.com/*', 'https://outlook.office365.com/*'];
      let [tab] = await chrome.tabs.query({ url: URLS });
      const nuevaPestana = !tab;
      if (!tab) tab = await chrome.tabs.create({ url: 'https://outlook.cloud.microsoft/mail/', active: true });
      else await mostrarTab(tab);
      const esperarCarga = async () => { for (let i = 0; i < 60; i++) { const t = await chrome.tabs.get(tab.id).catch(() => null); if (!t || t.status === 'complete') return; await new Promise((r) => setTimeout(r, 500)); } };
      const ping = async (veces) => { for (let i = 0; i < veces; i++) { if (await chrome.tabs.sendMessage(tab.id, { tipo: 'st-owa-ping' }).catch(() => null)) return true; await new Promise((r) => setTimeout(r, 500)); } return false; };
      // Outlook limpio (Eduardo, 23-12-2026): en el masivo se recarga (F5) antes de cada correo, para no quedar
      // pegado en un borrador o menú anterior. Uno a uno solo se recarga si el script de Outlook no responde
      // (p. ej. tras actualizarse la extensión), para no perder lo que el ejecutivo esté escribiendo.
      const recargar = async () => { await chrome.tabs.reload(tab.id).catch(() => {}); await new Promise((r) => setTimeout(r, 1500)); await esperarCarga(); };
      const { admisiongoCorreoAuto: auto } = await chrome.storage.local.get('admisiongoCorreoAuto').catch(() => ({}));
      const masivo = auto && auto.hasta > Date.now() && String(auto.email || '').toLowerCase() === String(m.para || '').trim().replace(/[;,\s]+$/g, '').toLowerCase();
      if (masivo && !nuevaPestana) await recargar();
      let listo = await ping(masivo ? 80 : 6);
      if (!listo && !masivo) { await recargar(); listo = await ping(80); }
      if (!listo) return respond({ ok: false, motivo: 'Outlook web no respondió. Ábrelo, inicia sesión y vuelve a intentar.' });
      let r = await chrome.tabs.sendMessage(tab.id, { ...m, tipo: 'st-owa-redactar' }).catch((e) => ({ ok: false, motivo: e.message }));
      // Si no se abrió el correo nuevo (borrador pegado, Outlook a medio cargar), se recarga y se reintenta una vez.
      if (r && !r.ok && /no abri[oó] el correo nuevo|no encontr[eé] el cuerpo|Receiving end|message port/i.test(r.motivo || '')) {
        await recargar();
        if (await ping(80)) r = await chrome.tabs.sendMessage(tab.id, { ...m, tipo: 'st-owa-redactar' }).catch((e) => ({ ok: false, motivo: e.message }));
      }
      respond(r || { ok: false, motivo: 'Outlook web no respondió' });
    })();
    return true;
  }
  if (m?.tipo === 'st-eml' && m.eml) {
    abrirEml(m.nombre, m.eml).then(respond, () => respond({}));
    return true;
  }
  // «Pegar respuesta de la IA»: el portapapeles se lee en un documento oculto de la extensión (WhatsApp lo bloquea).
  if (m?.tipo === 'st-leer-portapapeles') {
    (async () => {
      try {
        const hay = await chrome.runtime.getContexts?.({ contextTypes: ['OFFSCREEN_DOCUMENT'] }).catch(() => []);
        if (!hay?.length) await chrome.offscreen.createDocument({ url: 'portapapeles.html', reasons: ['CLIPBOARD'], justification: 'Pegar en WhatsApp la respuesta copiada' }).catch(() => {});
        const r = await chrome.runtime.sendMessage({ tipo: 'st-portapapeles-off' });
        respond(r || { ok: false });
      } catch (e) { respond({ ok: false, error: e.message }); }
    })();
    return true;
  }
  if (m?.tipo === 'st-actualizar') {
    if (!m.forzar) { actualizarConWindows(); respond?.({ ok: true }); return false; }
    // Forzado desde el botón de la web: responde cuando la versión nueva está lista, justo antes de activarla.
    actualizarConWindows({ forzar: true, responder: respond });
    return true;
  }
  if (m?.tipo === 'st-tipificar-ir') {
    // Desde cualquier cápsula: lleva al CRM y empieza la tipificación ahí.
    (async () => {
      const [tab] = await pestanasCrm();
      if (!tab) { registrar({ t: Date.now(), pagina: 'flujo', stage: 'error', detail: 'abre el CRM con el lead para tipificar' }); return; }
      await chrome.tabs.update(tab.id, { active: true });
      if (tab.windowId != null) await chrome.windows.update(tab.windowId, { focused: true });
      chrome.tabs.sendMessage(tab.id, { tipo: 'st-tipificar' }).catch(() => registrar({ t: Date.now(), pagina: 'flujo', stage: 'error', detail: 'recarga el CRM con F5 y presiona Tipificar otra vez' }));
    })();
    return false;
  }
  if (m?.tipo === 'st-log' && m.entrada) {
    registrar(m.entrada);
    respond?.({ ok: true });
    return false;
  }
  if (m?.tipo === 'st-stage-from-wa') {
    // WhatsApp ya lo anotó en el registro; aquí solo se avisa a las otras páginas.
    buscarFlujo(m.id).then((w) => { if (w) stage(w, m.stage, m.detail, { log: false }); });
    return false;
  }
  return false;
 });


// ---------- Leads ya trabajados (para marcar la bandeja del CRM) ----------
const claveTel = (t) => { const d = String(t ?? '').replace(/\D/g, '').slice(-9); return d.length === 9 ? d : null; };
// Registro de lo que envió la extensión (no el CRM solo): AdmisionGo lo usa para decir quién mandó cada plantilla.
async function anotarEnvioExt({ telefono, medio, plantilla = '' }) {
  const k = String(telefono || '').replace(/\D/g, '').slice(-9);
  if (k.length !== 9) return;
  const { admisiongoEnviosExt: l = [] } = await chrome.storage.local.get('admisiongoEnviosExt').catch(() => ({}));
  await chrome.storage.local.set({ admisiongoEnviosExt: [...l, { tel: k, medio, plantilla, fecha: Date.now() }].slice(-3000) }).catch(() => {});
  // 30-12-2026 (Eduardo: «aparecen varios WhatsApp pendientes y sí les había enviado»): todo WhatsApp que sale
  // (lo envíe la extensión o lo presiones tú) saca a ese cliente de «WhatsApp pendientes» al tiro, en este navegador.
  if (medio === 'whatsapp') {
    const { admisiongoColaWsp: c = [] } = await chrome.storage.local.get('admisiongoColaWsp').catch(() => ({}));
    const resto = (Array.isArray(c) ? c : []).filter((x) => String(x?.telefono || '').replace(/\D/g, '').slice(-9) !== k);
    if (resto.length !== c.length) await chrome.storage.local.set({ admisiongoColaWsp: resto }).catch(() => {});
  }
}
async function anotarTrabajado({ telefono, email }) {
  const { admisiongoTrabajados: t = {} } = await chrome.storage.local.get('admisiongoTrabajados').catch(() => ({}));
  const ahora = new Date().toISOString();
  if (claveTel(telefono)) t[claveTel(telefono)] = ahora;
  if (email) t[`e:${email.trim().toLowerCase()}`] = ahora;
  await chrome.storage.local.set({ admisiongoTrabajados: t }).catch(() => {});
}

// ---------- Correo .eml ----------
// Se guarda en Descargas\Admision y se abre con Outlook. Si Edge no deja abrirlo solo, queda guardado.
async function abrirEml(nombre, eml) {
  const bytes = new TextEncoder().encode(eml);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  const limpio = String(nombre || 'Correo Admision.eml').replace(/[\\/:*?"<>|]+/g, ' ').trim();
  const id = await chrome.downloads.download({ url: `data:message/rfc822;base64,${btoa(bin)}`, filename: `Admision/${limpio}`, conflictAction: 'uniquify', saveAs: false });
  const fin = Date.now() + 15000;
  let item = null;
  while (Date.now() < fin) {
    [item] = await chrome.downloads.search({ id });
    if (!item || item.state !== 'in_progress') break;
    await new Promise((r) => setTimeout(r, 200));
  }
  if (item?.state !== 'complete') return { guardado: false };
  try { await chrome.downloads.open(id); return { guardado: true, abierto: true }; }
  catch { return { guardado: true, abierto: false }; }
}

// ---------- Versión y actualización ----------
const PAGES_EXT = 'https://santotomasgo.github.io/AdmisionGo/ext/';
const mayorVersion = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0); return false; };
async function versionEnDisco() {
  try { const m = await fetch(`${chrome.runtime.getURL('manifest.json')}?v=${Date.now()}`, { cache: 'no-store' }).then((r) => r.json()); return mayorVersion(m.version, chrome.runtime.getManifest().version) ? m.version : null; } catch { return null; }
}
// Compara con la versión publicada y marca el ícono con un punto coral si hay una nueva.
async function revisarVersion() {
  const actual = chrome.runtime.getManifest().version;
  const enDisco = await versionEnDisco();
  let publicada = null;
  try { publicada = (await fetch(`${PAGES_EXT}version.json?t=${Date.now()}`, { cache: 'no-store' }).then((r) => r.json())).version; } catch {}
  const hay = Boolean(enDisco) || (publicada && mayorVersion(publicada, actual));
  chrome.action.setBadgeText({ text: hay ? '1' : '' }).catch(() => {});
  if (hay) chrome.action.setBadgeBackgroundColor({ color: '#F26549' }).catch(() => {});
  return { actual, publicada, enDisco };
}
// Pide a Windows (enlace admisionst:// del instalador) que baje la versión nueva y la activa al llegar.
let ayudanteActivo = 0;
async function actualizarConWindows({ forzar = false, responder = null } = {}) {
  const responde = (x) => { try { responder?.(x); } catch {} responder = null; };
  const activar = async (nueva) => {
    registrar({ t: Date.now(), pagina: 'flujo', stage: 'actualizada', detail: `versión ${nueva} activada` });
    await chrome.storage.local.remove(['version_web']).catch(() => {});
    responde({ ok: true, version: nueva });
    setTimeout(() => chrome.runtime.reload(), 800);
  };
  if (forzar) {
    const yaEnDisco = await versionEnDisco();
    if (yaEnDisco) return activar(yaEnDisco);
    const { actual, publicada } = await revisarVersion();
    if (!publicada || !mayorVersion(publicada, actual)) return responde({ alDia: true, version: actual });
    // 31-12-2026 («el actualizador de la página debe lanzar inmediatamente la actualización de la extensión»): se pide
    // al conector de Windows (registro-host) que corra el actualizador al tiro, oculto, sin pestañas; se espera hasta
    // 3 min a que la versión nueva quede en la carpeta y se activa. Si el conector no responde, llega sola en segundo plano.
    const lanzado = await new Promise((ok) => { try { chrome.runtime.sendNativeMessage('cl.admisionst.registro', { op: 'actualizar' }, (r) => { void chrome.runtime.lastError; ok(Boolean(r?.ok)); }); } catch { ok(false); } });
    registrar({ t: Date.now(), pagina: 'flujo', stage: 'actualizando', detail: lanzado ? `bajando la extensión ${publicada} ahora` : `la ${publicada} llega sola en segundo plano (el conector de Windows no respondió)` });
    if (!lanzado) return responde({ llega: true, version: actual, publicada });
    for (let i = 0; i < 90; i++) {
      await new Promise((r) => setTimeout(r, 2000));
      const nueva = await versionEnDisco();
      if (nueva) return activar(nueva);
    }
    return responde({ llega: true, version: actual, publicada });
  }
  // Un solo ayudante a la vez: dos clics seguidos no abren dos pestañas.
  if (ayudanteActivo && Date.now() - ayudanteActivo < 3 * 60000) return responde({ ok: true });
  ayudanteActivo = Date.now();
  registrar({ t: Date.now(), pagina: 'flujo', stage: 'actualizando', detail: 'Windows está descargando la versión nueva' });
  let ayudante = null;
  // Se abre desde una página https propia: así Chrome/Edge ofrecen «Permitir siempre» y dejan de preguntar cada vez.
  try { ayudante = await chrome.tabs.create({ url: 'https://santotomasgo.github.io/AdmisionGo/ext/actualizar.html', active: true }); } catch {}
  if (!ayudante) { try { ayudante = await chrome.tabs.create({ url: 'admisionst://actualizar', active: true }); } catch {} }
  for (let i = 0; i < 90; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    const nueva = await versionEnDisco();
    if (nueva) {
      if (ayudante?.id != null) chrome.tabs.remove(ayudante.id).catch(() => {});
      return activar(nueva);
    }
  }
  if (ayudante?.id != null) chrome.tabs.remove(ayudante.id).catch(() => {});
  responde({ error: 'La extensión no se pudo bajar: haz doble clic en "Actualizar Admision ST" del escritorio' });
  registrar({ t: Date.now(), pagina: 'flujo', stage: 'error', detail: 'la actualización no llegó: haz doble clic en "Actualizar Admision ST" del escritorio' });
}
chrome.runtime.onStartup?.addListener(() => { revisarVersion(); });
// Activación automática: Windows deja la versión nueva en la carpeta, pero Edge sigue usando la
// anterior hasta recargar la extensión. Cada 2 minutos se revisa y, si nadie está atendiendo
// (sin actividad en el log por 3 minutos), se activa. Recargar la extensión no recarga WhatsApp ni la plataforma.
chrome.alarms?.create('st-version', { periodInMinutes: 2 });
chrome.alarms?.onAlarm.addListener(async (a) => {
  if (a.name !== 'st-version') return;
  const nueva = await versionEnDisco();
  if (!nueva) { revisarVersion(); return; }
  const { admisiongoLog: l = [] } = await chrome.storage.local.get('admisiongoLog').catch(() => ({}));
  const ultima = l.at(-1)?.t || 0;
  if (Date.now() - ultima < 3 * 60000) return; // atendiendo: se reintenta en 2 minutos
  // Nunca durante un recorrido / masivo / repaso (23-12-2026: una activación cortó un masivo parado en «Agendar»).
  const { admisiongoRecorriendo } = await chrome.storage.local.get('admisiongoRecorriendo').catch(() => ({}));
  if (admisiongoRecorriendo && (await chrome.tabs.query({ url: 'https://www.crmstol.com/*' }).catch(() => [])).length) return;
  await registrar({ t: Date.now(), pagina: 'flujo', stage: 'actualizada', detail: `versión ${nueva} activada sola` });
  setTimeout(() => chrome.runtime.reload(), 300);
});
revisarVersion();

// Lectura profunda programada de las bandejas (Eduardo, 30-12-2026): todos los días a las 07:00 y a las 21:00,
// sin que nadie la pida, para no hacerla durante la jornada. Solo lectura. Si el PC o el navegador estaban apagados,
// se hace apenas se abren dentro de la ventana de esa lectura (07:00–11:59 y 21:00–23:59). Nunca durante un masivo,
// un envío en curso o mientras el ejecutivo está atendiendo (espera 3 minutos sin actividad y reintenta cada minuto).
const LECTURAS = [{ id: 'manana', desde: 7, hasta: 12 }, { id: 'noche', desde: 21, hasta: 24 }];
chrome.alarms?.create('st-bandejas-programada', { periodInMinutes: 1, delayInMinutes: 1 });
chrome.alarms?.onAlarm.addListener(async (al) => {
  if (al.name !== 'st-bandejas-programada') return;
  const ahora = new Date(), h = ahora.getHours();
  const turno = LECTURAS.find((x) => h >= x.desde && h < x.hasta);
  if (!turno) return;
  const clave = `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, '0')}-${String(ahora.getDate()).padStart(2, '0')} ${turno.id}`;
  const g = await chrome.storage.local.get(['admisiongoBandejaProgramada', 'admisiongoRecorriendo', 'admisiongoEnvioAuto', 'admisiongoBandejaPedido', 'admisiongoLog']).catch(() => ({}));
  if (g.admisiongoBandejaProgramada?.hecha === clave) return;
  if (g.admisiongoRecorriendo || (g.admisiongoEnvioAuto?.hasta || 0) > Date.now()) return; // masivo o envío en curso
  if ((g.admisiongoBandejaPedido?.hasta || 0) > Date.now()) return; // ya hay una lectura andando
  const ultima = (g.admisiongoLog || []).at(-1)?.t || 0;
  if (Date.now() - ultima < 3 * 60000) return; // atendiendo: se reintenta en 1 minuto
  // Con Edge y Chrome abiertos la hace uno solo: el que tiene el CRM abierto; si ninguno lo tiene, Edge.
  if (!(await pestanasCrm().catch(() => [])).length && navegador() !== 'edge') return;
  await chrome.storage.local.set({ admisiongoBandejaProgramada: { hecha: clave, t: Date.now() }, admisiongoBandejaPedido: { cola: ['outbound', 'meta'], modo: 'todo', programada: true, hasta: Date.now() + 45 * 60000, desde: null } });
  registrar({ t: Date.now(), pagina: 'bandejas', stage: 'programada', detail: `lectura profunda automática de las ${turno.id === 'manana' ? '07:00' : '21:00'} (Outbound y Meta, solo lectura)` });
  await chrome.tabs.create({ url: 'https://www.crmstol.com/flujo-outbound-sales-managers', active: true }).catch(() => {});
});

// Edge y Chrome con los mismos datos de la extensión (30-12-2026): se unen cada 30 s, nunca se borra nada.
iniciarSincronizacion();

// Masivos programados (31-12-2026, pedido de Eduardo): lista de {fecha, desde, hasta}. Cada uno parte solo a la
// hora «desde» de su día, con la configuración guardada en AdmisionGo y alto a la hora «hasta». Se programan con
// «🗓 Programar» en la cápsula del CRM. El CRM debe quedar abierto en el navegador.
chrome.alarms.create('st-masivo-programado', { periodInMinutes: 1, delayInMinutes: 1 });
chrome.alarms.onAlarm.addListener(async (al) => {
  if (al.name !== 'st-masivo-programado') return;
  const g = await chrome.storage.local.get(['admisiongoMasivosProgramados', 'admisiongoMasivoProgramado', 'admisiongoRecorriendo', 'admisiongoRecorridoConfig']).catch(() => ({}));
  let lista = Array.isArray(g.admisiongoMasivosProgramados) ? g.admisiongoMasivosProgramados : [];
  if (g.admisiongoMasivoProgramado) { // programación antigua (3.0.234): pasa a la lista
    const v = g.admisiongoMasivoProgramado;
    if (!lista.some((x) => x.fecha === v.fecha && x.desde === v.desde)) lista = [...lista, v];
    await chrome.storage.local.set({ admisiongoMasivosProgramados: lista }).catch(() => {});
    await chrome.storage.local.remove('admisiongoMasivoProgramado').catch(() => {});
  }
  if (g.admisiongoRecorriendo) return;
  const d = new Date(); const hoyTxt = d.toLocaleDateString('sv-SE');
  const min = (t) => { const [h, m] = String(t).split(':').map(Number); return h * 60 + m; };
  const ahora = d.getHours() * 60 + d.getMinutes();
  const idx = lista.findIndex((p) => !p.hecho && p.fecha === hoyTxt && ahora >= min(p.desde) && ahora < min(p.hasta));
  if (idx < 0) return;
  const p = lista[idx];
  const marcar = async (cambios) => { const { admisiongoMasivosProgramados: l = [] } = await chrome.storage.local.get('admisiongoMasivosProgramados').catch(() => ({})); await chrome.storage.local.set({ admisiongoMasivosProgramados: l.map((x) => (x.fecha === p.fecha && x.desde === p.desde ? { ...x, ...cambios } : x)) }).catch(() => {}); };
  await marcar({ hecho: Date.now() });
  const r = await ejecutarOrden({ accion: 'masivo-iniciar', config: { ...(g.admisiongoRecorridoConfig || {}), alto: { modo: 'hora', hora: p.hasta } } }).catch((e) => ({ error: e.message }));
  if (r?.error) await marcar({ hecho: false, ultimoError: r.error });
  registrar({ t: Date.now(), pagina: 'crm', stage: 'masivo programado', detail: r?.error ? `no pude partir (${r.error}); reintento en 1 minuto` : `partió solo: ${p.fecha} de ${p.desde} a ${p.hasta}` });
});

// Tipificación agrupada de las respuestas por WhatsApp Web (31-12-2026): una por cliente cada hora de conversación.
chrome.alarms.create('st-tipif-hora', { periodInMinutes: 1, delayInMinutes: 1 });
chrome.alarms.onAlarm.addListener(async (al) => {
  if (al.name !== 'st-tipif-hora') return;
  const { admisiongoTipifHora: th = {} } = await chrome.storage.local.get('admisiongoTipifHora').catch(() => ({}));
  const listos = Object.entries(th).filter(([, g]) => Date.now() - g.desde >= 3600000);
  if (!listos.length) return;
  const [t9, g] = listos[0]; // de a uno por minuto: el CRM trabaja un lead a la vez
  const hh = (t) => new Date(t).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const texto = `Conversación por WhatsApp Web (${hh(g.desde)}–${hh(g.hasta)}, ${g.textos.length} ${g.textos.length === 1 ? 'mensaje' : 'mensajes'}):\n${g.textos.join('\n')}`;
  const r = await ejecutarOrden({ accion: 'tipificar-crm', telefono: t9, texto }).catch((e) => ({ error: e.message }));
  if (r?.error && /masivo|envío en curso/.test(r.error)) return; // se reintenta al minuto siguiente
  const { admisiongoTipifHora: ahora = {} } = await chrome.storage.local.get('admisiongoTipifHora').catch(() => ({}));
  if (ahora[t9]?.desde === g.desde) delete ahora[t9];
  await chrome.storage.local.set({ admisiongoTipifHora: ahora }).catch(() => {});
  registrar({ t: Date.now(), pagina: 'crm', stage: 'tipificación por hora', detail: `+56${t9}: ${r?.error || r?.msg || 'tipificado'}` });
});
