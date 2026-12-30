/* global __VERSION_WEB__ */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { conectar, conectadoAntes, leer, tieneToken } from './drive.js';
import { locales, registrar, sincronizar } from './registros.js';
import { NOMBRE_ORDEN, pedir, pedidas } from './ordenes.js';
import ConfigMasivo from './ConfigMasivo.jsx';
import { Masivos, Pendientes, Seguimiento } from './Masivos.jsx';
import { catalogo, plantillas as plApi } from '../lib/datos.js';
import { generar, ordenarPlantillas } from '../lib/mensajes.js';
import { esOnline } from '../lib/carreras.js';
import { compartirEnCelular } from '../lib/whatsapp.js';
import { copiarTexto } from '../lib/portapapeles.js';
import { generoPostulante } from '../lib/nombres.js';
import { ETAPA, TIPIFICACIONES, TIPIFICACION, enDias, notaTipificacion } from '../lib/seguimiento.js';
import { fechaHora, busquedaTelefono, coincideTelefono } from '../lib/formato.js';
import { ETIQUETAS, etiqueta } from '../lib/etiquetas.js';
import Conversacion, { esPropio } from '../components/Conversacion.jsx';
import { descuentoCampana } from '../lib/campana.js';
import { CalculoDescuento, ControlLectura, Cuerpo, buscar, fichaDe, sinNumero, useAcciones } from '../components/GuiaAdmision.jsx';
import Admision from '../pages/Admision.jsx';

// AdmisionGo Móvil (Eduardo, 24-12-2026): versión paralela para el celular. No reemplaza ni cambia la de
// escritorio. Datos centralizados en el Drive privado del ejecutivo: el PC (extensión) sube clientes,
// historial y monitoreo; el celular registra gestiones y el PC las anota en AdmisionGo.
// En el celular nada se envía solo: WhatsApp se abre con «Compartir» y el ejecutivo elige el contacto.

const vistasOrdenes = new Set();
const nueve = (t) => String(t || '').replace(/\D/g, '').slice(-9);
const hace = (t) => { const m = Math.round((Date.now() - new Date(t).getTime()) / 60000); return m < 1 ? 'recién' : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : `hace ${Math.round(m / 1440)} días`; };
const CANAL = { whatsapp: 'WhatsApp', outlook: 'Correo', llamada: 'Llamada', nota: 'Nota', sistema: 'Registro', otro: 'Otro' };
const PESTANAS = [['hoy', 'Hoy', '📊'], ['mensajes', 'Mensajes', '🔔'], ['clientes', 'Clientes', '👥'], ['atender', 'Atender', '💬'], ['guia', 'Guía', '📘']];
// Cliente por teléfono desde la copia del PC; si no está, una ficha mínima con lo que se sabe.
const clienteDe = (datos, a) => (datos?.clientes || []).find((c) => nueve(c.telefono) && nueve(c.telefono) === nueve(a.telefono)) || { id: `t${nueve(a.telefono)}`, nombre: a.nombre || '', telefono: a.telefono, email: a.email || '', carrera: a.carrera || '', hist: [] };
const esHoy = (f) => f && new Date(f).toDateString() === new Date().toDateString();

function Tel({ t }) {
  const d = nueve(t);
  return d.length === 9 ? <a className="mv-tel" href={`tel:+56${d}`}>📞 +56 {d}</a> : null;
}

// ---------- Control del PC de la oficina (órdenes por Drive; la extensión las ejecuta cada minuto) ----------
// Bitácora de sincronización y órdenes (visible en «Hoy»): inicio, término y resultado de cada paso, con hora.
const BITACORA = 'mv-bitacora';
const leerBitacora = () => { try { return JSON.parse(localStorage.getItem(BITACORA) || '[]'); } catch { return []; } };
function anotar(texto, tipo = '') {
  const l = [...leerBitacora(), { t: Date.now(), texto, tipo }].slice(-80);
  localStorage.setItem(BITACORA, JSON.stringify(l));
  window.dispatchEvent(new Event('mv-bitacora'));
}
function useBitacora() {
  const [l, setL] = useState(leerBitacora);
  useEffect(() => { const f = () => setL(leerBitacora()); window.addEventListener('mv-bitacora', f); return () => window.removeEventListener('mv-bitacora', f); }, []);
  return l;
}
// Copiar el registro como texto (Eduardo, 25-12-2026): para pegarlo en el chat sin mandar capturas.
function textoBitacora(l) {
  const lineas = [];
  for (const e of l) { const t = `${fechaHora(e.t)} · ${e.tipo === 'error' ? '⚠ ' : ''}${e.texto}`; if (lineas.at(-1)?.texto === e.texto) lineas.at(-1).n++; else lineas.push({ t, texto: e.texto, n: 1 }); }
  return `AdmisionGo Móvil · registro copiado ${fechaHora(Date.now())}\n` + lineas.map((x) => x.t + (x.n > 1 ? ` (×${x.n})` : '')).join('\n');
}
function Bitacora() {
  const l = useBitacora();
  const [copiado, setCopiado] = useState('');
  if (!l.length) return null;
  const copiar = async () => {
    const t = textoBitacora(l);
    try { await navigator.clipboard.writeText(t); setCopiado('Copiado: pégalo en el chat'); }
    catch { const x = document.createElement('textarea'); x.value = t; document.body.append(x); x.select(); document.execCommand('copy'); x.remove(); setCopiado('Copiado: pégalo en el chat'); }
    setTimeout(() => setCopiado(''), 4000);
  };
  return (
    <div className="mv-card"><details open><summary><b>Registro de sincronización y órdenes</b></summary>
      <div className="mv-botones"><button className="mv-b mv-mini" onClick={copiar}>📋 Copiar registro</button>{copiado && <span className="mv-suave">{copiado}</span>}</div>
      <ul className="mv-lista">{[...l].reverse().slice(0, 25).map((e, i) => <li key={i} className={e.tipo}>{e.texto}<small>{fechaHora(e.t)}</small></li>)}</ul>
    </details></div>
  );
}

function useOrden(recargar) {
  const [aviso, setAviso] = useState('');
  const orden = async (accion, datos = {}, confirmar = '', silencioso = false) => {
    if (confirmar && !window.confirm(confirmar)) return;
    const nombre = `${NOMBRE_ORDEN[accion] || accion}${datos.nombre ? ` · ${datos.nombre}` : ''}`;
    try {
      anotar(`Enviando orden «${nombre}» al Drive…`);
      await pedir(accion, datos);
      anotar(`Orden «${nombre}» lista en el Drive: el PC la toma en menos de 1 minuto`, 'ok');
      if (!silencioso) setAviso(`«${nombre}» enviada al PC. La ejecuta en menos de 1 minuto; reviso el resultado cada 30 s.`);
      // Revisa el resultado cada 30 s durante 4 minutos (sin que tengas que presionar nada).
      for (let i = 1; i <= 8; i++) setTimeout(recargar, i * 30000);
    } catch (e) { anotar(`No se pudo enviar «${nombre}»: ${e.message}`, 'error'); setAviso(`No se pudo enviar la orden: ${e.message}`); }
  };
  return { orden, aviso, setAviso };
}

function textoConfig(m) {
  const c = m?.config; if (!c) return '';
  const a = c.alto || {};
  const alto = a.modo === 'leads' ? `alto a los ${a.leads} leads` : a.modo === 'horas' ? `alto en ${a.horas} h` : a.modo === 'hora' ? `alto a las ${a.hora}` : 'sin alto';
  const g = [c.gWeb && (c.wspCola ? 'WhatsApp Web en cola' : 'WhatsApp Web'), c.gCrm && 'WhatsApp CRM', c.gCorreo && 'correo', 'tipificar'].filter(Boolean).join(' + ');
  const van = (m.leads || []).filter((l) => l.va).length;
  return `${g} · ${alto} · irá a ${van} de esta página${c.gWeb ? ` · plantilla «${m.mensajes?.whatsapp?.plantilla || 'recordada'}»` : ''}`;
}

