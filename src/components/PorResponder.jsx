import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { interacciones } from '../lib/datos.js';
import { verConversacionWsp, hayExtension } from '../lib/whatsapp.js';
import { useApp } from './comunes.jsx';
import Icono from './Icono.jsx';

// «Por responder» (Eduardo, 31-12-2026): en Inicio, una sola lista con los clientes que te respondieron y
// esperan respuesta, del que lleva más tiempo esperando al más nuevo. Junta:
//  - WhatsApp Web: chats de números sin guardar cuyo último mensaje es del cliente (vigía de la extensión).
//  - WhatsApp del CRM: la revisión del CRM (clientes trabajados que escribieron y no tienen respuesta).
//  - CRM «💬 Nuevo mensaje»: leads de Remarketing con esa etiqueta.
//  - Correo: respuestas en la bandeja de Outlook web sin «Respondido».
// Todo es solo lectura. «Listo» lo saca de la lista hasta que el cliente vuelva a escribir.
const t9 = (t) => String(t || '').replace(/\D/g, '').slice(-9);
const CLAVE_VISTO = 'admisiongoPrVisto';
const CLAVE_LISTO = 'admisiongoPrListo';
const leerLS = (k) => { try { return JSON.parse(localStorage.getItem(k) || '{}'); } catch { return {}; } };
const CANALES = {
  wsp: { t: 'WhatsApp Web', ic: 'whatsapp', c: 'pr-wsp' },
  crm: { t: 'WhatsApp del CRM', ic: 'whatsapp', c: 'pr-crm' },
  nuevo: { t: 'CRM · Nuevo mensaje', ic: 'bandeja', c: 'pr-crm' },
  correo: { t: 'Correo', ic: 'correo', c: 'pr-mail' },
};
function espera(ms) {
  const m = Math.max(1, Math.floor(ms / 60000));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  if (h < 48) return `${h} h`;
  return `${Math.floor(h / 24)} días`;
}

