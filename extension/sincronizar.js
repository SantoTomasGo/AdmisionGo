// Sincronización de la extensión entre navegadores (Eduardo, 30-12-2026: «absolutamente todo sincronizado
// siempre entre los navegadores, jamás borrar datos y de manera inteligente siempre unirlos»).
// Edge y Chrome guardan cada uno su chrome.storage. Cada 30 s se une lo de este navegador con un archivo común
// (Documentos\Santo Tomás\AdmisionGo Datos\extension-compartido.json) por el mismo conector local del registro
// compartido de la web. Reglas:
// - Nunca se borra un registro por unir: listas e historiales se suman.
// - Lo que salió de una cola en un navegador (enviado o tipificado) queda anotado como «hecho» con su hora, y
//   sale también de la cola del otro, para no repetir envíos. Si el cliente vuelve a entrar después, vuelve.
// - Un WhatsApp de la cola ya enviado por WhatsApp Web (en cualquier navegador) después de entrar a la cola no se
//   vuelve a mandar.
// - El contador de WhatsApp Web del día suma los dos navegadores, para respetar el tope diario.
// - Ajustes: gana el último que se cambió.
// No se sincroniza lo que solo vale en su navegador (masivo en curso, pestañas, avisos del momento).

export const ARCHIVO = 'extension';
const t9 = (t) => String(t ?? '').replace(/\D/g, '').slice(-9);
const num = (v) => (typeof v === 'number' ? v : Date.parse(v) || 0);
const hoyTxt = (ahora) => new Date(ahora).toLocaleDateString('sv-SE');
// Huella sin depender del orden de los campos (si no, dos navegadores se reescriben lo mismo cada vuelta).
const estable = (v) => (Array.isArray(v) ? v.map(estable) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, estable(v[k])])) : v);
export const huella = (v) => { const s = JSON.stringify(estable(v ?? null)); let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return `${s.length}:${h}`; };

// tipo: cola (lista por teléfono con «hechos»), mapa (por clave, gana el más nuevo), historial (se suma todo),
// objeto (gana el más nuevo por su fecha), ajuste (gana el último cambio), diario (contador sumado).
export const REGLAS = {
  admisiongoColaWsp: { tipo: 'cola' },
  admisiongoPorTipificar: { tipo: 'cola' },
  admisiongoNoContactar: { tipo: 'mapa' },
  admisiongoTrabajados: { tipo: 'mapa' },
  admisiongoClasifChats: { tipo: 'mapa' }, // «Trabajar mañana» / «No trabajar» (31-12-2026)
  admisiongoConversaciones: { tipo: 'mapa' },
  admisiongoBandejas: { tipo: 'mapa' },
  admisiongoBandejasRespaldo: { tipo: 'mapa' },
  admisiongoTramosCrm: { tipo: 'mapa' },
  admisiongoEnviosExt: { tipo: 'historial', id: (x) => `${x.tel}|${x.medio}|${x.fecha}`, max: 3000 },
  admisiongoRegistroExterno: { tipo: 'historial', id: (x) => x.id || `${x.fecha}|${x.telefono}|${x.asunto || ''}`, max: 1500 },
  admisiongoOrdenesHechas: { tipo: 'historial', id: (x) => (typeof x === 'object' ? x?.id ?? JSON.stringify(x) : String(x)), max: 200 },
  admisiongoRespuestasWsp: { tipo: 'objeto' },
  admisiongoRespuestasCrm: { tipo: 'objeto' },
  admisiongoRitmo: { tipo: 'objeto', primeroDelDia: true },
  admisiongoWspDiario: { tipo: 'diario' },
  admisiongoRecorridoConfig: { tipo: 'ajuste' },
  admisiongoCapsula: { tipo: 'ajuste' },
  admisiongoRelojChico: { tipo: 'ajuste' },
  admisiongoTipificarAuto: { tipo: 'ajuste' },
  admisiongoAlertaWsp: { tipo: 'ajuste' },
  admisiongoFlotante: { tipo: 'ajuste' },
  admisiongoListaPlantillas: { tipo: 'ajuste' },
  admisiongoVistaMensajes: { tipo: 'ajuste' },
};
export const CLAVES = Object.keys(REGLAS);
// Lo que se recuerda de cada cola o mapa para saber, en la vuelta siguiente, qué salió en este navegador.
export const idsDe = (clave, v) => (REGLAS[clave]?.tipo === 'cola' ? (Array.isArray(v) ? v : []).map((x) => t9(x?.telefono)) : REGLAS[clave]?.tipo === 'mapa' ? Object.keys(v && typeof v === 'object' ? v : {}) : undefined);
// El contenido del archivo sin la hora ni quién lo escribió: para no reescribirlo si nada cambió.
export const contenido = (a = {}) => { const { actualizado, por, ...resto } = a; return huella(resto); };

