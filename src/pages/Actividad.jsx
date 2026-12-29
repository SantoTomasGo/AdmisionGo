import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { interacciones } from '../lib/datos.js';
import Icono from '../components/Icono.jsx';
import ColaWsp from '../components/ColaWsp.jsx';
import { coincideTelefono } from '../lib/formato.js';
import BotonClaude from '../components/BotonClaude.jsx';

// Actividad (23-12-2026): todo lo que se ha hecho, uno a uno y masivo (recorrido), día a día.
// Lee las gestiones guardadas en este equipo; nada sale del navegador.
const CANALES = {
  whatsapp: ['WhatsApp Web', '#1F7A4D'],
  whatsapp_crm: ['WhatsApp CRM', '#008272'],
  outlook: ['Correo', '#2F5FA7'],
  tipificacion: ['Tipificación CRM', '#F26549'],
  llamada: ['Llamada', '#6B5BA8'],
  nota: ['Nota', '#6B7773'],
  sistema: ['Registro', '#6B7773'],
};
const PERIODOS = [['hoy', 'Hoy'], ['ayer', 'Ayer'], ['7', '7 días'], ['30', '30 días'], ['todo', 'Todo']];
const ORIGENES = [['', 'Todo'], ['uno a uno', 'Uno a uno'], ['masivo', 'Masivo (recorrido)'], ['sin', 'Sin dato (antes del 23-12)']];
const claseDe = (i) => (i.tipo === 'tipificacion' ? 'tipificacion' : CANALES[i.canal] ? i.canal : 'sistema');
const dia = (iso) => new Date(iso).toLocaleDateString('sv-SE');
const hora = (iso) => new Date(iso).toLocaleTimeString('es-CL', { hourCycle: 'h23', hour: '2-digit', minute: '2-digit' });
const diaLargo = (d) => new Date(`${d}T12:00:00`).toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' });

function desde(periodo) {
  const h = new Date(); h.setHours(0, 0, 0, 0);
  if (periodo === 'hoy') return [h, null];
  if (periodo === 'ayer') { const a = new Date(h); a.setDate(a.getDate() - 1); return [a, h]; }
  if (periodo === 'todo') return [null, null];
  const a = new Date(h); a.setDate(a.getDate() - Number(periodo) + 1); return [a, null];
}

