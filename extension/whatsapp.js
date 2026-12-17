// Content script en web.whatsapp.com: abre el chat del postulante DENTRO de la pestaña ya abierta
// (sin recargar ni abrir pestañas) y deja el mensaje escrito. Nunca envía: el ejecutivo presiona Enter.
// 1) Botón + (Nuevo chat): escribe el número y abre ese chat (contacto guardado o no).
// 2) Si no, el botón Buscar del panel de chats.
// 3) Solo pega si el chat abierto corresponde al número (evita escribir en otro chat).
// Nunca navega ni recarga: así WhatsApp no pide "Usar aquí".
const esperar = (fn, ms = 6000, paso = 150) => new Promise((ok) => {
  const t0 = Date.now();
  const tick = () => { const r = fn(); if (r) return ok(r); if (Date.now() - t0 > ms) return ok(null); setTimeout(tick, paso); };
  tick();
});
const digitos = (s) => String(s ?? '').replace(/\D/g, '');
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));

// Selectores según el WhatsApp Web actual (dic 2026): el buscador es un <input role="textbox"> sin "type"
// y la caja del chat es un contenteditable con data-testid="conversation-compose-box-input".
const CAMPO = 'input[role="textbox"], input:not([type]), input[type="text"], input[type="search"], [contenteditable="true"][role="textbox"], div[contenteditable="true"]';
// Selectores y textos de WhatsApp Web. Estos son los de respaldo: en cada envío la extensión baja
// ext/whatsapp.json desde la plataforma y los reemplaza. Si WhatsApp cambia su página, se corrige ese
// archivo en GitHub y el arreglo llega al instante, sin actualizar la extensión.
const SEL = {
  buscador: ['#side input[aria-label*="Buscar"]', '#side input[aria-label*="Search"]'],
  // El buscador de la lista de chats. El de "Nuevo chat" también dice "Buscar…", por eso se distingue.
  buscadorPrincipal: ['input[aria-label*="Buscar un chat"]', 'input[aria-label*="Search or start"]', 'input[aria-label*="Search chat"]'],
  caja: ['#main [data-testid="conversation-compose-box-input"]', '#main footer [contenteditable="true"][role="textbox"]', '#main footer div[contenteditable="true"]'],
  cabecera: '#main header',
  lista: '#pane-side',
  filas: '[role="row"], [role="listitem"], [role="button"], div[tabindex="-1"], div[tabindex="0"]',
  filaGrupo: '[role="row"], [role="listitem"]',
  nuevoChatIcono: '[data-icon="new-chat-outline"], [data-icon="new-chat"], [data-icon="chat-new"]',
  nuevoChatTexto: 'nuevo chat|new chat',
  fijas: 'nuevo grupo|nuevo contacto|nueva comunidad|new group|new contact|new community|contactos en whatsapp|contacts on whatsapp|no se encontr|no results',
  otraVentana: 'abierto en otra ventana|open in another window',
  esperaCarga: 60000,
};
let FIJAS = new RegExp(SEL.fijas, 'i');
function aplicarConfig(c) {
  if (!c || typeof c !== 'object') return;
  for (const k of Object.keys(SEL)) if (c[k] !== undefined && typeof c[k] === typeof SEL[k]) SEL[k] = c[k];
  if (Array.isArray(c.buscador)) SEL.buscador = c.buscador;
  if (Array.isArray(c.caja)) SEL.caja = c.caja;
  FIJAS = new RegExp(SEL.fijas, 'i');
}
const primero = (lista) => { for (const q of lista) { const el = document.querySelector(q); if (el) return el; } return null; };

