import { useState, useMemo } from 'react';
import { catalogo, documentos } from '../lib/datos.js';
import { useApp, useCarga, Carga, EstadoDato, Fuente, Campo } from '../components/comunes.jsx';
import { INSTITUCIONES, ESTADOS_DATO, normalizarTexto, pesos } from '../lib/formato.js';
import { copiarTexto } from '../lib/portapapeles.js';

const hoy = () => new Date().toISOString().slice(0, 10);

export default function Biblioteca() {
  const [tab, setTab] = useState('articulos');
  return (
    <div className="col">
      <h1>Biblioteca institucional</h1>
      <div className="chips">{[['articulos', 'Información y FAQ'], ['beneficios', 'Becas y beneficios'], ['documentos', 'Documentos'], ['fuentes', 'Fuentes']].map(([k, v]) => <button key={k} className={`chip ${tab === k ? 'on' : ''}`} onClick={() => setTab(k)}>{v}</button>)}</div>
      {tab === 'articulos' && <Articulos />}
      {tab === 'beneficios' && <Beneficios />}
      {tab === 'documentos' && <Documentos />}
      {tab === 'fuentes' && <Fuentes />}
    </div>
  );
}

function Articulos() {
  const { esEditor, avisar } = useApp();
  const est = useCarga(() => catalogo.conocimiento());
  const [t, setT] = useState('');
  const [inst, setInst] = useState('');
  const [edit, setEdit] = useState(null);
  const filtrar = (as) => as.filter((a) => (!inst || a.institucion === inst || !a.institucion) && (!t || normalizarTexto(`${a.titulo} ${a.contenido} ${a.categoria}`).includes(normalizarTexto(t))));
  async function guardar(e) {
    e.preventDefault();
    try { await catalogo.guardarArticulo({ ...edit, institucion: edit.institucion || null }); setEdit(null); est.recargar(); avisar('Guardado'); } catch (err) { avisar(err.message); }
  }
  return (
    <>
      <div className="fila"><input style={{ maxWidth: 360 }} value={t} onChange={(e) => setT(e.target.value)} placeholder="Buscar en la biblioteca" />
        <select style={{ maxWidth: 200 }} value={inst} onChange={(e) => setInst(e.target.value)}><option value="">Todas las instituciones</option>{Object.keys(INSTITUCIONES).map((k) => <option key={k}>{k}</option>)}</select>
        {esEditor && <button className="btn" onClick={() => setEdit({ categoria: '', titulo: '', contenido: '', institucion: '', fuente_url: '', fecha_consulta: hoy(), estado: 'pendiente' })}>+ Artículo</button>}</div>
      {edit && <form className="card grid g2" onSubmit={guardar}>
        <Campo label="Título" ancho={2}><input required value={edit.titulo} onChange={(e) => setEdit({ ...edit, titulo: e.target.value })} /></Campo>
        <Campo label="Categoría"><input required value={edit.categoria} onChange={(e) => setEdit({ ...edit, categoria: e.target.value })} /></Campo>
        <Campo label="Institución"><select value={edit.institucion ?? ''} onChange={(e) => setEdit({ ...edit, institucion: e.target.value })}><option value="">General / varias (según fuente)</option>{Object.keys(INSTITUCIONES).map((k) => <option key={k}>{k}</option>)}</select></Campo>
        <Campo label="Contenido" ancho={2}><textarea required value={edit.contenido} onChange={(e) => setEdit({ ...edit, contenido: e.target.value })} /></Campo>
        <Campo label="Fuente (URL)"><input value={edit.fuente_url ?? ''} onChange={(e) => setEdit({ ...edit, fuente_url: e.target.value })} /></Campo>
        <Campo label="Estado"><select value={edit.estado} onChange={(e) => setEdit({ ...edit, estado: e.target.value })}>{Object.entries(ESTADOS_DATO).map(([k, v]) => <option key={k} value={k}>{v.etiqueta}</option>)}</select></Campo>
        <div className="fila"><button className="btn pri">Guardar</button><button type="button" className="btn" onClick={() => setEdit(null)}>Cancelar</button></div>
      </form>}
      <Carga estado={est}>{(as) => {
        const fs = filtrar(as);
        return fs.length ? <div className="grid g2">{fs.map((a) => (
          <div key={a.id} className="card col">
            <div className="fila entre"><span className="suave peq">{a.categoria}{a.institucion ? ` · ${a.institucion}` : ''}</span><EstadoDato estado={a.estado} /></div>
            <h3>{a.titulo}</h3>
            <div style={{ whiteSpace: 'pre-wrap' }} className="peq">{a.contenido}</div>
            <Fuente url={a.fuente_url} fecha={a.fecha_consulta} />
            <div className="fila"><button className="btn peq" onClick={() => copiarTexto(a.contenido).then(() => avisar('Copiado'))}>Copiar</button>
              {esEditor && <button className="btn peq" onClick={() => setEdit({ ...a, institucion: a.institucion ?? '' })}>Editar</button>}
              {esEditor && a.estado !== 'verificado' && <button className="btn peq" onClick={async () => { await catalogo.guardarArticulo({ id: a.id, estado: 'verificado', fecha_consulta: hoy() }); est.recargar(); }}>Marcar verificado</button>}</div>
          </div>))}</div> : <div className="vacio">Sin artículos.</div>;
      }}</Carga>
    </>
  );
}

