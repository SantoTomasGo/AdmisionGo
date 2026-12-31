// AdmisionGo en el celular (23-12-2026, autorizado por Eduardo): cada 10 min la extensión arma un resumen
// (masivo, cola de WhatsApp, por tipificar, bajas y bandejas) y lo guarda en el Google Drive del ejecutivo,
// en la carpeta privada de la app (appDataFolder: no aparece en su Drive ni la ve nadie más).
// La app https://santotomasgo.github.io/AdmisionGo/celular/ lo lee con la misma cuenta. Nada pasa por GitHub.
const CONFIG = 'https://santotomasgo.github.io/AdmisionGo/celular/config.json';
const ARCHIVO = 'admisiongo-celular.json';
const ALCANCE = 'https://www.googleapis.com/auth/drive.appdata';

// ID de cliente de Google (público, el mismo de /celular/config.json). Si la red del PC no deja bajar el
// config.json, se usa el último guardado o este respaldo: así el acceso al Drive se renueva igual.
const CLIENT_ID_RESPALDO = '405571368063-vk4jmng09fib1pbogj8cokqqpdj705dq.apps.googleusercontent.com';
async function clientId() {
  const r = await fetch(`${CONFIG}?t=${Date.now()}`, { cache: 'no-store' }).catch(() => null);
  const j = r?.ok ? await r.json().catch(() => ({})) : {};
  if (j.clientId) { chrome.storage.local.set({ admisiongoClientId: j.clientId }).catch(() => {}); return j.clientId; }
  const { admisiongoClientId } = await chrome.storage.local.get('admisiongoClientId');
  return admisiongoClientId || CLIENT_ID_RESPALDO;
}
const cuentaValida = (x) => (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(x || '').trim()) ? String(x).trim() : '');

// Token de Google (dura ~1 h). interactivo=true solo cuando el ejecutivo presiona «Conectar celular».
async function token(interactivo) {
  const { admisiongoCelular: c = {} } = await chrome.storage.local.get('admisiongoCelular');
  // La cuenta de Google se guarda solo en este PC (nunca en GitHub): evita el selector de cuentas
  // cuando Edge tiene varias sesiones de Google y permite conectar en silencio.
  if (c.token && c.vence > Date.now() + 60000) return c.token;
  if (!chrome.identity?.launchWebAuthFlow) throw new Error('Este navegador no permite conectar Google');
  const id = await clientId();
  if (!id) throw new Error('Falta la clave de Google (config.json)');
  const u = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  u.search = new URLSearchParams({ client_id: id, response_type: 'token', redirect_uri: chrome.identity.getRedirectURL(), scope: ALCANCE, ...(cuentaValida(c.cuenta) ? { login_hint: cuentaValida(c.cuenta) } : {}), ...(interactivo ? { prompt: 'consent' } : { prompt: 'none' }) });
  const vuelta = await chrome.identity.launchWebAuthFlow({ url: u.href, interactive: !!interactivo });
  const p = new URLSearchParams(new URL(vuelta).hash.slice(1));
  if (!p.get('access_token')) throw new Error(p.get('error') || 'Google no entregó acceso');
  const nuevo = { ...c, token: p.get('access_token'), vence: Date.now() + Number(p.get('expires_in') || 3600) * 1000, conectado: true };
  await chrome.storage.local.set({ admisiongoCelular: nuevo });
  return nuevo.token;
}

const corto = (t, n = 220) => String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
// Réplica del masivo para el celular: configuración guardada, a quiénes va (página actual del CRM) y mensajes.
async function vistaMasivo() {
  const v = await alCrm('vista').catch((e) => ({ error: e.message }));
  if (!v || v.error) return { error: v?.error || 'sin respuesta' };
  const msg = (x) => (x ? { plantilla: x.plantilla || '', modo: x.modo || '', asunto: corto(x.asunto, 160), texto: String(x.texto || '').slice(0, 1500) } : null);
  return { fecha: Date.now(), config: v.config, corriendo: !!v.corriendo, pausado: !!v.pausado, wspHoy: v.wspHoy || 0, quedanHoy: v.quedanHoy, segWeb: v.segWeb, enRemarketing: !!v.enRemarketing, pagina: v.pagina || 0, buscador: corto(v.buscador, 60),
    leads: (v.leads || []).slice(0, 200).map((l) => ({ nombre: corto(l.nombre, 60), telefono: l.telefono || '', estado: l.estado || '', va: !!l.va, motivo: l.motivo || '' })),
    mensajes: { whatsapp: msg(v.mensajes?.whatsapp), outlook: msg(v.mensajes?.outlook) } };
}
async function armarResumen() {
  const s = await chrome.storage.local.get(['admisiongoLog', 'admisiongoRecorriendo', 'admisiongoColaWsp', 'admisiongoPorTipificar', 'admisiongoNoContactar', 'admisiongoWspDiario', 'admisiongoBandejas', 'admisiongoOrdenesHechas', 'admisiongoRespuestasCrm', 'admisiongoBarrido', 'admisiongoConversaciones', 'admisiongoRevision', 'admisiongoRespuestasWsp']);
  const log = (s.admisiongoLog || []).filter((e) => !/espero hasta|pausa humana/.test(`${e.stage} ${e.detail}`)).slice(-60).map((e) => ({ t: e.t, s: corto(e.stage, 80), d: corto(e.detail, 160) }));
  const lista = (x) => (Array.isArray(x) ? x : Object.values(x || {}));
  const bandejas = {};
  for (const [origen, b] of Object.entries(s.admisiongoBandejas || {})) {
    bandejas[origen] = { fecha: b?.fecha || 0, leads: (b?.leads || []).map((l) => {
      const ult = (l.mensajes || []).at(-1);
      return { nombre: l.nombre || '', telefono: l.telefono || '', carrera: l.carrera || '', columna: l.columna || '', estado: l.estadoTarjeta || '', baja: !!l.baja, ultimo: ult ? { dir: ult.dir || '', texto: corto(ult.texto), hace: ult.hace || '' } : null };
    }) };
  }
  return {
    fecha: Date.now(), ext: chrome.runtime.getManifest().version, recorriendo: !!s.admisiongoRecorriendo, activo: await enviosEnCurso().catch(() => false), log,
    cola: lista(s.admisiongoColaWsp).map((x) => ({ nombre: x.nombre || x.envio?.nombre || '', telefono: x.telefono || x.envio?.telefono || '', desde: x.fecha || x.desde || 0 })),
    porTipificar: lista(s.admisiongoPorTipificar).map((x) => ({ nombre: x.nombre || '', telefono: x.telefono || '', fecha: x.fecha || 0 })),
    bajas: lista(s.admisiongoNoContactar).length,
    wspHoy: s.admisiongoWspDiario?.fecha === new Date().toLocaleDateString('sv-SE') ? s.admisiongoWspDiario.n || 0 : 0,
    bandejas,
    ordenes: (s.admisiongoOrdenesHechas || []).slice(-20),
    respuestas: s.admisiongoRespuestasCrm ? { ...s.admisiongoRespuestasCrm, leads: (s.admisiongoRespuestasCrm.leads || []).slice(0, 80).map((l) => ({ ...l, texto: corto(l.texto, 400), mensajes: (l.mensajes || []).map((x) => ({ texto: corto(x.texto, 300), hace: x.hace })) })) } : null,
    revision: s.admisiongoRevision || null,
    respuestasWsp: s.admisiongoRespuestasWsp ? { fecha: s.admisiongoRespuestasWsp.fecha, leads: (s.admisiongoRespuestasWsp.leads || []).slice(0, 40).map((l) => ({ ...l, texto: corto(l.texto, 300) })) } : null,
    masivo: await vistaMasivo(),
    barridoAuto: (await chrome.storage.local.get('admisiongoBarridoAuto')).admisiongoBarridoAuto || null,
    ...(await chrome.storage.local.get(['admisiongoRespAuto', 'admisiongoRecorridoResp', 'admisiongoHistorialFlujos', 'admisiongoUltimoResumen', 'admisiongoCelular']).then((x) => ({ respAuto: x.admisiongoRespAuto || null, recorridoResp: x.admisiongoRecorridoResp ? { ...x.admisiongoRecorridoResp, items: (x.admisiongoRecorridoResp.items || []).slice(-60) } : null, historialFlujos: (x.admisiongoHistorialFlujos || []).slice(-40), ultimoResumen: x.admisiongoUltimoResumen || null })).catch(() => ({}))),
    tramos: await chrome.storage.local.get('admisiongoTramosCrm').then((x) => Object.entries(x.admisiongoTramosCrm || {}).map(([k, v]) => ({ telefono: k.split('|')[0], nombre: v.nombre || '', tramo: v.tramo, tipificado: !!v.tipificado, pendientes: (v.pendientes || []).length, ultimo: v.ultimo || 0 }))).catch(() => []),
    sincronia: await chrome.storage.local.get(['admisiongoRegistroSubido', 'admisiongoRegistroPc', 'admisiongoRegistroNube', 'admisiongoRegistroExterno']).then((x) => ({ subido: x.admisiongoRegistroSubido || 0, pc: x.admisiongoRegistroPc?.fecha || 0, registro: (x.admisiongoRegistroNube || []).length, porIncorporar: (x.admisiongoRegistroExterno || []).length })).catch(() => null),
    barrido: s.admisiongoBarrido || null,
    conversaciones: Object.values(s.admisiongoConversaciones || {}).sort((a, b) => (b.fecha || 0) - (a.fecha || 0)).slice(0, 400).map((x) => ({ telefono: x.telefono || '', nombre: corto(x.nombre, 50), hora: x.hora || '', fecha: x.fecha || 0, etiquetas: x.etiquetas || [], ultimoIn: corto(x.ultimoIn, 200), ultimo: x.ultimo ? { dir: x.ultimo.dir, texto: corto(x.ultimo.texto, 200) } : null })),
  };
}

