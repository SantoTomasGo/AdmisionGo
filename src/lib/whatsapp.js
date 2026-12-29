// Envío a WhatsApp desde la plataforma.
// Con la extensión instalada: abre el chat en la pestaña de WhatsApp Web ya abierta (sin recargar
// ni abrir pestañas nuevas) y deja el mensaje escrito. Sin extensión: solo copia el mensaje (nunca abre enlaces).
import { copiarTexto } from './portapapeles.js';
import { telefonoWhatsApp } from './formato.js';

export const hayExtension = () => Boolean(document.documentElement.dataset.admisionExt);

// imagen: { datos (base64), tipo, nombre } de la ficha de la carrera, o null para enviar solo texto.
export async function enviarWhatsApp(telefono, texto, imagen = null, documento = null) {
  const numero = telefonoWhatsApp(telefono);
  await copiarTexto(texto); // respaldo: si algo falla, basta Ctrl+V
  if (!numero) return { ok: false, motivo: 'Mensaje copiado. Falta un teléfono válido para abrir el chat.' };
  if (!hayExtension()) {
    // Nunca se abre un enlace de WhatsApp ni una pestaña nueva: sin la extensión solo se copia.
    return { ok: false, sinExtension: true, motivo: 'Mensaje copiado. Para que se escriba solo en tu WhatsApp Web, instala la extensión (barra superior: Instalar extensión).' };
  }
  const id = Math.random().toString(36).slice(2);
  return new Promise((ok) => {
    const t = setTimeout(() => { removeEventListener('message', fn); ok({ ok: false, motivo: 'WhatsApp no respondió. El mensaje está copiado: pégalo con Ctrl+V.' }); }, 150000);
    function fn(e) {
      if (e.source !== window || e.data?.fuente !== 'admision-st-ext' || e.data.id !== id) return;
      clearTimeout(t); removeEventListener('message', fn);
      ok(e.data.ok ? { ok: true, motivo: e.data.motivo ?? 'Chat abierto con el mensaje listo: revisa y presiona Enter.' } : { ok: false, motivo: `${String(e.data.motivo ?? 'No se pudo abrir el chat').replace(/\.$/, '')}. El mensaje está copiado.` });
    }
    addEventListener('message', fn);
    window.postMessage({ fuente: 'admision-st', tipo: 'whatsapp', id, telefono: numero, texto, imagen, documento }, '*');
  });
}

// Abre la conversación del cliente en WhatsApp Web sin escribir ni borrar nada (Eduardo, 28-12-2026).
export function verConversacionWsp(telefono) {
  const numero = telefonoWhatsApp(telefono);
  if (!numero) return Promise.resolve({ ok: false, motivo: 'Falta un teléfono válido.' });
  if (!hayExtension()) return Promise.resolve({ ok: false, motivo: 'Necesitas la extensión para abrir WhatsApp Web.' });
  const id = Math.random().toString(36).slice(2);
  return new Promise((ok) => {
    const t = setTimeout(() => { removeEventListener('message', fn); ok({ ok: false, motivo: 'WhatsApp no respondió.' }); }, 60000);
    function fn(e) { if (e.source !== window || e.data?.fuente !== 'admision-st-ext' || e.data.id !== id) return; clearTimeout(t); removeEventListener('message', fn); ok({ ok: Boolean(e.data.ok), motivo: e.data.motivo || '' }); }
    addEventListener('message', fn);
    window.postMessage({ fuente: 'admision-st', tipo: 'whatsapp', id, telefono: numero, texto: '', soloAbrir: true }, '*');
  });
}

// «Preguntar a Claude» (29-12-2026): abre el chat del cliente en WhatsApp Web y devuelve sus últimos mensajes
// ({ dir: 'in'|'out', fecha, texto }). No escribe ni borra nada.
export function leerChatWsp(telefono) {
  const numero = telefonoWhatsApp(telefono);
  if (!numero) return Promise.resolve({ ok: false, motivo: 'Falta un teléfono válido.', mensajes: [] });
  if (!hayExtension()) return Promise.resolve({ ok: false, motivo: 'Necesitas la extensión para leer el chat de WhatsApp Web.', mensajes: [] });
  const id = Math.random().toString(36).slice(2);
  return new Promise((ok) => {
    const t = setTimeout(() => { removeEventListener('message', fn); ok({ ok: false, motivo: 'WhatsApp no respondió.', mensajes: [] }); }, 60000);
    function fn(e) { if (e.source !== window || e.data?.fuente !== 'admision-st-ext' || e.data.id !== id) return; clearTimeout(t); removeEventListener('message', fn); ok({ ok: Boolean(e.data.ok), motivo: e.data.motivo || '', mensajes: e.data.mensajes || [] }); }
    addEventListener('message', fn);
    window.postMessage({ fuente: 'admision-st', tipo: 'whatsapp', id, telefono: numero, texto: '', soloAbrir: true, leerChat: true }, '*');
  });
}

// Celular (sin extensión): compartir con la función nativa del teléfono. El ejecutivo elige WhatsApp
// y el contacto; nada se envía solo. El texto queda además copiado por si WhatsApp no lo toma.
export const puedeCompartir = () => typeof navigator !== 'undefined' && Boolean(navigator.share) && !hayExtension() && /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
export async function compartirEnCelular(texto, archivos = []) {
  await copiarTexto(texto);
  const files = archivos.filter(Boolean);
  try {
    if (files.length && navigator.canShare?.({ files })) await navigator.share({ files, text: texto });
    else await navigator.share({ text: texto });
    return { ok: true, motivo: 'Elige WhatsApp y el contacto. Si el texto no aparece, pégalo: ya está copiado.' };
  } catch (e) {
    if (e?.name === 'AbortError') return { ok: false, motivo: 'Compartir cancelado. El mensaje quedó copiado.' };
    return { ok: false, motivo: 'No se pudo compartir. El mensaje quedó copiado.' };
  }
}
