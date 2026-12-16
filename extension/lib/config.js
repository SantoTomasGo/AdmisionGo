// Configuración guardada en el navegador (sincronizada entre equipos con chrome.storage.sync).
// Solo datos públicos: URL de la plataforma, URL de Supabase y clave anon (pública por diseño).
export async function leerConfig() {
  const c = await chrome.storage.sync.get(['plataformaUrl', 'supabaseUrl', 'supabaseAnon']);
  return { plataformaUrl: (c.plataformaUrl ?? '').replace(/\/$/, ''), supabaseUrl: (c.supabaseUrl ?? '').replace(/\/$/, ''), supabaseAnon: c.supabaseAnon ?? '' };
}
export const guardarConfig = (c) => chrome.storage.sync.set(c);