async function api(tk, url, op = {}) {
  const r = await fetch(url, { ...op, headers: { Authorization: `Bearer ${tk}`, ...(op.headers || {}) } });
  if (!r.ok) throw new Error(`Drive ${r.status}`);
  return r.json();
}

// AdmisionGo Móvil (24-12-2026): además del resumen, la extensión sube la copia de clientes e historial
// que le entrega AdmisionGo (platform.js → admisiongoRespaldoMovil) y baja lo que el ejecutivo registró en
// el celular (admisiongo-movil-registros.json) para anotarlo en AdmisionGo como registro externo.
const CLIENTES = 'admisiongo-clientes.json';
const REGISTROS = 'admisiongo-movil-registros.json';
async function idArchivo(tk, nombre, crear) {
  const l = await api(tk, `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${encodeURIComponent(`name='${nombre}'`)}&fields=files(id)`);
  if (l.files?.[0]?.id || !crear) return l.files?.[0]?.id || '';
  return (await api(tk, 'https://www.googleapis.com/drive/v3/files?fields=id', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: nombre, parents: ['appDataFolder'] }) })).id;
}
// Un solo navegador controla el celular (Eduardo, 30-12-2026: «la app del celular solo debe controlar la extensión,
// conectada solo al Chrome que usaré para los masivos»). Antes Edge y Chrome ejecutaban las mismas órdenes y se
// pisaban el resumen: el celular mostraba lo del último que escribía y cada orden corría dos veces.
// El dueño queda en admisiongo-movil-pc.json (Drive privado). Sin dueño, Chrome lo toma solo; Edge espera a que
// lo elijas con «📱 Celular» en el menú de la extensión de ese navegador.
const PC = 'admisiongo-movil-pc.json';
const esEdge = () => /Edg\//.test(navigator.userAgent);
const nombreNav = () => (esEdge() ? 'Edge' : 'Chrome');
async function miId() {
  const { admisiongoNavId: id } = await chrome.storage.local.get('admisiongoNavId');
  if (id) return id;
  const n = `${nombreNav()}-${crypto.randomUUID()}`;
  await chrome.storage.local.set({ admisiongoNavId: n });
  return n;
}
let cacheCtrl = { t: 0, v: null };
async function controlador(tk) {
  if (Date.now() - cacheCtrl.t < 60000) return cacheCtrl.v;
  const id = await idArchivo(tk, PC, false);
  const v = id ? await api(tk, `https://www.googleapis.com/drive/v3/files/${id}?alt=media`).catch(() => null) : null;
  cacheCtrl = { t: Date.now(), v };
  return v;
}
async function reclamar(tk) {
  const v = { id: await miId(), nombre: nombreNav(), fecha: Date.now() };
  const id = await idArchivo(tk, PC, true);
  await api(tk, `https://www.googleapis.com/upload/drive/v3/files/${id}?uploadType=media`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(v) });
  cacheCtrl = { t: Date.now(), v };
  // Las órdenes que ya estaban en el Drive no se repiten al cambiar de navegador.
  const io = await idArchivo(tk, ORDENES, false).catch(() => '');
  const d = io ? await api(tk, `https://www.googleapis.com/drive/v3/files/${io}?alt=media`).catch(() => ({})) : {};
  const { admisiongoOrdenesHechas: h = [] } = await chrome.storage.local.get('admisiongoOrdenesHechas');
  const ya = new Set(h.map((x) => x.id));
  const viejas = (d.items || []).filter((o) => o?.id && !ya.has(o.id)).map((o) => ({ id: o.id, accion: o.accion, pedida: o.fecha, t: Date.now(), ok: false, msg: 'ya estaba antes de elegir este navegador: no se ejecuta' }));
  if (viejas.length) await chrome.storage.local.set({ admisiongoOrdenesHechas: [...h, ...viejas].slice(-200) });
  registrarLog('celular', `este navegador (${v.nombre}) quedó como el que controla el celular`);
  return v;
}
async function soyControlador(tk) {
  const yo = await miId();
  let v = await controlador(tk);
  if (!v?.id && !esEdge()) v = await reclamar(tk);
  const soy = v?.id === yo;
  const otro = soy ? '' : (v?.nombre || 'ninguno: elige este con «📱 Celular»');
  const { admisiongoCelular: c = {} } = await chrome.storage.local.get('admisiongoCelular');
  if ((c.otro || '') !== otro) await chrome.storage.local.set({ admisiongoCelular: { ...c, otro } });
  return soy;
}
async function sincronizarMovil(tk) {
  const s = await chrome.storage.local.get(['admisiongoRespaldoMovil', 'admisiongoMovilSubido', 'admisiongoMovilVistos', 'admisiongoRegistroExterno']);
  let subidos = 0, traidos = 0;
  const r = s.admisiongoRespaldoMovil;
  if (r?.fecha && r.fecha !== s.admisiongoMovilSubido) {
    const id = await idArchivo(tk, CLIENTES, true);
    await api(tk, `https://www.googleapis.com/upload/drive/v3/files/${id}?uploadType=media`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(r) });
    await chrome.storage.local.set({ admisiongoMovilSubido: r.fecha });
    subidos = r.clientes?.length || 0;
  }
  const idr = await idArchivo(tk, REGISTROS, false);
  let movilItems = [];
  if (idr) {
    const d = await api(tk, `https://www.googleapis.com/drive/v3/files/${idr}?alt=media`).catch(() => ({}));
    movilItems = d.items || [];
    const vistos = new Set(s.admisiongoMovilVistos || []);
    const nuevos = (d.items || []).filter((x) => x?.id && !vistos.has(x.id));
    if (nuevos.length) {
      const cola = s.admisiongoRegistroExterno || [];
      const ya = new Set(cola.map((x) => x.id));
      await chrome.storage.local.set({
        admisiongoRegistroExterno: [...cola, ...nuevos.filter((x) => !ya.has(x.id))],
        admisiongoMovilVistos: [...vistos, ...nuevos.map((x) => x.id)].slice(-2000),
      });
      traidos = nuevos.length;
    }
  }
  const reg = await sincronizarRegistro(tk, movilItems).catch((e) => ({ error: e.message }));
  return { subidos, traidos, ...reg };
}

export async function subirCelular(interactivo = false, forzar = false) {
  const { admisiongoCelular: c = {} } = await chrome.storage.local.get('admisiongoCelular');
  if (forzar) c.intento = 0;
  // Sin conectar todavía: intenta en silencio (prompt=none). Si la cuenta de Google ya dio permiso
  // desde el celular, Edge obtiene acceso sin que el ejecutivo toque nada. Máximo un intento por hora.
  if (!interactivo && !forzar && !c.conectado && Date.now() - (c.intento || 0) < 3600000) return { omitido: true };
  if (!interactivo && !c.conectado) await chrome.storage.local.set({ admisiongoCelular: { ...c, intento: Date.now() } });
  try {
    const tk = await token(interactivo);
    // «📱 Celular» presionado en este navegador: queda como el que controla. Si no, solo trabaja el elegido.
    if (interactivo) await reclamar(tk);
    else if (!(await soyControlador(tk))) return { omitido: true, otro: true };
    // Horas siempre en 24 h aunque alguna fuente traiga «a. m./p. m.».
    const cuerpo = JSON.stringify(await armarResumen()).replace(/(\d{1,2}):(\d{2})(?::\d{2})?\s*([ap])\.?\s*m\.?/gi, (_, h, m, ap) => `${String((Number(h) % 12) + (/p/i.test(ap) ? 12 : 0)).padStart(2, '0')}:${m}`);
    let id = c.archivo;
    if (!id) {
      const l = await api(tk, `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${encodeURIComponent(`name='${ARCHIVO}'`)}&fields=files(id)`);
      id = l.files?.[0]?.id;
    }
    if (!id) {
      const meta = await api(tk, 'https://www.googleapis.com/drive/v3/files?fields=id', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: ARCHIVO, parents: ['appDataFolder'] }) });
      id = meta.id;
    }
    await api(tk, `https://www.googleapis.com/upload/drive/v3/files/${id}?uploadType=media`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: cuerpo });
    const movil = await sincronizarMovil(tk).catch((e) => ({ error: e.message }));
    const { admisiongoCelular: c2 = {} } = await chrome.storage.local.get('admisiongoCelular');
    // 30-12-2026 (Eduardo: «siempre sale Reconectar aunque le pongo reconectar»): el aviso de reconectar se apaga
    // apenas una sincronización resulta (antes quedaba prendido para siempre).
    await chrome.storage.local.set({ admisiongoCelular: { ...c2, archivo: id, ultimo: Date.now(), conectado: true, reconectar: false, error: movil?.error ? `móvil: ${movil.error}` : '' } });
    return { ok: true, movil };
  } catch (e) {
    const { admisiongoCelular: c2 = {} } = await chrome.storage.local.get('admisiongoCelular');
    const sinPermiso = /interaction_required|login_required|consent_required|did not approve|401/.test(e.message);
    await chrome.storage.local.set({ admisiongoCelular: { ...c2, error: e.message, ...(e.message.includes('401') ? { token: '' } : {}), ...(sinPermiso && !interactivo ? { reconectar: true } : {}) } });
    return { error: e.message };
  }
}

