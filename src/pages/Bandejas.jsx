import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../components/comunes.jsx';
import Icono from '../components/Icono.jsx';
import { PRIORIDADES, ordenar, enlaceAtender, nueve } from '../lib/bandejas.js';

// Bandejas del CRM (Eduardo, 23-12-2026): Outbound y Meta en un solo lugar, ordenadas por urgencia, con
// qué decir y un botón para atender. Los datos los lee la extensión desde el CRM y quedan solo en este
// navegador (nunca en GitHub). Sin IA: reglas fijas en src/lib/bandejas.js.
const CLAVE = 'st-admision-bandejas';
const CLAVE_HECHO = 'st-admision-bandejas-hecho';
const leerLocal = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const hoy = () => new Date().toLocaleDateString('sv-SE');
const haceTexto = (ms) => { const min = Math.round((Date.now() - ms) / 60000); return min < 60 ? `hace ${Math.max(1, min)} min` : min < 1440 ? `hace ${Math.round(min / 60)} h` : `hace ${Math.round(min / 1440)} días`; };
const recorte = (t, n = 160) => { const s = String(t || '').replace(/\s+/g, ' ').trim(); return s.length > n ? `${s.slice(0, n)}…` : s; };

export default function Bandejas() {
  const { perfil } = useApp();
  const [datos, setDatos] = useState(() => leerLocal(CLAVE, {}));
  const [hecho, setHecho] = useState(() => { const h = leerLocal(CLAVE_HECHO, {}); return h.fecha === hoy() ? h : { fecha: hoy(), tel: {} }; });
  const [origen, setOrigen] = useState('');
  const [filtro, setFiltro] = useState('');
  const [q, setQ] = useState('');
  const [abierto, setAbierto] = useState('');
  const [aviso, setAviso] = useState('');
  const [conExt, setConExt] = useState(false);

  useEffect(() => {
    const oir = (e) => {
      if (e.source !== window || e.data?.fuente !== 'admision-st-ext') return;
      if (e.data.tipo === 'bandejas') {
        setConExt(true);
        const b = e.data.bandejas || {};
        if (Object.keys(b).length) { setDatos(b); localStorage.setItem(CLAVE, JSON.stringify(b)); setAviso(''); }
      }
      if (e.data.tipo === 'bandejas-respuesta') setAviso(e.data.ok ? 'Leyendo el CRM en una pestaña aparte (solo lee, no cambia nada). Al terminar vuelve aquí sola y la lista se actualiza.' : (e.data.error || 'La extensión no respondió: actualízala y recarga esta página.'));
    };
    window.addEventListener('message', oir);
    window.postMessage({ fuente: 'admision-st', tipo: 'bandejas-pedir' }, '*');
    return () => window.removeEventListener('message', oir);
  }, []);

  const leer = (cola) => { setAviso('Pidiendo a la extensión que lea el CRM…'); window.postMessage({ fuente: 'admision-st', tipo: 'bandejas-leer', cola }, '*'); };
  const marcar = (l) => {
    const k = nueve(l.telefono);
    const n = { fecha: hoy(), tel: { ...hecho.tel } };
    if (n.tel[k]) delete n.tel[k]; else n.tel[k] = Date.now();
    setHecho(n); localStorage.setItem(CLAVE_HECHO, JSON.stringify(n));
  };

  const todos = useMemo(() => ordenar(datos, perfil?.nombre || ''), [datos, perfil?.nombre]);
  const visibles = todos.filter((l) => (!origen || l.origen === origen)
    && (!q || `${l.nombre} ${l.telefono} ${l.carrera} ${l.email}`.toLowerCase().includes(q.toLowerCase())));
  const pendientes = visibles.filter((l) => !hecho.tel[nueve(l.telefono)]);
  const hechos = visibles.filter((l) => hecho.tel[nueve(l.telefono)]);
  const conteo = Object.fromEntries(PRIORIDADES.map(([id]) => [id, pendientes.filter((l) => l.prioridad === id).length]));
  const lista = pendientes.filter((l) => (filtro ? l.prioridad === filtro : l.prioridad !== 'cerrado'));
  const fechas = ['outbound', 'meta'].map((o) => datos?.[o]?.fecha && `${o === 'meta' ? 'Meta' : 'Outbound'} ${haceTexto(datos[o].fecha)}`).filter(Boolean);
  const viejo = ['outbound', 'meta'].some((o) => !datos?.[o]?.fecha || Date.now() - datos[o].fecha > 4 * 3600e3);

  const tarjeta = (l) => {
    const p = PRIORIDADES.find(([id]) => id === l.prioridad);
    const k = `${l.origen}|${nueve(l.telefono)}|${l.carrera}`;
    const ult = l.ultIn || l.ultimoMsg;
    return (
      <li key={k} className="bj-lead" style={{ '--p': p?.[3] }}>
        <div className="bj-cab">
          <div>
            <b>{l.nombre || l.telefono}</b>
            <span className="bj-meta">{[l.carrera, l.origen === 'meta' ? `Meta${l.canal ? ` · ${l.canal}` : ''}` : 'Outbound', `CRM: ${l.columna}`].filter(Boolean).join(' · ')}</span>
          </div>
          <span className="bj-prio">{p?.[1]}</span>
        </div>
        {ult && <p className="bj-ult">{ult.dir === 'in' ? (ult.formulario ? '📝 Llenó el formulario' : '💬 Escribió') : '↗ Le enviamos'} {ult.hace}: «{recorte(ult.texto)}»</p>}
        <p className="bj-sug"><b>Qué hacer:</b> {l.motivo} {l.comoEscribir}</p>
        {l.asesoresPrevios.length > 0 && <p className="bj-nota">Lo atendió antes: {l.asesoresPrevios.join(', ')}. Preséntate tú y retoma desde donde quedó.</p>}
        {l.ofertas.length > 0 && <p className="bj-nota bj-ojo">Le ofrecieron «{l.ofertas.join('», «')}». Confirma que siga vigente antes de repetirlo.</p>}
        <div className="bj-acc">
          {l.prioridad !== 'cerrado' && <Link className="btn pri" to={enlaceAtender(l)}><Icono n="enviar" t={15} /> Atender en Enviar</Link>}
          <button type="button" className="btn" onClick={() => setAbierto(abierto === k ? '' : k)}><Icono n="mensajes" t={15} /> {abierto === k ? 'Ocultar' : 'Ver'} conversación ({l.mensajes?.length || 0})</button>
          <button type="button" className="btn" onClick={() => navigator.clipboard?.writeText(l.telefono)}><Icono n="copiar" t={15} /> Copiar teléfono</button>
          <button type="button" className={`btn${hecho.tel[nueve(l.telefono)] ? ' on' : ''}`} onClick={() => marcar(l)}><Icono n="check" t={15} /> {hecho.tel[nueve(l.telefono)] ? 'Hecho hoy (deshacer)' : 'Marcar hecho hoy'}</button>
        </div>
        {abierto === k && <ol className="bj-chat">{(l.mensajes || []).map((x, i) => <li key={i} className={x.dir === 'in' ? 'in' : 'out'}><span>{x.dir === 'in' ? (x.formulario ? 'Formulario' : 'Lead') : (x.plantilla ? `Plantilla ${x.plantilla}` : 'Santo Tomás')}{x.canal ? ` · ${x.canal}` : ''} · {x.hace}</span>{x.texto}</li>)}{!l.mensajes?.length && <li className="out"><span>Sin mensajes</span>{(l.avisos || []).join(' ')}</li>}</ol>}
      </li>
    );
  };

  return (
    <div className="bj">
      <header className="act-cab">
        <div>
          <h1>Bandejas del CRM</h1>
          <p>Tus leads de Outbound y Meta ordenados por urgencia, con qué responder. Leídos del CRM por la extensión; quedan solo en este navegador. <Link to="/guia">Guía de uso diario</Link></p>
        </div>
        <label className="act-buscar"><Icono n="buscar" t={16} /><input type="search" placeholder="Buscar nombre, teléfono o carrera" value={q} onChange={(e) => setQ(e.target.value)} /></label>
      </header>

      <div className="bj-barra">
        <button type="button" className="btn pri" onClick={() => leer(['outbound', 'meta'])}><Icono n="actualizar" t={16} /> Actualizar Outbound y Meta</button>
        <button type="button" className="btn" onClick={() => leer(['outbound'])}>Solo Outbound</button>
        <button type="button" className="btn" onClick={() => leer(['meta'])}>Solo Meta</button>
        <span className="bj-fecha">{fechas.length ? `Leído: ${fechas.join(' · ')}` : 'Aún no se han leído las bandejas.'}{viejo && fechas.length ? ' · conviene actualizar' : ''}</span>
      </div>
      {aviso && <p className="act-cola-aviso">{aviso}</p>}
      {!conExt && !todos.length && <p className="act-cola-aviso">Necesitas la extensión AdmisionGo activa y la sesión iniciada en el CRM. Luego presiona «Actualizar Outbound y Meta».</p>}

      <div className="chips" role="group" aria-label="Origen">
        {[['', 'Todas'], ['outbound', 'Outbound'], ['meta', 'Meta']].map(([id, t]) => <button key={id} type="button" className={`chip${origen === id ? ' on' : ''}`} onClick={() => setOrigen(id)}>{t}</button>)}
      </div>
      <div className="bj-prios">
        {PRIORIDADES.map(([id, t, d, c]) => <button key={id} type="button" title={d} className={`bj-kpi${filtro === id ? ' on' : ''}`} style={{ '--p': c }} onClick={() => setFiltro(filtro === id ? '' : id)}><b>{conteo[id]}</b><span>{t}</span></button>)}
      </div>

      <ul className="bj-lista">{lista.map(tarjeta)}</ul>
      {!lista.length && todos.length > 0 && <p className="vacio">Nada pendiente en este filtro. 🎉</p>}
      {hechos.length > 0 && <details className="bj-hechos"><summary>Hechos hoy ({hechos.length})</summary><ul className="bj-lista">{hechos.map(tarjeta)}</ul></details>}
    </div>
  );
}