function Control({ res, orden, aviso }) {
  const resultados = [...(res?.ordenes || [])].reverse();
  const hechas = new Set(resultados.map((r) => r.id));
  const esperando = pedidas().filter((p) => !hechas.has(p.id) && Date.now() - new Date(p.fecha).getTime() < 30 * 60000);
  return (
    <div className="mv-card mv-control">
      <h2>Órdenes al PC de la oficina</h2>
      {res?.masivo?.config && <p className="mv-config"><b>Configuración guardada en el PC:</b> {textoConfig(res.masivo)}</p>}
      <p className="mv-suave">El PC debe estar prendido con Edge, el CRM y WhatsApp Web abiertos. Rigen las mismas protecciones: tope diario, ritmo humano, bajas y alto ante avisos.</p>
      <div className="mv-botones">
        <button className="mv-b sec" onClick={() => orden('bandejas-leer')}>📥 Leer bandejas</button>
        <button className="mv-b sec" onClick={() => orden('resumen')}>↻ Actualizar resumen</button>
      </div>
      {aviso && <p className="mv-ok">{aviso}</p>}
      {(esperando.length > 0 || resultados.length > 0) && <ul className="mv-lista">
        {esperando.map((p) => <li key={p.id}>⏳ {NOMBRE_ORDEN[p.accion] || p.accion}{p.nombre ? ` · ${p.nombre}` : ''}<small>pedida {fechaHora(p.fecha)} · esperando al PC</small></li>)}
        {resultados.slice(0, 8).map((r) => <li key={r.id}>{r.ok ? '✅' : '⚠️'} {NOMBRE_ORDEN[r.accion] || r.accion}{r.nombre ? ` · ${r.nombre}` : ''}<small>{r.msg} · {fechaHora(r.t)}</small></li>)}
      </ul>}
    </div>
  );
}

// ---------- Barrido general automático y registro por tramos ----------
function BarridoGeneral({ res, orden }) {
  const a = res?.barridoAuto || {};
  const tramos = (res?.tramos || []).filter((t) => t.pendientes);
  return (
    <div className="mv-card">
      <h2>🔄 Barrido general (CRM + WhatsApp Web)</h2>
      <p className="mv-suave">{a.activo ? `Activo: cada ${a.cadaMin || 60} min, de 8:00 a 22:00, en segundo plano y solo leyendo.` : 'Apagado. Al activarlo, el PC revisa solo WhatsApp Web, el CRM y las bandejas, y todo llega a AdmisionGo y al celular.'}{a.ultimo ? ` Último: ${fechaHora(a.ultimo)}.` : ''}</p>
      <div className="mv-seg">{[0, 30, 60, 120].map((m) => <button key={m} className={(m === 0 ? !a.activo : a.activo && Number(a.cadaMin || 60) === m) ? 'on' : ''} onClick={() => orden('barrido-auto', m === 0 ? { activo: false } : { activo: true, cadaMin: m })}>{m === 0 ? 'Apagado' : `${m} min`}</button>)}</div>
      <button className="mv-b sec" onClick={() => orden('barrido-general', {})}>🔎 Barrer todo ahora</button>
      <p className="mv-suave">Registro en el CRM por tramos (mañana · tarde · noche): lo primero con cada cliente se tipifica al tiro; el resto de la conversación queda como una nota-resumen cuando se calma 15 min.{tramos.length ? '' : ' Nada pendiente.'}</p>
      {tramos.length > 0 && <ul className="mv-lista">{tramos.map((t, i) => <li key={i}><b>{t.nombre || t.telefono}</b><small>{t.pendientes} mensaje(s) por resumir en el CRM · tramo {String(t.tramo).split('|')[1]} · último {fechaHora(t.ultimo)}</small></li>)}</ul>}
    </div>
  );
}

// ---------- Conversaciones de WhatsApp Web leídas por el barrido del PC ----------
function Chips({ ids = [] }) {
  if (!ids.length) return null;
  return <span className="mv-etiquetas">{ids.map((id) => { const e = etiqueta(id); return <i key={id} style={{ background: e.color }}>{e.nombre}</i>; })}</span>;
}
function Conversaciones({ res, datos, orden, abrir }) {
  const [filtro, setFiltro] = useState('por-responder');
  const conv = res?.conversaciones || [];
  const b = res?.barrido;
  const cuenta = Object.fromEntries(Object.keys(ETIQUETAS).map((id) => [id, conv.filter((c) => c.etiquetas?.includes(id)).length]));
  const lista = filtro === 'todas' ? conv : conv.filter((c) => c.etiquetas?.includes(filtro));
  return (
    <div className="mv-card">
      <h2>💬 Conversaciones de WhatsApp Web · {conv.length}</h2>
      <p className="mv-suave">{b ? `Barrido ${b.estado === 'leyendo' ? `en curso: ${b.leidos} leídas` : b.estado} · ${hace(b.fecha)}${b.motivo ? ` · ${b.motivo}` : ''}` : 'Aún no hay barrido. El PC revisa solo cada 45 min los chats que cambiaron.'}</p>
      <div className="mv-fila">
        <button className="mv-b sec" onClick={() => window.confirm('El PC abrirá chat por chat en WhatsApp Web desde el 14-12-2026, solo leyendo, y pondrá etiquetas aquí y en WhatsApp Business. Abrir un chat lo marca como leído. ¿Empezar?') && orden('barrido', { desde: '2026-12-14', completo: true })}>🔎 Barrido completo</button>
        <button className="mv-b sec" onClick={() => orden('barrido', { completo: false, max: 80 })}>↻ Solo lo nuevo</button>
      </div>
      <div className="mv-chips">
        <button className={filtro === 'todas' ? 'on' : ''} onClick={() => setFiltro('todas')}>Todas ({conv.length})</button>
        {Object.entries(ETIQUETAS).filter(([id]) => cuenta[id]).map(([id, e]) => <button key={id} className={filtro === id ? 'on' : ''} style={filtro === id ? { background: e.color, borderColor: e.color } : { borderColor: e.color, color: e.color }} onClick={() => setFiltro(id)}>{e.nombre} ({cuenta[id]})</button>)}
      </div>
      <ul className="mv-lista">{lista.slice(0, 120).map((c, i) => (
        <li key={i}><button className="mv-link" onClick={() => abrir(clienteDe(datos, c))}><b>{clienteDe(datos, c).nombre || c.nombre || c.telefono}</b> ›</button> {c.telefono && <Tel t={c.telefono} />}
          <Chips ids={c.etiquetas} />
          {(c.ultimoIn || c.ultimo?.dir === 'out') && <div className="cv-mini wsp">{c.ultimoIn && <span className="cv-burbuja in">{c.ultimoIn}</span>}{c.ultimo?.dir === 'out' && <span className="cv-burbuja out">{c.ultimo.texto}</span>}</div>}
          <small>{c.hora ? `Último mensaje: ${c.hora} · ` : ''}leída {hace(c.fecha)}</small>
        </li>
      ))}{!lista.length && <li className="mv-suave">Nada en este filtro.</li>}</ul>
    </div>
  );
}