// ---------- Órdenes desde AdmisionGo Móvil (Eduardo, 25-12-2026: «control total desde el celular») ----------
// El celular deja órdenes en admisiongo-movil-ordenes.json (Drive privado). Cada minuto la extensión las lee y
// las ejecuta en el PC de la oficina: masivo (iniciar, pausar, seguir, detener), WhatsApp pendientes (toda la
// cola o un cliente: busca en el CRM, envía por WhatsApp Web y tipifica, es ley), leer bandejas y actualizar.
// Solo órdenes de los últimos 30 min y una sola vez cada una. Las mismas protecciones del masivo aplican
// (tope diario, ritmo humano, bajas, alto ante avisos de WhatsApp).
const ORDENES = 'admisiongo-movil-ordenes.json';
const ACCIONES_CRM = { 'masivo-iniciar': 'iniciar', pausar: 'pausar', seguir: 'seguir', detener: 'detener', 'cola-enviar': 'repaso-cola' };
// Pregunta al CRM del PC. Si no responde (pestaña con el script viejo tras actualizar, o colgada) y no hay
// ningún envío en curso, recarga la pestaña del CRM una vez (lo mismo que haría el ejecutivo con F5) y reintenta.
const conPlazo = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('sin respuesta')), ms))]);
async function enviosEnCurso() {
  const s = await chrome.storage.local.get(['admisiongoRecorriendo', 'admisiongoEnvioAuto', 'admisiongoCorreoAuto', 'admisiongoFlujoUno']);
  const vivo = (x) => x && (!x.hasta || x.hasta > Date.now());
  return Boolean(s.admisiongoRecorriendo || vivo(s.admisiongoEnvioAuto) || vivo(s.admisiongoCorreoAuto) || vivo(s.admisiongoFlujoUno));
}
// Puede haber más de una pestaña del CRM (una dormida por Edge, otra en otra ventana): antes se le hablaba a la
// primera y, si era la dormida, «el CRM no responde» aunque la buena estuviera abierta (caso real 25-12-2026).
export async function pestanasCrm() {
  const t = await chrome.tabs.query({ url: 'https://www.crmstol.com/*' }).catch(() => []);
  const peso = (x) => (x.discarded ? 0 : 8) + (x.status === 'complete' ? 4 : 0) + (/\/remarketing/.test(x.url || '') ? 2 : 0) + (x.active ? 1 : 0);
  return t.sort((a, b) => peso(b) - peso(a) || (b.lastAccessed || 0) - (a.lastAccessed || 0));
}
// Envía el mensaje a cada pestaña del CRM, de la más probable a la menos, hasta que una conteste.
export async function hablarCrm(msg, ms = 15000) {
  const tabs = await pestanasCrm();
  if (!tabs.length) throw new Error('no hay pestaña del CRM abierta');
  let ultimo;
  for (const tab of tabs) {
    if (tab.discarded) continue;
    try { return { tab, r: await conPlazo(chrome.tabs.sendMessage(tab.id, msg), ms) }; } catch (e) { ultimo = e; }
  }
  throw Object.assign(ultimo || new Error('todas las pestañas del CRM están dormidas'), { tab: tabs[0] });
}
// El celular solo da la orden (Eduardo, 30-12-2026: «como no dejé la pestaña abierta no funciona»): si el CRM no
// está abierto en el PC, la extensión lo abre (o lo despierta si está dormido), espera que cargue y sigue.
async function asegurarCrm() {
  let [tab] = await pestanasCrm();
  if (tab && !tab.discarded) return tab;
  if (tab?.discarded) { await chrome.tabs.reload(tab.id).catch(() => {}); }
  else {
    registrarLog('celular', 'orden del celular: el CRM no estaba abierto, lo abro');
    const ventanas = await chrome.windows.getAll({ windowTypes: ['normal'] }).catch(() => []);
    tab = ventanas.length ? await chrome.tabs.create({ url: 'https://www.crmstol.com/remarketing', active: false }).catch(() => null)
      : (await chrome.windows.create({ url: 'https://www.crmstol.com/remarketing', focused: false }).catch(() => null))?.tabs?.[0];
    if (!tab) return null;
  }
  for (let i = 0; i < 80; i++) { await new Promise((r) => setTimeout(r, 500)); const t = await chrome.tabs.get(tab.id).catch(() => null); if (t?.status === 'complete') break; }
  await new Promise((r) => setTimeout(r, 6000)); // la lista de leads del CRM tarda en cargar
  return chrome.tabs.get(tab.id).catch(() => null);
}
async function alCrm(accion, telefono = '', extra = {}, reintento = false) {
  const tab = await asegurarCrm();
  if (!tab) return { error: 'No pude abrir el CRM en el PC (¿el navegador está cerrado?)' };
  if (accion === 'iniciar' || accion === 'iniciar-remoto' || accion === 'repaso-cola' || accion === 'revision' || accion === 'tipificar-movil') { await chrome.tabs.update(tab.id, { active: true }).catch(() => {}); if (tab.windowId != null) chrome.windows.update(tab.windowId, { focused: true }).catch(() => {}); }
  try { const { tab: t, r } = await hablarCrm({ tipo: 'st-recorrido', accion, telefono, ...extra }); if (t.id !== tab.id && /iniciar|repaso/.test(accion)) chrome.tabs.update(t.id, { active: true }).catch(() => {}); return r || { ok: true }; }
  catch (e) {
    const { admisiongoCrmRecargado: ult = 0 } = await chrome.storage.local.get('admisiongoCrmRecargado');
    if (reintento || (Date.now() - ult < 10 * 60000 && !/Receiving end/.test(e.message)) || await enviosEnCurso()) return { error: `El CRM no responde en el PC (${e.message}; ${(await pestanasCrm()).map((t) => (t.discarded ? "dormida" : t.status)).join(", ")})` };
    await chrome.storage.local.set({ admisiongoCrmRecargado: Date.now() });
    registrarLog('celular', 'el CRM no respondía: lo recargo (F5) y reintento');
    await chrome.tabs.reload(tab.id).catch(() => {});
    for (let i = 0; i < 60; i++) { await new Promise((r) => setTimeout(r, 500)); const t = await chrome.tabs.get(tab.id).catch(() => null); if (t?.status === 'complete') break; }
    await new Promise((r) => setTimeout(r, 6000)); // la lista de leads del CRM tarda en cargar
    return alCrm(accion, telefono, extra, true);
  }
}
// Historial completo (Eduardo, 25-12-2026): respuestas y mensajes del cliente quedan en AdmisionGo y en el celular.
let filaHistorial = Promise.resolve();
export function alHistorial(item) {
  // De a uno: dos registros seguidos no se pisan.
  filaHistorial = filaHistorial.then(async () => {
    const { admisiongoRegistroExterno: cola = [] } = await chrome.storage.local.get('admisiongoRegistroExterno').catch(() => ({}));
    if (cola.some((x) => x.id === item.id)) return;
    await chrome.storage.local.set({ admisiongoRegistroExterno: [...cola, { fecha: new Date().toISOString(), ...item }].slice(-1500) }).catch(() => {});
  }).catch(() => {});
  return filaHistorial;
}
function registrarLog(pagina, detail) {
  chrome.storage.local.get('admisiongoLog').then(({ admisiongoLog: l = [] }) => chrome.storage.local.set({ admisiongoLog: [...l, { t: Date.now(), pagina, stage: 'celular', detail }].slice(-200) })).catch(() => {});
}
export async function ejecutarOrden(o) {
  if (ACCIONES_CRM[o.accion]) {
    if (o.accion === 'masivo-iniciar') {
      const v = await alCrm('vista');
      if (v?.error) return v;
      if (v?.corriendo && !v.pausado) return { ok: true, msg: 'el masivo ya estaba trabajando' };
      // 31-12-2026: desde el celular no hay nadie frente al PC para presionar «Comenzar masivo»: sin configuración
      // propia se usa la guardada en AdmisionGo y el masivo parte sin la ventana de confirmación.
      const guardada = o.config || (await chrome.storage.local.get('admisiongoRecorridoConfig').catch(() => ({}))).admisiongoRecorridoConfig || null;
      const r = guardada ? await alCrm('iniciar-remoto', '', { config: guardada }) : await alCrm('iniciar');
      if (r?.error && /no responde/.test(r.error) && o.config) return { ok: true, msg: 'el CRM pasó a la vista Remarketing y parte solo con tu configuración' };
      return r?.error ? r : { ok: true, msg: `masivo iniciado (${v?.leads?.length ?? '?'} clientes en la página, ${v?.wspHoy ?? 0} WhatsApp hechos hoy)` };
    }
    // WhatsApp pendientes desde el celular (30-12-2026): viaja la plantilla elegida (obligatoria), la promoción, a quiénes y el alto.
    const extra = o.accion === 'cola-enviar' ? { telefonos: Array.isArray(o.telefonos) ? o.telefonos : [], plantilla: String(o.plantilla || ''), promo: Boolean(o.promo), alto: o.alto || null } : {};
    if (o.accion === 'cola-enviar' && !extra.plantilla) return { error: 'falta elegir la plantilla: actualiza AdmisionGo Móvil y elígela antes de enviar' };
    const r = await alCrm(ACCIONES_CRM[o.accion], o.telefono || '', extra);
    return r?.error ? r : { ok: true, msg: o.accion === 'cola-enviar' ? (o.telefono ? 'enviando ese pendiente' : 'enviando la cola de pendientes') : 'listo' };
  }
  if (o.accion === 'revision-completa') {
    const desde = Date.parse(o.desde || '') || Date.now() - 8 * 86400000;
    const r = await alCrm('revision', '', { desde });
    setTimeout(() => subirCelular(false), 90000); setTimeout(() => subirCelular(false), 300000);
    return r?.error ? r : { ok: true, msg: `revisando a los clientes trabajados desde el ${new Date(desde).toLocaleDateString('es-CL')} (el avance se ve en «Hoy»)` };
  }
  if (o.accion === 'responder-wsp') {
    const t9 = String(o.telefono || '').replace(/\D/g, '').slice(-9);
    const texto = String(o.texto || '').trim().slice(0, 3000);
    if (t9.length !== 9 || !texto) return { error: 'falta el teléfono o el texto' };
    const { admisiongoNoContactar: nc = {} } = await chrome.storage.local.get('admisiongoNoContactar');
    if (Object.keys(nc).some((k) => k.replace(/\D/g, '').slice(-9) === t9)) return { error: 'ese cliente pidió la baja: no se le escribe' };
    if (await enviosEnCurso()) return { error: 'hay un masivo o un envío en curso: pausa o detén el masivo y vuelve a responder' };
    if (!globalThis.ejecutarWhatsApp) return { error: 'la extensión no tiene listo WhatsApp Web' };
    // Autoriza a whatsapp.js a presionar Enviar solo para este número y por 4 minutos (lo pediste desde el celular).
    await chrome.storage.local.set({ admisiongoEnvioAuto: { telefono: t9, hasta: Date.now() + 4 * 60000 } });
    try {
      const w = { id: `movil-${Date.now()}`, telefono: `56${t9}`, texto, nombre: o.nombre || '' };
      const r = await conPlazo(globalThis.ejecutarWhatsApp(w), 120000);
      registrarLog('celular', `respuesta a ${o.nombre || t9} preparada en WhatsApp Web y enviada`);
      registrarTramo(t9, o.nombre || '', 'Respuesta por WhatsApp Web', texto);
      await alHistorial({ id: `resp-wsp|${t9}|${Date.now()}`, canal: 'whatsapp', nombre: o.nombre || '', telefono: t9, asunto: 'Respuesta desde AdmisionGo Móvil (WhatsApp Web)', contenido: texto, origen: 'movil' });
      setTimeout(() => subirCelular(false), 30000);
      return { ok: true, msg: `respuesta enviada por WhatsApp Web${r?.motivo ? ` (${r.motivo})` : ''}` };
    } catch (e) {
      await chrome.storage.local.remove('admisiongoEnvioAuto').catch(() => {});
      return { error: `no se pudo responder por WhatsApp Web: ${e.message}` };
    }
  }
  if (o.accion === 'responder-crm') {
    const t9 = String(o.telefono || '').replace(/\D/g, '').slice(-9);
    const texto = String(o.texto || '').trim().slice(0, 2000);
    if (t9.length !== 9 || !texto) return { error: 'falta el teléfono o el texto' };
    const { admisiongoNoContactar: nc = {} } = await chrome.storage.local.get('admisiongoNoContactar');
    if (Object.keys(nc).some((k) => k.replace(/\D/g, '').slice(-9) === t9)) return { error: 'ese cliente pidió la baja: no se le escribe' };
    if (await enviosEnCurso()) return { error: 'hay un masivo o un envío en curso: responde cuando termine (o detenlo)' };
    const tab = await asegurarCrm();
    if (!tab) return { error: 'no pude abrir el CRM en el PC (¿el navegador está cerrado?)' };
    await chrome.tabs.update(tab.id, { url: `https://www.crmstol.com/flujo-outbound-sales-managers?wa=569${t9.slice(1)}&open=1`, active: true });
    for (let i = 0; i < 60; i++) { await new Promise((r) => setTimeout(r, 500)); const t = await chrome.tabs.get(tab.id).catch(() => null); if (t?.status === 'complete') break; }
    await new Promise((r) => setTimeout(r, 3000));
    const r = await conPlazo(chrome.tabs.sendMessage(tab.id, { tipo: 'st-responder', texto }), 45000).catch((e) => ({ error: `el chat no respondió (${e.message})` }));
    setTimeout(() => chrome.tabs.update(tab.id, { url: 'https://www.crmstol.com/remarketing' }).catch(() => {}), 4000);
    if (r?.ok) { registrarLog('celular', `respuesta enviada a ${o.nombre || t9} por el chat del CRM`); registrarTramo(t9, o.nombre || '', 'Respuesta por el chat del CRM', texto); await alHistorial({ id: `resp-crm|${t9}|${Date.now()}`, canal: 'whatsapp', nombre: o.nombre || '', telefono: t9, asunto: 'Respuesta desde AdmisionGo Móvil (WhatsApp del CRM)', contenido: texto, origen: 'movil' }); }
    return r || { error: 'sin respuesta del chat' };
  }
  if (o.accion === 'encolar') {
    const t9 = String(o.telefono || '').replace(/\D/g, '').slice(-9);
    if (t9.length !== 9) return { error: 'teléfono no válido' };
    const { admisiongoNoContactar: nc = {}, admisiongoColaWsp: cola0 = [] } = await chrome.storage.local.get(['admisiongoNoContactar', 'admisiongoColaWsp']);
    if (Object.keys(nc).some((k) => k.replace(/\D/g, '').slice(-9) === t9)) return { error: 'ese cliente pidió la baja: no se le escribe' };
    const cola = (Array.isArray(cola0) ? cola0 : []).filter((x) => String(x.telefono || '').replace(/\D/g, '').slice(-9) !== t9);
    cola.push({ nombre: o.nombre || '', telefono: t9, email: o.email || '', carrera: o.carrera || '', plantilla: o.plantilla || '', ...(o.tipo ? { tipo: o.tipo } : {}), ...(o.desc != null ? { desc: o.desc } : {}), ...(o.validez != null ? { validez: o.validez } : {}), ...(o.texto ? { textoFinal: String(o.texto).slice(0, 4000) } : {}), fecha: Date.now(), intentos: 0, origen: 'movil' });
    await chrome.storage.local.set({ admisiongoColaWsp: cola });
    const r = await alCrm('repaso-cola', t9);
    registrarTramo(t9, o.nombre || '', '', '', { yaTipificado: true });
    return r?.error ? { ok: true, msg: `quedó en la cola de WhatsApp pendientes (${r.error})` } : { ok: true, msg: 'buscando en el CRM, enviando por WhatsApp Web y tipificando' };
  }
  // Masivo de seguimiento desde el celular (30-12-2026): igual que el de Postulantes en el PC. Cada cliente trae su
  // mensaje ya armado; entra a la cola reemplazando lo anterior y el PC lo envía, tipifica y deja nota.
  if (o.accion === 'masivo-seguimiento') {
    const t9 = (t) => String(t || '').replace(/\D/g, '').slice(-9);
    const { admisiongoNoContactar: nc = {}, admisiongoColaWsp: cola0 = [] } = await chrome.storage.local.get(['admisiongoNoContactar', 'admisiongoColaWsp']);
    const bajas = new Set(Object.keys(nc).map(t9));
    const items = (Array.isArray(o.items) ? o.items : []).filter((x) => t9(x.telefono).length === 9 && !bajas.has(t9(x.telefono)) && String(x.textoFinal || '').trim()).slice(0, 60);
    if (!items.length) return { error: 'ningún cliente para enviar (sin teléfono, sin mensaje o pidieron la baja)' };
    const k = new Set(items.map((x) => t9(x.telefono)));
    const cola = [...(Array.isArray(cola0) ? cola0 : []).filter((x) => !k.has(t9(x.telefono))), ...items.map((x) => ({ nombre: String(x.nombre || ''), telefono: t9(x.telefono), email: String(x.email || ''), carrera: String(x.carrera || ''), textoFinal: String(x.textoFinal), textoCorreo: String(x.textoFinal), medio: 'web', origen: 'seguimiento', fecha: Date.now(), intentos: 0 }))];
    await chrome.storage.local.set({ admisiongoColaWsp: cola });
    const r = await alCrm('repaso-cola', '', { telefonos: [...k], directo: true, titulo: String(o.titulo || 'Seguimiento') });
    return r?.error ? { ok: true, msg: `${items.length} quedaron en WhatsApp pendientes (${r.error})` } : { ok: true, msg: `masivo de seguimiento: ${items.length} clientes, el PC los envía y tipifica` };
  }
  if (o.accion === 'bandejas-leer') {
    const { admisiongoRecorriendo } = await chrome.storage.local.get('admisiongoRecorriendo');
    if (admisiongoRecorriendo) return { error: 'hay un masivo en curso: las bandejas se leen cuando termine' };
    const cola = ['outbound', 'meta'];
    await chrome.storage.local.set({ admisiongoBandejaPedido: { cola, modo: 'rapido', hasta: Date.now() + 20 * 60000, desde: null } });
    await chrome.tabs.create({ url: 'https://www.crmstol.com/flujo-outbound-sales-managers', active: true });
    return { ok: true, msg: 'leyendo Outbound y Meta (unos minutos)' };
  }
  if (o.accion === 'masivo-config') { const r = await alCrm('config', '', { config: o.config || {} }); return r?.error ? r : { ok: true, msg: 'configuración guardada en el PC' }; }
  if (o.accion === 'resumen') return { ok: true, msg: 'resumen actualizado' };
  if (o.accion === 'barrido') return pedirBarrido(o);
  if (o.accion === 'barrido-general') return barridoGeneral('pedido desde el celular');
  if (o.accion === 'barrido-auto') return configurarBarridoAuto(o);
  if (o.accion === 'respuestas') return lanzarRespuestas('celular', o);
  if (o.accion === 'respuestas-detener') return detenerRespuestas();
  if (o.accion === 'respuestas-auto') return configurarRespuestas(o);
  if (o.accion === 'tipificar-crm') {
    // Registrar desde el celular: el PC abre el lead en el CRM, lo tipifica (Contactado + agenda) y deja la nota.
    const t9 = String(o.telefono || '').replace(/\D/g, '').slice(-9);
    const texto = String(o.texto || '').trim().slice(0, 4000);
    if (t9.length !== 9 || !texto) return { error: 'falta el teléfono o el texto de la nota' };
    if (await enviosEnCurso()) return { error: 'hay un masivo o un envío en curso: tipifica cuando termine' };
    const r = await alCrm('tipificar-movil', t9, { nombre: o.nombre || '', texto });
    if (!r?.error) registrarTramo(t9, o.nombre || '', '', '', { yaTipificado: true });
    return r?.error ? r : { ok: true, msg: 'abriendo el lead en el CRM para tipificar y dejar la nota' };
  }
  return { error: 'orden desconocida' };
}
async function revisarOrdenes() {
  if (revisandoOrdenes) return;
  revisandoOrdenes = true;
  try { await revisarOrdenes1(); } finally { revisandoOrdenes = false; }
}
async function revisarOrdenes1() {
  const { admisiongoCelular: c = {}, admisiongoOrdenesHechas: hechas = [] } = await chrome.storage.local.get(['admisiongoCelular', 'admisiongoOrdenesHechas']);
  if (!c.conectado) return;
  try {
    const tk = await token(false);
    if (!(await soyControlador(tk))) return;
    const id = await idArchivo(tk, ORDENES, false);
    if (!id) return;
    const d = await api(tk, `https://www.googleapis.com/drive/v3/files/${id}?alt=media`).catch(() => ({}));
    const ya = new Set(hechas.map((h) => h.id));
    const nuevas = (d.items || []).filter((o) => o?.id && !ya.has(o.id) && Date.now() - new Date(o.fecha).getTime() < 30 * 60000);
    if (!nuevas.length) return;
    await escribirAcuse(tk, nuevas.map((o) => ({ id: o.id, accion: o.accion, recibida: Date.now(), estado: 'recibida' })));
    const lista = [...hechas];
    for (const o of nuevas) {
      if (o.accion === 'masivo-iniciar') await chrome.storage.local.set({ admisiongoOrigenMasivo: { origen: 'celular', t: Date.now() } });
      const r = await ejecutarOrden(o).catch((e) => ({ error: e.message }));
      lista.push({ id: o.id, accion: o.accion, nombre: o.nombre || '', pedida: o.fecha, t: Date.now(), ok: !r?.error, msg: r?.error || r?.msg || 'listo' });
      await escribirAcuse(tk, [{ id: o.id, estado: r?.error ? 'error' : 'hecha', t: Date.now(), ok: !r?.error, msg: r?.error || r?.msg || 'listo' }]);
      await chrome.storage.local.set({ admisiongoOrdenesHechas: lista.slice(-200) });
      chrome.storage.local.get('admisiongoLog').then(({ admisiongoLog: l = [] }) => chrome.storage.local.set({ admisiongoLog: [...l, { t: Date.now(), pagina: 'celular', stage: 'orden del celular', detail: `${o.accion}${o.nombre ? ` · ${o.nombre}` : ''}: ${r?.error || r?.msg || 'listo'}` }].slice(-200) })).catch(() => {});
    }
    // Solo «actualizar resumen»: se sube al tiro. Con envíos: a los 20 s, para que se vea cómo partió.
    setTimeout(() => subirCelular(false), nuevas.every((o) => o.accion === 'resumen') ? 500 : 20000);
  } catch (e) {
    // Antes el error quedaba escondido (30-12-2026): ahora se anota una vez cada 10 min para saber por qué no llegan.
    if (Date.now() - errOrdenes > 600000) { errOrdenes = Date.now(); registrarLog('celular', `no pude leer las órdenes del celular: ${e.message}`); }
  }
}
let errOrdenes = 0;
// ---------- Acuse inmediato al celular (31-12-2026: «que me indique que el PC está recibiendo la orden recién») ----------
// Apenas el PC lee una orden escribe admisiongo-movil-acuse.json («recibida»), y al terminar la actualiza con el
// resultado. El celular lo mira cada 5 s mientras espera. Las órdenes se revisan cada 30 s.
const ACUSE = 'admisiongo-movil-acuse.json';
async function escribirAcuse(tk, cambios) {
  try {
    const id = await idArchivo(tk, ACUSE, true);
    const prev = await api(tk, `https://www.googleapis.com/drive/v3/files/${id}?alt=media`).catch(() => ({}));
    const items = new Map((prev?.items || []).map((x) => [x.id, x]));
    for (const c of cambios) items.set(c.id, { ...(items.get(c.id) || {}), ...c });
    const lista = [...items.values()].sort((a, b) => (a.recibida || 0) - (b.recibida || 0)).slice(-40);
    await api(tk, `https://www.googleapis.com/upload/drive/v3/files/${id}?uploadType=media`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fecha: Date.now(), items: lista }) });
  } catch { /* el acuse es una ayuda: el resultado igual llega en el resumen */ }
}
let revisandoOrdenes = false;
chrome.alarms?.create('st-ordenes-rapido', { periodInMinutes: 0.5, delayInMinutes: 0.5 });
chrome.alarms?.onAlarm.addListener((a) => { if (a.name === 'st-ordenes-rapido') revisarOrdenes(); });

