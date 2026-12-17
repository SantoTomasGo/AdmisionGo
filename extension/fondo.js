import { abrirPlataforma, PLATAFORMA } from './lib/plataforma.js';
import { portapapeles } from './lib/conectores.js';

chrome.runtime.onInstalled.addListener((info) => {
  chrome.alarms.create('version', { periodInMinutes: 30 });
  // Al instalar o actualizar: las pestañas ya abiertas reciben los scripts sin tener que recargarlas.
  if (info.reason === 'install' || info.reason === 'update') { reinyectar(); chrome.storage.local.set({ version_lista: false }); }
  chrome.contextMenus.create({ id: 'propuesta', title: 'Crear propuesta con lo seleccionado', contexts: ['selection'] });
  chrome.contextMenus.create({ id: 'programa', title: 'Buscar programa: "%s"', contexts: ['selection'] });
});

chrome.contextMenus.onClicked.addListener((info) => {
  const sel = info.selectionText ?? '';
  if (info.menuItemId === 'programa') abrirPlataforma(`atender?programa=${encodeURIComponent(sel)}`);
  if (info.menuItemId === 'propuesta') {
    const d = portapapeles.extraerDeTexto(sel);
    abrirPlataforma(`atender?${new URLSearchParams(Object.entries(d).filter(([, v]) => v))}`);
  }
});

// WhatsApp: usa la pestaña de WhatsApp Web ya abierta (sin recargarla). Solo si no hay ninguna, abre una.
chrome.runtime.onMessage.addListener((m, _s, responder) => {
  if (m?.tipo !== 'st-whatsapp') return false;
  marcarOcupado();
  abrirEnWhatsApp(m).then(responder).catch((e) => responder({ ok: false, motivo: String(e?.message ?? e) }));
  return true;
});

// Descarga la imagen de la carrera (publicada en la plataforma). Si no existe, se sigue solo con texto.
async function traerImagen(url) {
  if (url?.datos) return url; // ficha ya compuesta (base64)
  if (typeof url !== 'string' || !url.startsWith(PLATAFORMA)) return null;
  try {
    const r = await fetch(url, { cache: 'no-cache' });
    const tipo = r.headers.get('content-type') ?? '';
    if (!r.ok || !tipo.startsWith('image/')) return null;
    const bytes = new Uint8Array(await r.arrayBuffer());
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return { datos: btoa(bin), tipo, nombre: decodeURIComponent(url.split('/').pop()) };
  } catch { return null; }
}