// ---------- Avisos de clientes que escribieron (Eduardo, 25-12-2026) ----------
// Arriba en todas las pestañas: quién escribió por el WhatsApp interno del CRM (revisión completa) o por las
// bandejas Outbound/Meta, con «Responder» (lo envía el PC por el chat del CRM, espejo del CRM) y «Visto».
const VISTOS = 'mv-avisos-vistos';
const claveAviso = (a) => `${String(a.telefono || '').replace(/\D/g, '').slice(-9)}|${String(a.texto || '').slice(0, 40)}`;
function avisosDe(res, datos) {
  const out = new Map();
  for (const l of res?.respuestasWsp?.leads || []) out.set(claveAviso(l), { ...l, nombre: l.nombre || '', hace: l.hora ? `a las ${l.hora}` : '', origen: 'WhatsApp Web', via: 'wsp' });
  for (const l of res?.respuestas?.leads || []) if (!l.respondido && !out.has(claveAviso(l))) out.set(claveAviso(l), { ...l, origen: 'WhatsApp interno del CRM', via: 'crm' });
  for (const [origen, b] of Object.entries(res?.bandejas || {})) {
    for (const l of b.leads || []) {
      if (l.baja || !l.ultimo || l.ultimo.dir === 'out') continue;
      const a = { nombre: l.nombre, telefono: l.telefono, carrera: l.carrera, texto: l.ultimo.texto, hace: l.ultimo.hace, origen: `bandeja ${origen === 'meta' ? 'Meta' : 'Outbound'}`, via: 'crm' };
      if (!out.has(claveAviso(a))) out.set(claveAviso(a), a);
    }
  }
  const info = new Map();
  for (const c of [...(datos?.clientes || []), ...(res?.respuestas?.leads || []), ...Object.values(res?.bandejas || {}).flatMap((b) => b.leads || [])]) {
    const t = nueve(c.telefono); if (t && !info.has(t)) info.set(t, c);
  }
  // Si el «mensaje del cliente» es en realidad uno tuyo (vista previa del chat), no es aviso.
  return [...out.values()].map((a) => { const c = info.get(nueve(a.telefono)); return c ? { ...a, nombre: a.nombre || c.nombre || '', carrera: a.carrera || c.carrera || '', email: a.email || c.email || '' } : a; })
    .filter((a) => { const c = (datos?.clientes || []).find((x) => nueve(x.telefono) && nueve(x.telefono) === nueve(a.telefono)); return !c || !esPropio(a.texto, (c.hist || []).filter((h) => !/cliente escribi/i.test(h.a || '')).map((h) => h.t)); });
}
function Mensajes({ res, orden, datos, atender, abrir }) {
  const [vistos, setVistos] = useState(() => { try { return JSON.parse(localStorage.getItem(VISTOS) || '{}'); } catch { return {}; } });
  const abierto = true;
  const setAbierto = () => {};
  const [verTodos, setVerTodos] = useState(false);
  const [resp, setResp] = useState({});
  const todos = avisosDe(res, datos);
  const nuevos = todos.filter((a) => !vistos[claveAviso(a)]);
  const marcar = (a) => { const v = { ...vistos, [claveAviso(a)]: Date.now() }; setVistos(v); localStorage.setItem(VISTOS, JSON.stringify(v)); };
  // Aviso del teléfono (si diste permiso) cuando llega algo nuevo.
  useEffect(() => {
    const ya = Number(sessionStorage.getItem('mv-avisos-n') || 0);
    if (nuevos.length > ya && 'Notification' in window && Notification.permission === 'granted') {
      try { new Notification('AdmisionGo: te escribieron', { body: nuevos.slice(0, 3).map((a) => `${a.nombre || a.telefono}: ${a.texto}`).join('\n').slice(0, 180), icon: '../logos/admisiongo-icono.png' }); } catch { /* sin aviso */ }
    }
    sessionStorage.setItem('mv-avisos-n', String(nuevos.length));
  }, [nuevos.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const rev = res?.revision;
  if (!todos.length && !(rev && rev.estado === 'revisando')) return <div className="mv-card"><h2>🔔 Mensajes</h2><p className="mv-suave">Ningún cliente te ha escrito todavía. Aquí aparecen los mensajes de WhatsApp Web, del WhatsApp del CRM y de las bandejas.</p></div>;
  return (
    <div className="mv-card">
      <h2>🔔 Mensajes de clientes</h2>
      <p className="mv-suave">{nuevos.length ? `${nuevos.length} sin revisar` : 'Todo revisado'} · {todos.length} en total{rev?.estado === 'revisando' ? ` · revisando el CRM ${rev.revisados || 0}/${rev.total || 0}` : ''}</p>
      <div className="mv-seg"><button className={!verTodos ? 'on' : ''} onClick={() => setVerTodos(false)}>Sin revisar ({nuevos.length})</button><button className={verTodos ? 'on' : ''} onClick={() => setVerTodos(true)}>Todos ({todos.length})</button></div>
      {abierto && <ul className="mv-lista">
        {'Notification' in window && Notification.permission === 'default' && <li><button className="mv-mini" onClick={() => Notification.requestPermission().then(() => setAbierto(true))}>Activar avisos del teléfono</button></li>}
        {(verTodos ? todos : nuevos).map((a) => {
          const k = claveAviso(a); const r = resp[k];
          return (
            <li key={k} className={vistos[k] ? '' : 'nuevo'}><button className="mv-link" onClick={() => abrir(clienteDe(datos, a))}><b>{a.nombre || a.telefono}</b> ›</button> <Tel t={a.telefono} /><small>{a.origen}{a.carrera ? ` · ${a.carrera}` : ''}{a.hace ? ` · ${a.hace}` : ''}</small>
              <div className={`cv-mini ${a.via === 'wsp' ? 'wsp' : 'wspcrm'}`}><span className="cv-burbuja in">{a.texto}</span></div>
              {r != null ? <>
                <textarea className="mv-resp" rows={3} value={r} onChange={(e) => setResp({ ...resp, [k]: e.target.value })} placeholder="Escribe tu respuesta…" />
                <div className="mv-botones"><button className="mv-b mv-mini" disabled={!r.trim()} onClick={async () => { if (!window.confirm(`¿Enviar esta respuesta a ${a.nombre || a.telefono} por ${a.via === 'wsp' ? 'tu WhatsApp Web' : 'el WhatsApp del CRM'} desde el PC?\n\n${r.trim()}`)) return; await orden(a.via === 'wsp' ? 'responder-wsp' : 'responder-crm', { telefono: a.telefono, nombre: a.nombre, texto: r.trim() }); marcar(a); setResp({ ...resp, [k]: undefined }); }}>📤 Enviar desde el PC</button>
                  <button className="mv-b mv-mini sec" onClick={() => setResp({ ...resp, [k]: undefined })}>Cancelar</button></div>
              </> : <div className="mv-botones">
                <button className="mv-b mv-mini" onClick={() => setResp({ ...resp, [k]: '' })}>💬 Responder</button>
                <button className="mv-b mv-mini sec" onClick={() => { atender({ nombre: a.nombre || '', telefono: a.telefono, email: a.email || '', carrera: a.carrera || '', cotizar: true }); }}>🧾 Enviar cotización</button>
                <button className="mv-b mv-mini sec" onClick={() => abrir(clienteDe(datos, a))}>📋 Ver ficha</button>
                {!vistos[k] && <button className="mv-b mv-mini sec" onClick={() => marcar(a)}>✓ Visto</button>}
              </div>}
            </li>
          );
        })}
        {!verTodos && !nuevos.length && <li className="mv-suave">No hay mensajes sin revisar. Toca «Todos» para ver los anteriores.</li>}
      </ul>}
    </div>
  );
}
// Cantidad sin revisar (para el número en la pestaña y en Hoy).
function sinRevisar(res, datos) { let v = {}; try { v = JSON.parse(localStorage.getItem(VISTOS) || '{}'); } catch { /* nada */ } return avisosDe(res, datos).filter((a) => !v[claveAviso(a)]).length; }

function Revision({ res, orden }) {
  const [desde, setDesde] = useState(() => localStorage.getItem('mv-revision-desde') || '2026-12-17');
  const rev = res?.revision; const r = res?.respuestas;
  return (
    <div className="mv-card">
      <h2>🔎 Revisión completa</h2>
      <p className="mv-suave">El PC abre en el CRM a cada cliente trabajado desde esta fecha y revisa si te escribió por el WhatsApp interno. Solo lee: no cambia ni envía nada. Los que escribieron aparecen arriba en 🔔.</p>
      <div className="mv-botones">
        <input type="date" value={desde} onChange={(e) => { setDesde(e.target.value); localStorage.setItem('mv-revision-desde', e.target.value); }} />
        <button className="mv-b" disabled={rev?.estado === 'revisando'} onClick={() => orden('revision-completa', { desde: `${desde}T00:00:00` }, `¿Revisar en el CRM a los clientes trabajados desde el ${desde.split('-').reverse().join('-')}? Toma ~20 s por cliente; mientras, no inicies un masivo.`)}>🔎 Revisar desde esa fecha</button>
      </div>
      {rev && <p className={rev.estado === 'revisando' ? 'mv-alerta' : 'mv-ok'}>{rev.estado === 'revisando' ? `Revisando: ${rev.revisados || 0} de ${rev.total} (${rev.escribieron || 0} escribieron)` : `Última revisión ${fechaHora(rev.fin || rev.t)}: ${rev.revisados} revisados, ${rev.escribieron || 0} te escribieron${rev.sinEncontrar ? `, ${rev.sinEncontrar} no encontrados en el CRM` : ''}`}</p>}
      {r?.leads?.length > 0 && <p className="mv-suave">Desde el {new Date(r.desde).toLocaleDateString('es-CL')}: {r.leads.length} con mensajes ({r.leads.filter((x) => x.respondido).length} ya respondidos).</p>}
    </div>
  );
}

// ---------- Hoy: monitoreo del PC (masivo, cola, bandejas) ----------
// Versión a la vista (Eduardo, 30-12-2026: «la app debe tener la versión a la vista, para saber si está al día»).
// Compara con la publicada (version-web.json y ext/version.json); si hay una nueva, un toque la trae.
const comparar = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); return 0; };
function VersionMovil({ ext }) {
  const [pub, setPub] = useState({});
  useEffect(() => {
    const leerV = () => Promise.all(['../version-web.json', '../ext/version.json'].map((u) => fetch(`${u}?t=${Date.now()}`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null)))
      .then(([w, e]) => setPub({ web: w?.version || '', ext: e?.version || '' }));
    leerV(); const t = setInterval(leerV, 10 * 60000); return () => clearInterval(t);
  }, []);
  const webVieja = pub.web && comparar(pub.web, __VERSION_WEB__) > 0;
  const extVieja = ext && pub.ext && comparar(pub.ext, ext) > 0;
  const actualizar = async () => { try { const r = await navigator.serviceWorker?.getRegistration(); await r?.update(); const k = await caches.keys(); await Promise.all(k.map((x) => caches.delete(x))); } catch { /* sin caché */ } location.reload(); };
  return (
    <div className="mv-versiones">
      {webVieja ? <button className="mv-ver vieja" onClick={actualizar}>App {__VERSION_WEB__} · llegó la {pub.web}: tocar para actualizar</button>
        : <span className="mv-ver ok">App {__VERSION_WEB__}{pub.web ? ' ✓ al día' : ''}</span>}
      {ext && <span className={`mv-ver ${extVieja ? 'vieja' : 'ok'}`} title={extVieja ? 'El PC la instala solo cuando no estés atendiendo.' : ''}>Extensión PC {ext}{extVieja ? ` · llega la ${pub.ext}` : pub.ext ? ' ✓' : ''}</span>}
    </div>
  );
}