// Historial de flujos: cada masivo que termina queda guardado (con origen celular o PC) junto a la atención inteligente.
chrome.storage.onChanged.addListener(async (c, area) => {
  if (area !== 'local' || !c.admisiongoUltimoResumen?.newValue) return;
  const r = c.admisiongoUltimoResumen.newValue;
  const { admisiongoHistorialFlujos: h = [], admisiongoOrigenMasivo: o = null } = await chrome.storage.local.get(['admisiongoHistorialFlujos', 'admisiongoOrigenMasivo']);
  const id = `masivo-${r.inicio || Date.now()}`;
  if (h.some((x) => x.id === id)) return;
  const origen = o && Math.abs((r.inicio || 0) - o.t) < 15 * 60000 ? o.origen : 'pc';
  const item = { id, flujo: 'masivo', nombre: 'Masivo de flujo CRM', origen, inicio: r.inicio || 0, fin: r.fin || Date.now(), motivo: r.motivo || r.razon || '',
    leads: r.leads || 0, web: r.web || 0, cola: r.cola || 0, crm: r.crm || 0, correo: r.correo || 0, tip: r.tip || 0, sinWsp: r.sinWsp || 0 };
  await chrome.storage.local.set({ admisiongoHistorialFlujos: [...h, item].slice(-100) });
  setTimeout(() => subirCelular(false), 2000);
});

