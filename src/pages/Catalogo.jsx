import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { catalogo } from '../lib/datos.js';
import { useApp, EstadoDato } from '../components/comunes.jsx';
import Icono from '../components/Icono.jsx';
import { INSTITUCIONES, normalizarTexto, pesos, fecha } from '../lib/formato.js';
import { duracionTexto } from '../lib/plantillas.js';
import { copiarTexto } from '../lib/portapapeles.js';
import { promptImagen } from '../lib/promptImagen.js';

export default function Catalogo() {
  const { carreras, avisar } = useApp();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const [inst, setInst] = useState('');
  const [online, setOnline] = useState(false);
  const [conValores, setConValores] = useState(new Set());
  const [valores, setValores] = useState([]);
  const id = params.get('id');
  const sel = carreras.find((c) => c.id === id) ?? null;

  useEffect(() => { catalogo.todosValores().then((v) => setConValores(new Set(v.map((x) => x.carrera_id)))); }, []);
  useEffect(() => { if (id) catalogo.valores(id).then(setValores); else setValores([]); }, [id]);

  const lista = useMemo(() => {
    const n = normalizarTexto(q);
    return carreras.filter((c) => (!inst || c.institucion === inst) && (!online || c.modalidades?.includes('Online')) && (!n || normalizarTexto(`${c.nombre} ${c.titulo ?? ''} ${c.area ?? ''}`).includes(n)))
      .sort((a, b) => Number(conValores.has(b.id)) - Number(conValores.has(a.id)) || a.nombre.localeCompare(b.nombre, 'es'));
  }, [carreras, q, inst, online, conValores]);

  const resumen = sel && [
    `*${sel.nombre}* – ${INSTITUCIONES[sel.institucion]}`,
    sel.titulo && `Título: ${sel.titulo}`, duracionTexto(sel) && `Duración: ${duracionTexto(sel)}`,
    sel.modalidades?.length && `Modalidad: ${sel.modalidades.join(', ')}`,
    ...valores.filter((v) => v.estado !== 'desactualizado').slice(0, 1).flatMap((v) => [v.matricula != null && `Matrícula ${v.anio}: ${pesos(v.matricula)}`, v.arancel_anual != null && `Arancel anual ${v.anio}: ${pesos(v.arancel_anual)}`, v.cuotas && v.arancel_anual != null && `${v.cuotas} cuotas de ${pesos(Math.round(v.arancel_anual / v.cuotas))} aprox.`]),
    sel.ficha_url && `Más información: ${sel.ficha_url}`,
  ].filter(Boolean).join('\n');

  return (
    <div className="catalogo">
      <section className="cat-lista">
        <h1>Carreras y valores</h1>
        <div className="buscador chico"><Icono n="buscar" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar carrera o título" /></div>
        <div className="chips">
          {['', 'UST', 'IP', 'CFT'].map((i) => <button key={i} className={`chip ${inst === i ? 'on' : ''}`} onClick={() => setInst(i)}>{i || 'Todas'}</button>)}
          <button className={`chip ${online ? 'on' : ''}`} onClick={() => setOnline(!online)}>Online</button>
        </div>
        <div className="programas largo">
          {lista.map((c) => (
            <button key={c.id} className={`programa ${c.id === id ? 'on' : ''}`} onClick={() => setParams({ id: c.id })}>
              <span className="badge">{c.institucion}</span>
              <span className="p-nombre">{c.nombre}</span>
              <span className="p-meta">{[duracionTexto(c), c.modalidades?.join(', ')].filter(Boolean).join(' · ')}{conValores.has(c.id) ? ' · con valores' : ''}</span>
            </button>
          ))}
        </div>
      </section>
      <section className="cat-detalle">
        {!sel ? <div className="espera"><Icono n="birrete" t={36} /><p>Elige una carrera para ver su información.</p></div> : <>
          <div className="det-cab">
            <span className="badge">{INSTITUCIONES[sel.institucion]}</span>
            <h2>{sel.nombre}</h2>
            {sel.area && <span className="suave">{sel.area}</span>}
          </div>
          <dl className="datos">
            {[['Título', sel.titulo], ['Grado', sel.grado], ['Duración', duracionTexto(sel)], ['Modalidad', sel.modalidades?.join(', ')], ['Jornada', sel.jornadas?.join(', ')], ['Sedes', sel.sedes?.join(', ')]].filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
          </dl>
          <h3>Valores</h3>
          {valores.length ? (
            <table className="valores"><thead><tr><th>Año</th><th>Sede</th><th>Matrícula</th><th>Arancel anual</th><th>Cuotas</th><th /></tr></thead>
              <tbody>{valores.map((v) => <tr key={v.id}><td>{v.anio}</td><td>{v.sede ?? 'Todas'}</td><td>{pesos(v.matricula) ?? '—'}</td><td>{pesos(v.arancel_anual) ?? '—'}</td><td>{v.cuotas && v.arancel_anual != null ? `${v.cuotas} x ${pesos(Math.round(v.arancel_anual / v.cuotas))}` : '—'}</td><td><EstadoDato estado={v.estado} /></td></tr>)}</tbody></table>
          ) : <p className="suave">Santo Tomás no publica en abierto los valores de esta carrera. Confírmalos con la lista de precios vigente de tu sede antes de cotizar.</p>}
          {valores.some((v) => v.estado === 'secundario') && <p className="nota-p">Valor referencial: sin descuentos, tomado de la herramienta comercial interna (corte {fecha('2026-12-01')}). Confírmalo antes de comprometerlo.</p>}
          <div className="acciones">
            <button className="btn pri" onClick={() => nav(`/atender?c=${encodeURIComponent(sel.id)}`)}><Icono n="enviar" t={16} /> Enviar a un postulante</button>
            <button className="btn" onClick={async () => avisar((await copiarTexto(resumen)) ? 'Resumen copiado' : 'No se pudo copiar')}><Icono n="copiar" t={16} /> Copiar resumen</button>
            <button className="btn" title="Prompt para ChatGPT: imagen vertical de esta carrera para enviar por WhatsApp" onClick={async () => avisar((await copiarTexto(promptImagen(sel))) ? 'Prompt copiado: pégalo en ChatGPT' : 'No se pudo copiar')}><Icono n="copiar" t={16} /> Copiar prompt de imagen</button>
            {sel.ficha_url && <a className="btn" href={sel.ficha_url} target="_blank" rel="noreferrer"><Icono n="enlace" t={16} /> Ficha oficial</a>}
            {sel.malla_url && <a className="btn" href={sel.malla_url} target="_blank" rel="noreferrer"><Icono n="documento" t={16} /> Malla (PDF)</a>}
            {sel.perfil_egreso_url && <a className="btn" href={sel.perfil_egreso_url} target="_blank" rel="noreferrer"><Icono n="documento" t={16} /> Perfil de egreso</a>}
          </div>
          <p className="suave peq">Información tomada de tupuedes.cl. <Link to="/fuentes">Ver todas las fuentes</Link></p>
        </>}
      </section>
    </div>
  );
}