function cajaBusqueda() {
  return primero(SEL.buscadorPrincipal) || primero(SEL.buscador) || document.querySelector(`#side ${CAMPO.split(', ').join(', #side ')}`);
}
function cajaMensaje() {
  return primero(SEL.caja);
}
function tituloChat() {
  const h = document.querySelector(SEL.cabecera);
  return h ? h.innerText : '';
}
function escribir(el, texto) {
  el.focus();
  if (el.isContentEditable) {
    vaciar(el);
    if (texto) document.execCommand('insertText', false, texto);
  } else {
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    set.call(el, texto);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }
}
function clic(el) {
  for (const tipo of ['mousedown', 'mouseup', 'click']) el.dispatchEvent(new MouseEvent(tipo, { bubbles: true, cancelable: true, view: window }));
}
// El título trae marcas invisibles de dirección (U+202A/U+202C) y "(Tú)" en el chat propio.
const limpio = (s) => String(s ?? '').replace(/[\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, '').replace(/\((tú|tu|you)\)/gi, '').replace(/\s+/g, ' ').trim().toLowerCase();
function esElChat(numero, nombre) {
  const t = tituloChat();
  if (!t) return false;
  if (nombre && limpio(nombre) && limpio(t).includes(limpio(nombre))) return true;
  return digitos(t).includes(numero.slice(-8));
}

// Barrera invisible: no captura pantallas ni lee mensajes. Solo permite
// continuar cuando desapareció Nuevo chat y la cabecera coincide con el destino.
function destinoSeguro(numero, nombre) {
  if (cajaNuevoChat()) return false;
  return esElChat(numero, nombre);
}

// Fila de resultados que corresponde al número: la que muestra el número, o la única que aparece
// (contacto guardado, se ve con su nombre). Nunca se elige "a ciegas" entre varias.
function filaDelNumero(contenedor, numero, excluir) {
  const ult8 = numero.slice(-8);
  const filas = [...contenedor.querySelectorAll(SEL.filas)]
    .filter((f) => f !== excluir && !f.contains(excluir) && f.offsetParent !== null && !FIJAS.test(f.innerText ?? ''));
  const exacta = filas.find((f) => digitos(f.innerText).includes(ult8) && f.innerText.length < 300);
  if (exacta) return exacta;
  // SEL.filas también toma los div[tabindex] que envuelven una fila: se agrupa por fila, se dejan
  // solo las que tienen nombre y solo las "hojas" (las que no contienen a otra). Debe quedar una.
  const grupos = [...new Set(filas.map((f) => f.closest(SEL.filaGrupo) ?? f))].filter((f) => f.querySelector('span[title]'));
  const hojas = grupos.filter((f) => !grupos.some((g) => g !== f && f.contains(g)));
  return hojas.length === 1 ? hojas[0] : null;
}
function cerrarPanel(caja) {
  escribir(caja, '');
  caja.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }));
}
function confirmarResultado(caja) {
  caja.focus();
  for (const tipo of ['keydown', 'keypress', 'keyup']) caja.dispatchEvent(new KeyboardEvent(tipo, { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true }));
}

// Método de Claro Go (probado en producción): se presiona +, el buscador es el cuadro que APARECE
// después del clic (se compara antes/después), se escribe el número y se abre el chat solo si hay
// exactamente un resultado (así nunca se abre el de otra persona).
const visibleCG = (el) => !!el && el.getClientRects().length > 0;
async function porMetodoClaro(numero) {
  if (!document.querySelector('#side, #pane-side')) return false;
  const nuevo = document.querySelector('[data-icon="new-chat-outline"], [data-icon="new-chat"], [aria-label="Nuevo chat"], [title="Nuevo chat"], [aria-label="New chat"], [title="New chat"]');
  if (!nuevo) return false;
  const CAMPOS = '[contenteditable="true"], input[type="text"], input[role="textbox"], input:not([type])';
  const antes = new Set([...document.querySelectorAll(CAMPOS)].filter(visibleCG));
  (nuevo.closest('button, [role="button"]') || nuevo).click();
  const buscador = await esperar(() => [...document.querySelectorAll(CAMPOS)].find((e) => visibleCG(e) && !antes.has(e) && !e.closest('footer') && !e.closest('#main')) || null, 3000, 100);
  if (!buscador) return false;
  cerrarAvisos();
  buscador.focus();
  if (buscador.isContentEditable) document.execCommand('insertText', false, numero);
  else { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(buscador, numero); buscador.dispatchEvent(new Event('input', { bubbles: true })); }
  const panel = buscador.closest('[tabindex="-1"]') || buscador.parentElement?.parentElement?.parentElement?.parentElement || document.body;
  await pausa(900);
  const resultados = await esperar(() => { const r = [...panel.querySelectorAll('[role="listitem"], [role="row"], [role="button"][tabindex]')].filter((e) => visibleCG(e) && /\d|[a-z]/i.test(e.textContent) && !e.contains(buscador)); return r.length ? r : null; }, 2500, 100);
  const reales = (resultados ?? []).filter((e) => !FIJAS.test(e.textContent));
  if (reales.length !== 1) { cerrarPanel(buscador); return false; }
  const nombre = reales[0].querySelector('span[title]')?.getAttribute('title') ?? '';
  (reales[0].querySelector('[role="gridcell"], span[title]') || reales[0]).click();
  return Boolean(await esperar(() => destinoSeguro(numero, nombre), 5000));
}