chrome.alarms?.create('st-ordenes', { periodInMinutes: 1, delayInMinutes: 1 });
chrome.alarms?.onAlarm.addListener((a) => { if (a.name === 'st-ordenes') revisarOrdenes(); });

chrome.alarms?.create('st-celular', { periodInMinutes: 10, delayInMinutes: 1 });
chrome.alarms?.onAlarm.addListener((a) => { if (a.name === 'st-celular') subirCelular(false); });
chrome.runtime.onMessage.addListener((m, _s, respond) => {
  if (m?.tipo !== 'st-celular-conectar') return false;
  (async () => {
    if (cuentaValida(m.cuenta)) {
      const { admisiongoCelular: c = {} } = await chrome.storage.local.get('admisiongoCelular');
      await chrome.storage.local.set({ admisiongoCelular: { ...c, cuenta: String(m.cuenta).trim(), intento: Date.now() } });
      const r = await subirCelular(false, true);
      if (r.ok || r.otro || m.soloSilencio) return r;
    }
    return subirCelular(true);
  })().then(respond);
  return true;
});

// Cuando un cliente escribe (WhatsApp Web o revisión del CRM) el resumen sube al tiro, sin esperar los 10 min
// (máximo una vez cada 90 s), para que el aviso llegue rápido al celular.
let subidaPorAviso = 0;
// ¿Este texto es (el comienzo de) algo que enviamos? Se compara sin formato (*, _, emojis, espacios).
const plano = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[^a-z0-9ñ]+/g, ' ').trim();
function esPropio(texto, enviados) {
  const p = plano(texto).replace(/^(tu|tú) /, '').slice(0, 60);
  if (p.length < 12) return false;
  return enviados.some((e) => { const q = plano(e); return q && (q.includes(p) || p.includes(q.slice(0, 60))); });
}
chrome.storage.onChanged.addListener((ch, area) => {
  if (area !== 'local') return;
  const nuevos = [...(ch.admisiongoRespuestasWsp?.newValue?.leads || []).map((l) => ({ ...l, via: 'WhatsApp Web' })), ...(ch.admisiongoRespuestasCrm?.newValue?.leads || []).map((l) => ({ ...l, via: 'WhatsApp del CRM' }))];
  if (!nuevos.length) return;
  chrome.storage.local.get(['admisiongoTrabajados', 'admisiongoRegistroNube', 'admisiongoUltimoEnvio']).then(({ admisiongoTrabajados: trab = {}, admisiongoRegistroNube: nube = [], admisiongoUltimoEnvio: ue = null }) => { for (const l of nuevos) {
    const t9 = String(l.telefono || '').replace(/\D/g, '').slice(-9);
    const texto = String(l.texto || '').trim();
    if (t9.length !== 9 || !texto || !trab[t9]) continue; // solo clientes que hemos contactado
    // No es del cliente si coincide con algo que le enviamos nosotros (la vista previa del chat muestra el último
    // mensaje, que puede ser tuyo: por ejemplo una cotización en PDF, que WhatsApp muestra sin ✓).
    if (esPropio(texto, [ue && String(ue.telefono || '').replace(/\D/g, '').slice(-9) === t9 ? ue.texto : '', ...nube.filter((x) => x.tel === t9 && !/cliente escribi/i.test(x.a || '')).map((x) => x.t)])) continue;
    registrarTramo(t9, l.nombre || '', `El cliente escribió (${l.via})`, texto, { soloSiAbierto: true });
    alHistorial({ id: `in|${t9}|${texto.slice(0, 40)}`, canal: 'whatsapp', nombre: l.nombre || '', telefono: t9, asunto: `El cliente escribió (${l.via})`, contenido: texto, entrante: true });
  } }).catch(() => {});
});
chrome.storage.onChanged.addListener((c, area) => {
  if (area !== 'local' || !(c.admisiongoRespuestasWsp || c.admisiongoRespuestasCrm)) return;
  const espera = Math.max(5000, subidaPorAviso + 90000 - Date.now());
  if (subidaPorAviso > Date.now()) return;
  subidaPorAviso = Date.now() + espera;
  setTimeout(() => subirCelular(false).catch(() => {}), espera);
});

