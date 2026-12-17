// Envío a WhatsApp desde la plataforma.
// Con la extensión instalada: abre el chat en la pestaña de WhatsApp Web ya abierta (sin recargar
// ni abrir pestañas nuevas) y deja el mensaje escrito. Sin extensión: copia el mensaje y abre wa.me.
import { copiarTexto } from './portapapeles.js';
import { telefonoWhatsApp } from './formato.js';

export const hayExtension = () => Boolean(document.documentElement.dataset.admisionExt);

// imagen: { datos (base64), tipo, nombre } de la ficha de la carrera, o null para enviar solo texto.
export async function enviarWhatsApp(telefono, texto, imagen = null) {
  const numero = telefonoWhatsApp(telefono);
  await copiarTexto(texto); // respaldo: si algo falla, basta Ctrl+V
  if (!numero) return { ok: false, motivo: 'Mensaje copiado. Falta un teléfono válido para abrir el chat.' };
  if (!hayExtension()) {
    window.open(`https://wa.me/${numero}?text=${encodeURIComponent(texto)}`, 'whatsapp');
    return { ok: true, motivo: 'Abierto con enlace (instala la extensión para usar tu pestaña de WhatsApp Web)' };
  }
  const id = Math.random().toString(36).slice(2);
  return new Promise((ok) => {
    const t = setTimeout(() => { removeEventListener('message', fn); ok({ ok: false, motivo: 'WhatsApp no respondió. El mensaje está copiado: pégalo con Ctrl+V.' }); }, 30000);
    function fn(e) {
      if (e.source !== window || e.data?.fuente !== 'admision-st-ext' || e.data.id !== id) return;
      clearTimeout(t); removeEventListener('message', fn);
      ok(e.data.ok ? { ok: true, motivo: e.data.motivo ?? 'Chat abierto con el mensaje listo: revisa y presiona Enter.' } : { ok: false, motivo: `${e.data.motivo ?? 'No se pudo abrir el chat'}. El mensaje está copiado.` });
    }
    addEventListener('message', fn);
    window.postMessage({ fuente: 'admision-st', tipo: 'whatsapp', id, telefono: numero, texto, imagen }, '*');
  });
}