// Botón Buscar del panel de chats ("Buscar un chat o iniciar uno nuevo").
async function porBuscador(numero) {
  // El panel Nuevo chat tapa el buscador: se cierra antes (Escape o botón Atrás).
  const abierta = cajaNuevoChat();
  if (abierta) {
    cerrarPanel(abierta);
    await pausa(300);
    if (cajaNuevoChat()) {
      const atras = [...document.querySelectorAll('button, [role="button"]')].find((b) => !b.closest('#main') && /atr[aá]s|back|volver/i.test(`${b.getAttribute('aria-label') ?? ''} ${b.getAttribute('title') ?? ''}`));
      if (atras) clic(atras);
      await esperar(() => !cajaNuevoChat(), 2000);
    }
  }
  cerrarAvisos();
  const caja = await esperar(cajaBusqueda, 4000);
  if (!caja) return false;
  escribir(caja, numero.slice(-9));
  await pausa(700);
  const fila = await esperar(() => filaDelNumero(document.querySelector(SEL.lista) ?? document.querySelector('#side'), numero, caja), 3500);
  if (!fila) { cerrarPanel(caja); return false; }
  const nombre = fila.querySelector('span[title]')?.getAttribute('title') ?? '';
  clic(fila.querySelector('[tabindex]') ?? fila);
  const ok = await esperar(() => esElChat(numero, nombre), 4000);
  escribir(caja, '');
  return Boolean(ok);
}

