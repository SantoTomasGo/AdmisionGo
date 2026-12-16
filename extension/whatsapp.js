// Content script en web.whatsapp.com: abre el chat del postulante DENTRO de la pestaña ya abierta
// (sin recargar ni abrir pestañas) y deja el mensaje escrito. Nunca envía: el ejecutivo presiona Enter.
// 1) Busca el número en el buscador de WhatsApp Web (contactos y chats existentes).
// 2) Si no aparece, abre el chat con un enlace interno que WhatsApp Web resuelve sin recargar.
// 3) Solo pega si el chat abierto corresponde al número (evita escribir en otro chat).
const esperar = (fn, ms = 6000, paso = 150) => new Promise((ok) => {
  const t0 = Date.now();
  const tick = () => { const r = fn(); if (r) return ok(r); if (Date.now() - t0 > ms) return ok(null); setTimeout(tick, paso); };
  tick();
});
const digitos = (s) => String(s ?? '').replace(/\D/g, '');
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));

function cajaBusqueda() {
  return document.querySelector('#side [contenteditable="true"][role="textbox"]')
    || document.querySelector('#side div[contenteditable="true"]')
    || document.querySelector('#side input[type="text"]');
}
function cajaMensaje() {
  return document.querySelector('#main footer [contenteditable="true"][role="textbox"]')
    || document.querySelector('#main footer div[contenteditable="true"]');
}
function tituloChat() {
  const h = document.querySelector('#main header');
  return h ? h.innerText : '';
}
function escribir(el, texto) {
  el.focus();
  if (el.isContentEditable) {
    document.execCommand('selectAll', false, null);
    document.execCommand('insertText', false, texto);
  } else {
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    set.call(el, texto);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }
}
function clic(el) {
  for (const tipo of ['mousedown', 'mouseup', 'click']) el.dispatchEvent(new MouseEvent(tipo, { bubbles: true, cancelable: true, view: window }));
}
function esElChat(numero, nombre) {
  const t = tituloChat();
  if (!t) return false;
  if (nombre && t.includes(nombre)) return true;
  return digitos(t).includes(numero.slice(-8));
}

async function porBuscador(numero) {
  const caja = await esperar(cajaBusqueda, 4000);
  if (!caja) return false;
  escribir(caja, numero.slice(-9));
  // Resultados: filas del panel lateral; se toma la primera que no sea encabezado.
  const fila = await esperar(() => {
    const filas = [...document.querySelectorAll('#pane-side [role="listitem"], #pane-side [role="row"], [aria-label][role="grid"] [role="row"]')];
    return filas.find((f) => f.querySelector('span[title]')) ?? null;
  }, 2500);
  if (!fila) { escribir(caja, ''); return false; }
  const nombre = fila.querySelector('span[title]')?.getAttribute('title') ?? '';
  clic(fila.querySelector('[tabindex]') ?? fila);
  const ok = await esperar(() => esElChat(numero, nombre), 3000);
  escribir(caja, '');
  return Boolean(ok);
}

async function porEnlaceInterno(numero) {
  const a = document.createElement('a');
  a.href = `https://api.whatsapp.com/send?phone=${numero}`;
  a.style.display = 'none';
  (document.querySelector('#app') ?? document.body).appendChild(a);
  clic(a);
  a.remove();
  return Boolean(await esperar(() => esElChat(numero), 5000));
}

// Deja el mensaje escrito en la caja del chat apenas se abre. Prueba pegar (conserva saltos de línea)
// y, si WhatsApp no lo tomó, lo escribe; reintenta hasta confirmar que el texto quedó en la caja.
const compacto = (t) => String(t ?? '').replace(/\s+/g, '');
function quedoEscrito(caja, texto) {
  const inicio = compacto(texto).slice(0, 25);
  return compacto(caja.innerText).includes(inicio);
}
function vaciar(caja) {
  caja.focus();
  document.execCommand('selectAll', false, null);
  document.execCommand('delete', false, null);
}
async function pegar(texto) {
  for (let intento = 0; intento < 12; intento++) {
    const caja = cajaMensaje();
    if (caja) {
      if (quedoEscrito(caja, texto)) return true;
      if (caja.innerText.trim()) vaciar(caja);
      caja.focus();
      if (intento % 2 === 0) {
        const dt = new DataTransfer();
        dt.setData('text/plain', texto);
        caja.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
      } else {
        texto.split('\n').forEach((linea, i) => {
          if (i > 0) document.execCommand('insertLineBreak', false, null);
          if (linea) document.execCommand('insertText', false, linea);
        });
      }
      await pausa(120);
      if (quedoEscrito(caja, texto)) return true;
    }
    await pausa(150);
  }
  return false;
}

async function abrirChat({ telefono, texto }) {
  const numero = digitos(telefono);
  if (numero.length < 8) return { ok: false, motivo: 'Número no válido' };
  await esperar(() => document.querySelector('#pane-side'), 20000);
  if (!esElChat(numero) && !(await porBuscador(numero)) && !(await porEnlaceInterno(numero))) {
    return { ok: false, motivo: 'No se encontró el chat de ese número en WhatsApp' };
  }
  await esperar(cajaMensaje, 4000, 50);
  return (await pegar(texto))
    ? { ok: true, motivo: 'Mensaje escrito en el chat. Revísalo y presiona Enter para enviarlo.' }
    : { ok: false, motivo: 'Se abrió el chat, pero WhatsApp no dejó escribir: pega con Ctrl+V' };
}

chrome.runtime.onMessage.addListener((m, _s, responder) => {
  if (m?.tipo !== 'st-abrir-chat') return false;
  abrirChat(m).then(responder).catch((e) => responder({ ok: false, motivo: String(e?.message ?? e) }));
  return true;
});
