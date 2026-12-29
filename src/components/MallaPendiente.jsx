import { useEffect, useState } from 'react';
import { postulantes, interacciones } from '../lib/datos.js';
import { mallaPendiente } from '../lib/masivoSeguimiento.js';
import { useApp } from './comunes.jsx';

// Botón en Inicio (Eduardo, 29-12-2026): manda en masivo solo la malla PDF a quienes recibieron «Te adjunto la malla»
// sin el archivo. La extensión busca a cada uno en el CRM, envía una línea corta con la malla y tipifica.
export default function MallaPendiente() {
  const { avisar } = useApp();
  const [van, setVan] = useState([]);
  const [estado, setEstado] = useState('');
  const [fuera, setFuera] = useState(() => new Set()); // los que desmarcaste
  const [verLista, setVerLista] = useState(true);
  const cargar = () => Promise.all([postulantes.lista(), interacciones.todas?.() ?? Promise.resolve([])]).then(([l, g]) => setVan(mallaPendiente(l, g))).catch(() => {});
  useEffect(() => { cargar(); const f = () => cargar(); window.addEventListener('st-datos-cambio', f); return () => window.removeEventListener('st-datos-cambio', f); }, []);
  useEffect(() => {
    const m = (e) => { if (e.source === window && e.data?.fuente === 'admision-st-ext' && e.data.tipo === 'cola-wsp-respuesta') setEstado(e.data.ok ? 'Partió en el CRM: mira la cápsula. Cada uno queda tipificado.' : `No partió: ${e.data.error || 'la extensión no respondió'}`); };
    window.addEventListener('message', m); return () => window.removeEventListener('message', m);
  }, []);
  if (!van.length) return null;
  const hayExt = Boolean(document.documentElement.dataset.admisionExt);
  const elegidos = van.filter((p) => !fuera.has(p.id));
  const marcar = (id) => setFuera((s0) => { const n = new Set(s0); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const iniciar = () => {
    if (!elegidos.length) return;
    if (!window.confirm(`Mandar la malla PDF a ${elegidos.length} clientes que recibieron «Te adjunto la malla» sin el archivo.\n\nA cada uno le llega «Te dejo la malla curricular en PDF de [carrera] para que la revises con calma.» y la malla. La extensión los busca en el CRM, envía y tipifica.\n\n¿Comenzar?`)) return;
    const items = elegidos.map((p) => ({ nombre: p.nombre, telefono: p.telefono, email: p.email || '', carrera: p.carreras?.nombre || p.carrera_texto || '', adjunto: 'malla', medio: 'web', origen: 'malla' }));
    window.postMessage({ fuente: 'admision-st', tipo: 'cola-wsp-agregar', items, reemplazar: true }, '*');
    setTimeout(() => window.postMessage({ fuente: 'admision-st', tipo: 'cola-wsp-enviar', telefonos: items.map((x) => x.telefono), directo: true, titulo: 'Malla pendiente' }, '*'), 600);
    setEstado('Enviando la lista al CRM…');
    avisar?.(`Malla pendiente: ${items.length} clientes enviados a la extensión`);
  };
  return (
    <section className="ms on ms-malla">
      <div className="ms-cab">
        <div><b>Malla pendiente · {van.length} cliente{van.length === 1 ? '' : 's'}</b><span>Les dijiste «Te adjunto la malla» por WhatsApp y el PDF no salió. Mándasela ahora, todos de una vez.</span></div>
        <button type="button" className="btn pri" disabled={!hayExt || !elegidos.length} onClick={iniciar}>▶ Mandar la malla ({elegidos.length})</button>
      </div>
      <div className="ms-cuerpo">
        <div className="mp-barra"><b>Elige a quiénes:</b> <button type="button" className="lnk" onClick={() => setFuera(new Set())}>Todos</button> · <button type="button" className="lnk" onClick={() => setFuera(new Set(van.map((p) => p.id)))}>Ninguno</button> · <button type="button" className="lnk" onClick={() => setVerLista(!verLista)}>{verLista ? 'Ocultar lista' : 'Ver lista'}</button></div>
        {verLista && <ul className="mp-lista">{van.map((p) => (
          <li key={p.id}><label><input type="checkbox" checked={!fuera.has(p.id)} onChange={() => marcar(p.id)} /> <b>{p.nombre}</b> <span>{p.carreras?.nombre || p.carrera_texto || 'sin carrera'} · {p.telefono}</span></label></li>
        ))}</ul>}
        <small className="suave">Necesitas la pestaña del CRM y WhatsApp Web abiertas. Sin carrera del catálogo no hay malla para mandar.</small>
        {!hayExt && <span className="ms-aviso">Necesitas la extensión instalada.</span>}
        {estado && <span className="ms-estado">{estado}</span>}
      </div>
    </section>
  );
}