function Beneficios() {
  const { esEditor, avisar } = useApp();
  const est = useCarga(() => catalogo.beneficios());
  const [edit, setEdit] = useState(null);
  const TIPOS = ['beca_interna', 'beca_estatal', 'descuento', 'convenio', 'gratuidad', 'credito', 'otro'];
  async function guardar(e) {
    e.preventDefault();
    if (!edit.fuente_url) return avisar('Todo beneficio debe indicar su fuente');
    const b = { ...edit, institucion: edit.institucion || null, porcentaje: edit.porcentaje === '' ? null : edit.porcentaje, monto: edit.monto === '' ? null : edit.monto };
    try { await catalogo.guardarBeneficio(b); setEdit(null); est.recargar(); avisar('Guardado'); } catch (err) { avisar(err.message); }
  }
  return (
    <>
      <div className="aviso info">Solo se registran beneficios con fuente verificable. UST, IP y CFT se registran por separado salvo que la fuente indique lo contrario.</div>
      {esEditor && !edit && <div><button className="btn" onClick={() => setEdit({ nombre: '', tipo: 'beca_interna', institucion: '', descripcion: '', condiciones: '', porcentaje: '', monto: '', vigencia: '', fuente_url: '', fecha_consulta: hoy(), estado: 'pendiente' })}>+ Beneficio</button></div>}
      {edit && <form className="card grid g3" onSubmit={guardar}>
        <Campo label="Nombre" ancho={2}><input required value={edit.nombre} onChange={(e) => setEdit({ ...edit, nombre: e.target.value })} /></Campo>
        <Campo label="Tipo"><select value={edit.tipo} onChange={(e) => setEdit({ ...edit, tipo: e.target.value })}>{TIPOS.map((x) => <option key={x}>{x}</option>)}</select></Campo>
        <Campo label="Institución"><select value={edit.institucion ?? ''} onChange={(e) => setEdit({ ...edit, institucion: e.target.value })}><option value="">Según fuente (varias)</option>{Object.keys(INSTITUCIONES).map((k) => <option key={k}>{k}</option>)}</select></Campo>
        <Campo label="Porcentaje (%)"><input type="number" step="0.01" value={edit.porcentaje ?? ''} onChange={(e) => setEdit({ ...edit, porcentaje: e.target.value })} /></Campo>
        <Campo label="Monto (CLP)"><input type="number" value={edit.monto ?? ''} onChange={(e) => setEdit({ ...edit, monto: e.target.value })} /></Campo>
        <Campo label="Descripción" ancho={3}><textarea value={edit.descripcion ?? ''} onChange={(e) => setEdit({ ...edit, descripcion: e.target.value })} /></Campo>
        <Campo label="Condiciones / requisitos" ancho={3}><textarea value={edit.condiciones ?? ''} onChange={(e) => setEdit({ ...edit, condiciones: e.target.value })} /></Campo>
        <Campo label="Vigencia"><input value={edit.vigencia ?? ''} onChange={(e) => setEdit({ ...edit, vigencia: e.target.value })} placeholder="Admisión 2027" /></Campo>
        <Campo label="Fuente *"><input required value={edit.fuente_url ?? ''} onChange={(e) => setEdit({ ...edit, fuente_url: e.target.value })} /></Campo>
        <Campo label="Estado"><select value={edit.estado} onChange={(e) => setEdit({ ...edit, estado: e.target.value })}>{Object.entries(ESTADOS_DATO).map(([k, v]) => <option key={k} value={k}>{v.etiqueta}</option>)}</select></Campo>
        <div className="fila"><button className="btn pri">Guardar</button><button type="button" className="btn" onClick={() => setEdit(null)}>Cancelar</button></div>
      </form>}
      <Carga estado={est}>{(bs) => bs.length ? (
        <div className="card" style={{ padding: 0, overflowX: 'auto' }}><table><thead><tr><th>Beneficio</th><th>Inst.</th><th>Valor</th><th>Condiciones</th><th>Estado</th><th /></tr></thead><tbody>
          {bs.map((b) => <tr key={b.id}><td><b>{b.nombre}</b><div className="suave peq">{b.tipo}{b.vigencia ? ` · ${b.vigencia}` : ''}</div></td><td>{b.institucion ?? 'Varias'}</td><td>{b.porcentaje != null ? `${b.porcentaje}%` : pesos(b.monto) ?? '—'}</td><td className="peq">{b.condiciones}</td><td><EstadoDato estado={b.estado} /><div><Fuente url={b.fuente_url} fecha={b.fecha_consulta} /></div></td><td>{esEditor && <button className="btn peq" onClick={() => setEdit({ ...b, institucion: b.institucion ?? '' })}>Editar</button>}</td></tr>)}
        </tbody></table></div>
      ) : <div className="vacio">Aún no hay beneficios registrados. Los porcentajes de becas internas no están publicados en abierto: se cargan desde las bases oficiales.</div>}</Carga>
    </>
  );
}

