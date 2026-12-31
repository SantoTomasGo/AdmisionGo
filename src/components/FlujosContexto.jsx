import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from './comunes.jsx';
import { PRIORIDADES, ordenar } from '../lib/bandejas.js';

// Flujos por contexto en la pestaña WhatsApp (Eduardo, 31-12-2026: «todo eso debería estar en la misma pestaña de wsp,
// así puedo generar flujos en relación a esos contextos»). Usa la misma lectura de Bandejas del CRM (Outbound y Meta).
const CLAVE = 'st-admision-bandejas';
const leer = () => { try { return JSON.parse(localStorage.getItem(CLAVE)) || {}; } catch { return {}; } };
const SIN_FLUJO = ['baja', 'auto', 'cerrado', 'esperar'];

export default function FlujosContexto() {
  const { perfil, avisar } = useApp();
  const [datos, setDatos] = useState(leer);
  const [noContactar, setNoContactar] = useState({});
  useEffect(() => {
    const oir = (e) => {
      if (e.source !== window || e.data?.fuente !== 'admision-st-ext') return;
      if (e.data.tipo === 'bandejas') { const b = e.data.bandejas || {}; if (Object.keys(b).length) setDatos(b); }
      if (e.data.tipo === 'no-contactar') setNoContactar(e.data.lista || {});
    };
    addEventListener('message', oir);
    window.postMessage({ fuente: 'admision-st', tipo: 'bandejas-pedir' }, '*');
    return () => removeEventListener('message', oir);
  }, []);
  const todos = useMemo(() => ordenar(datos, perfil?.nombre || '', noContactar, []), [datos, perfil?.nombre, noContactar]);
  const pendientes = (id) => todos.filter((l) => l.prioridad === id && !l.noTrabajar && l.telefono);
  const aCola = (id, titulo) => {
    const xs = pendientes(id);
    if (!xs.length) { avisar?.(`«${titulo}» no tiene clientes para trabajar ahora.`); return; }
    window.postMessage({ fuente: 'admision-st', tipo: 'cola-wsp-agregar', items: xs.map((l) => ({ nombre: l.nombre || '', telefono: l.telefono, email: l.email || '', carrera: typeof l.carrera === 'string' ? l.carrera : '' })) }, '*');
    avisar?.(`${xs.length} cliente(s) de «${titulo}» en WhatsApp pendientes. Revísalos antes de enviar.`);
  };
  return (
    <section className="ini-card fc" aria-label="Flujos por contexto">
      <div className="pr-cab"><div><h2>Flujos por contexto del CRM</h2><p>Los clientes de tus bandejas Outbound y Meta, separados por lo que necesitan. Elige un grupo y ponlo en WhatsApp pendientes, o ábrelo para verlo uno a uno.</p></div></div>
      {!todos.length && <p className="fc-vacio">Todavía no hay lectura de bandejas. Ábrela en <Link to="/bandejas">Bandejas</Link> con «Leer bandejas»; después aparece aquí.</p>}
      {todos.length > 0 && (
        <div className="fc-grilla">
          {PRIORIDADES.map(([id, t, d, c]) => {
            const n = todos.filter((l) => l.prioridad === id).length;
            const trabajable = !SIN_FLUJO.includes(id);
            return (
              <div key={id} className={`fc-carta${n ? '' : ' cero'}`} style={{ '--p': c }}>
                <b>{n}</b><span>{t}</span><small>{d}</small>
                <div className="fc-acc">
                  <Link to={`/bandejas?filtro=${id}`} className="lnk">Ver clientes</Link>
                  {trabajable && n > 0 && <button type="button" className="btn peq" onClick={() => aCola(id, t)} title="Los deja en «WhatsApp pendientes»: tú eliges a quién enviar">A WhatsApp pendientes ({pendientes(id).length})</button>}
                  {!trabajable && <em>{id === 'baja' ? 'No se contacta' : id === 'esperar' ? 'Esperar 48 h' : id === 'auto' ? 'No trabajar' : 'Cerrado'}</em>}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
