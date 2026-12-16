// Cliente mínimo de Supabase (Auth + REST) sin dependencias, para la extensión.
import { leerConfig } from './config.js';

async function sesion() {
  const { sesion } = await chrome.storage.local.get('sesion');
  return sesion ?? null;
}
const guardarSesion = (s) => chrome.storage.local.set({ sesion: s });
export const cerrarSesion = () => chrome.storage.local.remove('sesion');

async function auth(path, body) {
  const { supabaseUrl, supabaseAnon } = await leerConfig();
  const r = await fetch(`${supabaseUrl}/auth/v1/${path}`, { method: 'POST', headers: { apikey: supabaseAnon, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.msg || j.error_description || j.message || `Error ${r.status}`);
  return j;
}

export const enviarCodigo = (email) => auth('otp', { email, create_user: false });
export async function verificarCodigo(email, token) {
  const s = await auth('verify', { email, token, type: 'email' });
  await guardarSesion({ access_token: s.access_token, refresh_token: s.refresh_token, expira: Date.now() + s.expires_in * 1000, email });
}

async function token() {
  let s = await sesion();
  if (!s) return null;
  if (Date.now() > s.expira - 60000) {
    const n = await auth('token?grant_type=refresh_token', { refresh_token: s.refresh_token });
    s = { ...s, access_token: n.access_token, refresh_token: n.refresh_token, expira: Date.now() + n.expires_in * 1000 };
    await guardarSesion(s);
  }
  return s.access_token;
}

export async function usuario() { return (await sesion())?.email ?? null; }

export async function rest(path, { method = 'GET', body, prefer } = {}) {
  const { supabaseUrl, supabaseAnon } = await leerConfig();
  const t = await token();
  if (!t) throw new Error('Inicia sesión');
  const r = await fetch(`${supabaseUrl}/rest/v1/${path}`, {
    method,
    headers: { apikey: supabaseAnon, Authorization: `Bearer ${t}`, 'Content-Type': 'application/json', ...(prefer ? { Prefer: prefer } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const j = r.status === 204 ? null : await r.json().catch(() => null);
  if (!r.ok) throw new Error(j?.message || `Error ${r.status}`);
  return j;
}