function Documentos() {
  const { esEditor, avisar } = useApp();
  const est = useCarga(() => documentos.lista());
  const [subiendo, setSubiendo] = useState(false);
  async function subir(e) {
    const fs = [...e.target.files];
    setSubiendo(true);
    try { for (const f of fs) await documentos.subir(f); avisar(`${fs.length} archivo(s) subido(s)`); est.recargar(); } catch (err) { avisar(err.message); } finally { setSubiendo(false); e.target.value = ''; }
  }
  return (
    <>
      <div className="card col">
        <div className="suave peq">PDF, Word, Excel y otros documentos institucionales (listas de aranceles, bases de becas, reglamentos). Se guardan en almacenamiento privado; para incorporar sus datos al catálogo, regístralos en la carrera o beneficio citando el documento como fuente.</div>
        {esEditor && <input type="file" multiple accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.ppt,.pptx,.png,.jpg" onChange={subir} disabled={subiendo} />}
      </div>
      <Carga estado={est}>{(ds) => ds.filter((d) => d.name !== '.emptyFolderPlaceholder').length ? (
        <div className="card" style={{ padding: 0 }}><table><tbody>{ds.filter((d) => d.name !== '.emptyFolderPlaceholder').map((d) => (
          <tr key={d.name}><td>{d.name}</td><td className="peq suave">{d.metadata?.size ? `${Math.round(d.metadata.size / 1024)} KB` : ''}</td><td><button className="btn peq" onClick={async () => window.open(await documentos.url(d.name), '_blank')}>Abrir</button></td></tr>))}</tbody></table></div>
      ) : <div className="vacio">Sin documentos.</div>}</Carga>
    </>
  );
}

function Fuentes() {
  const est = useCarga(() => catalogo.fuentes());
  return <Carga estado={est}>{(fs) => (
    <div className="card" style={{ padding: 0 }}><table><thead><tr><th>Fuente</th><th>Tipo</th><th>Notas</th></tr></thead><tbody>
      {fs.map((f) => <tr key={f.id}><td><a href={f.url} target="_blank" rel="noreferrer">{f.nombre}</a></td><td><span className={`badge ${f.oficial ? 'ok' : 'warn'}`}>{f.oficial ? 'Oficial' : 'No oficial'}</span> <span className="suave peq">{f.tipo}</span></td><td className="peq">{f.notas}</td></tr>)}
    </tbody></table></div>
  )}</Carga>;
}