async function abrirEnWhatsApp({ telefono, texto, imagen, documento }) {
  const archivo = await traerImagen(imagen);
  // Si WhatsApp Web ya está abierto se usa ESA pestaña: primero se busca el chat sin recargar.
  // Solo si no hay ninguna se abre una, una sola vez. Nunca una segunda: WhatsApp pediría "Usar aquí".
  const tabs = await chrome.tabs.query({ url: 'https://web.whatsapp.com/*' });
  let tab = tabs.find((t) => t.active) ?? tabs[0];
  const nueva = !tab;
  if (!tab) {
    tab = await chrome.tabs.create({ url: 'https://web.whatsapp.com/', active: true });
    await new Promise((ok) => {
      const fin = setTimeout(ok, 60000);
      const fn = (id, info) => { if (id === tab.id && info.status === 'complete') { clearTimeout(fin); chrome.tabs.onUpdated.removeListener(fn); ok(); } };
      chrome.tabs.onUpdated.addListener(fn);
      chrome.tabs.get(tab.id).then((t) => { if (t.status === 'complete') fn(tab.id, { status: 'complete' }); }).catch(() => {});
    });
  }
  await chrome.tabs.update(tab.id, { active: true });
  await chrome.windows.update(tab.windowId, { focused: true });
  // Selectores de WhatsApp publicados en la plataforma: los arreglos llegan sin actualizar la extensión.
  const config = await fetch(`${PLATAFORMA}ext/whatsapp.json?v=${Date.now()}`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const pedido = { tipo: 'st-abrir-chat', telefono, texto, imagen: archivo, documento: documento?.datos ? documento : null, config };
  // Espera a que el script de la extensión esté listo en la pestaña (recién abierta, tarda unos segundos).
  const listo = async () => chrome.tabs.sendMessage(tab.id, { tipo: 'st-ping' }).then((r) => Boolean(r?.listo)).catch(() => false);
  let ok = await listo();
  for (let i = 0; !ok && nueva && i < 40; i++) { await new Promise((r) => setTimeout(r, 500)); ok = await listo(); }
  if (!ok) {
    // Pestaña abierta antes de instalar la extensión: se inyecta el script una vez.
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['whatsapp.js'] }).catch(() => {});
    // executeScript es asíncrono; no enviar el pedido hasta confirmar que el
    // script quedó escuchando en la pestaña ya abierta.
    ok = await listo();
  }
  if (!ok) return { ok: false, motivo: 'No pude conectar con la pestaña abierta de WhatsApp Web' };
  const r = await chrome.tabs.sendMessage(tab.id, pedido);
  if (!r?.porEnlace) return r;
  if (!nueva) return { ok: false, motivo: 'No pude abrir el chat desde Nueva conversación sin recargar tu WhatsApp Web. Vuelve a pulsar + y prueba nuevamente.' };
  // Igual que Claro Go: si el + no abrió el chat, la MISMA pestaña abre el enlace de WhatsApp con el
  // texto ya escrito (web.whatsapp.com/send?phone=…&text=…). No es otra pestaña: no aparece "Usar aquí".
  // WhatsApp lo resuelve sin recargar (muestra "Iniciando chat"), así que NO se espera 'complete':
  // se consulta la pestaña cada 300 ms hasta ver el chat de ese número (máximo 20 s).
  const numero = String(telefono ?? '').replace(/\D/g, '');
  await chrome.tabs.update(tab.id, { url: `https://web.whatsapp.com/send?phone=${numero}&text=${encodeURIComponent(texto ?? '')}`, active: true });
  const ult8 = numero.slice(-8);
  let abierto = false;
  for (let i = 0; !abierto && i < 67; i++) {
    await new Promise((res) => setTimeout(res, 300));
    // Chat listo = hay caja de mensaje y la cabecera muestra el número (no guardado) o la caja ya trae
    // el texto que WhatsApp escribió desde el enlace (contacto guardado: la cabecera muestra su nombre).
    const [x] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: (u8, inicio) => {
      const t = (document.querySelector('#main header')?.innerText ?? '').replace(/\D/g, '');
      const caja = document.querySelector('#main [data-testid="conversation-compose-box-input"], #main footer [contenteditable="true"]');
      return Boolean(caja && (t.includes(u8) || (inicio && caja.innerText.replace(/\s+/g, '').includes(inicio))));
    }, args: [ult8, String(texto ?? '').replace(/\s+/g, '').slice(0, 20)] }).catch(() => [null]);
    abierto = Boolean(x?.result);
  }
  if (!abierto) return { ok: false, motivo: 'WhatsApp no abrió el chat de ese número en 20 segundos (revisa el número)' };
  // Si WhatsApp recargó la página, el script de la extensión se vuelve a poner.
  if (!(await listo())) await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['whatsapp.js'] }).catch(() => {});
  return chrome.tabs.sendMessage(tab.id, { ...pedido, yaAbierto: true });
}

// ---------- Correo para Outlook ----------
// Guarda el .eml (X-Unsent: 1) en Descargas\Admision ST y lo abre: Outlook muestra el correo listo para revisar y enviar.
chrome.runtime.onMessage.addListener((m, _s, responder) => {
  if (m?.tipo !== 'st-correo') return false;
  marcarOcupado();
  abrirCorreo(m).then(responder).catch((e) => responder({ ok: false, motivo: String(e?.message ?? e) }));
  return true;
});
async function abrirCorreo({ nombre, datos }) {
  const id = await chrome.downloads.download({ url: `data:message/rfc822;base64,${datos}`, filename: `Admision ST/${nombre}`, conflictAction: 'uniquify', saveAs: false });
  await new Promise((res) => {
    const fin = setTimeout(res, 10000);
    const f = (d) => { if (d.id === id && d.state?.current && d.state.current !== 'in_progress') { clearTimeout(fin); chrome.downloads.onChanged.removeListener(f); res(); } };
    chrome.downloads.onChanged.addListener(f);
  });
  try { await chrome.downloads.open(id); return { ok: true, abierto: true, motivo: 'Correo abierto en Outlook: revísalo y presiona Enviar.' }; } catch {
    return { ok: true, abierto: false, motivo: 'Correo listo: haz clic en la descarga (arriba a la derecha) y se abre en Outlook para revisar y enviar.' };
  }
}

