import { useState, useMemo, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useApp, EstadoDato, useCarga } from '../components/comunes.jsx';
import { catalogo } from '../lib/datos.js';
import { INSTITUCIONES, normalizarTexto } from '../lib/formato.js';

export default function Catalogo() {
  const { carreras } = useApp();
  const [params] = useSearchParams();
  const nav = useNavigate();
  const [t, setT] = useState(params.get('q') ?? '');
  const [inst, setInst] = useState('');
  const [mod, setMod] = useState('');
  const [est, setEst] = useState('');
  const valores = useCarga(() => catalogo.todosValores());
  useEffect(() => { setT(params.get('q') ?? ''); }, [params]);

  const conValor = useMemo(() => {
    const m = {};
    for (const v of valores.datos ?? []) if (v.estado !== 'desactualizado') m[v.carrera_id] = (m[v.carrera_id] ?? 0) + 1;
    return m;
  }, [valores.datos]);

  const filtradas = useMemo(() => {
    const n = normalizarTexto(t);
    return carreras.filter((c) =>
      (!inst || c.institucion === inst) &&
      (!est || c.estado === est) &&
      (!mod || (mod === 'online' ? c.modalidades?.some((m) => /online/i.test(m)) : !c.modalidades?.some((m) => /online/i.test(m)))) &&
      (!n || normalizarTexto(`${c.nombre} ${c.area ?? ''} ${c.titulo ?? ''} ${c.slug}`).includes(n)));
  }, [carreras, t, inst, mod, est]);

  return (
    <div className="col">
      <h1>Carreras</h1>
      <div className="card col">
        <input value={t} onChange={(e) => setT(e.target.value)} placeholder="Buscar por nombre, área o título" autoFocus />
        <div className="chips">
          {Object.keys(INSTITUCIONES).map((k) => <Chip key={k} v={k} actual={inst} set={setInst}>{k}</Chip>)}
          <span className="suave">|</span>
          <Chip v="online" actual={mod} set={setMod}>Online</Chip>
          <Chip v="presencial" actual={mod} set={setMod}>No online</Chip>
          <span className="suave">|</span>
          <Chip v="verificado" actual={est} set={setEst}>Verificadas</Chip>
          <Chip v="pendiente" actual={est} set={setEst}>Pendientes</Chip>
        </div>
        <span className="suave peq">{filtradas.length} carreras · UST, IP y CFT se muestran por separado: sus condiciones no son intercambiables.</span>
      </div>
      <div className="card" style={{ padding: 0, overflowX: 'auto' }}>
        <table>
          <thead><tr><th>Inst.</th><th>Carrera</th><th>Duración</th><th>Modalidad / jornada</th><th>Valores</th><th>Datos</th></tr></thead>
          <tbody>{filtradas.map((c) => (
            <tr key={c.id} className="clic" onClick={() => nav(`/catalogo/${c.id}`)}>
              <td><span className="badge">{c.institucion}</span></td>
              <td><b>{c.nombre}</b>{c.titulo && <div className="suave peq">{c.titulo}</div>}</td>
              <td className="peq">{c.duracion_bimestres ? `${c.duracion_bimestres} bim.` : c.duracion_semestres ? `${c.duracion_semestres} sem.` : '—'}</td>
              <td className="peq">{[...(c.modalidades ?? []), ...(c.jornadas ?? [])].join(' · ') || '—'}</td>
              <td className="peq">{conValor[c.id] ? `${conValor[c.id]} registro(s)` : <span className="suave">Sin valores</span>}</td>
              <td><EstadoDato estado={c.estado} /></td>
            </tr>))}
          </tbody>
        </table>
        {!filtradas.length && <div className="vacio">{carreras.length ? 'Sin resultados.' : 'El catálogo está vacío. Ejecuta la carga inicial (ver docs/puesta-en-marcha.md).'}</div>}
      </div>
    </div>
  );
}

function Chip({ v, actual, set, children }) {
  return <button className={`chip ${actual === v ? 'on' : ''}`} onClick={() => set(actual === v ? '' : v)}>{children}</button>;
}
