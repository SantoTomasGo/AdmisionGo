import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { postulantes, interacciones } from '../lib/datos.js';
import { useApp } from '../components/comunes.jsx';
import Icono from '../components/Icono.jsx';
import { normalizarTexto, fechaHora, ESTADOS_POSTULANTE } from '../lib/formato.js';

const CANAL = { whatsapp: 'WhatsApp', outlook: 'Correo', llamada: 'Llamada', nota: 'Nota', sistema: 'Registro' };
const ACCESOS = [
  ['/atender', 'enviar', 'Enviar información', 'Propuesta, WhatsApp o correo en 4 pasos', 'pri'],
  ['/postulantes', 'personas', 'Postulantes', 'Buscar, registrar y ver historial'],
  ['/carreras', 'birrete', 'Carreras y valores', 'Duración, título, matrícula y arancel'],
  ['/mensajes', 'mensajes', 'Mensajes listos', 'Textos para cada etapa del proceso'],
];

export default function Inicio() {
  const { perfil, carreras } = useApp();
  const nav = useNavigate();
  const [lista, setLista] = useState([]);
  const [mov, setMov] = useState([]);
  const [q, setQ] = useState('');
  useEffect(() => { postulantes.lista().then(setLista); interacciones.recientes().then(setMov); }, []);

  const res = useMemo(() => {
    const n = normalizarTexto(q).trim();
    if (n.length < 2) return null;
    const d = n.replace(/\D/g, '');
    return {
      p: lista.filter((x) => normalizarTexto(`${x.nombre} ${x.email ?? ''}`).includes(n) || (d.length > 3 && `${x.rut ?? ''}${x.telefono ?? ''}`.replace(/\D/g, '').includes(d))).slice(0, 5),
      c: carreras.filter((c) => normalizarTexto(`${c.nombre} ${c.titulo ?? ''}`).includes(n)).slice(0, 5),
    };
  }, [q, lista, carreras]);

  const finDia = new Date(); finDia.setHours(23, 59, 59);
  const hoy = lista.filter((p) => p.proximo_seguimiento && new Date(p.proximo_seguimiento) <= finDia && !['matriculado', 'descartado'].includes(p.estado))
    .sort((a, b) => new Date(a.proximo_seguimiento) - new Date(b.proximo_seguimiento));

  return (
    <div className="inicio">
      <section className="portada">
        <h1>Hola, {perfil.nombre.split(' ')[0]}</h1>
        <div className="buscador">
          <Icono n="buscar" />
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Busca un postulante (nombre, RUT, teléfono) o una carrera" />
        </div>
        {res && (
          <div className="resultados">
            {res.p.map((p) => <button key={p.id} onClick={() => nav(`/postulantes/${p.id}`)}><Icono n="usuario" t={16} /><b>{p.nombre}</b><span>{p.carreras?.nombre ?? 'Sin carrera'}</span></button>)}
            {res.c.map((c) => <button key={c.id} onClick={() => nav(`/carreras?id=${encodeURIComponent(c.id)}`)}><Icono n="birrete" t={16} /><b>{c.nombre}</b><span>{c.institucion}{c.modalidades?.length ? ` · ${c.modalidades.join(', ')}` : ''}</span></button>)}
            {!res.p.length && !res.c.length && <div className="nada">No hay coincidencias. <Link to={`/atender?nombre=${encodeURIComponent(q)}`}>Atender como postulante nuevo</Link></div>}
          </div>
        )}
      </section>

      <section className="accesos">
        {ACCESOS.map(([to, ic, t, d, cl]) => (
          <Link key={to} to={to} className={`acceso ${cl ?? ''}`}><Icono n={ic} t={28} /><b>{t}</b><span>{d}</span></Link>
        ))}
      </section>

      {(hoy.length > 0 || mov.length > 0) && (
        <section className="dos-col">
          {hoy.length > 0 && (
            <div className="panel">
              <h2><Icono n="reloj" t={18} /> Para contactar hoy</h2>
              {hoy.slice(0, 8).map((p) => (
                <div key={p.id} className="fila-lista">
                  <Link to={`/postulantes/${p.id}`}><b>{p.nombre}</b><span>{p.carreras?.nombre ?? ''} · {fechaHora(p.proximo_seguimiento)}</span></Link>
                  <button className="btn peq" onClick={() => nav(`/atender?p=${p.id}&tipo=seguimiento`)}>Contactar</button>
                </div>
              ))}
            </div>
          )}
          {mov.length > 0 && (
            <div className="panel">
              <h2><Icono n="mensajes" t={18} /> Últimos movimientos</h2>
              {mov.slice(0, 8).map((m) => (
                <Link key={m.id} to={`/postulantes/${m.postulante_id}`} className="fila-lista">
                  <span className={`canal ${m.canal}`}>{CANAL[m.canal] ?? m.canal}</span>
                  <span className="crece"><b>{m.postulantes?.nombre}</b><span>{m.asunto ?? m.contenido?.slice(0, 60)}</span></span>
                  <span className="suave peq">{fechaHora(m.created_at)}</span>
                </Link>
              ))}
            </div>
          )}
        </section>
      )}
      {lista.length > 0 && (
        <section className="resumen">
          {Object.entries(ESTADOS_POSTULANTE).map(([k, t]) => [k, t, lista.filter((p) => p.estado === k).length]).filter(([, , n]) => n).map(([k, t, n]) => (
            <Link key={k} to={`/postulantes?estado=${k}`}><b>{n}</b><span>{t}</span></Link>
          ))}
        </section>
      )}
    </div>
  );
}
