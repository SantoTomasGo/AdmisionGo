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
  const cap = globalThis.AdmisionGoCapsula?.crear('owa');
  const avisar = (etapa, detalle) => {
    if (cap) return cap.estado(etapa, detalle);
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
    avisar('correo', `${m.nombre || m.para}: abriendo un correo nuevo…`);
    // 1) Correo nuevo.
    // Siempre un correo NUEVO: nunca se escribe sobre un borrador que ya estaba abierto (se mezclaban correos).
    const previos = new Set(Array.from(document.querySelectorAll(PARA.join(','))));
    // Outlook web tarda en dibujar la cinta: se espera el botón «Nuevo» hasta 25 s; si no, atajo de teclado N.
    const nuevo = await esperar(() => buscar(NUEVO) || Array.from(document.querySelectorAll('button')).find((b) => visible(b) && /^Nuevo( correo)?$/i.test((b.innerText || '').trim())), 25000);
    if (nuevo) nuevo.click();
    else {
      document.body.focus();
      for (const t of ['keydown', 'keyup']) document.body.dispatchEvent(new KeyboardEvent(t, { key: 'n', code: 'KeyN', keyCode: 78, bubbles: true, cancelable: true }));
    }
    const destinoBase = String(m.para || '').trim().replace(/[;,\s]+$/g, '').toLowerCase();
    const visibles = () => Array.from(document.querySelectorAll(PARA.join(','))).filter(visible);
    // El destinatario ya convertido en contacto queda fuera del campo editable: se mira toda la fila «Para».
    const filaPara = (e) => { let x = e; for (let i = 0; i < 4 && x?.parentElement; i++) x = x.parentElement; return x || e; };
    const tieneDestino = (e) => destinoBase && ((filaPara(e).innerText || '') + ' ' + Array.from(filaPara(e).querySelectorAll('[aria-label],[title]')).map((x) => `${x.getAttribute('aria-label') || ''} ${x.getAttribute('title') || ''}`).join(' ')).toLowerCase().includes(destinoBase);
    // 1º un Para nuevo; 2º uno vacío (Outlook a veces reutiliza el mismo); 3º un borrador abierto que ya es
    // para este mismo destinatario (quedó de un intento anterior): se reutiliza en vez de fallar.
    // Sin esperar de más: sirve el Para nuevo o uno vacío (Outlook a veces reutiliza el mismo campo).
    let para = await esperar(() => visibles().find((e) => !previos.has(e)) || visibles().find((e) => !(e.innerText || '').trim()), 12000)
      || visibles().find(tieneDestino);
    if (!para) throw new Error('Outlook web no abrió el correo nuevo (cierra el borrador abierto y reintenta)');
    const reutilizado = tieneDestino(para);
    // Todo lo demás se busca dentro de ESTE correo (el contenedor que tiene su Para y su cuerpo).
    let caja = para.parentElement;
    while (caja && caja !== document.body && !caja.querySelector(CUERPO.join(','))) caja = caja.parentElement;
    const dentro = (lista) => { for (const s of lista) { const e = Array.from((caja || document).querySelectorAll(s)).find(visible); if (e) return e; } return null; };
    await pausa(500);
    // 2) Destinatario: se escribe y se cierra con ";" para que Outlook lo convierta en contacto.
    // Solo el correo, sin «;» ni espacios: Outlook lo convierte en contacto con Enter (o al salir del campo).
    const destino = String(m.para || '').trim().replace(/[;,\s]+$/g, '').replace(/^[;,\s]+/g, '');
    avisar('correo', `escribiendo el destinatario ${destino}…`);
    if (destino && !reutilizado) {
      para.focus();
      document.execCommand('insertText', false, destino);
      await pausa(1200);
      // El destinatario debe quedar como contacto (burbuja); si queda como texto suelto, Outlook deja Enviar
      // desactivado y el recorrido se quedaba pegado. Se prueba, en orden: «Usar esta dirección» o la primera
      // sugerencia, Enter, Tab y salir del campo, comprobando cada vez.
      const resuelto = () => Array.from(para.querySelectorAll('*')).some((e) => e.getAttribute('contenteditable') === 'false' || e.getAttribute('role') === 'button' || /persona|recipient|wellItem/i.test(e.className || ''))
        || Array.from((para.parentElement?.parentElement || document).querySelectorAll('[role="button"], [role="listitem"]')).some((e) => visible(e) && !para.contains(e) && (e.innerText || e.getAttribute('aria-label') || '').toLowerCase().includes(destino.toLowerCase()));
      const tecla = (key, code, keyCode) => { for (const t of ['keydown', 'keypress', 'keyup']) para.dispatchEvent(new KeyboardEvent(t, { key, code, keyCode, which: keyCode, bubbles: true, cancelable: true })); };
      const intentos = [
        async () => { const op = await esperar(() => Array.from(document.querySelectorAll('[role="option"], [role="menuitem"], [role="listbox"] button, button, div')).find((e) => visible(e) && e.children.length < 6 && (/^Usar esta direcci[oó]n/i.test((e.innerText || '').trim()) || (e.getAttribute('role') === 'option' && (e.innerText || '').toLowerCase().includes(destino.toLowerCase())))), 3000); if (op) op.click(); },
        async () => { para.focus(); tecla('Enter', 'Enter', 13); },
        async () => { para.focus(); tecla('Tab', 'Tab', 9); },
        async () => { const a = dentro(ASUNTO); if (a) { a.focus(); a.click(); } else para.blur(); },
      ];
      for (const intento of intentos) { if (resuelto()) break; await intento(); await esperar(resuelto, 2500); }
      if (!resuelto()) notas.push('confirma el destinatario (que quede como contacto)');
      await pausa(600);
      // Si quedó texto suelto con caracteres de más (p. ej. «correo;»), se limpia.
      const suelto = (para.innerText || '').trim();
      if (/[;,]\s*$/.test(suelto)) { para.focus(); document.execCommand('selectAll'); document.execCommand('insertText', false, destino); await pausa(600); }
    }
    const corte = () => { if (detenidoEn >= (m.llegada || 0)) throw new Error('detenido por ti'); };
    corte();
    avisar('correo', 'escribiendo el asunto y el mensaje…');
    // 3) Asunto.
    const asunto = dentro(ASUNTO);
    if (asunto) fijarInput(asunto, m.asunto || ''); else notas.push('escribe tú el asunto');
    // 4) Cuerpo (HTML con logo, banner y firma incrustados).
    const cuerpo = dentro(CUERPO);
    if (!cuerpo) throw new Error('no encontré el cuerpo del mensaje en Outlook web');
    // El cuerpo nuevo trae la firma automática de Outlook u otro contenido: se borra antes de pegar.
    // Outlook inserta su firma por defecto con un pequeño retraso: se espera a que aparezca para borrarla también.
    const FIRMA_OWA = '#Signature, [id^="Signature"], [id*="signature" i], [id^="x_Signature"], [id*="ms-outlook-mobile-signature"]';
    await esperar(() => cuerpo.querySelector(FIRMA_OWA), 2000);
    cuerpo.focus();
    document.execCommand('selectAll'); document.execCommand('delete');
    await pausa(300);
    const dt = new DataTransfer(); dt.setData('text/html', m.html || ''); dt.setData('text/plain', m.texto || '');
    cuerpo.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
    const muestra = String(m.texto || '').replace(/\s+/g, ' ').trim().slice(0, 25);
    if (muestra && !await esperar(() => (cuerpo.innerText || '').replace(/\s+/g, ' ').includes(muestra), 2500)) {
      document.execCommand('insertHTML', false, m.html || '');
      if (!(cuerpo.innerText || '').replace(/\s+/g, ' ').includes(muestra)) throw new Error('Outlook web no aceptó el texto del correo');
    }
    // 2.6 (28-12-2026): una sola firma, la de AdmisionGo. Si Outlook volvió a poner la suya, se quita.
    await pausa(800);
    for (const f of cuerpo.querySelectorAll(FIRMA_OWA)) f.remove();
    // 5) Adjuntos (malla PDF): se sueltan sobre el cuerpo como si se arrastraran.
    for (const a of m.adjuntos || []) {
      avisar('correo', `adjuntando «${a.nombre}»…`);
      const f = aArchivo(a), d = new DataTransfer(); d.items.add(f);
      for (const tipo of ['dragenter', 'dragover', 'drop']) cuerpo.dispatchEvent(new DragEvent(tipo, { dataTransfer: d, bubbles: true, cancelable: true }));
      const base = a.nombre.replace(/\.[^.]+$/, '').slice(0, 20);
      let llego = await esperar(() => ((caja || document.body).innerText || '').includes(base), 20000);
      if (!llego) {
        // Segundo camino: el selector de archivos oculto de Outlook («Adjuntar archivo»).
        const input = Array.from(document.querySelectorAll('input[type="file"]')).pop();
        if (input) { const d2 = new DataTransfer(); d2.items.add(f); input.files = d2.files; input.dispatchEvent(new Event('change', { bubbles: true })); llego = await esperar(() => ((caja || document.body).innerText || '').includes(base), 20000); }
      }
      if (!llego) notas.push(`adjunta tú «${a.nombre}»`);
      // Outlook de la corporación sube los archivos a OneDrive y los deja como enlace: se pide adjuntarlo como copia.
      const alternativa = await esperar(() => Array.from(document.querySelectorAll('button')).find((b) => visible(b) && /Adjuntar como (alternativa|copia)/i.test((b.innerText || '').trim())), 12000);
      if (alternativa) { alternativa.click(); await pausa(2500); }
    }
    // Antes de enviar se espera a que la malla termine de subir (sin barras de progreso ni «Cargando»).
    if ((m.adjuntos || []).length) {
      avisar('correo', 'esperando que termine de subir la malla…');
      await pausa(1500);
      const subiendo = () => Array.from((caja || document).querySelectorAll('[role="progressbar"], [aria-busy="true"]')).some(visible) || /Cargando|Subiendo|Uploading/i.test((caja || document.body).innerText || '');
      if (!await esperar(() => !subiendo(), 90000)) notas.push('espera a que termine de subir la malla');
      await pausa(1200);
    }
    // 6) Enviar: solo en el recorrido y si autorizó este destinatario.
    const { admisiongoCorreoAuto: auto } = await chrome.storage.local.get('admisiongoCorreoAuto').catch(() => ({}));
    const puede = auto && auto.hasta > Date.now() && String(auto.email || '').trim().replace(/[;,\s]+$/g, '').toLowerCase() === destino.toLowerCase();
    if (!puede || notas.length) {
      chrome.runtime.sendMessage({ tipo: 'st-enviado', medio: 'correo', preparado: true, email: m.para, nombre: m.nombre, telefono: m.telefono, texto: m.texto }).catch(() => {});
      avisar('correo listo', notas.length ? `revisa: ${notas.join(', ')}; luego presiona Enviar` : 'revisa y presiona Enviar');
      vigilarEnvio(m, para);
      return { ok: true, enviado: false, notas };
    }
    await chrome.storage.local.remove('admisiongoCorreoAuto').catch(() => {});
    corte();
    avisar('correo', `enviando a ${destino}…`);
    await pausa(1000 + Math.random() * 1000);
    // Outlook deja Enviar desactivado mientras procesa imágenes y adjuntos: se espera a que se active
    // y se reintenta (clic y, si no, Ctrl+Enter) hasta que el correo se cierre.
    let ok = false;
    for (let intento = 0; intento < 4 && !ok; intento++) {
      const enviar = await esperar(() => { const b = dentro(ENVIAR) || buscar(ENVIAR); return b && b.getAttribute('aria-disabled') !== 'true' && !b.disabled ? b : null; }, 20000);
      if (enviar) enviar.click();
      // Aviso «Guardado: el enlace se ha guardado…» → «Enviar de todos modos».
      const deTodos = await esperar(() => Array.from(document.querySelectorAll('button')).find((b) => visible(b) && /^Enviar de todos modos$/i.test((b.innerText || '').trim())), 3000);
      if (deTodos) deTodos.click();
      else cuerpo.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', ctrlKey: true, bubbles: true, cancelable: true }));
      ok = await esperar(() => !para.isConnected || !visible(para), 8000);
    }
    if (!ok) { avisar('correo listo', 'no pude presionar Enviar; presiónalo tú y el recorrido sigue solo'); vigilarEnvio(m, para); return { ok: true, enviado: false, notas: ['presiona Enviar'] }; }
    chrome.runtime.sendMessage({ tipo: 'st-enviado', medio: 'correo', preparado: false, email: m.para, nombre: m.nombre, telefono: m.telefono, texto: m.texto }).catch(() => {});
    avisar('correo enviado', `${m.para}; vuelvo al CRM para tipificar`);
    return { ok: true, enviado: true };
  }

  // Uno a uno: cuando el ejecutivo presiona Enviar (se cierra el correo), se ofrece tipificar en el CRM.
  function vigilarEnvio(m, el) {
    const fin = Date.now() + 15 * 60000;
    const t = setInterval(() => {
      if (Date.now() > fin) return clearInterval(t);
      if (el ? (!el.isConnected || !visible(el)) : !buscar(PARA)) {
        clearInterval(t);
        chrome.runtime.sendMessage({ tipo: 'st-enviado', medio: 'correo', preparado: false, email: m.para, nombre: m.nombre, telefono: m.telefono, texto: m.texto }).catch(() => {});
      }
    }, 1500);
  }

  let cola = Promise.resolve();
  // Detener (desde cualquier página) corta lo que está en cola y lo que se está escribiendo.
  let detenidoEn = 0;
  chrome.storage.local.get('admisiongoDetenerTodo').then((r) => { detenidoEn = r.admisiongoDetenerTodo || 0; }).catch(() => {});
  chrome.storage.onChanged.addListener((c, area) => { if (area === 'local' && c.admisiongoDetenerTodo?.newValue) { detenidoEn = c.admisiongoDetenerTodo.newValue; avisar('detenido', 'corté el correo en curso y los que estaban en cola'); } });
  // Misma solicitud dos veces (dos pestañas de AdmisionGo o un reintento): la segunda se ignora 3 minutos.
  const recientes = new Map();
  chrome.runtime.onMessage.addListener((m, _s, responder) => {
    if (m?.tipo === 'st-owa-ping') { responder({ listo: true }); return false; }
    // «Ver correos» (31-12-2026): escribe el correo del cliente en el buscador de Outlook y busca. Solo lectura.
    if (m?.tipo === 'st-owa-buscar') {
      const caja = document.getElementById('topSearchInput') || document.querySelector('input[role="combobox"][aria-label*="Busque"], input[aria-label*="Search"]');
      if (!caja) { responder({ ok: false, motivo: 'sin buscador' }); return false; }
      (async () => {
        caja.focus(); caja.click(); await new Promise((r) => setTimeout(r, 400));
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(caja, String(m.q || ''));
        caja.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((r) => setTimeout(r, 700));
        caja.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true }));
        responder({ ok: true });
      })();
      return true;
    }
    if (m?.tipo !== 'st-owa-redactar') return false;
    const clave = `${String(m.para || '').trim().toLowerCase()}|${String(m.asunto || '').trim()}`;
    if (Date.now() - (recientes.get(clave) || 0) < 3 * 60000) { responder({ ok: true, duplicado: true }); return false; }
    recientes.set(clave, Date.now());
    const llegada = Date.now();
    cola = cola.then(() => { if (detenidoEn >= llegada) throw new Error('detenido por ti'); m.llegada = llegada; return redactar(m); }).then(responder, (e) => { avisar('error', e.message); responder({ ok: false, motivo: e.message }); });
    return true;
  });
  // «Por responder» (Eduardo, 31-12-2026): lee la bandeja de entrada (solo lectura) y guarda los correos de
  // remitentes externos que aún no tienen «Respondido». AdmisionGo › Inicio los junta con WhatsApp y el CRM.
  function leerBandejaOwa() {
    if (!/\/mail\/?(inbox)?(\/|$)/i.test(location.pathname) || /sentitems|drafts|deleteditems|junkemail/i.test(location.pathname)) return null;
    const MES = (t) => { const m = String(t || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})/); return m ? new Date(+m[3], +m[2] - 1, +m[1], +m[4], +m[5]).getTime() : 0; };
    const fuera = /santotomas\.cl$|microsoft|atomchat|no-?reply|noreply|notific|mailer-daemon|postmaster/i;
    const out = [];
    for (const o of Array.from(document.querySelectorAll('[role="option"]'))) {
      const label = (o.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim();
      const remit = Array.from(o.querySelectorAll('span[title]')).find((s) => /@/.test(s.getAttribute('title')));
      if (!remit) continue;
      const email = remit.getAttribute('title').trim().toLowerCase();
      if (fuera.test(email)) continue;
      const nombre = (remit.textContent || '').trim();
      const hora = Array.from(o.querySelectorAll('span[title]')).find((s) => /\d{1,2}\/\d{1,2}\/\d{4}/.test(s.getAttribute('title')));
      let resto = nombre && label.includes(nombre) ? label.slice(label.indexOf(nombre) + nombre.length).trim() : label;
      const tHora = (hora?.textContent || '').trim();
      const asunto = (tHora && resto.includes(tHora) ? resto.slice(0, resto.indexOf(tHora)) : resto).trim().slice(0, 160);
      out.push({ email, nombre, asunto, fecha: MES(hora?.getAttribute('title')) || Date.now(), respondido: /Respondido/i.test(nombre && label.includes(nombre) ? label.slice(0, label.indexOf(nombre)) : ''), noLeido: /^No leído/i.test(label) });
    }
    return out;
  }
  let firmaOwa = '';
  setInterval(() => {
    try {
      const l = leerBandejaOwa();
      if (!l) return;
      const firma = JSON.stringify(l.map((x) => [x.email, x.fecha, x.respondido]));
      if (firma === firmaOwa) return;
      firmaOwa = firma;
      chrome.storage.local.set({ admisiongoCorreosPorResponder: { fecha: Date.now(), correos: l } }).catch(() => {});
    } catch { /* la bandeja aún no carga */ }
  }, 60000);
})();
