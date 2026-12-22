// WhatsApp Web al estilo GoExt (extensión de Claro Go, probada a diario).
// Estas funciones NO son un content script: fondo.js las inyecta con
// chrome.scripting.executeScript({ func }) en cada envío, igual que GoExt.
// Así el código siempre está fresco y no queda "huérfano" tras actualizar.
// Cada función debe ser autosuficiente (no puede usar nada de fuera de ella).
//
// Orden del envío (el ejecutivo SIEMPRE presiona Enviar, nada sale solo):
//   1. ficha + texto como una sola publicación (el texto va como comentario de la ficha);
//      sin ficha, solo el texto en la caja del chat;
//   2. el ejecutivo envía;
//   3. recién entonces se prepara la malla PDF; el ejecutivo vuelve a enviar.

// Abre el chat del número (si abrir = true) y deja ficha/texto preparados.
// Devuelve 'ok', 'ok-sin-ficha', 'ok-sin-pie' o el motivo por el que no pudo.
export async function prepararChat(numero, texto, ficha, malla, abrir, flujo) {
  const esperar = ms => new Promise(r => setTimeout(r, ms));
  const hasta = async (fn, ms = 3000) => { const fin = Date.now() + ms; while (Date.now() < fin) { let v = null; try { v = fn(); } catch (e) {} if (v) return v; await esperar(100); } return null; };
  const visible = el => !!el && el.isConnected && el.getClientRects().length > 0;
  const avisar = (stage, detail = '') => { try { chrome.runtime.sendMessage({ tipo: 'st-stage-from-wa', id: flujo, stage, detail }); } catch (e) {} };
  const pegar = (el, txt) => {
    el.focus();
    const dt = new DataTransfer(); dt.setData('text/plain', txt);
    el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  };
  const archivoDe = (a, nombre, tipoPorDefecto) => {
    const bin = atob(a.datos), u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return new File([u], a.nombre || nombre, { type: a.tipo || tipoPorDefecto });
  };
  const pegarArchivo = (el, archivo) => {
    el.focus();
    const dt = new DataTransfer(); dt.items.add(archivo);
    el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  };
  const cajaActual = () => document.querySelector('footer [contenteditable="true"]');
  const titulo = () => (document.querySelector('#main header') || {}).innerText || '';
  const mensajes = () => Math.max(document.querySelectorAll('#main [data-id]').length, document.querySelectorAll('#main [role="row"]').length);
  const inicio = texto.replace(/\s+/g, ' ').trim().slice(0, 25);
  const estaPegado = c => !!c && !!inicio && c.textContent.replace(/\s+/g, ' ').includes(inicio);
  const vaciar = c => { c.focus(); document.execCommand('selectAll', false, null); document.execCommand('delete', false, null); };

  try {
    if (!document.querySelector('#side, #pane-side')) return 'sin-sesion';

    if (abrir) {
      // --- Copiado de chatRapido (GoExt) sin cambios ---
      // 1. Botón "Nuevo chat"
      const nuevo = document.querySelector('[data-icon="new-chat-outline"], [data-icon="new-chat"], [aria-label="Nuevo chat"], [title="Nuevo chat"], [aria-label="New chat"], [title="New chat"]');
      if (!nuevo) return 'sin-boton';
      // 2. Buscador del panel de nuevo chat: el cuadro que se hace visible después de presionar el botón
      const antes = new Set([...document.querySelectorAll('[contenteditable="true"], input[type="text"]')].filter(visible));
      (nuevo.closest('button, [role="button"]') || nuevo).click();
      const buscador = await hasta(() => [...document.querySelectorAll('[contenteditable="true"], input[type="text"]')].find(e => visible(e) && !antes.has(e) && !e.closest('footer')) || null);
      if (!buscador) return 'sin-buscador';
      buscador.focus();
      if (buscador.isContentEditable) document.execCommand('insertText', false, numero); else { buscador.value = numero; buscador.dispatchEvent(new Event('input', { bubbles: true })); }
      // 3. Resultado: solo si hay exactamente un resultado (así nunca se abre el chat de otra persona)
      const panel = buscador.closest('[tabindex="-1"]') || buscador.parentElement.parentElement.parentElement.parentElement;
      await esperar(900);
      const resultados = await hasta(() => { const r = [...panel.querySelectorAll('[role="listitem"], [role="row"], [role="button"][tabindex]')].filter(e => visible(e) && /\d|[a-z]/i.test(e.textContent) && !e.contains(buscador)); return r.length ? r : null; }, 2500);
      if (!resultados) return 'sin-resultados';
      const reales = resultados.filter(e => !/(nuevo grupo|nueva comunidad|nuevo contacto|new group|new community|new contact|contactos en whatsapp|contacts on whatsapp)/i.test(e.textContent));
      if (reales.length !== 1) return 'resultados-' + reales.length;
      (reales[0].querySelector('[role="gridcell"], span[title]') || reales[0]).click();
    }

    // 4. Cuadro para escribir del chat abierto (tras el enlace send?phone= puede tardar más)
    if (!await hasta(cajaActual, abrir ? 3000 : 15000)) return 'sin-caja';
    // WhatsApp termina de cargar el chat (y su borrador) un instante después de mostrarlo
    await esperar(700);
    const chat = titulo();

    // Un borrador anterior de ese chat pasaría al comentario de la ficha: se vacía antes (como GoExt vacía el pie).
    for (let i = 0; i < 3 && cajaActual() && cajaActual().textContent.trim(); i++) { vaciar(cajaActual()); await esperar(250); }
    if (cajaActual() && cajaActual().textContent.trim()) return 'borrador';

    let resultado = 'ok', vista = null;
    const base = mensajes();

    // 5a. Ficha + texto como una sola publicación: la ficha se pega en el chat y el texto va en su comentario.
    if (ficha && ficha.datos) {
      try {
        const antes = new Set([...document.querySelectorAll('img')]), editAntes = new Set([...document.querySelectorAll('[contenteditable="true"]')]);
        pegarArchivo(cajaActual(), archivoDe(ficha, 'ficha.png', 'image/png'));
        // Se da por adjuntada si aparece la vista previa (una imagen nueva en la página)
        vista = await hasta(() => [...document.querySelectorAll('img')].find(i => !antes.has(i) && visible(i) && /^blob:|^data:/.test(i.src)) || null, 3500);
      } catch (e) { vista = null; }
      if (vista) {
        // Comentario de la ficha: el cuadro editable nuevo que no es la caja del chat
        const pie = await hasta(() => [...document.querySelectorAll('[contenteditable="true"]')].find(e => e !== cajaActual() && !e.closest('footer') && !e.closest('#side') && visible(e)) || null, 2500);
        if (!pie) resultado = 'ok-sin-pie';
        else {
          for (let i = 0; i < 5 && !estaPegado(pie); i++) {
            if (pie.textContent.trim()) vaciar(pie);
            pegar(pie, texto);
            await esperar(300);
            if (!pie.textContent.trim()) document.execCommand('insertText', false, texto);
            await esperar(400);
          }
          if (!estaPegado(pie)) resultado = 'ok-sin-pie';
        }
      } else resultado = 'ok-sin-ficha';
    }

    // 5b. Sin ficha (o WhatsApp no la aceptó): el texto en la caja del chat, como GoExt.
    if (!vista) {
      for (let i = 0; i < 5; i++) {
        const caja = cajaActual();
        if (!caja) { await esperar(300); continue; }
        if (!estaPegado(caja)) {
          if (caja.textContent.trim()) vaciar(caja);
          pegar(caja, texto);
          await esperar(250);
          if (!caja.textContent.trim()) document.execCommand('insertText', false, texto);
        }
        await esperar(800);
        if (estaPegado(cajaActual())) { await esperar(600); if (estaPegado(cajaActual())) break; }
      }
      if (!estaPegado(cajaActual())) return 'sin-texto';
    }

    // 6. Malla PDF: se prepara recién cuando el ejecutivo envió lo anterior, en el mismo chat.
    if (malla && malla.datos) {
      (async () => {
        const fin = Date.now() + 10 * 60 * 1000;
        const enviado = () => {
          if (vista) { if (visible(vista)) return false; }
          else { const c = cajaActual(); if (!c || estaPegado(c)) return false; }
          const c = cajaActual();
          if (!c || c.textContent.trim()) return false;
          // Debe aparecer un mensaje nuevo en el chat (si se cerró la vista previa sin enviar, no se prepara).
          return base === 0 && mensajes() === 0 ? true : mensajes() > base;
        };
        while (Date.now() < fin && !enviado()) await esperar(400);
        if (Date.now() >= fin) { avisar('texto enviado; puedes preparar la malla', 'pasaron 10 minutos sin envío'); return; }
        await esperar(1500);   // WhatsApp termina de registrar el envío
        const caja = cajaActual();
        if (!caja || titulo() !== chat) { avisar('texto enviado; puedes preparar la malla', 'cambiaste de chat: la malla no se pegó sola'); return; }
        if (caja.textContent.trim()) { avisar('texto enviado; puedes preparar la malla', 'hay texto escrito en la caja'); return; }
        const editAntes = new Set([...document.querySelectorAll('[contenteditable="true"]')]);
        try { pegarArchivo(caja, archivoDe(malla, 'malla.pdf', 'application/pdf')); } catch (e) {}
        const ok = await hasta(() => [...document.querySelectorAll('[contenteditable="true"]')].find(e => !editAntes.has(e) && visible(e) && !e.closest('footer')) || null, 4000);
        avisar(ok ? 'malla preparada' : 'texto enviado; puedes preparar la malla', ok ? 'revisa y presiona Enviar' : 'WhatsApp no aceptó pegar la malla');
      })();
    }
    return resultado;
  } catch (e) { return 'error: ' + e.message; }
}

// Respaldo manual (botón "Preparar malla PDF en WhatsApp"): pega la malla en el chat abierto.
export async function soloMalla(malla) {
  const esperar = ms => new Promise(r => setTimeout(r, ms));
  const visible = el => !!el && el.isConnected && el.getClientRects().length > 0;
  const caja = document.querySelector('footer [contenteditable="true"]');
  if (!caja) return 'sin-caja';
  try {
    const bin = atob(malla.datos), u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    const archivo = new File([u], malla.nombre || 'malla.pdf', { type: malla.tipo || 'application/pdf' });
    const editAntes = new Set([...document.querySelectorAll('[contenteditable="true"]')]);
    caja.focus();
    const dt = new DataTransfer(); dt.items.add(archivo);
    caja.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
    for (let i = 0; i < 16; i++) {
      await esperar(250);
      if ([...document.querySelectorAll('[contenteditable="true"]')].some(e => !editAntes.has(e) && visible(e) && !e.closest('footer'))) return 'ok';
    }
    return 'sin-vista';
  } catch (e) { return 'error: ' + e.message; }
}