// Botón + (Nuevo chat) de WhatsApp Web: se pega el número en su buscador y se abre el chat,
// sirva o no el número como contacto guardado. Así lo hace el ejecutivo a mano.
function botonNuevoChat() {
  const icono = document.querySelector(SEL.nuevoChatIcono);
  if (icono) return icono.closest('button, [role="button"]') ?? icono;
  return [...document.querySelectorAll('button, [role="button"]')]
    .find((b) => new RegExp(SEL.nuevoChatTexto, 'i').test(`${b.getAttribute('aria-label') ?? ''} ${b.getAttribute('title') ?? ''}`)) ?? null;
}
// Avisos nuevos de WhatsApp (tooltips o diálogos con X fuera del chat) que tapan o confunden el panel.
function cerrarAvisos() {
  // Nunca envía nada: solo tooltips (no diálogos), nunca botones de enviar, y nada si hay una
  // vista previa de imagen/documento con su caja de comentario abierta.
  if (cajaComentario()) return;
  for (const aviso of document.querySelectorAll('[role="tooltip"]')) {
    if (aviso.closest('#main')) continue;
    const x = [...aviso.querySelectorAll('button, [role="button"]')].find((b) => {
      const txt = `${b.getAttribute('aria-label') ?? ''} ${b.getAttribute('title') ?? ''} ${b.innerText ?? ''}`;
      if (b.querySelector('[data-icon*="send"]') || /enviar|send/i.test(txt)) return false;
      return /cerrar|close|descartar|dismiss|entendido|ok/i.test(txt) || (!b.innerText?.trim() && b.querySelector('svg, span[data-icon]'));
    });
    if (x) clic(x);
  }
}
// Caja de búsqueda del panel Nuevo chat (la que no es el buscador del panel de chats ni la del chat).
function cajaNuevoChat() {
  const principales = new Set(SEL.buscadorPrincipal.flatMap((q) => [...document.querySelectorAll(q)]));
  return [...document.querySelectorAll(CAMPO)].find((el) => {
    if (!el || !el.offsetParent || el.closest('#main') || el.closest('footer')) return false;
    if (principales.has(el)) return false;
    // WhatsApp puede cambiar el selector remoto; nunca aceptar por accidente
    // el buscador principal por su texto/aria-label.
    const etiqueta = `${el.getAttribute('aria-label') ?? ''} ${el.getAttribute('placeholder') ?? ''}`.toLowerCase();
    if (/buscar un chat|iniciar uno nuevo|search or start|search chat/.test(etiqueta)) return false;
    // El buscador de Nueva conversación vive en el panel que acaba de abrirse,
    // no en la lista lateral de chats.
    if (el.closest('#pane-side, [data-testid="chat-list"]')) return false;
    // En algunas versiones el panel de Nueva conversación reutiliza #side y
    // no cambia aria-label/placeholder. El encabezado visible del panel sí lo
    // identifica; nunca confundirlo con el buscador normal de chats.
    const lateral = el.closest('#side');
    if (lateral && /nuevo chat|new chat/i.test((lateral.innerText ?? '').slice(0, 120))) return true;
    return true;
  }) ?? null;
}
// Panel de resultados: el ancestro más cercano de la caja que contiene filas de la lista.
function panelDe(caja) {
  let panel = caja.parentElement;
  while (panel && panel !== document.body && !panel.querySelector('[role="row"], [role="listitem"]')) panel = panel.parentElement;
  return panel && panel !== document.body ? panel : null;
}
async function porNuevoChat(numero) {
  cerrarAvisos();
  // Si el panel quedó abierto de un intento anterior, se reutiliza su caja.
  let caja = cajaNuevoChat();
  if (!caja) {
    const boton = await esperar(botonNuevoChat, 3000);
    if (!boton) return false;
    clic(boton);
    caja = await esperar(cajaNuevoChat, 4000);
    if (!caja) return false;
  }
  // Guard clause: si WhatsApp devolvió el buscador principal, no escribir el
  // teléfono allí. Se cierra el intento y el flujo podrá usar el respaldo.
  if (caja === cajaBusqueda() || caja.closest('#pane-side, [data-testid="chat-list"]')) {
    cerrarPanel(caja);
    return false;
  }
  await pausa(200);
  cerrarAvisos();
  escribir(caja, numero.startsWith('56') ? `+${numero}` : numero);
  await pausa(900);
  // Ruta primaria: WhatsApp selecciona el resultado visible del panel con Enter.
  // No depende de clases internas ni puede hacer clic en una conversación lateral.
  confirmarResultado(caja);
  const porTeclado = await esperar(() => destinoSeguro(numero), 4500);
  if (porTeclado) {
    const abierta = cajaNuevoChat();
    if (abierta) {
      cerrarPanel(abierta);
      await pausa(300);
      if (cajaNuevoChat()) {
        const atras = [...document.querySelectorAll('button, [role="button"]')].find((b) => !b.closest('#main') && /atr[aá]s|back|volver/i.test(`${b.getAttribute('aria-label') ?? ''} ${b.getAttribute('title') ?? ''}`));
        if (atras) clic(atras);
        await esperar(() => !cajaNuevoChat(), 2000);
      }
    }
    return !cajaNuevoChat() && destinoSeguro(numero);
  }
  const fila = await esperar(() => {
    const panel = panelDe(caja);
    const directa = panel ? filaDelNumero(panel, numero, caja) : null;
    if (directa) return directa;
    // Algunas versiones no usan role=listitem/row. Subimos solo por los
    // ancestros de la caja de Nuevo chat; jamás se busca en todo el documento,
    // porque allí están las conversaciones existentes y podría abrirse otra.
    let ancestro = caja.parentElement;
    for (let i = 0; ancestro && i < 10; i++, ancestro = ancestro.parentElement) {
      const candidatas = [...ancestro.querySelectorAll('span[title], [role="listitem"], [role="row"]')]
        .filter((e) => e !== caja && !e.contains(caja) && e.offsetParent !== null && !e.closest('#main, #pane-side') && !FIJAS.test(e.innerText ?? ''));
      const unicas = [...new Set(candidatas.map((e) => e.closest('[role="listitem"], [role="row"]') ?? e))];
      if (unicas.length === 1) return unicas[0];
    }
    return null;
  }, 5000);
  if (!fila) { cerrarPanel(caja); return false; }
  const nombre = fila.querySelector('span[title]')?.getAttribute('title') ?? '';
  const objetivo = fila.querySelector('[role="gridcell"], span[title], [tabindex]') ?? fila;
  objetivo.click();
  const ok = Boolean(await esperar(() => destinoSeguro(numero, nombre), 5000));
  if (ok) {
    const abierta = cajaNuevoChat();
    if (abierta) {
      cerrarPanel(abierta);
      await pausa(300);
      if (cajaNuevoChat()) {
        const atras = [...document.querySelectorAll('button, [role="button"]')].find((b) => !b.closest('#main') && /atr[aá]s|back|volver/i.test(`${b.getAttribute('aria-label') ?? ''} ${b.getAttribute('title') ?? ''}`));
        if (atras) clic(atras);
        await esperar(() => !cajaNuevoChat(), 2000);
      }
    }
  }
  return ok && !cajaNuevoChat();
}

