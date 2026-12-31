(() => {
  'use strict';
  // Recorrido de la base (CRM): lead por lead, abre el contacto, ENVÍA por el medio elegido (WhatsApp Web
  // y/o plantilla del WhatsApp del CRM), tipifica como Contactado, confirma el agendamiento, cierra la
  // ficha y sigue con el siguiente. Decisión de Eduardo (22-12-2026): solo el recorrido envía solo;
  // en "Enviar información" (uno a uno) el ejecutivo sigue presionando Enviar. El correo lo envía él en Outlook.
  // Para cuidar el WhatsApp del ejecutivo: ritmo humano entre chats, pausa larga cada 10 mensajes,
  // límite diario y alto inmediato si WhatsApp muestra cualquier aviso de restricción.
  const C = globalThis.AdmisionGoCrm;
  if (!C) return;
  const { cap, setCapsule, botonCapsula, marcar, pausa, clic, esperar, panel, leadDelPanel, textoDe, visible, dialogoAgendar, intentarTipificar, mismoTelefono, abrirAdmisionGo } = C;

  const MEDIOS = [['web', 'WhatsApp Web'], ['crm', 'WhatsApp del CRM'], ['correo', 'Correo (Outlook)'], ['web+crm', 'WhatsApp Web + WhatsApp CRM'], ['web+correo', 'WhatsApp Web + correo'], ['crm+correo', 'WhatsApp CRM + correo'], ['web+crm+correo', 'WhatsApp Web + CRM + correo']];
  const DEFECTO = { medio: 'web', gWeb: true, gCrm: false, gCorreo: false, tipificar: true, cerrar: true, limite: 30, min: 60, max: 120, saltarContactados: true, saltarTrabajados: true, diasTrabajado: 7 };
  const hoy = () => new Date().toLocaleDateString('sv-SE');
  const azar = (a, b) => Math.round(a + Math.random() * (b - a));
  const leer = async (k, d) => (await chrome.storage.local.get(k).catch(() => ({})))[k] ?? d;
  const guardar = (k, v) => chrome.storage.local.set({ [k]: v }).catch(() => {});
  const log = (stage, detail) => { setCapsule(stage, detail); };
  // Primero que todo (25-12-2026): el CRM contesta las órdenes aunque algo de la cápsula falle al cargar; si
  // falla, la respuesta dice el error exacto (antes el celular solo veía «el CRM no responde»).
  let errorCarga = '';
  addEventListener('error', (e) => { if (/recorrido|crm|bandejas|lead/.test(e.filename || '')) { errorCarga = `${e.message} (${(e.filename || '').split('/').pop()}:${e.lineno})`; log('error', errorCarga); } });
  chrome.runtime.onMessage.addListener((m, _s, responder) => {
    if (m?.tipo !== 'st-recorrido') return false;
    (async () => {
      try {
      const d = await leer('admisiongoWspDiario', {});
      const hechosHoy = d.fecha === hoy() ? d.n : 0;
      if (m.accion === 'vista') return responder({ config, leads: plan(), wspHoy: hechosHoy, corriendo, pausado, quedanHoy: await wspQuedanHoy().catch(() => null), segWeb: (await segundosPorCliente({ gWeb: true }).catch(() => 120)) - 30, mensajes: await leer('admisiongoVistaMensajes', {}), enRemarketing: enRemarketing(), pagina: filas().length, buscador: (Array.from(document.querySelectorAll('input[type="search"], input[placeholder]')).find((i) => visible(i) && /buscar|search/i.test(i.placeholder || '')) || {}).value || '' });
      // Réplica en AdmisionGo Móvil (25-12-2026): guarda la configuración elegida en el celular y/o parte con ella sin diálogos.
      if (m.accion === 'config') { config = { ...config, ...limpiarRemota(m.config), ...FIJO }; guardar('admisiongoRecorridoConfig', config); return responder({ ok: true, config }); }
      if (m.accion === 'iniciar-remoto') { if (corriendo || flujoUnoEnCurso) return responder({ error: 'ya hay un masivo o un flujo en curso' }); const r = await Promise.race([iniciar(limpiarRemota(m.config)), new Promise((ok) => setTimeout(() => ok(null), 5000))]); return responder(r?.error ? r : { ok: true, corriendo }); }
      if (m.accion === 'iniciar') { if (!corriendo) iniciar(); else if (pausado) alternarPausa(); return responder({ ok: true, corriendo: true }); }
      if (m.accion === 'pausar') { if (corriendo && !pausado) alternarPausa(); return responder({ ok: true }); }
      if (m.accion === 'seguir') { if (corriendo && pausado) alternarPausa(); return responder({ ok: true }); }
      if (m.accion === 'nota-movil') { if (corriendo || flujoUnoEnCurso) return responder({ error: 'Hay un masivo o un flujo en curso en el CRM: la nota queda para después.' }); notaMovil({ nombre: m.nombre || '', telefono: m.telefono || '' }, m.texto || '').then((ok) => chrome.storage.local.set({ admisiongoNotaMovilResultado: { telefono: m.telefono, ok, t: Date.now() } })).catch(() => {}); return responder({ ok: true }); }
      if (m.accion === 'tipificar-movil') { if (corriendo || flujoUnoEnCurso) return responder({ error: 'Hay un masivo o un flujo en curso en el CRM: espera que termine.' }); tipificarMovil({ nombre: m.nombre || '', telefono: m.telefono || '' }, m.texto || ''); return responder({ ok: true }); }
      if (m.accion === 'finalizar-lead') { if (corriendo || flujoUnoEnCurso) return responder({ error: 'Hay un masivo o un flujo en curso en el CRM: espera que termine.' }); finalizarLead({ nombre: m.nombre || '', telefono: m.telefono || '' }, m).then((r) => chrome.storage.local.set({ admisiongoFinalizarResultado: { telefono: m.telefono, nombre: m.nombre || '', ...r, t: Date.now() } })).catch(() => {}); return responder({ ok: true }); }
      if (m.accion === 'repaso-cola') { if (corriendo || flujoUnoEnCurso) return responder({ error: 'Hay un masivo o un flujo en curso en el CRM: espera que termine.' }); repasoCola(m.telefono || '', m.telefonos || [], { directo: Boolean(m.directo), titulo: m.titulo || '', plantilla: String(m.plantilla || ''), promo: Boolean(m.promo), alto: m.alto && typeof m.alto === 'object' ? m.alto : null }); return responder({ ok: true }); }
      if (m.accion === 'revision') { const desde = Number(m.desde) || Date.now() - 7 * 86400000; if (revisando || corriendo || flujoUnoEnCurso) return responder({ error: 'hay un masivo, flujo o revisión en curso' }); revisionCompleta(desde); return responder({ ok: true, msg: 'revisión completa iniciada' }); }
      if (m.accion === 'detener') { if (corriendo || flujoUnoEnCurso) parar('detenido desde el menú de la extensión'); return responder({ ok: true }); }
      return responder({ error: 'acción desconocida' });
      } catch (e) { responder({ error: `la extensión falló en el CRM: ${e.message}${errorCarga ? ` · al cargar: ${errorCarga}` : ''}` }); }
    })();
    return true;
  });

  let config = { ...DEFECTO };
  let corriendo = false;
  let plMasivo = null;
  let tituloMasivo = 'Masivo'; // plantillas elegidas para el masivo en curso («solo hoy»); la guardada queda intacta
  let flujoUnoEnCurso = false; // declarado arriba: mostrarControles() lo lee al cargar
  let pausado = false;
  let detener = false;
  let siguiente = null; // resuelve la espera actual cuando el ejecutivo presiona "Siguiente"
  let enCurso = null; // cliente del masivo en curso (para ofrecer «Terminar flujo» apenas se detiene)

  // ---------- Panel de configuración en la cápsula ----------
  const caja = document.createElement('div');
  Object.assign(caja.style, { display: 'none', width: '100%', marginTop: '6px', padding: '8px', borderRadius: '8px', background: '#ffffff1a', font: '12px Arial,sans-serif' });
  // Protecciones FIJAS (22-12-2026): el ejecutivo no las ajusta. WhatsApp no publica cifras para WhatsApp Web;
  // dice que bloquea por envíos masivos/automáticos y por reportes de usuarios (faq.whatsapp.com/361005896189245),
  // así que se fija un ritmo prudente y se evita escribir dos veces a la misma persona.
  const FIJO = { limite: 30, min: 60, max: 120, saltarContactados: true, saltarTrabajados: true, diasTrabajado: 7 };
  const nota = document.createElement('div');
  Object.assign(nota.style, { color: '#fff', fontSize: '11.5px', lineHeight: '1.45' });
  nota.innerHTML = '<b>Protecciones fijas (no se cambian):</b><br>• Máximo 30 WhatsApp Web por día (cada día un tope distinto entre 24 y 30).<br>• Ritmo que cambia solo: cada día un perfil distinto, esperas de 1 a 3 min al azar entre chats, a veces una pausa extra, y una pausa larga de 6 a 12 min cada 7 a 13 mensajes (nunca el mismo patrón).<br>• Salta los ya Contactados y los trabajados en los últimos 7 días (nunca escribe dos veces seguidas a la misma persona).<br>• Se detiene al tiro ante cualquier aviso de WhatsApp.<br>• Opción «WhatsApp Web en cola»: de día haces correo, CRM y tipificación, y el WhatsApp Web queda pendiente; después lo envías con «📨 WhatsApp pendientes».<br>Las gestiones (WhatsApp Web, WhatsApp CRM, correo, tipificar) se eligen al presionar Iniciar. La plantilla es la elegida en AdmisionGo.';
  caja.append(nota);
  cap.zona.appendChild(caja);

  const aplicarConfig = (c) => { config = { ...DEFECTO, ...c, ...FIJO }; };
  // Solo las opciones que el ejecutivo puede elegir (las protecciones FIJAS nunca vienen de afuera).
  const limpiarRemota = (c = {}) => { const r = {}; for (const k of ['gWeb', 'wspCola', 'gCrm', 'gCorreo', 'cerrar']) if (k in c) r[k] = Boolean(c[k]); if (!r.gWeb && 'gWeb' in r) r.wspCola = false; if (c.alto && typeof c.alto === 'object') r.alto = { modo: ['', 'horas', 'hora', 'leads'].includes(c.alto.modo) ? c.alto.modo : '', horas: Number(c.alto.horas) || 3, hora: /^\d{1,2}:\d{2}$/.test(c.alto.hora || '') ? c.alto.hora : '18:00', leads: Math.max(1, Number(c.alto.leads) || 20) }; for (const k of ['plantillaWsp', 'plantillaCorreo']) if (k in c) r[k] = String(c[k] || ''); if ('aceptarTarde' in c) r.aceptarTarde = Boolean(c.aceptarTarde); if (typeof c.promo === 'boolean') r.promo = c.promo; r.medio = [r.gWeb && 'web', r.gCrm && 'crm', r.gCorreo && 'correo'].filter(Boolean).join('+'); return r; };
  leer('admisiongoRecorridoConfig', DEFECTO).then(aplicarConfig);
  // Si se cambia desde AdmisionGo (o en otra pestaña), la cápsula y el recorrido en curso lo toman al tiro.
  chrome.storage.onChanged.addListener((c, area) => { if (area === 'local' && c.admisiongoRecorridoConfig?.newValue) aplicarConfig(c.admisiongoRecorridoConfig.newValue); });

  // 30-12-2026 (Eduardo: «ese botón es inútil, no deja configurar nada, solo muestra un texto tremendo»): ahora lleva
  // a AdmisionGo › Enviar (pantalla normal), donde se marcan los medios, «WhatsApp Web en cola» y «Guardar configuración».
  // Las protecciones fijas siguen igual; su texto ya no se muestra aquí (está en el resumen de «Iniciar masivo»).
  const bConfig = botonCapsula('⚙ Configurar masivo', () => {
    if (corriendo) return log('masivo en curso', 'para cambiar la configuración, primero detén el masivo');
    chrome.runtime.sendMessage({ tipo: 'st-ir', destino: 'admisiongo', ruta: '/atender?desde=crm' }).catch?.(() => {});
  }, { grupo: 'Recorrido y masivo' });
  bConfig.title = 'Abre AdmisionGo › Enviar para elegir medios, plantilla, promoción y «WhatsApp Web en cola», y presionar «💾 Guardar configuración».';
  const bPlay = botonCapsula('▶ Iniciar masivo', () => (corriendo ? alternarPausa() : iniciar()), { principal: true, grupo: 'Recorrido y masivo' });
  bPlay.title = 'Parte el envío masivo con la configuración guardada: recorre los leads uno por uno, envía y tipifica cada uno.';
  const bSig = botonCapsula('Siguiente ⏭', () => { if (siguiente) { const s = siguiente; siguiente = null; s('saltar'); } }, { grupo: 'Recorrido y masivo' });
  const bStop = botonCapsula('⏹ Detener', () => parar('detenido por ti'), { grupo: 'Recorrido y masivo' });
  let altoActual = () => 0;
  const bProg = botonCapsula('🗓 Programar masivo', () => ventanaProgramar(), { grupo: 'Recorrido y masivo' });
  bProg.title = 'Deja masivos programados: día, hora de inicio y hora de término. Parten solos con la configuración guardada (el CRM debe quedar abierto).';
  const bAlto = botonCapsula('⏱ Alto', () => cambiarAlto(altoActual()), { grupo: 'Recorrido y masivo' });
  bAlto.title = 'Programa cuándo se detiene solo el recorrido (horas, hora fija o cantidad de leads)';
  // WhatsApp Web en cola (decisión de Eduardo, 23-12-2026): de día se hace todo lo demás y el WhatsApp Web
  // queda pendiente; fuera de la oficina se repasa la cola buscando cada lead en el buscador del CRM.
  let nCola = 0;
  const bCola = botonCapsula('📨 WhatsApp pendientes', () => repasoCola(), { grupo: 'Recorrido y masivo' });
  bCola.title = 'Envía los WhatsApp Web que dejaste en cola, buscando cada lead en el buscador del CRM, y los tipifica';
  // Flujo a medias (23-12-2026, Eduardo): si el masivo se detiene en medio de un cliente, queda guardado qué
  // pasos le faltaban y la cápsula ofrece «Terminar flujo de …» (hace solo lo que faltó) o «Dejar así».
  let pendienteFlujo = null;
  const bTerm = botonCapsula('⏯ Terminar flujo', () => terminarPendiente(), { principal: true, grupo: 'Recorrido y masivo' });
  bTerm.title = 'Completa solo los pasos que le faltaron al último cliente (WhatsApp, correo, tipificar, cerrar ficha)';
  // Por tipificar (23-12-2026): si el CRM no deja tipificar a un lead (popup que no se cierra), el recorrido ya
  // no se queda parado: espera 3 min por si lo haces tú, lo anota aquí y sigue. Este botón los retoma uno a uno.
  let nPorTip = 0;
  leer('admisiongoPorTipificar', []).then((l) => { nPorTip = l.length; mostrarControles(); });
  chrome.storage.onChanged.addListener((c, area) => { if (area === 'local' && c.admisiongoPorTipificar) { nPorTip = (c.admisiongoPorTipificar.newValue || []).length; mostrarControles(); } });
  const bPorTip = botonCapsula('📋 Por tipificar', () => repasoPorTipificar(), { principal: true, grupo: 'Tipificar' });
  const bDejar = botonCapsula('Dejar así', () => ponerPendiente(null), { grupo: 'Recorrido y masivo' });
  bDejar.title = 'Olvida el flujo a medias de ese cliente';
  const textoTerm = (a) => `⏯ Terminar flujo de ${String(a.lead.nombre || 'cliente').split(/\s+/).slice(0, 2).join(' ')}`;
  function ponerPendiente(a) {
    pendienteFlujo = a;
    if (a) { guardar('admisiongoFlujoPendiente', a); bTerm.textContent = textoTerm(a); } else chrome.storage.local.remove('admisiongoFlujoPendiente').catch(() => {});
    mostrarControles();
  }
  const ponerCola = (c) => { nCola = Array.isArray(c) ? c.length : 0; bCola.textContent = `📨 WhatsApp pendientes (${nCola})`; mostrarControles(); };
  const mostrarControles = () => {
    const enMarcha = corriendo && !detener;
    bPlay.textContent = !enMarcha ? '▶ Iniciar masivo' : pausado ? '▶ Seguir masivo' : '⏸ Pausar masivo';
    bPlay.style.display = corriendo && detener ? 'none' : '';
    bSig.style.display = enMarcha ? '' : 'none';
    bStop.style.display = enMarcha || flujoUnoEnCurso ? '' : 'none';
    bAlto.style.display = enMarcha ? '' : 'none';
    bCola.style.display = !corriendo && nCola > 0 ? '' : 'none';
    bPorTip.style.display = !corriendo && nPorTip > 0 ? '' : 'none'; bPorTip.textContent = `📋 Por tipificar (${nPorTip})`;
    bTerm.style.display = bDejar.style.display = (!corriendo || detener) && !flujoUnoEnCurso && pendienteFlujo ? '' : 'none';
    publicarEstado();
  };
  // Estado de los flujos para el menú de la extensión (23-12-2026): proceso, cliente y paso en curso,
  // pausa y alto programado. El menú lo lee de chrome.storage y manda ▶ ⏸ ⏹ por mensaje a esta pestaña.
  let estadoExtra = {};
  function publicarEstado(x) {
    if (x) estadoExtra = { ...estadoExtra, ...x };
    let textoAlto = ''; try { textoAlto = alto?.texto || ''; } catch { /* aún no se declara */ }
    guardar('admisiongoEstadoFlujo', { corriendo, pausado, flujoUno: flujoUnoEnCurso, alto: corriendo ? textoAlto : '', ...estadoExtra, t: Date.now() });
  }
  mostrarControles();

  leer('admisiongoColaWsp', []).then(ponerCola);
  leer('admisiongoFlujoPendiente', null).then((a) => { if (a?.lead) { pendienteFlujo = a; bTerm.textContent = textoTerm(a); mostrarControles(); } });
  chrome.storage.onChanged.addListener((c, area) => { if (area === 'local' && 'admisiongoColaWsp' in c) ponerCola(c.admisiongoColaWsp.newValue); });

  function alternarPausa() { pausado = !pausado; mostrarControles(); log(pausado ? 'recorrido en pausa' : 'recorrido', pausado ? 'presiona Seguir cuando quieras' : 'continuando'); }
  // Detener mata TODO: el recorrido, el flujo uno a uno, la espera en curso, lo que está en cola y los
  // envíos ya autorizados en WhatsApp Web y Outlook (cada página escucha admisiongoDetenerTodo).
  let ultimoMotivo = '';
  function parar(motivo) { pantallaEspera(null); ultimoMotivo = motivo;
    const yaDetenido = detener && !corriendo && !flujoUnoEnCurso;
    detener = true; pausado = false;
    if (siguiente) { const s = siguiente; siguiente = null; s('detener'); }
    C.autoConfirmar = false;
    chrome.storage.local.remove(['admisiongoEnvioAuto', 'admisiongoCorreoAuto', 'admisiongoFlujoUno', 'admisiongoIniciarEnRemarketing', 'admisiongoTipificarAuto']).catch(() => {});
    if (!yaDetenido) guardar('admisiongoDetenerTodo', Date.now());
    if (!yaDetenido) log('recorrido detenido', `${motivo}. Corté todo lo pendiente (WhatsApp, correo, tipificación y cola)`);
    // 29-12-2026: el aviso y «Terminar flujo» aparecen al tiro, sin esperar a que se corte el paso en curso.
    if (!yaDetenido && corriendo && enCurso) {
      ponerPendiente(enCurso);
      const nom = String(enCurso.lead.nombre || 'el último cliente').split(/\s+/).slice(0, 2).join(' ');
      setTimeout(() => log('masivo detenido', `Quedó a medias ${nom}. Presiona «⏯ Terminar flujo de ${nom}» para tipificarlo y cerrar su ficha, o «Dejar así»`), 300);
    }
    mostrarControles();
  }
  guardar('admisiongoRecorriendo', false); // al cargar el CRM no hay recorrido en marcha
  // Detener presionado en otra página (WhatsApp, AdmisionGo, Outlook): aquí también se corta.
  chrome.storage.onChanged.addListener((c, area) => {
    if (area === 'local' && c.admisiongoDetenerTodo?.newValue && (corriendo || flujoUnoEnCurso) && !detener) parar('detenido desde otra página');
    if (area === 'local' && c.admisiongoPausaPedida?.newValue && corriendo && !detener) alternarPausa();
    if (area === 'local' && c.admisiongoSiguientePedido?.newValue && corriendo && siguiente) { const s = siguiente; siguiente = null; s('saltar'); }
  });

  // Espera una señal o que el ejecutivo presione "Siguiente". Respeta la pausa.
  // Cuenta regresiva visible en la cápsula: el ejecutivo ve que la extensión sigue trabajando.
  const reloj = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  // Tarjeta grande en pantalla durante las esperas: reloj, barra de avance y una frase que tranquiliza.
  let relojChico = false;
  leer('admisiongoRelojChico', false).then((v) => { relojChico = Boolean(v); }).catch(() => {});
  // El reloj de las esperas vive ahora dentro de la cápsula, igual en todas las páginas (30-12-2026): aquí solo
  // se publica una vez por espera en admisiongoEspera; cada cápsula cuenta hacia atrás por su cuenta.
  let esperaPub = null;
  function pantallaEspera(titulo, restante = 0, total = 1, detalle = '') {
    document.getElementById('admisiongo-espera')?.remove();
    if (!titulo) { if (esperaPub) { esperaPub = null; chrome.storage.local.remove('admisiongoEspera').catch(() => {}); } return; }
    const fin = Date.now() + restante;
    if (!esperaPub || esperaPub.titulo !== titulo || Math.abs(esperaPub.fin - fin) > 3000) { esperaPub = { titulo, fin, total, detalle }; guardar('admisiongoEspera', esperaPub); }
    return;
    // eslint-disable-next-line no-unreachable
    let d = null;
    if (!d) {
      d = document.createElement('div'); d.id = 'admisiongo-espera';
      d.innerHTML = '<style>#admisiongo-espera{position:fixed;top:18px;left:50%;transform:translateX(-50%);z-index:2147483646;width:min(300px,90vw);background:#004F45;color:#fff;border-radius:12px;padding:9px 13px 11px;box-shadow:0 12px 32px rgba(0,0,0,.28);font-family:Roboto,Arial,sans-serif;border-bottom:4px solid #F26549}#admisiongo-espera .t{font:600 11.5px/1.3 Roboto,Arial,sans-serif;letter-spacing:.3px;opacity:.92;display:flex;align-items:center;gap:8px}#admisiongo-espera .t i{width:9px;height:9px;border-radius:50%;background:#F26549;animation:agLatido 1.2s ease-in-out infinite}#admisiongo-espera .r{font:700 24px/1.1 "Oswald","Roboto Condensed",Arial,sans-serif;margin:3px 0 6px}#admisiongo-espera .b{height:6px;border-radius:9px;background:rgba(255,255,255,.18);overflow:hidden}#admisiongo-espera .b span{display:block;height:100%;background:#F26549;border-radius:9px;transition:width 1s linear}#admisiongo-espera .d{font-size:11px;opacity:.85;margin-top:6px;line-height:1.35}#admisiongo-espera .x{position:absolute;top:8px;right:10px;border:0;border-radius:6px;background:rgba(255,255,255,.16);color:#fff;font:700 11px Arial;padding:3px 7px;cursor:pointer}#admisiongo-espera.chico{width:auto;min-width:170px;padding:6px 12px 8px;border-radius:999px;top:10px}#admisiongo-espera.chico .t span,#admisiongo-espera.chico .d{display:none}#admisiongo-espera.chico .t{position:absolute;left:12px;top:12px}#admisiongo-espera.chico .r{font-size:17px;margin:0 30px 4px 18px}#admisiongo-espera.chico .b{height:4px}#admisiongo-espera.chico .x{top:6px;right:8px}@keyframes agLatido{0%,100%{opacity:.35;transform:scale(.8)}50%{opacity:1;transform:scale(1.15)}}</style><div class="t"><i></i><span></span></div><div class="r"></div><div class="b"><span></span></div><div class="d"></div><button type="button" class="x" title="Reloj compacto / grande"></button>';
      document.body.append(d);
      // Grande o compacto (se recuerda): el compacto es una píldora con el tiempo y la barra.
      const x = d.querySelector('.x');
      const poner = (chico) => { d.classList.toggle('chico', chico); x.textContent = chico ? '⤢' : '–'; };
      poner(relojChico);
      x.onclick = (e) => { e.stopPropagation(); relojChico = !relojChico; poner(relojChico); guardar('admisiongoRelojChico', relojChico); };
      for (const t of ['pointerdown', 'mousedown', 'focusin']) d.addEventListener(t, (e) => e.stopPropagation());
    }
    d.querySelector('.t span').textContent = titulo;
    d.querySelector('.r').textContent = reloj(restante);
    d.querySelector('.b span').style.width = `${Math.min(100, Math.max(0, 100 - (restante / total) * 100))}%`;
    d.querySelector('.d').textContent = detalle;
  }
  async function esperaVisible(ms, titulo, detalle = '') {
    const fin = Date.now() + ms;
    while (Date.now() < fin && !detener) {
      if (!pausado) { log(`⏳ ${titulo}`, `${reloj(fin - Date.now())}${detalle ? ` · ${detalle}` : ''} · sigo trabajando`); if (ms >= 4000) pantallaEspera(titulo[0].toUpperCase() + titulo.slice(1), fin - Date.now(), ms, detalle ? `${detalle[0].toUpperCase()}${detalle.slice(1)}. Sigo trabajando.` : 'Sigo trabajando.'); }
      await pausa(Math.min(1000, Math.max(50, fin - Date.now())));
    }
    pantallaEspera(null);
  }
  const esperarO = (condicion, ms = 30 * 60000, aviso = '') => new Promise((ok) => {
    const fin = Date.now() + ms;
    siguiente = ok;
    let ultimoAviso = 0;
    const vuelta = async () => {
      if (siguiente !== ok) return;
      if (aviso && !pausado && Date.now() - ultimoAviso >= 1000) { ultimoAviso = Date.now(); log(`⏳ ${aviso}`, `espero hasta ${reloj(fin - Date.now())} más · sigo atento`); }
      if (detener) { siguiente = null; return ok('detener'); }
      if (!pausado) {
        let r = false; try { r = await condicion(); } catch {}
        if (r) { siguiente = null; return ok(r); }
      }
      if (Date.now() > fin) { siguiente = null; return ok('tiempo'); }
      setTimeout(vuelta, 700);
    };
    vuelta();
  });

  // ---------- Bandeja ----------
  const filas = () => Array.from(document.querySelectorAll('table tbody tr')).filter(visible);
  // Trabajados: leads a los que ya les escribiste (registro de AdmisionGo, envíos y tipificaciones).
  let trabajados = {};
  leer('admisiongoTrabajados', {}).then((t) => { trabajados = t; marcarBandeja(); });
  chrome.storage.onChanged.addListener((c, area) => { if (area === 'local' && c.admisiongoTrabajados) { trabajados = c.admisiongoTrabajados.newValue || {}; marcarBandeja(); } });
  const trabajadoEl = (f) => { const t = String(f.telefono || '').replace(/\D/g, '').slice(-9); return (t.length === 9 && trabajados[t]) || null; };
  // No contactar: quienes pidieron la baja (lista de la extensión, la llenan Bandejas, WhatsApp y el masivo).
  let noContactar = {};
  leer('admisiongoNoContactar', {}).then((l) => { noContactar = l || {}; });
  chrome.storage.onChanged.addListener((c, area) => { if (area === 'local' && c.admisiongoNoContactar) noContactar = c.admisiongoNoContactar.newValue || {}; });
  const bajaDe = (f) => noContactar[String(f?.telefono || '').replace(/\D/g, '').slice(-9)] || null;
  // En la ficha del CRM también sale texto nuestro: aquí solo cuentan frases que dice el cliente en primera persona.
  const BAJA_FICHA = /(d[ae]rme de baja|d[eé]nme de baja|no me (escriban|contacten|llamen|molesten|manden|env[ií]en)|dejen de (escribirme|mandarme|enviarme|llamarme|molestarme)|no quiero (recibir|que me)|(eliminen|borren) mis datos)/i;
  // Antes de cada envío: la conversación de la ficha (WhatsApp, Flujo Outbound) carga unos segundos después
  // que el panel. Se espera a que aparezca y se busca la baja, también la respuesta rápida «Darme de baja»
  // de la plantilla (sola en su línea). Si el cliente la marcó minutos antes, igual se detecta (falla 23-12-2026).
  const BAJA_LINEA = /^\s*(baja|darme de baja|dar de baja|stop|no me interesa,? (darme|dame) de baja)\s*[.!]*\s*$/im;
  async function bajaEnPanel() {
    await esperar(() => { const t = panel()?.innerText || ''; return /Todos \(\d+\)|Abrir chat en Flujo|Ver historial completo|Sin conversaci/i.test(t); }, 6000);
    await pausa(400);
    const t = panel()?.innerText || '';
    return (t.match(BAJA_FICHA) || t.match(BAJA_LINEA) || [])[0]?.trim() || '';
  }
  async function anotarBaja(lead, frase) {
    await chrome.runtime.sendMessage({ tipo: 'st-no-contactar', telefono: lead.telefono, nombre: lead.nombre, email: lead.email || '', frase, origen: 'masivo' }).catch(() => {});
  }
  const reciente = (iso) => iso && Date.now() - new Date(iso).getTime() < (config.diasTrabajado || 7) * 86400000;
  const fechaCorta = (iso) => new Date(iso).toLocaleDateString('es-CL', { day: '2-digit', month: '2-digit' });
  function marcarBandeja() {
    for (const tr of filas()) {
      const f = datosFila(tr);
      if (!f.telefono) continue;
      const celda = Array.from(tr.cells).find((c) => textoDe(c) === f.nombre || textoDe(c).startsWith(f.nombre)) || tr.cells[1];
      if (!celda) continue;
      let m = celda.querySelector('.ag-marca');
      if (!m) { m = document.createElement('span'); m.className = 'ag-marca'; Object.assign(m.style, { display: 'inline-block', marginLeft: '6px', padding: '0 6px', borderRadius: '999px', font: '700 10px Arial,sans-serif', verticalAlign: 'middle', whiteSpace: 'nowrap' }); celda.appendChild(m); }
      const t = trabajadoEl(f);
      const txt = t ? `✓ trabajado ${fechaCorta(t)}` : '● pendiente';
      if (m.textContent !== txt) { m.textContent = txt; Object.assign(m.style, t ? { background: '#d7f5e8', color: '#00654f' } : { background: '#fde3dc', color: '#b03a1c' }); m.title = t ? 'Ya le escribiste desde AdmisionGo' : 'Aún no le has escrito desde AdmisionGo'; }
    }
  }
  setInterval(marcarBandeja, 2500);
  // Plan del recorrido: qué lead se recorre y cuál se salta (y por qué).
  function plan() {
    return filas().map(datosFila).filter((f) => f.telefono).map((f) => {
      const t = trabajadoEl(f);
      const b = bajaDe(f);
      const motivo = b ? `pidió la baja («${b.frase}»)` : config.saltarContactados && /^Contactado$/i.test(f.estado) ? 'ya está Contactado en el CRM'
        : config.saltarTrabajados && reciente(t) ? `trabajado el ${fechaCorta(t)}` : '';
      return { nombre: f.nombre, telefono: f.telefono, estado: f.estado, trabajado: t, va: !motivo, motivo };
    });
  }
  const datosFila = (tr) => {
    const celdas = Array.from(tr.cells).map((c) => textoDe(c));
    return { tr, nombre: celdas.find((t) => /[a-záéíóúñ]{2,}\s+[a-záéíóúñ]{2,}/i.test(t) && !/@/.test(t)) || '', telefono: celdas.find((t) => /^\+?\d{8,12}$/.test(t.replace(/\s/g, ''))) || '', estado: celdas.find((t) => /^(Nuevo|Contactado|En Proceso|Reasignaci[oó]n Hist[oó]rica|No interesado|Matriculado|Finalizado|No contesta)$/i.test(t)) || '' };
  };

  // Botón «Siguiente» de la paginación del CRM («Anterior · 2 de 24 · Siguiente»).
  async function paginaSiguiente() {
    await cerrarPanel();
    const boton = Array.from(document.querySelectorAll('button, a')).find((b) => visible(b) && /^Siguiente$/i.test(textoDe(b)) && !b.disabled && b.getAttribute('aria-disabled') !== 'true' && !b.closest('[role="dialog"]'));
    if (!boton) return false;
    const huella = () => filas().map((tr) => textoDe(tr).slice(0, 40)).join('|');
    const antes = huella();
    const pag = (textoDe(boton.parentElement) || '').match(/(\d+)\s*de\s*(\d+)/);
    if (pag && Number(pag[1]) >= Number(pag[2])) return false;
    await marcar(boton, 'siguiente página', pag ? `paso a la página ${Number(pag[1]) + 1} de ${pag[2]}` : 'paso a la página siguiente');
    clic(boton);
    const cambio = await esperar(() => filas().length && huella() !== antes, 15000);
    if (!cambio) return false;
    await esperaVisible(azar(2000, 4000), 'cargando la página', 'sigo con los leads de esta página');
    return true;
  }

  async function cerrarPanel() {
    const p = panel();
    if (!p) return;
    const cerrar = Array.from(p.querySelectorAll('button')).find((b) => /^(close|cerrar)$/i.test((b.getAttribute('aria-label') || textoDe(b) || '').trim()) || b.querySelector('.sr-only') && /close|cerrar/i.test(textoDe(b)));
    if (cerrar) clic(cerrar);
    else document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }));
    await esperar(() => !panel(), 3000);
  }

  async function abrirLead(f) {
    await chrome.runtime.sendMessage({ tipo: 'st-enfocar' }).catch(() => {}); // el CRM al frente
    await cerrarPanel();
    await marcar(f.tr, 'abriendo contacto', f.nombre);
    clic(f.tr.cells[1] || f.tr);
    const p = await esperar(() => { const d = panel(); const l = leadDelPanel(d); return l && (!f.telefono || mismoTelefono(l.telefono, f.telefono)) ? d : null; }, 8000);
    return p ? leadDelPanel(p) : null;
  }

  // «Ver en el CRM» desde AdmisionGo › Postulantes (Eduardo, 31-12-2026): busca al cliente por teléfono o correo
  // en Remarketing y abre su ficha. Solo lectura. No actúa si hay un masivo corriendo.
  async function verLeadPedido() {
    const { admisiongoCrmBuscar: b } = await chrome.storage.local.get('admisiongoCrmBuscar').catch(() => ({}));
    if (!b || b.origen !== 'remarketing' || b.hasta < Date.now() || corriendo) return;
    if (location.pathname.replace(/\/+$/, '') !== '/remarketing') return;
    await chrome.storage.local.remove('admisiongoCrmBuscar').catch(() => {});
    const f = await buscarEnCrm({ telefono: b.telefono, email: b.email, nombre: b.nombre });
    if (f) await abrirLead(f); else setCapsule?.('aviso', `no encontré a ${b.nombre || b.telefono} en Remarketing`);
  }
  chrome.storage.onChanged.addListener((c, area) => { if (area === 'local' && c.admisiongoCrmBuscar?.newValue) setTimeout(() => verLeadPedido().catch(() => {}), 800); });
  setTimeout(() => verLeadPedido().catch(() => {}), 2500);
  // «Por responder» (31-12-2026): anota los leads de la tabla visible con «💬 Nuevo mensaje». Solo lectura.
  let firmaNuevos = '';
  setInterval(() => {
    if (corriendo || location.pathname.replace(/\/+$/, '') !== '/remarketing') return;
    const leads = filas().filter((tr) => /Nuevo mensaje/i.test(textoDe(tr))).map((tr) => { const d = datosFila(tr); return { nombre: d.nombre.split(/\n|💬|✓/)[0].trim(), telefono: d.telefono, email: (textoDe(tr).match(/[\w.+-]+@[\w-]+\.[\w.]+/) || [''])[0].toLowerCase() }; });
    const firma = JSON.stringify(leads);
    if (firma === firmaNuevos) return;
    firmaNuevos = firma;
    guardar('admisiongoCrmNuevos', { fecha: Date.now(), leads });
  }, 90000);

  // ---------- Cuidado del WhatsApp Web ----------
  // Ritmo variable: cada día un perfil nuevo al azar (velocidad, tope diario y cada cuántos mensajes viene la
  // pausa larga), así nunca se repite el mismo patrón día a día ni semana a semana.
  async function ritmoDelDia() {
    let r = await leer('admisiongoRitmo', null);
    if (!r || r.fecha !== hoy()) {
      r = { fecha: hoy(), factor: Math.round((0.85 + Math.random() * 0.55) * 100) / 100, limite: azar(24, config.limite), largaEn: azar(7, 13) };
      await guardar('admisiongoRitmo', r);
    }
    return r;
  }
  // Tope de hoy a pedido (Eduardo, 31-12-2026: «no te preocupes por el tope diario, necesito el masivo hasta las 7 de la
  // tarde»): admisiongoTopeHoy {fecha, limite} reemplaza el tope del día solo ese día. Pausas largas y alto ante avisos siguen.
  async function limiteHoy() {
    const r = await ritmoDelDia().catch(() => ({ limite: config.limite }));
    const t = await leer('admisiongoTopeHoy', null);
    return t && t.fecha === hoy() && Number(t.limite) > 0 ? Number(t.limite) : Math.min(config.limite, r.limite);
  }
  async function turnoWhatsApp() {
    const d = await leer('admisiongoWspDiario', {});
    const cont = d.fecha === hoy() ? d : { fecha: hoy(), n: 0, ultimo: 0 };
    const r = await ritmoDelDia();
    const limite = await limiteHoy();
    if (cont.n >= limite) return { ok: false, motivo: `llegaste al tope de hoy (${limite} WhatsApp Web)` };
    const larga = cont.n > 0 && cont.n >= (cont.proximaLarga ?? r.largaEn);
    let esperaS;
    if (larga) esperaS = azar(360, 720);
    else {
      // Suma de dos azares (más natural que uno solo), ajustada al perfil del día, más segundos sueltos
      // y, de vez en cuando, una pausa extra como si el ejecutivo se distrajera.
      const rango = config.max - config.min;
      esperaS = Math.round((config.min + Math.random() * rango * 0.6 + Math.random() * rango * 0.6) * r.factor + Math.random() * 9);
      if (Math.random() < 0.18) esperaS += azar(25, 140);
    }
    const listo = (cont.ultimo || 0) + esperaS * 1000;
    const total = Math.max(1000, listo - Date.now());
    while (Date.now() < listo && !detener) {
      const titulo = larga ? 'Pausa larga para cuidar tu WhatsApp' : 'Ritmo humano para evitar bloqueos';
      if (!pausado) { log(`⏳ ${titulo.toLowerCase()}`, `siguiente chat en ${reloj(listo - Date.now())} · sigo trabajando`); pantallaEspera(titulo, listo - Date.now(), total, 'La extensión sigue trabajando: espera a propósito para que WhatsApp vea un ritmo normal.'); }
      await pausa(1000);
    }
    pantallaEspera(null);
    if (larga) cont.proximaLarga = cont.n + azar(7, 13);
    return { ok: !detener, cont };
  }
  async function contarWhatsApp(cont) { await guardar('admisiongoWspDiario', { fecha: hoy(), n: (cont.n || 0) + 1, ultimo: Date.now(), ...(cont.proximaLarga ? { proximaLarga: cont.proximaLarga } : {}) }); }

  const envioNuevo = (desde, medio, enviado) => async () => {
    const e = await leer('admisiongoUltimoEnvio', null);
    return e && e.fecha >= desde && e.medio === medio && (!enviado || !e.preparado) ? e : false;
  };

  // ---------- Un lead ----------
  async function porWhatsAppWeb(lead) {
    // El lead pasa al tiro a AdmisionGo (cotizador) para que lo veas; la espera es solo antes de enviar el WhatsApp.
    abrirAdmisionGo({ ...lead, canal: 'whatsapp' });
    await pausa(1600);
    await chrome.runtime.sendMessage({ tipo: 'st-enfocar' }).catch(() => {});
    const t = await turnoWhatsApp();
    if (!t.ok) { if (t.motivo) parar(t.motivo); return false; }
    const desde = Date.now();
    // Autoriza a whatsapp.js a presionar Enviar solo para este número y por 4 minutos.
    await guardar('admisiongoEnvioAuto', { telefono: lead.telefono, hasta: Date.now() + 4 * 60000 });
    abrirAdmisionGo({ ...lead, canal: 'whatsapp', auto: true, ...((plMasivo || config).plantillaWsp && !lead.plantilla && !lead.adjunto ? { plantilla: (plMasivo || config).plantillaWsp } : {}), ...(lead.promo == null && plMasivo?.promo != null ? { promo: plMasivo.promo } : {}) });
    log('WhatsApp Web', `${lead.nombre}: preparando y enviando…`);
    const sinWsp = async () => { const s = await leer('admisiongoSinWhatsApp', null); return s && s.fecha >= desde && s.telefono.slice(-9) === String(lead.telefono).replace(/\D/g, '').slice(-9) ? 'sinwsp' : false; };
    const noPudo = async () => { const f = await leer('admisiongoAutoFalla', null); return f && f.fecha >= desde && String(f.telefono || '').replace(/\D/g, '').slice(-9) === String(lead.telefono).replace(/\D/g, '').slice(-9) ? { falla: f.motivo } : false; };
    const r = await esperarO(async () => (await sinWsp()) || (await noPudo()) || envioNuevo(desde, 'whatsapp', true)(), 4 * 60000, `WhatsApp de ${lead.nombre}`);
    if (r && r.falla) { await chrome.storage.local.remove('admisiongoEnvioAuto').catch(() => {}); await chrome.runtime.sendMessage({ tipo: 'st-enfocar' }).catch(() => {}); log('no se pudo preparar', `${lead.nombre}: ${r.falla}. Sigo con el siguiente`); return false; }
    await chrome.storage.local.remove('admisiongoEnvioAuto').catch(() => {});
    if (r === 'sinwsp') { await chrome.runtime.sendMessage({ tipo: 'st-enfocar' }).catch(() => {}); lead.sinWhatsApp = true; log('sin WhatsApp', `${lead.nombre}: el número no está en WhatsApp; anotado en tu registro${lead.email ? ' y sigo con el correo' : ''}`); return false; }
    if (r === 'detener') return false;
    // Después de cada envío, siempre de vuelta al CRM para que el ejecutivo vea la tipificación.
    await chrome.runtime.sendMessage({ tipo: 'st-enfocar' }).catch(() => {});
    if (r && typeof r === 'object') { await contarWhatsApp(t.cont); log('WhatsApp Web', `${lead.nombre}: enviado; vuelvo al CRM`); return true; }
    log('sin envío', `${lead.nombre}: no se envió en 4 minutos; queda pendiente y sigo con el siguiente`);
    return false;
  }

  async function porCorreo(lead) {
    if (!lead.email) { log('sin correo', `${lead.nombre} no tiene correo`); return false; }
    const desde = Date.now();
    // Con Outlook web activo en AdmisionGo, owa.js envía solo a este destinatario (5 minutos).
    await guardar('admisiongoCorreoAuto', { email: lead.email, hasta: Date.now() + 5 * 60000 });
    abrirAdmisionGo({ ...lead, canal: 'outlook', auto: true, owa: true, ...((plMasivo || config).plantillaCorreo ? { plantilla: (plMasivo || config).plantillaCorreo } : {}), ...(lead.promo == null && plMasivo?.promo != null ? { promo: plMasivo.promo } : {}) });
    log('correo', `${lead.nombre}: preparando el correo (Outlook web lo envía solo; en Outlook de escritorio, preséntalo tú)`);
    const noPudo = async () => { const f = await leer('admisiongoAutoFalla', null); return f && f.fecha >= desde && f.email && String(f.email).toLowerCase() === String(lead.email).toLowerCase() ? { falla: f.motivo } : false; };
    const r = await esperarO(async () => (await noPudo()) || envioNuevo(desde, 'correo', false)(), 5 * 60000, `correo de ${lead.nombre}`);
    if (r && r.falla) { await chrome.runtime.sendMessage({ tipo: 'st-enfocar' }).catch(() => {}); log('no se pudo preparar', `${lead.nombre}: ${r.falla}. Sigo con el siguiente`); return false; }
    // Enviado (o no): de vuelta al CRM para tipificar y seguir con el siguiente lead.
    await chrome.runtime.sendMessage({ tipo: 'st-enfocar' }).catch(() => {});
    if (r && typeof r === 'object') log('correo', `${lead.nombre}: correo enviado; tipificando en el CRM`);
    return Boolean(r && typeof r === 'object');
  }

  async function porWhatsAppCrm(lead) {
    await chrome.runtime.sendMessage({ tipo: 'st-enfocar' }).catch(() => {});
    const p = panel();
    const boton = p && Array.from(p.querySelectorAll('button')).find((b) => /Iniciar WhatsApp con Plantilla|Enviar plantilla/i.test(textoDe(b)));
    // El CRM permite 3 plantillas por número y exige 24 h entre una y otra: si no se puede, se salta.
    const bloqueo = p && (p.innerText || '').match(/L[ií]mite de plantillas alcanzado|Ya no se pueden enviar m[aá]s plantillas|Disponible (?:para reenviar )?en\s*[\dhm ]+/i);
    if (!boton || boton.disabled || bloqueo) { log('WhatsApp CRM', `${lead.nombre}: ${bloqueo ? bloqueo[0] : 'no hay botón de plantilla'}; sigo con el siguiente`); await pausa(1500); return false; }
    await marcar(boton, 'WhatsApp CRM', `${lead.nombre}: enviando la plantilla del CRM`);
    await esperaVisible(azar(1500, 3500), 'pausa humana', 'antes de la plantilla del CRM');
    if (detener) return false;
    clic(boton);
    // El CRM pide confirmar: «¿Enviar plantilla de WhatsApp?» → «Sí, enviar plantilla».
    const si = await esperar(() => Array.from(document.querySelectorAll('[role="alertdialog"] button, [role="dialog"] button')).find((b) => visible(b) && /S[ií],?\s*enviar plantilla/i.test(textoDe(b))), 8000);
    if (si) { await esperaVisible(azar(900, 1800), 'pausa humana', 'confirmando la plantilla'); if (detener) return false; clic(si); await esperar(() => !si.isConnected || !visible(si), 10000); }
    else { log('WhatsApp CRM', `${lead.nombre}: no apareció la confirmación de la plantilla; sigo`); return false; }
    log('WhatsApp CRM', `${lead.nombre}: plantilla enviada`);
    chrome.runtime.sendMessage({ tipo: 'st-envio-ext', telefono: lead.telefono, medio: 'plantilla CRM' }).catch(() => {});
    await guardar('admisiongoUltimoEnvio', { id: null, medio: 'whatsapp', preparado: false, telefono: lead.telefono, email: lead.email || '', nombre: lead.nombre, texto: 'WhatsApp del CRM: plantilla enviada', fecha: Date.now() });
    await pausa(2500);
    return true;
  }

  // Si el lead no está en la página, se busca por teléfono (o correo) en el buscador del CRM, a la vista.
  async function buscarEnCrm(lead) {
    const caja = Array.from(document.querySelectorAll('input[type="search"], input[placeholder]')).find((i) => visible(i) && !i.closest('[role="dialog"]') && /buscar|search/i.test(`${i.placeholder} ${i.getAttribute('aria-label') || ''}`));
    if (!caja) return null;
    const clave = String(lead.telefono || '').replace(/\D/g, '').slice(-9) || lead.email || lead.nombre;
    await marcar(caja, 'buscando', `${lead.nombre} (${clave})`);
    const fijar = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    caja.focus(); fijar.call(caja, clave);
    caja.dispatchEvent(new Event('input', { bubbles: true })); caja.dispatchEvent(new Event('change', { bubbles: true }));
    caja.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, bubbles: true }));
    return esperar(() => filas().map(datosFila).find((x) => mismoTelefono(x.telefono, lead.telefono) || (lead.email && textoDe(x.tr).toLowerCase().includes(lead.email.toLowerCase()))), 10000);
  }

  // El buscador del CRM queda con el número del último pendiente y la bandeja muestra solo ese lead (caso real
  // 25-12-2026: masivo desde el celular sin envíos). Antes de un masivo y al terminar los pendientes se limpia.
  async function limpiarBuscador(soloTelefono = false) {
    const caja = Array.from(document.querySelectorAll('input[type="search"], input[placeholder]')).find((i) => visible(i) && !i.closest('[role="dialog"]') && /buscar|search/i.test(`${i.placeholder} ${i.getAttribute('aria-label') || ''}`));
    const v = (caja?.value || '').trim();
    if (!caja || !v || (soloTelefono && !/^[+\d\s()-]{7,}$/.test(v))) return false;
    const cuenta = () => (document.body.innerText.match(/(\d+)\s+leads?\s+de\s+todos/i) || [])[1] || '';
    const huella = () => `${cuenta()}|${filas().length}|${filas().slice(0, 3).map((tr) => textoDe(tr).slice(0, 30)).join('|')}`;
    const antes = huella();
    const fijar = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    caja.focus(); fijar.call(caja, '');
    caja.dispatchEvent(new Event('input', { bubbles: true })); caja.dispatchEvent(new Event('change', { bubbles: true }));
    caja.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, bubbles: true }));
    const buscar = Array.from(document.querySelectorAll('button')).find((b) => visible(b) && /^Buscar$/i.test(textoDe(b)));
    if (buscar) clic(buscar);
    log('buscador', `limpié el buscador del CRM («${v}»): vuelve la bandeja completa`);
    // El CRM tarda en traer la bandeja completa (caso real 25-12: el masivo leyó la lista vieja de 1 lead y
    // terminó con 0 trabajados). Se espera a que la lista cambie, tenga filas y quede quieta 2 s (máx. 45 s).
    const t0 = Date.now(); let ultima = '', quieta = 0;
    while (Date.now() - t0 < 45000) {
      await pausa(500);
      const h = huella();
      if (h !== antes && filas().length > 0) { if (h === ultima) quieta += 500; else { quieta = 0; ultima = h; } if (quieta >= 2000) break; }
    }
    log('buscador', `bandeja completa: ${cuenta() || filas().length} leads`);
    return true;
  }


  // ---------- Revisión completa (Eduardo, 25-12-2026) ----------
  // Desde el celular: abre en el CRM a cada cliente trabajado desde la fecha elegida, lee su conversación del
  // WhatsApp interno del CRM (globos a la izquierda = los escribió el cliente) y anota quién escribió y qué.
  // Solo lee: no cambia estados ni envía nada. Al terminar deja el buscador limpio.
  let revisando = false;
  function diasHace(t) {
    t = String(t || '').toLowerCase();
    const n = Number((t.match(/(\d+)/) || [])[1] || (/(un|una) /.test(t) ? 1 : 0));
    if (/segundo|minuto/.test(t)) return 0;
    if (/hora/.test(t)) return (n || 1) / 24;
    if (/d[ií]a/.test(t)) return n || 1;
    if (/semana/.test(t)) return (n || 1) * 7;
    if (/mes/.test(t)) return (n || 1) * 30;
    if (/a[nñ]o/.test(t)) return (n || 1) * 365;
    return null;
  }
  function conversacionDelPanel(p) {
    const out = [];
    for (const b of p.querySelectorAll('[class*="max-w-"]')) {
      const padre = b.parentElement?.className || '';
      if (!/justify-(start|end)/.test(padre)) continue;
      const ls = (b.innerText || '').split('\n').map((x) => x.trim()).filter(Boolean);
      const hace = [...ls].reverse().find((x) => /^hace |^hoy|^ayer/i.test(x)) || '';
      const canal = /^(WhatsApp|Messenger|Instagram)/.test(ls[0] || '') ? ls.shift() : '';
      const texto = ls.filter((x) => x !== hace && !/^(Abrir archivo|Descargar)$/.test(x)).join(' ').slice(0, 500);
      out.push({ dir: /justify-start/.test(padre) ? 'in' : 'out', canal, texto, hace, dias: diasHace(hace) });
    }
    return out;
  }
  async function revisionCompleta(desde) {
    if (revisando || corriendo || flujoUnoEnCurso) return { error: 'hay un masivo, flujo o revisión en curso' };
    revisando = true;
    const inicio = Date.now();
    const ventana = (Date.now() - desde) / 86400000 + 0.5;
    const t = await leer('admisiongoTrabajados', {});
    const tels = Object.entries(t).filter(([k, v]) => /^\d{9}$/.test(k) && Date.parse(v) >= desde).sort((a, b) => Date.parse(b[1]) - Date.parse(a[1])).map(([k]) => k);
    const estado = (x) => guardar('admisiongoRevision', { inicio, desde, total: tels.length, ...x, t: Date.now() });
    const escribieron = [];
    let revisados = 0, sinEncontrar = 0;
    await estado({ estado: 'revisando', revisados: 0 });
    log('revisión', `reviso ${tels.length} clientes trabajados desde el ${new Date(desde).toLocaleDateString('es-CL')}`);
    try {
      await cerrarPanel();
      for (const tel of tels) {
        if (detener || (await leer('admisiongoDetenerTodo', 0)) > inicio) break;
        let f = filas().map(datosFila).find((x) => mismoTelefono(x.telefono, tel));
        if (!f) f = await buscarEnCrm({ telefono: tel, nombre: tel });
        const lead = f ? await abrirLead(f) : null;
        revisados++;
        if (!lead) { sinEncontrar++; await estado({ estado: 'revisando', revisados, escribieron: escribieron.length }); continue; }
        await pausa(1500);
        const conv = conversacionDelPanel(panel() || document.body);
        const entrantes = conv.filter((m) => m.dir === 'in' && m.dias != null && m.dias <= ventana).sort((a, b) => a.dias - b.dias);
        if (entrantes.length) {
          const ult = entrantes[0];
          const ultOut = conv.filter((m) => m.dir === 'out' && m.dias != null).sort((a, b) => a.dias - b.dias)[0];
          escribieron.push({ telefono: tel, nombre: lead.nombre || f.nombre || '', carrera: lead.carrera || '', texto: ult.texto, hace: ult.hace, dias: ult.dias, canal: ult.canal, mensajes: entrantes.slice(0, 5).map((m) => ({ texto: m.texto, hace: m.hace })), respondido: Boolean(ultOut && ultOut.dias < ult.dias), leido: Date.now() });
          log('revisión', `${lead.nombre || tel} escribió ${ult.hace}`);
        }
        await cerrarPanel();
        await estado({ estado: 'revisando', revisados, escribieron: escribieron.length });
        await pausa(azar(700, 1400));
      }
    } finally {
      revisando = false;
      await guardar('admisiongoRespuestasCrm', { fecha: Date.now(), desde, revisados, sinEncontrar, leads: escribieron });
      await estado({ estado: 'terminada', revisados, escribieron: escribieron.length, sinEncontrar, fin: Date.now() });
      log('revisión', `terminada: ${revisados} revisados, ${escribieron.length} te escribieron${sinEncontrar ? `, ${sinEncontrar} no encontrados` : ''}`);
      limpiarBuscador(true).catch(() => {});
    }
    return { ok: true };
  }

  // Para crm.js: tipificar un envío que vino de las bandejas (flujo Outbound/Meta) en la vista clásica del CRM.
  globalThis.AdmisionGoRecorrido = { buscarEnCrm: (l) => buscarEnCrm(l), abrirLead: (f) => abrirLead(f), filaDe: (tel) => filas().map(datosFila).find((x) => mismoTelefono(x.telefono, tel)) };
  // Es obligatorio que toda interacción quede en el CRM (Eduardo, 25-12-2026): después de tipificar se revisa
  // que el texto enviado esté en las notas del lead; si no está, se agrega la nota con fecha y hora.
  async function asegurarNotaCrm(lead, titulo) {
    try {
      const e = await leer('admisiongoUltimoEnvio', null);
      const texto = String(e && mismoTelefono(e.telefono, lead.telefono) ? e.texto || '' : '').trim();
      const p = panel();
      if (!p || !mismoTelefono(leadDelPanel(p)?.telefono, lead.telefono)) { log('registro CRM', `${lead.nombre}: no tenía su ficha abierta para revisar la nota; revísalo en el CRM`); return; }
      const muestra = texto.replace(/\s+/g, ' ').slice(0, 60);
      if (muestra && (p.innerText || '').replace(/\s+/g, ' ').includes(muestra)) return;
      const ahora = new Date().toLocaleString('es-CL', { day: '2-digit', month: '2-digit', hourCycle: 'h23', hour: '2-digit', minute: '2-digit' });
      const ok = await C.agregarNotaPanel?.(`${titulo} (${ahora}).\n\n${texto}`.trim());
      log('registro CRM', ok ? `${lead.nombre}: dejé la nota del envío en el CRM` : `${lead.nombre}: NO pude dejar la nota en el CRM; revísalo`);
    } catch (err) { log('registro CRM', `${lead.nombre}: ${err.message}`); }
  }

  // Resumen de un tramo de conversación desde el celular: solo agrega la nota (el lead ya se tipificó en el tramo).
  // Resultado final elegido en AdmisionGo (29-12-2026): abre el lead, deja la nota, cambia el estado con su motivo
  // y finaliza la conversación si seguía abierta.
  async function finalizarLead(lead, { estado = '', motivo = '', nota = '' } = {}) {
    flujoUnoEnCurso = true;
    const quien = lead.nombre || lead.telefono;
    try {
      await chrome.runtime.sendMessage({ tipo: 'st-enfocar' }).catch(() => {});
      await pausa(800);
      const abierto = leadDelPanel(panel());
      if (!abierto || !mismoTelefono(abierto.telefono, lead.telefono)) {
        let f = filas().map(datosFila).find((x) => mismoTelefono(x.telefono, lead.telefono));
        if (!f) f = await buscarEnCrm(lead);
        if (f) await abrirLead(f);
      }
      const p = panel();
      if (!p || !mismoTelefono(leadDelPanel(p)?.telefono, lead.telefono)) { log('tipificar', `${quien}: no encontré su ficha en el CRM`); return { ok: false, motivo: 'no encontré al lead en el CRM' }; }
      log('tipificar', `${quien}: ${estado}${motivo ? ` · ${motivo}` : ''}`);
      if (nota) await C.agregarNotaPanel?.(nota);
      const r = await C.cambiarEstadoCrm(estado, motivo);
      if (!r.ok) { log('tipificar', `${quien}: ${r.motivo}`); return r; }
      if (motivo) { const f = await C.finalizarConversacionCrm(motivo, nota); if (!f.ok) { log('tipificar', `${quien}: ${f.motivo}`); return { ok: true, aviso: f.motivo }; } }
      log('tipificar', `${quien}: listo en el CRM (${estado}${motivo ? ` · ${motivo}` : ''})`);
      return { ok: true, ya: r.ya };
    } catch (e) { log('tipificar', `${quien}: ${e.message}`); return { ok: false, motivo: e.message }; }
    finally { flujoUnoEnCurso = false; }
  }

  async function notaMovil(lead, texto) {
    flujoUnoEnCurso = true;
    try {
      await chrome.runtime.sendMessage({ tipo: 'st-enfocar' }).catch(() => {});
      await pausa(800);
      const abierto = leadDelPanel(panel());
      if (!abierto || !mismoTelefono(abierto.telefono, lead.telefono)) {
        let f = filas().map(datosFila).find((x) => mismoTelefono(x.telefono, lead.telefono));
        if (!f) f = await buscarEnCrm(lead);
        if (f) await abrirLead(f);
      }
      const p = panel();
      if (!p || !mismoTelefono(leadDelPanel(p)?.telefono, lead.telefono)) { log('registro CRM', `${lead.nombre || lead.telefono}: no pude abrir su ficha para el resumen de la conversación; lo reintento`); return false; }
      const muestra = texto.replace(/\s+/g, ' ').slice(0, 60);
      if (muestra && (p.innerText || '').replace(/\s+/g, ' ').includes(muestra)) return true;
      const ok = await C.agregarNotaPanel?.(texto);
      log('registro CRM', ok ? `${lead.nombre || lead.telefono}: resumen de la conversación guardado en el CRM` : `${lead.nombre || lead.telefono}: NO pude dejar el resumen; lo reintento`);
      return Boolean(ok);
    } catch (e) { log('registro CRM', `${lead.nombre || lead.telefono}: ${e.message}`); return false; }
    finally { flujoUnoEnCurso = false; }
  }

  // Desde «Registrar» del celular: tipifica el lead (Contactado + agenda) y deja la nota predefinida.
  async function tipificarMovil(lead, texto) {
    flujoUnoEnCurso = true;
    try {
      log('tipificar', `${lead.nombre || lead.telefono}: tipificando desde el celular`);
      await tipificarLead(lead, { forzar: true });
      const p = panel();
      if (!p || !mismoTelefono(leadDelPanel(p)?.telefono, lead.telefono)) { log('registro CRM', `${lead.nombre || lead.telefono}: no pude abrir su ficha para dejar la nota; revísalo en el CRM`); return; }
      const muestra = texto.replace(/\s+/g, ' ').slice(0, 60);
      if (muestra && (p.innerText || '').replace(/\s+/g, ' ').includes(muestra)) { log('registro CRM', `${lead.nombre}: la nota ya estaba en el CRM`); return; }
      const ok = await C.agregarNotaPanel?.(texto);
      log('registro CRM', ok ? `${lead.nombre || lead.telefono}: tipificado y nota guardada en el CRM` : `${lead.nombre || lead.telefono}: NO pude dejar la nota en el CRM; revísalo`);
    } catch (e) { log('registro CRM', `${lead.nombre || lead.telefono}: ${e.message}`); }
    finally { flujoUnoEnCurso = false; }
  }

  async function tipificarLead(lead, { forzar = false, nota = '' } = {}) {
    await chrome.runtime.sendMessage({ tipo: 'st-enfocar' }).catch(() => {});
    await pausa(800);
    // El panel pudo cerrarse mientras estabas en WhatsApp: se vuelve a abrir el mismo lead.
    const abierto = leadDelPanel(panel());
    if (!abierto || !mismoTelefono(abierto.telefono, lead.telefono)) {
      let f = filas().map(datosFila).find((x) => mismoTelefono(x.telefono, lead.telefono));
      if (!f) f = await buscarEnCrm(lead);
      if (f) await abrirLead(f);
      else log('buscando', `${lead.nombre}: no lo encontré en la lista del CRM; ábrelo tú y lo tipifico`);
    }
    // Regla: el lead no se deja sin tipificar. Si la vía automática falla, se espera a que lo tipifiques
    // tú en el CRM (el estado del panel pasa a Contactado) o presiones Siguiente.
    // Ojo: el panel muestra el historial («Contactado → Reasignación Histórica»), así que se mira solo el
    // selector de estado actual, no todo el texto del panel (antes eso lo daba por tipificado sin hacer nada).
    const ESTADOS = /^(Nuevo|Contactado|En Proceso|Reasignación Histórica|No interesado|Matriculado|Finalizado)$/i;
    const estadoActual = () => { const p = panel(); const b = p && Array.from(p.querySelectorAll('button[role="combobox"], select')).find((e) => visible(e) && ESTADOS.test(e.tagName === 'SELECT' ? (e.selectedOptions[0]?.textContent || '').trim() : textoDe(e))); return b ? (b.tagName === 'SELECT' ? b.selectedOptions[0].textContent.trim() : textoDe(b)) : ''; };
    const tipificado = () => /^Contactado$/i.test(estadoActual()) && !dialogoAgendar();
    // Repaso de la cola: el lead pudo quedar Contactado de día (por correo). Igual se intenta tipificar el
    // WhatsApp; si el CRM no abre «Agendar» (ya estaba Contactado), la nota del WhatsApp queda en «Notas».
    if (forzar) {
      C.autoConfirmar = true; C.sinEsperar = true;
      try {
        await intentarTipificar();
        if (dialogoAgendar()) await esperarO(() => !dialogoAgendar(), 60000);
        await pausa(1500);
      } finally { C.autoConfirmar = false; C.sinEsperar = false; }
      if (detener) return;
      const e = await leer('admisiongoUltimoEnvio', null);
      if (e?.hecho) return;
      const ok = await C.agregarNotaPanel?.(`${nota || 'WhatsApp Web enviado (repaso de pendientes).'}\n\n${e?.texto || ''}`.trim());
      log('tipificar', ok ? `${lead.nombre}: ya estaba Contactado; dejé la nota del WhatsApp en «Notas» del lead` : `${lead.nombre}: no pude tipificar ni dejar la nota; revísalo en el CRM`);
      return;
    }
    // En el recorrido, "Agendar y cambiar estado" se confirma solo (crm.js lee autoConfirmar).
    C.autoConfirmar = true;
    try {
      for (let intento = 1; intento <= 2 && !tipificado() && !detener; intento += 1) {
        await intentarTipificar();
        if (dialogoAgendar()) { log('tipificar', 'confirmando "Agendar y cambiar estado"…'); await esperarO(() => !dialogoAgendar(), 60000); }
        await pausa(1500);
      }
    } finally { C.autoConfirmar = false; }
    if (detener) return;
    if (!tipificado()) {
      log('falta tipificar', `${lead.nombre}: el CRM no aceptó la tipificación. Tienes 3 min para tipificarlo tú; si no, lo anoto en «📋 Por tipificar» y sigo con el siguiente`);
      await esperarO(tipificado, 3 * 60000, `tipifica a ${lead.nombre} o sigo en`);
      if (!tipificado() && !detener && !reintentandoPorTip) {
        const envio = await leer('admisiongoUltimoEnvio', null);
        const lista = (await leer('admisiongoPorTipificar', [])).filter((x) => !mismoTelefono(x.telefono, lead.telefono));
        lista.push({ nombre: lead.nombre, telefono: lead.telefono, email: lead.email || '', envio, fecha: Date.now() });
        await guardar('admisiongoPorTipificar', lista);
        const d = dialogoAgendar(); const cancelar = d && Array.from(d.querySelectorAll('button')).find((b) => /^Cancelar$/i.test(textoDe(b)));
        if (cancelar) { clic(cancelar); await pausa(800); }
        log('por tipificar', `${lead.nombre}: quedó en «📋 Por tipificar» (${lista.length}); sigo con el siguiente. El envío ya salió: no se repite`);
      }
    }
  }
  let reintentandoPorTip = false;
  async function repasoPorTipificar() {
    if (corriendo) return;
    corriendo = true; detener = false; pausado = false; mostrarControles(); guardar('admisiongoRecorriendo', true);
    reintentandoPorTip = true;
    try {
      for (const item of await leer('admisiongoPorTipificar', [])) {
        if (detener) break;
        log('por tipificar', `${item.nombre}: buscándolo en el CRM`);
        if (item.envio) await guardar('admisiongoUltimoEnvio', { ...item.envio, hecho: false });
        let f = filas().map(datosFila).find((x) => mismoTelefono(x.telefono, item.telefono));
        if (!f) f = await buscarEnCrm(item);
        const lead = f ? await abrirLead(f) : null;
        if (!lead) { log('por tipificar', `${item.nombre}: no lo encontré; queda en la lista`); continue; }
        await tipificarLead(lead);
        if (detener) break;
        const ok = (await leer('admisiongoUltimoEnvio', null))?.hecho === true && !dialogoAgendar();
        if (ok) { await guardar('admisiongoPorTipificar', (await leer('admisiongoPorTipificar', [])).filter((x) => !mismoTelefono(x.telefono, item.telefono))); log('por tipificar', `${item.nombre}: tipificado ✓`); }
        await cerrarPanel();
      }
    } catch (e) { log('error', `por tipificar: ${e.message}`); }
    finally { reintentandoPorTip = false; corriendo = false; mostrarControles(); guardar('admisiongoRecorriendo', false); }
  }

  // ---------- Alto programado (decisión de Eduardo, 22-12-2026) ----------
  // Para no quemar la base: el recorrido se detiene solo después de X horas, a una hora fija o tras N leads.
  // Se elige antes de partir y se puede cambiar durante la ejecución (botón «⏱ Alto» de la cápsula).
  // Nunca corta un lead a medias: el alto se aplica antes de abrir el siguiente.
  let alto = { fin: 0, leads: 0, texto: '' };
  const horaCorta = (t) => new Date(t).toLocaleTimeString('es-CL', { hourCycle: 'h23', hour: '2-digit', minute: '2-digit' });
  // ---------- Proyección de término (Eduardo, 23-12-2026) ----------
  // Con las mismas pausas que aplica turnoWhatsApp (ritmo del día, pausa larga cada 7–13, distracciones) se
  // estima cuánto tarda cada cliente y a qué hora terminaría. Es un promedio: el azar puede mover unos minutos.
  const HORA_TARDE = 21; // después de esta hora se advierte (molesta a los clientes y aumenta los reportes)
  async function segundosPorCliente(g) {
    const r = await ritmoDelDia().catch(() => ({ factor: 1, largaEn: 10 }));
    let s = 30; // abrir el cliente, tipificar y cerrar ficha
    if (g.gWeb && !g.wspCola) { const rango = config.max - config.min; s += (config.min + rango * 0.6) * r.factor + 4.5 + 0.18 * 82 + 540 / (r.largaEn || 10) + 25; }
    if (g.gCrm) s += 12;
    if (g.gCorreo) s += 45;
    return Math.round(s);
  }
  async function wspQuedanHoy() {
    const d = await leer('admisiongoWspDiario', {});
    return Math.max(0, (await limiteHoy()) - (d.fecha === hoy() ? d.n || 0 : 0));
  }
  // total: clientes que se trabajarán (si se sabe); por: s/cliente. Devuelve total, hora de término y aviso.
  async function proyectar(g, a, base) {
    const por = await segundosPorCliente(g);
    let total = base, nota = '';
    if (a.leads) total = base ? Math.min(base, a.leads) : a.leads;
    if (a.fin) { const caben = Math.max(1, Math.floor((a.fin - Date.now()) / 1000 / por)); total = base ? Math.min(base, caben) : caben; nota = ` (los que caben hasta ${horaCorta(a.fin)})`; }
    if (g.gWeb && !g.wspCola) { const q = await wspQuedanHoy(); if (q < total) { total = q; nota = ` (tope diario de WhatsApp: te quedan ${q} hoy)`; } }
    const fin = Date.now() + total * por * 1000;
    const tarde = new Date(fin).getHours() >= HORA_TARDE || new Date(fin).getDate() !== new Date().getDate();
    return { total, por, fin, nota, tarde };
  }
  const textoProy = (p) => `${p.total} clientes${p.nota} · ~${Math.round(p.por / 60 * 10) / 10} min c/u · terminaría cerca de las ${horaCorta(p.fin)}`;
  // Estimado en vivo: con ≥2 clientes hechos usa el promedio real; si no, el teórico.
  const etaViva = (inicio, n, total, por) => { if (!total) return 0; const prom = n >= 2 ? (Date.now() - inicio) / (n - 1) : por * 1000; return Date.now() + Math.max(0, total - n + 1) * prom; };
  async function avisarProyeccion(p, que) {
    log('proyección', `${que}: ${textoProy(p)}`);
    if (!p.tarde) return true;
    return confirm(`AdmisionGo · ${que}\n\nProyección: ${textoProy(p)}.\n\nEso es después de las ${HORA_TARDE}:00: los mensajes muy tarde molestan a los clientes y aumentan los reportes y el riesgo de bloqueo.\n\nRecomendado: Cancelar y poner un alto (⏱) más temprano.\n¿Iniciar igual?`);
  }

  function calcularAlto(a, inicio = Date.now(), hechos = 0) {
    if (a?.modo === 'horas') { const fin = inicio + Number(a.horas || 3) * 3600000; return { fin, leads: 0, texto: `después de ${a.horas} h (a las ${horaCorta(fin)})` }; }
    if (a?.modo === 'hora' && /^\d{1,2}:\d{2}$/.test(a.hora || '')) {
      const [h, m] = a.hora.split(':').map(Number); const d = new Date(); d.setHours(h, m, 0, 0);
      if (d.getTime() <= Date.now()) d.setDate(d.getDate() + 1);
      return { fin: d.getTime(), leads: 0, texto: `a las ${a.hora}` };
    }
    if (a?.modo === 'leads') { const n = Math.max(1, Number(a.leads || 20)); return { fin: 0, leads: hechos + n, texto: `después de ${n} leads más` }; }
    return { fin: 0, leads: 0, texto: '' };
  }
  function seccionAlto(contenedor, actual) {
    const a = { modo: '', horas: 3, hora: '18:00', leads: 20, ...(actual || {}) };
    const caja = document.createElement('div');
    Object.assign(caja.style, { margin: '12px 0 0', padding: '10px 12px', borderRadius: '10px', background: '#FBF7F5', borderLeft: '3px solid #F26549' });
    caja.innerHTML = `<b style="display:block;margin-bottom:6px">⏱ Alto programado</b>
      <label style="display:block;margin:3px 0"><input type="radio" name="ag-alto" value=""> Sin alto: sigue hasta terminar la base</label>
      <label style="display:block;margin:3px 0"><input type="radio" name="ag-alto" value="horas"> Detener después de <select data-a="horas">${[0.5, 1, 1.5, 2, 2.5, 3, 4, 5, 6].map((h) => `<option value="${h}">${h} h</option>`).join('')}</select></label>
      <label style="display:block;margin:3px 0"><input type="radio" name="ag-alto" value="hora"> Detener a las <input data-a="hora" type="text" inputmode="numeric" maxlength="5" placeholder="HH:MM (24 h)" pattern="([01][0-9]|2[0-3]):[0-5][0-9]" style="font:13px Arial;width:92px"></label>
      <label style="display:block;margin:3px 0"><input type="radio" name="ag-alto" value="leads"> Detener después de <input data-a="leads" type="number" min="1" max="500" style="width:60px;font:13px Arial"> leads</label>
      <span style="font-size:12px;color:#4b6b66">Nunca corta un lead a medias: termina el que está y se detiene.</span>`;
    caja.querySelectorAll('input[name="ag-alto"]').forEach((r) => { r.checked = r.value === a.modo; });
    caja.querySelector('[data-a="horas"]').value = String(a.horas);
    caja.querySelector('[data-a="hora"]').value = a.hora;
    caja.querySelector('[data-a="leads"]').value = String(a.leads);
    // Al tocar un valor se marca su opción.
    for (const k of ['horas', 'hora', 'leads']) caja.querySelector(`[data-a="${k}"]`).addEventListener('input', () => { caja.querySelector(`input[name="ag-alto"][value="${k}"]`).checked = true; });
    contenedor.append(caja);
    return () => ({
      modo: caja.querySelector('input[name="ag-alto"]:checked')?.value || '',
      horas: Number(caja.querySelector('[data-a="horas"]').value), hora: caja.querySelector('[data-a="hora"]').value, leads: Number(caja.querySelector('[data-a="leads"]').value),
    });
  }
  // Durante la ejecución: ventana chica para cambiar o quitar el alto.
  // Masivos programados (31-12-2026): lista en chrome.storage; los lanza fondo.js a la hora indicada.
  async function ventanaProgramar() {
    document.getElementById('ag-prog')?.remove();
    const leer = async () => (await chrome.storage.local.get('admisiongoMasivosProgramados').catch(() => ({}))).admisiongoMasivosProgramados || [];
    const fondo = document.createElement('div'); fondo.id = 'ag-prog';
    Object.assign(fondo.style, { position: 'fixed', inset: 0, background: 'rgba(0,54,47,.45)', zIndex: 2147483647, display: 'flex', alignItems: 'center', justifyContent: 'center' });
    const v = document.createElement('div');
    Object.assign(v.style, { background: '#fff', color: '#00362F', borderRadius: '14px', padding: '20px 22px', width: '430px', maxWidth: '92vw', font: '14px Roboto, Arial, sans-serif', boxShadow: '0 12px 40px rgba(0,0,0,.25)' });
    fondo.appendChild(v); document.body.appendChild(fondo);
    fondo.onclick = (e) => { if (e.target === fondo) fondo.remove(); };
    const hoy = new Date(); const manana = new Date(hoy.getTime() + 86400000).toLocaleDateString('sv-SE');
    const dia = (f) => new Date(f + 'T12:00:00').toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' });
    const pintar = async () => {
      const lista = (await leer()).slice().sort((a, b) => (a.fecha + a.desde).localeCompare(b.fecha + b.desde));
      const filas = lista.length ? lista.map((p, i) => `<div style="display:flex;align-items:center;gap:8px;padding:7px 0;border-bottom:1px solid #E3EEEB"><span style="flex:1">${dia(p.fecha)}, de ${p.desde} a ${p.hasta}${p.hecho ? ' · <b>ya partió</b>' : ''}${p.ultimoError ? ' · <span style="color:#a3321c">' + p.ultimoError + '</span>' : ''}</span><button data-q="${i}" style="border:0;background:#E3EEEB;border-radius:999px;padding:5px 10px;cursor:pointer">Quitar</button></div>`).join('') : '<div style="color:#5b6f6b;padding:6px 0">No hay masivos programados.</div>';
      v.innerHTML = `<div style="font:700 20px Oswald, Arial;margin-bottom:4px">Programar masivo</div>
        <div style="color:#5b6f6b;margin-bottom:12px">Parte solo con la configuración guardada en AdmisionGo y se detiene a la hora de término. Deja el CRM abierto en este navegador.</div>
        ${filas}
        <div style="display:flex;gap:8px;align-items:end;margin-top:14px;flex-wrap:wrap">
          <label>Día<br><input id="ag-pf" type="date" value="${manana}" style="padding:6px"></label>
          <label>Desde<br><input id="ag-pd" type="time" value="12:00" style="padding:6px"></label>
          <label>Hasta<br><input id="ag-ph" type="time" value="18:00" style="padding:6px"></label>
        </div>
        <div id="ag-perr" style="color:#a3321c;font-weight:700;margin-top:8px"></div>
        <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:14px">
          <button id="ag-pc" style="border:0;border-radius:999px;padding:10px 18px;background:#E3EEEB;color:#00362F;font-weight:700;cursor:pointer">Cerrar</button>
          <button id="ag-pa" style="border:0;border-radius:999px;padding:10px 18px;background:#F26549;color:#fff;font-weight:700;cursor:pointer">Agregar</button>
        </div>`;
      v.querySelectorAll('[data-q]').forEach((b) => { b.onclick = async () => { const p = lista[Number(b.dataset.q)]; const l = await leer(); await chrome.storage.local.set({ admisiongoMasivosProgramados: l.filter((x) => !(x.fecha === p.fecha && x.desde === p.desde)) }); log('masivo programado', `quitado: ${p.fecha} de ${p.desde} a ${p.hasta}`); pintar(); }; });
      v.querySelector('#ag-pc').onclick = () => fondo.remove();
      v.querySelector('#ag-pa').onclick = async () => {
        const fecha = v.querySelector('#ag-pf').value, desde = v.querySelector('#ag-pd').value, hasta = v.querySelector('#ag-ph').value;
        const err = v.querySelector('#ag-perr');
        if (!fecha || !desde || !hasta) { err.textContent = 'Completa el día y las dos horas.'; return; }
        if (hasta <= desde) { err.textContent = 'La hora de término debe ser después de la de inicio.'; return; }
        const l = await leer();
        await chrome.storage.local.set({ admisiongoMasivosProgramados: [...l.filter((x) => !(x.fecha === fecha && x.desde === desde)), { fecha, desde, hasta, hecho: false }] });
        log('masivo programado', `${fecha} de ${desde} a ${hasta}`);
        pintar();
      };
    };
    pintar();
  }

  function cambiarAlto(hechos) {
    const fondo = document.createElement('div');
    Object.assign(fondo.style, { position: 'fixed', inset: '0', zIndex: 2147483647, background: 'rgba(0,30,26,.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', font: '14px Arial,sans-serif' });
    const v = document.createElement('div');
    Object.assign(v.style, { width: 'min(400px, 92vw)', background: '#fff', color: '#00362F', borderRadius: '14px', padding: '18px 20px', boxShadow: '0 20px 60px #0006', borderTop: '6px solid #F26549' });
    v.innerHTML = `<h2 style="margin:0 0 4px;font:700 18px Arial">Programar el alto</h2><p style="margin:0;color:#4b6b66;font-size:13px">${alto.texto ? `Ahora: se detiene ${alto.texto}.` : 'Ahora: sin alto programado.'} El recorrido sigue mientras eliges.</p>`;
    const valor = seccionAlto(v, config.alto);
    const pie = document.createElement('div'); Object.assign(pie.style, { display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '14px' });
    const b = (t, pri) => { const x = document.createElement('button'); x.textContent = t; Object.assign(x.style, { border: 0, borderRadius: '999px', padding: '9px 16px', font: '700 13px Arial', cursor: 'pointer', background: pri ? '#004F45' : '#E3ECE9', color: pri ? '#fff' : '#00362F' }); return x; };
    const cancelar = b('Cancelar'), ok = b('Guardar', true), ya = b('Detener al terminar este lead');
    pie.append(ya, cancelar, ok); v.append(pie); fondo.append(v);
    for (const t of ['pointerdown', 'mousedown', 'click', 'keydown', 'focusin']) fondo.addEventListener(t, (e) => e.stopPropagation());
    document.documentElement.appendChild(fondo);
    cancelar.onclick = () => fondo.remove();
    ya.onclick = () => { fondo.remove(); alto = { fin: 0, leads: hechos + 1, texto: 'al terminar este lead' }; log('alto programado', 'me detengo al terminar el lead en curso'); };
    ok.onclick = () => {
      config.alto = valor(); guardar('admisiongoRecorridoConfig', config);
      alto = calcularAlto(config.alto, Date.now(), hechos); fondo.remove();
      log('alto programado', alto.texto ? `me detengo ${alto.texto}` : 'sin alto: sigo hasta terminar la base');
    };
  }

  // ---------- «Iniciar masivo»: reflejo de lo guardado en AdmisionGo (Eduardo, 30-12-2026) ----------
  // «Si en Enviar ya guardé una configuración, aquí no debería pedir nada: solo decir cuál es la configuración que se
  // va a considerar para este masivo». Una sola ventana: qué se envía, con qué plantilla, promoción y cuándo para.
  // Lo único que se toca aquí es el alto. Si falta la plantilla de un medio, no parte y dice dónde guardarla.
  async function confirmarGuardada() {
    config = { ...config, ...(await leer('admisiongoRecorridoConfig', {}).catch(() => ({})) || {}) }; // lo último guardado en AdmisionGo
    const F = 'Roboto, Arial, sans-serif';
    const esc = (t) => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const lsPl = await leer('admisiongoListaPlantillas', []).then((l) => (Array.isArray(l) ? l : [])).catch(() => []);
    const pl = (id) => lsPl.find((p) => p.id === id);
    const c = { gWeb: Boolean(config.gWeb), wspCola: Boolean(config.wspCola), gCrm: Boolean(config.gCrm), gCorreo: Boolean(config.gCorreo), cerrar: config.cerrar !== false, promo: config.promo === true };
    const pW = c.gWeb ? pl(config.plantillaWsp) : null, pC = c.gCorreo ? pl(config.plantillaCorreo) : null;
    const faltan = [c.gWeb && !pW && 'WhatsApp Web', c.gCorreo && !pC && 'correo'].filter(Boolean);
    const ninguno = !c.gWeb && !c.gCrm && !c.gCorreo;
    return new Promise((listo) => {
      const fondo = document.createElement('div');
      Object.assign(fondo.style, { position: 'fixed', inset: '0', zIndex: 2147483647, background: 'rgba(0,30,26,.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', font: `14px ${F}` });
      const v = document.createElement('div');
      Object.assign(v.style, { width: 'min(560px, 94vw)', maxHeight: '94vh', overflowY: 'auto', background: '#fff', color: '#00362F', borderRadius: '16px', padding: '20px 22px', boxShadow: '0 24px 70px #0007', borderTop: '6px solid #F26549' });
      const fila = (t, val, ok = true) => `<div style="display:flex;gap:10px;padding:8px 0;border-bottom:1px solid #E3EEEB"><b style="min-width:150px">${t}</b><span style="color:${ok ? '#00362F' : '#a3321c'}">${val}</span></div>`;
      const ej = (p) => (p?.ejemplo ? `<div style="margin:4px 0 0;font-size:12px;color:#4b6b66;white-space:pre-wrap">${esc(String(p.ejemplo).replace(/\*/g, '').slice(0, 180))}…</div>` : '');
      v.innerHTML = `<h2 style="margin:0 0 2px;font:700 19px ${F}">Masivo con tu configuración de AdmisionGo</h2>
        <p style="margin:0 0 10px;color:#4b6b66;font-size:13px">Es lo que guardaste con «💾 Guardar configuración» en Enviar. Para cambiarlo, hazlo allá y vuelve a guardar.</p>
        ${fila('Envíos', ninguno ? 'ninguno guardado' : [c.gWeb && (c.wspCola ? 'WhatsApp Web EN COLA: no se envía ahora ni hace pausas; queda en «WhatsApp pendientes»' : 'WhatsApp Web, con pausas anti-bloqueo'), c.gCrm && 'WhatsApp del CRM', c.gCorreo && 'correo'].filter(Boolean).join(' + '), !ninguno)}
        ${c.gWeb ? fila('Plantilla WhatsApp', pW ? `«${esc(pW.nombre)}»${ej(pW)}` : 'sin guardar', Boolean(pW)) : ''}
        ${c.gCorreo ? fila('Plantilla correo', pC ? `«${esc(pC.nombre)}»` : 'sin guardar', Boolean(pC)) : ''}
        ${fila('Promoción', c.promo ? 'incluida, con su plazo' : 'no incluida')}
        ${fila('Tipificar', 'siempre: Contactado + medio + nota')}
        ${fila('Protecciones', 'tope diario, ritmo humano, salta bajas y trabajados')}`;
      const valorAlto = seccionAlto(v, config.alto || { modo: 'hora', hora: '21:00' });
      const err = document.createElement('div'); Object.assign(err.style, { color: '#a3321c', fontWeight: '700', margin: '10px 0 0', fontSize: '13px' });
      if (ninguno || faltan.length) err.textContent = ninguno ? 'No hay envíos guardados: en AdmisionGo › Enviar marca los medios, elige la plantilla y presiona «💾 Guardar configuración».' : `Falta guardar la plantilla de ${faltan.join(' y ')}: en AdmisionGo › Enviar elígela en esa pestaña y presiona «💾 Guardar configuración».`;
      const pie = document.createElement('div'); Object.assign(pie.style, { display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '14px' });
      const b = (t, pri) => { const x = document.createElement('button'); x.type = 'button'; x.textContent = t; Object.assign(x.style, { border: 0, borderRadius: '999px', padding: '11px 20px', font: `700 14px ${F}`, cursor: 'pointer', background: pri ? '#F26549' : '#E3EEEB', color: pri ? '#fff' : '#00362F' }); return x; };
      const cancelar = b('Cancelar'), ir = b('Ir a AdmisionGo'), comenzar = b('▶ Comenzar masivo', true);
      const bloqueado = ninguno || faltan.length > 0;
      if (bloqueado) { comenzar.disabled = true; comenzar.style.opacity = '.5'; }
      pie.append(cancelar, ...(bloqueado ? [ir] : []), comenzar); v.append(err, pie); fondo.append(v);
      for (const t of ['pointerdown', 'mousedown', 'click', 'keydown', 'focusin']) fondo.addEventListener(t, (e) => e.stopPropagation());
      document.documentElement.appendChild(fondo);
      cancelar.onclick = () => { fondo.remove(); listo(null); };
      ir.onclick = () => { fondo.remove(); listo(null); chrome.runtime.sendMessage({ tipo: 'st-ir', destino: 'admisiongo', ruta: '/atender?desde=crm' }).catch?.(() => {}); };
      comenzar.onclick = () => {
        const alto = valorAlto();
        if (alto.modo === 'hora' && !/^([01]\d|2[0-3]):[0-5]\d$/.test(String(alto.hora))) { err.textContent = 'Escribe la hora de alto como HH:MM (24 h), por ejemplo 18:30.'; return; }
        fondo.remove();
        listo({ ...c, wspCola: c.gWeb && c.wspCola, tipificar: true, plantillaWsp: pW?.id || '', plantillaCorreo: pC?.id || '', nombrePlWsp: pW?.nombre || '', nombrePlCorreo: pC?.nombre || '', alto });
      };
    });
  }

  // ---------- Ventana previa: qué gestiones hace este recorrido (ya no se usa al iniciar: queda de respaldo) ----------
  function preguntarGestiones() {
    // Rediseño (Eduardo, 29-12-2026: «fea y poco práctica»): configuraciones listas arriba, flujo por cliente
    // en pasos con interruptores, alto en botones y un resumen claro antes de comenzar.
    return new Promise((listo) => {
      const F = 'Roboto, Arial, sans-serif';
      const esc = (t) => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
      const fondo = document.createElement('div');
      Object.assign(fondo.style, { position: 'fixed', inset: '0', zIndex: 2147483647, background: 'rgba(0,30,26,.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', font: `14px ${F}` });
      const v = document.createElement('div');
      Object.assign(v.style, { width: 'min(640px, 94vw)', maxHeight: '94vh', overflowY: 'auto', background: '#F6FAF9', color: '#00362F', borderRadius: '16px', boxShadow: '0 24px 70px #0007' });
      const lista = filas().map(datosFila);
      const van = lista.filter((x) => x.telefono && !bajaDe(x) && !(config.saltarContactados && /^Contactado$/i.test(x.estado)) && !(config.saltarTrabajados && reciente(trabajadoEl(x)))).length;
      const sel = { gWeb: Boolean(config.gWeb), wspCola: Boolean(config.wspCola), gCrm: Boolean(config.gCrm), gCorreo: Boolean(config.gCorreo), cerrar: config.cerrar !== false, tipificar: true, promo: false }; // la promoción parte desactivada (Eduardo, 30-12-2026)
      if (!sel.gWeb && !sel.gCrm && !sel.gCorreo) Object.assign(sel, { gWeb: true, gCorreo: true });
      const alto = { modo: '', horas: 3, hora: '18:00', leads: 20, ...(config.alto || {}) };
      // Plantilla siempre cambiable aquí, aunque ya se haya elegido antes (Eduardo, 29-12-2026: «me puedo arrepentir»).
      // Plantilla siempre manual en los masivos (Eduardo, 30-12-2026: «se cambian los mensajes que selecciono; desde
      // ahora toda selección será manual y se acaban las sugeridas»): parte vacía y sin «la última que usaste».
      const pl = { wsp: '', correo: '' };
      const fijas = { wsp: '', correo: '' };
      let lsPl = [];
      leer('admisiongoListaPlantillas', []).then((l) => { lsPl = Array.isArray(l) ? l : []; pintar(); });
      const PRESETS = [
        ['completo', 'Completo', 'WhatsApp Web + WhatsApp del CRM + correo', { gWeb: true, wspCola: false, gCrm: true, gCorreo: true }],
        ['web-correo', 'WhatsApp Web + correo', 'Lo más usado', { gWeb: true, wspCola: false, gCrm: false, gCorreo: true }],
        ['oficina', 'Oficina', 'Correo y CRM ahora; WhatsApp Web en cola', { gWeb: true, wspCola: true, gCrm: true, gCorreo: true }],
        ['solo-web', 'Solo WhatsApp Web', 'Ficha y mensaje por WhatsApp', { gWeb: true, wspCola: false, gCrm: false, gCorreo: false }],
        ['solo-correo', 'Solo correo', 'Outlook web', { gWeb: false, wspCola: false, gCrm: false, gCorreo: true }],
        ['solo-crm', 'Solo WhatsApp del CRM', 'Plantilla del botón verde', { gWeb: false, wspCola: false, gCrm: true, gCorreo: false }],
      ];
      const PASOS = [
        ['gWeb', 'WhatsApp Web', 'Ficha y mensaje de la plantilla elegida en AdmisionGo.'],
        ['wspCola', 'Dejar el WhatsApp Web en cola', 'No lo envía ahora; después usas «📨 WhatsApp pendientes».', 'gWeb'],
        ['gCrm', 'WhatsApp del CRM', 'Presiona la plantilla del botón verde, si el lead tiene.'],
        ['gCorreo', 'Correo por Outlook web', 'Redacta y envía el correo, si el lead tiene correo.'],
        ['promo', 'Incluir promoción vigente (35%)', 'Con su plazo: firmado y pagado. Desmarcado, el mensaje va sin promoción.'],
        ['tipificar', 'Tipificar en el CRM', 'Siempre: Contactado + medio + nota con el mensaje.', '', true],
        ['cerrar', 'Cerrar la ficha del lead', 'Antes de pasar al siguiente.'],
      ];
      const btn = (t, pri) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; Object.assign(b.style, { border: 0, borderRadius: '999px', padding: '11px 20px', font: `700 14px ${F}`, cursor: 'pointer', background: pri ? '#F26549' : '#E3EEEB', color: pri ? '#fff' : '#00362F' }); return b; };
      const titulo = (n, t) => `<div style="display:flex;align-items:center;gap:8px;margin:0 0 8px;font:700 12px ${F};letter-spacing:.05em;text-transform:uppercase;color:#008272"><span style="display:inline-grid;place-items:center;width:20px;height:20px;border-radius:50%;background:#008272;color:#fff;font-size:11px">${n}</span>${t}</div>`;
      const cuerpo = document.createElement('div'); cuerpo.style.padding = '16px 22px 6px';
      const err = document.createElement('p'); Object.assign(err.style, { color: '#c0392b', margin: '0 22px', fontSize: '13px', minHeight: '18px' });
      const resumen = document.createElement('div');
      Object.assign(resumen.style, { margin: '0 22px', padding: '10px 12px', borderRadius: '10px', background: '#00362F', color: '#fff', fontSize: '13px', lineHeight: '1.45' });
      let vistas = {};
      leer('admisiongoVistaMensajes', {}).then((x) => { vistas = x || {}; pintar(); });
      const vistaPl = (canal) => vistas?.[canal]?.plantilla || '';
      // Opciones ordenadas como en AdmisionGo: Troncal y Remarketing. El correo también ofrece los textos de
      // remarketing de WhatsApp que no tienen versión de correo (AdmisionGo los arma como correo).
      const opcionesPl = (k, canal) => {
        const propias = lsPl.filter((p) => p.canal === canal);
        const prestadas = canal === 'outlook' ? lsPl.filter((p) => p.canal === 'whatsapp' && p.categoria === 'remarketing' && !propias.some((q) => q.nombre === p.nombre)) : [];
        const todas = [...propias, ...prestadas];
        const op = (p) => `<option value="${esc(p.id)}"${pl[k] === p.id ? ' selected' : ''}>${esc(p.nombre)}${fijas[k] === p.id ? ' (guardada)' : ''}</option>`;
        const grupo = (t, l) => (l.length ? `<optgroup label="${t}">${l.map(op).join('')}</optgroup>` : '');
        return `<option value="">Elige una plantilla…</option>${grupo('Troncal', todas.filter((p) => p.categoria !== 'remarketing'))}${grupo('Remarketing', todas.filter((p) => p.categoria === 'remarketing'))}`;
      };
      // Vista previa del mensaje bajo cada plantilla (29-12-2026): así no se parte a ciegas.
      const vistaMsg = (k, canal) => {
        const elegida = pl[k] ? lsPl.find((p) => p.id === pl[k]) : null;
        const texto = elegida ? elegida.ejemplo : vistas?.[canal]?.texto;
        const nota = elegida ? 'Ejemplo con «Camila». A cada cliente le llega con su nombre, su carrera y sus valores.' : 'Es el mensaje que tienes ahora en AdmisionGo.';
        if (!texto) return `<div style="font-size:12px;color:#4b6b66;margin:-2px 4px 4px">${elegida ? 'Abre AdmisionGo una vez para ver aquí el ejemplo de esta plantilla.' : 'Elige una plantilla para ver el mensaje.'}</div>`;
        const html = esc(String(texto)).replace(/\*([^*\n]+)\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
        return `<div style="margin:-2px 0 4px"><div style="max-height:170px;overflow:auto;font:13px/1.45 ${F};color:#1b2b28;padding:10px 12px;border-radius:10px;${canal === 'whatsapp' ? 'background:#DCF8C6;border:1px solid #BFE3A8' : 'background:#fff;border:1px solid #DCEAE6'}">${html}</div><div style="font-size:11.5px;color:#4b6b66;margin:3px 4px 0">${nota}</div></div>`;
      };
      const pintar = () => {
        const actual = PRESETS.find(([, , , p]) => Object.entries(p).every(([k, x]) => sel[k] === x));
        const tarjeta = ([id, t, d]) => { const on = actual?.[0] === id; return `<button type="button" data-p="${id}" style="text-align:left;border:2px solid ${on ? '#F26549' : '#D5E5E1'};background:${on ? '#FFF4F1' : '#fff'};border-radius:12px;padding:10px 12px;cursor:pointer;font:13px ${F};color:#00362F"><b style="display:block;font-size:14px">${on ? '✓ ' : ''}${esc(t)}</b><span style="font-size:12px;color:#4b6b66">${esc(d)}</span></button>`; };
        const paso = ([k, t, d, depende, fijo], i) => {
          const off = depende && !sel[depende]; const on = Boolean(sel[k]) && !off;
          return `<label data-k="${k}" style="display:flex;align-items:center;gap:12px;padding:9px 12px;${depende ? 'margin-left:28px;' : ''}border-radius:10px;background:#fff;border:1px solid #DCEAE6;margin-bottom:6px;cursor:${fijo || off ? 'default' : 'pointer'};opacity:${off ? '.45' : '1'}">
            <span style="flex:0 0 auto;width:38px;height:22px;border-radius:999px;background:${on ? '#009C88' : '#C9D6D3'};position:relative;transition:background .15s"><span style="position:absolute;top:3px;left:${on ? '19px' : '3px'};width:16px;height:16px;border-radius:50%;background:#fff;transition:left .15s"></span></span>
            <span style="flex:1"><b>${depende ? '↳ ' : `${i + 1 - (i > 1 ? 1 : 0)}. `}${esc(t)}</b>${fijo ? ' <span style="font-size:11px;color:#F26549;font-weight:700">OBLIGATORIO</span>' : ''}<br><span style="font-size:12px;color:#4b6b66">${esc(d)}</span></span></label>`;
        };
        const ALTOS = [['', 'Sin alto'], ['horas', 'Por tiempo'], ['hora', 'A una hora'], ['leads', 'Por cantidad']];
        const extra = alto.modo === 'horas' ? `Detener después de <select data-a="horas" style="font:13px ${F};padding:4px">${[0.5, 1, 1.5, 2, 2.5, 3, 4, 5, 6].map((h) => `<option value="${h}"${h === Number(alto.horas) ? ' selected' : ''}>${h} h</option>`).join('')}</select>`
          : alto.modo === 'hora' ? `Detener a las <input data-a="hora" type="text" inputmode="numeric" maxlength="5" placeholder="HH:MM" value="${esc(alto.hora)}" style="width:70px;font:13px ${F};padding:4px"> (24 h)`
          : alto.modo === 'leads' ? `Detener después de <input data-a="leads" type="number" min="1" max="500" value="${esc(alto.leads)}" style="width:64px;font:13px ${F};padding:4px"> clientes`
          : 'Sigue hasta terminar los clientes en pantalla.';
        cuerpo.innerHTML = `${titulo(1, 'Configuración rápida')}<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:16px">${PRESETS.map(tarjeta).join('')}</div>
          ${titulo(2, `Flujo en cada cliente${actual ? '' : ' · personalizado'}`)}<div style="margin-bottom:14px">${PASOS.map(paso).join('')}</div>
          ${sel.gWeb || sel.gCorreo ? `${titulo(3, 'Plantilla del mensaje')}<div style="display:grid;gap:8px;margin-bottom:14px">${[sel.gWeb && ['wsp', 'WhatsApp Web', 'whatsapp'], sel.gCorreo && ['correo', 'Correo', 'outlook']].filter(Boolean).map(([k, t, canal]) => `<div style="display:flex;align-items:center;gap:10px;background:#fff;border:1px solid #DCEAE6;border-radius:10px;padding:8px 12px"><b style="min-width:110px">${t}</b><select data-pl="${k}" style="flex:1;font:13px ${F};padding:6px;border-radius:8px;border:1px solid #B9CFCA">${opcionesPl(k, canal)}</select>${fijas[k] && pl[k] === fijas[k] ? `<span title="La guardaste en AdmisionGo con «💾 Guardar para masivos»" style="flex:none;font:700 12px ${F};color:#00594e;background:#E3F1EE;border-radius:8px;padding:5px 9px">✓ Guardada</span>` : fijas[k] ? `<span title="Solo para este masivo; la guardada sigue igual" style="flex:none;font:700 12px ${F};color:#8a3b22;background:#FFF1EC;border-radius:8px;padding:5px 9px">Solo hoy</span>` : ''}</div>${vistaMsg(k, canal)}`).join('')}<div style="font-size:11.5px;color:#4b6b66;margin:0 4px">${lsPl.length ? 'Para dejar otra fija: en AdmisionGo elige el mensaje y presiona «💾 Guardar para masivos».' : 'Abre AdmisionGo una vez para cargar la lista de plantillas aquí.'}</div></div>` : ''}
          ${titulo(sel.gWeb || sel.gCorreo ? 4 : 3, 'Cuándo parar')}<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px">${ALTOS.map(([m, t]) => `<button type="button" data-alto="${m}" style="border:0;border-radius:999px;padding:7px 13px;font:700 12.5px ${F};cursor:pointer;background:${alto.modo === m ? '#004F45' : '#E3EEEB'};color:${alto.modo === m ? '#fff' : '#00362F'}">${t}</button>`).join('')}</div>
          <div style="font-size:13px;margin-bottom:6px">${extra}</div><div style="font-size:11.5px;color:#4b6b66;margin-bottom:12px">Nunca corta un cliente a medias: termina el que está y se detiene.</div>`;
        const pasos = [sel.gWeb && (sel.wspCola ? 'WhatsApp Web en cola' : 'WhatsApp Web'), sel.gCrm && 'WhatsApp del CRM', sel.gCorreo && 'correo', sel.promo ? 'con promoción' : 'sin promoción', 'tipificar', sel.cerrar && 'cerrar ficha'].filter(Boolean);
        resumen.innerHTML = `<b>En cada uno de los ${van} clientes:</b> ${pasos.join(' → ')}.<br><span style="opacity:.8;font-size:12px">Protección de tu WhatsApp: máximo ${config.limite} hoy, ritmo humano con pausas y alto ante cualquier aviso.</span>`;
        cuerpo.querySelectorAll('[data-p]').forEach((b) => { b.onclick = () => { Object.assign(sel, PRESETS.find(([id]) => id === b.dataset.p)[3]); err.textContent = ''; pintar(); }; });
        cuerpo.querySelectorAll('label[data-k]').forEach((l) => { l.onclick = (e) => { e.preventDefault(); const k = l.dataset.k; const p = PASOS.find(([x]) => x === k); if (p[4] || (p[3] && !sel[p[3]])) return; sel[k] = !sel[k]; if (k === 'gWeb' && !sel.gWeb) sel.wspCola = false; err.textContent = ''; pintar(); }; });
        cuerpo.querySelectorAll('[data-pl]').forEach((x) => { x.onchange = () => { pl[x.dataset.pl] = x.value; pintar(); }; });
        cuerpo.querySelectorAll('[data-alto]').forEach((b) => { b.onclick = () => { alto.modo = b.dataset.alto; pintar(); }; });
        cuerpo.querySelectorAll('[data-a]').forEach((i) => { i.oninput = i.onchange = () => { alto[i.dataset.a] = i.dataset.a === 'hora' ? i.value : Number(i.value); }; });
      };
      const cab = document.createElement('div');
      Object.assign(cab.style, { background: '#004F45', color: '#fff', padding: '16px 22px', borderRadius: '16px 16px 0 0', borderBottom: '5px solid #F26549' });
      cab.innerHTML = `<div style="font:700 21px Oswald, ${F};letter-spacing:.02em">Iniciar masivo</div><div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap">
        <span style="background:rgba(255,255,255,.15);border-radius:999px;padding:3px 10px;font-size:12.5px">${lista.length} en pantalla</span>
        <span style="background:#F26549;border-radius:999px;padding:3px 10px;font-size:12.5px;font-weight:700">${van} por trabajar</span>
        <span style="background:rgba(255,255,255,.15);border-radius:999px;padding:3px 10px;font-size:12.5px">salta contactados, trabajados y bajas</span></div>`;
      const pie = document.createElement('div'); Object.assign(pie.style, { display: 'flex', justifyContent: 'flex-end', gap: '10px', padding: '12px 22px 18px' });
      const cancelar = btn('Cancelar'), comenzar = btn('▶ Comenzar masivo', true);
      pie.append(cancelar, comenzar);
      v.append(cab, cuerpo, resumen, err, pie); fondo.append(v);
      pintar();
      for (const t of ['pointerdown', 'mousedown', 'click', 'keydown', 'focusin']) fondo.addEventListener(t, (e) => e.stopPropagation());
      document.documentElement.appendChild(fondo);
      cancelar.onclick = () => { fondo.remove(); listo(null); };
      comenzar.onclick = () => {
        const r = { gWeb: sel.gWeb, wspCola: sel.gWeb && sel.wspCola, gCrm: sel.gCrm, gCorreo: sel.gCorreo, tipificar: true, cerrar: sel.cerrar };
        if (!r.gWeb && !r.gCrm && !r.gCorreo) { err.textContent = 'Elige al menos un envío: WhatsApp Web, WhatsApp del CRM o correo.'; return; }
        if ((r.gWeb && !pl.wsp) || (r.gCorreo && !pl.correo)) { err.textContent = `Elige la plantilla de ${r.gWeb && !pl.wsp ? 'WhatsApp Web' : 'correo'}: en los masivos se elige siempre a mano.`; return; }
        if (alto.modo === 'hora' && !/^([01]\d|2[0-3]):[0-5]\d$/.test(String(alto.hora))) { err.textContent = 'Escribe la hora de alto como HH:MM (24 h), por ejemplo 18:30.'; return; }
        fondo.remove();
        const nom = (id) => lsPl.find((p) => p.id === id)?.nombre || '';
        listo({ ...r, promo: sel.promo, plantillaWsp: r.gWeb ? pl.wsp : '', plantillaCorreo: r.gCorreo ? pl.correo : '', nombrePlWsp: nom(pl.wsp), nombrePlCorreo: nom(pl.correo), alto: { modo: alto.modo, horas: Number(alto.horas), hora: String(alto.hora), leads: Number(alto.leads) }, medio: [r.gWeb && 'web', r.gCrm && 'crm', r.gCorreo && 'correo'].filter(Boolean).join('+') });
      };
    });
  }

  // 30-12-2026 (Eduardo: «muy tonto y reiterativo»): ya no hay segunda ventana «Esto les llegará» ni cuenta 3-2-1.
  // La vista previa está en «Iniciar masivo» y la plantilla fija se guarda en AdmisionGo («💾 Guardar para masivos»).

  (async () => {
    const t = await leer('admisiongoIniciarEnRemarketing', 0);
    if (!t || Date.now() - t > 2 * 60000 || !enRemarketingCarga()) return;
    await chrome.storage.local.remove('admisiongoIniciarEnRemarketing').catch(() => {});
    log('recorrido', 'vista Remarketing abierta; esperando la lista de leads');
    const remoto = await leer('admisiongoIniciarRemoto', null); await chrome.storage.local.remove('admisiongoIniciarRemoto').catch(() => {});
    if (await esperar(() => filas().length > 0, 30000)) iniciar(remoto);
    else log('recorrido', 'la lista de Remarketing no cargó; filtra la bandeja y presiona Iniciar');
  })();
  function enRemarketingCarga() { return location.pathname.replace(/\/+$/, '') === '/remarketing'; }

  // ---------- Flujo uno a uno (se configura en AdmisionGo → Enviar información) ----------
  // Apenas el ejecutivo envía el primer mensaje (WhatsApp Web o correo), se hacen solos los pasos que marcó:
  // plantilla del WhatsApp del CRM, correo por Outlook web, tipificar y cerrar la ficha. Todo a la vista.
  async function flujoUno(envio) {
    const f = await leer('admisiongoFlujoUno', null);
    if (!f || f.hasta < Date.now() || corriendo || flujoUnoEnCurso || envio?.preparado || envio?.hecho) return;
    const coincide = (f.email && envio.email && f.email.toLowerCase() === String(envio.email).toLowerCase()) || (f.telefono && envio.telefono && mismoTelefono(f.telefono, envio.telefono));
    if (!coincide) return;
    flujoUnoEnCurso = true; detener = false; mostrarControles();
    await chrome.storage.local.remove('admisiongoFlujoUno').catch(() => {});
    const lead = { nombre: f.nombre, telefono: f.telefono, email: f.email, carrera: f.carrera, plantilla: f.plantilla };
    try {
      await chrome.runtime.sendMessage({ tipo: 'st-enfocar' }).catch(() => {});
      log('flujo uno a uno', `${lead.nombre}: ${envio.medio === 'correo' ? 'correo' : 'WhatsApp'} enviado; sigo con lo que marcaste`);
      publicarEstado({ proceso: 'Uno a uno', lead: lead.nombre, n: 1, total: 1, paso: 'pasos marcados después del envío' });
      await pausa(1200);
      if (!detener && f.wspCrm && envio.medio !== 'correo-crm') await porWhatsAppCrm(lead);
      if (!detener && f.correo && envio.medio !== 'correo' && lead.email) await porCorreo(lead);
      if (detener) return;
      // 28-12-2026: si el lead ya estaba Contactado, antes se daba por tipificado y no quedaba nada.
      // Ahora siempre se intenta tipificar y, si el CRM no abre «Agendar», queda la nota del envío en el lead.
      await tipificarLead(lead, { forzar: true, nota: `${envio.medio === 'correo' ? 'Correo' : 'WhatsApp Web'} enviado uno a uno desde AdmisionGo (${new Date().toLocaleString('es-CL', { day: '2-digit', month: '2-digit', hourCycle: 'h23', hour: '2-digit', minute: '2-digit' })}).` }); // es ley: siempre se tipifica
      // 2.4: la ficha se cierra siempre sola (si ya estaba cerrada, sigue).
      if (!detener) { await chrome.runtime.sendMessage({ tipo: 'st-enfocar' }).catch(() => {}); if (panel()) await cerrarPanel(); }
      log('flujo uno a uno', `${lead.nombre}: listo`);
    } catch (e) { log('flujo uno a uno', `${lead.nombre}: ${e.message}`); }
    finally { flujoUnoEnCurso = false; estadoExtra = {}; mostrarControles(); }
  }
  chrome.storage.onChanged.addListener((c, area) => { if (area === 'local' && c.admisiongoUltimoEnvio?.newValue) flujoUno(c.admisiongoUltimoEnvio.newValue); });

  // ---------- Recorrido ----------
  // El recorrido masivo parte siempre desde la vista Remarketing del CRM (ícono azul «ST» de arriba):
  // es la que funciona para todos, también para los ejecutivos de troncal (decisión de Eduardo, 22-12-2026).
  const RUTA_REMARKETING = '/remarketing';
  const enRemarketing = () => location.pathname.replace(/\/+$/, '') === RUTA_REMARKETING;
  async function iniciar(remoto = null) {
    if (!enRemarketing()) {
      await guardar('admisiongoIniciarEnRemarketing', Date.now());
      if (remoto) await guardar('admisiongoIniciarRemoto', remoto);
      log('recorrido', 'voy a la vista Remarketing del CRM; el recorrido parte solo al cargar');
      location.href = `${location.origin}${RUTA_REMARKETING}`;
      return;
    }
    config = { ...config, ...FIJO };
    document.getElementById('ag-resumen')?.remove(); // el resumen del masivo anterior no estorba al nuevo
    await limpiarBuscador(!remoto);
    if (!filas().length) { log('recorrido', 'abre la bandeja del CRM con la lista de leads (filtrada como quieras) y vuelve a presionar Iniciar'); return { error: 'el CRM no muestra la lista de leads' }; }
    // Desde el celular ya se eligió y se vio todo (gestiones, alto, plantillas y a quiénes): parte sin diálogos.
    const elegido = remoto ? { ...config, ...remoto } : await confirmarGuardada();
    if (!elegido) return log('recorrido', 'cancelado');
    if (remoto && !elegido.gWeb && !elegido.gCrm && !elegido.gCorreo) return { error: 'elige al menos un envío' };
    // La plantilla elegida en «Iniciar masivo» vale para este masivo; la fija se guarda en AdmisionGo (30-12-2026).
    const resto = { ...elegido }; const pW = resto.plantillaWsp, pC = resto.plantillaCorreo; for (const k of ['plantillaWsp', 'plantillaCorreo', 'nombrePlWsp', 'nombrePlCorreo', 'promo']) delete resto[k];
    plMasivo = { plantillaWsp: pW ?? config.plantillaWsp ?? '', plantillaCorreo: pC ?? config.plantillaCorreo ?? '', promo: typeof elegido.promo === 'boolean' ? elegido.promo : await leer('admisiongoPromoMensajes', false) };
    config = { ...config, ...resto };
    // Título del masivo en la cápsula (Eduardo, 30-12-2026): «Masivo · Primer contacto», «Masivo · Cotización»…
    tituloMasivo = `Masivo · ${elegido.nombrePlWsp || elegido.nombrePlCorreo || 'base del CRM'}`;
    guardar('admisiongoRecorridoConfig', config);
    const base0 = plan().filter((x) => x.va).length;
    let proy = await proyectar(config, calcularAlto(config.alto), calcularAlto(config.alto).leads || calcularAlto(config.alto).fin ? 0 : base0);
    if (!calcularAlto(config.alto).leads && !calcularAlto(config.alto).fin) proy.nota = ' en esta página (si hay más páginas, sigue con ellas)' + proy.nota;
    if (remoto) { log('proyección', `Masivo (desde el celular): ${textoProy(proy)}`); if (proy.tarde && !elegido.aceptarTarde) { log('recorrido', 'no partí: terminaría después de las 21:00; pon un alto en el celular'); return { error: `terminaría cerca de las ${horaCorta(proy.fin)} (después de las 21:00): pon un alto` }; } }
    else if (!await avisarProyeccion(proy, 'Masivo')) return log('recorrido', 'cancelado: proyección muy tarde');
    estadoExtra = { proceso: tituloMasivo, n: 0, total: proy.total || 0, lead: '', eta: 0 };
    corriendo = true; pausado = false; detener = false; mostrarControles(); guardar('admisiongoRecorriendo', true);
    caja.style.display = 'none';
    const hechos = new Set();
    const gestiones = [config.gWeb && (config.wspCola ? 'WhatsApp Web en cola' : 'WhatsApp Web'), config.gCrm && 'WhatsApp CRM', config.gCorreo && 'correo', 'tipificar', config.cerrar && 'cerrar ficha'].filter(Boolean).join(' + ');
    log('recorrido', `${gestiones} · ${filas().length} leads en pantalla`);
    let n = 0, actual = null; enCurso = null; // actual: el cliente en curso y qué pasos ya quedaron hechos
    // Resumen del masivo (23-12-2026, Eduardo): al terminar, por el motivo que sea, un cuadro con todo lo hecho.
    const res = { inicio: Date.now(), leads: 0, web: 0, cola: 0, crm: 0, correo: 0, tip: 0, cerrar: 0, sinWsp: 0, sinContacto: 0, gestiones };
    let motivoFin = 'terminado';
    if (pendienteFlujo) ponerPendiente(null); // un masivo nuevo reemplaza el flujo a medias anterior
    alto = calcularAlto(config.alto);
    if (alto.texto) log('alto programado', `me detengo ${alto.texto}. Lo cambias con «⏱ Alto» en la cápsula`);
    altoActual = () => n;
    try {
      while (!detener) {
        while (pausado && !detener) await pausa(500);
        if (detener) break;
        if ((alto.fin && Date.now() >= alto.fin) || (alto.leads && n >= alto.leads)) { parar(`alto programado (${alto.texto}): trabajé ${n} leads. Tu base queda para otro día`); break; }
        const f = filas().map(datosFila).find((x) => x.telefono && !hechos.has(x.telefono.replace(/\D/g, '')) && !bajaDe(x) && !(config.saltarContactados && /^Contactado$/i.test(x.estado)) && !(config.saltarTrabajados && reciente(trabajadoEl(x))));
        if (!f) {
          // Página trabajada: pasa sola a la siguiente página del CRM y sigue.
          if (await paginaSiguiente()) continue;
          log('recorrido terminado', 'no quedan leads por trabajar en ninguna página'); motivoFin = 'no quedan leads por trabajar';
          break;
        }
        hechos.add(f.telefono.replace(/\D/g, ''));
        const lead = await abrirLead(f);
        if (!lead) { log('aviso', `no pude abrir a ${f.nombre}; sigo con el siguiente`); continue; }
        const fraseBaja = await bajaEnPanel();
        if (fraseBaja) { await anotarBaja(lead, fraseBaja); res.bajas = (res.bajas || 0) + 1; log('no contactar', `${lead.nombre} pidió la baja («${fraseBaja}»): no le escribo y queda en «No contactar»`); await cerrarPanel(); continue; }
        n += 1; res.leads = n;
        const deT = proy.total ? ` de ${Math.max(proy.total, n)}` : '';
        const eta = etaViva(res.inicio, n, Math.max(proy.total, n), proy.por);
        const paso = (t) => { log(`lead ${n}${deT} · ${lead.nombre}`, `${t}${eta ? ` · término estimado ${horaCorta(eta)}` : ''}`); publicarEstado({ proceso: tituloMasivo, lead: lead.nombre, n, total: proy.total ? Math.max(proy.total, n) : 0, eta, paso: t }); };
        let contactado = false;
        actual = { lead: copiaLead(lead), desde: Date.now(), hecho: {}, contactado: false, cfg: { gWeb: config.gWeb, wspCola: config.wspCola, gCrm: config.gCrm, gCorreo: config.gCorreo, cerrar: config.cerrar, ...(plMasivo || {}) } };
        enCurso = actual;
        if (config.gWeb && config.wspCola) { const nc = await encolarWsp(lead); res.cola += 1; paso(`WhatsApp Web en cola para después (${nc} pendientes)`); await pausa(800); }
        else if (config.gWeb) { paso('WhatsApp Web'); const ok = await porWhatsAppWeb(lead); if (ok) res.web += 1; if (lead.sinWhatsApp) res.sinWsp += 1; contactado = ok || contactado; }
        if (!detener) actual.hecho.web = true;
        actual.contactado = contactado; actual.lead = copiaLead(lead);
        if (detener) break;
        if (config.gCrm) { paso('WhatsApp del CRM'); const ok = await porWhatsAppCrm(lead); if (ok) res.crm += 1; contactado = ok || contactado; }
        if (!detener) actual.hecho.crm = true;
        actual.contactado = contactado;
        if (detener) break;
        // Sin WhatsApp: se sigue de inmediato con el correo (aunque no estuviera marcado), si tiene correo.
        if (config.gCorreo || (lead.sinWhatsApp && lead.email)) { paso('correo por Outlook web'); const ok = await porCorreo(lead); if (ok) res.correo += 1; contactado = ok || contactado; }
        if (!detener) actual.hecho.correo = true;
        actual.contactado = contactado;
        if (lead.sinWhatsApp && contactado) {
          // La nota de la tipificación en el CRM dice que el número no tiene WhatsApp.
          const e = await leer('admisiongoUltimoEnvio', null);
          if (e && !/^Sin WhatsApp/.test(e.texto || '')) await guardar('admisiongoUltimoEnvio', { ...e, texto: `Sin WhatsApp: el número ${lead.telefono} no está en WhatsApp. Contactado por correo.\n\n${e.texto || ''}` });
        }
        if (detener) break;
        if (contactado) { paso('tipificando en el CRM'); await tipificarLead(lead); if (!detener) res.tip += 1; } // es ley: siempre se tipifica
        else if (!detener && !(config.gWeb && config.wspCola)) res.sinContacto += 1;
        if (!detener) actual.hecho.tip = true;
        if (detener) break;
        // Cierra la ficha lateral de este cliente antes de pasar al siguiente.
        if (config.cerrar) { await chrome.runtime.sendMessage({ tipo: 'st-enfocar' }).catch(() => {}); paso('cerrando la ficha'); await cerrarPanel(); res.cerrar += 1; }
        actual = null; enCurso = null; // este cliente quedó completo
        await esperaVisible(azar(1200, 2500), 'pausa humana', 'paso al siguiente lead');
      }
    } catch (e) {
      log('error', `recorrido: ${e.message}`); motivoFin = `error: ${e.message}`;
    } finally {
      corriendo = false; plMasivo = null; siguiente = null; estadoExtra = {}; guardar('admisiongoRecorriendo', false); pantallaEspera(null);
      if (detener && motivoFin === 'terminado') motivoFin = ultimoMotivo || 'detenido';
      mostrarResumen({ ...res, fin: Date.now(), motivo: motivoFin, aMedias: actual && detener ? actual.lead.nombre : '' });
      if (actual && detener) {
        ponerPendiente(actual);
        log('flujo a medias', `${actual.lead.nombre} quedó sin terminar. Presiona «⏯ Terminar flujo» para completar solo lo que faltó, o «Dejar así»`);
      } else mostrarControles();
    }
  }

  // Cuadro de resumen al terminar un masivo: qué se hizo, cuánto y por qué terminó. Se cierra con «Entendido».
  function mostrarResumen(r) {
    guardar('admisiongoUltimoResumen', r);
    document.getElementById('ag-resumen')?.remove();
    const hora = (t) => new Date(t).toLocaleTimeString('es-CL', { hourCycle: 'h23', hour: '2-digit', minute: '2-digit' });
    const min = Math.max(1, Math.round((r.fin - r.inicio) / 60000));
    const filasR = [
      ['Clientes trabajados', r.leads], ['WhatsApp Web enviados', r.web], ['WhatsApp Web en cola', r.cola], ['WhatsApp del CRM enviados', r.crm],
      ['Correos enviados', r.correo], ['Tipificados Contactado', r.tip], ['Fichas cerradas', r.cerrar], ['Sin WhatsApp (número no está)', r.sinWsp], ['Sin envío (saltados o fallidos)', r.sinContacto], ['Pidieron la baja (no se les escribió)', r.bajas || 0],
    ].filter(([k, v]) => v || /Clientes|Tipificados/.test(k));
    const fondo = document.createElement('div'); fondo.id = 'ag-resumen';
    Object.assign(fondo.style, { position: 'fixed', inset: '0', zIndex: '2147483647', background: 'rgba(0,30,26,.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', font: '14px Roboto,Arial,sans-serif', pointerEvents: 'auto' });
    fondo.innerHTML = `<div style="width:420px;max-width:92vw;background:#fff;border-radius:14px;box-shadow:0 12px 40px rgba(0,0,0,.3);overflow:hidden">
      <div style="background:#004F45;color:#fff;padding:16px 20px"><div style="font:700 12px Arial;letter-spacing:1.5px;color:#9FD9CE">RESUMEN DEL MASIVO</div>
      <div style="font:700 22px Oswald,'Arial Narrow',Arial;margin-top:4px">${r.leads} cliente${r.leads === 1 ? '' : 's'} trabajado${r.leads === 1 ? '' : 's'}</div>
      <div style="font-size:12.5px;color:#cfe5e0;margin-top:2px">${hora(r.inicio)} a ${hora(r.fin)} · ${min} min · ${r.gestiones || ''}</div></div>
      <table style="width:100%;border-collapse:collapse;margin:6px 0">${filasR.map(([k, v]) => `<tr><td style="padding:7px 20px;color:#3f4d4a;border-bottom:1px solid #eef3f2">${k}</td><td style="padding:7px 20px;text-align:right;font:700 18px Oswald,Arial;color:#004F45;border-bottom:1px solid #eef3f2">${v}</td></tr>`).join('')}</table>
      <div style="padding:6px 20px 4px;font-size:12.5px;color:#55544D">Terminó: <b>${String(r.motivo).replace(/</g, '&lt;')}</b></div>
      ${r.aMedias ? `<div style="margin:6px 20px 0;padding:8px 10px;border-left:4px solid #F26549;background:#fff4f1;font-size:12.5px">${String(r.aMedias).replace(/</g, '&lt;')} quedó a medias: usa «⏯ Terminar flujo» en la cápsula.</div>` : ''}
      <div style="padding:14px 20px 18px;text-align:right"><button type="button" data-ok style="padding:9px 18px;border:0;border-radius:8px;background:#009C88;color:#fff;font:700 14px Arial;cursor:pointer">Entendido</button></div></div>`;
    // El panel lateral del CRM (diálogo) bloquea clics y foco del resto de la página: el cuadro va fuera del
    // body, frena la propagación y se cierra con «Entendido», Esc o clic fuera del cuadro.
    const cerrarR = () => { fondo.remove(); document.removeEventListener('keydown', esc, true); };
    const esc = (e) => { if (e.key === 'Escape') { e.stopPropagation(); cerrarR(); } };
    const ok = fondo.querySelector('[data-ok]');
    ok.style.pointerEvents = 'auto';
    for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click', 'keydown', 'focusin']) fondo.addEventListener(t, (e) => {
      e.stopPropagation();
      if ((t === 'pointerdown' || t === 'click') && (e.target === fondo || ok.contains(e.target))) { e.preventDefault(); cerrarR(); }
    });
    document.addEventListener('keydown', esc, true);
    document.documentElement.appendChild(fondo);
    setTimeout(() => ok.focus(), 50);
    log('resumen del masivo', `${r.leads} clientes · ${r.web} WhatsApp Web · ${r.crm} WhatsApp CRM · ${r.correo} correos · ${r.tip} tipificados`);
  }

  // Copia simple del lead (sin elementos de la página) para guardarla y retomarla.
  function copiaLead(l) { return Object.fromEntries(Object.entries(l || {}).filter(([, v]) => v == null || ['string', 'number', 'boolean'].includes(typeof v))); }

  // Completa los pasos que le faltaron al último cliente del masivo detenido. No sigue con la base.
  async function terminarPendiente() {
    if (corriendo && detener) { log('terminar flujo', 'espero que se corte el paso en curso…'); const t = Date.now() + 90000; while (corriendo && Date.now() < t) await pausa(500); }
    const a = pendienteFlujo; if (!a || corriendo || flujoUnoEnCurso) { if (corriendo) log('error', 'el masivo sigue cortando su último paso: vuelve a presionar «Terminar flujo» en unos segundos'); return; }
    pendienteFlujo = null; flujoUnoEnCurso = true; detener = false; mostrarControles();
    const { lead, cfg, hecho } = a;
    // Termina con la misma plantilla y promoción con que partió ese masivo (Eduardo, 30-12-2026).
    const plAntes = plMasivo; if (cfg.plantillaWsp != null || cfg.plantillaCorreo != null) plMasivo = { plantillaWsp: cfg.plantillaWsp || '', plantillaCorreo: cfg.plantillaCorreo || '', promo: cfg.promo };
    const paso = (t) => { log(`terminando · ${lead.nombre}`, t); publicarEstado({ proceso: 'Terminar flujo', lead: lead.nombre, n: 1, total: 1, paso: t }); };
    try {
      // ¿Alcanzó a salir algo justo antes de detener? Entonces no se repite (nunca dos mensajes iguales).
      const e = await leer('admisiongoUltimoEnvio', null);
      if (e && e.fecha >= a.desde && !e.preparado) {
        if (e.medio === 'whatsapp' && /plantilla/i.test(e.texto || '') && mismoTelefono(e.telefono, lead.telefono)) { hecho.crm = true; a.contactado = true; }
        else if (e.medio === 'whatsapp' && mismoTelefono(e.telefono, lead.telefono)) { hecho.web = true; a.contactado = true; }
        if (e.medio === 'correo' && lead.email && String(e.email || '').toLowerCase() === String(lead.email).toLowerCase()) { hecho.correo = true; a.contactado = true; }
      }
      // El cliente debe estar abierto a la vista; si no, se busca en el CRM.
      const nueve = String(lead.telefono || '').replace(/\D/g, '').slice(-9);
      const p = panel();
      if (!p || !(p.innerText || '').replace(/\D/g, '').includes(nueve)) { paso('buscando al cliente en el CRM'); const f = await buscarEnCrm(lead); if (f) await abrirLead(f); }
      if (!detener && cfg.gWeb && !cfg.wspCola && !hecho.web) { paso('WhatsApp Web'); if (await porWhatsAppWeb(lead)) a.contactado = true; if (!detener) hecho.web = true; }
      if (!detener && cfg.gCrm && !hecho.crm) { paso('WhatsApp del CRM'); if (await porWhatsAppCrm(lead)) a.contactado = true; if (!detener) hecho.crm = true; }
      if (!detener && (cfg.gCorreo || (lead.sinWhatsApp && lead.email)) && !hecho.correo) { paso('correo por Outlook web'); if (await porCorreo(lead)) a.contactado = true; if (!detener) hecho.correo = true; }
      if (!detener && !hecho.tip && a.contactado) { paso('tipificando en el CRM'); await tipificarLead(lead); if (!detener) hecho.tip = true; }
      if (!detener && cfg.cerrar) { await chrome.runtime.sendMessage({ tipo: 'st-enfocar' }).catch(() => {}); paso('cerrando la ficha'); await cerrarPanel(); }
      if (detener) { pendienteFlujo = a; log('flujo a medias', `${lead.nombre}: detenido otra vez; puedes terminarlo después`); }
      else log('flujo terminado', `${lead.nombre}: completo. El masivo sigue detenido; presiona ▶ para continuar con la base`);
    } catch (err) {
      pendienteFlujo = a; log('error', `terminar flujo: ${err.message}`);
    } finally {
      flujoUnoEnCurso = false; estadoExtra = {}; ponerPendiente(pendienteFlujo); plMasivo = plAntes;
    }
  }

  // ---------- WhatsApp Web en cola y repaso fuera de la oficina ----------
  const ultimos9 = (t) => String(t || '').replace(/\D/g, '').slice(-9);
  async function encolarWsp(lead) {
    const cola = await leer('admisiongoColaWsp', []);
    // No vuelve a la cola quien ya recibió WhatsApp en las últimas 24 horas (30-12-2026).
    const envios = await leer('admisiongoEnviosExt', []);
    if ((Array.isArray(envios) ? envios : []).some((e) => e?.medio === 'whatsapp' && ultimos9(e.tel) === ultimos9(lead.telefono) && Date.now() - (Number(e.fecha) || 0) < 864e5)) {
      log('WhatsApp pendientes', `${lead.nombre || 'cliente'}: ya tiene WhatsApp de las últimas 24 horas, no lo dejo en cola`);
      return cola.length;
    }
    if (!cola.some((x) => ultimos9(x.telefono) === ultimos9(lead.telefono))) cola.push({ nombre: lead.nombre, telefono: lead.telefono, email: lead.email || '', carrera: lead.carrera || '', fecha: Date.now(), intentos: 0, ...(plMasivo?.plantillaWsp || config.plantillaWsp ? { plantilla: plMasivo?.plantillaWsp || config.plantillaWsp } : {}), ...(plMasivo?.promo != null ? { promo: plMasivo.promo } : {}) }); // queda con la plantilla y la promoción de ese masivo
    await guardar('admisiongoColaWsp', cola);
    return cola.length;
  }
  // Saca de la cola a quien ya recibió un WhatsApp después de entrar (envío registrado en admisiongoEnviosExt).
  async function limpiarColaEnviados() {
    const [cola, envios] = await Promise.all([leer('admisiongoColaWsp', []), leer('admisiongoEnviosExt', [])]);
    const ult = {};
    for (const e of Array.isArray(envios) ? envios : []) if (e?.medio === 'whatsapp') ult[ultimos9(e.tel)] = Math.max(ult[ultimos9(e.tel)] || 0, Number(e.fecha) || 0);
    const fuera = (Array.isArray(cola) ? cola : []).filter((x) => (ult[ultimos9(x.telefono)] || 0) > (Number(x.fecha) || 0));
    if (fuera.length) {
      const k = new Set(fuera.map((x) => ultimos9(x.telefono)));
      await guardar('admisiongoColaWsp', cola.filter((x) => !k.has(ultimos9(x.telefono))));
      log('WhatsApp pendientes', `${fuera.length} cliente(s) fuera de la cola: ya tenían WhatsApp enviado (${fuera.map((x) => x.nombre).filter(Boolean).slice(0, 5).join(', ')})`);
    }
    return fuera.length;
  }
  async function sacarDeCola(item) {
    const cola = await leer('admisiongoColaWsp', []);
    await guardar('admisiongoColaWsp', cola.filter((x) => ultimos9(x.telefono) !== ultimos9(item.telefono)));
  }
  // Un lead que falla dos veces sale de la cola (queda anotado en la cápsula).
  async function fallaEnCola(item, motivo) {
    const cola = await leer('admisiongoColaWsp', []);
    const x = cola.find((y) => ultimos9(y.telefono) === ultimos9(item.telefono));
    if (!x) return;
    x.intentos = (x.intentos || 0) + 1;
    const fuera = x.intentos >= 2;
    await guardar('admisiongoColaWsp', fuera ? cola.filter((y) => y !== x) : cola);
    log('WhatsApp pendientes', `${item.nombre}: ${motivo}${fuera ? '. Lo saqué de la cola (2 intentos)' : '. Queda en la cola para otro intento'}`);
  }
  function preguntarRepaso(cola0) {
    let cola = [...cola0];
    return new Promise((listo) => {
      const fondo = document.createElement('div');
      Object.assign(fondo.style, { position: 'fixed', inset: '0', zIndex: 2147483647, background: 'rgba(0,30,26,.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', font: '14px Arial,sans-serif' });
      const v = document.createElement('div');
      Object.assign(v.style, { width: 'min(460px, 92vw)', maxHeight: '92vh', overflowY: 'auto', background: '#fff', color: '#00362F', borderRadius: '16px', padding: '22px 24px', boxShadow: '0 20px 60px #0006', borderTop: '6px solid #F26549' });
      const fechaHora = (t) => new Date(t).toLocaleString('es-CL', { day: '2-digit', month: '2-digit', hourCycle: 'h23', hour: '2-digit', minute: '2-digit' });
      v.innerHTML = `<h2 style="margin:0 0 4px;font:700 20px Arial">WhatsApp pendientes</h2>
        <p style="margin:0 0 10px;color:#4b6b66">${cola.length} lead(s) en cola. Busco cada uno en el buscador del CRM, envío el WhatsApp Web con el ritmo de siempre (mismo tope diario) y lo tipifico.</p>`;
      const lista = document.createElement('div');
      Object.assign(lista.style, { maxHeight: '150px', overflowY: 'auto', background: '#EEF6F4', borderRadius: '10px', padding: '6px 10px', fontSize: '12.5px' });
      const marcados = new Set(cola.map((x) => ultimos9(x.telefono)));
      const barra = document.createElement('div');
      Object.assign(barra.style, { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', margin: '0 0 6px', fontSize: '12.5px' });
      barra.innerHTML = '<label style="display:flex;align-items:center;gap:6px;cursor:pointer"><input type="checkbox" checked> Seleccionar todo</label>';
      const quitarSel = document.createElement('button');
      Object.assign(quitarSel.style, { border: 0, borderRadius: '999px', padding: '5px 12px', font: '700 12px Arial', cursor: 'pointer', background: '#FBE3DC', color: '#8a3b22' });
      barra.append(quitarSel);
      const todo = barra.querySelector('input');
      const pintar = () => {
        lista.innerHTML = '';
        for (const x of cola) {
          const k = ultimos9(x.telefono);
          const fila = document.createElement('div');
          Object.assign(fila.style, { display: 'flex', alignItems: 'center', gap: '8px', padding: '3px 0' });
          fila.innerHTML = `<input type="checkbox" ${marcados.has(k) ? 'checked' : ''}><span style="flex:1">${String(x.nombre || x.telefono).replace(/</g, '&lt;')} <span style="color:#4b6b66">· en cola desde ${fechaHora(x.fecha)}${x.intentos ? ' · 1 intento fallido' : ''}</span></span><button title="Quitar de la cola: ya le escribiste" style="border:0;background:#FBE3DC;color:#8a3b22;border-radius:999px;width:24px;height:24px;cursor:pointer;font:700 13px Arial">✕</button>`;
          fila.querySelector('input').onchange = (e) => { if (e.target.checked) marcados.add(k); else marcados.delete(k); pintar(); };
          fila.querySelector('button').onclick = () => quitar([k]);
          lista.append(fila);
        }
        todo.checked = cola.length > 0 && cola.every((x) => marcados.has(ultimos9(x.telefono)));
        quitarSel.textContent = `✕ Quitar de la cola (${marcados.size})`;
        quitarSel.disabled = !marcados.size;
        if (typeof comenzar !== 'undefined') { comenzar.textContent = `▶ Comenzar (${marcados.size})`; if (typeof pintarPl === 'function') pintarPl(); }
        v.querySelector('p').textContent = `${cola.length} lead(s) en cola. Solo WhatsApp Web y con saludo (el WhatsApp del CRM y el correo ya salieron). Busco cada uno en el CRM, envío con el ritmo de siempre (mismo tope diario) y lo tipifico.`;
      };
      const quitar = async (ks) => {
        const fuera = new Set(ks);
        await guardar('admisiongoColaWsp', (await leer('admisiongoColaWsp', [])).filter((x) => !fuera.has(ultimos9(x.telefono))));
        cola = cola.filter((x) => !fuera.has(ultimos9(x.telefono)));
        for (const k of fuera) marcados.delete(k);
        log('WhatsApp pendientes', `${fuera.size} cliente(s) fuera de la cola (ya se les escribió)`);
        pintar();
      };
      todo.onchange = () => { marcados.clear(); if (todo.checked) for (const x of cola) marcados.add(ultimos9(x.telefono)); pintar(); };
      quitarSel.onclick = () => quitar([...marcados]);
      v.append(barra, lista);
      // 30-12-2026 (Eduardo: «no quiero que jamás la plantilla se escoja desde ahí, sino que derive directamente a la
      // pestaña Enviar con el botón de volver»): aquí solo se muestra la plantilla y la promoción guardadas en
      // AdmisionGo › Enviar (💾 Guardar configuración). Para cambiarlas, el botón lleva a Enviar, que trae «← Volver al CRM».
      const escP = (t) => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
      const cajaPl = document.createElement('div');
      Object.assign(cajaPl.style, { margin: '12px 0 0', padding: '10px 12px', borderRadius: '10px', border: '2px solid #F26549', background: '#FFF8F5' });
      cajaPl.innerHTML = '<div style="font:700 13px Arial;color:#004F45;margin-bottom:6px">Mensaje que les llega</div>';
      // Se mantienen los nombres selPl/promoC (ahora con el valor guardado, no elegible) para no tocar el resto.
      const selPl = { value: '' };
      const promoC = { checked: false };
      const vista = document.createElement('div');
      Object.assign(vista.style, { margin: '4px 0 0', fontSize: '12.5px', color: '#4b6b66' });
      const cambiar = document.createElement('button');
      cambiar.textContent = 'Cambiar en AdmisionGo › Enviar';
      Object.assign(cambiar.style, { marginTop: '8px', border: '1.5px solid #008272', borderRadius: '999px', padding: '7px 14px', font: '700 13px Arial', cursor: 'pointer', background: '#fff', color: '#004F45' });
      cambiar.onclick = () => { fondo.remove(); listo(null); chrome.runtime.sendMessage({ tipo: 'st-ir', destino: 'admisiongo', ruta: '/atender?desde=crm' }).catch?.(() => {}); };
      cajaPl.append(vista, cambiar); v.append(cajaPl);
      let plantillas = [];
      const pintarPl = () => {
        const wsp = plantillas.filter((p) => p.canal === 'whatsapp');
        const p = plantillas.find((x) => x.id === selPl.value);
        vista.innerHTML = !wsp.length ? 'Abre AdmisionGo una vez para cargar aquí las plantillas.'
          : !p ? '<b style="color:#8a3b22">Aún no hay plantilla de WhatsApp guardada.</b> Ve a AdmisionGo › Enviar, elige el mensaje y presiona «💾 Guardar configuración»; luego vuelve con «← Volver al CRM».'
          : `<div style="margin-bottom:6px"><b>«${escP(p.nombre)}»</b> · ${promoC.checked ? 'con' : 'sin'} promoción · guardada en AdmisionGo › Enviar</div>` + (p.ejemplo ? `<div style="max-height:150px;overflow:auto;font:13px/1.45 Arial;color:#1b2b28;padding:8px 10px;border-radius:8px;background:#DCF8C6;border:1px solid #BFE3A8">${escP(p.ejemplo).replace(/\*([^*\n]+)\*/g, '<b>$1</b>').replace(/\n/g, '<br>')}</div><div style="font-size:11.5px;margin-top:3px">Ejemplo con «Camila». A cada cliente le llega con su nombre y su carrera.</div>` : 'Sin ejemplo guardado de esta plantilla.');
        if (typeof comenzar !== 'undefined') { comenzar.disabled = !p || !marcados.size; comenzar.style.opacity = comenzar.disabled ? '.5' : '1'; comenzar.title = !p ? 'Primero guarda la plantilla en AdmisionGo › Enviar' : !marcados.size ? 'Marca al menos un cliente' : ''; }
      };
      Promise.all([leer('admisiongoListaPlantillas', []), leer('admisiongoRecorridoConfig', {})]).then(([l, cfg]) => { plantillas = Array.isArray(l) ? l : []; selPl.value = cfg?.plantillaWsp || ''; promoC.checked = cfg?.promo === true; pintarPl(); });
      const valorAlto = seccionAlto(v, { modo: 'hora', hora: '21:00' });
      const ojo = document.createElement('p');
      Object.assign(ojo.style, { margin: '10px 0 0', fontSize: '12px', color: '#8a3b22' });
      ojo.textContent = 'Recomendado: alto a una hora razonable. Mensajes muy tarde aumentan los reportes y el riesgo de bloqueo.';
      const pie = document.createElement('div'); Object.assign(pie.style, { display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '16px' });
      const boton = (t, pri) => { const b = document.createElement('button'); b.textContent = t; Object.assign(b.style, { border: 0, borderRadius: '999px', padding: '10px 18px', font: '700 14px Arial', cursor: 'pointer', background: pri ? '#004F45' : '#E3EEEB', color: pri ? '#fff' : '#00362F' }); return b; };
      const vaciar = boton('Vaciar cola'), cancelar = boton('Cancelar'), comenzar = boton('▶ Comenzar', true);
      vaciar.style.marginRight = 'auto';
      pie.append(vaciar, cancelar, comenzar); v.append(ojo, pie); fondo.append(v);
      for (const t of ['pointerdown', 'mousedown', 'click', 'keydown', 'focusin']) fondo.addEventListener(t, (e) => e.stopPropagation());
      document.documentElement.appendChild(fondo);
      vaciar.onclick = async () => {
        if (vaciar.dataset.seguro !== '1') { vaciar.dataset.seguro = '1'; vaciar.textContent = '¿Seguro? Vaciar'; vaciar.style.background = '#F26549'; vaciar.style.color = '#fff'; return; }
        await guardar('admisiongoColaWsp', []); fondo.remove(); log('WhatsApp pendientes', 'cola vaciada'); listo(null);
      };
      cancelar.onclick = () => { fondo.remove(); listo(null); };
      comenzar.onclick = () => { if (!marcados.size || !selPl.value) return; fondo.remove(); listo({ alto: valorAlto(), telefonos: [...marcados], plantilla: selPl.value, promo: promoC.checked }); };
      pintar();
    });
  }
  // soloTel: enviar solo ese pendiente (botón «Enviar» de Actividad en AdmisionGo), sin preguntar el alto.
  // telefonos: solo los marcados en AdmisionGo (Actividad o Bandejas).
  const textoCarreraLead = (l) => (typeof l?.carrera === 'string' ? l.carrera : l?.carrera?.nombre || '').trim();
  async function repasoCola(soloTel = '', telefonos = [], { directo = false, titulo = '', plantilla = '', promo = false, alto: altoCel = null } = {}) {
    const nombreProc = titulo ? `Masivo · ${titulo}` : 'Masivo · WhatsApp pendientes';
    if (corriendo) return;
    const marcados = new Set((telefonos || []).map(ultimos9).filter(Boolean));
    const vale = (x) => (!soloTel || ultimos9(x.telefono) === ultimos9(soloTel)) && (!marcados.size || marcados.has(ultimos9(x.telefono)));
    await limpiarColaEnviados().catch(() => 0);
    let cola0 = (await leer('admisiongoColaWsp', [])).filter(vale);
    if (!cola0.length) return log('WhatsApp pendientes', soloTel ? 'ese cliente ya no está en la cola' : 'no hay WhatsApp en cola');
    // Desde AdmisionGo (masivo de seguimiento) ya viene configurado: parte sin preguntar.
    // Siempre se elige la plantilla (30-12-2026), también con «Enviar» de un solo cliente en Actividad. Solo no pregunta
    // el masivo de seguimiento o de malla, que ya trae su plantilla elegida en AdmisionGo, y el texto editado en el celular.
    const yaElegido = directo || (soloTel && cola0.every((x) => x.origen === 'movil' && x.textoFinal));
    // Plantilla ya elegida en AdmisionGo Móvil (30-12-2026): parte con ella, su promoción y su alto, sin diálogo.
    const elegido = plantilla ? { alto: altoCel, plantilla, promo } : yaElegido ? { alto: null } : await preguntarRepaso(cola0);
    if (!elegido) return;
    if (elegido.telefonos) { const k = new Set(elegido.telefonos); cola0 = cola0.filter((x) => k.has(ultimos9(x.telefono))); if (!cola0.length) return log('WhatsApp pendientes', 'no marcaste ningún cliente'); for (const t of k) marcados.add(t); }
    const altoR = calcularAlto(elegido.alto);
    const proy = await proyectar({ gWeb: true }, altoR, altoR.leads || altoR.fin ? cola0.length : cola0.length);
    if (!soloTel && !await avisarProyeccion(proy, nombreProc)) return log(nombreProc, 'cancelado: proyección muy tarde');
    const inicioR = Date.now();
    estadoExtra = { proceso: nombreProc, n: 0, total: cola0.length, lead: '', eta: 0 };
    corriendo = true; pausado = false; detener = false; mostrarControles(); guardar('admisiongoRecorriendo', true);
    caja.style.display = 'none';
    let n = 0;
    alto = calcularAlto(elegido.alto);
    altoActual = () => n;
    log(nombreProc, `${cola0.length} clientes${alto.texto ? ` · me detengo ${alto.texto}` : ''}`);
    const vistos = new Set();
    try {
      while (!detener) {
        while (pausado && !detener) await pausa(500);
        if (detener) break;
        if ((alto.fin && Date.now() >= alto.fin) || (alto.leads && n >= alto.leads)) { parar(`alto programado (${alto.texto}): envié ${n} pendientes. El resto queda en la cola`); break; }
        const item = (await leer('admisiongoColaWsp', [])).find((x) => !vistos.has(ultimos9(x.telefono)) && vale(x));
        if (!item) { log('WhatsApp pendientes', 'terminé la cola'); break; }
        vistos.add(ultimos9(item.telefono));
        if (bajaDe(item)) { log('no contactar', `${item.nombre} pidió la baja: lo saco de la cola sin escribirle`); await guardar('admisiongoColaWsp', (await leer('admisiongoColaWsp', [])).filter((x) => ultimos9(x.telefono) !== ultimos9(item.telefono))); continue; }
        n += 1;
        const totR = Math.max(proy.total, n), etaR = etaViva(inicioR, n, totR, proy.por);
        const paso = (t) => { log(`pendiente ${n} de ${totR} · ${item.nombre}`, `${t} · término estimado ${horaCorta(etaR)}`); publicarEstado({ proceso: nombreProc, lead: item.nombre, n, total: totR, eta: etaR, paso: t }); };
        paso('buscando en el buscador del CRM');
        await chrome.runtime.sendMessage({ tipo: 'st-enfocar' }).catch(() => {});
        let f = filas().map(datosFila).find((x) => mismoTelefono(x.telefono, item.telefono));
        if (!f) f = await buscarEnCrm(item);
        const lead = f ? await abrirLead(f) : null;
        if (!lead) { await fallaEnCola(item, 'no lo encontré en el buscador del CRM'); continue; }
        const bajaCola = await bajaEnPanel();
        if (bajaCola) { await anotarBaja(lead, bajaCola); log('no contactar', `${item.nombre} pidió la baja («${bajaCola}»): lo saco de la cola sin escribirle`); await sacarDeCola(item); await cerrarPanel(); continue; }
        paso('WhatsApp Web');
        if (elegido.plantilla) {
          // La plantilla que elegiste ahora manda: nada de lo que traía el cliente en la cola (plantilla, cotización, texto, adjunto).
          lead.plantilla = elegido.plantilla; lead.promo = Boolean(elegido.promo);
          for (const k of ['tipo', 'desc', 'validez', 'textoFinal', 'adjunto']) { delete lead[k]; delete item[k]; }
          delete item.plantilla; delete item.promo;
        }
        if (item.plantilla) lead.plantilla = item.plantilla; // la plantilla con que se encoló (masivo o celular)
        if (item.promo != null) lead.promo = item.promo; // y su promoción
        if (item.tipo) lead.tipo = item.tipo; // cotización: el PC la arma con el cotizador
        if (item.desc != null) lead.desc = item.desc;
        if (item.validez != null) lead.validez = item.validez; // 0 = sin caducidad
        if (item.textoFinal) lead.textoFinal = item.textoFinal; // lo que editaste en el celular, tal cual
        // Solo el masivo de «malla pendiente» manda solo la malla; en cualquier otro masivo nunca (Eduardo, 30-12-2026).
        if (item.adjunto && item.origen === 'malla') lead.adjunto = item.adjunto; else delete lead.adjunto;
        if (item.carrera && !textoCarreraLead(lead)) lead.carrera = item.carrera;
        lead.flujo = 'pendientes'; // AdmisionGo deja el saludo y no encadena WhatsApp del CRM ni correo
        // Medio del masivo de seguimiento: WhatsApp Web, correo o ambos (por defecto WhatsApp Web).
        const medio = item.medio || 'web';
        if (item.email && !lead.email) lead.email = item.email;
        let enviado = false;
        if (medio !== 'correo') { enviado = await porWhatsAppWeb(lead); if (detener) break; }
        if ((medio === 'correo' || medio === 'web+correo' || lead.sinWhatsApp) && lead.email) {
          paso('correo por Outlook web');
          if (await porCorreo({ ...lead, textoFinal: item.textoCorreo || item.textoFinal })) enviado = true;
          if (detener) break;
        }
        if (lead.sinWhatsApp && !enviado) { await sacarDeCola(item); continue; }
        if (!enviado) { await fallaEnCola(item, 'no se envió'); continue; }
        await sacarDeCola(item);
        paso('tipificando en el CRM');
        await tipificarLead(lead, { forzar: true }); // es ley: siempre se tipifica
        if (!detener) await asegurarNotaCrm(lead, item.origen === 'movil' ? 'WhatsApp Web enviado desde AdmisionGo Móvil' : titulo ? `Seguimiento (${titulo}) enviado desde AdmisionGo` : 'WhatsApp Web enviado (repaso de pendientes)');
        if (detener) break;
        await chrome.runtime.sendMessage({ tipo: 'st-enfocar' }).catch(() => {});
        await cerrarPanel();
        await esperaVisible(azar(1200, 2500), 'pausa humana', 'paso al siguiente pendiente');
      }
    } catch (e) {
      log('error', `${nombreProc}: ${e.message}`);
    } finally {
      corriendo = false; siguiente = null; estadoExtra = {}; mostrarControles(); guardar('admisiongoRecorriendo', false); pantallaEspera(null);
      limpiarBuscador(true).catch(() => {});
    }
  }

  // Alto inmediato si WhatsApp Web muestra un aviso de restricción (lo detecta whatsapp.js).
  chrome.storage.onChanged.addListener((c, area) => {
    if (area === 'local' && c.admisiongoAlertaWsp?.newValue && corriendo) parar(`WhatsApp mostró un aviso: «${c.admisiongoAlertaWsp.newValue.texto}». Revisa tu cuenta antes de seguir.`);
  });
})();
