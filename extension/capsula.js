// Cápsula única de AdmisionGo: la misma en la plataforma, el CRM y WhatsApp.
// - Lugar de partida por página (decisión de Eduardo, 22-12-2026): CRM abajo a la izquierda, WhatsApp arriba a la
//   derecha, AdmisionGo a la izquierda sobre la mitad baja. El ejecutivo igual puede arrastrarla tomándola de
//   cualquier zona sin botones, y queda recordada por página (23-12-2026). Doble clic en el título: vuelve a su lugar.
// - Tamaño normal o compacto (botón «A»), y minimizado: se comparten entre páginas.
// - El registro (log) es uno solo para todo el flujo: cada página escribe en él a través de fondo.js.
// - Los botones son propios de cada página (zona), pero viven dentro de la misma cápsula.
(() => {
  'use strict';
  const CLAVE_POS = 'admisiongoCapsula', CLAVE_LOG = 'admisiongoLog', CLAVE_LUGAR = 'admisiongoCapsulaLugar';
  const LUGAR = {
    crm: { left: '30px', bottom: '8px', top: 'auto', right: 'auto' },
    whatsapp: { right: '20px', top: '76px', left: 'auto', bottom: 'auto' },
    plataforma: { left: '12px', bottom: '200px', top: 'auto', right: 'auto' },
  };
  // En AdmisionGo, un lugar de partida por sección para que no estorbe (decisión de Eduardo, 23-12-2026);
  // en «Enviar» parte minimizada. Igual se arrastra y se recuerda por sección.
  // Configuración recomendada = la de Eduardo en su Edge (capturas del 23-12-2026, ventana de 1920 px):
  // en Inicio abierta al centro; en el resto minimizada cerca del borde derecho. Se arrastra y se recuerda por sección;
  // «Configuración recomendada» en AdmisionGo borra lo recordado y vuelve a estos lugares.
  const LUGAR_WEB = {
    inicio: { right: '975px', top: '584px', left: 'auto', bottom: 'auto' },
    atender: { right: '150px', top: '280px', left: 'auto', bottom: 'auto' },
    postulantes: { right: '136px', top: '356px', left: 'auto', bottom: 'auto' },
    actividad: { right: '686px', top: '196px', left: 'auto', bottom: 'auto' },
    carreras: { right: '160px', top: '158px', left: 'auto', bottom: 'auto' },
    mensajes: { right: '138px', top: '168px', left: 'auto', bottom: 'auto' },
  };
  const MINIMIZADA_EN = new Set(['atender', 'postulantes', 'actividad', 'carreras', 'mensajes']);
  const seccionWeb = () => (location.hash.replace(/^#\/?/, '').split(/[?/]/)[0] || 'inicio');
  const VERDE = '#004f45', ROJO = '#8b1e2d';

  function crear(pagina) {
    document.querySelectorAll('[data-admisiongo-capsula]').forEach((e) => e.remove());
    const version = chrome.runtime.getManifest().version;
    const caja = document.createElement('aside');
    caja.dataset.admisiongoCapsula = pagina;
    caja.innerHTML = '<div data-cab><b></b><span data-acc><button type="button" data-tam title="Letra más chica o normal">Aa</button><button type="button" data-ver title="Ver el registro de todo el flujo">Registro</button><button type="button" data-min title="Minimizar o abrir"></button></span></div>'
      + '<div data-prog></div><div data-masivo></div><div data-cuerpo><div data-texto></div><div data-zona></div><ol data-log></ol><button type="button" data-copiar>Copiar log</button></div>';
    Object.assign(caja.style, { position: 'fixed', left: '14px', bottom: '14px', zIndex: '2147483647', width: '290px', padding: '8px 10px', borderRadius: '10px', background: VERDE, color: '#fff', font: '13px Arial,sans-serif', boxShadow: '0 5px 20px #0004', userSelect: 'none' });
    const $ = (s) => caja.querySelector(s);
    $('[data-cab] b').textContent = `AdmisionGo ${version}`;
    Object.assign($('[data-cab]').style, { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', cursor: 'grab', font: '600 12px Arial,sans-serif' });
    $('[data-acc]').style.cssText = 'display:flex;gap:4px';
    const chico = { border: '1px solid rgba(255,255,255,.35)', borderRadius: '5px', padding: '0 7px', background: 'transparent', color: '#fff', font: '700 11px Arial', lineHeight: '18px', cursor: 'pointer' };
    Object.assign($('[data-ver]').style, chico); Object.assign($('[data-min]').style, chico); Object.assign($('[data-tam]').style, chico);
    // Clave del lugar: la página; en AdmisionGo, además, la sección.
    // Cápsula unificada (Eduardo, 30-12-2026: «que se mantenga consistente siempre, independiente de que cambie de
    // pestaña; en un masivo debe ser la misma»): un solo lugar para todas las páginas y secciones, mismo tamaño y
    // estado. Lo que se arrastra en una pestaña se ve igual en las otras.
    const claveLugar = () => 'todas';
    const lugarFijo = () => LUGAR.crm;
    Object.assign(caja.style, lugarFijo());
    // Avance en un espacio fijo de 2 líneas (Eduardo, 29-12-2026: la cápsula no debe cambiar de alto en pleno flujo).
    $('[data-texto]').style.cssText = 'margin-top:6px;padding:5px 7px;line-height:1.35;height:2.7em;box-sizing:content-box;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;font-weight:600;background:rgba(0,0,0,.18);border-radius:6px'
    // Conteo del flujo en curso (Eduardo, 30-12-2026): título de lo que hace y «N de total», siempre a la vista,
    // también con la cápsula minimizada. Lo publica recorrido.js en admisiongoEstadoFlujo.
    const prog = $('[data-prog]');
    prog.style.cssText = 'display:none;margin-top:6px;padding:6px 8px;border-radius:7px;background:rgba(255,255,255,.14)';
    let finProg = null;
    const pintarProg = (e) => {
      clearTimeout(finProg);
      const activo = e && e.proceso && (e.corriendo || e.flujoUno);
      const reciente = e && e.proceso && e.n && Date.now() - (e.t || 0) < 60000;
      if (!activo && !reciente) { prog.style.display = 'none'; return; }
      const n = Number(e.n) || 0, total = Math.max(Number(e.total) || 0, n);
      const pct = total ? Math.round((n / total) * 100) : 0;
      const esc = (t) => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
      prog.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:baseline;gap:6px"><b style="font:700 11px Arial,sans-serif;letter-spacing:.04em;text-transform:uppercase">${esc(activo ? e.proceso : `Terminado · ${e.proceso}`)}</b><b style="font:700 15px Arial,sans-serif;white-space:nowrap">${n}${total ? ` de ${total}` : ''}</b></div>`
        + (total ? `<div style="height:6px;margin:5px 0 4px;border-radius:3px;background:rgba(255,255,255,.25);overflow:hidden"><div style="height:100%;width:${pct}%;background:#F26549"></div></div>` : '')
        + (activo && e.lead ? `<div style="font:11px Arial,sans-serif;opacity:.9;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(e.lead)}${e.pausado ? ' · en pausa' : ''}${e.eta ? ` · termina ${new Date(e.eta).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })}` : ''}</div>` : '');
      prog.style.display = 'block';
      if (!activo) finProg = setTimeout(() => { prog.style.display = 'none'; }, Math.max(1000, 60000 - (Date.now() - (e.t || 0))));
    };
    // Masivo en curso: el mismo bloque en todas las páginas (reloj de la pausa anti-bloqueo y controles). Mientras
    // corre se ocultan los botones propios de cada página (salvo Tipificar, avisos que piden acción e «Ir a»).
    const est = document.createElement('style');
    est.textContent = '[data-admisiongo-capsula][data-enmasivo="1"] [data-zona] > :not([data-ir]):not([data-grupo="Tipificar"]):not([data-siempre]){display:none !important}';
    caja.append(est);
    const masivo = $('[data-masivo]');
    masivo.style.cssText = 'display:none;margin-top:6px';
    let flujoAct = null, espera = null;
    const relojTxt = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
    const bM = (t, fn, fondo = 'rgba(255,255,255,.14)') => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; Object.assign(b.style, { border: 0, borderRadius: '6px', padding: '6px 4px', cursor: 'pointer', font: '700 11.5px Arial,sans-serif', background: fondo, color: '#fff' }); b.addEventListener('mousedown', (e) => e.preventDefault()); b.addEventListener('click', (e) => { e.stopPropagation(); fn(); }); return b; };
    const relojM = document.createElement('div');
    relojM.style.cssText = 'display:none;padding:6px 8px;border-radius:7px;background:rgba(0,0,0,.22);margin-bottom:6px';
    const filaM = document.createElement('div'); filaM.style.cssText = 'display:grid;grid-template-columns:1fr 1fr 1fr;gap:4px';
    const bPausa = bM('⏸ Pausar', () => chrome.storage.local.set({ admisiongoPausaPedida: Date.now() }).catch(() => {}));
    const bSig = bM('Siguiente ⏭', () => chrome.storage.local.set({ admisiongoSiguientePedido: Date.now() }).catch(() => {}));
    const bDet = bM('⏹ Detener', () => { chrome.storage.local.set({ admisiongoDetenerTodo: Date.now() }).catch(() => {}); chrome.storage.local.remove(['admisiongoEnvioAuto', 'admisiongoCorreoAuto', 'admisiongoFlujoUno']).catch(() => {}); }, '#8b1e2d');
    filaM.append(bPausa, bSig, bDet); masivo.append(relojM, filaM);
    const pintarMasivo = () => {
      const en = Boolean(flujoAct?.corriendo);
      caja.dataset.enmasivo = en ? '1' : '0';
      masivo.style.display = en ? 'block' : 'none';
      bPausa.textContent = flujoAct?.pausado ? '▶ Seguir' : '⏸ Pausar';
      bPausa.style.background = flujoAct?.pausado ? '#F26549' : 'rgba(255,255,255,.14)';
      const quedan = espera ? espera.fin - Date.now() : 0;
      if (en && espera && quedan > 0) {
        const pct = Math.min(100, Math.max(0, 100 - (quedan / Math.max(1, espera.total)) * 100));
        relojM.innerHTML = `<div style="display:flex;justify-content:space-between;gap:6px;font:700 11.5px Arial,sans-serif"><span>⏳ ${String(espera.titulo).replace(/</g, '&lt;')}</span><b style="font:700 15px Arial,sans-serif">${relojTxt(quedan)}</b></div><div style="height:5px;margin:5px 0 3px;border-radius:3px;background:rgba(255,255,255,.25);overflow:hidden"><div style="height:100%;width:${pct}%;background:#9fe3d6"></div></div><div style="font:11px Arial,sans-serif;opacity:.85">${String(espera.detalle || 'Espera a propósito para cuidar tu WhatsApp: sigue trabajando.').replace(/</g, '&lt;')}</div>`;
        relojM.style.display = 'block';
      } else relojM.style.display = 'none';
    };
    setInterval(() => { if (espera) pintarMasivo(); }, 1000);
    chrome.storage.local.get(['admisiongoEstadoFlujo', 'admisiongoEspera']).then((r) => { if (flujoAct === null) { pintarProg(r.admisiongoEstadoFlujo); flujoAct = r.admisiongoEstadoFlujo || null; } if (espera === null) espera = r.admisiongoEspera || null; pintarMasivo(); }).catch(() => {});
    chrome.storage.onChanged.addListener((c, area) => {
      if (area !== 'local') return;
      if (c.admisiongoEstadoFlujo) { pintarProg(c.admisiongoEstadoFlujo.newValue); flujoAct = c.admisiongoEstadoFlujo.newValue || null; pintarMasivo(); }
      if (c.admisiongoEspera) { espera = c.admisiongoEspera.newValue || null; pintarMasivo(); }
    });
    const zona = $('[data-zona]');
    zona.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin-top:8px';
    const lista = $('[data-log]');
    lista.style.cssText = 'display:none;max-height:180px;overflow:auto;margin:8px 0 0;padding:6px 6px 6px 24px;background:#0003;border-radius:6px;font:11px/1.4 Consolas,monospace;user-select:text';
    const copiar = $('[data-copiar]');
    Object.assign(copiar.style, { ...chico, display: 'none', marginTop: '6px', padding: '4px 8px' });
    let entradas = [];
    let verLog = false;

    const plegar = (si) => {
      caja.dataset.min = si ? '1' : '0';
      $('[data-min]').textContent = si ? '+' : '−';
      $('[data-cuerpo]').style.display = si ? 'none' : 'block';
      caja.style.width = si ? 'auto' : (caja.dataset.compacta === '1' ? '215px' : '290px');
    };
    // Compacta: más angosta, letra y botones más chicos.
    const compactar = (si) => {
      caja.dataset.compacta = si ? '1' : '0';
      caja.style.font = si ? '11px Arial,sans-serif' : '13px Arial,sans-serif';
      caja.style.padding = si ? '6px 8px' : '8px 10px';
      $('[data-tam]').textContent = si ? 'A+' : 'A';
      zona.querySelectorAll('button').forEach((b) => { b.style.padding = si ? '3px 6px' : '6px 9px'; b.style.fontSize = si ? '10.5px' : '12px'; });
      plegar(caja.dataset.min === '1');
    };
    let pos = null;
    const guardar = () => {
      const r = caja.getBoundingClientRect();
      pos = { fx: r.left / innerWidth, fy: r.top / innerHeight, min: caja.dataset.min === '1', compacta: caja.dataset.compacta === '1' };
      chrome.storage.local.set({ [CLAVE_POS]: pos }).catch(() => {});
    };
    const aplicar = (p) => { if (!p) return; pos = p; compactar(Boolean(p.compacta)); plegar(Boolean(p.min)); ubicar(); };
    // Lugar elegido por el ejecutivo en esta página (fracción de la ventana); si no hay, el lugar fijo.
    let lugar = null;
    const ubicar = () => {
      if (!lugar) { Object.assign(caja.style, { left: '', right: '', top: '', bottom: '' }, lugarFijo()); requestAnimationFrame(() => encajar?.()); return; }
      const r = caja.getBoundingClientRect();
      const x = Math.min(Math.max(0, lugar.fx * innerWidth), Math.max(0, innerWidth - r.width));
      const y = Math.min(Math.max(0, lugar.fy * innerHeight), Math.max(0, innerHeight - Math.min(r.height, 60)));
      Object.assign(caja.style, { left: `${x}px`, top: `${y}px`, right: 'auto', bottom: 'auto' });
      requestAnimationFrame(() => encajar?.());
    };
    // Siempre completa en pantalla (Eduardo, 23-12-2026): al expandirse o crecer, si se sale por un borde se
    // corre lo justo hacia adentro (sin cambiar el lugar guardado del ejecutivo); si es más alta que la
    // ventana, se le pone scroll. Al plegarse vuelve sola a su lugar.
    let encajando = false;
    const encajar = () => {
      if (encajando) return; encajando = true;
      caja.style.transform = '';
      caja.style.maxHeight = `${Math.max(120, innerHeight - 16)}px`; caja.style.overflowY = 'auto';
      const r = caja.getBoundingClientRect(), m = 8;
      let dx = 0, dy = 0;
      if (r.right > innerWidth - m) dx = innerWidth - m - r.right;
      if (r.left + dx < m) dx = m - r.left;
      if (r.bottom > innerHeight - m) dy = innerHeight - m - r.bottom;
      if (r.top + dy < m) dy = m - r.top;
      if (dx || dy) caja.style.transform = `translate(${Math.round(dx)}px, ${Math.round(dy)}px)`;
      requestAnimationFrame(() => { encajando = false; });
    };
    try { new ResizeObserver(() => encajar()).observe(caja); } catch { /* navegador antiguo */ }
    addEventListener('resize', () => encajar());
    const guardarLugar = async (l) => {
      const { [CLAVE_LUGAR]: todos = {} } = await chrome.storage.local.get(CLAVE_LUGAR).catch(() => ({}));
      const k = claveLugar(); if (l) todos[k] = l; else delete todos[k];
      chrome.storage.local.set({ [CLAVE_LUGAR]: todos }).catch(() => {});
    };
    // Arrastre desde cualquier zona que no sea un botón, un campo, un enlace o el texto del log.
    caja.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || e.target.closest('button, input, select, textarea, a, label, [data-log]')) return;
      const r = caja.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
      let movio = false;
      const mover = (ev) => {
        if (!movio && Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 4) return;
        if (!movio && caja.style.transform) { const t = caja.getBoundingClientRect(); caja.style.transform = ''; Object.assign(caja.style, { left: `${t.left}px`, top: `${t.top}px`, right: 'auto', bottom: 'auto' }); }
        movio = true; caja.style.cursor = 'grabbing';
        const x = Math.min(Math.max(0, ev.clientX - dx), innerWidth - r.width), y = Math.min(Math.max(0, ev.clientY - dy), innerHeight - 40);
        Object.assign(caja.style, { left: `${x}px`, top: `${y}px`, right: 'auto', bottom: 'auto' });
      };
      const soltar = () => {
        removeEventListener('pointermove', mover, true); removeEventListener('pointerup', soltar, true);
        caja.style.cursor = '';
        if (!movio) return;
        const f = caja.getBoundingClientRect();
        lugar = { fx: f.left / innerWidth, fy: f.top / innerHeight };
        guardarLugar(lugar);
      };
      addEventListener('pointermove', mover, true); addEventListener('pointerup', soltar, true);
      e.preventDefault();
    });
    $('[data-cab]').addEventListener('dblclick', (e) => { if (e.target.closest('button')) return; lugar = null; ubicar(); guardarLugar(null); });
    $('[data-cab]').title = 'Arrástrala desde aquí (o cualquier zona sin botones). Doble clic: vuelve a su lugar fijo';
    addEventListener('resize', () => ubicar());

    // En «Enviar» abrir o minimizar es solo para esa vez: no cambia la preferencia de las otras secciones.
    $('[data-min]').onclick = (e) => { e.stopPropagation(); plegar(caja.dataset.min !== '1'); guardar(); };
    $('[data-tam]').onclick = (e) => { e.stopPropagation(); compactar(caja.dataset.compacta !== '1'); guardar(); };
    $('[data-ver]').onclick = (e) => { e.stopPropagation(); verLog = !verLog; if (verLog) plegar(false); pintar(); };
    copiar.onclick = async (e) => {
      e.stopPropagation();
      const texto = [`AdmisionGo ${version}`, ...entradas.map(linea)].join('\n');
      try { await navigator.clipboard.writeText(texto); copiar.textContent = 'Log copiado ✓'; } catch { copiar.textContent = 'No se pudo copiar'; }
      setTimeout(() => { copiar.textContent = 'Copiar log'; }, 1800);
    };
    // Arrastre: ver más arriba (se recuerda el lugar por página).

    const NOMBRES = { plataforma: 'web', crm: 'CRM', whatsapp: 'WhatsApp', owa: 'Outlook', flujo: 'flujo' };
    const linea = (x) => `${new Date(x.t).toLocaleTimeString('es-CL', { hourCycle: 'h23' })} [${NOMBRES[x.pagina] ?? x.pagina}] ${x.detail ? `${x.stage}: ${x.detail}` : x.stage}`;
    function pintar() {
      const ultima = entradas.at(-1);
      const tx = ultima ? (ultima.detail ? `${ultima.stage}: ${ultima.detail}` : ultima.stage) : 'lista';
      $('[data-texto]').textContent = tx.charAt(0).toUpperCase() + tx.slice(1);
      $('[data-texto]').title = tx; // texto completo al pasar el mouse
      const error = ultima?.stage === 'error';
      caja.style.background = error ? ROJO : VERDE;
      if (error && caja.dataset.min === '1') plegar(false);
      lista.style.display = verLog ? 'block' : 'none';
      copiar.style.display = verLog ? 'inline-block' : 'none';
      if (verLog) {
        lista.replaceChildren(...entradas.slice(-60).map((x) => { const li = document.createElement('li'); li.textContent = linea(x); if (x.stage === 'error') li.style.color = '#ffb3b3'; return li; }));
        lista.scrollTop = lista.scrollHeight;
      }
    }

    // Escribe en el registro compartido (fondo.js lo ordena). Si la extensión perdió la conexión,
    // se muestra igual aquí, para que nunca falle en silencio.
    function estado(stage, detail = '') {
      const entrada = { t: Date.now(), pagina, stage, detail: String(detail ?? '') };
      try {
        chrome.runtime.sendMessage({ tipo: 'st-log', entrada }).catch(() => { entradas.push(entrada); pintar(); });
      } catch { entradas.push({ ...entrada, stage: 'error', detail: 'la extensión se actualizó: recarga esta página con F5' }); pintar(); }
    }

    // Grupos: los botones de un mismo flujo quedan juntos bajo un título chico (Bandeja y respuestas,
    // Recorrido y masivo, Tipificar…). Un grupo sin botones visibles se oculta solo.
    const grupos = new Map();
    const grupoDe = (nombre) => {
      if (!nombre) return zona;
      if (grupos.has(nombre)) return grupos.get(nombre).cuerpo;
      const g = document.createElement('div');
      g.style.cssText = 'flex-basis:100%;display:flex;flex-direction:column;gap:4px;border-top:1px solid rgba(255,255,255,.18);padding-top:5px';
      const t = document.createElement('div'); t.textContent = nombre;
      t.style.cssText = 'font:700 10px Arial,sans-serif;letter-spacing:.04em;text-transform:uppercase;opacity:.75';
      const cuerpo = document.createElement('div'); cuerpo.style.cssText = nombre === 'Ir a' ? 'display:grid;grid-template-columns:repeat(4,1fr);gap:4px' : 'display:grid;grid-template-columns:1fr 1fr;gap:5px';
      g.dataset.grupo = nombre;
      if (nombre === 'Ir a') { g.style.order = '99'; g.dataset.ir = '1'; } // siempre al final
      g.append(t, cuerpo); zona.appendChild(g); grupos.set(nombre, { g, cuerpo });
      return cuerpo;
    };
    setInterval(() => { for (const { g, cuerpo } of grupos.values()) g.style.display = Array.from(cuerpo.children).some((b) => b.style.display !== 'none') ? 'flex' : 'none'; }, 800);
    const boton = (texto, accion, { principal = false, grupo = '' } = {}) => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = texto;
      Object.assign(b.style, { border: 0, borderRadius: '6px', padding: '6px 8px', minHeight: '30px', cursor: 'pointer', font: '600 12px Arial,sans-serif', lineHeight: '1.2', textAlign: 'center', whiteSpace: 'normal', background: principal ? '#F26549' : '#d9fdd3', color: principal ? '#fff' : VERDE });
      // Acción principal y textos largos ocupan todo el ancho; el resto va de a dos por fila.
      const ancho = () => { b.style.gridColumn = principal || grupo === 'Ir a' ? (grupo === 'Ir a' ? 'auto' : '1 / -1') : (b.textContent.length > 20 ? '1 / -1' : 'auto'); };
      new MutationObserver(ancho).observe(b, { childList: true, characterData: true, subtree: true }); ancho();
      b.addEventListener('mousedown', (e) => e.preventDefault()); // no borra selecciones de la página
      b.addEventListener('click', (e) => { e.stopPropagation(); accion(b); });
      if (caja.dataset.compacta === '1') { b.style.padding = '3px 6px'; b.style.fontSize = '10.5px'; }
      grupoDe(grupo).appendChild(b);
      return b;
    };

    // Botón compartido: apenas hay un envío por tipificar, aparece en TODAS las páginas.
    // Desde la web o WhatsApp lleva al CRM y ahí completa la tipificación.
    let botonTipificar = null;
    const revisarEnvio = (envio) => {
      const vigente = envio && !envio.hecho && Date.now() - (envio.fecha || 0) < 3 * 3600000;
      if (!vigente || pagina === 'crm') { botonTipificar?.remove(); botonTipificar = null; return; }
      const medio = envio.medio === 'correo' ? 'Correo' : 'WhatsApp';
      if (!botonTipificar) botonTipificar = boton('', () => { try { chrome.runtime.sendMessage({ tipo: 'st-tipificar-ir' }).catch(() => {}); } catch {} }, { principal: true });
      botonTipificar.textContent = envio.fallo ? `Reintentar tipificación (${medio})` : `Tipificar en CRM: Contactado (${medio})`;
    };
    chrome.storage.local.get('admisiongoUltimoEnvio').then((r) => revisarEnvio(r.admisiongoUltimoEnvio)).catch(() => {});
    // Mientras corre el recorrido, en las otras páginas (WhatsApp, AdmisionGo) también hay «Detener todo».
    let botonDetener = null;
    const revisarRecorrido = (si) => {
      botonDetener?.remove(); botonDetener = null; return; // ahora en el bloque común del masivo
      // eslint-disable-next-line no-unreachable
      if (!si) { botonDetener?.remove(); botonDetener = null; return; }
      if (!botonDetener) {
        botonDetener = boton('⏹ Detener todo', () => { chrome.storage.local.set({ admisiongoDetenerTodo: Date.now(), admisiongoRecorriendo: false }).catch(() => {}); chrome.storage.local.remove(['admisiongoEnvioAuto', 'admisiongoCorreoAuto', 'admisiongoFlujoUno']).catch(() => {}); estado('recorrido detenido', 'detenido por ti desde esta página'); });
        Object.assign(botonDetener.style, { background: '#8b1e2d', color: '#fff' });
      }
    };
    chrome.storage.local.get('admisiongoRecorriendo').then((r) => revisarRecorrido(r.admisiongoRecorriendo)).catch(() => {});
    chrome.storage.onChanged.addListener((c, area) => { if (area === 'local' && c.admisiongoRecorriendo) revisarRecorrido(c.admisiongoRecorriendo.newValue); });
    chrome.storage.onChanged.addListener((c, area) => { if (area === 'local' && c.admisiongoUltimoEnvio) revisarEnvio(c.admisiongoUltimoEnvio.newValue); });

    // Los paneles del CRM (Radix) se cierran ante un clic o foco "afuera": la cápsula no deja
    // que sus clics lleguen a la página, así usarla nunca cierra el panel del lead.
    for (const t of ['pointerdown', 'mousedown', 'touchstart', 'focusin']) caja.addEventListener(t, (e) => e.stopPropagation());
    // «Ir a» (29-12-2026): saltar a cualquiera de las cuatro pestañas de trabajo sin abrir duplicados.
    const DESTINOS = [['admisiongo', 'AdmisionGo', 'plataforma'], ['crm', 'CRM', 'crm'], ['whatsapp', 'WhatsApp', 'whatsapp'], ['outlook', 'Outlook', 'owa']];
    for (const [d, t, pag] of DESTINOS) {
      if (pag === pagina) continue;
      const b = boton(t, () => { chrome.runtime.sendMessage({ tipo: 'st-ir', destino: d }).catch(() => {}); }, { grupo: 'Ir a' });
      Object.assign(b.style, { padding: '4px 2px', minHeight: '24px', fontSize: '11px', background: 'rgba(255,255,255,.12)', color: '#fff' });
      b.title = `Ir a la pestaña de ${t} (si no está abierta, la abre)`;
    }
    document.documentElement.appendChild(caja);
    plegar(false);
    // AdmisionGo es una sola página con secciones (#/...): al cambiar de sección cambia el lugar y, en «Enviar»,
    // parte minimizada (sin tocar la preferencia general; el «+» la abre).
    let lugares = {};
    const seccionMin = () => {};
    chrome.storage.local.get([CLAVE_POS, CLAVE_LOG, CLAVE_LUGAR]).then((r) => { lugares = r[CLAVE_LUGAR] || {}; lugar = lugares[claveLugar()] ?? null; ubicar(); aplicar(r[CLAVE_POS]); seccionMin(); const l = r[CLAVE_LOG] ?? []; if (l.length >= entradas.length) entradas = l; pintar(); }).catch(() => pintar());
    chrome.storage.onChanged.addListener((cambios, area) => {
      if (area !== 'local') return;
      if (cambios[CLAVE_POS]) aplicar(cambios[CLAVE_POS].newValue);
      if (cambios[CLAVE_LUGAR]) { lugares = cambios[CLAVE_LUGAR].newValue || {}; lugar = lugares[claveLugar()] ?? null; ubicar(); }
      if (cambios[CLAVE_LOG]) { entradas = cambios[CLAVE_LOG].newValue ?? []; pintar(); }
    });
    return { estado, boton, zona, abrir: () => { plegar(false); guardar(); }, caja };
  }

  globalThis.AdmisionGoCapsula = { crear };
})();