export default function Actividad() {
  // Tipificar siempre (Eduardo, 29-12-2026): desde cada gestión se puede tipificar en el CRM con el flujo completo.
  const [tipificando, setTipificando] = useState({});
  const tipificarCrm = (i) => {
    const p = i.postulante; const correo = /correo|outlook/i.test(`${i.canal} ${i.asunto}`);
    const texto = String(i.contenido || '').replace(/^Mensaje listo en el chat \(lo envía el ejecutivo\)\.\s*/, '').trim();
    window.postMessage({ fuente: 'admision-st', tipo: 'crm-finalizar', telefono: p.telefono, nombre: p.nombre, estado: 'Contactado', motivo: '', nota: `${correo ? 'Correo' : 'WhatsApp Web'} enviado desde AdmisionGo (${new Date(i.created_at).toLocaleString('es-CL', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })})${texto ? `:\n${texto.slice(0, 1500)}` : '.'}` }, '*');
    interacciones.registrar({ postulante_id: i.postulante_id, canal: 'sistema', tipo: 'tipificacion', asunto: 'Tipificado en el CRM', contenido: `Contactado (${correo ? 'Correo' : 'WhatsApp'})` }).catch(() => {});
    setTipificando((a) => ({ ...a, [i.id]: 'Tipificando en el CRM…' }));
  };
  const [todas, setTodas] = useState(null);
  const [periodo, setPeriodo] = useState('hoy');
  const [origen, setOrigen] = useState('');
  const [canal, setCanal] = useState('');
  const [q, setQ] = useState('');
  // WhatsApp pendientes del masivo (cola de la extensión): se ven aquí y se envían uno o todos (23-12-2026).
  const [cola, setCola] = useState(null);
  const [avisoCola, setAvisoCola] = useState('');
  useEffect(() => {
    const oir = (e) => {
      if (e.source !== window || e.data?.fuente !== 'admision-st-ext') return;
      if (e.data.tipo === 'cola-wsp') setCola(e.data.cola || []);
      if (e.data.tipo === 'cola-wsp-respuesta') setAvisoCola(e.data.ok ? 'Listo: el CRM está enviando. Míralo en la pestaña del CRM; la lista se actualiza sola.' : (e.data.error || 'La extensión no respondió.'));
    };
    window.addEventListener('message', oir);
    window.postMessage({ fuente: 'admision-st', tipo: 'cola-wsp-pedir' }, '*');
    return () => window.removeEventListener('message', oir);
  }, []);
  const enviarCola = (telefono = '') => { setAvisoCola('Pidiendo al CRM que envíe…'); window.postMessage({ fuente: 'admision-st', tipo: 'cola-wsp-enviar', telefono }, '*'); };

  useEffect(() => {
    const cargar = () => interacciones.todas().then(setTodas).catch(() => setTodas([]));
    cargar();
    // Lo que llega desde la extensión (tipificaciones, WhatsApp del CRM) aparece sin recargar.
    window.addEventListener('st-datos-externos', cargar);
    const t = setInterval(cargar, 30000);
    return () => { window.removeEventListener('st-datos-externos', cargar); clearInterval(t); };
  }, []);

  const lista = useMemo(() => {
    if (!todas) return [];
    const [a, b] = desde(periodo);
    const txt = q.trim().toLowerCase();
    return todas.filter((i) => {
      const f = new Date(i.created_at);
      if (a && f < a) return false;
      if (b && f >= b) return false;
      if (origen === 'sin' ? i.origen : origen && i.origen !== origen) return false;
      if (canal && claseDe(i) !== canal) return false;
      if (txt && !coincideTelefono(q, i.postulante?.telefono) && !`${i.postulante?.nombre ?? ''} ${i.postulante?.telefono ?? ''} ${i.asunto ?? ''} ${i.contenido ?? ''}`.toLowerCase().includes(txt)) return false;
      return true;
    });
  }, [todas, periodo, origen, canal, q]);

  const cuenta = (fn) => lista.filter(fn).length;
  const kpis = [
    ['Gestiones', lista.length, '#004F45'],
    ['Leads distintos', new Set(lista.map((i) => i.postulante_id)).size, '#00362F'],
    ['WhatsApp Web', cuenta((i) => claseDe(i) === 'whatsapp'), CANALES.whatsapp[1]],
    ['WhatsApp CRM', cuenta((i) => claseDe(i) === 'whatsapp_crm'), CANALES.whatsapp_crm[1]],
    ['Correos', cuenta((i) => claseDe(i) === 'outlook'), CANALES.outlook[1]],
    ['Tipificados', cuenta((i) => claseDe(i) === 'tipificacion'), CANALES.tipificacion[1]],
  ];
  const porDia = useMemo(() => {
    const m = new Map();
    for (const i of lista) { const d = dia(i.created_at); if (!m.has(d)) m.set(d, []); m.get(d).push(i); }
    return [...m.entries()];
  }, [lista]);

  return (
    <section className="actividad">
      <header className="act-cab">
        <div>
          <h1>Actividad</h1>
          <p>Todo lo que has hecho, uno a uno y con el recorrido masivo. Se actualiza solo.</p>
        </div>
        <label className="act-buscar"><Icono n="buscar" t={16} /><input type="search" placeholder="Buscar nombre, teléfono o mensaje" value={q} onChange={(e) => setQ(e.target.value)} /></label>
      </header>

      <div className="act-filtros">
        <div className="chips" role="group" aria-label="Período">{PERIODOS.map(([id, t]) => <button key={id} type="button" className={`chip${periodo === id ? ' on' : ''}`} onClick={() => setPeriodo(id)}>{t}</button>)}</div>
        <div className="chips" role="group" aria-label="Origen">{ORIGENES.map(([id, t]) => <button key={id} type="button" className={`chip${origen === id ? ' on' : ''}`} onClick={() => setOrigen(id)}>{t}</button>)}</div>
        <div className="chips" role="group" aria-label="Canal">
          <button type="button" className={`chip${canal === '' ? ' on' : ''}`} onClick={() => setCanal('')}>Todos los canales</button>
          {Object.entries(CANALES).filter(([id]) => id !== 'sistema').map(([id, [t]]) => <button key={id} type="button" className={`chip${canal === id ? ' on' : ''}`} onClick={() => setCanal(id)}>{t}</button>)}
        </div>
      </div>

      <ColaWsp />

      <div className="act-kpis">{kpis.map(([t, n, color]) => <div key={t} className="act-kpi" style={{ '--k': color }}><b>{n}</b><span>{t}</span></div>)}</div>

      {todas === null ? <p className="act-vacio">Cargando…</p> : !lista.length ? <p className="act-vacio">No hay gestiones con estos filtros.</p> : porDia.map(([d, items]) => {
        const masivo = items.filter((i) => i.origen === 'masivo').length, uno = items.filter((i) => i.origen === 'uno a uno').length;
        return (
          <div key={d} className="act-dia">
            <h2><span>{diaLargo(d)}</span><small>{items.length} gestiones{uno || masivo ? ` · ${uno} uno a uno · ${masivo} masivo` : ''}</small></h2>
            <ol className="act-linea">
              {items.map((i) => {
                const [t, color] = CANALES[claseDe(i)];
                return (
                  <li key={i.id ?? `${i.created_at}${i.postulante_id}`} style={{ '--c': color }}>
                    <time>{hora(i.created_at)}</time>
                    <div className="act-item">
                      <div className="act-fila">
                        {i.postulante ? <Link to={`/postulantes/${i.postulante_id}`}>{i.postulante.nombre}</Link> : <b>(postulante eliminado)</b>}
                        <span className="act-canal">{t}</span>
                        {i.postulante && <BotonClaude chico nombre={i.postulante.nombre} telefono={i.postulante.telefono} email={i.postulante.email || ''} postulanteId={i.postulante.id || ''} />}
                        {i.postulante && /preparad|enviad|respuesta|correo|mensaje/i.test(i.asunto || '') && !/tipificad/i.test(i.asunto || '') && <button type="button" className="btn" style={{ padding: "3px 9px", fontSize: 12 }} title="Deja el lead como Contactado en el CRM con este mensaje como nota (la extensión abre el lead y lo tipifica)" onClick={() => tipificarCrm(i)}>{tipificando[i.id] || 'Tipificar en CRM'}</button>}
                        {i.origen && <span className={`act-origen ${i.origen === 'masivo' ? 'm' : 'u'}`}>{i.origen === 'masivo' ? 'Masivo' : 'Uno a uno'}</span>}
                      </div>
                      {i.asunto && <p className="act-asunto">{i.asunto}</p>}
                      {i.contenido && <details><summary>Ver mensaje</summary><pre>{i.contenido}</pre></details>}
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        );
      })}
    </section>
  );
}