export default function PorResponder({ lista = [] }) {
  const { avisar } = useApp();
  const nav = useNavigate();
  const [datos, setDatos] = useState(null);
  const [ultimas, setUltimas] = useState({});
  const [listo, setListo] = useState(() => leerLS(CLAVE_LISTO));
  const [verTodos, setVerTodos] = useState(false);
  useEffect(() => {
    const oir = (e) => { if (e.source === window && e.data?.fuente === 'admision-st-ext' && e.data.tipo === 'por-responder') setDatos(e.data); };
    window.addEventListener('message', oir);
    window.postMessage({ fuente: 'admision-st', tipo: 'por-responder-pedir' }, '*');
    interacciones.ultimas().then(setUltimas).catch(() => {});
    return () => window.removeEventListener('message', oir);
  }, []);

  const filas = useMemo(() => {
    if (!datos) return [];
    const ahora = Date.now();
    const visto = leerLS(CLAVE_VISTO);
    const porTel = new Map(); const porMail = new Map();
    for (const p of lista) { if (t9(p.telefono).length === 9) porTel.set(t9(p.telefono), p); if (p.email) porMail.set(String(p.email).toLowerCase(), p); }
    const nc = datos.noContactar || {};
    const grupos = new Map();
    const sumar = (x) => {
      const p = (x.tel && porTel.get(x.tel)) || (x.email && porMail.get(x.email)) || null;
      const clave = p ? `p:${p.id}` : x.tel ? `t:${x.tel}` : `m:${x.email}`;
      const tel = x.tel || t9(p?.telefono);
      if (tel && nc[tel]) return; // pidió la baja: nunca se contacta
      // Fecha de llegada: la que trae el canal o, si no trae, la primera vez que AdmisionGo lo vio.
      const kv = `${x.canal}|${tel || x.email}|${x.texto.slice(0, 60)}`;
      if (!visto[kv]) visto[kv] = x.fecha || ahora;
      const fecha = x.fecha || visto[kv];
      const g = grupos.get(clave) || { clave, p, nombre: p?.nombre || x.nombre || (tel ? `+56 ${tel}` : x.email), tel, email: x.email || p?.email || '', canales: new Set(), texto: '', fecha: Infinity, ultima: 0 };
      g.canales.add(x.canal);
      if (fecha < g.fecha) g.fecha = fecha;
      if (fecha >= g.ultima) { g.ultima = fecha; g.texto = x.texto || g.texto; }
      if (!g.email && x.email) g.email = x.email;
      grupos.set(clave, g);
    };
    // Último mensaje nuestro aunque WhatsApp no muestre los checks: presentación, malla/ficha enviada o envío de la extensión.
    const enviado = new Map();
    for (const [tel, f] of datos.envios || []) if (tel && f > (enviado.get(tel) || 0)) enviado.set(tel, f);
    const esNuestro = (texto) => /\bsoy\s+\S+(\s+\S+)?,?\s+(ejecutiv[oa]\s+)?de\s+(admisi[oó]n\s+)?santo\s+tom[aá]s/i.test(texto) || /^(malla|ficha)\b.*\.pdf\b/i.test(texto.trim());
    for (const l of datos.wsp?.leads || []) {
      const tel = t9(l.telefono);
      if (esNuestro(l.texto || '')) continue;
      const kv = `wsp|${tel}|${(l.texto || '').slice(0, 60)}`;
      if (!l.noLeidos && enviado.get(tel) >= (visto[kv] || ahora)) continue; // le escribiste después de que llegó
      sumar({ canal: 'wsp', tel, nombre: l.titulo, texto: l.texto || '' });
    }
    for (const l of datos.crm?.leads || []) if (!l.respondido) sumar({ canal: 'crm', tel: t9(l.telefono), nombre: l.nombre, texto: l.texto || '', fecha: l.leido && l.dias != null ? Math.round(l.leido - l.dias * 864e5) : 0 });
    for (const l of datos.crmNuevos?.leads || []) sumar({ canal: 'nuevo', tel: t9(l.telefono), email: l.email, nombre: l.nombre, texto: '' });
    for (const c of datos.correos?.correos || []) {
      if (c.respondido) continue;
      if (!/^\s*(re|rv|fw|fwd)\s*:/i.test(c.asunto || '') && !porMail.has(c.email)) continue; // solo respuestas o clientes registrados
      sumar({ canal: 'correo', email: c.email, nombre: c.nombre, texto: c.asunto || '', fecha: c.fecha || 0 });
    }
    try { localStorage.setItem(CLAVE_VISTO, JSON.stringify(Object.fromEntries(Object.entries(visto).filter(([, v]) => ahora - v < 30 * 864e5)))); } catch { /* sin almacenamiento */ }
    return [...grupos.values()]
      .map((g) => ({ ...g, canales: [...g.canales], fecha: Number.isFinite(g.fecha) ? g.fecha : ahora }))
      // Ya le respondiste desde AdmisionGo después de su mensaje, o lo marcaste «Listo»: sale de la lista.
      .filter((g) => !(datos.atendidos || []).some((a) => a.tel && a.tel === g.tel && a.fecha >= g.ultima))
      .filter((g) => { const u = g.p && ultimas[g.p.id]; const salio = u && !u.entrante && !/cliente escribi/i.test(u.asunto || '') && Date.parse(u.created_at) > g.ultima; return !salio && !(listo[g.clave] >= g.ultima); })
      .sort((a, b) => a.fecha - b.fecha);
  }, [datos, lista, ultimas, listo]);

  // Atendidos hoy (31-12-2026): el último queda destacado en neón para saber dónde quedaste.
  const atendidos = datos?.atendidos || [];
  const ultimo = atendidos[0];
  const refUltimo = useRef(null);
  const ultimoFresco = ultimo && Date.now() - ultimo.fecha < 10 * 60000;
  useEffect(() => { if (ultimoFresco) refUltimo.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, [ultimo?.tel, ultimo?.fecha]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!hayExtension()) return null;
  const marcarListo = (g) => { const n = { ...listo, [g.clave]: Date.now() }; setListo(n); try { localStorage.setItem(CLAVE_LISTO, JSON.stringify(n)); } catch { /* sin almacenamiento */ } };
  const ver = async (g, canal) => {
    if (canal === 'wsp' && g.tel) return avisar((await verConversacionWsp(g.tel)).motivo || 'Conversación abierta en WhatsApp Web.');
    if (canal === 'correo') { window.postMessage({ fuente: 'admision-st', tipo: 'outlook-buscar', q: g.email }, '*'); return avisar('Buscando sus correos en Outlook web.'); }
    window.postMessage({ fuente: 'admision-st', tipo: 'crm-buscar', origen: 'remarketing', telefono: g.tel, email: g.email, nombre: g.nombre }, '*');
    return avisar('Abriendo su ficha en el CRM (Remarketing).');
  };
  const responder = (g) => nav(g.p ? `/atender?p=${g.p.id}` : `/atender?${new URLSearchParams({ nombre: g.nombre.startsWith('+56') ? '' : g.nombre, telefono: g.tel ? `+56${g.tel}` : '', email: g.email })}`);
  const ahora = Date.now();
  const mostrados = verTodos ? filas : filas.slice(0, 8);
  const actualizado = Math.max(datos?.wsp?.fecha || 0, datos?.crm?.fecha || 0, datos?.crmNuevos?.fecha || 0, datos?.correos?.fecha || 0);

  return (
    <section className="ini-card pr" aria-label="Por responder">
      <div className="pr-cab">
        <div>
          <h2>Por responder{filas.length > 0 && <span className="pr-n">{filas.length}</span>}</h2>
          <p>Clientes que te escribieron y esperan respuesta, del que lleva más tiempo esperando al más nuevo.</p>
        </div>
        {actualizado > 0 && <span className="pr-act">Revisado hace {espera(ahora - actualizado)}</span>}
      </div>
      {!datos && <p className="pr-vacio">Esperando a la extensión…</p>}
      {datos && !filas.length && <p className="pr-vacio"><Icono n="check" t={18} /> Nadie esperando respuesta. Para que se actualice, deja abiertos WhatsApp Web, el CRM (Remarketing) y la bandeja de Outlook web.</p>}
      {filas.length > 0 && (
        <ol className="pr-lista">
          {mostrados.map((g) => (
            <li key={g.clave} className={ahora - g.fecha > 4 * 3600000 ? 'pr-tarde' : ''}>
              <div className="pr-quien">
                <b>{g.nombre}</b>
                <span className="pr-canales">{g.canales.map((c) => <button key={c} type="button" className={`pr-canal ${CANALES[c].c}`} onClick={() => ver(g, c)} title={`Ver en ${CANALES[c].t} (no escribe nada)`}><Icono n={CANALES[c].ic} t={13} />{CANALES[c].t}</button>)}</span>
                {g.texto && <p>{g.texto}</p>}
              </div>
              <span className="pr-espera" title={new Date(g.fecha).toLocaleString('es-CL', { hourCycle: 'h23' })}>espera<br /><b>{espera(ahora - g.fecha)}</b></span>
              <div className="pr-acc">
                <button type="button" className="btn pri peq" onClick={() => responder(g)}><Icono n="enviar" t={14} /> Responder</button>
                <button type="button" className="btn peq" onClick={() => marcarListo(g)} title="Sácalo de la lista: ya lo atendiste. Vuelve si te escribe de nuevo.">Listo</button>
              </div>
            </li>
          ))}
        </ol>
      )}
      {atendidos.length > 0 && (
        <div className="pr-atendidos">
          <h3>Atendidos hoy <span>{atendidos.length}</span></h3>
          <ol>
            {atendidos.slice(0, verTodos ? 80 : 6).map((a, i) => (
              <li key={a.tel} ref={i === 0 ? refUltimo : null} className={i === 0 ? 'pr-neon' : ''}>
                <Icono n="check" t={14} />
                <b>{((a) => { const p = lista.find((x) => t9(x.telefono) === a.tel); return p?.nombre || (a.titulo && !/^\+?[\d\s()-]+$/.test(a.titulo) ? a.titulo : `+56 ${a.tel}`); })(a)}</b>
                <span>{i === 0 ? 'Último atendido · ' : ''}respondido a las {new Date(a.fecha).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })}{a.ia ? ' con IA' : ''} · se tipifica en el CRM a la hora</span>
                <button type="button" className="pr-canal pr-wsp" onClick={() => ver({ tel: a.tel }, 'wsp')} title="Volver a su chat en WhatsApp Web"><Icono n="whatsapp" t={13} />Abrir chat</button>
              </li>
            ))}
          </ol>
        </div>
      )}
      {filas.length > 8 && <button type="button" className="lnk pr-mas" onClick={() => setVerTodos((v) => !v)}>{verTodos ? 'Ver menos' : `Ver los ${filas.length}`}</button>}
    </section>
  );
}
