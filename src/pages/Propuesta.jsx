import { useEffect, useState } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { postulantes, catalogo, propuestas, interacciones } from '../lib/datos.js';
import { useApp, LOGO_ST, EstadoDato } from '../components/comunes.jsx';
import { elegirValor, avisoValor, duracionTexto } from '../lib/plantillas.js';
import { INSTITUCIONES, pesos, fecha, fechaHora } from '../lib/formato.js';
import { formatearRut } from '../lib/rut.js';
import SelectorCarrera from '../components/SelectorCarrera.jsx';

export default function Propuesta() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const nav = useNavigate();
  const { perfil, carreras, avisar } = useApp();
  const [lista, setLista] = useState([]);
  const [postId, setPostId] = useState(params.get('p') ?? '');
  const [ids, setIds] = useState(params.get('c') ? [params.get('c')] : []);
  const [beneficios, setBeneficios] = useState([]);
  const [benSel, setBenSel] = useState([]);
  const [mensaje, setMensaje] = useState('');
  const [doc, setDoc] = useState(null);
  const [historial, setHistorial] = useState([]);

  useEffect(() => {
    if (id) { propuestas.una(id).then((p) => setDoc(p.datos)); return; }
    postulantes.lista().then(setLista);
    catalogo.beneficios().then(setBeneficios).catch(() => {});
    propuestas.todas().then(setHistorial).catch(() => {});
  }, [id]);

  const post = lista.find((x) => x.id === postId);
  useEffect(() => { if (post?.carrera_id && !ids.length) setIds([post.carrera_id]); }, [post?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function generar() {
    const items = [];
    for (const cid of ids) {
      const c = carreras.find((x) => x.id === cid);
      if (!c) continue;
      const vals = await catalogo.valores(cid);
      const v = elegirValor(vals, { sede: post?.sede, jornada: post?.jornada });
      items.push({ carrera: c, valor: v, aviso: avisoValor(v) });
    }
    const insts = new Set(items.map((i) => i.carrera.institucion));
    setDoc({
      fecha: new Date().toISOString(),
      postulante: post ? { nombre: post.nombre, rut: post.rut, email: post.email, telefono: post.telefono, sede: post.sede, jornada: post.jornada } : null,
      items,
      beneficios: beneficios.filter((b) => benSel.includes(b.id) && (!b.institucion || insts.has(b.institucion))),
      mensaje,
      ejecutivo: { nombre: perfil?.nombre, cargo: perfil?.cargo, telefono: perfil?.whatsapp || perfil?.telefono, correo: perfil?.correo, sede: perfil?.sede },
    });
  }

  async function guardarEImprimir() {
    if (!id) {
      const titulo = `Propuesta ${doc.items.map((i) => i.carrera.nombre).join(' / ')}`;
      const g = await propuestas.guardar({ postulante_id: post?.id ?? null, titulo, datos: doc });
      if (post) await interacciones.registrar({ postulante_id: post.id, canal: 'sistema', tipo: 'propuesta', asunto: titulo, contenido: `Propuesta generada (${doc.items.length} alternativa/s).` });
      avisar('Propuesta guardada en el historial');
      nav(`/propuesta/${g.id}`, { replace: true });
    }
    setTimeout(() => window.print(), 300);
  }

  if (doc) return (
    <div className="col">
      <div className="fila no-print">
        {!id && <button className="btn" onClick={() => setDoc(null)}>← Volver a editar</button>}
        <button className="btn pri" onClick={guardarEImprimir}>{id ? 'Imprimir / Guardar PDF' : 'Guardar y exportar PDF'}</button>
        <span className="suave peq">En el diálogo de impresión elige “Guardar como PDF”.</span>
      </div>
      <Documento d={doc} />
    </div>
  );

  return (
    <div className="col">
      <h1>Nueva propuesta</h1>
      <div className="grid g2" style={{ alignItems: 'start' }}>
        <div className="card col">
          <label>Postulante
            <select value={postId} onChange={(e) => setPostId(e.target.value)}>
              <option value="">— Sin postulante —</option>
              {lista.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
            </select>
          </label>
          <div className="suave peq">Alternativas a comparar (hasta 3). Cada una conserva su institución y sus valores propios.</div>
          {ids.map((cid, i) => (
            <div key={i} className="fila"><div style={{ flex: 1 }}><SelectorCarrera valor={cid} onCambio={(c) => setIds(ids.map((x, j) => (j === i ? c?.id : x)).filter(Boolean))} /></div><button className="btn peq" onClick={() => setIds(ids.filter((_, j) => j !== i))}>Quitar</button></div>
          ))}
          {ids.length < 3 && <SelectorCarrera key={ids.length} valor={null} onCambio={(c) => c && setIds([...ids, c.id])} />}
          <label>Mensaje personalizado<textarea value={mensaje} onChange={(e) => setMensaje(e.target.value)} placeholder="Ej.: considerando que trabajas en turnos, te propongo…" /></label>
          <button className="btn pri" disabled={!ids.length} onClick={generar}>Generar documento</button>
        </div>
        <div className="card col">
          <h3>Beneficios a incluir</h3>
          {beneficios.length ? beneficios.map((b) => (
            <label key={b.id} className="fila" style={{ flexDirection: 'row' }}>
              <input type="checkbox" style={{ width: 'auto' }} checked={benSel.includes(b.id)} onChange={(e) => setBenSel(e.target.checked ? [...benSel, b.id] : benSel.filter((x) => x !== b.id))} />
              <span>{b.nombre} {b.institucion && <span className="badge">{b.institucion}</span>} <EstadoDato estado={b.estado} /></span>
            </label>
          )) : <div className="suave peq">Aún no hay beneficios en la base. Se agregan desde Biblioteca → Beneficios, con su fuente.</div>}
          <h3 className="mt">Propuestas recientes</h3>
          {historial.length ? <ul className="timeline">{historial.slice(0, 10).map((h) => <li key={h.id}><a href={`#/propuesta/${h.id}`}>{h.titulo}</a> <span className="suave peq">{h.postulantes?.nombre} · {fechaHora(h.created_at)}</span></li>)}</ul> : <div className="suave peq">Sin propuestas aún.</div>}
        </div>
      </div>
    </div>
  );
}

function Documento({ d }) {
  return (
    <article className="doc">
      <header>
        <img src={LOGO_ST} alt="Santo Tomás" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
        <div style={{ textAlign: 'right' }} className="peq"><b>Propuesta académica</b><br />{fecha(d.fecha)}</div>
      </header>
      {d.postulante && <div className="bloque"><h1>{d.postulante.nombre}</h1><div className="suave peq">{[d.postulante.rut && `RUT ${formatearRut(d.postulante.rut)}`, d.postulante.email, d.postulante.telefono].filter(Boolean).join(' · ')}</div></div>}
      {d.mensaje && <div className="bloque" style={{ whiteSpace: 'pre-wrap' }}>{d.mensaje}</div>}
      {d.items.map(({ carrera: c, valor: v, aviso }, i) => (
        <section className="bloque" key={i}>
          <h2>{d.items.length > 1 ? `Alternativa ${i + 1}: ` : ''}{c.nombre}</h2>
          <div className="suave">{INSTITUCIONES[c.institucion]}</div>
          <table className="mt"><tbody>
            {[['Título', c.titulo], ['Grado', c.grado], ['Duración', duracionTexto(c)], ['Modalidad', c.modalidades?.join(', ')], ['Jornada', d.postulante?.jornada || c.jornadas?.join(', ')], ['Sede', d.postulante?.sede || c.sedes?.join(', ')]].filter(([, x]) => x).map(([k, x]) => <tr key={k}><th style={{ width: 160 }}>{k}</th><td>{x}</td></tr>)}
            <tr><th>Matrícula {v?.anio ?? ''}</th><td>{v?.matricula != null ? pesos(v.matricula) : 'Por confirmar'}</td></tr>
            <tr><th>Arancel anual {v?.anio ?? ''}</th><td>{v?.arancel_anual != null ? pesos(v.arancel_anual) : 'Por confirmar'}</td></tr>
            {d.items[i].descuento && <tr><th>Descuento aplicado</th><td>{[d.items[i].descuento.arancel ? `${d.items[i].descuento.arancel}% en arancel (antes ${pesos(d.items[i].descuento.arancel_original)})` : null, d.items[i].descuento.matricula ? `${d.items[i].descuento.matricula}% en matrícula (antes ${pesos(d.items[i].descuento.matricula_original)})` : null].filter(Boolean).join(' · ')}</td></tr>}
            {v?.cuotas && v?.arancel_anual != null && <tr><th>Cuotas</th><td>{v.cuotas} mensualidades de {pesos(Math.round(v.arancel_anual / v.cuotas))} aprox.</td></tr>}
          </tbody></table>
          <div className="nota">{aviso}{c.malla_url ? <> · Malla: {c.malla_url}</> : null}</div>
        </section>
      ))}
      {d.items.length > 1 && (
        <section className="bloque"><h2>Comparación</h2>
          <table><thead><tr><th /> {d.items.map((it, i) => <th key={i}>{it.carrera.nombre} ({it.carrera.institucion})</th>)}</tr></thead><tbody>
            <tr><th>Duración</th>{d.items.map((it, i) => <td key={i}>{duracionTexto(it.carrera) ?? '—'}</td>)}</tr>
            <tr><th>Matrícula</th>{d.items.map((it, i) => <td key={i}>{pesos(it.valor?.matricula) ?? 'Por confirmar'}</td>)}</tr>
            <tr><th>Arancel anual</th>{d.items.map((it, i) => <td key={i}>{pesos(it.valor?.arancel_anual) ?? 'Por confirmar'}</td>)}</tr>
          </tbody></table>
        </section>
      )}
      {d.beneficios?.length > 0 && <section className="bloque"><h2>Beneficios y financiamiento</h2><ul>{d.beneficios.map((b) => <li key={b.id}><b>{b.nombre}</b>{b.descripcion ? `: ${b.descripcion}` : ''}{b.estado !== 'verificado' ? ' (sujeto a confirmación)' : ''}</li>)}</ul></section>}
      <section className="bloque nota">Los valores corresponden a la información institucional registrada a la fecha de esta propuesta y pueden variar según beneficios obtenidos (gratuidad, becas o créditos). Documento informativo; no constituye matrícula ni reserva de vacante.</section>
      <footer className="bloque" style={{ borderTop: '1px solid var(--borde)', paddingTop: 12 }}>
        <b>{d.ejecutivo?.nombre}</b><br />{d.ejecutivo?.cargo}{d.ejecutivo?.sede ? ` · Sede ${d.ejecutivo.sede}` : ''}<br />{[d.ejecutivo?.telefono, d.ejecutivo?.correo].filter(Boolean).join(' · ')}
      </footer>
    </article>
  );
}