// ---------- Barrido de WhatsApp Web (25-12-2026) ----------
async function pestanaWsp() {
  const tabs = await chrome.tabs.query({ url: 'https://web.whatsapp.com/*' });
  return tabs[0] || null;
}
async function pedirBarrido(o = {}) {
  if (await enviosEnCurso()) return { error: 'hay un masivo o un envío en curso: el barrido parte cuando termine' };
  let tab = await pestanaWsp();
  // Sin WhatsApp abierto, el PC lo abre solo y espera que cargue (Eduardo, 30-12-2026).
  if (!tab || tab.discarded) {
    registrarLog('celular', 'orden del celular: WhatsApp Web no estaba listo, lo abro');
    tab = tab ? (await chrome.tabs.reload(tab.id).catch(() => {}), tab) : await chrome.tabs.create({ url: 'https://web.whatsapp.com/', active: false }).catch(() => null);
    if (!tab) return { error: 'no pude abrir WhatsApp Web en el PC' };
    for (let i = 0; i < 40; i++) { await new Promise((r) => setTimeout(r, 1500)); const ok = await chrome.tabs.sendMessage(tab.id, { tipo: 'st-ping' }).then(() => true).catch(() => false); if (ok) break; }
    await new Promise((r) => setTimeout(r, 15000)); // WhatsApp Web carga sus chats después de la página
  }
  const r = await chrome.tabs.sendMessage(tab.id, { tipo: 'st-barrido', desde: o.desde || '2026-12-14', completo: o.completo !== false, max: Number(o.max) || 1500, etiquetarWsp: o.etiquetarWsp !== false }).catch((e) => ({ error: e.message }));
  if (r?.error) return { error: `WhatsApp Web no respondió: ${r.error}. Recarga esa pestaña cuando no haya envíos.` };
  registrarLog('celular', `barrido de WhatsApp Web iniciado desde ${o.desde || '2026-12-14'}`);
  return { ok: true, msg: 'barrido iniciado en WhatsApp Web (solo lectura, puede tardar)' };
}
// Cada conversación leída queda en el historial del cliente (AdmisionGo y celular) con sus etiquetas.
let convVistas = null;
chrome.storage.onChanged.addListener(async (c, area) => {
  if (area !== 'local' || !c.admisiongoConversaciones) return;
  const conv = c.admisiongoConversaciones.newValue || {};
  if (!convVistas) convVistas = new Set(Object.values(c.admisiongoConversaciones.oldValue || {}).map((x) => `${x.telefono}|${x.vista}`));
  for (const x of Object.values(conv)) {
    if (!x.telefono || (x.etiquetas || []).includes('otro')) continue;
    const k = `${x.telefono}|${x.vista}`;
    if (convVistas.has(k)) continue;
    convVistas.add(k);
    const lineas = (x.mensajes || []).map((m) => `${m.dir === 'out' ? 'Tú' : 'Cliente'}${m.fecha ? ` (${new Date(m.fecha).toLocaleString('es-CL', { day: '2-digit', month: '2-digit', hourCycle: 'h23', hour: '2-digit', minute: '2-digit' })})` : ''}: ${m.texto}`).join('\n');
    await alHistorial({ id: `conv|${x.telefono}|${String(x.vista).slice(0, 40)}`, canal: 'whatsapp', nombre: '', telefono: x.telefono, asunto: `Conversación de WhatsApp Web leída · ${(x.etiquetas || []).join(', ') || 'sin etiqueta'}`, contenido: lineas.slice(0, 3000), fecha: new Date().toISOString(), etiquetas: x.etiquetas || [] });
  }
  clearTimeout(globalThis.__subirConv); globalThis.__subirConv = setTimeout(() => subirCelular(false), 20000);
});