// Deja el mensaje escrito en la caja del chat apenas se abre. Prueba pegar (conserva saltos de línea)
// y, si WhatsApp no lo tomó, lo escribe; reintenta hasta confirmar que el texto quedó en la caja.
const compacto = (t) => String(t ?? '').replace(/\s+/g, '');
function quedoEscrito(caja, texto) {
  const inicio = compacto(texto).slice(0, 25);
  return compacto(caja.innerText).includes(inicio);
}
// La caja de WhatsApp es un editor Lexical: execCommand('delete') no la vacía. Se selecciona su
// contenido y se envía beforeinput deleteContentBackward; execCommand queda como respaldo.
function vaciar(caja) {
  caja.focus();
  const r = document.createRange();
  r.selectNodeContents(caja);
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(r);
  caja.dispatchEvent(new InputEvent('beforeinput', { inputType: 'deleteContentBackward', bubbles: true, cancelable: true }));
  if (caja.innerText.trim()) document.execCommand('delete', false, null);
}
function notificarEntrada(caja, tipo = 'insertText') {
  caja.dispatchEvent(new InputEvent('input', { inputType: tipo, data: null, bubbles: true, cancelable: false }));
}
async function pegar(texto) {
  for (let intento = 0; intento < 12; intento++) {
    const caja = cajaMensaje();
    if (caja) {
      if (quedoEscrito(caja, texto)) return true;
      if (caja.innerText.trim()) vaciar(caja);
      caja.focus();
      if (intento % 2 === 0) {
        const dt = new DataTransfer();
        dt.setData('text/plain', texto);
        caja.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
      } else {
        texto.split('\n').forEach((linea, i) => {
          if (i > 0) document.execCommand('insertLineBreak', false, null);
          if (linea) document.execCommand('insertText', false, linea);
        });
      }
      notificarEntrada(caja);
      await pausa(120);
      if (quedoEscrito(caja, texto)) return true;
    }
    await pausa(150);
  }
  return false;
}

// ---------- imagen de la carrera ----------
// Pega la imagen en el chat: WhatsApp abre su vista previa con la caja "Añade un comentario".
// El texto va como comentario de la imagen (un solo Enter envía ambos). Si el texto es más largo
// de lo que WhatsApp acepta como comentario, se envía la imagen sola y el texto queda escrito
// en el chat apenas la imagen sale.
const LIMITE_COMENTARIO = 1000;
let previas = new Set();
function cajaComentario() {
  return [...document.querySelectorAll('[contenteditable="true"][role="textbox"], div[contenteditable="true"]')]
    .find((el) => {
      if (el.closest('#side') || el.offsetParent === null) return false;
      const etiqueta = `${el.getAttribute('aria-label') ?? ''} ${el.getAttribute('data-placeholder') ?? ''} ${el.getAttribute('title') ?? ''}`;
      // En la vista previa de imagen WhatsApp suele reutilizar el footer y
      // cambia solo la etiqueta a "Añade un comentario".
      if (/comentario|comment|aÃ±ade un comentario|add a comment/i.test(etiqueta)) return true;
      return !previas.has(el) && !el.closest('#main footer');
    }) ?? null;
}
function archivoDe({ datos, tipo, nombre }) {
  const bin = atob(datos);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new File([bytes], nombre || 'carrera.jpg', { type: tipo || 'image/jpeg' });
}
async function pegarImagen(imagen) {
  const archivo = archivoDe(imagen);
  const formas = [
    (el) => { const dt = new DataTransfer(); dt.items.add(archivo); el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); },
    (el) => {
      const dt = new DataTransfer(); dt.items.add(archivo);
      const zona = document.querySelector('#main') ?? el;
      for (const t of ['dragenter', 'dragover', 'drop']) zona.dispatchEvent(new DragEvent(t, { dataTransfer: dt, bubbles: true, cancelable: true }));
    },
  ];
  previas = new Set(document.querySelectorAll('[contenteditable="true"]'));
  for (const forma of formas) {
    const caja = cajaMensaje();
    if (!caja) return null;
    // WhatsApp pasa el borrador de la caja al comentario de la imagen: se vacía antes.
    if (caja.innerText.trim()) vaciar(caja);
    caja.focus();
    forma(caja);
    const comentario = await esperar(cajaComentario, 2200, 80);
    if (comentario) return comentario;
  }
  return null;
}
async function escribirEn(caja, texto) {
  for (let intento = 0; intento < 8; intento++) {
    if (quedoEscrito(caja, texto)) return true;
    if (caja.innerText.trim()) vaciar(caja);
    caja.focus();
    if (intento % 2 === 0) {
      const dt = new DataTransfer();
      dt.setData('text/plain', texto);
      caja.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
    } else {
      texto.split('\n').forEach((linea, i) => {
        if (i > 0) document.execCommand('insertLineBreak', false, null);
        if (linea) document.execCommand('insertText', false, linea);
      });
    }
    notificarEntrada(caja);
    await pausa(120);
  }
  return quedoEscrito(caja, texto);
}