// ---------- Actualización automática y centralizada ----------
// El instalador (ext/instalar-admision.bat, publicado en la plataforma) programa en Windows una tarea
// que cada 30 minutos deja la versión nueva en la carpeta de la extensión. Aquí se detecta y se activa sola
// (si la ventanita no está abierta). Si en internet hay una más nueva que en la carpeta, se avisa en la ventanita.
const mayor = (a, b) => {
  const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  return false;
};
// La versión nueva se activa SOLO cuando no interrumpe: al abrir el navegador, o cuando el equipo
// lleva 3 minutos sin uso (o con la sesión bloqueada), sin la ventanita abierta y sin un envío a
// WhatsApp en curso. Nunca se recarga la plataforma ni WhatsApp Web: los scripts nuevos se
// inyectan en las pestañas abiertas y lo que esté escrito en ellas queda intacto.
const INACTIVO_SEG = 180;
chrome.idle?.setDetectionInterval(INACTIVO_SEG);
function marcarOcupado() { chrome.storage.session?.set({ ocupado_hasta: Date.now() + 3 * 60 * 1000 }).catch(() => {}); }
async function hayVersionNueva() {
  try {
    const disco = await fetch(chrome.runtime.getURL('manifest.json') + '?v=' + Date.now(), { cache: 'no-store' }).then((r) => r.json());
    return Boolean(disco.version && mayor(disco.version, chrome.runtime.getManifest().version));
  } catch { return false; }
}
async function puedeActivarse(alIniciar = false) {
  const abiertas = await chrome.runtime.getContexts({ contextTypes: ['POPUP'] }).catch(() => []);
  if (abiertas.length) return false;
  const { ocupado_hasta: o = 0 } = (await chrome.storage.session?.get('ocupado_hasta').catch(() => ({}))) ?? {};
  if (o > Date.now()) return false;
  if (alIniciar) return true;
  const estado = await new Promise((res) => (chrome.idle ? chrome.idle.queryState(INACTIVO_SEG, res) : res('active')));
  return estado !== 'active';
}
async function activarSiCorresponde(alIniciar = false) {
  if (!(await hayVersionNueva())) return false;
  await chrome.storage.local.set({ version_lista: true });
  if (!(await puedeActivarse(alIniciar))) return false;
  await chrome.storage.local.set({ version_lista: false });
  chrome.runtime.reload();
  return true;
}
async function revisarVersion(alIniciar = false) {
  if (await activarSiCorresponde(alIniciar)) return;
  try {
    const web = await fetch(`${PLATAFORMA}ext/version.json?v=${Date.now()}`, { cache: 'no-store' }).then((r) => r.json());
    await chrome.storage.local.set({ version_web: web.version ?? null });
  } catch { /* sin internet: se revisa en el próximo ciclo */ }
}
chrome.alarms.onAlarm.addListener((a) => { if (a.name === 'version') revisarVersion(); });
chrome.idle?.onStateChanged.addListener((estado) => { if (estado !== 'active') activarSiCorresponde(); });
chrome.runtime.onStartup.addListener(() => { chrome.storage.local.set({ version_lista: false }); chrome.alarms.create('version', { periodInMinutes: 30 }); setTimeout(() => revisarVersion(true), 15000); });
chrome.runtime.onMessage.addListener((m) => {
  if (m?.tipo === 'st-revisar-version') revisarVersion();
  // "Actualizar ahora" lo pide el propio ejecutivo: se aplica de inmediato.
  if (m?.tipo === 'st-activar') chrome.storage.local.set({ version_lista: false }).finally(() => setTimeout(() => chrome.runtime.reload(), 300));
  return false;
});

// Tras actualizarse, las pestañas ya abiertas (plataforma y WhatsApp Web) reciben los scripts nuevos sin recargarlas.
async function reinyectar() {
  for (const [url, archivo] of [[`${PLATAFORMA}*`, 'puente.js'], ['https://web.whatsapp.com/*', 'whatsapp.js']]) {
    for (const t of await chrome.tabs.query({ url })) chrome.scripting.executeScript({ target: { tabId: t.id }, files: [archivo] }).catch(() => {});
  }
}
