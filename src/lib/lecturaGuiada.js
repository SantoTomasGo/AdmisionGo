// Lectura guiada (Eduardo, 24-12-2026): lee en voz alta frase por frase, resalta con un color suave la
// frase que se está leyendo y desplaza el texto para que siempre quede a la vista. Sirve para estudiar.
// Usa la voz en español del equipo (es-CL si existe). El resaltado usa CSS Custom Highlight
// (::highlight(lectura)); donde no existe, se marca el párrafo completo con la clase «leyendo».

const LEER = 'h1, h2, h3, p, li, blockquote';
const NOMBRE = 'lectura';

// Lo que se pronuncia (el texto en pantalla no cambia).
export const pronunciar = (t) => t
  .replace(/\$([\d.]+)/g, (_m, n) => `${n.replace(/\./g, '')} pesos`)
  .replace(/P\/C/g, 'plan de continuidad')
  .replace(/·/g, ', ')
  .replace(/→/g, ': ')
  .replace(/https?:\/\/\S+/g, '');

function voz() {
  const v = window.speechSynthesis.getVoices();
  return v.find((x) => /es[-_]CL/i.test(x.lang)) || v.find((x) => /es[-_](419|US|MX)/i.test(x.lang)) || v.find((x) => /^es/i.test(x.lang)) || null;
}

// Elementos legibles dentro de la raíz, en orden, sin botones ni tablas ni elementos anidados repetidos.
function elementos(raiz) {
  const todos = raiz.matches?.(LEER) ? [raiz] : [...raiz.querySelectorAll(LEER)];
  return todos.filter((el) => !el.closest('button, .adm-acc, table, nav, .no-leer') && !todos.some((o) => o !== el && o.contains(el)) && el.textContent.trim());
}

// Frases de un elemento con sus rangos en el texto (para resaltarlas).
function frases(el) {
  const nodos = []; let total = '';
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.parentElement?.closest('button, .adm-acc, a, s, .no-leer') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
  for (let n = w.nextNode(); n; n = w.nextNode()) { nodos.push({ n, ini: total.length }); total += n.data; }
  // Corta en . ! ? ; solo si después viene un espacio o el final (así «$111.000» no se parte).
  const out = [];
  let ini = 0;
  const cortar = (fin) => {
    const txt = total.slice(ini, fin);
    const a = ini + (txt.length - txt.trimStart().length); const b = ini + txt.trimEnd().length;
    if (b > a && /[\p{L}\p{N}]/u.test(total.slice(a, b))) out.push({ texto: total.slice(a, b), ini: a, fin: b });
    ini = fin;
  };
  // No corta en numeraciones («7. Las 38 carreras», «3.2 Admisión»).
  for (let i = 0; i < total.length; i++) if (/[.!?;·]/.test(total[i]) && (i + 1 === total.length || /\s/.test(total[i + 1])) && !/^\s*[\d.]+$/.test(total.slice(ini, i + 1))) cortar(i + 1);
  cortar(total.length);
  const punto = (pos) => { for (let i = nodos.length - 1; i >= 0; i--) if (pos >= nodos[i].ini) return [nodos[i].n, Math.min(pos - nodos[i].ini, nodos[i].n.data.length)]; return null; };
  return out.map((f) => {
    let rango = null;
    try { const a = punto(f.ini); const b = punto(f.fin); if (a && b) { rango = document.createRange(); rango.setStart(...a); rango.setEnd(...b); } } catch { rango = null; }
    return { ...f, rango };
  });
}

function marcar(el, rango) {
  document.querySelectorAll('.leyendo').forEach((x) => x !== el && x.classList.remove('leyendo'));
  el?.classList.add('leyendo');
  if (window.CSS?.highlights && window.Highlight) {
    if (rango) window.CSS.highlights.set(NOMBRE, new window.Highlight(rango)); else window.CSS.highlights.delete(NOMBRE);
  }
}