function Hoy({ res, datos, recargar, orden, aviso, atender, abrirMasivo, ir }) {
  if (!res) return <div className="mv-card"><h2>Aún no hay resumen del PC</h2><p className="mv-suave">En el PC, la extensión lo sube cada 10 minutos mientras Edge esté abierto (botón «📱 Celular» de la extensión).</p><button className="mv-b sec" onClick={recargar}>Revisar de nuevo</button></div>;
  const viejo = Date.now() - res.fecha > 30 * 60000;
  const ultimo = res.log?.at(-1);
  return (
    <>
      <div className="mv-card">
        <p className="mv-suave">Resumen del PC · {hace(res.fecha)} · {fechaHora(res.fecha)}{viejo ? ' · ⚠ el PC no actualiza hace más de 30 min' : ''}</p>
        <div className="mv-estado"><span className={`mv-punto ${res.recorriendo ? 'on' : ''}`} />{res.recorriendo ? 'Masivo trabajando' : 'Masivo detenido'}</div>
        {ultimo && <p className="mv-suave">{ultimo.s} · {ultimo.d}<br />{fechaHora(ultimo.t)}</p>}
        <div className="mv-cifras">
          <button onClick={() => ir('clientes', 'contactados')}><b>{res.wspHoy}</b><span>WhatsApp Web hoy ›</span></button>
          <button onClick={() => ir('mensajes')}><b>{sinRevisar(res, datos)}</b><span>Te escribieron ›</span></button>
          <button onClick={() => ir('clientes', 'hoy')}><b>{(datos?.clientes || []).filter((c) => c.proximo && new Date(c.proximo) <= new Date(new Date().setHours(23, 59, 59)) && !['matriculado', 'descartado'].includes(c.estado)).length}</b><span>Contactar hoy ›</span></button>
          <button onClick={() => document.getElementById('mv-cola')?.scrollIntoView({ behavior: 'smooth' })}><b>{res.cola?.length || 0}</b><span>En cola ›</span></button>
          <button onClick={() => document.getElementById('mv-portip')?.scrollIntoView({ behavior: 'smooth' })}><b>{res.porTipificar?.length || 0}</b><span>Por tipificar ›</span></button>
          <button onClick={() => ir('mensajes')}><b>{(res.conversaciones || []).filter((c) => c.etiquetas?.includes('por-responder')).length}</b><span>Chats por responder ›</span></button>
          <button onClick={() => ir('mensajes')}><b>{(res.conversaciones || []).length}</b><span>Chats leídos del WhatsApp ›</span></button>
          <button onClick={() => ir('clientes', 'bajas')}><b>{res.bajas}</b><span>Pidieron baja ›</span></button>
        </div>
      </div>
      <Masivos res={res} datos={datos} abrir={abrirMasivo} orden={orden} />
      <BarridoGeneral res={res} orden={orden} />
      <Control res={res} orden={orden} aviso={aviso} />
      <Revision res={res} orden={orden} />
      <Bitacora />
      {Object.entries(res.bandejas || {}).map(([origen, b]) => {
        const leads = b.leads || [];
        const resp = leads.filter((l) => !l.baja && (/pendiente/i.test(l.estado) || (l.ultimo && l.ultimo.dir !== 'out')));
        return (
          <div key={origen} className="mv-card">
            <h2>Bandeja {origen === 'meta' ? 'Meta' : 'Outbound'} · {leads.length}</h2>
            <p className="mv-suave">Leída {b.fecha ? `${hace(b.fecha)} · ${fechaHora(b.fecha)}` : '—'} · {resp.length} por responder</p>
            <ul className="mv-lista">{(resp.length ? resp : []).map((l, i) => (
              <li key={i}><b>{l.nombre}</b> <Tel t={l.telefono} /><small>{l.columna}{l.carrera ? ` · ${l.carrera}` : ''}</small>
                {l.ultimo && <small>{l.ultimo.dir === 'out' ? 'Tú' : 'Cliente'}{l.ultimo.hace ? ` (${l.ultimo.hace})` : ''}: {l.ultimo.texto}</small>}<button className="mv-mini" onClick={() => atender({ nombre: l.nombre, telefono: l.telefono, carrera: l.carrera })}>💬 Responder</button></li>
            ))}{!resp.length && <li className="mv-suave">Nada por responder</li>}</ul>
          </div>
        );
      })}
      {res.cola?.length > 0 && <div className="mv-card" id="mv-cola"><h2>WhatsApp en cola · {res.cola.length}</h2><ul className="mv-lista">{res.cola.map((x, i) => <li key={i}><b>{x.nombre}</b> <Tel t={x.telefono} /><small>en cola desde {fechaHora(x.desde)}</small><button className="mv-mini" onClick={() => abrirMasivo('pendientes', x.telefono)}>Elegir plantilla y enviar</button></li>)}</ul></div>}
      {res.porTipificar?.length > 0 && <div className="mv-card" id="mv-portip"><h2>Por tipificar · {res.porTipificar.length}</h2><ul className="mv-lista">{res.porTipificar.map((x, i) => <li key={i}><b>{x.nombre}</b> <Tel t={x.telefono} /><small>{fechaHora(x.fecha)}</small></li>)}</ul></div>}
      <div className="mv-card"><details><summary>Registro del masivo (últimos {res.log?.length || 0})</summary><ul className="mv-lista">{[...(res.log || [])].reverse().map((e, i) => <li key={i}>{e.s}<small>{e.d} · {fechaHora(e.t)}</small></li>)}</ul></details></div>
    </>
  );
}

