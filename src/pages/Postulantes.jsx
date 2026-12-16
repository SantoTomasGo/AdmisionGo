import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { postulantes } from '../lib/datos.js';
import Icono from '../components/Icono.jsx';
import { ESTADOS_POSTULANTE, normalizarTexto, fecha } from '../lib/formato.js';
import { formatearRut } from '../lib/rut.js';

const GRUPOS = [
  ['todos', 'Todos', () => true],
  ['hoy', 'Contactar hoy', (p) => p.proximo_seguimiento && new Date(p.proximo_seguimiento) <= finDeHoy() && !['matriculado', 'descartado'].includes(p.estado)],
  ['proceso', 'En proceso', (p) => !['matriculado', 'descartado'].includes(p.estado)],
  ['matriculado', 'Matriculados', (p) => p.estado === 'matriculado'],
];
function finDeHoy() { const d = new Date(); d.setHours(23, 59, 59); return d; }

export default function Postulantes() {
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [lista, setLista] = useState(null);
  const [q, setQ] = useState('');
  const [grupo, setGrupo] = useState('todos');
  const estado = params.get('estado');
  useEffect(() => { postulantes.lista().then(setLista); }, []);

  const filtrados = useMemo(() => {
    if (!lista) return [];
    const n = normalizarTexto(q).trim();
    const d = n.replace(/\D/g, '');
    const f = GRUPOS.find((g) => g[0] === grupo)[2];
    return lista.filter((p) => f(p) && (!estado || p.estado === estado) && (!n || normalizarTexto(`${p.nombre} ${p.email ?? ''} ${p.carreras?.nombre ?? ''}`).includes(n) || (d.length > 3 && `${p.rut ?? ''}${p.telefono ?? ''}`.replace(/\D/g, '').includes(d))));
  }, [lista, q, grupo, estado]);

  if (!lista) return <div className="vacio">Cargando…</div>;
  return (
    <div className="col">
      <div className="titulo-fila">
        <h1>Postulantes</h1>
        <button className="btn pri" onClick={() => nav('/atender')}><Icono n="mas" t={16} /> Atender postulante nuevo</button>
      </div>
      <div className="buscador chico"><Icono n="buscar" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nombre, RUT, teléfono, correo o carrera" /></div>
      <div className="chips">
        {GRUPOS.map(([id, t]) => <button key={id} className={`chip ${grupo === id ? 'on' : ''}`} onClick={() => setGrupo(id)}>{t}</button>)}
        {estado && <Link className="chip on" to="/postulantes">{ESTADOS_POSTULANTE[estado]} ✕</Link>}
      </div>
      {lista.length === 0 ? (
        <div className="invita"><p>Aún no tienes postulantes. Se registran solos cuando les envías información.</p><button className="btn pri" onClick={() => nav('/atender')}>Atender al primero</button></div>
      ) : (
        <div className="tarjetas">
          {filtrados.map((p) => (
            <div key={p.id} className="tarjeta-p" onClick={() => nav(`/postulantes/${p.id}`)}>
              <div className="crece"><b>{p.nombre}</b><span>{p.carreras?.nombre ?? 'Sin carrera elegida'}</span><span className="suave peq">{[p.telefono, p.rut && formatearRut(p.rut)].filter(Boolean).join(' · ')}</span></div>
              <div className="der"><span className={`estado e-${p.estado}`}>{ESTADOS_POSTULANTE[p.estado] ?? 'Nuevo'}</span>{p.proximo_seguimiento && <span className="suave peq">Contactar: {fecha(p.proximo_seguimiento)}</span>}</div>
              <button className="btn peq" onClick={(e) => { e.stopPropagation(); nav(`/atender?p=${p.id}`); }}><Icono n="enviar" t={14} /> Enviar</button>
            </div>
          ))}
          {!filtrados.length && <p className="suave">Nadie coincide con la búsqueda.</p>}
        </div>
      )}
    </div>
  );
}
