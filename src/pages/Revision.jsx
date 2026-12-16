import { useState } from 'react';
import { revision } from '../lib/datos.js';
import { useApp, useCarga, Carga } from '../components/comunes.jsx';
import { fechaHora } from '../lib/formato.js';

const OMITIR = new Set(['id', 'updated_at', 'fuente_id']);
const mostrar = (v) => (v === null || v === undefined || v === '' ? '∅' : Array.isArray(v) ? v.join(', ') : typeof v === 'object' ? JSON.stringify(v) : String(v));

export default function Revision() {
  const [tab, setTab] = useState('pendientes');
  return (
    <div className="col">
      <h1>Revisión de cambios</h1>
      <div className="aviso info">Todo cambio detectado automáticamente o propuesto por otra persona espera aquí tu aprobación. Un dato verificado nunca se reemplaza por uno secundario o pendiente sin confirmación explícita.</div>
      <div className="chips">{[['pendientes', 'Pendientes'], ['registro', 'Registro de cambios']].map(([k, v]) => <button key={k} className={`chip ${tab === k ? 'on' : ''}`} onClick={() => setTab(k)}>{v}</button>)}</div>
      {tab === 'pendientes' ? <Pendientes /> : <Registro />}
    </div>
  );
}

function Pendientes() {
  const { esEditor, avisar, recargarCatalogo, recargarPendientes } = useApp();
  const est = useCarga(() => revision.pendientes());
  async function accion(fn, msg) {
    try { await fn(); avisar(msg); est.recargar(); recargarCatalogo(); recargarPendientes(); } catch (e) {
      if (/verificado/.test(e.message)) avisar(e.message); else avisar(`Error: ${e.message}`);
    }
  }
  return <Carga estado={est}>{(cs) => cs.length ? cs.map((c) => {
    const claves = Object.keys(c.datos_propuestos).filter((k) => !OMITIR.has(k));
    return (
      <div key={c.id} className="card col">
        <div className="fila entre"><div><b>{c.clave ?? c.entidad}</b> <span className="badge">{c.entidad}</span> <span className="badge">{c.entidad_id ? 'modificación' : 'nuevo'}</span></div><span className="suave peq">{c.origen} · {fechaHora(c.detectado_at)}</span></div>
        {c.fuente_url && <a className="peq" href={c.fuente_url} target="_blank" rel="noreferrer">{c.fuente_url}</a>}
        <table className="diff"><tbody>{claves.map((k) => {
          const antes = c.datos_actuales?.[k];
          const igual = JSON.stringify(antes ?? null) === JSON.stringify(c.datos_propuestos[k] ?? null);
          return <tr key={k} style={igual ? { opacity: 0.5 } : undefined}><th style={{ width: 160 }}>{k}</th><td>{c.datos_actuales && !igual && <div className="antes">{mostrar(antes)}</div>}<div className={igual ? '' : 'despues'}>{mostrar(c.datos_propuestos[k])}</div></td></tr>;
        })}</tbody></table>
        {c.datos_actuales?.estado === 'verificado' && c.datos_propuestos.estado !== 'verificado' && <div className="aviso">El registro actual está verificado y la propuesta no. Aprobar normal lo bloqueará; usa “Forzar” solo si confirmaste el dato.</div>}
        {esEditor ? <div className="fila">
          <button className="btn pri" onClick={() => accion(() => revision.aprobar(c.id), 'Cambio aplicado')}>Aprobar</button>
          <button className="btn" onClick={() => { const m = prompt('Motivo para forzar (queda registrado):'); if (m) accion(() => revision.aprobar(c.id, true, m), 'Cambio aplicado (forzado)'); }}>Forzar</button>
          <button className="btn peligro" onClick={() => accion(() => revision.rechazar(c.id, prompt('Motivo del rechazo (opcional)') || null), 'Cambio rechazado')}>Rechazar</button>
        </div> : <div className="suave peq">Solo el editor puede aprobar.</div>}
      </div>);
  }) : <div className="vacio">No hay cambios pendientes.</div>}</Carga>;
}

function Registro() {
  const est = useCarga(() => revision.registro());
  return <Carga estado={est}>{(rs) => rs.length ? (
    <div className="card" style={{ padding: 0, overflowX: 'auto' }}><table><thead><tr><th>Fecha</th><th>Tabla</th><th>Operación</th><th>Detalle</th></tr></thead><tbody>
      {rs.map((r) => {
        const cambios = r.operacion === 'UPDATE' ? Object.keys(r.despues ?? {}).filter((k) => k !== 'updated_at' && JSON.stringify(r.antes?.[k]) !== JSON.stringify(r.despues?.[k])) : [];
        return <tr key={r.id}><td className="peq">{fechaHora(r.ocurrido_at)}</td><td>{r.tabla}</td><td><span className="badge">{r.operacion}</span></td>
          <td className="diff">{(r.despues ?? r.antes)?.nombre ?? (r.despues ?? r.antes)?.titulo ?? ''}{cambios.map((k) => <div key={k}><b>{k}:</b> <span className="antes">{mostrar(r.antes?.[k])}</span> → <span className="despues">{mostrar(r.despues?.[k])}</span></div>)}</td></tr>;
      })}
    </tbody></table></div>
  ) : <div className="vacio">Sin cambios registrados.</div>}</Carga>;
}