// ---------- Clientes ----------
// Último mensaje que le enviaste (WhatsApp o correo), para concatenarlo en la nota del CRM.
function ultimoEnviado(cli) {
  const propios = locales().filter((x) => nueve(x.telefono) === nueve(cli.telefono) && nueve(cli.telefono)).map((x) => ({ f: x.fecha, c: x.canal, a: x.asunto, t: x.contenido }));
  const l = [...(cli.hist || []), ...propios].filter((h) => ['whatsapp', 'whatsapp_crm', 'outlook'].includes(h.c) && h.t && !/cliente escribi|conversación de whatsapp web leída|tipificad/i.test(h.a || '')).sort((a, b) => String(b.f).localeCompare(String(a.f)));
  return l[0] && Date.now() - new Date(l[0].f) < 3 * 864e5 ? l[0].t : '';
}
function Registrar({ cli, alListo, orden }) {
  const [canal, setCanal] = useState('whatsapp');
  const [tip, setTip] = useState('');
  const [nota, setNota] = useState('');
  const [propia, setPropia] = useState(false); // escribiste tu propia nota: no se reemplaza
  const [alCrm, setAlCrm] = useState(true);
  const t = TIPIFICACION[tip];
  const proximo = t?.dias ? enDias(t.dias) : null;
  const predefinida = (id, c) => notaTipificacion({ tipificacion: id, canal: c, carrera: cli.carrera || '', proximo: TIPIFICACION[id]?.dias ? enDias(TIPIFICACION[id].dias) : null, ultimoEnvio: ultimoEnviado(cli) });
  const elegir = (id) => { setTip(id); const c = id === 'cotizacion_enviada' ? 'whatsapp' : canal; if (c !== canal) setCanal(c); if (!propia || !nota.trim()) { setNota(predefinida(id, c)); setPropia(false); } };
  const cambiarCanal = (c) => { setCanal(c); if (tip && !propia) setNota(predefinida(tip, c)); };
  const guardar = () => {
    if (alCrm && nueve(cli.telefono) && nota.trim()) orden('tipificar-crm', { telefono: nueve(cli.telefono), nombre: cli.nombre, texto: nota.trim() });
    registrar({ canal, nombre: cli.nombre, telefono: nueve(cli.telefono), email: cli.email || '', carrera: cli.carrera || '', asunto: t ? t.nombre : 'Gestión desde el celular', contenido: nota.trim() || (t ? t.nombre : ''), ...(t?.etapa ? { etapa: t.etapa } : {}), ...(t ? { proximo: t.dias ? enDias(t.dias) : null } : {}) });
    alListo();
  };
  return (
    <div className="mv-card mv-form">
      <h2>Registrar gestión</h2>
      <div className="mv-seg">{[['whatsapp', 'WhatsApp'], ['llamada', 'Llamada'], ['nota', 'Nota']].map(([id, n]) => <button key={id} className={canal === id ? 'on' : ''} onClick={() => cambiarCanal(id)}>{n}</button>)}</div>
      <label>Resultado<select value={tip} onChange={(e) => elegir(e.target.value)}><option value="">Sin tipificar</option>{TIPIFICACIONES.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select></label>
      <label>Nota<textarea rows={tip ? 9 : 3} value={nota} onChange={(e) => { setNota(e.target.value); setPropia(true); }} placeholder="Elige el resultado y el texto para el CRM se arma solo; puedes editarlo" /></label>
      {t && <p className="mv-suave">Etapa: {t.etapa ? ETAPA[t.etapa]?.nombre : 'sin cambio'} · próximo contacto: {proximo ? fechaHora(proximo) : 'ninguno'}</p>}
      <label className="mv-check"><input type="checkbox" checked={alCrm} onChange={(e) => setAlCrm(e.target.checked)} /> Tipificar también en el CRM desde el PC (Contactado + agenda + esta nota)</label>
      <button className="mv-b" onClick={guardar}>Guardar (fecha y hora de ahora)</button>
    </div>
  );
}

function Cliente({ cli, volver, atender, alRegistrar, orden, desde = 'Clientes' }) {
  const [form, setForm] = useState(false);
  const yaEnHist = new Set((cli.hist || []).map((h) => h.id).filter(Boolean));
  const propios = locales().filter((x) => nueve(x.telefono) === nueve(cli.telefono) && nueve(cli.telefono) && !yaEnHist.has(x.id));
  const hist = [...(cli.hist || []).map((h) => ({ f: h.f, c: h.c, k: h.k, a: h.a, t: h.t, nota: h.nota })), ...propios.map((x) => ({ f: x.fecha, c: x.canal, a: x.asunto, t: x.contenido, movil: true, subido: x.subido, nota: x.subido ? 'Registrado en el celular' : 'En el celular, se sube al conectar' }))]
    .sort((a, b) => String(b.f).localeCompare(String(a.f)));
  const etapa = ETAPA[cli.estado];
  const baja = /NO CONTACTAR/i.test(cli.obs || '') || cli.estado === 'descartado';
  return (
    <>
      <button className="mv-volver" onClick={volver}>← {desde}</button>
      <div className="mv-card">
        <h2>{cli.nombre || 'Sin nombre'}</h2>
        {etapa && <span className="mv-etapa" style={{ color: etapa.color, background: etapa.fondo }}>{etapa.nombre}</span>}
        <Chips ids={cli.etiquetas} />
        {baja && <p className="mv-alerta">⛔ Revisar antes de contactar: {cli.estado === 'descartado' ? 'etapa Desiste' : 'pidió la baja'}.</p>}
        <p><Tel t={cli.telefono} />{cli.email && <><br /><span className="mv-suave">{cli.email}</span></>}</p>
        {cli.carrera && <p>🎓 {cli.carrera}</p>}
        {cli.proximo && <p>⏰ Próximo contacto: <b>{fechaHora(cli.proximo)}</b></p>}
        {cli.obs && <p className="mv-suave">{cli.obs}</p>}
        <div className="mv-fila">
          <button className="mv-b" onClick={() => atender(cli)}>💬 Escribirle</button>
          <button className="mv-b sec" onClick={() => atender({ ...cli, cotizar: true })}>🧾 Cotizar</button>
          <button className="mv-b sec" onClick={() => setForm(!form)}>📝 Registrar</button>
        </div>
      </div>
      {form && <Registrar cli={cli} orden={orden} alListo={() => { setForm(false); alRegistrar(); }} />}
      <div className="mv-card">
        <h2>Historial · {hist.length}</h2>
        <Conversacion items={hist} />
      </div>
    </>
  );
}

const FILTROS = [['hoy', 'Contactar hoy'], ['contactados', 'Contactados hoy'], ['escribieron', 'Te escribieron'], ['todos', 'Recientes'], ['bajas', 'Bajas']];
function Clientes({ datos, res, abrir, rev, filtro, setFiltro }) {
  const [q, setQ] = useState('');
  const lista = useMemo(() => {
    const hoy = new Date(); hoy.setHours(23, 59, 59, 999);
    let l = datos?.clientes || [];
    if (busquedaTelefono(q)) l = l.filter((c) => coincideTelefono(q, c.telefono));
    else if (q.trim()) l = l.map((c) => ({ c, p: buscar(q, c.nombre, c.telefono, c.email, c.carrera, nueve(c.telefono)) })).filter((x) => x.p > 0).sort((a, b) => b.p - a.p).map((x) => x.c);
    else if (filtro === 'hoy') l = l.filter((c) => c.proximo && new Date(c.proximo) <= hoy && !['matriculado', 'descartado'].includes(c.estado)).sort((a, b) => String(a.proximo).localeCompare(String(b.proximo)));
    else if (filtro === 'contactados') l = l.filter((c) => (c.hist || []).some((h) => esHoy(h.f) && ['whatsapp', 'outlook', 'llamada'].includes(h.c))).sort((a, b) => String(b.hist?.[0]?.f).localeCompare(String(a.hist?.[0]?.f)));
    else if (filtro === 'escribieron') { const tels = new Set(avisosDe(res, datos).map((a) => nueve(a.telefono))); l = l.filter((c) => tels.has(nueve(c.telefono))); }
    else if (filtro === 'bajas') l = l.filter((c) => /NO CONTACTAR/i.test(c.obs || '') || c.estado === 'descartado');
    else l = [...l].sort((a, b) => String(b.hist?.[0]?.f || b.act).localeCompare(String(a.hist?.[0]?.f || a.act)));
    return l.slice(0, 150);
  }, [datos, res, q, filtro, rev]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!datos) return <div className="mv-card"><h2>Aún no hay clientes del PC</h2><p className="mv-suave">Abre AdmisionGo en el PC con la extensión activa: en unos 10 minutos la copia de tus clientes queda disponible aquí.</p></div>;
  return (
    <>
      <div className="mv-card mv-buscar">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar nombre, teléfono o carrera (acepta faltas)" />
        {!q && <div className="mv-chips">{FILTROS.map(([id, n]) => <button key={id} className={filtro === id ? 'on' : ''} onClick={() => setFiltro(id)}>{n}</button>)}</div>}
        <p className="mv-suave">{lista.length} en «{FILTROS.find((x) => x[0] === filtro)?.[1]}»</p>
        <p className="mv-suave">{datos.clientes?.length || 0} clientes · copia del PC {hace(datos.fecha)} ({fechaHora(datos.fecha)})</p>
      </div>
      <ul className="mv-clientes">{lista.map((c) => {
        const u = c.hist?.[0];
        return (
          <li key={c.id}><button onClick={() => abrir(c)}>
            <b>{c.nombre || nueve(c.telefono)}</b>
            <small>{[c.carrera, ETAPA[c.estado]?.nombre].filter(Boolean).join(' · ')}</small>
            <Chips ids={c.etiquetas} />
            {u && <small>Última: {CANAL[u.c] || u.c} · {fechaHora(u.f)}</small>}
            {c.proximo && <small className="mv-prox">⏰ {fechaHora(c.proximo)}</small>}
          </button></li>
        );
      })}{!lista.length && <li className="mv-suave mv-card">{q ? 'Sin resultados.' : 'No hay clientes en este filtro.'}</li>}</ul>
    </>
  );
}

// ---------- Atender: mensaje con plantilla, compartir por WhatsApp y registrar ----------
function Atender({ inicial, perfil, alRegistrar, orden, aviso: avisoOrden }) {
  const [cli, setCli] = useState({ nombre: '', telefono: '', email: '', carrera: '', genero: '' });
  const [carreras, setCarreras] = useState([]);
  const [plantillas, setPlantillas] = useState([]);
  const [carreraId, setCarreraId] = useState('');
  const [valores, setValores] = useState([]);
  const [plId, setPlId] = useState('');
  const [texto, setTexto] = useState(null);
  const [aviso, setAviso] = useState('');
  const [verFicha, setVerFicha] = useState(false);
  const [validez, setValidez] = useState(24);
  const { acciones } = useAcciones();
  const [descElegido, setDescElegido] = useState(() => { const g = sessionStorage.getItem('st-desc-guia'); return g === null ? null : Number(g); });
  useEffect(() => { const f = (e) => setDescElegido(e.detail); window.addEventListener('st-desc', f); return () => window.removeEventListener('st-desc', f); }, []);

  useEffect(() => {
    catalogo.carreras().then((l) => setCarreras(l.filter(esOnline).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')))).catch(() => {});
    plApi.lista().then((l) => setPlantillas(l.filter((p) => p.canal === 'whatsapp').sort(ordenarPlantillas))).catch(() => {});
  }, []);
  useEffect(() => {
    if (!inicial) return;
    setCli({ nombre: inicial.nombre || '', telefono: nueve(inicial.telefono), email: inicial.email || '', carrera: inicial.carrera || '', genero: '' });
    setTexto(null); setAviso('');
    if (inicial.cotizar) { const c = plantillas.find((p) => p.categoria === 'cotizacion') || plantillas.find((p) => p.categoria === 'propuesta'); if (c) setPlId(c.id); }
  }, [inicial, plantillas.length]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!carreras.length) return;
    // La carrera viene en «inicial» (cliente, aviso 🔔 o PC): cli aún no se actualiza en este mismo render.
    const nombre = inicial?.carrera || cli.carrera || '';
    const norm = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\b(online|carrera|cft|ip|ust)\b/g, '').replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
    const c = carreras.find((x) => x.id === inicial?.carrera_id)
      || (nombre ? carreras.find((x) => fichaDe(x) && fichaDe(x) === fichaDe({ nombre })) : null)
      || (nombre ? carreras.find((x) => norm(x.nombre) === norm(nombre)) : null);
    setCarreraId(c ? c.id : '');
  }, [carreras, inicial]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setValores([]); if (carreraId) catalogo.valores(carreraId).then(setValores).catch(() => {}); }, [carreraId]);

  const carrera = carreras.find((c) => c.id === carreraId) || null;
  const pl = plantillas.find((p) => p.id === plId) || null;
  const postulante = { ...cli, genero: cli.genero || generoPostulante(cli) || 'n' };
  // Cotización (Eduardo, 25-12-2026): igual que en el escritorio, es la propuesta del cotizador con el descuento
  // elegido (por defecto la campaña vigente). El PC la arma y envía con la ficha de valores.
  const esCotiza = Boolean(pl && ['cotizacion', 'propuesta'].includes(pl.categoria));
  const campana = descuentoCampana(carrera?.nombre);
  const desc = descElegido ?? (campana?.interno ? 0 : campana?.porcentaje) ?? 0; // campaña 35%: cotización en 0% y oferta aparte
  const gen = pl && cli.nombre.trim() ? (esCotiza && carrera
    ? generar({ tipo: 'propuesta', canal: 'whatsapp', postulante, carrera, valores, perfil, plantillas, condiciones: { descArancel: desc ? String(desc) : '', descMatricula: '', validez, ...(campana?.porcentaje ? { campana } : {}) }, extra: { plantilla_id: pl.id } })
    : generar({ tipo: pl.categoria, canal: 'whatsapp', postulante, carrera, valores, perfil, plantillas, condiciones: campana?.porcentaje ? { campana } : {}, extra: { plantilla_id: pl.id } })) : null;
  const faltaCarrera = (esCotiza && !carrera) || (gen?.faltan || []).some((x) => /carrera|valores/i.test(x));
  const final = texto ?? gen?.texto ?? '';
  useEffect(() => { setTexto(null); }, [plId, carreraId, cli.nombre, cli.genero, desc, validez]);
  const ficha = fichaDe(carrera);

  const compartir = async () => {
    const r = await compartirEnCelular(final);
    setAviso(r.motivo);
    if (r.ok) {
      registrar({ canal: 'whatsapp', nombre: cli.nombre.trim(), telefono: nueve(cli.telefono), email: cli.email || '', carrera: carrera?.nombre || cli.carrera || '', asunto: pl?.nombre || 'WhatsApp desde el celular', contenido: final });
      alRegistrar();
    }
  };

  return (
    <>
      <div className="mv-card mv-form">
        <h2>Cliente</h2>
        <label>Nombre<input value={cli.nombre} onChange={(e) => setCli({ ...cli, nombre: e.target.value })} placeholder="Nombre del postulante" /></label>
        <label>Teléfono<input value={cli.telefono} inputMode="tel" onChange={(e) => setCli({ ...cli, telefono: e.target.value })} placeholder="9 dígitos" /></label>
        <div className="mv-seg">{[['f', 'Ella'], ['m', 'Él'], ['n', 'Neutro']].map(([g, n]) => <button key={g} className={postulante.genero === g ? 'on' : ''} onClick={() => setCli({ ...cli, genero: g })}>{n}</button>)}</div>
        <label>Carrera online<select value={carreraId} onChange={(e) => setCarreraId(e.target.value)}><option value="">Sin carrera</option>{carreras.map((c) => <option key={c.id} value={c.id}>{c.nombre} · {c.institucion}</option>)}</select></label>
        {cli.carrera && !carrera && <p className="mv-suave">El PC indica: {cli.carrera}</p>}
        {ficha && <button className="mv-b sec" onClick={() => setVerFicha(!verFicha)}>{verFicha ? 'Ocultar datos de la carrera' : '📘 Ver datos de la carrera'}</button>}
      </div>
      {ficha && verFicha && (
        <div className="mv-card adm-s">
          <div className="adm-cab"><h3>{sinNumero(ficha.t)}</h3>{acciones('ficha', sinNumero(ficha.t), ficha.lineas, true)}</div>
          <CalculoDescuento ficha={ficha} />
          <Cuerpo lineas={ficha.lineas.filter((l) => !/Valores 2027/.test(l))} />
        </div>
      )}
      <div className="mv-card mv-form">
        <h2>Mensaje</h2>
        <label>Plantilla<select value={plId} onChange={(e) => setPlId(e.target.value)}><option value="">Elegir plantilla…</option>{plantillas.map((p) => <option key={p.id} value={p.id}>{p.categoria === 'remarketing' ? 'Remarketing · ' : ''}{p.nombre}</option>)}</select></label>
        {!cli.nombre.trim() && <p className="mv-suave">Escribe el nombre para armar el mensaje.</p>}
        {faltaCarrera && <p className="mv-alerta">{esCotiza ? 'Para cotizar, elige arriba la carrera online.' : 'Esta plantilla nombra la carrera: elígela arriba.'}</p>}
        {esCotiza && ficha && <CalculoDescuento ficha={ficha} />}
        {esCotiza && campana?.hasta && <p className="mv-suave">Vigencia: la de la campaña (el mensaje explica el plazo).</p>}
        {esCotiza && !campana?.hasta && <div className="mv-seg">{[24, 48, 0].map((h) => <button key={h} className={validez === h ? 'on' : ''} onClick={() => setValidez(h)}>{h ? `Válida ${h} h hábiles` : 'Sin caducidad'}</button>)}</div>}
        {gen && <textarea className="mv-msg" rows={12} value={final} onChange={(e) => setTexto(e.target.value)} />}
        {gen && <div className="mv-fila">
          <button className="mv-b wsp" disabled={!final.trim() || faltaCarrera} onClick={compartir}>Compartir por WhatsApp</button>
          <button className="mv-b sec" disabled={!final.trim()} onClick={() => copiarTexto(final).then(() => setAviso('Mensaje copiado.'))}>Copiar</button>
        </div>}
        {gen && <button className="mv-b" disabled={faltaCarrera || nueve(cli.telefono).length !== 9} onClick={() => orden('encolar', { telefono: nueve(cli.telefono), nombre: cli.nombre.trim(), email: cli.email || '', carrera: carrera?.nombre || cli.carrera || '', plantilla: pl.id, ...(esCotiza ? { tipo: 'propuesta', desc, validez } : {}), ...(texto !== null && texto.trim() ? { texto: texto.trim() } : {}) }, esCotiza ? `¿Enviar la cotización de ${carrera?.nombre} con ${desc}% de descuento en el arancel a ${cli.nombre.trim()} desde el PC? El PC la arma en AdmisionGo (cotizador), envía la ficha con valores y el mensaje por WhatsApp Web y tipifica.` : `¿Enviar «${pl.nombre}» a ${cli.nombre.trim()} desde el PC de la oficina? El PC lo busca en el CRM, envía por WhatsApp Web con tu número de la oficina y tipifica.`)}>{esCotiza ? '🖥️ Enviar cotización desde el PC (ficha + mensaje)' : '🖥️ Enviar desde el PC (WhatsApp Web + tipificar)'}</button>}
        {gen && <p className="mv-suave">{texto !== null ? '✏️ Editaste el mensaje: el PC enviará exactamente este texto (con la ficha).' : '«Enviar desde el PC» envía este mismo texto con la ficha; si lo editas, viaja tu versión.'}</p>}
        {avisoOrden && <p className="mv-ok">{avisoOrden}</p>}
        {aviso && <p className="mv-suave">{aviso}</p>}
        <p className="mv-suave">En el celular no se envía nada solo: eliges WhatsApp y el contacto. Al compartir, la gestión queda registrada con fecha y hora.</p>
      </div>
    </>
  );
}

