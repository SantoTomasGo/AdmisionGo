(() => {
  'use strict';
  // Bandejas del CRM → AdmisionGo (Eduardo, 23-12-2026). Lee «Flujo Outbound · Mis Leads» y «Mis Leads Meta»
  // tarjeta por tarjeta (abre cada una, lee su historial y la cierra; no cambia nada en el CRM) y deja el
  // resultado en chrome.storage (admisiongoBandejas). AdmisionGo lo muestra en «Bandejas», ordenado por
  // prioridad y con la respuesta sugerida, sin gastar nada: todo queda solo en este computador.
  const C = globalThis.AdmisionGoCrm;
  if (!C) return;
  const { botonCapsula, setCapsule, pausa, visible } = C;
  const RUTAS = { outbound: '/flujo-outbound-sales-managers', meta: '/flujo-meta-sales-managers' };
  const origenActual = () => Object.keys(RUTAS).find((k) => location.pathname.startsWith(RUTAS[k])) || '';
  let leyendo = false;
  // Avance en vivo (lo muestran la cápsula y AdmisionGo → Bandejas) y control Pausar / Detener.
  const nombreO = (o) => (o === 'meta' ? 'Meta' : 'Outbound');
  async function estado(e) { await chrome.storage.local.set({ admisiongoBandejaEstado: { ...e, fecha: Date.now() } }).catch(() => {}); }
  const control = async () => (await chrome.storage.local.get('admisiongoBandejaControl').catch(() => ({}))).admisiongoBandejaControl || '';
  // Espera mientras está en pausa; devuelve true si hay que detenerse.
  async function revisarControl(base) {
    let c = await control();
    if (c === 'pausa') { setCapsule('bandejas en pausa', `${base.texto} · presiona Seguir para continuar`); await estado({ ...base, estado: 'pausado' }); }
    while (c === 'pausa') { await pausa(700); c = await control(); }
    return c === 'detener';
  }

  // «hace alrededor de 2 horas», «hace 3 meses», «hace 1 día», «hace más de 1 año» → días (aprox.).
  function diasDe(hace) {
    const t = String(hace || '').toLowerCase();
    const n = Number((t.match(/(\d+)/) || [])[1] || (/(un|una) /.test(t) ? 1 : 0));
    if (/segundo|minuto|menos de un minuto/.test(t)) return 0;
    if (/hora/.test(t)) return Math.round((n / 24) * 100) / 100;
    if (/d[ií]a/.test(t)) return n || 1;
    if (/semana/.test(t)) return (n || 1) * 7;
    if (/mes/.test(t)) return (n || 1) * 30;
    if (/a[nñ]o/.test(t)) return (n || 1) * 365;
    return null;
  }
  const BAJA = /(d[ae]rme de baja|d[eé]nme de baja|dar de baja|de baja|^\s*(baja|stop|basta)\s*[.!]*\s*$|no me (escriban|escribas|contacten|contactes|llamen|molesten|manden|env[ií]en)|dejen de (escribir|mandar|enviar|llamar|molestar)|no quiero (recibir|que me)|no (me )?(sigan|vuelvan a) (escribi|envi|manda)|(eliminen|borren|eliminar|borrar) mis datos|unsubscribe)/i;
  const esHace = (l) => /^(hace |hoy|ayer)/i.test(l);

  // Cuadro del lead → datos y mensajes. Cada globo del historial es un mensaje: los de la derecha (ml-auto)
  // salieron de Santo Tomás (plantilla, bot o asesor); los de la izquierda los escribió el lead. Se leen las dos
  // conversaciones (WhatsApp y Messenger/Instagram) y se ordenan por antigüedad.
  function leerDialogo(d) {
    const texto = d.innerText || '';
    const L = texto.split('\n').map((x) => x.trim()).filter(Boolean);
    const campo = (k) => { const l = L.find((x) => x.startsWith(`${k}:`)); const v = l ? l.slice(k.length + 1).trim() : ''; return v && v !== '—' ? v : ''; };
    const iEtapa = L.indexOf('Etapa');
    const etapa = campo('Etapa') || (iEtapa >= 0 ? L[iEtapa + 1] : '');
    const mensajes = [], vistos = new Set();
    const globos = Array.from(d.querySelectorAll('[class*="max-w-"]')).filter((b) => b.parentElement && /overflow-y-auto/.test(b.parentElement.className || ''));
    for (const b of globos) {
      const ls = (b.innerText || '').split('\n').map((x) => x.trim()).filter(Boolean);
      if (!ls.length) continue;
      const hace = ls.findLast ? ls.findLast(esHace) : [...ls].reverse().find(esHace);
      let etiqueta = '';
      if (/^(Entrante|Saliente)(\s*·.*)?$|^(WhatsApp|Messenger|Instagram)$/.test(ls[0])) etiqueta = ls.shift();
      const cuerpo = ls.filter((x) => x !== hace).join('\n').slice(0, 1200);
      const dir = /ml-auto/.test(b.className || '') || /^Saliente/.test(etiqueta) ? 'out' : 'in';
      const clave = `${dir}|${cuerpo.slice(0, 80)}|${hace}`;
      if (vistos.has(clave)) continue; vistos.add(clave);
      const formulario = /Complet[eé] el formulario/i.test(cuerpo);
      mensajes.push({ dir, plantilla: (etiqueta.match(/·\s*(.+)$/) || [])[1] || (/Plantilla de WhatsApp enviada: (\S+)/.exec(cuerpo) || [])[1] || '', canal: /^(Messenger|Instagram)$/.test(etiqueta) ? etiqueta : (/^(Entrante|Saliente|WhatsApp)/.test(etiqueta) ? 'WhatsApp' : ''), texto: cuerpo, hace: hace || '', dias: diasDe(hace), formulario });
    }
    mensajes.sort((a, b) => (b.dias ?? 0) - (a.dias ?? 0));
    const asesores = [...new Set(mensajes.filter((x) => x.dir === 'out').flatMap((x) => [...x.texto.matchAll(/Mi nombre es ([A-ZÁÉÍÓÚÑ][a-záéíóúñ]+(?: [A-ZÁÉÍÓÚÑ][a-záéíóúñ]+)?)/g)].map((r) => r[1])))];
    const avisos = L.filter((l) => /ventana|no escribe hace|aún no responde|Disponible en|anti-spam|debe escribir primero|aún no tiene conversación/i.test(l)).slice(0, 4);
    return {
      etapa, email: campo('Email'), rut: campo('RUT'), carrera: campo('Carrera'), plantillaInicial: campo('Plantilla inicial'),
      asignado: (() => { const i = L.indexOf('Ejecutivo asignado:'); return i >= 0 ? L[i + 1] : ''; })(),
      mensajes, asesores, avisos,
    };
  }

  const dialogo = () => Array.from(document.querySelectorAll('[role="dialog"]')).filter(visible).at(-1) || null;
  // Responder desde AdmisionGo Móvil (25-12-2026): el PC abre el chat del cliente en Flujo Outbound, escribe el
  // texto que Eduardo dictó en el celular y lo envía. Si la ventana de 24 h está cerrada, no envía nada y avisa.
  chrome.runtime.onMessage.addListener((m, _s, responder) => {
    if (m?.tipo !== 'st-responder') return false;
    (async () => {
      try {
        const chat = await C.esperar(() => { const d = dialogo(); return d && /Finalizar conversaci|Ver en CRM/.test(d.innerText || '') ? d : null; }, 25000, 500);
        if (!chat) return responder({ error: 'no se abrió el chat del cliente en Flujo Outbound' });
        await pausa(1500);
        const caja = Array.from(chat.querySelectorAll('textarea, [contenteditable="true"], input[type="text"]')).find((x) => visible(x) && !x.disabled && !/nota|recordatorio|buscar/i.test(x.placeholder || ''));
        if (!caja) {
          const aviso = (chat.innerText || '').split('\n').find((l) => /ventana de 24h|no escribe hace|Disponible en|plantilla/i.test(l)) || 'no hay caja para escribir';
          return responder({ error: `no se puede responder por el chat: ${aviso.slice(0, 160)}` });
        }
        caja.focus();
        if (caja.isContentEditable) { document.execCommand('insertText', false, m.texto); }
        else { Object.getOwnPropertyDescriptor(Object.getPrototypeOf(caja), 'value').set.call(caja, m.texto); caja.dispatchEvent(new Event('input', { bubbles: true })); }
        setCapsule('respuesta desde el celular', `escribí el mensaje: ${m.texto.slice(0, 60)}`);
        await pausa(900);
        const zona = caja.closest('form') || caja.parentElement?.parentElement || chat;
        const enviar = Array.from(zona.querySelectorAll('button')).find((b) => visible(b) && !b.disabled && (/enviar|send/i.test(`${b.getAttribute('aria-label') || ''} ${b.title || ''} ${b.textContent || ''}`) || b.type === 'submit'))
          || Array.from(zona.querySelectorAll('button')).filter((b) => visible(b) && !b.disabled && b.querySelector('svg')).at(-1);
        if (enviar) enviar.click(); else caja.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, bubbles: true }));
        const salio = await C.esperar(() => ((caja.value ?? caja.textContent) || '').trim() === '' || (chat.innerText || '').includes(m.texto.slice(0, 40)) && ((caja.value ?? caja.textContent) || '').trim() !== m.texto.trim(), 10000, 400);
        setCapsule('respuesta desde el celular', salio ? 'mensaje enviado por el chat del CRM' : 'escribí el mensaje pero no pude confirmar el envío');
        responder(salio ? { ok: true, msg: 'respuesta enviada por el WhatsApp del CRM' } : { error: 'escribí el mensaje en el chat, pero no pude confirmar que salió: revísalo en el CRM' });
      } catch (e) { responder({ error: `falló al responder: ${e.message}` }); }
    })();
    return true;
  });
  async function cerrarDialogo() {
    for (let i = 0; i < 3 && dialogo(); i++) {
      const d = dialogo();
      const b = Array.from(d.querySelectorAll('button')).find((x) => /^(close|cerrar)$/i.test((x.innerText || x.getAttribute('aria-label') || '').trim()) || /close|cerrar/i.test(x.getAttribute('aria-label') || ''));
      if (b) b.click(); else document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await pausa(500);
    }
  }
  // Columnas del tablero: el título (p. ej. «Plantilla enviada») está en el encabezado de cada lista.
  function columnas() {
    const main = document.querySelector('main'); if (!main) return [];
    const scrollers = Array.from(main.querySelectorAll('[data-virtuoso-scroller], [data-testid="virtuoso-scroller"]'));
    const lista = scrollers.length ? scrollers : Array.from(new Set(Array.from(main.querySelectorAll('[data-index]')).map((x) => { let s = x.parentElement; while (s && s !== main && !(s.scrollHeight > s.clientHeight + 5 && /auto|scroll/.test(getComputedStyle(s).overflowY))) s = s.parentElement; return s; }).filter(Boolean)));
    return lista.map((s) => {
      let x = s, titulo = '';
      while (x && x !== main && !titulo) { x = x.parentElement; const t = (x?.firstElementChild?.innerText || '').split('\n').map((v) => v.trim()).filter(Boolean); if (t.length >= 2 && /^\d+$/.test(t[1]) && t[0].length < 40) titulo = t[0]; }
      return { scroller: s, titulo: titulo || 'Sin columna' };
    });
  }
  // Columnas vacías (sin lista) también cuentan para el resumen.
  function conteos() {
    const main = document.querySelector('main'); const out = {};
    if (!main) return out;
    for (const e of main.querySelectorAll('*')) { if (e.children.length > 3) continue; const t = (e.innerText || '').split('\n').map((v) => v.trim()).filter(Boolean); if (t.length === 2 && /^\d+$/.test(t[1]) && t[0].length < 40 && !/^\+?\d/.test(t[0])) out[t[0]] = Number(t[1]); }
    return out;
  }

  // modo 'rapido': abre solo tarjetas nuevas, las que cambiaron (columna, «hace …» o «Pendiente de respuesta»)
  // y las con movimiento en las últimas 48 h; el resto reutiliza lo ya leído. La primera lectura del día es
  // siempre completa. Si se detiene a medias, se conserva lo leído antes (no se pierde nada).
  const hoyTxt = () => new Date().toLocaleDateString('sv-SE');
  const n9 = (t) => String(t || '').replace(/\D/g, '').slice(-9);
  async function leerBandeja(origen, modo = 'rapido') {
    if (leyendo) return null;
    leyendo = true;
    const leads = [], vistos = new Set();
    const previo = ((await chrome.storage.local.get('admisiongoBandejas').catch(() => ({}))).admisiongoBandejas || {})[origen] || null;
    const completa = modo === 'todo' || !previo?.leads?.length || previo.completa !== hoyTxt();
    const porFirma = new Map((previo?.leads || []).filter((x) => x.firma).map((x) => [x.firma, x]));
    let abiertas = 0, reutilizadas = 0;
    try {
      // El CRM dibuja solo las tarjetas a la vista (lista virtual): se espera a que la página de ESTA bandeja
      // tenga sus contadores y tarjetas, y se le avisa que hubo scroll para que dibuje (si no, quedan en blanco).
      const despertar = () => { for (const sc of document.querySelectorAll('main [data-virtuoso-scroller]')) sc.dispatchEvent(new Event('scroll')); };
      await C.esperar(() => { despertar(); return origenActual() === origen && Object.keys(conteos()).length && (document.querySelector('main [data-index]') || Object.values(conteos()).every((v) => !v)); }, 20000, 500);
      // Si el buscador del CRM tiene algo escrito, la bandeja se ve filtrada: se limpia antes de leer.
      const buscador = document.querySelector('input[placeholder^="Buscar por nombre"]');
      if (buscador?.value) { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(buscador, ''); buscador.dispatchEvent(new Event('input', { bubbles: true })); await pausa(1500); }
      await pausa(1200);
      const total = Object.values(conteos()).reduce((a, b) => a + b, 0);
      await chrome.storage.local.set({ admisiongoBandejaControl: '' }).catch(() => {});
      bPausa.style.display = ''; bDet.style.display = '';
      setCapsule('bandejas', `leyendo ${nombreO(origen)}: ${total} tarjetas (solo leo, no cambio nada)`);
      await estado({ origen, n: 0, total, estado: 'leyendo', texto: `${nombreO(origen)}: empezando, ${total} tarjetas · ${completa ? 'lectura completa' : 'actualización rápida (solo lo que cambió)'} · solo lectura` });
      let detenido = false;
      const esperadas = conteos(), incompletas = [];
      for (const { scroller, titulo } of columnas()) {
        if (detenido) break;
        const mover = async (y) => { scroller.scrollTop = y; scroller.dispatchEvent(new Event('scroll')); await pausa(600); };
        await mover(0);
        let quieto = 0, vueltas = 0;
        while (quieto < 2) {
          const items = Array.from(scroller.querySelectorAll('[data-index]')).filter((x) => !vistos.has(`${titulo}#${x.dataset.index}`));
          if (!items.length) {
            const antes = scroller.scrollTop; await mover(scroller.scrollTop + Math.max(200, scroller.clientHeight * 0.7));
            if (scroller.scrollTop === antes) {
              quieto += 1;
              // Llegó al final: si faltan tarjetas según el contador de la columna, da una segunda vuelta desde arriba.
              const leidasCol = [...vistos].filter((v) => v.startsWith(`${titulo}#`)).length;
              if (quieto === 2 && vueltas < 1 && esperadas[titulo] > leidasCol) { vueltas += 1; quieto = 0; await mover(0); }
            }
            continue;
          }
          quieto = 0;
          if (detenido) break;
          for (const it of items) {
            const base0 = { origen, n: leads.length, total, columna: titulo, texto: `${nombreO(origen)}: tarjeta ${leads.length + 1} de ${total} · columna «${titulo}» · solo lectura` };
            if (await revisarControl(base0)) { detenido = true; break; }
            vistos.add(`${titulo}#${it.dataset.index}`);
            const lineas = (it.innerText || '').split('\n').map((v) => v.trim()).filter(Boolean);
            const tel = lineas.find((l) => /^\+?\d[\d\s]{7,}$/.test(l)) || '';
            const base = { origen, columna: titulo, nombre: lineas[0] || '', telefono: tel, canal: lineas.find((l) => /^(Messenger|Instagram|WhatsApp|Outbound|Inbound)$/.test(l)) || '', tarjetaHace: lineas.find(esHace) || '', estadoTarjeta: lineas.find((l) => /Pendiente|respuesta/i.test(l)) || '' };
            if (origen === 'meta') base.carrera = lineas.find((l, i) => i > 1 && !esHace(l) && l !== base.canal && l !== tel) || '';
            base.firma = `${titulo}|${lineas.join('|')}`;
            const antes = porFirma.get(base.firma);
            const reciente = (diasDe(base.tarjetaHace) ?? 0) < 2 || /Pendiente/i.test(base.estadoTarjeta);
            if (!completa && antes && !reciente) {
              porFirma.delete(base.firma);
              leads.push({ ...antes, ...base, mensajes: antes.mensajes });
              reutilizadas += 1;
              await estado({ origen, n: leads.length, total, columna: titulo, estado: 'leyendo', texto: `${nombreO(origen)}: tarjeta ${leads.length} de ${total} · sin cambios (uso lo ya leído) · ${abiertas} abiertas por cambio` });
              continue;
            }
            abiertas += 1;
            it.scrollIntoView({ block: 'center' }); await pausa(150);
            (it.querySelector('p') || it).click();
            const d = await C.esperar(dialogo, 5000);
            let detalle = {};
            if (d) { await pausa(700); detalle = leerDialogo(d); }
            await cerrarDialogo();
            const lead = { ...base, ...detalle, carrera: detalle.carrera || base.carrera || '' };
            // Pidió la baja en cualquier mensaje suyo → queda en «No contactar» y en su historial de AdmisionGo.
            const msgBaja = (lead.mensajes || []).find((x) => x.dir === 'in' && !x.formulario && BAJA.test(x.texto || ''));
            if (msgBaja) {
              lead.baja = msgBaja.texto.slice(0, 160);
              try { await chrome.runtime.sendMessage({ tipo: 'st-no-contactar', telefono: lead.telefono, nombre: lead.nombre, email: lead.email || '', frase: `${lead.baja} (${msgBaja.hace})`, origen: 'bandejas' }); } catch { /* sin conexión */ }
            }
            leads.push(lead);
            setCapsule('bandejas', `${nombreO(origen)}: ${leads.length} de ${total} leídas`);
            await estado({ origen, n: leads.length, total, columna: titulo, estado: 'leyendo', texto: `${nombreO(origen)}: tarjeta ${leads.length} de ${total} · ${completa ? 'leída' : antes ? 'abierta (movimiento en 48 h)' : 'abierta (nueva o cambió)'} · columna «${titulo}» · solo lectura${lead.baja ? ' · ⛔ pidió la baja' : ''}` });
          }
        }
      }
      for (const [t, n] of Object.entries(esperadas)) { const leidasCol = [...vistos].filter((v) => v.startsWith(`${t}#`)).length; if (n > leidasCol) incompletas.push(`${t} ${leidasCol}/${n}`); }
      // Detenido a medias o columnas incompletas: se mantienen los clientes que no alcanzó a ver (no se pierde nada).
      if ((detenido || incompletas.length) && previo?.leads?.length) { const ya = new Set(leads.map((x) => `${n9(x.telefono)}|${x.nombre}|${x.carrera}`)); for (const x of previo.leads) if (!ya.has(`${n9(x.telefono)}|${x.nombre}|${x.carrera}`)) leads.push(x); }
      const r = { fecha: Date.now(), conteos: conteos(), leads, completa: completa && !detenido && !incompletas.length ? hoyTxt() : (previo?.completa || ''), resumen: { abiertas, reutilizadas, completa, incompletas } };
      const todo = (await chrome.storage.local.get('admisiongoBandejas').catch(() => ({}))).admisiongoBandejas || {};
      const filtrada = Boolean(document.querySelector('input[placeholder^="Buscar por nombre"]')?.value);
      if (previo?.leads?.length && (filtrada || !leads.length || leads.length < previo.leads.length * 0.5)) {
        // Lectura sospechosa (0 tarjetas, buscador con filtro o menos de la mitad): se conserva la anterior. Nunca se borra nada.
        setCapsule('bandejas', `${nombreO(origen)}: el CRM mostró ${leads.length} de ${previo.leads.length} clientes (¿filtro o carga incompleta?). Conservé la lectura anterior; usa «Actualización profunda».`);
        await estado({ origen, n: 0, total, estado: 'detenido', texto: `${nombreO(origen)}: el CRM mostró solo ${leads.length} tarjetas (antes ${previo.leads.length}). No guardé esta lectura para no perder datos; repite con «Actualización profunda».` });
        r.detenido = true; return r;
      }
      if (previo?.leads?.length) await chrome.storage.local.set({ admisiongoBandejasRespaldo: { ...((await chrome.storage.local.get('admisiongoBandejasRespaldo').catch(() => ({}))).admisiongoBandejasRespaldo || {}), [origen]: previo } }).catch(() => {});
      todo[origen] = r;
      await chrome.storage.local.set({ admisiongoBandejas: todo });
      setCapsule(detenido ? 'bandejas detenidas' : 'bandejas listas', `${leads.length} de ${total} leads de ${nombreO(origen)} en AdmisionGo → «Bandejas»${detenido ? ' (detenido por ti: se guardó lo leído)' : ''}`);
      await estado({ origen, n: detenido ? abiertas + reutilizadas : total, total, estado: detenido ? 'detenido' : 'listo', texto: `${nombreO(origen)}: ${detenido ? 'detenido por ti (lo no revisado queda como estaba)' : 'terminado'} · ${total} tarjetas · ${completa ? `lectura completa: ${abiertas} abiertas` : `${abiertas} cambiaron y se leyeron, ${reutilizadas} sin cambios`}${incompletas.length ? ` · ⚠ el CRM no mostró todas en: ${incompletas.join(', ')} (conservé las de la lectura anterior)` : ''}` });
      r.detenido = detenido;
      return r;
    } catch (e) {
      setCapsule('error', `bandejas: ${e.message}`); return null;
    } finally { leyendo = false; bPausa.style.display = 'none'; bDet.style.display = 'none'; }
  }

  // Botón en la cápsula solo en las páginas de bandeja.
  const bLeer = botonCapsula('📥 Llevar bandeja a AdmisionGo', () => { const o = origenActual(); if (o) leerBandeja(o, 'rapido'); }, { grupo: 'Bandeja y respuestas' });
  const bPausa = botonCapsula('⏸ Pausar lectura', async () => { const c = await control(); await chrome.storage.local.set({ admisiongoBandejaControl: c === 'pausa' ? '' : 'pausa' }); bPausa.textContent = c === 'pausa' ? '⏸ Pausar lectura' : '▶ Seguir lectura'; }, { grupo: 'Bandeja y respuestas' });
  const bDet = botonCapsula('⏹ Detener lectura', () => chrome.storage.local.set({ admisiongoBandejaControl: 'detener' }), { grupo: 'Bandeja y respuestas' });
  bPausa.style.display = 'none'; bDet.style.display = 'none';
  bLeer.title = 'Lee todas las tarjetas de esta bandeja (sin cambiar nada) y las muestra ordenadas en AdmisionGo → Bandejas';
  const mostrar = () => { bLeer.style.display = origenActual() ? '' : 'none'; };
  mostrar(); setInterval(mostrar, 1500);

  // Pedido desde AdmisionGo: la extensión abrió esta pestaña para leer una o ambas bandejas, en orden.
  (async () => {
    const { admisiongoBandejaPedido: p } = await chrome.storage.local.get('admisiongoBandejaPedido').catch(() => ({}));
    if (!p || p.hasta < Date.now() || !p.cola?.length) return;
    const o = origenActual();
    if (o !== p.cola[0]) return;
    const leido = await leerBandeja(o, p.modo === 'todo' ? 'todo' : 'rapido');
    const resto = leido?.detenido ? [] : p.cola.slice(1);
    if (resto.length) { await chrome.storage.local.set({ admisiongoBandejaPedido: { ...p, cola: resto } }); location.href = RUTAS[resto[0]]; return; }
    await chrome.storage.local.set({ admisiongoBandejaPedido: { ...p, cola: [], hasta: 0 } });
    try { await chrome.runtime.sendMessage({ tipo: 'st-bandejas-listo' }); } catch { /* sin conexión */ }
  })();

  // «Abrir en el CRM» desde AdmisionGo → Bandejas: busca al cliente por teléfono (o nombre) y abre su ficha. Solo lectura.
  (async () => {
    const { admisiongoCrmBuscar: b } = await chrome.storage.local.get('admisiongoCrmBuscar').catch(() => ({}));
    if (!b || b.hasta < Date.now() || (b.origen && origenActual() && b.origen !== origenActual())) return;
    const { admisiongoBandejaPedido: ped } = await chrome.storage.local.get('admisiongoBandejaPedido').catch(() => ({}));
    if (leyendo || (ped?.hasta > Date.now() && ped.cola?.length)) return;
    await chrome.storage.local.remove('admisiongoCrmBuscar').catch(() => {});
    const input = await C.esperar(() => document.querySelector('input[placeholder^="Buscar por nombre"]'), 15000);
    if (!input) return;
    const nueve = String(b.telefono || '').replace(/\D/g, '').slice(-9);
    const escribir = (v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, v); input.dispatchEvent(new Event('input', { bubbles: true })); };
    escribir(nueve || b.nombre || '');
    const tarjeta = await C.esperar(() => Array.from(document.querySelectorAll('[data-index]')).find((e) => (nueve && (e.innerText || '').replace(/\D/g, '').includes(nueve)) || (!nueve && b.nombre && (e.innerText || '').includes(b.nombre))), 8000);
    if (!tarjeta && nueve && b.nombre) escribir(b.nombre);
    const t = tarjeta || await C.esperar(() => Array.from(document.querySelectorAll('[data-index]')).find((e) => (e.innerText || '').includes(b.nombre)), 6000);
    if (t) { t.scrollIntoView({ block: 'center' }); (t.querySelector('p') || t).click(); }
  })();
})();
