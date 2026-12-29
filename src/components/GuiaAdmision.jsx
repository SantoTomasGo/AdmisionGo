import { useEffect, useState } from 'react';
import { alCambiarLectura, cambiarVelocidad, detenerLectura, estadoLectura, leerGuiado, pausarLectura, saltarFrase, seguirLectura } from '../lib/lecturaGuiada.js';
import { descuentoCampana, fechaCorta, proximoTramo, tramoVigente } from '../lib/campana.js';
import { guiaParaCliente } from '../lib/guiaCliente.js';
import textoGuia from '../../docs/guia-admision-sede-online-2027.md?raw';
import { masculino } from '../lib/formato.js';

// Títulos y cargos siempre en masculino genérico en toda la plataforma (Eduardo, 25-12-2026): «Ingeniero en…».
// Escrita para el cliente (29-12-2026): sin MÍMIR, sin fuentes ni notas internas (lib/guiaCliente.js).
const ofertaHoy = (tramoVigente()?.mensaje_cliente || '').replace(/\*([^*]+)\*/g, '**$1**');
const texto = masculino(guiaParaCliente(textoGuia, { oferta: ofertaHoy }));

// Guía de Admisión Sede Online 2027: piezas comunes para la página #/admision y la columna de Atender.
// El contenido sale de docs/guia-admision-sede-online-2027.md (tupuedes.cl oficial + MÍMIR secundario),
// generado por scripts/guia-estudio.cjs. Aquí solo se muestra, se busca y se lee en voz alta.

// Divide el MD en secciones (##) y, dentro de cada una, en bloques (###).
function partir(md) {
  const secs = [];
  let s = null; let b = null;
  for (const l of md.split(/\r?\n/)) {
    if (l.startsWith('# ')) continue;
    if (l.startsWith('## ')) { s = { t: l.slice(3), intro: [], bloques: [] }; secs.push(s); b = null; continue; }
    if (!s) continue;
    if (l.startsWith('### ')) { b = { t: l.slice(4), lineas: [] }; s.bloques.push(b); continue; }
    (b ? b.lineas : s.intro).push(l);
  }
  return secs;
}