// Registro único: el historial de cada cliente sale del registro en la nube (todas las fuentes, completo)
// más lo registrado en este celular que aún no sube. Si el registro todavía no existe, se usa la copia del PC.
function combinar(datos, registro) {
  if (!datos) return datos;
  const items = registro?.items || [];
  const pendientes = locales().filter((x) => !x.subido).map((x) => ({ id: x.id, f: x.fecha, c: x.canal, a: x.asunto, t: x.contenido, tel: nueve(x.telefono), em: String(x.email || '').toLowerCase(), movil: true }));
  if (!items.length && !pendientes.length) return datos;
  const ids = new Set(items.map((x) => x.id));
  const todos = [...items, ...pendientes.filter((x) => !ids.has(x.id))];
  const porTel = new Map(); const porMail = new Map();
  for (const x of todos) { if (x.tel) (porTel.get(x.tel) || porTel.set(x.tel, []).get(x.tel)).push(x); else if (x.em) (porMail.get(x.em) || porMail.set(x.em, []).get(x.em)).push(x); }
  const clientes = (datos.clientes || []).map((c) => {
    const t9 = nueve(c.telefono); const em = String(c.email || '').trim().toLowerCase();
    const propios = [...(t9 ? porTel.get(t9) || [] : []), ...(em ? porMail.get(em) || [] : [])];
    if (!propios.length) return c;
    const hist = propios.map((x) => ({ id: x.id, f: x.f, c: x.c, k: x.k, a: x.a, t: x.t, movil: x.movil, nota: x.movil ? 'En el celular, se sube al conectar' : '' })).sort((a, b) => String(b.f).localeCompare(String(a.f)));
    return { ...c, hist };
  });
  return { ...datos, clientes, registro: items.length };
}