// Fecha de un valor de mapa: número, texto de fecha u objeto con fecha.
const fechaDe = (v) => (v && typeof v === 'object' ? num(v.fecha ?? v.desde ?? v.ultimo ?? 0) : num(v));
const masNuevo = (a, b) => (b === undefined ? a : a === undefined ? b : fechaDe(b) > fechaDe(a) ? b : a);

function unirCola(clave, loc = [], arc = [], hechos = {}, memo = {}, ahora, datos) {
  const porTel = new Map();
  for (const x of [...(Array.isArray(arc) ? arc : []), ...(Array.isArray(loc) ? loc : [])]) {
    const k = t9(x?.telefono); if (k.length !== 9) continue;
    const y = porTel.get(k);
    if (!y) { porTel.set(k, x); continue; }
    const [viejo, nuevo] = num(x.fecha) >= num(y.fecha) ? [y, x] : [x, y];
    const m = { ...viejo, ...nuevo };
    if ('intentos' in viejo || 'intentos' in nuevo) m.intentos = Math.max(viejo.intentos || 0, nuevo.intentos || 0);
    porTel.set(k, m);
  }
  // Salió de la cola de este navegador desde la última vuelta: queda «hecho» a esta hora.
  const ahoraLoc = new Set((Array.isArray(loc) ? loc : []).map((x) => t9(x?.telefono)));
  for (const k of memo.vistos?.[clave] || []) if (!ahoraLoc.has(k)) hechos[k] = Math.max(hechos[k] || 0, ahora);
  // WhatsApp Web enviado (en cualquier navegador) después de entrar a la cola.
  const enviado = {};
  if (clave === 'admisiongoColaWsp') for (const e of datos.admisiongoEnviosExt || []) if (e?.medio === 'whatsapp') enviado[t9(e.tel)] = Math.max(enviado[t9(e.tel)] || 0, num(e.fecha));
  const fuera = (k, x) => (hechos[k] || 0) > num(x.fecha) || (enviado[k] || 0) > num(x.fecha);
  const lista = [...porTel].filter(([k, x]) => !fuera(k, x)).map(([, x]) => x).sort((a, b) => num(a.fecha) - num(b.fecha));
  return lista;
}

function unirMapa(clave, loc, arc, hechos, memo, ahora) {
  const l = loc && typeof loc === 'object' && !Array.isArray(loc) ? loc : {};
  const a = arc && typeof arc === 'object' && !Array.isArray(arc) ? arc : {};
  for (const k of memo.vistos?.[clave] || []) if (!(k in l)) hechos[k] = Math.max(hechos[k] || 0, ahora);
  const r = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(l)])) {
    const v = masNuevo(a[k], l[k]);
    // Quitado a mano en un navegador (ej.: un «no contactar» corregido): se respeta si fue después del dato.
    if ((hechos[k] || 0) > fechaDe(v)) continue;
    r[k] = v;
  }
  return r;
}

function unirHistorial(regla, loc = [], arc = []) {
  const vistos = new Map();
  for (const x of [...(Array.isArray(arc) ? arc : []), ...(Array.isArray(loc) ? loc : [])]) { const id = regla.id(x); if (!vistos.has(id)) vistos.set(id, x); }
  return [...vistos.values()].sort((a, b) => num(a?.fecha ?? a?.t) - num(b?.fecha ?? b?.t));
}

/**
 * Une este navegador con el archivo común.
 * local: valores de chrome.storage · archivo: { datos, hechos, ajustes, diario } · memo: lo recordado de la vuelta anterior.
 * Devuelve { poner (cambios para chrome.storage), archivo (nuevo contenido), memo }.
 */