// Malla (PDF): se prepara en el chat después de que el ejecutivo envía lo anterior (WhatsApp muestra
// un archivo a la vez). Queda con su vista previa: el ejecutivo presiona Enter para enviarla.
let tituloActual = '';
function prepararDocumento(documento) {
  if (!documento?.datos) return;
  const titulo = tituloActual;
  esperar(() => !cajaComentario() && cajaMensaje() && !cajaMensaje().innerText.trim() && cajaMensaje(), 300000, 400)
    .then(async (caja) => {
      // Solo en el mismo chat: si el ejecutivo se cambió de conversación, la malla no se pega.
      if (!caja || tituloChat() !== titulo) return;
      // La vista previa puede desaparecer antes de que WhatsApp termine de
      // registrar la ficha y el comentario. Esperar evita preparar la malla
      // encima del primer envío.
      await pausa(2500);
      if (tituloChat() !== titulo || cajaComentario() || !cajaMensaje() || cajaMensaje().innerText.trim()) return;
      await pegarImagen(documento);
    });
}

async function abrirChat({ telefono, texto, imagen, documento, yaAbierto }) {
  const numero = digitos(telefono);
  if (numero.length < 8) return { ok: false, motivo: 'Número no válido' };
  // Nunca se abre una segunda pestaña de WhatsApp: eso hace que diga "abierto en otra ventana".
  if (new RegExp(SEL.otraVentana, 'i').test(document.body.innerText.slice(0, 2000))) {
    return { ok: false, motivo: 'WhatsApp está abierto en otra ventana. En esta pestaña presiona "Usar aquí" y vuelve a enviar' };
  }
  if (!(await esperar(() => document.querySelector(SEL.lista), SEL.esperaCarga))) return { ok: false, motivo: 'WhatsApp Web aún no carga en su pestaña' };
  if (yaAbierto) {
    // La pestaña se abrió con el enlace de WhatsApp (web.whatsapp.com/send): la extensión ya confirmó el chat.
    if (!(await esperar(cajaMensaje, 15000, 250))) {
      return { ok: false, motivo: 'Ese número no aparece en WhatsApp (revisa que esté bien escrito)' };
    }
    await pausa(800);
  } else if (!esElChat(numero) && !(await porNuevoChat(numero)) && !(await porMetodoClaro(numero))) {
    // Como en Claro Go: si la búsqueda no calza, la misma pestaña abre el chat con el enlace de WhatsApp.
    return { ok: false, porEnlace: true };
  }
  await esperar(cajaMensaje, 4000, 50);
  tituloActual = tituloChat();
  if (imagen?.datos) {
    const comentario = await pegarImagen(imagen);
    if (comentario) {
      if (texto.length <= LIMITE_COMENTARIO && await escribirEn(comentario, texto)) {
        prepararDocumento(documento);
        return { ok: true, motivo: documento?.datos ? 'Imagen y mensaje listos: revísalos y presiona Enter. Luego aparece la malla (PDF): presiona Enter otra vez.' : 'Imagen y mensaje listos en el chat. Revísalos y presiona Enter para enviarlos.' };
      }
      // Texto largo: cuando el ejecutivo envía la imagen, el mensaje queda escrito en el chat.
      esperar(() => !cajaComentario() && cajaMensaje(), 180000, 300).then(async (caja) => { if (caja && await pegar(texto)) prepararDocumento(documento); });
      return { ok: true, motivo: 'Imagen lista en el chat: presiona Enter y el mensaje quedará escrito a continuación.' };
    }
  }
  const sinImagen = imagen?.datos ? ' (no se pudo adjuntar la imagen de la carrera)' : '';
  const escrito = await pegar(texto);
  if (escrito) prepararDocumento(documento);
  return escrito
    ? { ok: true, motivo: `Mensaje escrito en el chat${sinImagen}. Revísalo y presiona Enter${documento?.datos ? '; luego aparece la malla (PDF) para enviarla' : ' para enviarlo'}.` }
    : { ok: false, motivo: 'Se abrió el chat, pero WhatsApp no dejó escribir: pega con Ctrl+V' };
}