// ---------- Registro único en la nube (Eduardo, 25-12-2026: «sincronía total, sin inconsistencias») ----------
// admisiongo-registro.json (Drive privado) = TODAS las gestiones de todas las fuentes, mezcladas por id y nunca
// borradas: AdmisionGo del PC (admisiongoRegistroPc), lo que la extensión detecta o hace (admisiongoRegistroExterno,
// aunque AdmisionGo todavía no lo haya incorporado) y lo registrado en el celular (admisiongo-movil-registros.json).
// Lo escribe solo el PC; el celular lo lee y le suma lo suyo aún no subido. Se revisa cada minuto.
const REGISTRO = 'admisiongo-registro.json';
const nueveDe = (t) => String(t || '').replace(/\D/g, '').slice(-9);
const deExterno = (x) => ({ id: x.id, f: x.fecha, c: x.canal, k: x.tipificacion ? 'tipificacion' : '', a: x.asunto || '', t: String(x.contenido || '').slice(0, 4000), tel: nueveDe(x.telefono), em: String(x.email || '').trim().toLowerCase(), n: x.nombre || '', o: x.origen || 'pc' });
async function sincronizarRegistro(tk, movilItems = null) {
  const s = await chrome.storage.local.get(['admisiongoRegistroPc', 'admisiongoRegistroExterno', 'admisiongoRegistroNube', 'admisiongoRegistroFirma']);
  let base = s.admisiongoRegistroNube;
  const id = await idArchivo(tk, REGISTRO, true);
  if (!base) { const d = await api(tk, `https://www.googleapis.com/drive/v3/files/${id}?alt=media`).catch(() => null); base = d?.items || []; }
  const porId = new Map(base.map((x) => [x.id, x]));
  for (const x of movilItems || []) if (x?.id && !porId.has(x.id)) porId.set(x.id, { ...deExterno(x), o: 'movil' });
  for (const x of s.admisiongoRegistroExterno || []) if (x?.id && !porId.has(x.id)) porId.set(x.id, deExterno(x));
  for (const x of s.admisiongoRegistroPc?.items || []) porId.set(x.id, { ...porId.get(x.id), ...x }); // AdmisionGo manda
  const items = [...porId.values()].filter((x) => x.f).sort((a, b) => String(b.f).localeCompare(String(a.f)));
  const firma = `${items.length}|${items[0]?.f || ''}|${items.reduce((n, x) => n + (x.t?.length || 0) + (x.a?.length || 0), 0)}`;
  await chrome.storage.local.set({ admisiongoRegistroNube: items });
  if (firma === s.admisiongoRegistroFirma) return { registro: items.length, subido: false };
  await api(tk, `https://www.googleapis.com/upload/drive/v3/files/${id}?uploadType=media`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fecha: Date.now(), pc: s.admisiongoRegistroPc?.fecha || 0, items }) });
  await chrome.storage.local.set({ admisiongoRegistroFirma: firma, admisiongoRegistroSubido: Date.now() });
  return { registro: items.length, subido: true };
}
// Cada minuto (aunque el celular no haya pedido nada): trae lo del celular y sube el registro si cambió.
let sincronizando = false;
async function sincroniaTotal() {
  const { admisiongoCelular: c = {} } = await chrome.storage.local.get('admisiongoCelular');
  if (!c.conectado || sincronizando) return;
  sincronizando = true;
  try { const tk = await token(false); if (await soyControlador(tk)) await sincronizarMovil(tk); } catch { /* se reintenta al minuto */ } finally { sincronizando = false; }
}
chrome.alarms?.onAlarm.addListener((a) => { if (a.name === 'st-ordenes') sincroniaTotal(); });
// Cambio en AdmisionGo o en lo que detecta la extensión → se sube a los 10 s (máximo una vez cada 20 s).
let tSinc = 0, ultSinc = 0;
chrome.storage.onChanged.addListener((c, area) => {
  if (area !== 'local' || !(c.admisiongoRegistroPc || c.admisiongoRegistroExterno || c.admisiongoRespaldoMovil)) return;
  clearTimeout(tSinc);
  tSinc = setTimeout(() => { if (Date.now() - ultSinc < 20000) return; ultSinc = Date.now(); subirCelular(false); }, 10000);
});

// ---------- Tipificación por tramos (Eduardo, 26-12-2026) ----------
// «Siempre es esencial tipificar», pero sin tipificar a cada mensaje de una conversación fluida. El día se
// divide en tres tramos (mañana hasta las 12:59, tarde hasta las 18:59, noche). Lo primero que hagas con un
// cliente en el tramo lo tipifica al tiro (Contactado + agenda + nota). Lo que sigue en ese tramo (tus respuestas
// y lo que te escribe) se junta y, cuando la conversación se calma 15 min o termina el tramo, queda como UNA
// nota-resumen en el CRM. Nada se pierde: si falla, se reintenta cada minuto.
const TRAMOS = 'admisiongoTramosCrm';
const h24 = (t = Date.now()) => new Date(t).toLocaleTimeString('es-CL', { hourCycle: 'h23', hour: '2-digit', minute: '2-digit' });
function tramoDe(t = Date.now()) {
  const d = new Date(t); const h = d.getHours();
  return `${d.toLocaleDateString('sv-SE')}|${h < 13 ? 'mañana' : h < 19 ? 'tarde' : 'noche'}`;
}
let filaTramos = Promise.resolve();
function conTramos(fn) { filaTramos = filaTramos.then(async () => { const { [TRAMOS]: e = {} } = await chrome.storage.local.get(TRAMOS); const r = await fn(e); await chrome.storage.local.set({ [TRAMOS]: e }); return r; }).catch(() => {}); return filaTramos; }
// opciones: yaTipificado (otro proceso ya lo tipifica y deja su nota), soloSiAbierto (mensajes del cliente:
// solo se suman si ya hay una conversación tuya abierta en el tramo).
export function registrarTramo(t9, nombre, titulo, texto, { yaTipificado = false, soloSiAbierto = false } = {}) {
  return conTramos(async (e) => {
    const tr = tramoDe();
    let s = e[t9];
    if (s && s.tramo !== tr && s.pendientes?.length) { e[`${t9}|${s.tramo}`] = { ...s, cerrar: true }; s = null; }
    if (!s || s.tramo !== tr) {
      if (soloSiAbierto) return;
      s = e[t9] = { tramo: tr, nombre, tipificado: false, pendientes: [], ultimo: Date.now(), intentos: 0 };
    }
    s.nombre = nombre || s.nombre; s.ultimo = Date.now();
    if (yaTipificado) { s.tipificado = true; return; }
    const item = { h: h24(), titulo, texto: String(texto || '').slice(0, 1500) };
    if (!s.tipificado) {
      const r = await alCrm('tipificar-movil', t9, { nombre: s.nombre, texto: `${titulo} desde AdmisionGo Móvil (${h24()}).\n\n${item.texto}` });
      if (!r?.error) { s.tipificado = true; registrarLog('celular', `${s.nombre || t9}: tipificado en el CRM (tramo ${tr.split('|')[1]})`); return; }
    }
    s.pendientes.push(item);
  });
}
function resumenTramo(s) {
  const [dia, parte] = s.tramo.split('|');
  const p = s.pendientes;
  return `Conversación por WhatsApp (AdmisionGo Móvil) · ${parte} del ${dia.split('-').reverse().join('-')}, ${p[0].h}–${p.at(-1).h}\n\n${p.map((x) => `[${x.h}] ${x.titulo}:\n${x.texto}`).join('\n\n')}`.slice(0, 6000);
}
async function cerrarTramos() {
  if (await enviosEnCurso()) return;
  const { [TRAMOS]: e0 = {} } = await chrome.storage.local.get(TRAMOS);
  const tr = tramoDe();
  const listos = Object.entries(e0).filter(([, s]) => s.pendientes?.length && (s.cerrar || s.tramo !== tr || Date.now() - s.ultimo > 15 * 60000));
  if (!listos.length) return;
  const [clave, s] = listos[0]; // de a uno: cada nota abre el lead en el CRM
  const t9 = clave.split('|')[0];
  const texto = resumenTramo(s);
  const r = await alCrm(s.tipificado ? 'nota-movil' : 'tipificar-movil', t9, { nombre: s.nombre || '', texto });
  await conTramos(async (e) => {
    const x = e[clave]; if (!x) return;
    if (r?.error) { x.intentos = (x.intentos || 0) + 1; if (x.intentos >= 30) registrarLog('celular', `${x.nombre || t9}: no pude dejar el resumen en el CRM tras 30 intentos; revísalo`); return; }
    const enviados = x.pendientes.length;
    x.pendientes = x.pendientes.slice(enviados); x.tipificado = true; x.intentos = 0;
    if (x.cerrar || x.tramo !== tr) delete e[clave];
    registrarLog('celular', `${x.nombre || t9}: resumen de ${enviados} mensaje(s) enviado al CRM`);
  });
}
chrome.alarms?.onAlarm.addListener((a) => { if (a.name === 'st-ordenes') cerrarTramos().catch(() => {}); });

