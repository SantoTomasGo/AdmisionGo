import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { catalogo, revision } from '../lib/datos.js';
import { useApp, EstadoDato, Fuente, Campo } from '../components/comunes.jsx';
import { INSTITUCIONES, ESTADOS_DATO, pesos } from '../lib/formato.js';
import { copiarTexto } from '../lib/portapapeles.js';

const VALOR_VACIO = { sede: '', jornada: '', anio: new Date().getFullYear() + 1, matricula: '', arancel_anual: '', fuente_url: '', fecha_consulta: new Date().toISOString().slice(0, 10), estado: 'pendiente', notas: '' };
const lista = (s) => String(s ?? '').split(',').map((x) => x.trim()).filter(Boolean);

export default function Carrera() {
  const { id } = useParams();
  const nav = useNavigate();
  const { esEditor, avisar, recargarCatalogo, recargarPendientes } = useApp();
  const [c, setC] = useState(null);
  const [vals, setVals] = useState([]);
  const [edit, setEdit] = useState(false);
  const [nuevoValor, setNuevoValor] = useState(null);

  const cargar = () => { catalogo.carrera(id).then(setC); catalogo.valores(id).then(setVals); };
  useEffect(cargar, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!c) return <div className="vacio">Cargando…</div>;

  async function guardarCarrera(e) {
    e.preventDefault();
    const fila = { ...c, modalidades: lista(c._mod ?? c.modalidades.join(', ')), jornadas: lista(c._jor ?? c.jornadas.join(', ')), sedes: lista(c._sed ?? c.sedes.join(', ')) };
    delete fila._mod; delete fila._jor; delete fila._sed;
    try {
      if (esEditor) { await catalogo.guardarCarrera(fila); avisar('Carrera actualizada'); recargarCatalogo(); }
      else { await revision.proponer({ entidad: 'carreras', entidad_id: c.id, clave: `${c.institucion}/${c.slug}`, datos_propuestos: fila, datos_actuales: c, origen: 'carga_manual' }); avisar('Cambio enviado a revisión'); recargarPendientes(); }
      setEdit(false); cargar();
    } catch (err) { avisar(err.message); }
  }

  async function guardarValor(e) {
    e.preventDefault();
    if (!nuevoValor.fuente_url) return avisar('Indica la fuente del valor (URL o nombre del documento)');
    const v = { ...nuevoValor, carrera_id: id, matricula: nuevoValor.matricula === '' ? null : Number(nuevoValor.matricula), arancel_anual: nuevoValor.arancel_anual === '' ? null : Number(nuevoValor.arancel_anual), sede: nuevoValor.sede || null, jornada: nuevoValor.jornada || null };
    try { await catalogo.guardarValor(v); setNuevoValor(null); cargar(); avisar('Valor guardado'); } catch (err) { avisar(err.message); }
  }

  async function marcarVerificada() {
    await catalogo.guardarCarrera({ id: c.id, estado: 'verificado', fecha_consulta: new Date().toISOString().slice(0, 10) });
    avisar('Marcada como verificada'); cargar(); recargarCatalogo();
  }

  const resumen = () => [
    `${c.nombre} – ${INSTITUCIONES[c.institucion]}`,
    c.titulo && `Título: ${c.titulo}`, c.grado && `Grado: ${c.grado}`,
    c.duracion_semestres && `Duración: ${c.duracion_semestres} semestres`,
    c.modalidades?.length && `Modalidad: ${c.modalidades.join(', ')}`, c.jornadas?.length && `Jornada: ${c.jornadas.join(', ')}`,
    c.sedes?.length && `Sedes: ${c.sedes.join(', ')}`, c.malla_url && `Malla: ${c.malla_url}`,
  ].filter(Boolean).join('\n');

  const set = (k) => (e) => setC({ ...c, [k]: e.target.value });

  return (
    <div className="col">
      <div className="fila entre">
        <div><span className="badge">{INSTITUCIONES[c.institucion]}</span><h1 style={{ marginTop: 6 }}>{c.nombre}</h1></div>
        <div className="fila">
          <button className="btn" onClick={() => copiarTexto(resumen()).then(() => avisar('Resumen copiado'))}>Copiar resumen</button>
          <button className="btn" onClick={() => nav(`/generador?c=${c.id}`)}>Redactar con esta carrera</button>
          {esEditor && c.estado !== 'verificado' && <button className="btn" onClick={marcarVerificada}>Marcar verificada</button>}
          <button className="btn pri" onClick={() => setEdit(!edit)}>{edit ? 'Cancelar' : esEditor ? 'Editar' : 'Proponer cambio'}</button>
        </div>
      </div>
      <div className="fila"><EstadoDato estado={c.estado} /><Fuente url={c.fuente_url} fecha={c.fecha_consulta} />{c.ficha_url && <a className="peq" href={c.ficha_url} target="_blank" rel="noreferrer">Ver ficha oficial</a>}</div>
      {c.notas && <div className="aviso info">{c.notas}</div>}

      {edit ? (
        <form className="card grid g2" onSubmit={guardarCarrera}>
          <Campo label="Nombre" ancho={2}><input value={c.nombre} onChange={set('nombre')} /></Campo>
          <Campo label="Área / facultad"><input value={c.area ?? ''} onChange={set('area')} /></Campo>
          <Campo label="Duración (semestres)"><input type="number" value={c.duracion_semestres ?? ''} onChange={(e) => setC({ ...c, duracion_semestres: e.target.value ? Number(e.target.value) : null })} /></Campo>
          <Campo label="Duración (bimestres, online)"><input type="number" value={c.duracion_bimestres ?? ''} onChange={(e) => setC({ ...c, duracion_bimestres: e.target.value ? Number(e.target.value) : null })} /></Campo>
          <Campo label="Título"><input value={c.titulo ?? ''} onChange={set('titulo')} /></Campo>
          <Campo label="Grado"><input value={c.grado ?? ''} onChange={set('grado')} /></Campo>
          <Campo label="Modalidades (separadas por coma)"><input value={c._mod ?? c.modalidades.join(', ')} onChange={(e) => setC({ ...c, _mod: e.target.value })} /></Campo>
          <Campo label="Jornadas (separadas por coma)"><input value={c._jor ?? c.jornadas.join(', ')} onChange={(e) => setC({ ...c, _jor: e.target.value })} /></Campo>
          <Campo label="Sedes (separadas por coma)" ancho={2}><input value={c._sed ?? c.sedes.join(', ')} onChange={(e) => setC({ ...c, _sed: e.target.value })} /></Campo>
          <Campo label="Requisitos" ancho={2}><textarea value={c.requisitos ?? ''} onChange={set('requisitos')} /></Campo>
          <Campo label="Vías de admisión" ancho={2}><input value={c.vias_admision ?? ''} onChange={set('vias_admision')} /></Campo>
          <Campo label="URL malla"><input value={c.malla_url ?? ''} onChange={set('malla_url')} /></Campo>
          <Campo label="URL fuente"><input value={c.fuente_url ?? ''} onChange={set('fuente_url')} /></Campo>
          <Campo label="Fecha de consulta"><input type="date" value={c.fecha_consulta ?? ''} onChange={set('fecha_consulta')} /></Campo>
          <Campo label="Estado del dato"><select value={c.estado} onChange={set('estado')}>{Object.entries(ESTADOS_DATO).map(([k, v]) => <option key={k} value={k}>{v.etiqueta}</option>)}</select></Campo>
          <Campo label="Notas" ancho={2}><textarea value={c.notas ?? ''} onChange={set('notas')} /></Campo>
          <div><button className="btn pri">{esEditor ? 'Guardar' : 'Enviar a revisión'}</button></div>
        </form>
      ) : (
        <div className="grid g2">
          <div className="card">
            <h2>Ficha</h2>
            <table><tbody>
              {[['Área', c.area], ['Título', c.titulo], ['Grado', c.grado], ['Duración', c.duracion_bimestres ? `${c.duracion_bimestres} bimestres` : c.duracion_semestres && `${c.duracion_semestres} semestres`], ['Modalidad', c.modalidades?.join(', ')], ['Jornada', c.jornadas?.join(', ')], ['Sedes', c.sedes?.join(', ')], ['Vías de admisión', c.vias_admision]].map(([k, v]) => <tr key={k}><th style={{ width: 140 }}>{k}</th><td>{v || <span className="suave">Sin dato</span>}</td></tr>)}
            </tbody></table>
            <p className="fila">{c.malla_url && <a href={c.malla_url} target="_blank" rel="noreferrer">Malla curricular (PDF)</a>}{c.perfil_egreso_url && <a href={c.perfil_egreso_url} target="_blank" rel="noreferrer">Perfil de egreso (PDF)</a>}</p>
          </div>
          <div className="card"><h2>Requisitos</h2><div className="preview">{c.requisitos || 'Sin dato registrado.'}</div></div>
        </div>
      )}

      <div className="card">
        <div className="fila entre"><h2>Matrícula y arancel</h2>{esEditor && !nuevoValor && <button className="btn" onClick={() => setNuevoValor({ ...VALOR_VACIO })}>+ Agregar valor</button>}</div>
        <p className="suave peq">Cada valor guarda su año, sede, jornada, fuente y estado. Si dos fuentes difieren, ambas quedan visibles y la discrepancia se marca.</p>
        {nuevoValor && (
          <form className="grid g4" onSubmit={guardarValor} style={{ marginBottom: 14 }}>
            <Campo label="Año *"><input type="number" required value={nuevoValor.anio} onChange={(e) => setNuevoValor({ ...nuevoValor, anio: Number(e.target.value) })} /></Campo>
            <Campo label="Sede"><input value={nuevoValor.sede} onChange={(e) => setNuevoValor({ ...nuevoValor, sede: e.target.value })} list="sedes-c" /></Campo>
            <Campo label="Jornada"><input value={nuevoValor.jornada} onChange={(e) => setNuevoValor({ ...nuevoValor, jornada: e.target.value })} /></Campo>
            <Campo label="Estado"><select value={nuevoValor.estado} onChange={(e) => setNuevoValor({ ...nuevoValor, estado: e.target.value })}>{Object.entries(ESTADOS_DATO).map(([k, v]) => <option key={k} value={k}>{v.etiqueta}</option>)}</select></Campo>
            <Campo label="Matrícula (CLP)"><input type="number" value={nuevoValor.matricula} onChange={(e) => setNuevoValor({ ...nuevoValor, matricula: e.target.value })} /></Campo>
            <Campo label="Arancel anual (CLP)"><input type="number" value={nuevoValor.arancel_anual} onChange={(e) => setNuevoValor({ ...nuevoValor, arancel_anual: e.target.value })} /></Campo>
            <Campo label="Fuente (URL o documento) *"><input required value={nuevoValor.fuente_url} onChange={(e) => setNuevoValor({ ...nuevoValor, fuente_url: e.target.value })} /></Campo>
            <Campo label="Fecha de consulta"><input type="date" value={nuevoValor.fecha_consulta} onChange={(e) => setNuevoValor({ ...nuevoValor, fecha_consulta: e.target.value })} /></Campo>
            <Campo label="Notas" ancho={3}><input value={nuevoValor.notas} onChange={(e) => setNuevoValor({ ...nuevoValor, notas: e.target.value })} /></Campo>
            <div className="fila" style={{ alignSelf: 'end' }}><button className="btn pri">Guardar</button><button type="button" className="btn" onClick={() => setNuevoValor(null)}>Cancelar</button></div>
            <datalist id="sedes-c">{c.sedes?.map((s) => <option key={s} value={s} />)}</datalist>
          </form>
        )}
        {vals.length ? (
          <table><thead><tr><th>Año</th><th>Sede / jornada</th><th>Matrícula</th><th>Arancel anual</th><th>Cuotas</th><th>Estado</th><th>Fuente</th><th /></tr></thead>
            <tbody>{vals.map((v) => {
              const conflicto = vals.some((o) => o.id !== v.id && o.anio === v.anio && (o.sede ?? '') === (v.sede ?? '') && (o.jornada ?? '') === (v.jornada ?? '') && o.estado !== 'desactualizado' && v.estado !== 'desactualizado' && (o.matricula !== v.matricula || o.arancel_anual !== v.arancel_anual));
              return (
                <tr key={v.id}>
                  <td>{v.anio}</td><td className="peq">{[v.sede, v.jornada].filter(Boolean).join(' · ') || 'General'}</td>
                  <td>{pesos(v.matricula) ?? '—'}</td><td>{pesos(v.arancel_anual) ?? '—'}</td><td className="peq">{v.cuotas ? `${v.cuotas} × ${pesos(Math.round(v.arancel_anual / v.cuotas))}` : '—'}</td>
                  <td><EstadoDato estado={v.estado} />{conflicto && <div><span className="badge bad">Discrepancia entre fuentes</span></div>}</td>
                  <td className="peq">{/^https?:/.test(v.fuente_url ?? '') ? <a href={v.fuente_url} target="_blank" rel="noreferrer">Ver fuente</a> : v.fuente_url}<div className="suave">{v.fecha_consulta}</div></td>
                  <td>{esEditor && <div className="fila">
                    {v.estado !== 'desactualizado' && <button className="btn peq" onClick={async () => { await catalogo.guardarValor({ id: v.id, estado: 'desactualizado' }); cargar(); }}>Desactualizar</button>}
                    <button className="btn peq peligro" onClick={async () => { if (confirm('¿Eliminar este valor? Quedará en el registro de cambios.')) { await catalogo.borrarValor(v.id); cargar(); } }}>Eliminar</button>
                  </div>}</td>
                </tr>);
            })}</tbody></table>
        ) : <div className="aviso">Sin valores registrados. Las propuestas y cotizaciones mostrarán “por confirmar con lista oficial”.</div>}
      </div>
    </div>
  );
}