export const SECCIONES = partir(texto);
export const sinTildes = (x) => String(x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export const sinNumero = (t) => t.replace(/^\d+(\.\d+)*\.?\s+/, '');
const limpio = (x) => x.replace(/\*\*/g, '').replace(/^[->]\s*|^\d+\.\s*/, '');
const norm = (x) => sinTildes(x).replace(/[^a-z0-9/]+/g, ' ').trim();

export const seccion = (re) => SECCIONES.find((s) => re.test(s.t));
export const CARRERAS = seccion(/carreras online/i)?.bloques || [];

// Ficha de la guía para una carrera del catálogo: primero por el enlace de su ficha oficial (slug de
// tupuedes.cl), después por nombre sin tildes, tratando «Plan de Continuidad de Estudios» como «P/C».
// Nunca adivina entre P/C y la carrera regular.
const nombreGuia = (x) => norm(String(x || '').replace(/\s*[–-]\s*carrera online$/i, '').replace(/[–-]?\s*plan(es)? (de )?continuidad( de estudios?)?/i, ' P/C'));
export function fichaDe(carrera) {
  const c = typeof carrera === 'string' ? { nombre: carrera } : carrera || {};
  const slug = c.slug || String(c.id || '').split('/')[1];
  if (slug) {
    const porSlug = CARRERAS.find((b) => b.lineas.some((l) => l.startsWith('- Ficha oficial:') && l.replace(/\/$/, '').endsWith('/' + slug)));
    if (porSlug) return porSlug;
  }
  const n = nombreGuia(c.nombre);
  return n ? CARRERAS.find((b) => nombreGuia(sinNumero(b.t)) === n) || null : null;
}
// Fila de la matriz de convalidación/RAP (MÍMIR) para esa carrera.
export function matrizDe(nombre) {
  const s = seccion(/convalidaci/i);
  if (!s) return null;
  const cab = s.intro.find((l) => l.startsWith('| Carrera'));
  const fila = s.intro.find((l) => l.startsWith('|') && nombreGuia(l.split('|')[1]) === nombreGuia(nombre));
  return fila && cab ? [cab, '|---|', fila] : null;
}

function Linea({ l }) {
  return l.split(/(\*\*[^*]+\*\*|https:\/\/\S+)/g).map((p, i) => {
    if (p.startsWith('**')) return <b key={i}>{p.slice(2, -2)}</b>;
    if (p.startsWith('https://')) return <a key={i} href={p} target="_blank" rel="noreferrer">ver ficha oficial</a>;
    return p;
  });
}

// Convierte líneas MD simples (listas, tablas, citas, párrafos) en elementos.
export function Cuerpo({ lineas }) {
  const out = []; let lista = null; let tabla = [];
  const cerrarLista = () => {
    if (!lista) return;
    out.push(lista.tipo === 'ol' ? <ol key={out.length}>{lista.items}</ol> : <ul key={out.length}>{lista.items}</ul>);
    lista = null;
  };
  const cerrarTabla = () => {
    if (!tabla.length) return;
    const cel = (r) => r.split('|').slice(1, -1).map((c) => c.trim());
    const [h, , ...rows] = tabla;
    out.push(<div key={out.length} className="adm-tabla"><table><thead><tr>{cel(h).map((c, i) => <th key={i}>{c}</th>)}</tr></thead><tbody>{rows.map((r, i) => <tr key={i}>{cel(r).map((c, j) => <td key={j} className={c.startsWith('Sí') ? 'si' : c === 'No' ? 'no' : ''}>{c}</td>)}</tr>)}</tbody></table></div>);
    tabla = [];
  };
  for (const l of lineas) {
    if (l.startsWith('|')) { cerrarLista(); tabla.push(l); continue; }
    cerrarTabla();
    if (!l.trim()) { cerrarLista(); continue; }
    const li = l.match(/^- (.*)/); const ol = l.match(/^\d+\. (.*)/);
    if (li || ol) {
      const tipo = li ? 'ul' : 'ol';
      if (lista?.tipo !== tipo) { cerrarLista(); lista = { tipo, items: [] }; }
      lista.items.push(<li key={lista.items.length}><Linea l={(li || ol)[1]} /></li>);
      continue;
    }
    cerrarLista();
    if (l.startsWith('> ')) out.push(<blockquote key={out.length}><Linea l={l.slice(2)} /></blockquote>);
    else out.push(<p key={out.length}><Linea l={l} /></p>);
  }
  cerrarLista(); cerrarTabla();
  return out;
}

// Texto para copiar.
export const paraCopiar = (t, lineas) => [t, ...lineas.filter((l) => l.trim() && !l.startsWith('|') && !/^- Ficha oficial/.test(l)).map(limpio)].join('\n');

// Lectura guiada (lib/lecturaGuiada.js): frase por frase, resaltada y siguiendo el texto. Un bloque a la vez.
export function useVoz() {
  const [leyendo, setLeyendo] = useState('');
  const hay = typeof window !== 'undefined' && 'speechSynthesis' in window;
  useEffect(() => () => { if (hay) detenerLectura(); }, [hay]);
  // Si se detiene desde la barra fija, el botón del bloque vuelve a «Escuchar».
  useEffect(() => alCambiarLectura((e) => { if (!e.leyendo) setLeyendo(''); }), []);
  const parar = () => { if (hay) detenerLectura(); setLeyendo(''); };
  const oir = (id, elemento) => {
    if (!hay || !elemento) return;
    if (leyendo === id) { parar(); return; }
    leerGuiado(elemento, { velocidad: Number(localStorage.getItem('st-vel-lectura') || 1.05), alTerminar: () => setLeyendo((x) => (x === id ? '' : x)) });
    setLeyendo(id); // después de leerGuiado: su detención previa avisa «sin lectura» y limpiaría este id
  };
  return { hay, leyendo, oir, parar };
}

// Botones Copiar / Escuchar de un bloque. Escuchar lee el bloque (o la sección) donde está el botón.
export function useAcciones() {
  const voz = useVoz();
  const [copiado, setCopiado] = useState('');
  const copiar = (id, t, lineas) => {
    navigator.clipboard?.writeText(paraCopiar(t, lineas)).then(() => { setCopiado(id); setTimeout(() => setCopiado(''), 1500); }).catch(() => {});
  };
  const acciones = (id, t, lineas, copia) => (
    <span className="adm-acc">
      {copia && <button type="button" className="adm-b" onClick={() => copiar(id, t, lineas)}>{copiado === id ? '✓ Copiado' : 'Copiar'}</button>}
      {voz.hay && <button type="button" className={`adm-b oir ${voz.leyendo === id ? 'on' : ''}`} onClick={(e) => voz.oir(id, e.currentTarget.closest('.adm-bloque, .pg-bloque, .adm-s, .mv-card'))}>{voz.leyendo === id ? '⏹ Detener' : '▶ Escuchar'}</button>}
    </span>
  );
  return { acciones, voz };
}

// ---------- Buscador tolerante ----------
// Acepta comodines (* = cualquier cosa, ? = una letra), faltas de ortografía (1 a 2 letras distintas
// según el largo de la palabra), sin tildes ni mayúsculas, y sinónimos por tema.
const SINONIMOS = [
  ['precio', 'valor', 'arancel', 'cuota', 'mensualidad', 'plata', 'costo', 'cobro', 'pagar', 'pago'],
  ['beca', 'beneficio', 'descuento', 'convenio', 'rebaja', 'becode'],
  ['credito', 'cae', 'fuas', 'financiamiento', 'gratuidad'],
  ['extranjero', 'extranjera', 'extranjeros', 'pais', 'convenio andres bello', 'apostilla', 'relaciones exteriores'],
  ['titulo', 'titulado', 'titulada', 'tecnico', 'continuidad', 'p/c', 'plan de continuidad', 'antiguedad'],
  ['requisito', 'requisitos', 'documento', 'documentos', 'papeles', 'licencia', 'concentracion', 'cedula', 'carnet'],
  ['convalidar', 'convalidacion', 'homologacion', 'homologar', 'rap', 'reconocimiento', 'curso superior'],
  ['practica', 'practicas', 'terreno', 'experiencia laboral'],
  ['clases', 'horario', 'asincronico', 'sincronico', 'canvas', 'teams', 'bimestre', 'modalidad', 'online'],
  ['sueldo', 'ingreso', 'empleabilidad', 'trabajo', 'campo laboral', 'mercado laboral'],
  ['menor', 'apoderado', 'edad'],
  ['inhabilidad', 'antecedentes', 'registro civil', 'menores'],
  ['acreditacion', 'acreditada', 'excelencia', 'cna'],
  ['inicio', 'fecha', 'marzo', 'comienzo', 'empiezan'],
  ['paes', 'puntaje', 'prueba', 'psu'],
];

function distancia(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]; let min = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (cur[j] < min) min = cur[j];
    }
    if (min > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}
