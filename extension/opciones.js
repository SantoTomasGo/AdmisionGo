import { leerConfig, guardarConfig } from './lib/config.js';
const ids = ['plataformaUrl', 'supabaseUrl', 'supabaseAnon'];
const c = await leerConfig();
for (const k of ids) document.getElementById(k).value = c[k] ?? '';
document.getElementById('guardar').onclick = async () => {
  const n = Object.fromEntries(ids.map((k) => [k, document.getElementById(k).value.trim()]));
  const msg = document.getElementById('msg');
  try {
    const origen = new URL(n.supabaseUrl).origin + '/*';
    const ok = await chrome.permissions.request({ origins: [origen] });
    if (!ok) { msg.textContent = 'Sin el permiso la extensión no puede consultar la base.'; return; }
    await guardarConfig(n);
    msg.textContent = 'Guardado.';
  } catch (e) { msg.textContent = `Revisa las URL: ${e.message}`; }
};
