import { Link, useNavigate } from 'react-router-dom';
import { postulantes, interacciones } from '../lib/datos.js';
import { useCarga, Carga, useApp } from '../components/comunes.jsx';
import { ESTADOS_POSTULANTE, fechaHora } from '../lib/formato.js';

export default function Inicio() {
  const { perfil, carreras, pendientes } = useApp();
  const nav = useNavigate();
  const lista = useCarga(() => postulantes.lista());
  const recientes = useCarga(() => interacciones.recientes());
  const hoy = new Date(); hoy.setHours(23, 59, 59, 999);

  return (
    <div className="col">
      <h1>Hola{perfil?.nombre ? `, ${perfil.nombre.split(' ')[0]}` : ''}</h1>
      {!perfil?.nombre && <div className="aviso info">Completa tu <Link to="/perfil">perfil y firma</Link> para que tus correos y propuestas salgan firmados.</div>}
      <Carga estado={lista}>{(ps) => {
        const activos = ps.filter((p) => !['matriculado', 'descartado'].includes(p.estado));
        const seguir = activos.filter((p) => p.proximo_seguimiento && new Date(p.proximo_seguimiento) <= hoy)
          .sort((a, b) => new Date(a.proximo_seguimiento) - new Date(b.proximo_seguimiento));
        const porEstado = Object.keys(ESTADOS_POSTULANTE).map((k) => [k, ps.filter((p) => p.estado === k).length]).filter(([, n]) => n);
        return (
          <>
            <div className="grid g4">
              <div className="card kpi-card"><div className="suave peq">Postulantes activos</div><div className="kpi">{activos.length}</div></div>
              <div className="card kpi-card"><div className="suave peq">Seguimientos para hoy o atrasados</div><div className="kpi">{seguir.length}</div></div>
              <div className="card kpi-card"><div className="suave peq">Matriculados</div><div className="kpi">{ps.filter((p) => p.estado === 'matriculado').length}</div></div>
              <div className="card kpi-card"><div className="suave peq">Carreras en catálogo</div><div className="kpi">{carreras.length}</div>{pendientes > 0 && <Link className="peq" to="/revision">{pendientes} cambios por revisar</Link>}</div>
            </div>
            <div className="grid g2">
              <div className="card">
                <h2>Seguimientos pendientes</h2>
                {seguir.length ? <table><tbody>{seguir.slice(0, 12).map((p) => (
                  <tr key={p.id} className="clic" onClick={() => nav(`/postulantes/${p.id}`)}>
                    <td><b>{p.nombre}</b><div className="suave peq">{p.carreras?.nombre ?? p.carrera_texto ?? ''}</div></td>
                    <td className="peq">{fechaHora(p.proximo_seguimiento)}</td>
                    <td><button className="btn peq" onClick={(e) => { e.stopPropagation(); nav(`/generador?p=${p.id}&cat=seguimiento`); }}>Redactar</button></td>
                  </tr>))}</tbody></table> : <div className="vacio">Sin seguimientos pendientes.</div>}
              </div>
              <div className="card">
                <h2>Embudo</h2>
                {porEstado.length ? <table><tbody>{porEstado.map(([k, n]) => <tr key={k}><td>{ESTADOS_POSTULANTE[k]}</td><td style={{ textAlign: 'right' }}><b>{n}</b></td></tr>)}</tbody></table> : <div className="vacio">Aún no hay postulantes. <Link to="/postulantes/nuevo">Registrar el primero</Link></div>}
              </div>
            </div>
          </>
        );
      }}</Carga>
      <div className="card">
        <h2>Actividad reciente</h2>
        <Carga estado={recientes}>{(rs) => rs.length ? (
          <ul className="timeline">{rs.map((r) => <li key={r.id}><span className="badge">{r.canal}</span> <b>{r.postulantes?.nombre}</b> · {r.tipo ?? r.asunto ?? ''} <span className="suave peq">{fechaHora(r.created_at)}</span></li>)}</ul>
        ) : <div className="vacio">Sin actividad todavía.</div>}</Carga>
      </div>
    </div>
  );
}
