import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { postulantes } from '../lib/datos.js';
import { useCarga, Carga } from '../components/comunes.jsx';
import { ESTADOS_POSTULANTE, fechaHora, normalizarTexto } from '../lib/formato.js';
import { formatearRut } from '../lib/rut.js';

export default function Postulantes() {
  const nav = useNavigate();
  const lista = useCarga(() => postulantes.lista());
  const [t, setT] = useState('');
  const [estado, setEstado] = useState('activos');

  function exportarCsv(ps) {
    const cols = ['nombre', 'rut', 'telefono', 'email', 'institucion', 'sede', 'jornada', 'modalidad', 'estado', 'proximo_seguimiento', 'crm_externo_id'];
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = [cols.concat('carrera').join(';'), ...ps.map((p) => cols.map((c) => esc(p[c])).concat(esc(p.carreras?.nombre ?? p.carrera_texto)).join(';'))].join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `postulantes-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  }

  return <Carga estado={lista}>{(ps) => tabla(ps)}</Carga>;

  function tabla(ps) {
    const filtrados = ps.filter((p) => {
      if (estado === 'activos' && ['matriculado', 'descartado'].includes(p.estado)) return false;
      if (estado !== 'activos' && estado !== 'todos' && p.estado !== estado) return false;
      if (!t) return true;
      const n = normalizarTexto(t);
      return normalizarTexto(`${p.nombre} ${p.rut} ${p.telefono} ${p.email} ${p.carreras?.nombre ?? p.carrera_texto}`).includes(n);
    });
    return (
      <div className="col">
        <div className="fila entre"><h1>Postulantes</h1>
          <div className="fila"><button className="btn" onClick={() => exportarCsv(filtrados)}>Exportar CSV</button><button className="btn pri" onClick={() => nav('/postulantes/nuevo')}>+ Nuevo</button></div>
        </div>
        <div className="fila">
          <input style={{ maxWidth: 360 }} value={t} onChange={(e) => setT(e.target.value)} placeholder="Nombre, RUT, teléfono, correo o carrera" autoFocus />
          <select style={{ maxWidth: 200 }} value={estado} onChange={(e) => setEstado(e.target.value)}>
            <option value="activos">Activos</option><option value="todos">Todos</option>
            {Object.entries(ESTADOS_POSTULANTE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <span className="suave peq">{filtrados.length} de {ps.length}</span>
        </div>
        <div className="card" style={{ padding: 0, overflowX: 'auto' }}>
          {filtrados.length ? <table><thead><tr><th>Nombre</th><th>Carrera</th><th>Estado</th><th>Próximo seguimiento</th><th>Contacto</th></tr></thead><tbody>
            {filtrados.map((p) => (
              <tr key={p.id} className="clic" onClick={() => nav(`/postulantes/${p.id}`)}>
                <td><b>{p.nombre}</b><div className="suave peq">{formatearRut(p.rut)}</div></td>
                <td>{p.carreras?.nombre ?? p.carrera_texto ?? '—'}<div className="suave peq">{[p.carreras?.institucion ?? p.institucion, p.sede, p.jornada].filter(Boolean).join(' · ')}</div></td>
                <td><span className="badge">{ESTADOS_POSTULANTE[p.estado]}</span></td>
                <td className="peq">{fechaHora(p.proximo_seguimiento)}</td>
                <td className="peq">{p.telefono}<div className="suave">{p.email}</div></td>
              </tr>))}
          </tbody></table> : <div className="vacio">No hay postulantes con ese filtro.</div>}
        </div>
      </div>
    );
  }
}
