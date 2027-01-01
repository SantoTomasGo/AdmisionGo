(() => {
  'use strict';
  // Al actualizarse la extensión este archivo se vuelve a cargar en la pestaña abierta: la copia
  // anterior queda sin conexión y la más nueva (última marca) es la única que responde.
  const marca = crypto.randomUUID();
  const vigente = () => document.documentElement.dataset.admisiongoCrmInstancia === marca;
  document.documentElement.dataset.admisiongoCrmInstancia = marca;
  document.querySelectorAll('#admisiongo-crm-status, [data-admisiongo-crm-fallback], button[data-admisiongo-crm]').forEach((e) => e.remove());

  const { leer, esPanel, fechaManana, mismoTelefono } = globalThis.AdmisionGoLead;
  // Cápsula única (capsula.js): la misma de la web y WhatsApp, con un solo registro del flujo.
  // Archivos nuevos con la versión anterior aún activa (Edge no la recargó): se pide activarla y se
  // detiene aquí para no fallar a medias. Al activarse, la página vuelve a cargar este script completo.
  if (!globalThis.AdmisionGoCapsula) { try { chrome.runtime.sendMessage({ tipo: 'st-activar' }).catch(() => {}); } catch {} return; }
  const cap = globalThis.AdmisionGoCapsula.crear('crm');
  const setCapsule = (stage, detail = '') => cap.estado(stage, detail);
  const plegar = () => cap.abrir();
  const botonCapsula = (texto, accion, op = false) => cap.boton(texto, accion, typeof op === 'object' && op ? op : { principal: Boolean(op) });
  // Copia aunque el CRM tenga un cuadro abierto: ese cuadro atrapa el foco, así que el respaldo
  // crea el texto temporal DENTRO del cuadro y devuelve el foco donde estaba.
  const copiar = async (texto, que) => {
    if (!texto) return setCapsule('error', `no tengo ${que}: vuelve a preparar el envío en AdmisionGo`);
    try { await navigator.clipboard.writeText(texto); return setCapsule('copiado', que); } catch {}
    const previo = document.activeElement;
    const destino = Array.from(document.querySelectorAll('[role="dialog"]')).filter(visible).at(-1) || document.body;
    const ta = document.createElement('textarea');
    ta.value = texto; ta.setAttribute('readonly', '');
    Object.assign(ta.style, { position: 'fixed', top: '0', left: '0', opacity: '0', pointerEvents: 'none' });
    destino.appendChild(ta); ta.focus(); ta.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch {}
    ta.remove(); previo?.focus?.();
    setCapsule(ok ? 'copiado' : 'error', ok ? que : `no pude copiar ${que}`);
  };
  const textoNota = async () => envioPendiente?.texto || (await chrome.storage.local.get('admisiongoUltimoEnvio').catch(() => ({}))).admisiongoUltimoEnvio?.texto || '';

  // Nunca falla en silencio: si la extensión perdió la conexión, lo dice en pantalla.
  function avisarExtension(mensaje) {
    const sinConexion = () => setCapsule('error', 'la extensión se actualizó. Recarga esta página con F5 y vuelve a intentar.');
    try { chrome.runtime.sendMessage(mensaje).catch((e) => { if (/invalidated|establish connection/i.test(e?.message ?? '')) sinConexion(); }); } catch { sinConexion(); }
  }

  const visible = (e) => e.getClientRects().length > 0;
  const panel = () => Array.from(document.querySelectorAll('[role="dialog"], [aria-modal="true"]')).filter((d) => visible(d) && !/Agendar pr[oó]xima llamada/i.test(textoDe(d.querySelector('h2')) || '')).at(-1) ?? null;
  const leadDelPanel = (dialog) => (dialog ? leer(dialog.innerText || '', dialog.querySelector('h2')?.textContent) : null);
  // 01-01-2027: canal y auto en la clave; el masivo abre al mismo lead para verlo y luego para enviar, y el segundo se perdía como doble clic.
  const claveDe = (lead) => `${lead.nombre}|${lead.telefono}|${lead.email}|${lead.carrera}|${lead.canal || ""}|${lead.auto ? 1 : 0}|${lead.owa ? 1 : 0}`;

  let ultimo = { clave: '', hora: 0 };
  function abrirAdmisionGo(lead) {
    // Un doble clic (o Ctrl+C repetido) no debe abrir dos veces al mismo cliente.
    const clave = claveDe(lead);
    if (ultimo.clave === clave && Date.now() - ultimo.hora < 1500) return;
    ultimo = { clave, hora: Date.now() };
    setCapsule('CRM mapeado', `${lead.nombre} · enviando a AdmisionGo`);
    avisarExtension({ tipo: 'st-open-admisiongo', lead, origen: location.href });
  }

  function mapearActual() {
    const lead = leadDelPanel(panel()) ?? leer(window.getSelection()?.toString());
    if (!lead) return setCapsule('error', 'no encontré nombre y teléfono o correo. Selecciona el panel completo del lead y vuelve a intentar.');
    abrirAdmisionGo(lead);
  }

  // Botones fijos dentro de la cápsula (antes era un botón flotante aparte que tapaba el CRM).
  function instalarBotonesCapsula() {
    botonCapsula('Mapear → AdmisionGo', mapearActual, { grupo: 'Ficha del lead' }).title = 'También: selecciona el panel y Ctrl+C, o Ctrl+Shift+A';
  }

  // ---------- Tipificar después de enviar por WhatsApp ----------
  // Cambia el estado a Contactado, elige WhatsApp, agenda para mañana 09:00 y pega el mensaje enviado
  // como nota. Lo último ("Agendar y cambiar estado") lo confirma el ejecutivo.
  const esperar = (fn, ms = 8000, paso = 150) => new Promise((ok) => {
    const fin = Date.now() + ms;
    const t = setInterval(() => { const r = fn(); if (r || Date.now() > fin) { clearInterval(t); ok(r || null); } }, paso);
  });
  const textoDe = (e) => (e?.innerText || e?.textContent || '').replace(/\s+/g, ' ').trim();
  const fijarValor = (el, valor) => {
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, valor);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  };
  // Ritmo visible: cada campo se marca en coral y se espera un momento para que el ejecutivo vea el paso.
  const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
  async function marcar(el, paso, detalle) {
    setCapsule(paso, detalle);
    if (!el) { await pausa(700); return; }
    el.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
    const antes = { o: el.style.outline, oo: el.style.outlineOffset, t: el.style.transition };
    el.style.transition = 'outline-color .2s'; el.style.outline = '3px solid #F26549'; el.style.outlineOffset = '2px';
    await pausa(1100);
    el.style.outline = antes.o; el.style.outlineOffset = antes.oo; el.style.transition = antes.t;
  }
  // Los selectores Radix del CRM abren y eligen con eventos de puntero tipo "mouse" (no con click).
  const clic = (el) => {
    el.scrollIntoView?.({ block: 'center' });
    const base = { bubbles: true, cancelable: true, composed: true, view: window, button: 0, buttons: 1, pointerId: 1, pointerType: 'mouse', isPrimary: true };
    el.dispatchEvent(new PointerEvent('pointerdown', base));
    el.dispatchEvent(new MouseEvent('mousedown', base));
    el.dispatchEvent(new PointerEvent('pointerup', { ...base, buttons: 0 }));
    el.dispatchEvent(new MouseEvent('mouseup', { ...base, buttons: 0 }));
    el.dispatchEvent(new MouseEvent('click', { ...base, buttons: 0 }));
  };
  // Opciones de un menú Radix: con "mouse" eligen al soltar, pero descartan una suelta sin movimiento
  // justo después de abrir (eso dejaba el menú abierto sin elegir). Como toque, eligen en el click.
  // Selector Radix (Tipo, Estado): se maneja como lo haría alguien con el teclado, que el CRM siempre
  // acepta: Enter abre el menú, se enfoca la opción y Enter la elige. Si no resulta, se prueba con
  // clic y, al final, como toque. Devuelve true solo si el selector quedó mostrando la opción.
  const tecla = (el, key) => {
    const o = { key, code: key === ' ' ? 'Space' : key, keyCode: { Enter: 13, ' ': 32, ArrowDown: 40, Escape: 27 }[key] ?? 0, bubbles: true, cancelable: true, composed: true };
    el.dispatchEvent(new KeyboardEvent('keydown', o));
    el.dispatchEvent(new KeyboardEvent('keyup', o));
  };
  const menuAbierto = () => Array.from(document.querySelectorAll('[role="listbox"]')).find(visible);
  async function elegirEnSelector(trigger, re, paso, listo = null) {
    const ok = () => (listo ? listo() : re.test(textoDe(trigger)));
    if (ok()) return true;
    const intentos = [
      async () => { trigger.focus(); tecla(trigger, 'Enter'); },
      async () => { trigger.focus(); tecla(trigger, 'ArrowDown'); },
      async () => clic(trigger),
    ];
    for (const abrir of intentos) {
      if (!menuAbierto()) { await abrir(); await esperar(menuAbierto, 1500); }
      const op = await esperar(() => opcionVisible(re), 1500);
      if (!op) { if (menuAbierto()) tecla(document.activeElement || trigger, 'Escape'); await pausa(300); continue; }
      await marcar(op, paso, textoDe(op));
      op.focus(); tecla(op, 'Enter');
      if (await esperar(ok, 1200)) return true;
      if (menuAbierto() && op.isConnected) { elegirOpcion(op); if (await esperar(ok, 1000)) return true; }
      if (menuAbierto() && op.isConnected) { clic(op); if (await esperar(ok, 1000)) return true; }
      if (menuAbierto()) { tecla(document.activeElement || trigger, 'Escape'); await pausa(300); }
    }
    return ok();
  }
  const elegirOpcion = (el) => {
    el.scrollIntoView?.({ block: 'nearest' });
    const r = el.getBoundingClientRect();
    const base = { bubbles: true, cancelable: true, composed: true, view: window, button: 0, pointerId: 2, pointerType: 'touch', isPrimary: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 };
    el.dispatchEvent(new PointerEvent('pointerdown', { ...base, buttons: 1 }));
    el.dispatchEvent(new PointerEvent('pointerup', { ...base, buttons: 0 }));
    el.dispatchEvent(new MouseEvent('click', { ...base, buttons: 0 }));
  };
  // Opciones del menú abierto: primero las de Radix ([role=option]); si no hay, cualquier elemento visible.
  const opcionVisible = (re) => {
    const fuera = (e) => visible(e) && re.test(textoDe(e)) && !e.closest('[data-admisiongo-capsula]');
    return Array.from(document.querySelectorAll('[role="option"]')).find(fuera)
      || Array.from(document.querySelectorAll('[role="menuitem"],[role="menuitemradio"],li,[data-value]')).find(fuera);
  };
  const dialogoAgendar = () => Array.from(document.querySelectorAll('[role="dialog"],[aria-modal="true"],form,div')).filter(visible).find((d) => /Agendar pr[oó]xima llamada/i.test(textoDe(d.querySelector('h1,h2,h3,[class*="title"]') || d).slice(0, 80)) && d.querySelector('textarea'));
  const controlDeEtiqueta = (raiz, re) => {
    const etiqueta = Array.from(raiz.querySelectorAll('label,span,p,div')).find((e) => re.test(textoDe(e)) && textoDe(e).length < 30 && e.children.length <= 1);
    if (!etiqueta) return null;
    if (etiqueta.htmlFor) { const c = document.getElementById(etiqueta.htmlFor); if (c) return c; }
    let n = etiqueta;
    for (let i = 0; i < 4 && n; i++, n = n.parentElement) {
      const c = n.querySelector('select,input,textarea,button[role="combobox"],[role="combobox"]');
      if (c && c !== etiqueta) return c;
    }
    return null;
  };

  let envioPendiente = null;
  let botonNota = null;
  let botonTipificar = null;
  async function ofrecerTipificar(envio) {
    if (!envio?.texto || envio.hecho || Date.now() - (envio.fecha || 0) > 3 * 3600000) return;
    envioPendiente = envio;
    plegar(false);
    const medio = envio.medio === 'correo' ? 'Correo' : 'WhatsApp';
    const quien = envio.nombre || envio.telefono || envio.email;
    if (envio.medio === 'correo') setCapsule('correo listo', `${quien}: cuando lo envíes, tipifica como Contactado`);
    else if (envio.preparado) setCapsule('WhatsApp preparado', `${quien}: cuando lo envíes, tipifica como Contactado`);
    else setCapsule('WhatsApp enviado', `${quien}: ¿tipificar como Contactado?`);
    // Después de cada envío real (WhatsApp o correo), el CRM pasa al frente para ver la tipificación.
    if (!envio.preparado && Date.now() - (envio.fecha || 0) < 60000) chrome.runtime.sendMessage({ tipo: 'st-enfocar' }).catch(() => {});
    if (envio.medio !== 'correo' && !envio.preparado) prepararWspCrm(envio);
    // Uno a uno con «Tipificar solo en el CRM»: apenas se confirma el envío, el CRM se pone al frente y tipifica.
    if (!envio.preparado) {
      const { admisiongoTipificarAuto: a, admisiongoFlujoUno: fu } = await chrome.storage.local.get(['admisiongoTipificarAuto', 'admisiongoFlujoUno']).catch(() => ({}));
      if (fu && fu.hasta > Date.now()) return;
      const coincide = a && a.hasta > Date.now() && ((a.email && envio.email && a.email.trim().toLowerCase() === envio.email.trim().toLowerCase()) || (a.telefono && envio.telefono && mismoTelefono(a.telefono, envio.telefono)));
      if (coincide) {
        await chrome.storage.local.remove('admisiongoTipificarAuto').catch(() => {});
        await chrome.runtime.sendMessage({ tipo: 'st-enfocar' }).catch(() => {});
        setTimeout(async () => {
          const C = globalThis.AdmisionGoCrm; const previo = C?.autoConfirmar;
          if (C) C.autoConfirmar = true;
          try { await intentarTipificar(); } finally { if (C) C.autoConfirmar = previo; }
        }, 1500);
      }
    }
    if (!botonTipificar) {
      botonTipificar = botonCapsula('Tipificar', () => intentarTipificar(), { principal: true, grupo: 'Tipificar' });
      botonNota?.remove();
      botonNota = botonCapsula('Copiar nota', async () => {
        const texto = await textoNota();
        // Si el cuadro "Agendar próxima llamada" está abierto, la nota va directo a Notas.
        const nota = dialogoAgendar()?.querySelector('textarea');
        if (nota && texto) { fijarValor(nota, texto); await marcar(nota, 'nota', 'pegada en Notas'); }
        await copiar(texto, 'la nota');
      });
    }
    botonTipificar.textContent = `Tipificar: Contactado (${medio})`;
    botonTipificar.title = `Contactado · ${medio} · mañana 09:00 · nota = mensaje enviado`;
  }

  // "También WhatsApp CRM" (check de AdmisionGo): deja destacado el botón verde de plantilla del lead.
  // Nunca lo presiona: lo presiona el ejecutivo. El envío queda anotado en su registro (leerEnviosCrm).
  let wspCrmHecho = '';
  async function prepararWspCrm(envio) {
    const { admisiongoWspCrm: activo } = await chrome.storage.local.get('admisiongoWspCrm').catch(() => ({}));
    const clave = `${envio.telefono}|${envio.fecha}`;
    if (!activo || wspCrmHecho === clave) return;
    wspCrmHecho = clave;
    const p = panel();
    const lead = leadDelPanel(p);
    if (!p || !lead || (envio.telefono && !mismoTelefono(lead.telefono, envio.telefono))) {
      setCapsule('WhatsApp CRM', `${envio.nombre || envio.telefono}: abre su panel en el CRM para enviar también la plantilla`); return;
    }
    const boton = Array.from(p.querySelectorAll('button')).find((b) => /Iniciar WhatsApp con Plantilla|Enviar plantilla/i.test(textoDe(b)));
    const bloqueo = (p.innerText || '').match(/L[ií]mite de plantillas alcanzado|Ya no se pueden enviar m[aá]s plantillas|Disponible (?:para reenviar )?en\s*[\dhm ]+/i);
    if (!boton || boton.disabled || bloqueo) { setCapsule('WhatsApp CRM', `${lead.nombre}: ${bloqueo ? bloqueo[0] : 'no hay botón de plantilla disponible'}`); return; }
    boton.style.outline = '3px solid #F26549'; boton.style.outlineOffset = '3px';
    boton.scrollIntoView({ block: 'center', behavior: 'smooth' });
    await marcar(boton, 'WhatsApp CRM', `${lead.nombre}: presiona el botón verde si quieres enviar también la plantilla del CRM`);
    boton.addEventListener('click', () => { boton.style.outline = ''; boton.style.outlineOffset = ''; setCapsule('WhatsApp CRM', `${lead.nombre}: plantilla enviada; queda en tu registro`); }, { once: true });
  }

  async function llenarAgendamiento(dialogo, envio) {
    const medio = envio.medio === 'correo' ? 'Correo' : 'WhatsApp';
    const reMedio = envio.medio === 'correo' ? /^Correo$/i : /^WhatsApp$/i;
    let faltaMedio = false;
    const tipo = controlDeEtiqueta(dialogo, /^Tipo$/i);
    await marcar(tipo, 'paso 2/4 · tipo', `eligiendo ${medio}`);
    if (tipo instanceof HTMLSelectElement) {
      const op = Array.from(tipo.options).find((o) => reMedio.test(o.textContent.trim()));
      if (!op) throw new Error(`el campo Tipo no tiene la opción ${medio}`);
      fijarValor(tipo, op.value);
    } else if (tipo) {
      // Si no se logra, no se detiene: completa fecha y nota y te pide solo elegir el medio.
      if (!await elegirEnSelector(tipo, reMedio, 'paso 2/4 · tipo')) { faltaMedio = true; tipo.style.outline = '3px solid #F26549'; }
    } else throw new Error(`no encontré el campo Tipo; elige ${medio} tú`);

    await pausa(500);
    const fecha = dialogo.querySelector('input[type="datetime-local"]') || controlDeEtiqueta(dialogo, /^Fecha y hora$/i);
    await marcar(fecha, 'paso 3/4 · fecha', 'mañana a las 09:00');
    if (fecha instanceof HTMLInputElement) {
      const valor = fecha.type === 'datetime-local' ? fechaManana() : fechaManana().replace(/^(\d+)-(\d+)-(\d+)T/, '$3-$2-$1 ');
      fijarValor(fecha, valor);
    } else setCapsule('aviso', 'no encontré la fecha; revisa que quede para mañana');

    await pausa(500);
    const nota = dialogo.querySelector('textarea');
    await marcar(nota, 'paso 4/4 · nota', 'pegando el mensaje enviado');
    if (!nota) throw new Error('no encontré el campo Notas; usa Copiar nota y pégalo tú');
    fijarValor(nota, envio.texto);
    if (nota.value !== envio.texto) throw new Error('la nota no quedó igual al mensaje; usa Copiar nota');

    const confirmar = Array.from(dialogo.querySelectorAll('button')).find((b) => /Agendar y cambiar estado/i.test(textoDe(b)));
    if (confirmar) { confirmar.style.outline = '3px solid #F26549'; confirmar.style.outlineOffset = '2px'; }
    // Recorrido automático: confirma solo (si el Tipo quedó bien elegido).
    if (globalThis.AdmisionGoCrm?.autoConfirmar && confirmar && !faltaMedio) {
      await pausa(1200);
      // Si el CRM rechaza el agendamiento (aviso rojo «Error …», p. ej. una nota muy larga del correo), el popup
      // queda abierto: se lee el error, se acorta la nota y se reintenta; al final, sin nota (va igual a «Notas»).
      const errorCrm = () => Array.from(document.querySelectorAll('[role="status"], [role="alert"], li[data-state="open"], [data-sonner-toast], .destructive'))
        .map((e) => (e.innerText || '').trim()).filter((t) => /error|no se pudo|inválid|demasiado|too long|violates/i.test(t)).at(-1) || '';
      const notas = [envio.texto, String(envio.texto || '').replace(/\s+/g, ' ').slice(0, 450) + ((envio.texto || '').length > 450 ? '…' : ''), ''];
      for (let i = 0; i < notas.length && confirmar.isConnected && dialogo.isConnected; i++) {
        if (i > 0) {
          const e = errorCrm();
          setCapsule('reintento', `el CRM no aceptó el agendamiento${e ? ` («${e.replace(/\s+/g, ' ').slice(0, 120)}»)` : ''}; ${i === 1 ? 'acorto la nota' : 'pruebo sin nota (queda igual en «Notas» del lead)'} y confirmo otra vez`);
          if (nota.isConnected) fijarValor(nota, notas[i]);
          await pausa(800);
        }
        clic(confirmar); setCapsule('confirmando', 'Agendar y cambiar estado');
        if (await esperar(() => !dialogo.isConnected || !visible(dialogo), 9000, 300)) break;
      }
    }
    setCapsule('listo para confirmar', faltaMedio ? `elige ${medio} en Tipo (marcado en coral) y presiona "Agendar y cambiar estado"` : 'revisa y presiona "Agendar y cambiar estado"');
    const b = botonCapsula('Confirmar en CRM', () => { b.remove(); if (confirmar?.isConnected) { clic(confirmar); setCapsule('confirmando', 'esperando al CRM'); } else setCapsule('error', 'el popup ya se cerró'); }, true);
    b.dataset.siempre = '1';
    // Monitorea el cierre del popup y el nuevo estado del lead.
    // En el recorrido no se espera 10 min: si tras los reintentos sigue abierto, el recorrido decide (ver recorrido.js).
    const cerrado = await esperar(() => !dialogo.isConnected || !visible(dialogo), globalThis.AdmisionGoCrm?.autoConfirmar ? 45000 : 10 * 60000, 400);
    b.remove();
    if (!cerrado) return setCapsule('aviso', 'el popup sigue abierto');
    // Siempre: la misma nota también en el bloque «Notas» del panel del lead.
    await agregarNotaPanel(envio.texto);
    const ok = await esperar(() => /\bContactado\b/.test(textoDe(panel())), 6000);
    if (ok) {
      setCapsule('tipificado', `Contactado · ${medio} · agendado para mañana`);
      chrome.storage.local.set({ admisiongoUltimoEnvio: { ...envio, hecho: true } }).catch(() => {});
      anotarTipificacion(envio, medio);
      envioPendiente = null; botonTipificar?.remove(); botonTipificar = null;
    }
    else setCapsule('aviso', 'el popup se cerró; revisa que el estado diga Contactado');
  }

  // Bloque «Notas» del panel del lead (textarea «Agregar una nota...» + botón «Agregar Nota»).
  async function agregarNotaPanel(texto) {
    if (!texto) return false;
    const caja = await esperar(() => Array.from((panel() || document).querySelectorAll('textarea')).find((t) => visible(t) && /Agregar una nota/i.test(t.placeholder || '')), 8000);
    if (!caja) { setCapsule('aviso', 'no encontré «Notas» del lead; pega la nota tú (botón Copiar nota)'); return false; }
    const bloque = caja.closest('.rounded-lg') || caja.parentElement?.parentElement || panel();
    // ¿Ya está? Se compara sin asteriscos, guiones bajos ni espacios (el CRM los muestra distinto).
    const limpio = (t) => String(t || '').replace(/[*_~\s]+/g, ' ').trim().toLowerCase();
    const inicio = limpio(texto).slice(0, 50);
    if (document.documentElement.dataset.admisiongoNota === inicio) return true; // otra copia ya la está pegando
    if (inicio && Array.from(bloque.querySelectorAll('p')).some((x) => limpio(textoDe(x)).includes(inicio))) return true;
    document.documentElement.dataset.admisiongoNota = inicio;
    setTimeout(() => { if (document.documentElement.dataset.admisiongoNota === inicio) delete document.documentElement.dataset.admisiongoNota; }, 20000);
    await marcar(caja, 'nota del lead', 'pegando la nota en «Notas»');
    caja.focus();
    fijarValor(caja, texto);
    const boton = await esperar(() => Array.from(bloque.querySelectorAll('button')).find((b) => /^Agregar Nota$/i.test(textoDe(b)) && !b.disabled), 5000);
    if (!boton) { setCapsule('aviso', 'la nota quedó escrita en «Notas»; presiona Agregar Nota'); return false; }
    clic(boton);
    const ok = await esperar(() => !caja.isConnected || caja.value === '', 8000);
    setCapsule(ok ? 'nota agregada' : 'aviso', ok ? 'también quedó en «Notas» del lead' : 'revisa que la nota quedó en «Notas»');
    // Historial completo (Eduardo, 25-12-2026): lo que se registra en el CRM también queda en AdmisionGo y en el celular.
    if (ok) {
      const l = leadDelPanel(panel()) || {};
      const ahora = new Date().toISOString();
      const item = { id: `nota|${String(l.telefono || l.email || '').replace(/\D/g, '').slice(-9)}|${inicio.slice(0, 30)}|${ahora.slice(0, 16)}`, canal: 'sistema', nombre: l.nombre || '', telefono: l.telefono || '', email: l.email || '', asunto: 'Nota registrada en el CRM', contenido: texto, fecha: ahora };
      const { admisiongoRegistroExterno: cola = [] } = await chrome.storage.local.get('admisiongoRegistroExterno').catch(() => ({}));
      await chrome.storage.local.set({ admisiongoRegistroExterno: [...cola, item].slice(-500) }).catch(() => {});
    }
    return Boolean(ok);
  }

  // Un intento a la vez; si falla, el mismo botón queda como "Reintentar tipificación".
  let tipificando = false;
  // La tipificación hecha en el CRM también queda en AdmisionGo: resultado y próximo contacto.
  async function anotarTipificacion(envio, medio) {
    const ahora = new Date();
    const { admisiongoRecorriendo: rec } = await chrome.storage.local.get('admisiongoRecorriendo').catch(() => ({}));
    const item = { origen: rec ? 'masivo' : 'uno a uno', id: `tip|${String(envio.telefono || envio.email).replace(/\s/g, '')}|${ahora.toISOString().slice(0, 16)}`, tipificacion: true, canal: envio.medio === 'correo' ? 'outlook' : 'whatsapp', nombre: envio.nombre, telefono: envio.telefono, email: envio.email, asunto: `Tipificado en CRM: Contactado · ${medio}`, contenido: `Contactado por ${medio}; próximo contacto agendado para mañana en el CRM.`, fecha: ahora.toISOString() };
    const { admisiongoRegistroExterno: cola = [] } = await chrome.storage.local.get('admisiongoRegistroExterno').catch(() => ({}));
    await chrome.storage.local.set({ admisiongoRegistroExterno: [...cola, item].slice(-500) }).catch(() => {});
    const { admisiongoTrabajados: t = {} } = await chrome.storage.local.get('admisiongoTrabajados').catch(() => ({}));
    const tel = String(envio.telefono ?? '').replace(/\D/g, '').slice(-9);
    if (tel.length === 9) t[tel] = ahora.toISOString();
    if (envio.email) t[`e:${envio.email.trim().toLowerCase()}`] = ahora.toISOString();
    await chrome.storage.local.set({ admisiongoTrabajados: t }).catch(() => {});
  }
  async function intentarTipificar() {
    if (tipificando) return setCapsule('aviso', 'ya estoy tipificando; espera a que termine');
    tipificando = true;
    if (botonTipificar) botonTipificar.disabled = true;
    try { await tipificar(); }
    catch (e) {
      setCapsule('error', `${e.message} · puedes presionar Reintentar`);
      if (botonTipificar) botonTipificar.textContent = 'Reintentar tipificación';
      chrome.storage.local.get('admisiongoUltimoEnvio').then(({ admisiongoUltimoEnvio: e }) => { if (e && !e.hecho) chrome.storage.local.set({ admisiongoUltimoEnvio: { ...e, fallo: true } }); }).catch(() => {});
    } finally { tipificando = false; if (botonTipificar) botonTipificar.disabled = false; }
  }
  async function tipificar() {
    const guardado = (await chrome.storage.local.get('admisiongoUltimoEnvio').catch(() => ({}))).admisiongoUltimoEnvio;
    const envio = envioPendiente || (guardado && !guardado.hecho ? guardado : null);
    if (!envio) throw new Error('no hay un envío reciente para tipificar');
    const abierto = dialogoAgendar();
    if (abierto) return llenarAgendamiento(abierto, envio);
    // En las bandejas (Flujo Outbound/Meta) la ficha no tiene «Estado» (la etapa la mueve la IA del CRM): la
    // tipificación se hace en la vista clásica. Se va a Remarketing, se busca al cliente, se abre su ficha y se
    // sigue igual. También si no hay ninguna ficha abierta o la abierta es de otra persona.
    let dialog = panel();
    let lead = leadDelPanel(dialog);
    const otro = lead && envio.telefono && lead.telefono && !mismoTelefono(envio.telefono, lead.telefono);
    if (/\/flujo-/.test(location.pathname) || !lead || otro) {
      const R = globalThis.AdmisionGoRecorrido;
      if (/\/flujo-/.test(location.pathname)) {
        setCapsule('tipificando', 'esta ficha es de la bandeja (sin «Estado»): voy a Remarketing para tipificar');
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await pausa(400);
        const ir = document.querySelector('a[href="/remarketing"]');
        if (ir) clic(ir); else { location.href = '/remarketing'; return; }
        await esperar(() => document.querySelector('table tbody tr') && !/\/flujo-/.test(location.pathname), 15000);
        await pausa(1200);
      }
      if (R) {
        const f = R.filaDe(envio.telefono) || await R.buscarEnCrm({ nombre: envio.nombre || '', telefono: envio.telefono || '', email: envio.email || '' });
        if (f) await R.abrirLead(f);
      }
      dialog = panel(); lead = leadDelPanel(dialog);
    }
    if (!lead) throw new Error(`no encontré a ${envio.nombre || envio.telefono || 'el cliente'} en Remarketing: ábrelo tú y presiona Tipificar`);
    const mismoCorreo = envio.email && lead.email && envio.email.trim().toLowerCase() === lead.email.trim().toLowerCase();
    if (!mismoCorreo && envio.telefono && lead.telefono && !mismoTelefono(envio.telefono, lead.telefono)) throw new Error(`el panel abierto es de ${lead.nombre}, no de ${envio.nombre || envio.telefono}`);
    let agendar = dialogoAgendar();
    if (!agendar) {
      // Selector de estado del panel: un combobox Radix que muestra el estado actual.
      const ESTADOS = /^(Nuevo|Contactado|En Proceso|Reasignación Histórica|No interesado|Matriculado|Finalizado)$/i;
      const actual = Array.from(dialog.querySelectorAll('button[role="combobox"]')).find((e) => visible(e) && ESTADOS.test(textoDe(e)))
        || (lead.estado ? Array.from(dialog.querySelectorAll('button,[role="combobox"],[role="button"]')).find((e) => visible(e) && textoDe(e) === lead.estado) : null);
      const select = Array.from(dialog.querySelectorAll('select')).find((s) => Array.from(s.options).some((o) => /^Contactado$/i.test(o.textContent.trim())));
      await marcar(select || actual, 'paso 1/4 · estado', `${lead.estado || 'estado actual'} → Contactado`);
      if (select) fijarValor(select, Array.from(select.options).find((o) => /^Contactado$/i.test(o.textContent.trim())).value);
      else if (actual) {
        if (!await elegirEnSelector(actual, /^Contactado$/i, 'paso 1/4 · estado', () => Boolean(dialogoAgendar()) || /^Contactado$/i.test(textoDe(actual)))) setCapsule('aviso', 'no pude elegir Contactado en el menú');
      }
      agendar = await esperar(dialogoAgendar, 6000);
      if (!agendar) {
        // Repaso de pendientes (sin nadie mirando): no espera 5 minutos; recorrido.js deja la nota en «Notas».
        if (globalThis.AdmisionGoCrm?.sinEsperar) throw new Error('el CRM no abrió «Agendar próxima llamada» (el lead ya estaba Contactado)');
        // 31-12-2026 (Eduardo: «ya estaba en Contactado, pero se traba; imagina que no estoy en la oficina»): si el lead
        // ya está Contactado, el CRM no abre «Agendar» al elegir el mismo estado. No se espera a nadie: la gestión queda
        // en «Notas» del lead, en AdmisionGo, y se da por tipificado.
        const yaContactado = /^Contactado$/i.test(lead.estado || '') || /\bContactado\b/.test(textoDe(actual || dialog).slice(0, 200));
        if (yaContactado || !globalThis.AdmisionGoCrm?.esperarEstado) {
          const ok = await agregarNotaPanel(envio.texto);
          if (!ok) throw new Error('el lead ya estaba Contactado y no pude dejar la nota en «Notas»; pégala tú');
          setCapsule('tipificado', `ya estaba Contactado: dejé la gestión (${envio.medio === 'correo' ? 'Correo' : 'WhatsApp'}) en «Notas» del lead`);
          chrome.storage.local.set({ admisiongoUltimoEnvio: { ...envio, hecho: true } }).catch(() => {});
          anotarTipificacion(envio, envio.medio === 'correo' ? 'Correo' : 'WhatsApp');
          envioPendiente = null; botonTipificar?.remove(); botonTipificar = null;
          return;
        }
        setCapsule('falta un paso', 'cambia tú el estado a Contactado; yo completo el popup');
        agendar = await esperar(dialogoAgendar, 5 * 60000, 300);
        if (!agendar) throw new Error('no apareció el popup "Agendar próxima llamada"');
      }
    }
    await llenarAgendamiento(agendar, envio);
  }

  // Si el ejecutivo cambia el estado a mano y aparece el popup, también se completa.
  let ultimoPopup = null;
  function vigilarPopup() {
    const d = dialogoAgendar();
    if (!d || d === ultimoPopup || !envioPendiente || tipificando) return;
    ultimoPopup = d;
    if (d.querySelector('textarea')?.value) return;
    llenarAgendamiento(d, envioPendiente).catch((e) => { setCapsule('error', `${e.message} · puedes presionar Reintentar`); if (botonTipificar) botonTipificar.textContent = 'Reintentar tipificación'; });
  }

  chrome.runtime.onMessage.addListener((m) => {
    if (m?.tipo === 'st-ofrecer-tipificar') ofrecerTipificar(m.envio);
    if (m?.tipo === 'st-tipificar' && vigente()) intentarTipificar();
  });
  chrome.storage.local.get('admisiongoUltimoEnvio').then(({ admisiongoUltimoEnvio: e }) => ofrecerTipificar(e)).catch(() => {});
  chrome.storage.onChanged.addListener((c, area) => { if (area === 'local' && c.admisiongoUltimoEnvio?.newValue && vigente()) ofrecerTipificar(c.admisiongoUltimoEnvio.newValue); });

  // WhatsApp del CRM: el panel del lead anota cada plantilla enviada como
  // "Enviada plantilla N de WSP – <plantilla> – dd/mm hh:mm". Se pasan al registro personal de AdmisionGo.
  const RE_PLANTILLA = /Enviada plantilla (\d+) de WSP\s*[–—-]\s*([\w.\-]+)\s*[–—-]\s*(\d{1,2})\/(\d{1,2})\s+(\d{1,2}):(\d{2})/g;
  let ultimaLectura = '';
  async function leerEnviosCrm(dialog, lead) {
    const texto = dialog.innerText || '';
    const firma = `${claveDe(lead)}|${(texto.match(RE_PLANTILLA) || []).length}`;
    if (firma === ultimaLectura) return;
    ultimaLectura = firma;
    const ahora = new Date();
    const { admisiongoRecorriendo: recorriendo } = await chrome.storage.local.get('admisiongoRecorriendo').catch(() => ({}));
    const nuevos = [];
    for (const m of texto.matchAll(RE_PLANTILLA)) {
      const [linea, n, plantilla, dd, mm, hh, mi] = m;
      let anio = ahora.getFullYear();
      if (+mm > ahora.getMonth() + 1) anio -= 1; // diciembre visto en enero
      const fecha = new Date(anio, +mm - 1, +dd, +hh, +mi).toISOString();
      nuevos.push({ origen: recorriendo ? 'masivo' : 'uno a uno', id: `crm|${String(lead.telefono || lead.email).replace(/\s/g, '')}|${n}|${plantilla}|${dd}/${mm} ${hh}:${mi}`, canal: 'whatsapp_crm', nombre: lead.nombre, telefono: lead.telefono, email: lead.email, carrera: lead.carrera, asunto: `WhatsApp del CRM · plantilla ${n} (${plantilla})`, contenido: linea.trim(), fecha });
    }
    if (!nuevos.length) return;
    const { admisiongoRegistroExterno: cola = [], admisiongoRegistroVistos: vistos = [] } = await chrome.storage.local.get(['admisiongoRegistroExterno', 'admisiongoRegistroVistos']).catch(() => ({}));
    const yaVistos = new Set(vistos);
    const agregar = nuevos.filter((x) => !yaVistos.has(x.id));
    if (!agregar.length) return;
    await chrome.storage.local.set({ admisiongoRegistroExterno: [...cola, ...agregar].slice(-500), admisiongoRegistroVistos: [...vistos, ...agregar.map((x) => x.id)].slice(-3000) }).catch(() => {});
    setCapsule('WhatsApp del CRM', `${agregar.length} envío(s) de ${lead.nombre} irán a tu registro de AdmisionGo`);
  }

  // El CRM reutiliza el mismo panel para varios clientes: los datos se leen al hacer clic, no antes.
  function instalarBoton() {
    if (!vigente()) return;
    const dialog = panel();
    const lead = leadDelPanel(dialog);
    if (!lead) return;
    const clave = claveDe(lead);
    leerEnviosCrm(dialog, lead).catch(() => {});
    if (dialog.dataset.admisiongoLeadKey !== clave) {
      dialog.dataset.admisiongoLeadKey = clave;
      setCapsule('CRM detectado', lead.nombre);
      avisarExtension({ tipo: 'st-crm-lead', lead, origen: location.href });
    }
    if (dialog.querySelector('button[data-admisiongo-crm]')) return;
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.dataset.admisiongoCrm = 'true';
    boton.textContent = 'Enviar a AdmisionGo';
    Object.assign(boton.style, { margin: '10px 0', padding: '9px 12px', border: 0, borderRadius: '8px', background: '#004f45', color: '#fff', fontWeight: '600', cursor: 'pointer' });
    boton.title = 'Prepara un mensaje de remarketing con los datos de este lead';
    boton.addEventListener('click', mapearActual);
    const heading = dialog.querySelector('h2');
    (heading?.parentElement ?? dialog).appendChild(boton);
  }

  let espera = null;
  new MutationObserver(() => { if (espera) return; espera = setTimeout(() => { espera = null; instalarBoton(); if (vigente()) vigilarPopup(); }, 150); })
    .observe(document.body, { childList: true, subtree: true, characterData: true });
  document.addEventListener('keydown', (event) => {
    if (vigente() && event.ctrlKey && event.shiftKey && event.key.toLowerCase() === 'a') { event.preventDefault(); mapearActual(); }
  });
  // Seleccionar todo el panel y copiarlo (Ctrl+C) también lo mapea.
  document.addEventListener('copy', () => {
    if (!vigente()) return;
    const texto = window.getSelection()?.toString() ?? '';
    if (!esPanel(texto)) return;
    const lead = leadDelPanel(panel()) ?? leer(texto);
    if (lead) abrirAdmisionGo(lead);
  });
  instalarBotonesCapsula();
  instalarBoton();

  // Herramientas que usa el recorrido de la base (recorrido.js), sin duplicar código.
  // Resultado final desde AdmisionGo (29-12-2026): cambia el estado del lead y, si el CRM lo pide, elige el motivo.
  const escRe = (t) => String(t || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const ESTADOS_CRM = /^(Nuevo|Reabierto|Contactado|En Proceso|No contesta|En espera de documentos|Enviado a Matricular|En proceso de firma|Interesado Futuro|Cerrado|Matriculado|Lista Negra|Convalidaci[oó]n\/Homologaci[oó]n|Reasignaci[oó]n Hist[oó]rica)$/i;
  const selectorEstado = () => { const p = panel(); return p && Array.from(p.querySelectorAll('button[role="combobox"]')).find((b) => visible(b) && ESTADOS_CRM.test(textoDe(b))); };
  const dialogoMotivo = () => Array.from(document.querySelectorAll('[role="dialog"]')).filter(visible).find((d) => /Motivo de/i.test(textoDe(d).slice(0, 80)));
  async function cambiarEstadoCrm(estado, motivo = '') {
    const reE = new RegExp(`^${escRe(estado)}$`, 'i');
    const reM = motivo ? new RegExp(`^${escRe(motivo)}$`, 'i') : null;
    const trig = selectorEstado();
    if (!trig) return { ok: false, motivo: 'no encontré «Cambiar Estado» en la ficha del lead' };
    const p = panel();
    const motivoActual = () => { const b = Array.from((panel() || document).querySelectorAll('button')).find((x) => visible(x) && /^Cambiar$/i.test(textoDe(x))); return b ? textoDe(b.parentElement).replace(/^Motivo:\s*/i, '').replace(/\s*Cambiar$/i, '').replace(/^"|"$/g, '').trim() : ''; }; // chip junto a «Cambiar» (el historial también dice «Motivo:»)
    if (reE.test(textoDe(trig))) {
      if (!reM || reM.test(motivoActual())) return { ok: true, ya: true };
      const cambiar = Array.from(p.querySelectorAll('button')).find((b) => visible(b) && /^Cambiar$/i.test(textoDe(b)));
      if (!cambiar) return { ok: false, motivo: 'el lead ya tiene ese estado y no encontré «Cambiar» para el motivo' };
      await marcar(cambiar, 'motivo', 'cambiando el motivo');
      clic(cambiar);
    } else {
      await elegirEnSelector(trig, reE, 'estado', () => reE.test(textoDe(selectorEstado() || trig)) || Boolean(dialogoMotivo()) || Boolean(dialogoAgendar()));
    }
    if (reM) {
      const d = await esperar(dialogoMotivo, 6000);
      if (!d) return { ok: false, motivo: `el CRM no pidió el motivo; revisa que quedó «${estado}»` };
      const cb = d.querySelector('button[role="combobox"]');
      if (!cb || !(await elegirEnSelector(cb, reM, 'motivo'))) return { ok: false, motivo: `no pude elegir el motivo «${motivo}»; elígelo tú en el diálogo` };
      const conf = Array.from(d.querySelectorAll('button')).find((b) => /^Confirmar$/i.test(textoDe(b)) && !b.disabled);
      if (!conf) return { ok: false, motivo: 'no encontré «Confirmar» en el motivo' };
      await marcar(conf, 'motivo', motivo);
      clic(conf);
      await esperar(() => !dialogoMotivo(), 8000);
    } else if (await esperar(() => dialogoMotivo() || dialogoAgendar(), 2500)) {
      // «En Proceso» pide agendar el seguimiento (30-12-2026): el ejecutivo lo completa y confirma; se espera hasta 5 min.
      if (!dialogoAgendar() || dialogoMotivo()) return { ok: false, motivo: 'el CRM pide el motivo: complétalo tú en el diálogo abierto' };
      setCapsule('aviso', `el CRM pide agendar el seguimiento para dejarlo «${estado}»: elige el tipo (WhatsApp o Correo), la fecha y presiona «Agendar y cambiar estado»`);
      if (!await esperar(() => !dialogoAgendar(), 5 * 60000, 300)) return { ok: false, motivo: 'no se confirmó la agenda del seguimiento en 5 minutos' };
    }
    const ok = await esperar(() => { const t = selectorEstado(); return t && reE.test(textoDe(t)) && (!reM || reM.test(motivoActual())); }, 10000);
    return ok ? { ok: true } : { ok: false, motivo: `no pude confirmar que quedó «${estado}${motivo ? ` · ${motivo}` : ''}»; revísalo` };
  }
  // Si la conversación del lead sigue abierta, se finaliza con el mismo motivo (cuando existe en esa lista).
  async function finalizarConversacionCrm(motivo, comentario = '') {
    const p = panel();
    const b = p && Array.from(p.querySelectorAll('button')).find((x) => visible(x) && /^Finalizar conversaci[oó]n$/i.test(textoDe(x)));
    if (!b) return { ok: true, nada: true };
    await marcar(b, 'finalizar', 'finalizando la conversación');
    clic(b);
    const dlg = () => Array.from(document.querySelectorAll('[role="dialog"]')).filter(visible).find((d) => /Finalizar/i.test(textoDe(d).slice(0, 120)));
    const d = await esperar(dlg, 6000);
    if (!d) return { ok: false, motivo: 'no se abrió «Finalizar conversación»' };
    const cb = d.querySelector('button[role="combobox"]');
    if (cb && !(await elegirEnSelector(cb, new RegExp(`^${escRe(motivo)}$`, 'i'), 'motivo de finalización'))) return { ok: false, motivo: `elige tú el motivo de finalización (no encontré «${motivo}»)` };
    const caja = d.querySelector('textarea');
    if (caja && comentario) fijarValor(caja, comentario);
    for (const re of [/^Continuar$/i, /^Finalizar( conversaci[oó]n)?$/i]) {
      const bt = await esperar(() => { const dd = dlg(); return dd && Array.from(dd.querySelectorAll('button')).find((x) => re.test(textoDe(x)) && !x.disabled); }, 4000);
      if (bt) { clic(bt); await pausa(1200); }
    }
    const listo = await esperar(() => !dlg(), 8000);
    return listo ? { ok: true } : { ok: false, motivo: 'revisa el diálogo de finalización: quedó abierto' };
  }
  globalThis.AdmisionGoCrm = { cambiarEstadoCrm, finalizarConversacionCrm, vigente, cap, setCapsule, botonCapsula, marcar, pausa, clic, esperar, panel, leadDelPanel, textoDe, visible, dialogoAgendar, intentarTipificar, agregarNotaPanel, mismoTelefono, abrirAdmisionGo };
})();