// Mantiene la frase a la vista (también dentro de columnas con scroll propio).
function seguir(el, rango) {
  const r = rango?.getBoundingClientRect?.() || el.getBoundingClientRect();
  let cont = el.parentElement;
  while (cont && cont !== document.body) { const s = getComputedStyle(cont); if (/(auto|scroll)/.test(s.overflowY) && cont.scrollHeight > cont.clientHeight) break; cont = cont.parentElement; }
  const caja = cont && cont !== document.body ? cont.getBoundingClientRect() : { top: 0, bottom: window.innerHeight, height: window.innerHeight };
  const arriba = caja.top + caja.height * 0.2; const abajo = caja.top + caja.height * 0.7;
  if (r.top >= arriba && r.bottom <= abajo) return;
  const delta = r.top - (caja.top + caja.height * 0.35);
  const suave = !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (cont && cont !== document.body) cont.scrollBy({ top: delta, behavior: suave ? 'smooth' : 'auto' });
  else window.scrollBy({ top: delta, behavior: suave ? 'smooth' : 'auto' });
}

// Estado de la lectura en curso (para la barra de control fija: pausa, seguir, frase anterior/siguiente, detener).
// Pausar = cortar y recordar la frase (pause() del navegador falla en Android); seguir = repetir esa frase.
let actual = null;
const oyentes = new Set();
export const estadoLectura = () => (actual ? { leyendo: true, pausado: actual.pausado, frase: actual.i + 1, total: actual.pasos.length } : { leyendo: false, pausado: false, frase: 0, total: 0 });
export function alCambiarLectura(fn) { oyentes.add(fn); return () => oyentes.delete(fn); }
const avisar = () => { const e = estadoLectura(); oyentes.forEach((fn) => { try { fn(e); } catch { /* nada */ } }); };

function decir(yo) {
  const p = yo.pasos[yo.i];
  if (!p) { const fin = yo.alTerminar; detenerLectura(); fin?.(); return; }
  marcar(p.el, p.rango);
  seguir(p.el, p.rango);
  const gen = ++yo.gen;
  const u = new SpeechSynthesisUtterance(pronunciar(p.texto));
  u.lang = 'es-CL'; if (yo.voz) u.voice = yo.voz; u.rate = yo.velocidad;
  const listo = () => { if (actual !== yo || yo.pausado || gen !== yo.gen) return; yo.i++; decir(yo); };
  u.onend = listo;
  u.onerror = (e) => { if (e.error !== 'interrupted' && e.error !== 'canceled') listo(); };
  window.speechSynthesis.speak(u);
  avisar();
}

export function detenerLectura() {
  actual = null;
  if (typeof window !== 'undefined' && window.speechSynthesis) window.speechSynthesis.cancel();
  if (typeof document !== 'undefined') { marcar(null, null); document.querySelectorAll('.leyendo').forEach((x) => x.classList.remove('leyendo')); }
  avisar();
}

// Lee la raíz (o lista de raíces) frase por frase. alTerminar se llama al final o al detener.
export function leerGuiado(raices, { velocidad = 1.05, alTerminar } = {}) {
  detenerLectura();
  if (!window.speechSynthesis) return;
  const lista = (Array.isArray(raices) ? raices : [raices]).filter(Boolean).flatMap(elementos);
  const pasos = lista.flatMap((el) => frases(el).map((f) => ({ el, ...f })));
  actual = { pasos, i: 0, gen: 0, pausado: false, velocidad, alTerminar, voz: voz() };
  decir(actual);
}

export function pausarLectura() { if (!actual || actual.pausado) return; actual.pausado = true; actual.gen++; window.speechSynthesis.cancel(); avisar(); }
export function seguirLectura() { if (!actual || !actual.pausado) return; actual.pausado = false; decir(actual); }
export function saltarFrase(n) { if (!actual) return; actual.i = Math.max(0, Math.min(actual.pasos.length - 1, actual.i + n)); actual.pausado = false; actual.gen++; window.speechSynthesis.cancel(); decir(actual); }
export function cambiarVelocidad(v) { if (actual) actual.velocidad = v; }
export const enPausa = () => Boolean(actual?.pausado);