export function unir(local = {}, archivo = {}, memo = {}, nav = 'chrome', ahora = Date.now()) {
  const datosA = archivo.datos || {}; const hechosA = archivo.hechos || {}; const ajustesA = archivo.ajustes || {};
  const datos = {}; const hechos = {}; const ajustes = {}; const poner = {};
  const nuevoMemo = { vistos: {}, ajustes: {}, diario: {} };
  // Historiales primero: la cola usa los envíos ya unidos.
  const orden = [...CLAVES].sort((x, y) => (REGLAS[x].tipo === 'historial' ? -1 : 0) - (REGLAS[y].tipo === 'historial' ? -1 : 0));
  for (const clave of orden) {
    const regla = REGLAS[clave]; const loc = local[clave]; const arc = datosA[clave];
    let valor;
    if (regla.tipo === 'cola' || regla.tipo === 'mapa') {
      const h = { ...(hechosA[clave] || {}) };
      valor = regla.tipo === 'cola' ? unirCola(clave, loc, arc, h, memo, ahora, datos) : unirMapa(clave, loc, arc, h, memo, ahora);
      hechos[clave] = h;
      nuevoMemo.vistos[clave] = idsDe(clave, valor);
    } else if (regla.tipo === 'historial') {
      const todo = unirHistorial(regla, loc, arc);
      datos[clave] = todo; // el archivo guarda todo el historial
      valor = todo.slice(-regla.max);
      if (huella(valor) !== huella(loc ?? [])) poner[clave] = valor;
      continue;
    } else if (regla.tipo === 'objeto') {
      if (regla.primeroDelDia && loc?.fecha && arc?.fecha && loc.fecha === arc.fecha) valor = arc;
      else valor = loc == null ? arc : arc == null ? loc : num(arc.fecha) > num(loc.fecha) || (typeof arc.fecha === 'string' && arc.fecha > loc.fecha) ? arc : loc;
    } else if (regla.tipo === 'ajuste') {
      const hl = huella(loc); const a = ajustesA[clave];
      // Primera vuelta de este navegador: si el archivo ya tiene el ajuste, se toma el del archivo.
      const cambioAqui = loc !== undefined && (memo.ajustes?.[clave] === undefined ? !a : hl !== memo.ajustes[clave]);
      const vacio = (v) => v === undefined || v === null || v === '';
      if (cambioAqui || !a) { valor = loc; ajustes[clave] = { t: cambioAqui ? ahora : (a?.t || 0) }; }
      else if (memo.ajustes?.[clave] === undefined && loc && typeof loc === 'object' && !Array.isArray(loc) && datosA[clave] && typeof datosA[clave] === 'object') {
        // Primera vuelta: se toma el del archivo, completando con lo de aquí lo que allá está vacío (ej.: la plantilla elegida).
        valor = { ...datosA[clave] }; let suma = false;
        for (const [k, v] of Object.entries(loc)) if (vacio(valor[k]) && !vacio(v)) { valor[k] = v; suma = true; }
        ajustes[clave] = { t: suma ? ahora : a.t };
      } else { valor = datosA[clave]; ajustes[clave] = { t: a.t }; }
      if (valor !== undefined) datos[clave] = valor;
      nuevoMemo.ajustes[clave] = huella(valor);
      if (valor !== undefined && huella(valor) !== hl) poner[clave] = valor;
      continue;
    } else if (regla.tipo === 'diario') {
      const hoy = hoyTxt(ahora); const diario = { ...(archivo.diario || {}) };
      const l = loc?.fecha === hoy ? loc : null;
      const otrosAntes = memo.diario?.fecha === hoy ? memo.diario.otros || 0 : 0;
      const propio = Math.max(0, (l?.n || 0) - otrosAntes, diario[nav]?.fecha === hoy ? diario[nav].n || 0 : 0);
      diario[nav] = { fecha: hoy, n: propio, ultimo: Math.max(l?.ultimo || 0, diario[nav]?.fecha === hoy ? diario[nav].ultimo || 0 : 0) };
      let otros = 0; let ultimo = diario[nav].ultimo;
      for (const [k, d] of Object.entries(diario)) if (k !== nav && d?.fecha === hoy) { otros += d.n || 0; ultimo = Math.max(ultimo, d.ultimo || 0); }
      archivo = { ...archivo, diario };
      nuevoMemo.diario = { fecha: hoy, otros };
      valor = { ...(l || {}), fecha: hoy, n: propio + otros, ultimo };
      if (l || otros) { if (huella(valor) !== huella(loc)) poner[clave] = valor; }
      continue;
    }
    if (valor !== undefined) datos[clave] = valor;
    if (valor !== undefined && huella(valor) !== huella(loc)) poner[clave] = valor;
  }
  for (const [clave, h] of Object.entries(hechos)) if (!Object.keys(h).length) delete hechos[clave];
  const nuevoArchivo = { version: 1, actualizado: ahora, por: nav, datos, hechos, ajustes, diario: archivo.diario || {}, logs: archivo.logs || {} };
  return { poner, archivo: nuevoArchivo, memo: nuevoMemo };
}

