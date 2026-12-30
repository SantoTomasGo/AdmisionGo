import { useEffect, useState } from 'react';
import Icono from './Icono.jsx';
import { arreglarCarrera } from '../lib/nombres.js';

// WhatsApp pendientes (cola de la extensión), igual en Actividad y en Bandejas (Eduardo, 28-12-2026).
// Solo WhatsApp Web, con saludo: el WhatsApp del CRM y el correo ya se mandaron en el masivo.
// Cada cliente se puede marcar o quitar de la cola (✕) si ya se le escribió fuera del flujo.
const fecha = (t) => new Date(t).toLocaleString('es-CL', { day: '2-digit', month: 'short', hourCycle: 'h23', hour: '2-digit', minute: '2-digit' });
const t9 = (t) => String(t || '').replace(/\D/g, '').slice(-9);

export default function ColaWsp({ siempre = false }) {
  const [cola, setCola] = useState(null);
  const [aviso, setAviso] = useState('');
  const [sel, setSel] = useState(() => new Set());
  useEffect(() => {
    const oir = (e) => {
      if (e.source !== window || e.data?.fuente !== 'admision-st-ext') return;
      if (e.data.tipo === 'cola-wsp') { const c = e.data.cola || []; setCola(c); setSel((s) => new Set(c.map((x) => t9(x.telefono)).filter((k) => s.size === 0 || s.has(k) || !s.vistos?.has(k)))); }
      if (e.data.tipo === 'cola-wsp-respuesta') setAviso(e.data.ok ? 'Listo: el CRM está enviando por WhatsApp Web. Míralo en la pestaña del CRM; la lista se actualiza sola.' : (e.data.error || 'La extensión no respondió.'));
    };
    window.addEventListener('message', oir);
    window.postMessage({ fuente: 'admision-st', tipo: 'cola-wsp-pedir' }, '*');
    return () => window.removeEventListener('message', oir);
  }, []);
  if (!cola?.length) return siempre ? <section className="act-cola vacia"><header><h2>WhatsApp pendientes <span>0</span></h2><p>No hay WhatsApp Web en cola.</p></header></section> : null;
  const todos = cola.length > 0 && cola.every((x) => sel.has(t9(x.telefono)));
  const marcar = (k) => setSel((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  const elegidos = cola.filter((x) => sel.has(t9(x.telefono)));
  const enviar = (lista) => { setAviso('Pidiendo al CRM que envíe…'); window.postMessage({ fuente: 'admision-st', tipo: 'cola-wsp-enviar', telefono: lista.length === 1 ? lista[0].telefono : '', telefonos: lista.map((x) => x.telefono) }, '*'); };
  const quitar = (lista) => {
    if (!lista.length) return;
    window.postMessage({ fuente: 'admision-st', tipo: 'cola-wsp-quitar', telefonos: lista.map((x) => x.telefono) }, '*');
    setAviso(`${lista.length === 1 ? lista[0].nombre || lista[0].telefono : `${lista.length} clientes`} fuera de la cola: no se les enviará el WhatsApp pendiente.`);
  };
  return (
    <section className="act-cola" aria-label="WhatsApp pendientes">
      <header><h2>WhatsApp pendientes <span>{cola.length}</span></h2>
        <p>Quedaron en cola en el masivo. Solo se envía el WhatsApp Web, con saludo (el WhatsApp del CRM y el correo ya salieron). Luego se tipifica en el CRM.</p>
        <button type="button" className="btn pri" disabled={!elegidos.length} onClick={() => enviar(elegidos)}><Icono n="whatsapp" t={16} /> Enviar {todos ? 'todos' : `seleccionados (${elegidos.length})`}</button></header>
      <div className="act-cola-barra">
        <label><input type="checkbox" checked={todos} onChange={() => setSel(todos ? new Set() : new Set(cola.map((x) => t9(x.telefono))))} /> Seleccionar todo</label>
        <button type="button" className="btn" disabled={!elegidos.length} onClick={() => quitar(elegidos)}>✕ Quitar de la cola ({elegidos.length})</button>
      </div>
      {aviso && <p className="act-cola-aviso">{aviso}</p>}
      <ul>{cola.map((x) => { const k = t9(x.telefono); return <li key={x.telefono}>
        <label className="act-cola-check"><input type="checkbox" checked={sel.has(k)} onChange={() => marcar(k)} /></label>
        <div><b>{x.nombre || x.telefono}</b><span>{[x.carrera && typeof x.carrera === 'string' ? arreglarCarrera(x.carrera) : '', x.telefono, x.fecha && `en cola desde ${fecha(x.fecha)}`, x.intentos ? '1 intento fallido' : ''].filter(Boolean).join(' · ')}</span></div>
        <button type="button" className="btn" onClick={() => enviar([x])}><Icono n="enviar" t={15} /> Enviar</button>
        <button type="button" className="btn act-cola-x" title="Quitar de la cola (ya le escribiste)" onClick={() => quitar([x])}>✕</button>
      </li>; })}</ul>
    </section>
  );
}