const tolerancia = (n) => (n <= 3 ? 0 : n <= 5 ? 1 : 2);
const palabrasDe = (() => { const memo = new Map(); return (t) => { let p = memo.get(t); if (!p) { p = [...new Set(t.split(/[^a-z0-9/]+/).filter((w) => w.length > 1))]; memo.set(t, p); } return p; }; })();

// Puntaje de un término en un texto ya normalizado (0 = no aparece).
function puntajeTermino(term, txt) {
  if (/[*?]/.test(term)) {
    const re = new RegExp(term.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[a-z0-9/]*').replace(/\?/g, '[a-z0-9]'));
    return re.test(txt) ? 3 : 0;
  }
  if (txt.includes(term)) return 4;
  const max = tolerancia(term.length);
  if (max) for (const w of palabrasDe(txt)) {
    if (distancia(term, w, max) <= max) return 2;
    if (w.length > term.length && distancia(term, w.slice(0, term.length), max) <= max) return 1.5;
  }
  const grupo = SINONIMOS.find((g) => g.some((s) => s === term || (term.length > 4 && distancia(term, s, tolerancia(s.length)) <= tolerancia(s.length))));
  if (grupo && grupo.some((s) => s !== term && txt.includes(s))) return 1;
  return 0;
}

// Puntaje de una búsqueda completa: todos los términos deben aparecer (exactos, parecidos o por tema).
export function buscar(q, ...textos) {
  const terms = sinTildes(q).split(/\s+/).map((t) => t.replace(/[^a-z0-9*?/]/g, '')).filter(Boolean);
  if (!terms.length) return 1;
  const txt = sinTildes(textos.flat().join(' ')).replace(/\*\*/g, '');
  let total = 0;
  for (const t of terms) { const p = puntajeTermino(t, txt); if (!p) return 0; total += p; }
  return total;
}

// ---------- Valores con descuento (Eduardo, 25-12-2026) ----------
// La guía trae los valores 2027 SIN descuento (MÍMIR). Aquí se aplica un % al arancel para conversar con el
// cliente en paralelo a «Enviar». Sugerido = descuento de campaña vigente del correo de Admisión
// (data/catalogo/descuentos-campana-*.json) si la carrera está en la lista; siempre se puede cambiar.
// La matrícula no se descuenta. No reemplaza al cotizador.
export function valoresDe(ficha) {
  const l = ficha?.lineas.find((x) => /Valores 2027/.test(x));
  if (!l) return null;
  const num = (re) => Number((l.match(re)?.[1] || '').replace(/\./g, '')) || 0;
  const v = { matricula: num(/matrícula \$([\d.]+)/), arancel: num(/arancel anual \$([\d.]+)/), cuotas: num(/(\d+) cuotas/) || 11 };
  return v.arancel ? v : null;
}
const pesosCL = (n) => `$${Math.round(n).toLocaleString('es-CL')}`;
const OPCIONES_DESC = [0, 5, 10, 15, 20, 25, 30, 35, 40];
const CLAVE_DESC = 'st-desc-guia';

export function CalculoDescuento({ ficha, nombre }) {
  const v = valoresDe(ficha);
  const n = nombre || (ficha ? sinNumero(ficha.t) : '');
  const camp = descuentoCampana(n);
  // Campaña 35% (29-12-2026): la cotización queda en 0% (así se pasa en sistema); el 35% se ofrece aparte.
  const sugerido = camp?.interno ? 0 : camp?.porcentaje || 0;
  const [elegido, setElegido] = useState(() => { const g = sessionStorage.getItem(CLAVE_DESC); return g === null ? null : Number(g); });
  // El % elegido vale para todas las carreras de la pantalla (y se mantiene mientras la pestaña esté abierta).
  useEffect(() => { const f = (e) => setElegido(e.detail); window.addEventListener('st-desc', f); return () => window.removeEventListener('st-desc', f); }, []);
  if (!v) return null;
  const pct = elegido ?? sugerido;
  const arancel = v.arancel * (1 - pct / 100);
  const cambiar = (x) => { sessionStorage.setItem(CLAVE_DESC, String(x)); window.dispatchEvent(new CustomEvent('st-desc', { detail: x })); };
  const volver = () => { sessionStorage.removeItem(CLAVE_DESC); window.dispatchEvent(new CustomEvent('st-desc', { detail: null })); };
  const proximo = proximoTramo();
  const opciones = [...new Set([...OPCIONES_DESC, sugerido, pct])].sort((a, b) => a - b);
  return (
    <div className="adm-desc">
      <div className="adm-desc-fila">
        <label>Descuento
          <select value={pct} onChange={(e) => cambiar(Number(e.target.value))}>
            {opciones.map((x) => <option key={x} value={x}>{x}%{x === sugerido && sugerido ? ' (sugerido)' : ''}</option>)}
          </select>
        </label>
        {elegido !== null && elegido !== sugerido && <button type="button" className="adm-b" onClick={volver}>Volver al sugerido</button>}
      </div>
      <div className="adm-desc-cifras">
        <div><span>Matrícula</span><b>{pesosCL(v.matricula)}</b></div>
        <div><span>{pct ? `Arancel con ${pct}%` : 'Arancel anual'}</span><b>{pesosCL(arancel)}</b>{pct > 0 && <s>{pesosCL(v.arancel)}</s>}</div>
        <div><span>{v.cuotas} cuotas de</span><b>{pesosCL(arancel / v.cuotas)}</b></div>
      </div>
      <p className="adm-desc-frase">{pct
        ? `Con ${pct}% de descuento, el arancel anual queda en ${pesosCL(arancel)}, en ${v.cuotas} cuotas de ${pesosCL(arancel / v.cuotas)}. La matrícula es ${pesosCL(v.matricula)}.`
        : `Sin descuento, el arancel anual es ${pesosCL(v.arancel)}, en ${v.cuotas} cuotas de ${pesosCL(v.arancel / v.cuotas)}. La matrícula es ${pesosCL(v.matricula)}.`}</p>
      <small className="adm-desc-fuente">
        {camp ? `Campaña ${camp.porcentaje}% del ${fechaCorta(camp.desde)} al ${fechaCorta(camp.hasta)} ${camp.condicion}${camp.interno ? ` ${camp.interno} La oferta va aparte en el mensaje al cliente.` : ''}` : 'Esta carrera no está en la lista de la campaña vigente: sin descuento sugerido.'}
        {proximo ? ` Próximo tramo: ${proximo.porcentaje}% desde el ${fechaCorta(proximo.desde)}.` : ''} Valores 2027 sin descuento; confirma con el cotizador antes de enviar la propuesta.
      </small>
    </div>
  );
}

// ---------- Barra fija de lectura (Eduardo, 25-12-2026) ----------
// Mientras se escucha la guía, los controles quedan siempre a la mano (abajo), sin volver al inicio de la sección.
export function ControlLectura() {
  const [e, setE] = useState(estadoLectura);
  const [vel, setVel] = useState(() => Number(localStorage.getItem('st-vel-lectura') || 1.05));
  useEffect(() => alCambiarLectura(setE), []);
  if (!e.leyendo) return null;
  const velocidad = (x) => { setVel(x); localStorage.setItem('st-vel-lectura', String(x)); cambiarVelocidad(x); };
  return (
    <div className="ctl-lectura no-leer" role="region" aria-label="Controles de la lectura">
      <button type="button" onClick={() => saltarFrase(-1)} aria-label="Frase anterior">⏮</button>
      {e.pausado
        ? <button type="button" className="pri" onClick={seguirLectura} aria-label="Seguir">▶</button>
        : <button type="button" className="pri" onClick={pausarLectura} aria-label="Pausa">⏸</button>}
      <button type="button" onClick={() => saltarFrase(1)} aria-label="Frase siguiente">⏭</button>
      <button type="button" onClick={detenerLectura} aria-label="Detener">⏹</button>
      <select value={vel} onChange={(x) => velocidad(Number(x.target.value))} aria-label="Velocidad">
        <option value={0.85}>Lento</option><option value={1.05}>Normal</option><option value={1.25}>Rápido</option><option value={1.45}>Muy rápido</option>
      </select>
      <span>{e.frase}/{e.total}</span>
    </div>
  );
}