// Registro de actividad de cada navegador: se guarda completo en el archivo (cada uno en su sección) sin mezclarlo
// con el registro local del otro.
export function unirLogs(logs = {}, nav, propio = []) {
  const antes = Array.isArray(logs[nav]) ? logs[nav] : [];
  const visto = new Set(antes.map((e) => `${e.t}|${e.stage}|${e.detail}`));
  const suma = [...antes, ...propio.filter((e) => !visto.has(`${e.t}|${e.stage}|${e.detail}`))].sort((a, b) => a.t - b.t).slice(-3000);
  return { ...logs, [nav]: suma };
}

// ---------- Vuelta en el service worker ----------
const MEMO = 'admisiongoSyncMemo';
const ESTADO = 'admisiongoSyncEstado';
export const navegador = () => (/Edg\//.test(globalThis.navigator?.userAgent || '') ? 'edge' : /OPR\//.test(globalThis.navigator?.userAgent || '') ? 'opera' : 'chrome');

// Una sola conexión con el conector por vuelta (cada mensaje suelto abriría otro proceso).
function conectar() {
  const port = chrome.runtime.connectNative('cl.admisionst.registro');
  const espera = []; let caido = null;
  port.onMessage.addListener((r) => espera.shift()?.(r));
  port.onDisconnect.addListener(() => { caido = chrome.runtime.lastError?.message || 'el conector se cerró'; while (espera.length) espera.shift()({ ok: false, sinConector: true, motivo: caido }); });
  const pedir = (pedido, ms = 60000) => new Promise((listo) => {
    if (caido) return listo({ ok: false, sinConector: true, motivo: caido });
    const t = setTimeout(() => listo({ ok: false, motivo: 'el conector no respondió' }), ms);
    espera.push((r) => { clearTimeout(t); listo(r); });
    port.postMessage({ ...pedido, archivo: ARCHIVO });
  });
  return { pedir, cerrar: () => { try { port.disconnect(); } catch { /* ya cerrado */ } } };
}

async function leerArchivo(pedir) {
  let texto = ''; let desde = 0; let rev = null;
  for (let v = 0; v < 400; v++) {
    const r = await pedir({ op: 'leer', desde });
    if (!r.ok) throw new Error(r.motivo || 'no se pudo leer');
    if (rev === null) rev = r.rev; else if (r.rev !== rev) { texto = ''; desde = 0; rev = r.rev; continue; }
    texto += r.parte || ''; desde += (r.parte || '').length;
    if (r.fin) return { texto, rev };
  }
  throw new Error('archivo demasiado grande');
}

let corriendo = false;
// 30-12-2026 (Eduardo: «la navegación se puso pesada»): cada vuelta abría el conector de Windows (PowerShell) y,
// como el log cambia siempre, leía y escribía el archivo completo. Ahora el log no cuenta como cambio y, si nada
// cambió aquí, solo se consulta el archivo cada 3 minutos (para traer lo del otro navegador).
const CADA_REVISION = 3 * 60000;
export async function sincronizarAhora(forzar = false) {
  if (corriendo) return null;
  corriendo = true;
  const nav = navegador();
  let con = null;
  try {
    const s = await chrome.storage.local.get([...CLAVES, MEMO, 'admisiongoLog']);
    const memo = s[MEMO] || {};
    const hLocal = huella(CLAVES.map((k) => s[k]));
    if (!forzar && hLocal === memo.local && Date.now() - (memo.revisado || 0) < CADA_REVISION) return { ok: true, cambios: [], sinRevisar: true };
    con = conectar();
    const info = await con.pedir({ op: 'info' });
    if (!info.ok) throw new Error(info.sinConector ? 'falta el conector: ejecuta el instalador oficial' : info.motivo);
    // Un conector antiguo no conoce el archivo de la extensión y respondería con el de la web: nunca se toca ese.
    if (!/extension-compartido\.json$/i.test(String(info.archivo || ''))) throw new Error('el conector es antiguo: se actualiza solo con el actualizador');
    if (info.rev && info.rev === memo.rev && hLocal === memo.local) { await chrome.storage.local.set({ [MEMO]: { ...memo, revisado: Date.now() }, [ESTADO]: { ok: true, fecha: Date.now(), nav, cambios: [] } }); return { ok: true, cambios: [] }; }
    for (let intento = 0; intento < 3; intento++) {
      const { texto, rev } = await leerArchivo(con.pedir);
      if (texto && !texto.trim().startsWith('{')) throw new Error('el archivo común no es válido: no lo toco');
      const archivo = texto ? JSON.parse(texto) : {};
      if (archivo.version > 1) throw new Error('el otro navegador tiene una extensión más nueva: actualiza esta');
      const r = unir(s, archivo, memo, nav, Date.now());
      r.archivo.logs = unirLogs(r.archivo.logs, nav, s.admisiongoLog || []);
      let revFinal = rev;
      if (!texto || contenido(r.archivo) !== contenido(archivo)) {
        const w = await con.pedir({ op: 'escribir', rev: rev || '', texto: JSON.stringify(r.archivo) });
        if (w.conflicto) continue; // el otro navegador escribió recién: se vuelve a unir sobre lo nuevo
        if (!w.ok) throw new Error(w.motivo || 'no se pudo escribir');
        revFinal = w.rev;
      }
      // Si el masivo cambió una clave durante la unión, esa clave se une en la próxima vuelta (no se pisa).
      const ahora = await chrome.storage.local.get(Object.keys(r.poner));
      const poner = {}; const memoNuevo = { ...r.memo, vistos: { ...r.memo.vistos } };
      for (const [k, v] of Object.entries(r.poner)) {
        if (huella(ahora[k]) === huella(s[k])) poner[k] = v;
        else if (idsDe(k, ahora[k])) memoNuevo.vistos[k] = idsDe(k, ahora[k]);
      }
      const final = { ...s, ...poner };
      memoNuevo.rev = revFinal; memoNuevo.revisado = Date.now();
      memoNuevo.local = Object.keys(poner).length === Object.keys(r.poner).length ? huella(CLAVES.map((k) => final[k])) : '';
      await chrome.storage.local.set({ ...poner, [MEMO]: memoNuevo, [ESTADO]: { ok: true, fecha: Date.now(), nav, cambios: Object.keys(poner) } });
      return { ok: true, cambios: Object.keys(poner) };
    }
    throw new Error('el otro navegador está escribiendo; reintento en la próxima vuelta');
  } catch (e) {
    await chrome.storage.local.set({ [ESTADO]: { ok: false, fecha: Date.now(), nav, motivo: e.message } }).catch(() => {});
    return { ok: false, motivo: e.message };
  } finally { con?.cerrar(); corriendo = false; }
}

export function iniciarSincronizacion() {
  // 30-12-2026: sincronización solo a mano (botón «⟳ Sincronizar navegadores» de AdmisionGo). Se apaga la alarma.
  chrome.alarms?.clear('st-sincronizar');
  if (globalThis.__stSyncManual !== false) return;
  chrome.alarms?.create('st-sincronizar', { periodInMinutes: 1 });
  chrome.alarms?.onAlarm.addListener((a) => { if (a.name === 'st-sincronizar') sincronizarAhora(); });
  // Un cambio de verdad aquí (envío, tipificación, baja) se comparte a los pocos segundos, sin esperar la vuelta.
  let espera = null;
  chrome.storage.onChanged?.addListener((c, area) => {
    if (area !== 'local' || !CLAVES.some((k) => k in c)) return;
    clearTimeout(espera); espera = setTimeout(() => sincronizarAhora(), 8000);
  });
  setTimeout(sincronizarAhora, 3000);
}
