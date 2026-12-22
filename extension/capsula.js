// Cápsula única de AdmisionGo: la misma en la plataforma, el CRM y WhatsApp.
// - Posición fija por página (decisión de Eduardo, 22-12-2026): CRM abajo a la izquierda, WhatsApp arriba a la
//   derecha, AdmisionGo a la izquierda sobre la mitad baja. Siempre en el mismo lugar; no se arrastra.
// - Tamaño normal o compacto (botón «A»), y minimizado: se comparten entre páginas.
// - El registro (log) es uno solo para todo el flujo: cada página escribe en él a través de fondo.js.
// - Los botones son propios de cada página (zona), pero viven dentro de la misma cápsula.
(() => {
  'use strict';
  const CLAVE_POS = 'admisiongoCapsula', CLAVE_LOG = 'admisiongoLog', CLAVE_VIVO = 'admisiongoVivo';
  const reloj = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

  // Reloj grande de las esperas del recorrido: se ve en todas las páginas (lo publica recorrido.js en
  // admisiongoVivo una vez por espera; aquí se cuenta hacia atrás). Grande o compacto, se recuerda.
  let relojChico = false;
  function relojPantalla(v) {
    let d = document.getElementById('admisiongo-espera');
    const activo = v && v.fin && Date.now() < v.fin + 1500;
    if (!activo) { d?.remove(); return false; }
    if (!d) {
      d = document.createElement('div'); d.id = 'admisiongo-espera';
      d.innerHTML = '<style>#admisiongo-espera{position:fixed;top:18px;left:50%;transform:translateX(-50%);z-index:2147483646;width:min(440px,92vw);background:#004F45;color:#fff;border-radius:16px;padding:14px 18px 16px;box-shadow:0 12px 32px rgba(0,0,0,.28);font-family:Roboto,Arial,sans-serif;border-bottom:4px solid #F26549}#admisiongo-espera .t{font:600 13px/1.3 Roboto,Arial,sans-serif;letter-spacing:.3px;opacity:.92;display:flex;align-items:center;gap:8px}#admisiongo-espera .t i{width:9px;height:9px;border-radius:50%;background:#F26549;animation:agLatido 1.2s ease-in-out infinite}#admisiongo-espera .r{font:700 34px/1.1 "Oswald","Roboto Condensed",Arial,sans-serif;margin:6px 0 8px}#admisiongo-espera .b{height:6px;border-radius:9px;background:rgba(255,255,255,.18);overflow:hidden}#admisiongo-espera .b span{display:block;height:100%;background:#F26549;border-radius:9px;transition:width 1s linear}#admisiongo-espera .d{font-size:12px;opacity:.85;margin-top:8px;line-height:1.35}#admisiongo-espera .x{position:absolute;top:8px;right:10px;border:0;border-radius:6px;background:rgba(255,255,255,.16);color:#fff;font:700 11px Arial;padding:3px 7px;cursor:pointer}#admisiongo-espera.chico{width:auto;min-width:170px;padding:6px 12px 8px;border-radius:999px;top:10px}#admisiongo-espera.chico .t span,#admisiongo-espera.chico .d{display:none}#admisiongo-espera.chico .t{position:absolute;left:12px;top:12px}#admisiongo-espera.chico .r{font-size:17px;margin:0 30px 4px 18px}#admisiongo-espera.chico .b{height:4px}#admisiongo-espera.chico .x{top:6px;right:8px}@keyframes agLatido{0%,100%{opacity:.35;transform:scale(.8)}50%{opacity:1;transform:scale(1.15)}}</style><div class="t"><i></i><span></span></div><div class="r"></div><div class="b"><span></span></div><div class="d"></div><button type="button" class="x" title="Reloj compacto / grande"></button>';
      document.documentElement.append(d);
      const x = d.querySelector('.x');
      const poner = (chico) => { d.classList.toggle('chico', chico); x.textContent = chico ? '⤢' : '–'; };
      poner(relojChico);
      x.onclick = (e) => { e.stopPropagation(); relojChico = !relojChico; poner(relojChico); chrome.storage.local.set({ admisiongoRelojChico: relojChico }).catch(() => {}); };
      for (const t of ['pointerdown', 'mousedown', 'touchstart', 'focusin']) d.addEventListener(t, (e) => e.stopPropagation());
    }
    const restante = Math.max(0, v.fin - Date.now());
    d.querySelector('.t span').textContent = v.titulo;
    d.querySelector('.r').textContent = reloj(restante);
    d.querySelector('.b span').style.width = `${Math.min(100, Math.max(0, 100 - (restante / Math.max(1, v.total)) * 100))}%`;
    d.querySelector('.d').textContent = v.detalle || '';
    return true;
  }
  const LUGAR = {
    crm: { left: '30px', bottom: '8px', top: 'auto', right: 'auto' },
    whatsapp: { right: '20px', top: '76px', left: 'auto', bottom: 'auto' },
    plataforma: { left: '12px', bottom: '200px', top: 'auto', right: 'auto' },
  };
  const VERDE = '#004f45', ROJO = '#8b1e2d';

  function crear(pagina) {
    document.querySelectorAll('[data-admisiongo-capsula]').forEach((e) => e.remove());
    const version = chrome.runtime.getManifest().version;
    const caja = document.createElement('aside');
    caja.dataset.admisiongoCapsula = pagina;
    caja.innerHTML = '<div data-cab><b></b><span data-acc><button type="button" data-tam title="Tamaño compacto / normal">A</button><button type="button" data-ver title="Ver el registro de todo el flujo">log</button><button type="button" data-min></button></span></div>'
      + '<div data-cuerpo><div data-texto></div><div data-zona></div><ol data-log></ol><button type="button" data-copiar>Copiar log</button></div>';
    Object.assign(caja.style, { position: 'fixed', left: '14px', bottom: '14px', zIndex: '2147483647', width: '290px', padding: '8px 10px', borderRadius: '10px', background: VERDE, color: '#fff', font: '13px Arial,sans-serif', boxShadow: '0 5px 20px #0004', userSelect: 'none' });
    const $ = (s) => caja.querySelector(s);
    $('[data-cab] b').textContent = `AdmisionGo ${version}`;
    Object.assign($('[data-cab]').style, { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', cursor: 'default', font: '600 12px Arial,sans-serif' });
    $('[data-acc]').style.cssText = 'display:flex;gap:4px';
    const chico = { border: 0, borderRadius: '5px', padding: '0 7px', background: '#d9fdd3', color: VERDE, font: '700 12px Arial', lineHeight: '18px', cursor: 'pointer' };
    Object.assign($('[data-ver]').style, chico); Object.assign($('[data-min]').style, chico); Object.assign($('[data-tam]').style, chico);
    Object.assign(caja.style, LUGAR[pagina] || LUGAR.crm);
    $('[data-texto]').style.cssText = 'margin-top:5px;line-height:1.35;font-weight:600';
    const zona = $('[data-zona]');
    zona.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin-top:8px';
    const lista = $('[data-log]');
    lista.style.cssText = 'display:none;max-height:180px;overflow:auto;margin:8px 0 0;padding:6px 6px 6px 24px;background:#0003;border-radius:6px;font:11px/1.4 Consolas,monospace;user-select:text';
    const copiar = $('[data-copiar]');
    Object.assign(copiar.style, { ...chico, display: 'none', marginTop: '6px', padding: '4px 8px' });
    let entradas = [];
    let vivo = null;
    const latir = () => { const hay = relojPantalla(vivo); if (!hay && vivo) vivo = null; pintar(); };
    setInterval(() => { if (vivo) latir(); }, 1000);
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
    const aplicar = (p) => { if (!p) return; pos = p; compactar(Boolean(p.compacta)); plegar(Boolean(p.min)); Object.assign(caja.style, LUGAR[pagina] || LUGAR.crm); };

    $('[data-min]').onclick = (e) => { e.stopPropagation(); plegar(caja.dataset.min !== '1'); guardar(); };
    $('[data-tam]').onclick = (e) => { e.stopPropagation(); compactar(caja.dataset.compacta !== '1'); guardar(); };
    $('[data-ver]').onclick = (e) => { e.stopPropagation(); verLog = !verLog; if (verLog) plegar(false); pintar(); };
    copiar.onclick = async (e) => {
      e.stopPropagation();
      const texto = [`AdmisionGo ${version}`, ...entradas.map(linea)].join('\n');
      try { await navigator.clipboard.writeText(texto); copiar.textContent = 'Log copiado ✓'; } catch { copiar.textContent = 'No se pudo copiar'; }
      setTimeout(() => { copiar.textContent = 'Copiar log'; }, 1800);
    };
    // Sin arrastre: la cápsula queda siempre en el lugar fijo de esta página.

    const NOMBRES = { plataforma: 'web', crm: 'CRM', whatsapp: 'WhatsApp', flujo: 'flujo' };
    const linea = (x) => `${new Date(x.t).toLocaleTimeString('es-CL')} [${NOMBRES[x.pagina] ?? x.pagina}] ${x.detail ? `${x.stage}: ${x.detail}` : x.stage}`;
    function pintar() {
      const ultima = entradas.at(-1);
      const enVivo = vivo && Date.now() < vivo.fin + 1500 && (!ultima || vivo.t >= ultima.t - 2000) && ultima?.stage !== 'error';
      $('[data-texto]').textContent = enVivo ? `⏳ ${vivo.titulo}: ${reloj(vivo.fin - Date.now())} · sigo trabajando`
        : ultima ? (ultima.detail ? `${ultima.stage}: ${ultima.detail}` : ultima.stage) : 'lista';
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

    const boton = (texto, accion, { principal = false } = {}) => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = texto;
      Object.assign(b.style, { border: 0, borderRadius: '6px', padding: '6px 9px', cursor: 'pointer', font: '600 12px Arial,sans-serif', textAlign: 'left', background: principal ? '#F26549' : '#d9fdd3', color: principal ? '#fff' : VERDE });
      b.addEventListener('mousedown', (e) => e.preventDefault()); // no borra selecciones de la página
      b.addEventListener('click', (e) => { e.stopPropagation(); accion(b); });
      if (caja.dataset.compacta === '1') { b.style.padding = '3px 6px'; b.style.fontSize = '10.5px'; }
      zona.appendChild(b);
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
    chrome.storage.onChanged.addListener((c, area) => { if (area === 'local' && c.admisiongoUltimoEnvio) revisarEnvio(c.admisiongoUltimoEnvio.newValue); });

    // Los paneles del CRM (Radix) se cierran ante un clic o foco "afuera": la cápsula no deja
    // que sus clics lleguen a la página, así usarla nunca cierra el panel del lead.
    for (const t of ['pointerdown', 'mousedown', 'touchstart', 'focusin']) caja.addEventListener(t, (e) => e.stopPropagation());
    document.documentElement.appendChild(caja);
    plegar(false);
    chrome.storage.local.get([CLAVE_POS, CLAVE_LOG, CLAVE_VIVO, 'admisiongoRelojChico']).then((r) => { relojChico = Boolean(r.admisiongoRelojChico); vivo = r[CLAVE_VIVO] || null; relojPantalla(vivo); aplicar(r[CLAVE_POS]); const l = r[CLAVE_LOG] ?? []; if (l.length >= entradas.length) entradas = l; pintar(); }).catch(() => pintar());
    chrome.storage.onChanged.addListener((cambios, area) => {
      if (area !== 'local') return;
      if (cambios[CLAVE_POS]) aplicar(cambios[CLAVE_POS].newValue);
      if (cambios[CLAVE_LOG]) { entradas = cambios[CLAVE_LOG].newValue ?? []; pintar(); }
      if (cambios[CLAVE_VIVO]) { vivo = cambios[CLAVE_VIVO].newValue || null; latir(); }
      if (cambios.admisiongoRelojChico) {
        relojChico = Boolean(cambios.admisiongoRelojChico.newValue);
        const d = document.getElementById('admisiongo-espera');
        if (d) { d.classList.toggle('chico', relojChico); d.querySelector('.x').textContent = relojChico ? '⤢' : '–'; }
      }
    });
    return { estado, boton, zona, abrir: () => { plegar(false); guardar(); }, caja };
  }

  globalThis.AdmisionGoCapsula = { crear };
})();