// ---------- Barrido general automático (Eduardo, 26-12-2026) ----------
// Un botón (celular y AdmisionGo) lo activa: cada N minutos el PC, en segundo plano y solo leyendo, revisa
// WhatsApp Web (chats que cambiaron), el CRM (clientes trabajados del último día) y las bandejas Outbound y
// Meta. Todo entra al registro único → AdmisionGo y celular. No corre con masivo o envíos en curso.
const AUTO = 'admisiongoBarridoAuto';
async function barridoGeneral(motivo = 'automático') {
  if (await enviosEnCurso()) return { error: 'hay un masivo o un envío en curso: el barrido general espera' };
  const { [AUTO]: a = {} } = await chrome.storage.local.get(AUTO);
  const pasos = [];
  const w = await pedirBarrido({ completo: false, max: 80 }).catch((e) => ({ error: e.message }));
  pasos.push(`WhatsApp Web: ${w.error || 'leyendo'}`);
  const c = await alCrm('revision', '', { desde: Date.now() - 864e5 }).catch((e) => ({ error: e.message }));
  pasos.push(`CRM: ${c?.error || 'revisando'}`);
  await chrome.storage.local.set({ [AUTO]: { ...a, ultimo: Date.now(), bandejasEn: Date.now() + 8 * 60000, pasos } });
  registrarLog('celular', `barrido general ${motivo}: ${pasos.join(' · ')}`);
  return { ok: true, msg: `barrido general en curso (${pasos.join(' · ')}); bandejas en 8 min` };
}
chrome.alarms?.onAlarm.addListener(async (al) => {
  if (al.name !== 'st-ordenes') return;
  const { [AUTO]: a = {} } = await chrome.storage.local.get(AUTO);
  if (!a.activo) return;
  if (a.bandejasEn && Date.now() > a.bandejasEn && !(await enviosEnCurso())) {
    await chrome.storage.local.set({ [AUTO]: { ...a, bandejasEn: 0 } });
    await ejecutarOrden({ accion: 'bandejas-leer' }).catch(() => {});
    return;
  }
  const cada = Math.max(30, Number(a.cadaMin) || 60) * 60000;
  const h = new Date().getHours();
  if (h < 8 || h >= 22) return; // de noche no: el CRM y WhatsApp quedan quietos
  if (Date.now() - (a.ultimo || 0) >= cada) barridoGeneral().catch(() => {});
});
async function configurarBarridoAuto(o) {
  const { [AUTO]: a = {} } = await chrome.storage.local.get(AUTO);
  const n = { ...a, activo: o.activo !== false, cadaMin: Math.max(30, Number(o.cadaMin) || a.cadaMin || 60) };
  await chrome.storage.local.set({ [AUTO]: n });
  setTimeout(() => subirCelular(false), 3000);
  return { ok: true, msg: n.activo ? `barrido general cada ${n.cadaMin} min (8:00 a 22:00)` : 'barrido general automático apagado' };
}
// AdmisionGo del PC: botón en Inicio (platform.js → st-barrido-auto).
chrome.runtime.onMessage.addListener((m, _s, responder) => {
  if (m?.tipo !== 'st-barrido-auto') return false;
  (m.ahora ? barridoGeneral('pedido desde AdmisionGo') : m.leer ? chrome.storage.local.get(AUTO).then((x) => ({ ok: true, config: x[AUTO] || {} })) : configurarBarridoAuto(m)).then(responder).catch((e) => responder({ error: e.message }));
  return true;
});

// ---------- Recorrido de respuestas programado (Eduardo, 31-12-2026) ----------
// «Atención inteligente WhatsApp»: el PC recorre los chats y deja escritas las respuestas (nunca envía).
// Se lanza desde Inicio, desde el celular o solo, en el horario que elijas.
const RESP = 'admisiongoRespAuto';
async function lanzarRespuestas(origen = 'pc', o = {}) {
  if (await enviosEnCurso()) return { error: 'hay un masivo o un envío en curso: el recorrido de respuestas parte cuando termine' };
  let tab = await pestanaWsp();
  if (!tab) return { error: 'WhatsApp Web no está abierto en el PC' };
  if (tab.discarded) { await chrome.tabs.reload(tab.id).catch(() => {}); for (let i = 0; i < 40; i++) { await new Promise((r) => setTimeout(r, 1500)); if (await chrome.tabs.sendMessage(tab.id, { tipo: 'st-ping' }).then(() => true).catch(() => false)) break; } await new Promise((r) => setTimeout(r, 15000)); tab = await pestanaWsp(); }
  const { [RESP]: a = {} } = await chrome.storage.local.get(RESP);
  const r = await chrome.tabs.sendMessage(tab.id, { tipo: 'st-recorrido-respuestas', origen, max: Number(o.max || a.max) || 30, sinRespuestaDias: Number(o.sinRespuestaDias || a.sinRespuestaDias) || 2, dias: 30, soloEscribieron: Boolean(o.soloEscribieron ?? (origen === 'automático' ? a.soloEscribieron : false)), desdeAbajo: o.desdeAbajo, enviarSolo: Boolean(o.enviarSolo ?? ((origen === 'automático' ? a.soloEscribieron : o.soloEscribieron) ? a.enviarSolo : false)) }).catch((e) => ({ error: `WhatsApp Web no respondió (${e.message})` }));
  if (!r?.error) await chrome.storage.local.set({ [RESP]: { ...a, ultimo: Date.now() } });
  registrarLog('celular', `recorrido de respuestas (${origen}): ${r?.error || 'iniciado'}`);
  return r?.error ? r : { ok: true, msg: 'recorrido de respuestas iniciado en el PC: deja las respuestas escritas, sin enviar' };
}
async function detenerRespuestas() {
  const tab = await pestanaWsp();
  if (!tab) return { error: 'WhatsApp Web no está abierto en el PC' };
  return chrome.tabs.sendMessage(tab.id, { tipo: 'st-recorrido-respuestas-detener' }).catch((e) => ({ error: e.message }));
}
async function configurarRespuestas(o = {}) {
  const { [RESP]: a = {} } = await chrome.storage.local.get(RESP);
  const hora = (x, d) => (/^\d{1,2}:\d{2}$/.test(String(x || '')) ? x : d);
  const n = { ...a, ...(o.enviarSolo !== undefined ? { enviarSolo: Boolean(o.enviarSolo) } : {}), ...(o.soloEscribieron !== undefined ? { soloEscribieron: Boolean(o.soloEscribieron) } : {}), activo: o.activo !== false, desde: hora(o.desde, a.desde || '09:00'), hasta: hora(o.hasta, a.hasta || '21:00'), cadaMin: Math.max(60, Number(o.cadaMin) || a.cadaMin || 120), max: Math.min(60, Math.max(5, Number(o.max) || a.max || 30)), sinRespuestaDias: Math.max(1, Number(o.sinRespuestaDias) || a.sinRespuestaDias || 2) };
  await chrome.storage.local.set({ [RESP]: n });
  setTimeout(() => subirCelular(false), 3000);
  return { ok: true, config: n, msg: n.activo ? `atención inteligente cada ${Math.round(n.cadaMin / 60 * 10) / 10} h, de ${n.desde} a ${n.hasta}, hasta ${n.max} respuestas por vuelta` : 'atención inteligente automática apagada' };
}
chrome.alarms?.onAlarm.addListener(async (al) => {
  if (al.name !== 'st-ordenes') return;
  const { [RESP]: a = {} } = await chrome.storage.local.get(RESP);
  if (!a.activo) return;
  const min = (t) => { const [h, m] = String(t).split(':').map(Number); return h * 60 + m; };
  const d = new Date(); const ahora = d.getHours() * 60 + d.getMinutes();
  if (ahora < min(a.desde || '09:00') || ahora >= min(a.hasta || '21:00')) return;
  if (Date.now() - (a.ultimo || 0) < Math.max(60, Number(a.cadaMin) || 120) * 60000) return;
  const { admisiongoRecorridoResp: e } = await chrome.storage.local.get('admisiongoRecorridoResp');
  if (e?.estado === 'respondiendo' && Date.now() - (e.fecha || 0) < 10 * 60000) return;
  lanzarRespuestas('automático').catch(() => {});
});
// AdmisionGo del PC (platform.js → st-respuestas): leer, configurar, lanzar ahora o detener.
chrome.runtime.onMessage.addListener((m, _s, responder) => {
  if (m?.tipo !== 'st-respuestas') return false;
  const p = m.ahora ? lanzarRespuestas('pc', m) : m.detener ? detenerRespuestas() : m.leer ? chrome.storage.local.get([RESP, 'admisiongoRecorridoResp', 'admisiongoHistorialFlujos']).then((x) => ({ ok: true, config: x[RESP] || {}, estado: x.admisiongoRecorridoResp || null, historial: x.admisiongoHistorialFlujos || [] })) : configurarRespuestas(m);
  p.then(responder).catch((e) => responder({ error: e.message }));
  return true;
});