// ---------- App ----------
export default function App() {
  const [listo, setListo] = useState(tieneToken());
  const [error, setError] = useState('');
  const [tab, setTab] = useState(() => sessionStorage.getItem('mv-tab') || 'hoy');
  const [res, setRes] = useState(null);
  const [datosPc, setDatosPc] = useState(null);
  const [registro, setRegistro] = useState(null);
  const [revLocal, setRevLocal] = useState(0);
  const datos = useMemo(() => combinar(datosPc, registro), [datosPc, registro, revLocal]); // eslint-disable-line react-hooks/exhaustive-deps
  const [ultimaSinc, setUltimaSinc] = useState(0);
  const [cliente, setCliente] = useState(null);
  const [aAtender, setAAtender] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [rev, setRev] = useState(0);
  const [sync, setSync] = useState('');
  const [masivoAbierto, setMasivoAbierto] = useState(''); // '' | 'crm' | 'pendientes' | 'seguimiento'
  const [masivoSolo, setMasivoSolo] = useState('');
  const [filtroCli, setFiltroCli] = useState('hoy');
  const [desde, setDesde] = useState('clientes'); // pestaña desde donde se abrió la ficha

  const cargar = useCallback(async (modo) => {
    const auto = modo === 'auto'; // sondeo de cada minuto: no llena la bitácora
    if (!auto) setCargando(true); setError('');
    const t0 = Date.now();
    if (!auto) anotar('Sincronizando con tu Drive…');
    try {
      const [r, d, reg] = await Promise.all([leer('admisiongo-celular.json'), leer('admisiongo-clientes.json'), leer('admisiongo-registro.json').catch(() => null)]);
      setRes(r); setDatosPc(d); if (reg) setRegistro(reg); setUltimaSinc(Date.now());
      const s = await sincronizar(); if (s.subidos) setSync(`${s.subidos} gestión(es) enviada(s) al PC`);
      const nuevas = (r?.ordenes || []).filter((o) => !vistasOrdenes.has(o.id));
      nuevas.forEach((o) => { vistasOrdenes.add(o.id); if (Date.now() - o.t < 30 * 60000) anotar(`PC: «${NOMBRE_ORDEN[o.accion] || o.accion}${o.nombre ? ` · ${o.nombre}` : ''}» → ${o.msg}`, o.ok ? 'ok' : 'error'); });
      if (!auto || s.subidos) anotar(`Sincronizado en ${Math.round((Date.now() - t0) / 100) / 10} s · resumen del PC de las ${r?.fecha ? new Date(r.fecha).toLocaleTimeString('es-CL', { hourCycle: 'h23', hour: '2-digit', minute: '2-digit' }) : '—'}${r?.masivo?.error ? ` · CRM: ${r.masivo.error}` : ''} · ${d?.clientes?.length || 0} clientes${s.subidos ? ` · ${s.subidos} gestión(es) subidas` : ''}`, 'ok');
    } catch (e) { setError(e.message); anotar(`Error al sincronizar: ${e.message}`, 'error'); }
    setCargando(false);
  }, []);
  const entrar = async (interactivo) => { try { await conectar(interactivo); setListo(true); } catch (e) { setError(`No se pudo conectar: ${e.message}`); } };
  useEffect(() => { if (!listo && conectadoAntes()) entrar(false); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (listo) cargar(); }, [listo, cargar]);
  useEffect(() => { sessionStorage.setItem('mv-tab', tab); window.scrollTo(0, 0); }, [tab, cliente]);
  // Cada 5 minutos con la app abierta: vuelve a leer y sube lo pendiente.
  useEffect(() => {
    if (!listo) return undefined;
    // Sincronía total: cada minuto con la app a la vista y al volver a ella (solo baja lo que cambió).
    const t = setInterval(() => { if (!document.hidden) cargar('auto'); }, 60000);
    const v = () => { if (!document.hidden) cargar('auto'); };
    document.addEventListener('visibilitychange', v);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', v); };
  }, [listo, cargar]);
  const { orden, aviso: avisoOrden } = useOrden(cargar);
  const irAtender = (c) => { setAAtender({ ...c }); setCliente(null); setTab('atender'); };
  const ir = (t, filtro) => { if (filtro) setFiltroCli(filtro); setCliente(null); setTab(t); };
  const abrirCliente = (c) => { setDesde(tab); setCliente(c); };
  const nMensajes = listo ? sinRevisar(res, datos) : 0;
  const alRegistrar = () => { setRev((x) => x + 1); setRevLocal((x) => x + 1); sincronizar().then((s) => setSync(s.subidos ? 'Gestión guardada y enviada al PC' : '')).catch(() => setSync('Gestión guardada en el celular; se enviará al PC al tener señal')); };
  const pendientes = locales().filter((x) => !x.subido).length;

  return (
    <div className="mv">
      <header className="mv-top">
        <img src="../logos/admisiongo-icono.png" alt="" />
        <div><b>AdmisionGo Móvil </b><VersionMovil ext={res?.ext} /><small>{cargando ? 'Sincronizando…' : res?.fecha ? `PC al día ${hace(res.fecha)} (${new Date(res.fecha).toLocaleTimeString('es-CL', { hourCycle: 'h23', hour: '2-digit', minute: '2-digit' })})` : datos ? `Datos del PC ${hace(datos.fecha)}` : 'Versión para el celular'}{pendientes ? ` · ${pendientes} por enviar` : ''}</small>
          {listo && <small className="mv-sinc">☁ {datos?.registro ? `${datos.registro} gestiones en la nube` : 'registro en la nube aún no creado'}{res?.sincronia?.subido ? ` · nube ${new Date(res.sincronia.subido).toLocaleTimeString('es-CL', { hourCycle: 'h23', hour: '2-digit', minute: '2-digit' })}` : ''}{ultimaSinc ? ` · revisado ${new Date(ultimaSinc).toLocaleTimeString('es-CL', { hourCycle: 'h23', hour: '2-digit', minute: '2-digit' })}` : ''}{pendientes ? ' · ⏳ falta subir lo del celular' : ' · ✓ al día'}</small>}</div>
        {listo && <button className="mv-recargar" onClick={cargar} disabled={cargando} aria-label="Actualizar">{cargando ? '…' : '↻'}</button>}
      </header>
      <main className="mv-main">
        {error && <p className="mv-alerta">{error}</p>}
        {sync && <p className="mv-ok" onClick={() => setSync('')}>{sync}</p>}
        {!listo && tab !== 'guia' ? (
          <div className="mv-card"><h2>Conecta tu cuenta de Google</h2>
            <p className="mv-suave">Usa la misma cuenta con que conectaste «📱 Celular» en la extensión del PC. Tus clientes y el monitoreo quedan en una carpeta privada de tu Drive que solo ve esta app.</p>
            <button className="mv-b" onClick={() => entrar(true)}>Conectar con Google</button>
            <p className="mv-suave">La Guía de Admisión funciona sin conectar.</p>
          </div>
        ) : cliente ? <Cliente cli={cliente} desde={{ hoy: 'Hoy', mensajes: 'Mensajes', clientes: 'Clientes' }[desde] || 'Volver'} volver={() => { setCliente(null); setTab(desde); }} atender={irAtender} alRegistrar={alRegistrar} orden={orden} />
        : tab === 'mensajes' ? <><Mensajes res={res} orden={orden} datos={datos} atender={irAtender} abrir={abrirCliente} />{avisoOrden && <p className="mv-ok">{avisoOrden}</p>}<Conversaciones res={res} datos={datos} orden={orden} abrir={abrirCliente} /></>
        : tab === 'hoy' ? (masivoAbierto ? <>{masivoAbierto === 'pendientes' ? <Pendientes key={masivoSolo} res={res} orden={orden} volver={() => setMasivoAbierto('')} perfil={datos?.perfil || {}} solo={masivoSolo} /> : masivoAbierto === 'seguimiento' ? <Seguimiento datos={datos} orden={orden} volver={() => setMasivoAbierto('')} perfil={datos?.perfil || {}} /> : <ConfigMasivo key={masivoSolo} inicial={masivoSolo} masivo={res?.masivo} orden={orden} volver={() => setMasivoAbierto('')} perfil={datos?.perfil || {}} />}{avisoOrden && <p className="mv-ok">{avisoOrden}</p>}<Bitacora /></> : <Hoy res={res} datos={datos} recargar={cargar} orden={orden} aviso={avisoOrden} atender={irAtender} abrirMasivo={(t, solo = '') => { setMasivoSolo(solo); setMasivoAbierto(t || 'crm'); window.scrollTo(0, 0); }} ir={ir} />)
          : tab === 'clientes' ? <Clientes datos={datos} res={res} abrir={abrirCliente} rev={rev} filtro={filtroCli} setFiltro={setFiltroCli} />
            : tab === 'atender' ? <Atender inicial={aAtender} perfil={datos?.perfil || {}} alRegistrar={alRegistrar} orden={orden} aviso={avisoOrden} />
              : <div className="mv-guia"><Admision /></div>}
      </main>
      <ControlLectura />
      <nav className="mv-nav">{PESTANAS.map(([id, n, ic]) => <button key={id} className={tab === id && !cliente ? 'on' : ''} onClick={() => { setTab(id); setCliente(null); }}><span>{ic}{id === 'mensajes' && nMensajes > 0 && <i className="mv-badge">{nMensajes > 99 ? '99+' : nMensajes}</i>}</span>{n}</button>)}</nav>
    </div>
  );
}