chrome.runtime.onMessage.addListener((m, _s, responder) => {
  if (m?.tipo === 'st-ping') { responder({ listo: true }); return false; }
  if (m?.tipo !== 'st-abrir-chat') return false;
  aplicarConfig(m.config);
  abrirChat(m).then(responder).catch((e) => responder({ ok: false, motivo: String(e?.message ?? e) }));
  return true;
});

// Compatibilidad reforzada para las variantes actuales de WhatsApp Web.
// Estas redefiniciones quedan al final para que el flujo use siempre la ruta
// corregida sin alterar la pestaña ni depender de clases internas.
SEL.nuevoChatIcono += ', [data-icon="new-chat-filled"]';
SEL.nuevoChatTexto += '|iniciar conversación|start new chat';

function cajaComentario() {
  const editores = [...document.querySelectorAll('[contenteditable="true"][role="textbox"], div[contenteditable="true"]')]
    .filter((el) => el.offsetParent !== null && !el.closest('#side') && !el.closest('#main header') && !el.closest('#main footer'));
  const porEtiqueta = editores.find((el) => {
    const etiqueta = `${el.getAttribute('aria-label') ?? ''} ${el.getAttribute('data-placeholder') ?? ''} ${el.getAttribute('title') ?? ''}`;
    return /comentario|comment|add a comment/i.test(etiqueta);
  });
  if (porEtiqueta) return porEtiqueta;
  return editores.find((el) => !previas.has(el) && el.closest('[role="dialog"], [data-testid*="media"], [data-testid*="preview"]')) ?? null;
}

async function pegarImagen(imagen) {
  const archivo = archivoDe(imagen);
  previas = new Set(document.querySelectorAll('[contenteditable="true"]'));
  const adjuntar = [...document.querySelectorAll('button, [role="button"]')].find((b) => {
    const texto = `${b.getAttribute('aria-label') ?? ''} ${b.getAttribute('title') ?? ''}`;
    return !b.closest('#side') && /adjuntar|attach|clip/i.test(texto);
  });
  if (adjuntar) clic(adjuntar);
  const entrada = await esperar(() => [...document.querySelectorAll('input[type="file"]')]
    .find((e) => e.offsetParent !== null || e.accept?.includes('image') || e.accept?.includes('*')), 1200, 80);
  if (entrada) {
    const dt = new DataTransfer();
    dt.items.add(archivo);
    try { Object.defineProperty(entrada, 'files', { configurable: true, value: dt.files }); } catch (_) {}
    entrada.dispatchEvent(new Event('input', { bubbles: true }));
    entrada.dispatchEvent(new Event('change', { bubbles: true }));
    const comentario = await esperar(cajaComentario, 5000, 100);
    if (comentario) return comentario;
  }
  const formas = [
    (el) => { const dt = new DataTransfer(); dt.items.add(archivo); el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); },
    (el) => { const dt = new DataTransfer(); dt.items.add(archivo); const zona = document.querySelector('#main') ?? el; for (const t of ['dragenter', 'dragover', 'drop']) zona.dispatchEvent(new DragEvent(t, { dataTransfer: dt, bubbles: true, cancelable: true })); },
  ];
  for (const forma of formas) {
    const caja = cajaMensaje();
    if (!caja) return null;
    if (caja.innerText.trim()) vaciar(caja);
    caja.focus();
    forma(caja);
    const comentario = await esperar(cajaComentario, 3000, 100);
    if (comentario) return comentario;
  }
  return null;
}
