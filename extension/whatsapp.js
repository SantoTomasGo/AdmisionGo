(function () {
  // Tras una actualización este archivo se vuelve a cargar: se reemplaza la cápsula antigua.
  const viva = () => { try { return Boolean(chrome.runtime?.id); } catch { return false; } };
  if (window.__admisionGoWhatsAppViva?.()) return;
  window.__admisionGoWhatsAppViva = viva;
  const MARCA = crypto.randomUUID();
  document.getElementById('admisiongo-whatsapp-flow-322')?.remove();
  const EXT_VERSION = chrome.runtime.getManifest().version;

  const wait = (fn, ms = 15000, step = 150) => new Promise((resolve) => {
    const start = Date.now();
    const loop = () => {
      let value = null;
      try { value = fn(); } catch {}
      if (value) return resolve(value);
      if (Date.now() - start >= ms) return resolve(null);
      setTimeout(loop, step);
    };
    loop();
  });
  const digits = (value) => String(value ?? '').replace(/\D/g, '');
  const visible = (element) => Boolean(element && element.getClientRects().length);
  const label = (element) => `${element?.getAttribute?.('aria-label') || ''} ${element?.getAttribute?.('title') || ''} ${element?.innerText || ''} ${element?.getAttribute?.('data-testid') || ''} ${element?.getAttribute?.('data-icon') || ''}`.toLowerCase();
  const valueOf = (element) => element?.isContentEditable ? (element.innerText || '') : (element?.value || '');
  // El editor agrega sus propios saltos entre párrafos: se compara el contenido, no los espacios.
  const comparableText = (value) => String(value ?? '').replace(/\r\n/g, '\n').replace(/[\u200b\ufeff]/g, '').replace(/\s+/g, ' ').trim();
  const textoUnico = (value) => {
    const text = String(value ?? '').replace(/\r\n/g, '\n');
    if (text.length % 2 === 0) {
      const mitad = text.length / 2;
      const izquierda = text.slice(0, mitad).trim();
      const derecha = text.slice(mitad).trim();
      if (izquierda && izquierda === derecha) return text.slice(0, mitad).trim();
    }
    return text;
  };
  const messageBox = () => Array.from(document.querySelectorAll('#main footer [contenteditable="true"][role="textbox"], #main footer div[contenteditable="true"]')).find(visible);

  // Cápsula única (capsula.js): la misma de la web y el CRM, con un solo registro del flujo.
  // Archivos nuevos con la versión anterior aún activa (Edge no la recargó): se pide activarla y se
  // detiene aquí para no fallar a medias. Al activarse, la página vuelve a cargar este script completo.
  if (!globalThis.AdmisionGoCapsula) { try { chrome.runtime.sendMessage({ tipo: 'st-activar' }).catch(() => {}); } catch {} return; }
  const cap = globalThis.AdmisionGoCapsula.crear('whatsapp');
  const respaldo = document.createElement('div');
  respaldo.style.cssText = 'display:flex;flex-wrap:wrap;gap:5px';
  cap.zona.appendChild(respaldo);

  function fallbackButtons(p) {
    const actions = respaldo;
    actions.replaceChildren();
    cap.abrir();
    const button = (title, action) => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = title;
      Object.assign(b.style, { border: '1px solid #b8e8d7', borderRadius: '7px', padding: '6px 8px', background: '#fff', color: '#073b35', cursor: 'pointer', font: '600 12px Arial' });
      b.onclick = async () => { b.disabled = true; try { await action(); b.textContent = 'Copiado ✓'; } catch (e) { b.textContent = 'No se pudo copiar'; show('error', e.message || 'portapapeles', '#8b1e2d'); } finally { b.disabled = false; } };
      actions.appendChild(b);
    };
    button('Copiar número', () => navigator.clipboard.writeText(String(p.telefono || '')));
    button('Copiar texto', () => navigator.clipboard.writeText(textoUnico(p.texto)));
    if (p.imagen?.datos) button('Copiar ficha / logo', async () => {
      const bytes = Uint8Array.from(atob(p.imagen.datos), (c) => c.charCodeAt(0));
      const blob = new Blob([bytes], { type: p.imagen.tipo || 'image/png' });
      if (!navigator.clipboard?.write || !window.ClipboardItem) throw new Error('El navegador bloqueó copiar la imagen');
      await navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })]);
    });
  }

  function show(stage, detail = '', color = '#073b35') {
    cap.estado(color === '#8b1e2d' && stage !== 'error' ? 'error' : stage, color === '#8b1e2d' && stage !== 'error' ? `${stage}: ${detail}` : detail);
  }


  // Siempre manda la última orden: si llega otra mientras una está en curso, la anterior se detiene.
  let ordenActual = null;
  const enCurso = new Set();
  const report = (id, stage, detail = '', error = false) => {
    if (id && enCurso.has(id) && id !== ordenActual) throw Object.assign(new Error('Reemplazada por una orden más nueva'), { reemplazada: true });
    show(stage, detail, error ? '#8b1e2d' : '#073b35');
    chrome.runtime.sendMessage({ tipo: 'st-stage-from-wa', id, stage, detail }).catch(() => {});
  };
  // La caja y el comentario de WhatsApp son editores Lexical: tienen su propio estado interno.
  // Nunca se toca su DOM a mano (replaceChildren) ni se inventan eventos "input": eso deja el texto
  // viejo vivo dentro del editor y el siguiente pegado aparece duplicado o sin formato.
  // Se borra seleccionando todo y pidiendo el borrado al editor; se escribe con UN solo pegado.
  const seleccionarTodo = (element) => {
    element.focus();
    const selection = document.getSelection();
    const range = document.createRange();
    range.selectNodeContents(element);
    selection?.removeAllRanges();
    selection?.addRange(range);
  };
  const limpiarEditor = async (element) => {
    for (let intento = 0; intento < 5; intento++) {
      if (!comparableText(valueOf(element))) return true;
      seleccionarTodo(element);
      if (intento % 2 === 0) element.dispatchEvent(new InputEvent('beforeinput', { bubbles: true, cancelable: true, inputType: 'deleteContentBackward' }));
      else { document.execCommand('selectAll', false, null); document.execCommand('delete', false, null); }
      if (await wait(() => !comparableText(valueOf(element)), 400, 50)) return true;
    }
    return !comparableText(valueOf(element));
  };
  const write = async (element, value) => {
    if (!element) return false;
    const text = String(value ?? '');
    element.focus();
    if (element.isContentEditable) {
      if (!await limpiarEditor(element)) return false;
      if (!text) return true;
      const igual = () => comparableText(valueOf(element)) === comparableText(text);
      // 1) Pegar como texto (respeta los saltos de línea, igual que GoExt de Claro Go).
      element.focus();
      const dt = new DataTransfer();
      dt.setData('text/plain', text);
      element.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: dt }));
      if (await wait(igual, 1500, 100)) return true;
      // 2) Si quedó a medias o repetido, se borra todo y se escribe una sola vez.
      if (!await limpiarEditor(element)) return false;
      element.focus();
      text.split('\n').forEach((linea, i) => {
        if (i > 0) document.execCommand('insertLineBreak', false, null);
        if (linea) document.execCommand('insertText', false, linea);
      });
      return Boolean(await wait(igual, 1500, 100));
    }
    const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
    if (!descriptor?.set) return false;
    descriptor.set.call(element, text);
    element.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: text }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
    return valueOf(element).includes(text) || !text;
  };
  const click = (element) => { if (!element || !visible(element)) return false; element.focus(); element.click(); return true; };
  const isLoggedIn = () => Boolean(document.querySelector('#pane-side'));
  const newChatDrawer = () => document.querySelector('[data-testid="new-chat-drawer"]');
  const newChatPanel = () => newChatDrawer()?.querySelector('[data-testid="new_chat_contact_picker_contents"]') || newChatDrawer();
  const dialogSearchBox = () => {
    const panel = newChatPanel();
    if (!panel) return null;
    return panel.querySelector('[data-testid="chat-list-search-container"] input[data-tab="3"], input[placeholder*="Buscar nombre" i], [role="textbox"], [contenteditable="true"]');
  };
  // Deliberadamente no se usa el buscador general de #side: el número solo puede escribirse
  // dentro del diálogo que aparece después de pulsar el botón Nuevo chat (+).
  const newChatButton = () => Array.from(document.querySelectorAll('#side header button,#side header [role="button"],button,[role="button"],[data-testid],[data-icon]')).find((e) => visible(e) && (
    /nuevo chat|new chat|iniciar chat|start chat/i.test(label(e)) || /new-chat|new_chat/i.test(e.getAttribute('data-icon') || '')
  ));
  const resultRow = (number) => {
    const wanted = number.slice(-8);
    const panel = newChatPanel();
    if (!panel) return null;
    return Array.from(panel.querySelectorAll('[data-testid="cell-frame-container"][role="button"]'))
      .find((e) => visible(e) && digits(e.innerText).includes(wanted));
  };
  const resultTarget = (row, number) => {
    return row?.matches?.('[data-testid="cell-frame-container"][role="button"]') ? row : null;
  };
  const clickResult = async (row, number, id) => {
    const target = resultTarget(row, number);
    if (!target || !visible(target)) return false;
    report(id, '5/8', 'pulsando el resultado exacto de Nuevo chat');
    target.focus?.();
    const event = { bubbles: true, cancelable: true, view: window };
    if (window.PointerEvent) target.dispatchEvent(new PointerEvent('pointerdown', event));
    target.dispatchEvent(new MouseEvent('mousedown', event));
    if (window.PointerEvent) target.dispatchEvent(new PointerEvent('pointerup', event));
    target.dispatchEvent(new MouseEvent('mouseup', event));
    target.click();
    return true;
  };
  const comparable = (t) => String(t ?? '').replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, '').replace(/\((?:Tú|You)\)/gi, '').replace(/\s+/g, ' ').trim().toLowerCase();
  const header = () => document.querySelector('#main header')?.innerText || '';
  // Confirma que el chat a la vista es el del cliente y no el que estaba abierto antes.
  const esChatDe = (number, lineasFila, previo) => {
    if (!messageBox()) return false;
    const actual = header();
    if (digits(actual).includes(number.slice(-8))) return true;
    const cab = actual.split('\n').map(comparable).filter(Boolean);
    if (lineasFila.some((l) => l.length > 2 && cab.includes(l))) return true;
    // Solo el título: el subtítulo ("en línea") cambia solo.
    const titulo = (t) => comparable(t.split('\n').find((l) => l.trim()) ?? '');
    return !newChatDrawer() && Boolean(titulo(actual)) && titulo(previo) !== titulo(actual);
  };

  async function waitForSession(id) {
    report(id, '1/8', 'comprobando sesión de WhatsApp');
    if (await wait(isLoggedIn, 30000, 500)) { report(id, '2/8', 'sesión confirmada'); return true; }
    report(id, 'error', 'WhatsApp Web no muestra la lista de chats', true);
    return false;
  }

  // Devuelve true, o lanza un error. usarEnlace indica que conviene abrir el chat por su número.
  async function selectFromNewChat(id, number) {
    const falla = (paso, motivo) => {
      report(id, paso, motivo, true);
      throw Object.assign(new Error(`No pude abrir el chat: ${motivo}`), { usarEnlace: true });
    };
    const previo = header();
    report(id, '3/8', 'no se usará el buscador general; buscando el botón Nuevo chat (+)');
    const button = await wait(newChatButton, 10000);
    if (!button) falla('3/8', 'no encontré el botón Nuevo chat (+)');
    if (!newChatDrawer() && !click(button)) falla('3/8', 'no pude pulsar Nuevo chat');
    report(id, '3/8', 'Nuevo chat abierto');
    const box = await wait(dialogSearchBox, 5000);
    if (!box) falla('4/8', 'no apareció el buscador de Nuevo chat');
    report(id, '4/8', 'buscador de Nuevo chat confirmado');
    if (!await write(box, number)) falla('4/8', 'el número no quedó escrito en Nuevo chat');
    report(id, '4/8', `número escrito en Nuevo chat: ${number}`);
    const result = await wait(() => resultRow(number), 8000);
    if (!result) falla('5/8', 'WhatsApp no mostró un contacto para ese número');
    const lineas = (result.innerText || '').split('\n').map(comparable).filter(Boolean);
    report(id, '5/8', 'contacto encontrado en Nuevo chat; pulsando el número');
    if (!await clickResult(result, number, id)) falla('5/8', 'no pude pulsar el resultado');
    // Si ya estaba abierto el mismo chat, WhatsApp lo vuelve a dibujar al cerrar el panel: se espera ese cierre.
    await wait(() => !newChatDrawer(), 3000);
    if (!await wait(() => esChatDe(number, lineas, previo), 10000)) falla('6/8', 'el chat del cliente no terminó de abrir');
    report(id, '6/8', 'chat del cliente confirmado');
    return true;
  }

  // Aviso de WhatsApp «El número … no está en WhatsApp.»: se cierra con OK y se informa (sin reintentar).
  function avisoSinWhatsApp() {
    const caja = Array.from(document.querySelectorAll('[role="dialog"], [data-animate-modal-popup="true"], div[tabindex="-1"]'))
      .find((e) => e.getClientRects().length && /no est[aá] en WhatsApp/i.test(e.innerText || '') && (e.innerText || '').length < 400);
    return caja || null;
  }
  async function cerrarSinWhatsApp(id, number) {
    const caja = avisoSinWhatsApp();
    const ok = caja && Array.from(caja.querySelectorAll('button, [role="button"]')).find((b) => /^OK$/i.test((b.innerText || '').trim()));
    if (ok) ok.click();
    const tel = String(number).replace(/\D/g, '');
    chrome.runtime.sendMessage({ tipo: 'st-sin-whatsapp', id, telefono: tel }).catch(() => {});
    const e = new Error(`El número +${tel} no está en WhatsApp.`); e.sinWhatsApp = true; throw e;
  }

  async function openChat(id, number, chatAbierto) {
    if (!chatAbierto) return selectFromNewChat(id, number);
    // Página recién cargada con send?phone: el único chat posible es el del número pedido.
    report(id, '6/8', 'esperando el chat abierto por número');
    const r = await wait(() => (avisoSinWhatsApp() ? 'sin' : messageBox()), 30000, 300);
    if (r === 'sin') await cerrarSinWhatsApp(id, number);
    if (!r) throw new Error('WhatsApp no abrió el chat. Revisa que el número tenga WhatsApp.');
    report(id, '6/8', 'chat del cliente confirmado');
    return true;
  }

  async function clearDraft(id) {
    const box = messageBox();
    if (!box) throw new Error('No encontré la caja de mensaje');
    if (!await write(box, '')) throw new Error('No pude limpiar el borrador anterior');
    if (comparableText(valueOf(box))) throw new Error('WhatsApp conservó el borrador anterior; no escribiré encima');
    report(id, '7/8', 'caja de mensaje limpia');
  }

  async function attachFile(id, file, labelText) {
    if (!file?.datos) return false;
    report(id, '7/8', `buscando Adjuntar para ${labelText}`);
    const clip = await wait(() => Array.from(document.querySelectorAll('#main button,[role="button"],[data-testid],[data-icon]')).find((e) => visible(e) && /(adjuntar|attach|clip)/i.test(label(e))), 8000);
    if (!clip) throw new Error(`No encontré el botón Adjuntar para ${labelText}`);
    click(clip); report(id, '7/8', 'menú Adjuntar abierto');
    const option = await wait(() => Array.from(document.querySelectorAll('[role="menuitem"],button,[role="button"]')).find((e) => visible(e) && /(documento|document)/i.test(label(e))), 5000);
    if (option) click(option);
    const input = await wait(() => { const l = Array.from(document.querySelectorAll('input[type="file"]')).filter((e) => !e.disabled); return l.find((e) => !e.accept || /\*$|\*,|pdf/i.test(e.accept) && !/^(image|video)/i.test(e.accept)); }, 8000);
    if (!input) throw new Error(`WhatsApp no mostró el selector para ${labelText}`);
    const bytes = Uint8Array.from(atob(file.datos), (c) => c.charCodeAt(0));
    const transfer = new DataTransfer();
    transfer.items.add(new File([bytes], file.nombre || labelText, { type: file.tipo || 'application/octet-stream' }));
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'files').set.call(input, transfer.files);
    input.dispatchEvent(new Event('change', { bubbles: true }));
    report(id, '7/8', `${labelText} cargada en WhatsApp`);
    return true;
  }

  async function pasteImage(id, file) {
    if (!file?.datos) return false;
    const type = file.tipo || 'image/png';
    const bytes = Uint8Array.from(atob(file.datos), (c) => c.charCodeAt(0));
    const blob = new Blob([bytes], { type });
    const imageFile = new File([blob], file.nombre || 'ficha.png', { type });
    // La copia es solo un respaldo: si el navegador la bloquea, igual se pega la ficha.
    try { await navigator.clipboard.write([new ClipboardItem({ [type]: blob })]); } catch { report(id, '8/8', 'el navegador bloqueó el respaldo en el portapapeles; continúo'); }
    const box = await wait(messageBox, 10000);
    if (!box) throw new Error('No encontré la caja del chat para pegar la ficha');
    const transfer = new DataTransfer();
    transfer.items.add(imageFile);
    report(id, '8/8', 'pegando ficha en el mismo chat');
    box.focus();
    box.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: transfer }));
    return true;
  }

  const preview = () => document.querySelector('[role="dialog"] img,[role="dialog"] video,[data-testid*="preview"],[data-testid*="media"]');
  const captionBox = () => Array.from(document.querySelectorAll('textarea,[contenteditable="true"]')).find((e) => visible(e) && !e.closest('#main footer') && !/buscar|search/i.test(label(e)));
  // Una ficha o malla anterior sin enviar (vista previa abierta) se descarta: manda la orden nueva.
  async function cerrarVistaPrevia(id) {
    for (let intento = 0; intento < 3 && preview() && captionBox(); intento++) {
      report(id, '2/8', 'descartando la ficha o malla anterior sin enviar');
      const zona = preview().closest('[role="dialog"]') || document;
      const cerrar = Array.from(zona.querySelectorAll('button,[role="button"]')).find((b) => visible(b) && /(cerrar|close|descartar|discard|cancelar|cancel)/i.test(label(b)) && !/enviar|send/i.test(label(b)));
      if (cerrar) click(cerrar);
      else document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true, cancelable: true }));
      // WhatsApp puede preguntar si se descarta el mensaje sin enviar.
      const confirmar = await wait(() => Array.from(document.querySelectorAll('[role="dialog"] button,[role="dialog"] [role="button"]')).find((b) => visible(b) && /^\s*(descartar|discard)\s*$/i.test(b.innerText || '')), 1200, 100);
      if (confirmar) click(confirmar);
      await wait(() => !(preview() && captionBox()), 2000, 100);
    }
    if (preview() && captionBox()) throw new Error('No pude cerrar la ficha anterior sin enviar. Ciérrala con la X y vuelve a intentar.');
  }

  async function workflow(p) {
    fallbackButtons(p);
    const texto = textoUnico(p.texto);
    const solicitud = { ...p, texto };
    const number = digits(p.telefono);
    if (number.length < 8) throw new Error('El número no es válido');
    if (!await waitForSession(p.id)) throw new Error('WhatsApp Web no está listo');
    await cerrarVistaPrevia(p.id);
    await openChat(p.id, number, p.chatAbierto);
    await clearDraft(p.id);
    if (p.documento?.datos && p.documento.conTexto) {
      // Cotización en PDF (25-12-2026): el documento abre su vista previa con campo de texto; ahí va el mensaje,
      // así llega en un solo envío (PDF + texto).
      await attachFile(p.id, p.documento, 'la cotización PDF');
      const caption = await wait(captionBox, 15000);
      if (!caption) throw new Error('WhatsApp no mostró el campo de texto del PDF');
      if (!await write(caption, solicitud.texto || '')) throw new Error('No pude escribir el texto junto al PDF');
      if (comparableText(valueOf(caption)) !== comparableText(solicitud.texto || '')) throw new Error('WhatsApp no dejó un solo texto con el PDF; no enviaré');
      report(p.id, '8/8', 'cotización PDF y texto preparados en un solo mensaje; presiona Enviar');
    } else if (p.imagen?.datos) {
      // La imagen abre la vista previa con su propio campo de caption. Escribimos
      // ahí y nunca en el footer antes de pegar la imagen: así WhatsApp recibe
      // una sola composición y no duplica el texto como segundo mensaje.
      await pasteImage(p.id, p.imagen);
      if (!await wait(preview, 15000)) throw new Error('No pude confirmar la vista previa de la ficha');
      const caption = await wait(captionBox, 8000);
      if (!caption) throw new Error('WhatsApp no mostró el campo de texto de la ficha');
      if (!await write(caption, solicitud.texto || '')) throw new Error('No pude escribir el texto en la ficha');
      if (comparableText(valueOf(caption)) !== comparableText(solicitud.texto || '')) throw new Error('WhatsApp no dejó un solo texto en la ficha; no enviaré');
      report(p.id, '8/8', 'texto y ficha preparados en un solo mensaje; presiona Enviar');
    } else {
      const box = await wait(messageBox, 10000);
      if (!box) throw new Error('No pude encontrar la caja del chat abierto');
      try { await navigator.clipboard?.writeText?.(solicitud.texto || ''); } catch {}
      if (!await write(box, solicitud.texto || '')) throw new Error('No pude pegar el texto en la caja de WhatsApp');
      if (comparableText(valueOf(box)) !== comparableText(solicitud.texto || '')) throw new Error('WhatsApp no dejó un solo texto; no enviaré');
      report(p.id, '8/8', 'texto preparado; revisa y presiona Enviar');
    }
    if (p.documento?.datos && !p.documento.conTexto) report(p.id, 'texto enviado; puedes preparar la malla');
    // Se ofrece tipificar ya (por si la detección del envío falla); al detectar el envío se confirma.
    chrome.runtime.sendMessage({ tipo: 'st-enviado', medio: 'whatsapp', preparado: true, id: p.id, telefono: p.telefono, texto: solicitudTexto.get(p.id) || '' }).catch(() => {});
    const bajaVista = bajaEnChat();
    if (bajaVista) {
      chrome.runtime.sendMessage({ tipo: 'st-no-contactar', telefono: p.telefono, frase: bajaVista, origen: 'whatsapp' }).catch(() => {});
      report(p.id, '⚠ pidió la baja', `el cliente escribió «${bajaVista}». No lo envíes; borra el texto. Queda en «No contactar»`, true);
      return { ok: false, motivo: `El cliente pidió la baja («${bajaVista}»): no lo envíes.` };
    }
    destacarEnviar();
    enviarSiRecorrido(p);
    vigilarEnvio(p, salientes());
    return { ok: true, motivo: 'Flujo preparado y confirmado; revisa y envía manualmente.' };
  }

  // Detecta que el ejecutivo presionó Enviar (aparece un mensaje saliente nuevo en el chat) para
  // ofrecer la tipificación en el CRM. No envía nada: solo observa durante 15 minutos.
  // Varias señales, porque WhatsApp cambia su HTML: burbujas salientes, ids "true_…" e íconos de
  // reloj/visto que solo tienen los mensajes propios. Basta que una aumente.
  const SENALES = ['#main [data-testid^="conv-msg-"]', '#main .message-out', '#main [data-id^="true_"]', '#main [data-icon="msg-time"], #main [data-icon="msg-check"], #main [data-icon="msg-dblcheck"], #main [data-icon="msg-dblcheck-ack"]'];
  const salientes = () => SENALES.map((s) => document.querySelectorAll(s).length);
  function vigilarEnvio(p, antes) {
    const fin = Date.now() + 15 * 60000;
    // Segunda señal: el clic en Enviar o Enter en la caja (por si WhatsApp cambia sus burbujas).
    let presionado = 0;
    const alPresionar = (e) => {
      if (e.type === 'keydown' && (e.key !== 'Enter' || e.shiftKey)) return;
      if (e.type === 'click') { const b = botonEnviar(); if (!b || !(b === e.target || b.contains(e.target))) return; }
      presionado = Date.now();
    };
    document.addEventListener('click', alPresionar, true);
    document.addEventListener('keydown', alPresionar, true);
    const t = setInterval(() => {
      if (ordenActual !== p.id || Date.now() > fin) { clearInterval(t); document.removeEventListener('click', alPresionar, true); document.removeEventListener('keydown', alPresionar, true); return; }
      const ahora = salientes();
      if (ahora.some((n, i) => n > antes[i]) || (presionado && Date.now() - presionado > 2500)) {
        clearInterval(t);
        document.removeEventListener('click', alPresionar, true); document.removeEventListener('keydown', alPresionar, true);
        chrome.runtime.sendMessage({ tipo: 'st-enviado', medio: 'whatsapp', id: p.id, telefono: p.telefono, texto: solicitudTexto.get(p.id) || '' }).catch(() => {});
        show('enviado', 'puedes tipificar en el CRM', '#073b35');
      }
    }, 1000);
  }
  const solicitudTexto = new Map();
  // Botón Enviar de WhatsApp (dic-2026): en la vista previa de la ficha se llama «Enviar 1 seleccionado»
  // (div role=button con el ícono <title>ic-send-filled</title>); en el chat, «Enviar».
  function botonEnviar() {
    const vis = (e) => e && e.getClientRects().length;
    const directo = Array.from(document.querySelectorAll('[role="button"][aria-label^="Enviar"], button[aria-label^="Enviar"], [aria-label="Send"], [data-icon="send"], [data-icon="wds-ic-send-filled"]'))
      .map((e) => e.closest('[role="button"], button') || e).find(vis);
    if (directo) return directo;
    const t = Array.from(document.querySelectorAll('svg title')).find((x) => /^(wds-)?ic-send(-filled)?$/.test(x.textContent.trim()));
    const b = t?.closest('[role="button"], button');
    return vis(b) ? b : null;
  }
  // Recorrido automático (decisión de Eduardo, 22-12-2026): presiona Enviar solo si el recorrido lo
  // autorizó para este número en los últimos 4 minutos, y nunca si WhatsApp muestra un aviso.
  const nueve = (x) => String(x || '').replace(/\D/g, '').slice(-9);
  // Pidió la baja: frases del cliente (solo mensajes recibidos) que obligan a no escribirle más.
  const BAJA = /(d[ae]rme de baja|d[eé]nme de baja|dar de baja|de baja|^\s*(baja|stop|basta)\s*[.!]*\s*$|no me (escriban|escribas|contacten|contactes|llamen|molesten|manden|env[ií]en)|dejen de (escribir|mandar|enviar|llamar|molestar)|no quiero (recibir|que me)|no (me )?(sigan|vuelvan a) (escribi|envi|manda)|(eliminen|borren|eliminar|borrar) mis datos|unsubscribe)/i;
  function bajaEnChat() {
    const ins = Array.from(document.querySelectorAll('#main .message-in, #main [class*="message-in"]'));
    for (const e of ins) { const t = (e.querySelector('.selectable-text, [data-testid="msg-text"]')?.innerText || e.innerText || '').trim(); if (BAJA.test(t)) return t.slice(0, 160); }
    return '';
  }
  async function enviarSiRecorrido(p) {
    const { admisiongoEnvioAuto: a } = await chrome.storage.local.get('admisiongoEnvioAuto').catch(() => ({}));
    if (!a || a.hasta < Date.now() || !nueve(p.telefono) || nueve(a.telefono) !== nueve(p.telefono)) return;
    await chrome.storage.local.remove('admisiongoEnvioAuto').catch(() => {});
    // Pausa humana antes de enviar, con cuenta regresiva visible.
    const finPausa = Date.now() + 2500 + Math.random() * 3500;
    const inicio = Date.now();
    const detenido = async () => ((await chrome.storage.local.get('admisiongoDetenerTodo').catch(() => ({}))).admisiongoDetenerTodo || 0) >= inicio - 3000;
    while (Date.now() < finPausa) {
      if (await detenido()) { show('recorrido detenido', 'no envío: lo detuviste'); return; } show('⏳ pausa humana', `envío en ${Math.ceil((finPausa - Date.now()) / 1000)} s · sigo trabajando`); await new Promise((r) => setTimeout(r, Math.min(1000, Math.max(50, finPausa - Date.now())))); }
    if (ordenActual !== p.id || await detenido()) return;
    const avisos = Array.from(document.querySelectorAll('[role="dialog"], [data-animate-modal-popup="true"]')).map((e) => e.innerText || '').join(' ');
    if (AVISO.test(avisos)) { report(p.id, 'aviso', 'WhatsApp muestra un aviso: no envío', true); return; }
    const baja = bajaEnChat();
    if (baja) {
      report(p.id, 'pidió la baja', `no envío: el cliente escribió «${baja}». Queda en «No contactar»`, true);
      chrome.runtime.sendMessage({ tipo: 'st-no-contactar', telefono: p.telefono, frase: baja, origen: 'whatsapp' }).catch(() => {});
      return;
    }
    const b = botonEnviar();
    if (!b) { report(p.id, 'aviso', 'no encontré el botón Enviar; presiónalo tú', true); return; }
    b.click();
    report(p.id, 'enviado', 'enviado por el recorrido');
  }
  // Marca en coral el botón Enviar (➤) para que el ejecutivo lo encuentre al tiro. No lo presiona.
  function destacarEnviar() {
    const b = botonEnviar();
    if (!b) return;
    b.style.outline = '4px solid #F26549'; b.style.outlineOffset = '4px'; b.style.borderRadius = '50%';
    setTimeout(() => { b.style.outline = ''; b.style.outlineOffset = ''; }, 5 * 60000);
  }

  // Una solicitud a la vez: dos clientes nunca escriben al mismo tiempo en WhatsApp.
  let cola = Promise.resolve();
  chrome.runtime.onMessage.addListener((m, _sender, respond) => {
    if (m?.tipo === 'st-ping') { respond({ listo: true, marca: MARCA }); return false; }
    if (m?.tipo === 'st-abrir-chat') {
      ordenActual = m.id;
      solicitudTexto.set(m.id, m.texto || '');
      cola = cola.then(() => { enCurso.add(m.id); return workflow(m); }).finally(() => enCurso.delete(m.id)).then(respond, (e) => {
        if (e.reemplazada) { respond({ ok: false, motivo: 'Se reemplazó por la última orden que diste' }); return; }
        if (e.sinWhatsApp) { report(m.id, 'sin WhatsApp', e.message, true); respond({ ok: false, sinWhatsApp: true, motivo: e.message }); return; }
        if (e.usarEnlace && !m.chatAbierto) { respond({ ok: false, usarEnlace: true, motivo: e.message }); return; }
        fallbackButtons(m);
        report(m.id, 'error', e.message, true);
        respond({ ok: false, motivo: e.message });
      });
      return true;
    }
    if (m?.tipo === 'st-preparar-malla') {
      if (!m.documento?.datos) { report(m.id, 'error', 'No se seleccionó una malla PDF', true); return false; }
      attachFile(m.id, m.documento, 'la malla PDF').then(() => report(m.id, 'malla preparada', 'revisa y presiona Enviar')).catch((e) => report(m.id, 'error', `malla: ${e.message}`, true));
    }
    return false;
  });
  show('Conectada', `${EXT_VERSION} · extensión activa; esperando una solicitud de AdmisionGo`);
  // Vigía de respuestas (Eduardo, 25-12-2026): cada minuto mira la lista de chats (sin abrir ni tocar nada) y
  // anota los chats de números sin guardar cuyo último mensaje lo escribió el cliente (sin ✓ de enviado).
  // Lo lee AdmisionGo Móvil para avisar arriba «te escribieron» y responder desde el celular.
  const soloDigitos = (t) => String(t || '').replace(/\D/g, '');
  function leerChatsPendientes() {
    const filasChat = Array.from(document.querySelectorAll('#pane-side [role="listitem"], #pane-side [role="row"]'));
    const out = [];
    for (const f of filasChat.slice(0, 60)) {
      const spans = Array.from(f.querySelectorAll('span[title]'));
      const titulo = (spans[0]?.getAttribute('title') || '').replace(/[\u200e\u200f\u202a-\u202e]/g, '').trim();
      const dig = soloDigitos(titulo);
      if (!/^\+?[\d\s()-]{8,}$/.test(titulo) || dig.length < 9) continue; // solo números sin guardar (clientes)
      const nuestro = f.querySelector('[data-icon="msg-dblcheck"], [data-icon="msg-check"], [data-icon="status-dblcheck"], [data-icon="status-check"], [data-icon="msg-time"], [data-icon*="dblcheck"]');
      if (nuestro) continue; // el último mensaje lo enviamos nosotros
      const vista = (spans[1]?.getAttribute('title') || spans.at(-1)?.getAttribute('title') || '').trim();
      const textos = (f.innerText || '').split('\n').map((x) => x.trim()).filter(Boolean);
      const hora = textos.find((x) => /^(\d{1,2}:\d{2}|ayer|hoy|lunes|martes|miércoles|jueves|viernes|sábado|domingo|\d{1,2}[/-]\d{1,2}[/-]\d{2,4})/i.test(x)) || '';
      const noLeidos = Number((f.querySelector('[aria-label*="no leído"], [aria-label*="unread"]')?.textContent || '').replace(/\D/g, '')) || 0;
      out.push({ telefono: dig.slice(-9), titulo, texto: vista.slice(0, 400) || textos.slice(2, 4).join(' ').slice(0, 400), hora, noLeidos });
    }
    return out;
  }
  let firmaVigia = '';
  async function vigia() {
    try {
      if (!document.querySelector('#pane-side')) return;
      const l = leerChatsPendientes();
      const firma = JSON.stringify(l.map((x) => [x.telefono, x.texto, x.hora]));
      if (firma === firmaVigia) return;
      firmaVigia = firma;
      await chrome.storage.local.set({ admisiongoRespuestasWsp: { fecha: Date.now(), leads: l } });
    } catch { /* la lista aún no carga */ }
  }
  setTimeout(vigia, 8000);
  setInterval(vigia, 60000);


  // Cuidado de la cuenta: si WhatsApp muestra un aviso de restricción o de spam, se avisa al recorrido
  // de la base para que se detenga de inmediato (no se sigue preparando chats).
  const AVISO = /(cuenta|n[uú]mero).{0,40}(restringid|bloquead|suspendid|baneado|inhabilitad)|demasiados mensajes|actividad (inusual|sospechosa)|spam|no puedes enviar mensajes|temporalmente/i;
  let ultimoAviso = '';
  const revisarAvisos = () => {
    for (const d of document.querySelectorAll('[role="dialog"], [data-animate-modal-popup="true"], [data-testid*="popup"]')) {
      const t = (d.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 200);
      if (t && AVISO.test(t) && t !== ultimoAviso) {
        ultimoAviso = t;
        chrome.storage.local.set({ admisiongoAlertaWsp: { texto: t, fecha: Date.now() } }).catch(() => {});
        show('error', `WhatsApp mostró un aviso: ${t}`);
      }
    }
  };
  new MutationObserver(() => { clearTimeout(revisarAvisos.t); revisarAvisos.t = setTimeout(revisarAvisos, 600); }).observe(document.body, { childList: true, subtree: true });
  // «Pegar respuesta de la IA»: toma lo copiado desde Claude/ChatGPT/etc., lo deja con formato de WhatsApp
  // (negrita con un asterisco, bloques separados) y lo escribe en el chat abierto. No envía: tú presionas Enviar.
  // Queda en el registro de AdmisionGo del cliente (si el chat muestra su número).
  const formatoIA = (t) => String(t || '').replace(/\r/g, '').replace(/\*\*(.+?)\*\*/g, '*$1*').replace(/__(.+?)__/g, '_$1_')
    .replace(/^#{1,6}\s*/gm, '').replace(/^\s*[-•]\s+/gm, '• ').replace(/\n{3,}/g, '\n\n').trim();
  cap.boton('📋 Pegar respuesta de la IA', async () => {
    let texto = '';
    try { texto = formatoIA(await navigator.clipboard.readText()); } catch { show('error', 'el navegador no dejó leer lo copiado: pega con Ctrl+V', '#8b1e2d'); return; }
    if (!texto) { show('error', 'no hay nada copiado: copia primero la respuesta de la IA', '#8b1e2d'); return; }
    const box = messageBox();
    if (!box) { show('error', 'abre primero el chat del cliente', '#8b1e2d'); return; }
    const baja = bajaEnChat();
    if (baja) { show('⚠ pidió la baja', `el cliente escribió «${baja}». No le respondas`, '#8b1e2d'); return; }
    if (!await write(box, texto)) { show('error', 'no pude escribir en el chat: pega con Ctrl+V', '#8b1e2d'); return; }
    destacarEnviar();
    const titulo = (document.querySelector('#main header span[title]')?.getAttribute('title') || document.querySelector('#main header')?.innerText.split('\n')[0] || '').trim();
    const tel = titulo.replace(/\D/g, '').length >= 8 ? titulo.replace(/\D/g, '') : '';
    show('respuesta IA pegada', `${titulo || 'chat abierto'}: revisa y presiona Enviar`);
    const ahora = new Date().toISOString();
    const item = { id: `ia|${tel || titulo}|${Date.now()}`, canal: 'whatsapp', nombre: tel ? '' : titulo, telefono: tel, asunto: 'Respuesta de IA preparada en WhatsApp Web', contenido: texto.slice(0, 1500), fecha: ahora };
    try { const { admisiongoRegistroExterno: cola = [] } = await chrome.storage.local.get('admisiongoRegistroExterno'); await chrome.storage.local.set({ admisiongoRegistroExterno: [...cola, item].slice(-500) }); } catch { /* sin conexión */ }
  }, { grupo: 'Responder con IA' });
})();
