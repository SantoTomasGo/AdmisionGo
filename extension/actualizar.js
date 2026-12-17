// Pide la actualización al actualizador de Windows (enlace admisionst://) y activa la versión nueva
// apenas llega a la carpeta. Si este PC no tiene el actualizador, muestra la página de instalación.
import { PLATAFORMA } from './lib/plataforma.js';
const $ = (id) => document.getElementById(id);
const usada = chrome.runtime.getManifest().version;
$('instalar').href = `${PLATAFORMA}ext/`;
setTimeout(() => { location.href = 'admisionst://actualizar'; }, 300);
const inicio = Date.now();
async function revisar() {
  try {
    const m = await fetch(chrome.runtime.getURL('manifest.json') + '?v=' + Date.now(), { cache: 'no-store' }).then((r) => r.json());
    if (m.version && m.version !== usada) {
      $('giro').classList.add('ok');
      $('estado').textContent = `Versión ${m.version} lista`;
      $('detalle').textContent = 'Activándola… esta pestaña se cierra sola.';
      setTimeout(() => chrome.runtime.sendMessage({ tipo: 'st-activar' }), 800);
      return;
    }
  } catch { /* reintenta */ }
  const seg = (Date.now() - inicio) / 1000;
  if (seg > 12) { $('nota').hidden = false; $('instalar').hidden = false; }
  if (seg < 600) setTimeout(revisar, 2000);
}
setTimeout(revisar, 2000);
