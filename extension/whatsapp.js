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
  // WhatsApp convierte «> » al inicio de línea en una cita y quita el «>» del texto (30-12-2026: por eso el pegado
  // parecía distinto, caía al método de respaldo y se perdían los saltos de línea). Se ignora al comparar.
  const comparableText = (value) => String(value ?? '').replace(/\r\n/g, '\n').replace(/[\u200b\ufeff]/g, '').replace(/(^|\n)[ \t]*>[ \t]?/g, '$1').replace(/\s+/g, ' ').trim();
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
      // Pegado de nuevo con todo el editor seleccionado (insertLineBreak en el editor de WhatsApp perdía los saltos).
      const sel = window.getSelection(); const rango = document.createRange(); rango.selectNodeContents(element); sel.removeAllRanges(); sel.addRange(rango);
      const dt2 = new DataTransfer(); dt2.setData('text/plain', text);
      element.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: dt2 }));
      if (await wait(igual, 1500, 100)) return true;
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
  const captionBox = () => Array.from(document.querySelectorAll('textarea,[contenteditable="true"]')).find((e) => visible(e) && !e.closest('#main footer') && !e.closest('#admisiongo-ia-flotante') && !/buscar|search/i.test(label(e)));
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
    // «Ver conversación en WhatsApp Web» (28-12-2026): solo abre el chat; no borra ni escribe nada.
    // «Preguntar a Claude» (29-12-2026): además lee la conversación visible para pasarla completa a la IA.
    if (p.soloAbrir && p.leerChat) {
      await wait(() => document.querySelector('#main [data-pre-plain-text]'), 5000, 200);
      await new Promise((r) => setTimeout(r, 600));
      return { ok: true, motivo: 'Conversación leída en WhatsApp Web.', mensajes: leerMensajes(80) };
    }
    if (p.soloAbrir) return { ok: true, motivo: 'Conversación abierta en WhatsApp Web (no se escribió nada).' };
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
    // Malla PDF después del texto (Eduardo, 29-12-2026: el mensaje dice «Te adjunto la malla» y antes no llegaba en el
    // envío automático). Va en la misma cola: el siguiente cliente espera a que la malla salga.
    if (p.documento?.datos && !p.documento.conTexto) cola = cola.then(() => mallaAutomatica(p, detenido)).catch((e) => report(p.id, 'aviso', `malla: ${e.message}; envíala tú con «Preparar malla PDF»`, true));
  }
  async function mallaAutomatica(p, detenido) {
    // Espera que el texto salga (la caja queda vacía) y una pausa humana antes de adjuntar.
    await wait(() => { const box = messageBox(); return !box || !comparableText(valueOf(box)); }, 10000, 300);
    await new Promise((r) => setTimeout(r, 2000 + Math.random() * 2500));
    if (await detenido()) return show('recorrido detenido', 'no envío la malla: lo detuviste');
    await attachFile(p.id, p.documento, 'la malla PDF');
    if (!await wait(() => preview() || captionBox(), 15000)) throw new Error('WhatsApp no mostró la vista previa de la malla');
    await new Promise((r) => setTimeout(r, 1500 + Math.random() * 2000));
    if (await detenido()) return show('recorrido detenido', 'no envío la malla: lo detuviste');
    const avisos = Array.from(document.querySelectorAll('[role="dialog"], [data-animate-modal-popup="true"]')).map((e) => e.innerText || '').join(' ');
    if (AVISO.test(avisos)) throw new Error('WhatsApp muestra un aviso');
    const b = botonEnviar();
    if (!b) throw new Error('no encontré el botón Enviar de la malla');
    b.click();
    await wait(() => !(preview() || captionBox()), 10000, 300);
    report(p.id, 'malla preparada', 'malla PDF enviada');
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
  // Horas siempre en 24 h: WhatsApp puede mostrar «9:15 p. m.» según el idioma del equipo.
  const a24 = (t) => String(t || '').replace(/(\d{1,2}):(\d{2})(?::\d{2})?\s*([ap])\.?\s*m\.?/gi, (_, h, m, ap) => { let n = Number(h) % 12; if (/p/i.test(ap)) n += 12; return `${String(n).padStart(2, '0')}:${m}`; });
  // ---------- Barrido de WhatsApp Web (Eduardo, 25-12-2026) ----------
  // Abre chat por chat (solo lectura), lee la conversación, la clasifica con etiquetas y la deja en
  // admisiongoConversaciones para AdmisionGo y el celular. Nunca escribe ni envía. Se detiene si llega un
  // envío (ordenActual / enCurso / masivo) y espera de 1,5 a 3 s entre chats.
  // Ojo: abrir un chat lo marca como leído en WhatsApp. El barrido automático salta los chats con mensajes
  // sin leer (para que los veas tú); el barrido completo pedido desde el celular los abre todos.
  const ETIQUETAS = [
    ['baja', 'Pidió la baja', BAJA],
    ['no-interesa', 'No interesado', /(no (me )?interesa|no gracias|ya (estoy estudiando|estudio|me matricul)|otra (universidad|instituci)|no por ahora|no puedo por ahora)/i],
    ['matricula', 'Matrícula / documentos', /(matricul|inscrib|licencia|concentraci[oó]n|certificado|documentos?|contrato|webpay|pagar|pago)/i],
    ['valores', 'Valores / becas', /(precio|valor|cu[aá]nto|arancel|mensualidad|cuota|beca|descuento|financ|\bcae\b|gratuidad|cr[eé]dito)/i],
    ['llamar', 'Pide llamada', /(ll[aá]m(ame|enme|ar|en)|llamada|hablar por tel|me pueden llamar)/i],
    ['interesado', 'Interesado', /(me interesa|quiero (estudiar|saber|info)|c[oó]mo (me )?(inscribo|matriculo|postulo)|m[aá]s informaci[oó]n|s[ií],? (me )?(gustar[ií]a|interesa))/i],
  ];
  const TEMA_ADMISION = /(santo tom[aá]s|carrera|admisi[oó]n|online|matr[ií]cul|t[eé]cnico|ingenier|arancel|bimestre|sede)/i;
  const fechaFila = (t) => {
    const s = String(t || '').trim().toLowerCase();
    const hoy = new Date(); hoy.setHours(12, 0, 0, 0);
    if (/^\d{1,2}:\d{2}/.test(s)) return hoy;
    if (/^ayer|^yesterday/.test(s)) return new Date(hoy.getTime() - 864e5);
    const dias = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
    const d = dias.indexOf(s.split(/\s/)[0]);
    if (d >= 0) { let r = (hoy.getDay() - d + 7) % 7; if (!r) r = 7; return new Date(hoy.getTime() - r * 864e5); }
    const m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})/);
    if (m) return new Date(Number(m[3].length === 2 ? `20${m[3]}` : m[3]), Number(m[2]) - 1, Number(m[1]), 12);
    return null;
  };
  const filasLista = () => Array.from(document.querySelectorAll('#pane-side [role="listitem"], #pane-side [role="row"]')).filter(visible);
  const datosFilaChat = (f) => {
    const spans = Array.from(f.querySelectorAll('span[title]'));
    const titulo = (spans[0]?.getAttribute('title') || '').replace(/[\u200e\u200f\u202a-\u202e]/g, '').trim();
    const textos = (f.innerText || '').split('\n').map((x) => x.trim()).filter(Boolean);
    const hora = a24(textos.find((x) => fechaFila(x)) || '');
    const noLeidos = Number((f.querySelector('[aria-label*="no leído"], [aria-label*="unread"]')?.textContent || '').replace(/\D/g, '')) || 0;
    const vista = (spans[1]?.getAttribute('title') || '').trim();
    return { titulo, hora, fecha: fechaFila(hora), noLeidos, vista, clave: `${titulo}|${vista}` };
  };
  const leerMensajes = (n = 40) => Array.from(document.querySelectorAll('#main [data-pre-plain-text]')).slice(-n).map((e) => {
    const pre = a24(e.getAttribute('data-pre-plain-text') || '');
    const m = pre.match(/\[(\d{1,2}:\d{2})[^,]*,\s*(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})\]/);
    const fecha = m ? new Date(Number(m[4].length === 2 ? `20${m[4]}` : m[4]), Number(m[3]) - 1, Number(m[2]), Number(m[1].split(':')[0]), Number(m[1].split(':')[1])).toISOString() : null;
    // Dirección (31-12-2026: los mensajes con foto salían como del cliente): clase, data-id, tics (solo los tiene lo nuestro) o lado derecho.
    const burbuja = e.closest('[data-id]') || e;
    const idM = burbuja.getAttribute?.('data-id') || '';
    const main = document.querySelector('#main')?.getBoundingClientRect();
    const r = e.getBoundingClientRect();
    const dir = e.closest('.message-out') || /(^|_)true_/.test(idM) || burbuja.querySelector?.('[data-icon^="msg-dblcheck"],[data-icon^="msg-check"],[data-icon="msg-time"]') ? 'out' : e.closest('.message-in') || /(^|_)false_/.test(idM) ? 'in' : main && r.width && r.left - main.left > main.width / 2 - 40 ? 'out' : 'in';
    const texto = (e.querySelector('.selectable-text, [data-testid="selectable-text"]')?.innerText || e.innerText || '').trim();
    return { dir, fecha, texto: texto.slice(0, 500) };
  }).filter((x) => x.texto);
  function clasificar(msgs, trabajado) {
    const entrantes = msgs.filter((m) => m.dir === 'in').map((m) => m.texto).join('\n');
    const todo = msgs.map((m) => m.texto).join('\n');
    const etiquetas = ETIQUETAS.filter(([, , re]) => re.test(entrantes)).map(([id]) => id);
    if (!entrantes) etiquetas.push('sin-respuesta');
    else if (msgs.at(-1)?.dir === 'in') etiquetas.push('por-responder');
    if (!trabajado && !TEMA_ADMISION.test(todo)) etiquetas.push('otro');
    if (etiquetas.includes('baja')) return ['baja'];
    return [...new Set(etiquetas)];
  }
  const enEnvio = async () => {
    if (ordenActual && enCurso.size) return true;
    const s = await chrome.storage.local.get(['admisiongoRecorriendo', 'admisiongoEnvioAuto']).catch(() => ({}));
    return Boolean(s.admisiongoRecorriendo || (s.admisiongoEnvioAuto && s.admisiongoEnvioAuto.hasta > Date.now()));
  };
  let barriendo = false;
  // Nombres que deben tener las etiquetas en WhatsApp Business (src/lib/etiquetas.js).
  const NOMBRES_WSP = { 'por-responder': 'Por responder', interesado: 'Interesado', valores: 'Valores / becas', matricula: 'Matrícula / documentos', llamar: 'Pide llamada', 'sin-respuesta': 'Sin respuesta', 'no-interesa': 'No interesado', baja: 'Pidió la baja' };
  const faltanEtiquetas = new Set();
  // Solo agrega etiquetas que ya existen en tu WhatsApp Business con ese nombre; nunca quita ni crea.
  async function etiquetarEnWsp(fila, ids) {
    const buscadas = ids.map((i) => NOMBRES_WSP[i]).filter(Boolean);
    if (!buscadas.length) return;
    const ev = { bubbles: true, cancelable: true, view: window, button: 2 };
    const blanco = fila.querySelector('[role="gridcell"], [tabindex]') || fila;
    blanco.dispatchEvent(new MouseEvent('contextmenu', ev));
    const op = await wait(() => Array.from(document.querySelectorAll('[role="application"] li, [role="menu"] [role="menuitem"], ul li div[role="button"]')).find((e) => visible(e) && /(etiquetar|label chat|etiqueta)/i.test(e.innerText || '')), 2500);
    if (!op) { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return; }
    click(op);
    const dialogo = await wait(() => Array.from(document.querySelectorAll('[role="dialog"]')).find(visible), 4000);
    if (!dialogo) return;
    let cambio = false;
    for (const n of buscadas) {
      const item = Array.from(dialogo.querySelectorAll('[role="checkbox"], label, li, [role="button"]')).find((e) => visible(e) && comparable(e.innerText) === comparable(n));
      if (!item) { faltanEtiquetas.add(n); continue; }
      const caja = item.matches('[role="checkbox"]') ? item : item.querySelector('[role="checkbox"], input[type="checkbox"]') || item;
      const marcada = caja.getAttribute?.('aria-checked') === 'true' || caja.checked === true;
      if (!marcada) { click(caja); cambio = true; await new Promise((r) => setTimeout(r, 250)); }
    }
    const guardar = Array.from(dialogo.querySelectorAll('button, [role="button"]')).find((e) => visible(e) && /^(guardar|save|listo|ok)$/i.test((e.innerText || e.getAttribute('aria-label') || '').trim()));
    if (cambio && guardar) click(guardar);
    else document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await new Promise((r) => setTimeout(r, 500));
  }
  async function barrido({ desde, completo = false, max = 600, etiquetarWsp = false } = {}) {
    if (barriendo) return { error: 'ya hay un barrido en curso' };
    if (respondiendo) return { error: 'hay un recorrido de respuestas en curso: el barrido espera' };
    if (await enEnvio()) return { error: 'hay un envío o un masivo en curso: el barrido espera' };
    const pane = document.querySelector('#pane-side');
    if (!pane) return { error: 'WhatsApp Web no muestra la lista de chats' };
    barriendo = true;
    const limite = desde ? new Date(desde) : new Date(Date.now() - 7 * 864e5);
    const { admisiongoConversaciones: prev = {}, admisiongoTrabajados: trab = {} } = await chrome.storage.local.get(['admisiongoConversaciones', 'admisiongoTrabajados']);
    const conv = { ...prev };
    const hechos = new Set();
    let leidos = 0, saltados = 0, fin = false;
    const estado = (e, extra = {}) => chrome.storage.local.set({ admisiongoBarrido: { estado: e, desde: limite.toISOString(), completo, leidos, saltados, total: Object.keys(conv).length, fecha: Date.now(), ...extra } }).catch(() => {});
    await estado('leyendo');
    show('🔎 barrido', 'leyendo tus conversaciones (solo lectura)');
    try {
      pane.scrollTop = 0; await new Promise((r) => setTimeout(r, 800));
      for (let vuelta = 0; vuelta < 200 && !fin && leidos + saltados < max; vuelta += 1) {
        const filas = filasLista();
        let nuevas = 0;
        for (const f of filas) {
          const d = datosFilaChat(f);
          if (!d.titulo || hechos.has(d.clave)) continue;
          hechos.add(d.clave); nuevas += 1;
          const fijado = Boolean(f.querySelector('[data-icon^="pinned"], [aria-label*="fijado" i], [aria-label*="pinned" i]'));
          if (d.fecha && d.fecha < limite) { if (fijado) continue; fin = true; break; } // la lista va de lo más reciente a lo más antiguo (los fijados no cuentan)
          const dig = d.titulo.replace(/\D/g, '');
          const t9 = /^\+?[\d\s()-]{8,}$/.test(d.titulo) && dig.length >= 9 ? dig.slice(-9) : '';
          const clave = t9 || `n:${d.titulo}`;
          const ya = conv[clave];
          if (ya && ya.vista === d.vista && !completo) { saltados += 1; continue; } // sin cambios desde la última lectura
          if (!completo && d.noLeidos) { saltados += 1; continue; } // se deja sin leer para que lo veas tú
          if (await enEnvio()) { await estado('pausado', { motivo: 'llegó un envío: sigo en el próximo barrido' }); fin = true; break; }
          if (Date.now() - usoHumano < 60000) { await estado('pausado', { motivo: 'estás usando WhatsApp Web: sigo en el próximo barrido' }); fin = true; break; }
          f.scrollIntoView({ block: 'center' });
          const objetivo = f.querySelector('[role="gridcell"], [tabindex]') || f;
          const ev = { bubbles: true, cancelable: true, view: window };
          objetivo.dispatchEvent(new MouseEvent('mousedown', ev)); objetivo.dispatchEvent(new MouseEvent('mouseup', ev)); objetivo.click();
          await wait(() => comparable(header()).includes(comparable(d.titulo).slice(0, 12)) && document.querySelector('#main [data-pre-plain-text]'), 6000, 200);
          await new Promise((r) => setTimeout(r, 700));
          const msgs = leerMensajes();
          const etiquetas = clasificar(msgs, Boolean(t9 && trab[t9]));
          const ultIn = [...msgs].reverse().find((m) => m.dir === 'in');
          conv[clave] = { telefono: t9, nombre: t9 ? '' : d.titulo, vista: d.vista, hora: d.hora, fecha: Date.now(), etiquetas, ultimoIn: ultIn ? ultIn.texto.slice(0, 300) : '', ultimo: msgs.at(-1) || null, mensajes: msgs.slice(-8).map((x) => ({ ...x, texto: x.texto.slice(0, 300) })) };
          if (etiquetarWsp && etiquetas.length && !etiquetas.includes('otro')) await etiquetarEnWsp(f, etiquetas).catch(() => {});
          leidos += 1;
          if (etiquetas.includes('baja') && t9) { const frase = (msgs.filter((x) => x.dir === 'in').map((x) => x.texto).find((x) => BAJA.test(x)) || '').slice(0, 120); chrome.runtime.sendMessage({ tipo: 'st-no-contactar', telefono: t9, frase, origen: 'whatsapp' }).catch(() => {}); }
          if (leidos % 5 === 0) { await chrome.storage.local.set({ admisiongoConversaciones: conv }).catch(() => {}); await estado('leyendo'); show('🔎 barrido', `${leidos} conversaciones leídas`); }
          await new Promise((r) => setTimeout(r, 1500 + Math.random() * 1500));
        }
        if (fin) break;
        const antes = pane.scrollTop;
        pane.scrollTop += pane.clientHeight * 0.8;
        await new Promise((r) => setTimeout(r, 1200));
        if (pane.scrollTop === antes && !nuevas) break; // fin de la lista
      }
      await chrome.storage.local.set({ admisiongoConversaciones: conv });
      await estado('listo', faltanEtiquetas.size ? { motivo: `crea en WhatsApp Business estas etiquetas para marcarlas allá: ${[...faltanEtiquetas].join(', ')}` } : {});
      show('✓ barrido listo', `${leidos} leídas · ${saltados} sin cambios o sin leer`);
      return { ok: true, leidos, saltados };
    } catch (e) {
      await estado('error', { motivo: e.message });
      return { error: e.message };
    } finally { barriendo = false; document.querySelector('#pane-side') && (document.querySelector('#pane-side').scrollTop = 0); }
  }
  chrome.runtime.onMessage.addListener((m, _s, responder) => {
    if (m?.tipo !== 'st-barrido') return false;
    barrido(m).then(() => {}).catch(() => {});
    responder({ ok: true, msg: 'barrido iniciado' });
    return false;
  });
  // Barrido automático cada 45 min: solo chats que cambiaron, sin abrir los que tienes sin leer.
  let usoHumano = 0;
  ['keydown', 'mousedown', 'wheel'].forEach((t) => document.addEventListener(t, (e) => { if (e.isTrusted) usoHumano = Date.now(); }, true));
  setInterval(() => { if (!barriendo && Date.now() - usoHumano > 5 * 60000) barrido({ completo: false, max: 60, etiquetarWsp: true }).catch(() => {}); }, 45 * 60000);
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
      if (nuestro || f.querySelector('[data-icon*="check"], [data-icon^="status-"], [data-icon="msg-time"], [data-icon*="tick"], [data-icon*="clock"]')) continue; // el último mensaje lo enviamos nosotros
      // 31-12-2026: WhatsApp Business marca el estado con aria-label («Leído», «Entregado», «Enviado»), no siempre con data-icon.
      if (Array.from(f.querySelectorAll('[aria-label]')).some((e) => /^\s*(le[ií]do|entregado|enviado|pendiente|read|delivered|sent|pending)\s*$/i.test(e.getAttribute('aria-label') || ''))) continue;
      const vista = (spans[1]?.getAttribute('title') || spans.at(-1)?.getAttribute('title') || '').trim();
      if (/^(tú|tu|you)\s*:/i.test(vista) || /^(tú|tu|you)\s*:/i.test((f.innerText || '').split('\n').map((x) => x.trim()).filter(Boolean)[2] || '')) continue;
      // 31-12-2026 («Por responder» mostraba mis propios mensajes): se cruza con el detector de las marcas, con lo que
      // enviamos (historial de AdmisionGo y de la extensión) y con nuestra presentación.
      try { if (ultimoEsNuestro(f) || vistaNuestra(dig.slice(-9), vista)) continue; } catch { /* aún no carga */ }
      if (/\bsoy\s+\S+(\s+\S+)?,?\s+(ejecutiv\S*\s+de\s+admisi\S*\s+)?de\s+santo\s+tom/i.test(vista)) continue;
      const textos = (f.innerText || '').split('\n').map((x) => x.trim()).filter(Boolean);
      const hora = textos.find((x) => /^(\d{1,2}:\d{2}|ayer|hoy|lunes|martes|miércoles|jueves|viernes|sábado|domingo|\d{1,2}[/-]\d{1,2}[/-]\d{2,4})/i.test(x)) || '';
      const noLeidos = Number((f.querySelector('[aria-label*="no leído"], [aria-label*="unread"]')?.textContent || '').replace(/\D/g, '')) || 0;
      out.push({ telefono: dig.slice(-9), titulo, texto: vista.slice(0, 400) || textos.slice(2, 4).join(' ').slice(0, 400), hora: a24(hora), noLeidos });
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
    try { const r = await chrome.runtime.sendMessage({ tipo: 'st-leer-portapapeles' }); if (!r?.ok) throw new Error(r?.error || ''); texto = formatoIA(r.texto); } catch { show('error', 'el navegador no dejó leer lo copiado: pega con Ctrl+V', '#8b1e2d'); return; }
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
  // ---------- Responder con IA, botón flotante sobre el chat (Eduardo, 31-12-2026) ----------
  // Lee la conversación abierta, AdmisionGo junta el historial completo y arma la respuesta (gratis con las
  // plantillas o con Claude si está configurado). La deja escrita en el chat: el ejecutivo revisa y presiona Enviar.
  const TIPOS_IA = [['', 'Automática (según lo que escribió)'], ['remarketing|beca', 'Beca'], ['cotizacion', 'Valores'], ['beneficios', 'Financiamiento'], ['remarketing|requisitos', 'Requisitos'], ['remarketing|matricula', 'Comenzar matrícula'], ['remarketing|trabajar', 'Modalidad y horarios'], ['presentacion_carrera', 'Info de la carrera'], ['seguimiento', 'Seguimiento'], ['remarketing|retomar', 'Retomar contacto'], ['consultas', 'Responder consulta']];
  // 31-12-2026: sin foto, el círculo del contacto muestra una letra («E») y se leía como nombre: se salta todo texto de 1-2 letras.
  const tituloChat = () => { const h = document.querySelector('#main header'); if (!h) return ''; const limpio = (t) => String(t || '').replace(/[\u200e\u200f\u202a-\u202e]/g, '').trim(); const cands = [...Array.from(h.querySelectorAll('span[title]')).map((e) => e.getAttribute('title')), ...(h.innerText || '').split('\n')].map(limpio).filter((t) => t.length > 2); return cands.find((t) => digits(t).length >= 8) || cands[0] || ''; };
  // Mismo chat (31-12-2026): se compara por número cuando hay; el encabezado cambia solo («en línea», «escribiendo…»).
  const claveChat = (t) => { const d = digits(t).slice(-9); return d.length === 9 ? d : String(t || '').toLowerCase().replace(/\s+/g, ' ').trim(); };
  // Si antes había número, basta con que el encabezado completo lo siga mostrando (el span con «title» a veces es otro).
  const mismoChat = (antes) => { const k = claveChat(antes); if (/^\d{9}$/.test(k)) return digits(document.querySelector('#main header')?.innerText || '').includes(k) || claveChat(tituloChat()) === k; return claveChat(tituloChat()) === k; };
  async function responderConIA({ categoria = '', silencioso = false, soloTexto = false } = {}) {
    const box = messageBox();
    if (!box) return { ok: false, motivo: 'Abre primero el chat del cliente.' };
    const titulo = tituloChat();
    const tel = digits(titulo).length >= 8 ? digits(titulo) : '';
    const baja = bajaEnChat();
    if (baja) { if (tel) chrome.runtime.sendMessage({ tipo: 'st-no-contactar', telefono: tel, frase: baja, origen: 'whatsapp' }).catch(() => {}); return { ok: false, baja: true, motivo: `Pidió la baja («${baja}»): no se le responde. Queda en «No contactar».` }; }
    if (valueOf(box).trim()) return { ok: false, motivo: 'El chat ya tiene un texto escrito: bórralo o envíalo antes.' };
    const mensajes = leerMensajes(60);
    const [cat, sub] = categoria.split('|');
    const r = await chrome.runtime.sendMessage({ tipo: 'st-ia-pedir', telefono: tel, titulo, mensajes, categoria: cat || '', sub: sub || '' }).catch((e) => ({ ok: false, motivo: e.message }));
    if (!r?.ok) return r || { ok: false, motivo: 'Sin respuesta de AdmisionGo.' };
    // No le interesa (31-12-2026, «Mi hijo no estudiará ingeniería»): no se insiste; el chat queda «No trabajar» (se quita con «Quitar marca»).
    if (r.clasificacion === 'no interesado' && !categoria) { if (tel) chrome.runtime.sendMessage({ tipo: 'st-clasificar-chat', telefono: tel, estado: 'no' }).catch(() => {}); return { ...r, ok: false, motivo: 'Dijo que no le interesa: no le preparé nada y lo marqué «No trabajar». Si quieres ofrecerle otra carrera, elige el tipo de respuesta y vuelve a presionar.' }; }
    if (r.clasificacion === 'baja') { if (tel) chrome.runtime.sendMessage({ tipo: 'st-no-contactar', telefono: tel, frase: 'pidió la baja (detectado al responder con IA)', origen: 'whatsapp' }).catch(() => {}); return { ...r, ok: false, baja: true, motivo: 'Pidió la baja: no se le responde. Queda en «No contactar».' }; }
    if (!r.texto) return { ...r, ok: false, motivo: (r.avisos || []).join(' ') || 'No hay respuesta para este chat.' };
    if (!mismoChat(titulo)) return { ok: false, motivo: 'Cambiaste de chat mientras se armaba la respuesta: no la escribí.' };
    if (soloTexto) return { ...r, titulo, telefono: tel }; // la cápsula la muestra en la pizarra para editarla
    if (!await write(box, r.texto)) return { ok: false, motivo: 'No pude escribir en el chat.' };
    if (!silencioso) destacarEnviar();
    // Al presionar Enviar lo detecta el vigía de respuestas (abajo): historial al tiro y tipificación agrupada por hora.
    vrIA = { tel: tel.slice(-9), t: Date.now() };
    return r;
  }
  globalThis.__admisionGoResponderIA = responderConIA;
  const flot = document.createElement('div');
  flot.id = 'admisiongo-ia-flotante';
  // Colores de WhatsApp, letra grande y clara; arriba del chat (no tapa la conversación) y se puede arrastrar.
  flot.style.cssText = 'position:fixed;z-index:9999;display:none;flex-direction:column;gap:6px;padding:8px 10px 10px;border-radius:14px;background:#005C4B;color:#FFFFFF;font:500 14px "Segoe UI",Roboto,Arial,sans-serif;box-shadow:0 6px 20px rgba(11,20,26,.35);max-width:480px;user-select:none';
  const asa = document.createElement('div');
  asa.title = 'Arrástrame para moverme';
  asa.style.cssText = 'display:flex;align-items:center;gap:8px;cursor:move;font:700 13px "Segoe UI",Roboto,Arial,sans-serif;color:#D9FDD3';
  asa.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="#25D366" aria-hidden="true"><path d="M20.5 3.5A11 11 0 0 0 3.2 17.3L2 22l4.8-1.2A11 11 0 0 0 20.5 3.5zM8.5 7.5c.3-.6.6-.6 1-.6h.6c.2 0 .4.1.5.4l.8 1.9c.1.2 0 .5-.1.6l-.6.7c.6 1.2 1.6 2.2 2.8 2.8l.7-.6c.2-.2.4-.2.6-.1l1.9.8c.3.1.4.3.4.5v.6c0 .4 0 .7-.6 1-1.4.8-3.6.3-5.6-1.7s-2.5-4.2-1.4-5.7z"/></svg><span>AdmisionGo · Responder con IA</span><span style="margin-left:auto;opacity:.7;letter-spacing:2px">⋮⋮</span>';
  const fila = document.createElement('div');
  fila.style.cssText = 'display:flex;align-items:center;gap:8px';
  const btnIA = document.createElement('button');
  btnIA.type = 'button';
  btnIA.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="#FFFFFF" aria-hidden="true" style="vertical-align:-3px;margin-right:6px"><path d="M20.5 3.5A11 11 0 0 0 3.2 17.3L2 22l4.8-1.2A11 11 0 0 0 20.5 3.5zM8.5 7.5c.3-.6.6-.6 1-.6h.6c.2 0 .4.1.5.4l.8 1.9c.1.2 0 .5-.1.6l-.6.7c.6 1.2 1.6 2.2 2.8 2.8l.7-.6c.2-.2.4-.2.6-.1l1.9.8c.3.1.4.3.4.5v.6c0 .4 0 .7-.6 1-1.4.8-3.6.3-5.6-1.7s-2.5-4.2-1.4-5.7z"/></svg>Responder con IA';
  btnIA.title = 'Lee esta conversación y el historial de AdmisionGo, y deja escrita la respuesta. No envía: tú presionas Enviar.';
  btnIA.style.cssText = 'border:0;border-radius:20px;padding:8px 16px;background:#00A884;color:#FFFFFF;font:700 14px "Segoe UI",Roboto,Arial,sans-serif;cursor:pointer;white-space:nowrap';
  const selIA = document.createElement('select');
  selIA.title = 'Cambia el tipo de respuesta';
  selIA.style.cssText = 'border:1px solid #00A884;border-radius:20px;padding:7px 10px;font:500 14px "Segoe UI",Roboto,Arial,sans-serif;background:#FFFFFF;color:#111B21;max-width:200px;cursor:pointer';
  for (const [v, t] of TIPOS_IA) { const o = document.createElement('option'); o.value = v; o.textContent = t; selIA.appendChild(o); }
  const infoIA = document.createElement('div');
  infoIA.style.cssText = 'font:400 13px "Segoe UI",Roboto,Arial,sans-serif;line-height:1.35;color:#FFFFFF';
  fila.append(btnIA, selIA);
  // Pizarra (31-12-2026): el texto para el cliente en grande, editable, antes de pasarlo al chat.
  const piz = document.createElement('div');
  piz.style.cssText = 'display:none;flex-direction:column;gap:8px';
  const pizTxt = document.createElement('textarea');
  pizTxt.spellcheck = true;
  pizTxt.style.cssText = 'width:440px;max-width:calc(100vw - 60px);min-height:190px;max-height:55vh;resize:vertical;box-sizing:border-box;padding:12px 14px;border:0;border-radius:10px;background:#FFFFFF;color:#111B21;font:400 16px/1.45 "Segoe UI",Roboto,Arial,sans-serif;user-select:text;outline:2px solid #25D366';
  const pizFila = document.createElement('div');
  pizFila.style.cssText = 'display:flex;gap:8px;align-items:center';
  const pizOk = document.createElement('button'); pizOk.type = 'button'; pizOk.textContent = 'Pasar al chat';
  pizOk.title = 'Escribe este texto en el chat. Tú presionas Enviar; al enviarlo se anota y se tipifica.';
  pizOk.style.cssText = btnIA.style.cssText;
  const pizNo = document.createElement('button'); pizNo.type = 'button'; pizNo.textContent = 'Descartar';
  pizNo.style.cssText = 'border:1px solid #D9FDD3;border-radius:20px;padding:7px 14px;background:transparent;color:#FFFFFF;font:600 14px "Segoe UI",Roboto,Arial,sans-serif;cursor:pointer';
  const pizCuenta = document.createElement('span'); pizCuenta.style.cssText = 'margin-left:auto;font:400 12px "Segoe UI",Roboto,Arial,sans-serif;color:#D9FDD3';
  pizFila.append(pizOk, pizNo, pizCuenta);
  piz.append(pizTxt, pizFila);
  let pizChat = '';
  const contar = () => { const n = pizTxt.value.trim().split(/\s+/).filter(Boolean).length; pizCuenta.textContent = `${n} palabras`; };
  pizTxt.addEventListener('input', contar);
  // Que WhatsApp no se lleve las teclas (manda lo que escribes a su caja de mensaje).
  for (const ev of ['keydown', 'keyup', 'keypress', 'paste', 'beforeinput']) pizTxt.addEventListener(ev, (e) => e.stopPropagation());
  const cerrarPiz = () => { piz.style.display = 'none'; pizTxt.value = ''; pizChat = ''; };
  pizNo.addEventListener('click', () => { cerrarPiz(); infoIA.textContent = 'Descartado: no se escribió nada.'; });
  pizOk.addEventListener('click', async () => {
    const texto = pizTxt.value.trim();
    if (!texto) { infoIA.textContent = 'La pizarra está vacía.'; return; }
    if (!mismoChat(pizChat)) { infoIA.textContent = 'Cambiaste de chat: vuelve al chat de este cliente o descarta el texto.'; return; }
    const box = messageBox();
    if (!box) { infoIA.textContent = 'No encuentro la caja de mensaje del chat.'; return; }
    if (valueOf(box).trim()) { infoIA.textContent = 'El chat ya tiene un texto escrito: bórralo o envíalo antes.'; return; }
    if (!await write(box, texto)) { infoIA.textContent = 'No pude escribir en el chat.'; return; }
    vrIA = { tel: digits(pizChat).slice(-9), t: Date.now() };
    destacarEnviar();
    cerrarPiz();
    infoIA.textContent = 'Listo en el chat: revisa y presiona Enviar. Al enviarlo se anota en AdmisionGo y se tipifica en el CRM a la hora.';
  });
  flot.append(asa, fila, piz, infoIA);
  // «Atender solo desde el más antiguo» (Eduardo, 31-12-2026): baja al final de la lista, y de abajo hacia arriba
  // responde con IA a los que te escribieron, revisa que no tenga avisos, la pasa al chat y la envía, con pausas y reloj.
  const btnSolo = document.createElement('button');
  btnSolo.type = 'button'; btnSolo.textContent = 'Atender solo, desde el más antiguo';
  btnSolo.title = 'Solo a quienes te escribieron y no les hablaste hoy. Envía solo si la respuesta está completa e interesado; lo dudoso queda preparado. Máximo 30 al día con el masivo; pausas con reloj.';
  btnSolo.style.cssText = 'border:0;border-radius:20px;padding:7px 12px;background:#F26549;color:#FFFFFF;font:700 14px "Segoe UI",Roboto,Arial,sans-serif;cursor:pointer;white-space:nowrap';
  btnSolo.addEventListener('click', async () => {
    if (respondiendo) { detenerResp = true; btnSolo.textContent = 'Deteniendo…'; return; }
    const { admisiongoRespAuto: cfg = {} } = await chrome.storage.local.get('admisiongoRespAuto').catch(() => ({}));
    btnSolo.textContent = 'Detener atención'; infoIA.textContent = 'Atendiendo solo desde el más antiguo. Puedes mirar; si usas WhatsApp, espera a que lo sueltes.';
    chrome.runtime.sendMessage({ tipo: 'st-log', entrada: { t: Date.now(), pagina: 'whatsapp', stage: 'atender solo', detail: 'lanzado desde la cápsula (desde el más antiguo, con envío)' } }).catch(() => {});
    const r = await recorridoRespuestas({ origen: 'pc', soloEscribieron: true, enviarSolo: true, desdeAbajo: true, max: Number(cfg.max) || 30, sinRespuestaDias: Number(cfg.sinRespuestaDias) || 2 }).catch((e) => ({ error: e.message }));
    btnSolo.textContent = 'Atender solo, desde el más antiguo';
    if (r?.error) infoIA.textContent = `No partió: ${r.error}`;
  });
  fila.appendChild(btnSolo);
  // «Tipificar en CRM» (31-12-2026): tipifica al tiro lo que le escribiste hoy a este cliente (sin esperar la hora).
  const btnTip = document.createElement('button');
  btnTip.type = 'button'; btnTip.textContent = 'Tipificar en CRM';
  btnTip.title = 'Tipifica ahora en el CRM (Contactado + nota) con lo que le escribiste hoy a este cliente';
  btnTip.style.cssText = 'border:1px solid #D9FDD3;border-radius:20px;padding:7px 12px;background:transparent;color:#FFFFFF;font:600 14px "Segoe UI",Roboto,Arial,sans-serif;cursor:pointer;white-space:nowrap';
  fila.appendChild(btnTip);
  // «Trabajar mañana» / «No trabajar» (31-12-2026): clasificación a mano de cada chat. Queda en el archivo común de
  // Documentos (sobrevive a reinstalar), en el registro de la extensión y en el historial del cliente en AdmisionGo.
  const filaClas = document.createElement('div');
  filaClas.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;margin-top:6px';
  const btnClas = (texto, estado, titulo) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = texto; b.title = titulo;
    b.style.cssText = 'border:1px solid #D9FDD3;border-radius:20px;padding:5px 11px;background:transparent;color:#FFFFFF;font:600 13px "Segoe UI",Roboto,Arial,sans-serif;cursor:pointer;white-space:nowrap';
    b.addEventListener('click', async () => {
      const tel = digits(tituloChat()).slice(-9);
      if (tel.length !== 9) { infoIA.textContent = 'Abre el chat de un cliente (número sin guardar).'; return; }
      const r = await chrome.runtime.sendMessage({ tipo: 'st-clasificar-chat', telefono: tel, estado }).catch((e) => ({ error: e.message }));
      infoIA.textContent = r?.error ? `No se pudo guardar: ${r.error}` : r?.msg || 'Guardado.';
      if (!r?.error) btnVolver.style.display = '';
    });
    return b;
  };
  filaClas.append(
    btnClas('Trabajar mañana', 'manana', 'Lo deja marcado para mañana en la lista de chats'),
    btnClas('No trabajar', 'no', 'Lo deja apagado en la lista (si el cliente te escribe, vuelve a salir «Responder»)'),
    btnClas('Quitar marca', 'ninguna', 'Borra la clasificación de este chat'),
  );
  // 31-12-2026: después de clasificar, volver al listado «Por responder» de AdmisionGo (Inicio) sin buscar la pestaña.
  const btnVolver = document.createElement('button'); btnVolver.type = 'button'; btnVolver.textContent = 'Volver al listado de AdmisionGo';
  btnVolver.title = 'Abre la pestaña WhatsApp de AdmisionGo (Por responder) en la pestaña que ya tienes';
  btnVolver.style.cssText = 'border:0;border-radius:20px;padding:5px 12px;background:#F26549;color:#FFFFFF;font:700 13px "Segoe UI",Roboto,Arial,sans-serif;cursor:pointer;white-space:nowrap';
  btnVolver.addEventListener('click', () => { chrome.runtime.sendMessage({ tipo: 'st-ir', destino: 'admisiongo', ruta: '/whatsapp' }).catch(() => {}); });
  filaClas.append(btnVolver);
  flot.insertBefore(filaClas, infoIA);
  btnTip.addEventListener('click', async () => {
    const titulo = tituloChat(); const tel = digits(titulo).slice(-9);
    const avisoBtn = (t, ms = 5000) => { btnTip.textContent = t; setTimeout(() => { btnTip.textContent = 'Tipificar en CRM'; }, ms); };
    if (tel.length !== 9) { infoIA.textContent = 'Abre el chat de un cliente (número sin guardar): no sé a quién tipificar.'; avisoBtn('Sin número: abre un chat de cliente'); return; }
    const hoy = new Date().toDateString();
    const hh = (f) => new Date(f).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    const textos = leerMensajes(60).filter((m) => m.dir === 'out' && m.fecha && new Date(m.fecha).toDateString() === hoy).map((m) => `${hh(m.fecha)} ${m.texto.slice(0, 400)}`).slice(-12);
    // 31-12-2026 («ese botón no hace nada»): con solo ficha/foto no hay texto legible; igual se tipifica (tipificar siempre).
    if (!textos.length) textos.push('Contacto por WhatsApp Web (ficha o mensaje sin texto legible).');
    btnTip.disabled = true; btnTip.textContent = 'Tipificando…';
    const r = await chrome.runtime.sendMessage({ tipo: 'st-tipificar-ahora', telefono: tel, textos }).catch((e) => ({ error: e.message }));
    btnTip.disabled = false; avisoBtn(r?.error ? 'No se pudo: mira el aviso' : '✓ Enviado al CRM', 6000);
    infoIA.textContent = r?.error ? `No se pudo tipificar: ${r.error}` : `Tipificando en el CRM con ${textos.length} ${textos.length === 1 ? 'mensaje' : 'mensajes'} de hoy. Ya no se repetirá a la hora.`;
  });

  document.documentElement.appendChild(flot);
  // Posición: la que dejaste al arrastrar (se recuerda); si no, arriba a la derecha del chat, bajo su encabezado.
  let posIA = null;
  chrome.storage.local.get('admisiongoPosIA').then((r) => { posIA = r.admisiongoPosIA || null; }).catch(() => {});
  let arrastre = null;
  asa.addEventListener('mousedown', (e) => { const r = flot.getBoundingClientRect(); arrastre = { dx: e.clientX - r.left, dy: e.clientY - r.top }; e.preventDefault(); });
  document.addEventListener('mousemove', (e) => {
    if (!arrastre) return;
    const x = Math.min(window.innerWidth - flot.offsetWidth - 4, Math.max(4, e.clientX - arrastre.dx));
    const y = Math.min(window.innerHeight - flot.offsetHeight - 4, Math.max(4, e.clientY - arrastre.dy));
    posIA = { x, y }; flot.style.left = `${x}px`; flot.style.top = `${y}px`; flot.style.right = 'auto';
  });
  document.addEventListener('mouseup', () => { if (arrastre) { arrastre = null; chrome.storage.local.set({ admisiongoPosIA: posIA }).catch(() => {}); } });
  asa.addEventListener('dblclick', () => { posIA = null; chrome.storage.local.remove('admisiongoPosIA').catch(() => {}); });
  btnIA.addEventListener('click', async () => {
    btnIA.dataset.html = btnIA.innerHTML; btnIA.disabled = true; btnIA.textContent = 'Armando…'; infoIA.textContent = 'leyendo la conversación y el historial…';
    const r = await responderConIA({ categoria: selIA.value, soloTexto: true }).catch((e) => ({ ok: false, motivo: e.message }));
    btnIA.disabled = false; btnIA.innerHTML = btnIA.dataset.html;
    if (r.ok) { pizTxt.value = r.texto; pizChat = r.titulo; piz.style.display = 'flex'; contar(); pizTxt.focus(); }
    infoIA.textContent = r.ok ? `${r.intencion}${r.plantilla && r.motor !== 'claude' ? ` · ${r.plantilla}` : ''} · ${r.motor === 'claude' ? 'Claude' : 'plantilla'}${r.avisos?.length ? ` · ${r.avisos.join(' ')}` : ''}. Edítalo si quieres y presiona «Pasar al chat».` : r.motivo;
    show(r.ok ? 'respuesta con IA preparada' : 'responder con IA', infoIA.textContent, r.ok ? '#073b35' : '#8b1e2d');
  });
  let ultimoChat = '';
  setInterval(() => {
    const footer = document.querySelector('#main footer');
    // Oculta mientras se prepara una ficha o malla (31-12-2026: la pizarra se cruzaba con el texto de la ficha).
    if (!footer || !visible(footer) || (ordenActual && enCurso.size)) { flot.style.display = 'none'; return; }
    flot.style.display = 'flex';
    if (arrastre) return;
    if (posIA) { flot.style.left = `${Math.min(window.innerWidth - flot.offsetWidth - 4, posIA.x)}px`; flot.style.top = `${Math.min(window.innerHeight - flot.offsetHeight - 4, posIA.y)}px`; flot.style.right = 'auto'; }
    else { const hd = document.querySelector('#main header')?.getBoundingClientRect(); const m = document.querySelector('#main')?.getBoundingClientRect(); if (hd && m) { flot.style.left = 'auto'; flot.style.right = `${Math.max(8, window.innerWidth - m.right + 16)}px`; flot.style.top = `${hd.bottom + 10}px`; } }
    const t = tituloChat();
    if (t !== ultimoChat) { ultimoChat = t; infoIA.textContent = ''; selIA.value = ''; if (pizChat && pizChat !== t) cerrarPiz(); }
  }, 700);
  // ---------- Recorrido de respuestas (Eduardo, 31-12-2026) ----------
  // Recorre los chats de clientes (números sin guardar), y en cada uno deja escrita la respuesta con IA:
  //  - el cliente escribió y espera respuesta → respuesta según lo que pidió;
  //  - le escribimos y no contestó en N días → seguimiento (si alguna vez respondió) o retomar contacto (si nunca).
  // NUNCA presiona Enviar: WhatsApp guarda cada texto como borrador en su chat y el ejecutivo lo revisa y envía.
  // Clasifica a cada cliente (interesado, no interesado, baja, sin respuesta) y deja el resumen del flujo.
  let respondiendo = false;
  let detenerResp = false;
  // soloEscribieron (31-12-2026, «responder a todos los que me escribieron, menos a los que les hablé hoy»): solo chats
  // donde el cliente escribió último y a los que no les escribiste hoy.
  const TOPE_ENVIO_SOLO = 30;
  // Reloj visible en cada pausa (Eduardo, 31-12-2026: «debe aparecer el reloj y el aviso… para que no nos dé la ansiedad»).
  async function esperaVisible(ms, titulo, por = 'pausa para que WhatsApp no te bloquee') {
    const finE = Date.now() + ms;
    while (Date.now() < finE && !detenerResp) {
      const r = Math.ceil((finE - Date.now()) / 1000);
      show(titulo, `⏱ ${r >= 60 ? `${Math.floor(r / 60)} min ${r % 60} s` : `${r} s`} · ${por}`);
      await new Promise((res) => setTimeout(res, 1000));
    }
  }
  // Orden «desde el más antiguo»: baja hasta el final de la lista (o hasta el límite de días) y anota los chats de clientes;
  // después los atiende de abajo hacia arriba, así el que lleva más tiempo esperando va primero.
  async function armarColaDesdeAbajo(pane, limite) {
    const cola = []; const vistos = new Set();
    show('⬇ bajando al final de la lista', 'busco al cliente que lleva más tiempo esperando');
    for (let i = 0; i < 300 && !detenerResp; i += 1) {
      let corte = false;
      for (const f of filasLista()) {
        const d = datosFilaChat(f);
        if (!d.titulo || vistos.has(d.titulo)) continue;
        vistos.add(d.titulo);
        const fijado = Boolean(f.querySelector('[data-icon^="pinned"], [aria-label*="fijado" i], [aria-label*="pinned" i]'));
        if (d.fecha && d.fecha < limite) { if (fijado) continue; corte = true; break; }
        if (!/^\+?[\d\s()-]{8,}$/.test(d.titulo) || d.titulo.replace(/\D/g, '').length < 9) continue;
        cola.push(d.titulo);
      }
      const antes = pane.scrollTop;
      pane.scrollTop += pane.clientHeight * 0.8;
      await new Promise((r) => setTimeout(r, 700));
      if (corte || pane.scrollTop === antes) break;
    }
    return cola;
  }
  async function filaPorTitulo(pane, titulo) {
    for (let i = 0; i < 80; i += 1) {
      const f = filasLista().find((x) => datosFilaChat(x).titulo === titulo);
      if (f) return f;
      if (pane.scrollTop <= 0) { if (i > 0 && i < 40) { pane.scrollTop = pane.scrollHeight; i = 40; } else return null; } else pane.scrollTop -= pane.clientHeight * 0.8;
      await new Promise((r) => setTimeout(r, 450));
    }
    return null;
  }
  async function recorridoRespuestas({ max = 30, dias = 30, sinRespuestaDias = 2, origen = 'pc', soloEscribieron = false, enviarSolo = false, desdeAbajo = soloEscribieron } = {}) {
    if (respondiendo) return { error: 'ya hay un recorrido de respuestas en curso' };
    if (barriendo) return { error: 'hay un barrido en curso: el recorrido parte cuando termine' };
    if (await enEnvio()) return { error: 'hay un envío o un masivo en curso: el recorrido espera' };
    const pane = document.querySelector('#pane-side');
    if (!pane) return { error: 'WhatsApp Web no muestra la lista de chats' };
    respondiendo = true; detenerResp = false;
    const inicio = Date.now();
    const limite = new Date(Date.now() - dias * 864e5);
    const items = []; const hechos = new Set();
    const cuenta = () => ({ preparados: items.filter((i) => i.accion === 'preparado').length, bajas: items.filter((i) => i.clasificacion === 'baja').length, interesados: items.filter((i) => i.clasificacion === 'interesado').length, noInteresados: items.filter((i) => i.clasificacion === 'no interesado').length, sinRespuesta: items.filter((i) => i.clasificacion === 'sin respuesta').length, saltados: items.filter((i) => i.accion === 'saltado').length, enviados: items.filter((i) => i.accion === 'enviado').length });
    const estado = (e, extra = {}) => chrome.storage.local.set({ admisiongoRecorridoResp: { estado: e, origen, inicio, fecha: Date.now(), max, ...cuenta(), items: items.slice(-200), ...extra } }).catch(() => {});
    await estado('respondiendo');
    show('✍ recorrido de respuestas', 'dejo escritas las respuestas; no envío nada');
    let fin = false; let motivo = '';
    try {
      pane.scrollTop = 0; await new Promise((r) => setTimeout(r, 800));
      const cola = desdeAbajo ? await armarColaDesdeAbajo(pane, limite) : [];
      if (desdeAbajo) show('⬆ atiendo desde el más antiguo', `${cola.length} chats de clientes en la lista`);
      for (let vuelta = 0; vuelta < (desdeAbajo ? 1500 : 200) && !fin; vuelta += 1) {
        let nuevas = 0;
        let lote = filasLista();
        if (desdeAbajo) { if (!cola.length) break; const fl = await filaPorTitulo(pane, cola.pop()); lote = fl ? [fl] : []; }
        for (const f of lote) {
          if (detenerResp) { fin = true; motivo = 'detenido por ti'; break; }
          if (cuenta().preparados >= max) { fin = true; motivo = `llegué al máximo de ${max} respuestas`; break; }
          const d = datosFilaChat(f);
          if (!d.titulo || hechos.has(d.clave)) continue;
          hechos.add(d.clave); nuevas += 1;
          const fijado = Boolean(f.querySelector('[data-icon^="pinned"], [aria-label*="fijado" i], [aria-label*="pinned" i]'));
          if (!desdeAbajo && d.fecha && d.fecha < limite) { if (fijado) continue; fin = true; break; }
          const dig = d.titulo.replace(/\D/g, '');
          if (!/^\+?[\d\s()-]{8,}$/.test(d.titulo) || dig.length < 9) continue; // solo clientes (números sin guardar)
          if (await enEnvio()) { fin = true; motivo = 'llegó un envío: sigo en el próximo recorrido'; break; }
          // 31-12-2026: antes se cortaba al tiro si alguien había tocado WhatsApp en el último minuto (la orden del celular
          // no hacía nada). Ahora solo se detiene si usas WhatsApp Web DESPUÉS de que el recorrido partió.
          // 31-12-2026 (se cortaba al lanzarlo desde el PC): si usas WhatsApp Web, el recorrido ESPERA a que lo sueltes
          // (20 s sin tocarlo) y sigue solo; se detiene solo si lo sigues usando más de 10 minutos.
          if (usoHumano > inicio + 1500 && Date.now() - usoHumano < 20000) {
            show('✍ recorrido en pausa', 'estás usando WhatsApp Web: sigo apenas lo sueltes');
            await estado('respondiendo', { motivo: 'en pausa: estás usando WhatsApp Web' });
            const t0 = Date.now();
            while (Date.now() - usoHumano < 20000 && Date.now() - t0 < 10 * 60000 && !detenerResp) await new Promise((r) => setTimeout(r, 2000));
            if (detenerResp) { fin = true; motivo = 'detenido por ti'; break; }
            if (Date.now() - usoHumano < 20000) { fin = true; motivo = `lo detuve porque seguiste usando WhatsApp Web 10 minutos (desde las ${new Date(t0).toLocaleTimeString('es-CL', { hourCycle: 'h23', hour: '2-digit', minute: '2-digit' })})`; break; }
          }
          // Dedo (31-12-2026): marca en la lista el chat que se está atendiendo y lo avisa a AdmisionGo.
          document.querySelectorAll('.admisiongo-dedo').forEach((x) => x.remove());
          { const dedo = document.createElement('span'); dedo.className = 'admisiongo-dedo'; dedo.textContent = '👉'; dedo.title = 'AdmisionGo está atendiendo este chat'; dedo.style.cssText = 'position:absolute;left:-2px;top:50%;transform:translateY(-50%);z-index:3;font-size:26px;pointer-events:none;filter:drop-shadow(0 1px 2px rgba(0,0,0,.35))'; if (getComputedStyle(f).position === 'static') f.style.position = 'relative'; f.appendChild(dedo); }
          await estado('respondiendo', { actual: { titulo: d.titulo, telefono: dig.slice(-9), desde: Date.now() } });
          f.scrollIntoView({ block: 'center' });
          const objetivo = f.querySelector('[role="gridcell"], [tabindex]') || f;
          const ev = { bubbles: true, cancelable: true, view: window };
          objetivo.dispatchEvent(new MouseEvent('mousedown', ev)); objetivo.dispatchEvent(new MouseEvent('mouseup', ev)); objetivo.click();
          await wait(() => comparable(header()).includes(comparable(d.titulo).slice(0, 12)) && document.querySelector('#main [data-pre-plain-text]'), 6000, 200);
          await new Promise((r) => setTimeout(r, 800));
          const msgs = leerMensajes(60);
          const base = { telefono: dig.slice(-9), titulo: d.titulo, hora: Date.now() };
          const box = messageBox();
          if (box && valueOf(box).trim()) { items.push({ ...base, accion: 'saltado', motivo: 'ya tenía un texto escrito' }); continue; }
          const ult = msgs.at(-1);
          const respondioAlgunaVez = msgs.some((m) => m.dir === 'in');
          let categoria = '';
          if (!ult) { items.push({ ...base, accion: 'saltado', motivo: 'no pude leer el chat' }); continue; }
          if (soloEscribieron) {
            const hoyTxt = new Date().toDateString();
            if (ult.dir === 'out') { items.push({ ...base, accion: 'saltado', clasificacion: respondioAlgunaVez ? 'esperando' : 'sin respuesta', motivo: 'el último mensaje es tuyo' }); continue; }
            if (msgs.some((m) => m.dir === 'out' && m.fecha && new Date(m.fecha).toDateString() === hoyTxt)) { items.push({ ...base, accion: 'saltado', motivo: 'ya le escribiste hoy' }); continue; }
            const th = trabajadosHoy.get(dig.slice(-9));
            if (th && new Date(th).toDateString() === hoyTxt) { items.push({ ...base, accion: 'saltado', motivo: 'ya le escribiste hoy (historial de AdmisionGo)' }); continue; }
          }
          if (ult.dir === 'out') {
            const hace = ult.fecha ? Date.now() - Date.parse(ult.fecha) : 0;
            if (hace < sinRespuestaDias * 864e5) { items.push({ ...base, accion: 'saltado', clasificacion: respondioAlgunaVez ? 'esperando' : 'sin respuesta', motivo: `le escribiste hace menos de ${sinRespuestaDias} días` }); continue; }
            categoria = respondioAlgunaVez ? 'seguimiento' : 'remarketing|retomar';
          }
          const r = await responderConIA({ categoria, silencioso: true }).catch((e) => ({ ok: false, motivo: e.message }));
          const clas = r.baja ? 'baja' : r.clasificacion || (respondioAlgunaVez ? 'interesado' : 'sin respuesta');
          items.push({ ...base, accion: r.ok ? 'preparado' : 'saltado', clasificacion: categoria && !r.baja ? (respondioAlgunaVez ? 'esperando' : 'sin respuesta') : clas, intencion: r.intencion || '', motor: r.motor || '', motivo: r.ok ? '' : r.motivo || '', avisos: r.avisos || [] });
          // «Enviar solo» (Eduardo, 31-12-2026: «Sí, actívalo»): solo a quien escribió, con respuesta completa y sin avisos,
          // interesado (nunca baja ni no interesado), con tope diario compartido con el masivo (30) y alto ante avisos.
          if (enviarSolo && soloEscribieron && r.ok && !categoria && clas === 'interesado' && !(r.avisos || []).length) {
            const hoyD = new Date().toLocaleDateString('sv-SE');
            const { admisiongoWspDiario: dd = {} } = await chrome.storage.local.get('admisiongoWspDiario').catch(() => ({}));
            const nHoy = dd.fecha === hoyD ? dd.n || 0 : 0;
            const dialogos = Array.from(document.querySelectorAll('[role="dialog"], [data-animate-modal-popup="true"]')).map((e) => e.innerText || '').join(' ');
            if (nHoy >= TOPE_ENVIO_SOLO) { items.at(-1).motivo = `quedó preparado: llegaste al tope de ${TOPE_ENVIO_SOLO} WhatsApp de hoy`; enviarSolo = false; }
            else if (AVISO.test(dialogos)) { fin = true; motivo = 'WhatsApp muestra un aviso: dejé de enviar y no sigo'; items.at(-1).motivo = 'quedó preparado: WhatsApp muestra un aviso'; break; }
            else {
              await esperaVisible(3000 + Math.random() * 4000, '⏳ reviso la respuesta antes de enviar', 'verifico que no tenga avisos');
              const okChat = mismoChat(d.titulo) && !bajaEnChat();
              const bEnv = okChat ? botonEnviar() : null;
              const cajaEnv = messageBox();
              if (bEnv && cajaEnv && valueOf(cajaEnv).trim()) {
                const textoEnv = valueOf(cajaEnv).trim();
                bEnv.click();
                const salio = await wait(() => { const b = messageBox(); return b && !valueOf(b).trim(); }, 8000, 300);
                if (salio) {
                  await chrome.storage.local.set({ admisiongoWspDiario: { ...(dd.fecha === hoyD ? dd : {}), fecha: hoyD, n: nHoy + 1, ultimo: Date.now() } }).catch(() => {});
                  items.at(-1).accion = 'enviado';
                  chrome.runtime.sendMessage({ tipo: 'st-wsp-respondido', telefono: dig, titulo: d.titulo, texto: textoEnv, ia: true, auto: true }).catch(() => {});
                  show('✓ enviado solo', `${d.titulo}: anotado en AdmisionGo · se tipifica en el CRM`);
                  // Pausa con el mismo ritmo del masivo de AdmisionGo (mín./máx. de la configuración; 60-120 s si no hay).
                  const { admisiongoRecorridoConfig: rc = {} } = await chrome.storage.local.get('admisiongoRecorridoConfig').catch(() => ({}));
                  const pMin = Math.max(30, Number(rc.min) || 60); const pMax = Math.max(pMin, Number(rc.max) || 120);
                  await esperaVisible((pMin + Math.random() * (pMax - pMin)) * 1000, `⏳ pausa humana · ${nHoy + 1} de ${TOPE_ENVIO_SOLO} hoy`);
                } else items.at(-1).motivo = 'quedó preparado: WhatsApp no confirmó el envío';
              } else items.at(-1).motivo = 'quedó preparado: no encontré el botón Enviar';
            }
          }
          if (items.length % 3 === 0) await estado('respondiendo');
          show('✍ recorrido de respuestas', `${cuenta().preparados} respuestas listas para revisar`);
          await new Promise((res) => setTimeout(res, 4000 + Math.random() * 5000)); // ritmo humano
        }
        if (fin) break;
        if (desdeAbajo) continue;
        const antes = pane.scrollTop;
        pane.scrollTop += pane.clientHeight * 0.8;
        await new Promise((r) => setTimeout(r, 1200));
        if (pane.scrollTop === antes && !nuevas) break;
      }
      const res = { ...cuenta(), motivo };
      await estado('listo', { fin: Date.now(), motivo });
      // Historial de flujos (AdmisionGo lo muestra con su tarjeta final).
      const { admisiongoHistorialFlujos: h = [] } = await chrome.storage.local.get('admisiongoHistorialFlujos').catch(() => ({}));
      await chrome.storage.local.set({ admisiongoHistorialFlujos: [...h, { id: `resp-${inicio}`, flujo: 'respuestas', nombre: 'Atención inteligente WhatsApp', origen, inicio, fin: Date.now(), ...res }].slice(-200) }).catch(() => {});
      show('✓ recorrido de respuestas listo', `${res.preparados} respuestas escritas para revisar · ${res.bajas} bajas · ${res.saltados} saltados${motivo ? ` · ${motivo}` : ''}`);
      return { ok: true, ...res };
    } catch (e) {
      await estado('error', { motivo: e.message, fin: Date.now() });
      return { error: e.message };
    } finally { respondiendo = false; document.querySelectorAll('.admisiongo-dedo').forEach((x) => x.remove()); if (document.querySelector('#pane-side')) document.querySelector('#pane-side').scrollTop = 0; }
  }
  chrome.runtime.onMessage.addListener((m, _s, responder) => {
    if (m?.tipo === 'st-recorrido-respuestas') { recorridoRespuestas(m).catch(() => {}); responder({ ok: true, msg: 'recorrido de respuestas iniciado' }); return false; }
    if (m?.tipo === 'st-recorrido-respuestas-detener') { detenerResp = true; responder({ ok: true, msg: respondiendo ? 'deteniendo el recorrido de respuestas' : 'no había un recorrido en curso' }); return false; }
    return false;
  });
  // ---------- Respuesta enviada a un cliente (Eduardo, 31-12-2026) ----------
  // Apenas sale un mensaje tuyo en el chat de un cliente (número sin guardar), con o sin «Responder con IA»:
  // se anota en el historial al tiro, sale de «Por responder», se tipifica en el CRM una vez por hora de
  // conversación (no a cada mensaje) y vuelves al listado con ese cliente destacado.
  // No cuenta los envíos de masivos (tienen su propio registro) ni lo que cargue WhatsApp al subir en el chat.
  let vrTitulo = ''; let vrFirma = null; let vrIA = { tel: '', t: 0 };
  const firmaChat = () => { const m = leerMensajes(8); const outs = m.filter((x) => x.dir === 'out'); const u = m.at(-1); return { ultimaOut: u?.dir === 'out', clave: outs.length ? `${outs.at(-1).fecha}|${outs.at(-1).texto}` : '', texto: outs.at(-1)?.texto || '' }; };
  setInterval(async () => {
    if (!document.querySelector('#main')) { vrTitulo = ''; return; }
    const titulo = tituloChat();
    const tel = digits(titulo);
    if (titulo !== vrTitulo) { vrTitulo = titulo; vrFirma = null; setTimeout(() => { if (tituloChat() === titulo) vrFirma = firmaChat(); }, 1500); return; }
    if (!vrFirma || tel.length < 9 || !/^\+?[\d\s()-]{8,}$/.test(titulo)) return;
    const f = firmaChat();
    if (!f.clave || f.clave === vrFirma.clave) return;
    vrFirma = f;
    if (!f.ultimaOut || respondiendo) return;
    // Solo se ignoran los masivos y el texto que preparó «Enviar información» (ya tienen su propio registro).
    // Abrir el chat desde AdmisionGo (Por responder, ver conversación) sí cuenta: antes eso lo bloqueaba (31-12-2026).
    const s0 = await chrome.storage.local.get(['admisiongoRecorriendo', 'admisiongoEnvioAuto']).catch(() => ({}));
    if (s0.admisiongoRecorriendo || (s0.admisiongoEnvioAuto && s0.admisiongoEnvioAuto.hasta > Date.now())) return;
    const prep = ordenActual ? String(solicitudTexto.get(ordenActual) || '').replace(/\s+/g, ' ').trim().slice(0, 40) : '';
    if (prep && f.texto.replace(/\s+/g, ' ').trim().startsWith(prep)) return;
    const ia = vrIA.tel === tel.slice(-9) && Date.now() - vrIA.t < 30 * 60000;
    chrome.runtime.sendMessage({ tipo: 'st-wsp-respondido', telefono: tel, titulo, texto: f.texto, ia }).catch(() => {});
    show('✓ respuesta enviada', 'anotada en AdmisionGo · se tipifica en el CRM dentro de 1 hora', '#073b35');
  }, 1500);
  // ---------- Marcas en la lista de chats (Eduardo, 31-12-2026: «a veces me pierdo en el listado») ----------
  // Coral «Por responder»: el último mensaje es del cliente. Verde «✓ Trabajado hh:mm»: le escribiste hoy
  // (respuesta detectada o envío de la extensión). Solo en chats de clientes (números sin guardar).
  // Cruzado con todo el ecosistema (31-12-2026): envíos de la extensión, respuestas detectadas y el historial de
  // AdmisionGo (admisiongoTrabajadosWeb, que la plataforma publica con cada gestión por WhatsApp de los últimos 30 días).
  let trabajadosHoy = new Map();
  let textosNuestros = new Map();
  const limpiarTxt = (t) => String(t || '').replace(/[*_~]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
  let clasif = {};
  const cargarTrabajados = () => chrome.storage.local.get(['admisiongoAtendidos', 'admisiongoEnviosExt', 'admisiongoTrabajadosWeb', 'admisiongoClasifChats']).then((r) => {
    clasif = r.admisiongoClasifChats || {};
    const desde = Date.now() - 30 * 86400000; const m = new Map(); const tx = new Map();
    const poner = (tel, fecha, texto) => { const t = String(tel || '').replace(/\D/g, '').slice(-9); const f = typeof fecha === 'number' ? fecha : Date.parse(fecha || ''); if (t.length !== 9 || !(f > desde)) return; m.set(t, Math.max(m.get(t) || 0, f)); if (texto) tx.set(t, [...(tx.get(t) || []), limpiarTxt(texto).slice(0, 80)].slice(-6)); };
    for (const x of r.admisiongoEnviosExt || []) poner(x?.tel, x?.fecha);
    for (const x of r.admisiongoAtendidos || []) poner(x?.tel, x?.fecha, x?.texto);
    for (const [t, v] of Object.entries(r.admisiongoTrabajadosWeb?.m || {})) { poner(t, v.f); for (const x of v.x || []) poner(t, v.f, x); }
    trabajadosHoy = m; textosNuestros = tx;
  }).catch(() => {});
  // ¿La vista previa de la fila es un mensaje nuestro? (cuando WhatsApp no deja leer los ✓).
  const vistaNuestra = (tel, vista) => { const v = limpiarTxt(vista).slice(0, 40); return v.length >= 12 && (textosNuestros.get(tel) || []).some((t) => t.startsWith(v) || v.startsWith(t.slice(0, 40)) || t.includes(v)); };
  cargarTrabajados();
  chrome.storage.onChanged.addListener((c, area) => { if (area === 'local' && ('admisiongoAtendidos' in c || 'admisiongoEnviosExt' in c || 'admisiongoTrabajadosWeb' in c || 'admisiongoClasifChats' in c)) cargarTrabajados(); });
  // 31-12-2026: en el WhatsApp de Eduardo los ✓✓ no siempre traen data-icon; se miran también los títulos de los svg
  // y los aria-label. Si en la pantalla no se reconoce NINGÚN ✓ (cambió WhatsApp), solo se marca «Por responder»
  // lo que tiene burbuja de no leídos, para no marcar todo en coral por error.
  const RE_TICK = /(check|tick|dblcheck|msg-time|status-|clock|le[ií]do|entregado|enviado|pendiente|\bread\b|delivered|\bsent\b|pending)/i;
  const ultimoEsNuestro = (f) => Boolean(f.querySelector('[data-icon*="check"], [data-icon^="status-"], [data-icon="msg-time"], [data-icon*="tick"], [data-icon*="clock"], [data-testid*="check"], [data-testid*="status"]'))
    || Array.from(f.querySelectorAll('[aria-label]')).some((e) => /^\s*(le[ií]do|entregado|enviado|pendiente|read|delivered|sent|pending)\s*$/i.test(e.getAttribute('aria-label') || ''))
    || Array.from(f.querySelectorAll('svg title, svg')).some((e) => RE_TICK.test(e.tagName === 'title' ? e.textContent || '' : `${e.getAttribute('data-icon') || ''} ${e.getAttribute('aria-label') || ''}`));
  // Diagnóstico (31-12-2026): una vez por carga deja en el registro cómo dibuja WhatsApp los íconos de las filas
  // (solo atributos, sin textos de mensajes), para reconocer los ✓✓ de esta versión de WhatsApp.
  let diagListo = false;
  const diagnosticarLista = (filas, ok) => {
    if (diagListo || filas.length < 5) return; diagListo = true;
    const filasD = filas.slice(0, 8).map((f) => Array.from(f.querySelectorAll('[data-icon],[data-testid],[aria-label],svg')).map((e) => [e.tagName.toLowerCase(), e.getAttribute('data-icon') || '', e.getAttribute('data-testid') || '', (e.getAttribute('aria-label') || '').slice(0, 30), e.tagName === 'svg' ? (e.querySelector('title')?.textContent || '').slice(0, 30) : '', e.getAttribute('viewBox') || ''].filter(Boolean).join(':')).slice(0, 14).join(' | '));
    chrome.storage.local.set({ admisiongoDiagLista: { t: Date.now(), detectorOk: ok, filas: filasD } }).catch(() => {});
    chrome.runtime.sendMessage({ tipo: 'st-log', entrada: { t: Date.now(), pagina: 'whatsapp', stage: 'diagnóstico lista', detail: `✓ reconocidos: ${ok ? 'sí' : 'no'}` } }).catch(() => {});
  };
  const noLeidosFila = (f) => Number((f.querySelector('[aria-label*="no leído"], [aria-label*="unread"], [aria-label*="sin leer"]')?.textContent || '').replace(/\D/g, '')) || 0;
  setInterval(() => {
    const filas = Array.from(document.querySelectorAll('#pane-side [role="listitem"], #pane-side [role="row"]'));
    const detectorOk = filas.some((f) => ultimoEsNuestro(f));
    diagnosticarLista(filas, detectorOk);
    for (const f of filas) {
      const spans = f.querySelectorAll('span[title]');
      const titulo = (spans[0]?.getAttribute('title') || '').replace(/[\u200e\u200f\u202a-\u202e]/g, '').trim();
      const dig = digits(titulo);
      let tipo = '';
      const lineas = (f.innerText || '').split('\n').map((x) => x.trim()).filter(Boolean);
      if (/^\+?[\d\s()-]{8,}$/.test(titulo) && dig.length >= 9 && !/\((t[uú]|you)\)/i.test(lineas.slice(0, 2).join(' '))) {
        const nl = noLeidosFila(f);
        const t9 = dig.slice(-9);
        const vista = (spans[1]?.getAttribute('title') || lineas[2] || '').trim();
        const nuestro = ultimoEsNuestro(f) || vistaNuestra(t9, vista);
        const hoy = trabajadosHoy.has(t9);
        // Trabajado (AdmisionGo, extensión o respuesta detectada) y sin mensajes nuevos del cliente → nunca «Por responder».
        if (nl > 0) tipo = 'pendiente';
        else if (hoy && (nuestro || !detectorOk)) tipo = 'trabajado';
        else if (detectorOk && !nuestro && !lineas.some((x) => /^borrador/i.test(x))) tipo = 'pendiente';
        else if (hoy) tipo = 'trabajado';
        // Clasificación a mano: manda salvo que el cliente tenga mensajes sin leer.
        const k = clasif[t9];
        if (nl === 0 && k?.estado === 'no') tipo = 'no';
        else if (nl === 0 && k?.estado === 'manana') tipo = k.dia && new Date().toLocaleDateString('sv-SE') >= k.dia ? 'agendado' : 'manana';
      }
      let b = f.querySelector(':scope .admisiongo-marca');
      if (!tipo) { if (b) b.remove(); if (f.dataset.agMarca) { f.style.boxShadow = ''; f.style.opacity = ''; delete f.dataset.agMarca; } continue; }
      const hora = trabajadosHoy.get(dig.slice(-9));
      const esHoyM = hora && new Date(hora).toDateString() === new Date().toDateString();
      const texto = tipo === 'no' ? 'No trabajar' : tipo === 'manana' ? 'Mañana' : tipo === 'agendado' ? 'Trabajar hoy' : tipo === 'pendiente' ? 'Responder' : !esHoyM ? `Último envío ${new Date(hora).toLocaleDateString('es-CL', { day: '2-digit', month: '2-digit' })}` : `✓ Trabajado ${esHoyM ? new Date(hora).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }) : new Date(hora).toLocaleDateString('es-CL', { day: '2-digit', month: '2-digit' })}`;
      // 31-12-2026 («se ven todos iguales»): verde solo lo trabajado HOY; lo anterior en gris (no pide acción ahora).
      const viejo = (tipo === 'trabajado' && !esHoyM) || tipo === 'no';
      const color = tipo === 'agendado' ? '#7B3FC4' : tipo === 'manana' ? '#2F6FB5' : tipo === 'pendiente' ? '#F26549' : viejo ? '#8A9A97' : '#00A884';
      if (!b) { b = document.createElement('span'); b.className = 'admisiongo-marca'; f.appendChild(b); }
      if (b.textContent !== texto) b.textContent = texto;
      b.style.cssText = `position:absolute;right:30px;bottom:9px;z-index:2;padding:1px 8px;border-radius:999px;background:${color};color:#fff;font:700 11px "Segoe UI",Roboto,Arial,sans-serif;pointer-events:none;box-shadow:0 0 0 2px #fff`;
      f.style.boxShadow = viejo ? '' : `inset ${tipo === 'pendiente' || tipo === 'agendado' ? 6 : 4}px 0 0 ${color}`; f.dataset.agMarca = tipo;
      f.style.opacity = tipo === 'no' ? '0.55' : '';
    }
  }, 2000);
})();
