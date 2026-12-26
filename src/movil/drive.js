// AdmisionGo Móvil: acceso al Drive privado del ejecutivo (carpeta oculta de la app, appDataFolder).
// La extensión del PC sube ahí el resumen del masivo y la copia de clientes; el celular deja ahí lo que
// registra para que el PC lo anote en AdmisionGo. Usa el mismo ID de cliente de Google que /celular/.
const ALCANCE = 'https://www.googleapis.com/auth/drive.appdata';
const BASE = 'https://www.googleapis.com/drive/v3/files';

let cliente = null;
let token = sessionStorage.getItem('mv-tk') || '';
let vence = Number(sessionStorage.getItem('mv-tkv') || 0);
const ids = {};

async function prepararCliente() {
  if (cliente) return cliente;
  const cfg = await fetch(`../celular/config.json?t=${Date.now()}`, { cache: 'no-store' }).then((r) => r.json());
  for (let i = 0; i < 50 && !window.google?.accounts?.oauth2; i++) await new Promise((r) => setTimeout(r, 200));
  if (!window.google?.accounts?.oauth2) throw new Error('Google no cargó. Revisa la conexión y vuelve a intentar.');
  cliente = window.google.accounts.oauth2.initTokenClient({ client_id: cfg.clientId, scope: ALCANCE, callback: () => {} });
  return cliente;
}

export const conectadoAntes = () => localStorage.getItem('mv-conectado') === '1';
export const tieneToken = () => Boolean(token && vence > Date.now() + 30000);

// interactivo=true solo cuando el ejecutivo presiona «Conectar con Google».
export async function conectar(interactivo) {
  const c = await prepararCliente();
  return new Promise((resolve, reject) => {
    c.callback = (r) => {
      if (r.error || !r.access_token) { reject(new Error(r.error || 'Google no entregó acceso')); return; }
      token = r.access_token; vence = Date.now() + (r.expires_in || 3600) * 1000;
      sessionStorage.setItem('mv-tk', token); sessionStorage.setItem('mv-tkv', String(vence)); localStorage.setItem('mv-conectado', '1');
      resolve(true);
    };
    c.error_callback = (e) => reject(new Error(e?.type || 'No se pudo conectar'));
    c.requestAccessToken({ prompt: interactivo ? 'consent' : '' });
  });
}

async function api(url, op = {}) {
  if (!tieneToken()) await conectar(false);
  const r = await fetch(url, { ...op, headers: { Authorization: `Bearer ${token}`, ...(op.headers || {}) } });
  if (r.status === 401) { token = ''; sessionStorage.removeItem('mv-tk'); throw new Error('Sesión de Google vencida: vuelve a conectar.'); }
  if (!r.ok) throw new Error(`Drive ${r.status}`);
  return r.json();
}

async function idDe(nombre, crear = false) {
  if (ids[nombre]) return ids[nombre];
  const l = await api(`${BASE}?spaces=appDataFolder&q=${encodeURIComponent(`name='${nombre}'`)}&fields=files(id)`);
  let id = l.files?.[0]?.id || '';
  if (!id && crear) id = (await api(`${BASE}?fields=id`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: nombre, parents: ['appDataFolder'] }) })).id;
  if (id) ids[nombre] = id;
  return id;
}

// Lee un JSON del Drive privado (null si todavía no existe). Primero pregunta la versión del archivo (pocos
// bytes) y solo lo descarga si cambió: así el celular puede revisar cada minuto sin gastar datos.
const cache = {};
export async function leer(nombre) {
  const id = await idDe(nombre);
  if (!id) return null;
  const v = (await api(`${BASE}/${id}?fields=version,modifiedTime`))?.version;
  if (v && cache[nombre]?.v === v) return cache[nombre].datos;
  const datos = await api(`${BASE}/${id}?alt=media`);
  cache[nombre] = { v, datos };
  return datos;
}

export async function escribir(nombre, datos) {
  const id = await idDe(nombre, true);
  await api(`https://www.googleapis.com/upload/drive/v3/files/${id}?uploadType=media`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(datos) });
}
