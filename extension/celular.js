// AdmisionGo en el celular (23-12-2026, autorizado por Eduardo): cada 10 min la extensión arma un resumen
// (masivo, cola de WhatsApp, por tipificar, bajas y bandejas) y lo guarda en el Google Drive del ejecutivo,
// en la carpeta privada de la app (appDataFolder: no aparece en su Drive ni la ve nadie más).
// La app https://santotomasgo.github.io/AdmisionGo/celular/ lo lee con la misma cuenta. Nada pasa por GitHub.
const CONFIG = 'https://santotomasgo.github.io/AdmisionGo/celular/config.json';
const ARCHIVO = 'admisiongo-celular.json';
const ALCANCE = 'https://www.googleapis.com/auth/drive.appdata';

async function clientId() {
  const r = await fetch(`${CONFIG}?t=${Date.now()}`, { cache: 'no-store' }).catch(() => null);
  const j = r?.ok ? await r.json().catch(() => ({})) : {};
  return j.clientId || '';
}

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
  u.search = new URLSearchParams({ client_id: id, response_type: 'token', redirect_uri: chrome.identity.getRedirectURL(), scope: ALCANCE, ...(c.cuenta ? { login_hint: c.cuenta } : {}), ...(interactivo ? { prompt: 'consent' } : { prompt: 'none' }) });
  const vuelta = await chrome.identity.launchWebAuthFlow({ url: u.href, interactive: !!interactivo });
  const p = new URLSearchParams(new URL(vuelta).hash.slice(1));
  if (!p.get('access_token')) throw new Error(p.get('error') || 'Google no entregó acceso');
  const nuevo = { ...c, token: p.get('access_token'), vence: Date.now() + Number(p.get('expires_in') || 3600) * 1000, conectado: true };
  await chrome.storage.local.set({ admisiongoCelular: nuevo });
  return nuevo.token;
}

const corto = (t, n = 220) => String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
async function armarResumen() {
  const s = await chrome.storage.local.get(['admisiongoLog', 'admisiongoRecorriendo', 'admisiongoColaWsp', 'admisiongoPorTipificar', 'admisiongoNoContactar', 'admisiongoWspDiario', 'admisiongoBandejas']);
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
    fecha: Date.now(), recorriendo: !!s.admisiongoRecorriendo, log,
    cola: lista(s.admisiongoColaWsp).map((x) => ({ nombre: x.nombre || x.envio?.nombre || '', telefono: x.telefono || x.envio?.telefono || '', desde: x.fecha || x.desde || 0 })),
    porTipificar: lista(s.admisiongoPorTipificar).map((x) => ({ nombre: x.nombre || '', telefono: x.telefono || '', fecha: x.fecha || 0 })),
    bajas: lista(s.admisiongoNoContactar).length,
    wspHoy: s.admisiongoWspDiario?.fecha === new Date().toLocaleDateString('sv-SE') ? s.admisiongoWspDiario.n || 0 : 0,
    bandejas,
  };
}

async function api(tk, url, op = {}) {
  const r = await fetch(url, { ...op, headers: { Authorization: `Bearer ${tk}`, ...(op.headers || {}) } });
  if (!r.ok) throw new Error(`Drive ${r.status}`);
  return r.json();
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
    const cuerpo = JSON.stringify(await armarResumen());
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
    const { admisiongoCelular: c2 = {} } = await chrome.storage.local.get('admisiongoCelular');
    await chrome.storage.local.set({ admisiongoCelular: { ...c2, archivo: id, ultimo: Date.now(), error: '' } });
    return { ok: true };
  } catch (e) {
    const { admisiongoCelular: c2 = {} } = await chrome.storage.local.get('admisiongoCelular');
    const sinPermiso = /interaction_required|login_required|consent_required|did not approve|401/.test(e.message);
    await chrome.storage.local.set({ admisiongoCelular: { ...c2, error: e.message, ...(e.message.includes('401') ? { token: '' } : {}), ...(sinPermiso && !interactivo ? { reconectar: true } : {}) } });
    return { error: e.message };
  }
}

chrome.alarms?.create('st-celular', { periodInMinutes: 10, delayInMinutes: 1 });
chrome.alarms?.onAlarm.addListener((a) => { if (a.name === 'st-celular') subirCelular(false); });
chrome.runtime.onMessage.addListener((m, _s, respond) => {
  if (m?.tipo !== 'st-celular-conectar') return false;
  (async () => {
    if (m.cuenta) {
      const { admisiongoCelular: c = {} } = await chrome.storage.local.get('admisiongoCelular');
      await chrome.storage.local.set({ admisiongoCelular: { ...c, cuenta: String(m.cuenta).trim(), intento: Date.now() } });
      const r = await subirCelular(false, true);
      if (r.ok || m.soloSilencio) return r;
    }
    return subirCelular(true);
  })().then(respond);
  return true;
});
