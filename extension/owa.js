// Outlook web (outlook.cloud.microsoft / outlook.office.com): redacta el correo que prepara AdmisionGo.
// Uno a uno: deja el correo listo y el ejecutivo presiona Enviar. Recorrido automático (decisión de Eduardo,
// 22-12-2026): presiona Enviar solo si el recorrido autorizó ese destinatario en los últimos 5 minutos.
(() => {
  'use strict';
  const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
  const visible = (e) => Boolean(e && e.getClientRects().length);
  const buscar = (sels) => { for (const s of sels) { const e = Array.from(document.querySelectorAll(s)).find(visible); if (e) return e; } return null; };
  const esperar = async (fn, ms = 15000) => { const fin = Date.now() + ms; while (Date.now() < fin) { const r = fn(); if (r) return r; await pausa(300); } return null; };
  // Aviso flotante simple (Outlook no tiene la cápsula): verde AdmisionGo, se va solo.
  const avisar = (etapa, detalle) => {
    let d = document.getElementById('admisiongo-aviso');
    if (!d) { d = document.createElement('div'); d.id = 'admisiongo-aviso'; Object.assign(d.style, { position: 'fixed', left: '18px', bottom: '18px', zIndex: 2147483647, maxWidth: '360px', padding: '10px 14px', borderRadius: '10px', background: '#004F45', color: '#fff', font: '13px Arial,sans-serif', boxShadow: '0 6px 20px #0005' }); document.documentElement.appendChild(d); }
    d.textContent = `AdmisionGo · ${etapa}: ${detalle}`; clearTimeout(d._t); d._t = setTimeout(() => d.remove(), 20000);
  };

  // Selectores conocidos (español e inglés). Si Outlook cambia su HTML, se ajustan aquí.
  // Outlook web (dic-2026, página guardada por Eduardo): botón dividido aria-label="Nuevo", tooltip «Crear un nuevo mensaje…».
  const NUEVO = ['button.fui-SplitButton__primaryActionButton[aria-label="Nuevo"]', 'button[aria-label="Nuevo"][location="Ribbon"]', 'button[aria-label="Nuevo"]', 'button[customtooltip^="Crear un nuevo mensaje"]', 'button[aria-label="Nuevo correo"]', 'button[aria-label^="Nuevo correo"]', 'button[title^="Nuevo correo"]', 'button[aria-label="New mail"]'];
  const PARA = ['div[aria-label="Para"][contenteditable="true"]', 'div[role="textbox"][aria-label^="Para"]', 'div[aria-label="To"][contenteditable="true"]', 'div[role="textbox"][aria-label^="To"]'];
  const ASUNTO = ['input[aria-label="Agregar un asunto"]', 'input[placeholder="Agregar un asunto"]', 'input[aria-label="Asunto"]', 'input[aria-label="Add a subject"]'];
  const CUERPO = ['div[aria-label="Cuerpo del mensaje"][contenteditable="true"]', 'div[aria-label^="Cuerpo del mensaje"][contenteditable="true"]', 'div[aria-label="Message body"][contenteditable="true"]', 'div[role="textbox"][contenteditable="true"][aria-multiline="true"]'];
  const ENVIAR = ['button[aria-label="Enviar"]', 'button[title^="Enviar"]', 'button[aria-label="Send"]'];

  const fijarInput = (el, v) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v);
    el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const aArchivo = (a) => { const bin = atob(a.datos); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new File([u], a.nombre, { type: a.tipo || 'application/octet-stream' }); };

  async function redactar(m) {
    const notas = [];
    // 1) Correo nuevo.
    let para = buscar(PARA);
    if (!para) {
      const nuevo = buscar(NUEVO) || Array.from(document.querySelectorAll('button')).find((b) => visible(b) && /^Nuevo( correo)?$/i.test((b.innerText || '').trim()));
      if (!nuevo) throw new Error('no encontré el botón «Nuevo correo» de Outlook web');
      nuevo.click();
      para = await esperar(() => buscar(PARA));
      if (!para) throw new Error('Outlook web no abrió el correo nuevo');
    }
    await pausa(500);
    // 2) Destinatario: se escribe y se cierra con ";" para que Outlook lo convierta en contacto.
    // Solo el correo, sin «;» ni espacios: Outlook lo convierte en contacto con Enter (o al salir del campo).
    const destino = String(m.para || '').trim().replace(/[;,\s]+$/g, '').replace(/^[;,\s]+/g, '');
    if (destino) {
      para.focus();
      document.execCommand('insertText', false, destino);
      await pausa(1200);
      for (const t of ['keydown', 'keyup']) para.dispatchEvent(new KeyboardEvent(t, { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true }));
      await pausa(700);
      // Si quedó texto suelto con caracteres de más (p. ej. «correo;»), se limpia.
      const suelto = (para.innerText || '').trim();
      if (/[;,]\s*$/.test(suelto)) { para.focus(); document.execCommand('selectAll'); document.execCommand('insertText', false, destino); await pausa(600); }
    }
    // 3) Asunto.
    const asunto = buscar(ASUNTO);
    if (asunto) fijarInput(asunto, m.asunto || ''); else notas.push('escribe tú el asunto');
    // 4) Cuerpo (HTML con logo, banner y firma incrustados).
    const cuerpo = buscar(CUERPO);
    if (!cuerpo) throw new Error('no encontré el cuerpo del mensaje en Outlook web');
    cuerpo.focus();
    const dt = new DataTransfer(); dt.setData('text/html', m.html || ''); dt.setData('text/plain', m.texto || '');
    cuerpo.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
    const muestra = String(m.texto || '').replace(/\s+/g, ' ').trim().slice(0, 25);
    if (muestra && !await esperar(() => (cuerpo.innerText || '').replace(/\s+/g, ' ').includes(muestra), 2500)) {
      document.execCommand('insertHTML', false, m.html || '');
      if (!(cuerpo.innerText || '').replace(/\s+/g, ' ').includes(muestra)) throw new Error('Outlook web no aceptó el texto del correo');
    }
    // 5) Adjuntos (malla PDF): se sueltan sobre el cuerpo como si se arrastraran.
    for (const a of m.adjuntos || []) {
      const f = aArchivo(a), d = new DataTransfer(); d.items.add(f);
      for (const tipo of ['dragenter', 'dragover', 'drop']) cuerpo.dispatchEvent(new DragEvent(tipo, { dataTransfer: d, bubbles: true, cancelable: true }));
      const base = a.nombre.replace(/\.[^.]+$/, '').slice(0, 20);
      if (!await esperar(() => (document.body.innerText || '').includes(base), 15000)) notas.push(`adjunta tú «${a.nombre}»`);
    }
    // 6) Enviar: solo en el recorrido y si autorizó este destinatario.
    const { admisiongoCorreoAuto: auto } = await chrome.storage.local.get('admisiongoCorreoAuto').catch(() => ({}));
    const puede = auto && auto.hasta > Date.now() && String(auto.email || '').trim().toLowerCase() === String(m.para || '').trim().toLowerCase();
    if (!puede || notas.length) {
      chrome.runtime.sendMessage({ tipo: 'st-enviado', medio: 'correo', preparado: true, email: m.para, nombre: m.nombre, telefono: m.telefono, texto: m.texto }).catch(() => {});
      avisar('correo listo', notas.length ? `revisa: ${notas.join(', ')}; luego presiona Enviar` : 'revisa y presiona Enviar');
      vigilarEnvio(m);
      return { ok: true, enviado: false, notas };
    }
    await chrome.storage.local.remove('admisiongoCorreoAuto').catch(() => {});
    await pausa(2000 + Math.random() * 2500);
    // Outlook deja Enviar desactivado mientras procesa imágenes y adjuntos: se espera a que se active
    // y se reintenta (clic y, si no, Ctrl+Enter) hasta que el correo se cierre.
    let ok = false;
    for (let intento = 0; intento < 4 && !ok; intento++) {
      const enviar = await esperar(() => { const b = buscar(ENVIAR); return b && b.getAttribute('aria-disabled') !== 'true' && !b.disabled ? b : null; }, 20000);
      if (enviar) enviar.click();
      else cuerpo.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', ctrlKey: true, bubbles: true, cancelable: true }));
      ok = await esperar(() => !buscar(PARA), 8000);
    }
    if (!ok) { avisar('correo listo', 'no pude presionar Enviar; presiónalo tú y el recorrido sigue solo'); vigilarEnvio(m); return { ok: true, enviado: false, notas: ['presiona Enviar'] }; }
    chrome.runtime.sendMessage({ tipo: 'st-enviado', medio: 'correo', preparado: false, email: m.para, nombre: m.nombre, telefono: m.telefono, texto: m.texto }).catch(() => {});
    avisar('correo enviado', `${m.para}; vuelvo al CRM para tipificar`);
    return { ok: true, enviado: true };
  }

  // Uno a uno: cuando el ejecutivo presiona Enviar (se cierra el correo), se ofrece tipificar en el CRM.
  function vigilarEnvio(m) {
    const fin = Date.now() + 15 * 60000;
    const t = setInterval(() => {
      if (Date.now() > fin) return clearInterval(t);
      if (!buscar(PARA)) {
        clearInterval(t);
        chrome.runtime.sendMessage({ tipo: 'st-enviado', medio: 'correo', preparado: false, email: m.para, nombre: m.nombre, telefono: m.telefono, texto: m.texto }).catch(() => {});
      }
    }, 1500);
  }

  let cola = Promise.resolve();
  chrome.runtime.onMessage.addListener((m, _s, responder) => {
    if (m?.tipo === 'st-owa-ping') { responder({ listo: true }); return false; }
    if (m?.tipo !== 'st-owa-redactar') return false;
    cola = cola.then(() => redactar(m)).then(responder, (e) => { avisar('error', e.message); responder({ ok: false, motivo: e.message }); });
    return true;
  });
})();
