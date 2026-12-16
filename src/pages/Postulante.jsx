import { useEffect, useState } from 'react';
import { useParams, useNavigate, useSearchParams, Link } from 'react-router-dom';
import { postulantes, interacciones, propuestas } from '../lib/datos.js';
import { useApp, Campo } from '../components/comunes.jsx';
import { ESTADOS_POSTULANTE, INSTITUCIONES, fechaHora, telefonoWhatsApp } from '../lib/formato.js';
import { enviarWhatsApp } from '../lib/whatsapp.js';
import { validarRut, formatearRut } from '../lib/rut.js';
import { copiarTexto } from '../lib/portapapeles.js';
import SelectorCarrera from '../components/SelectorCarrera.jsx';

const VACIO = { nombre: '', rut: '', telefono: '', email: '', carrera_id: null, carrera_texto: '', institucion: '', sede: '', modalidad: '', jornada: '', estado: 'nuevo', situacion_academica: '', experiencia_laboral: '', disponibilidad: '', necesidades_economicas: '', objeciones: '', observaciones: '', proximo_seguimiento: '', origen: '', crm_externo_id: '' };

const aLocal = (iso) => (iso ? new Date(new Date(iso).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '');

export default function Postulante() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const nav = useNavigate();
  const { avisar, carreras } = useApp();
  const nuevo = id === 'nuevo';
  const [p, setP] = useState(null);
  const [duplicados, setDuplicados] = useState([]);
  const [historial, setHistorial] = useState([]);
  const [props, setProps] = useState([]);
  const [nota, setNota] = useState({ canal: 'nota', contenido: '' });
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (nuevo) {
      // Permite precargar desde la extensión: #/postulantes/nuevo?nombre=...&rut=...
      const pre = {};
      for (const k of ['nombre', 'rut', 'telefono', 'email', 'carrera_texto', 'sede', 'origen', 'crm_externo_id', 'observaciones']) if (params.get(k)) pre[k] = params.get(k);
      setP({ ...VACIO, ...pre });
      return;
    }
    postulantes.uno(id).then((d) => setP({ ...VACIO, ...Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v ?? ''])), proximo_seguimiento: aLocal(d.proximo_seguimiento) })).catch((e) => avisar(e.message));
    interacciones.de(id).then(setHistorial);
    propuestas.de(id).then(setProps);
  }, [id, nuevo, params, avisar]);

  useEffect(() => {
    if (!p) return;
    const t = setTimeout(() => {
      if (p.rut || p.email || p.telefono) postulantes.buscarDuplicado({ id: nuevo ? null : id, rut: validarRut(p.rut) ? p.rut : null, email: p.email, telefono: p.telefono }).then(setDuplicados).catch(() => {});
    }, 500);
    return () => clearTimeout(t);
  }, [p?.rut, p?.email, p?.telefono]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!p) return <div className="vacio">Cargando…</div>;
  const set = (k) => (e) => setP({ ...p, [k]: e.target.value });
  const carrera = carreras.find((c) => c.id === p.carrera_id);

  async function guardar(e) {
    e?.preventDefault();
    if (p.rut && !validarRut(p.rut)) return avisar('El RUT no es válido');
    setGuardando(true);
    try {
      const fila = { ...p, proximo_seguimiento: p.proximo_seguimiento ? new Date(p.proximo_seguimiento).toISOString() : null };
      if (nuevo) delete fila.id;
      for (const k of ['owner', 'created_at', 'updated_at']) delete fila[k];
      const g = await postulantes.guardar(fila);
      avisar('Guardado');
      if (nuevo) {
        await interacciones.registrar({ postulante_id: g.id, canal: 'sistema', tipo: 'registro', contenido: `Postulante registrado${p.origen ? ` (origen: ${p.origen})` : ''}` });
        nav(`/postulantes/${g.id}`, { replace: true });
      }
    } catch (err) {
      avisar(err.message.includes('postulantes_rut_uq') ? 'Ya existe un postulante con ese RUT' : err.message);
    } finally { setGuardando(false); }
  }

  async function agregarNota() {
    if (!nota.contenido.trim()) return;
    const i = await interacciones.registrar({ postulante_id: id, canal: nota.canal, tipo: nota.canal === 'llamada' ? 'llamada' : 'nota', contenido: nota.contenido });
    setHistorial([i, ...historial]);
    setNota({ ...nota, contenido: '' });
  }

  function fichaCrm() {
    return [
      `Nombre: ${p.nombre}`, `RUT: ${formatearRut(p.rut)}`, `Teléfono: ${p.telefono}`, `Correo: ${p.email}`,
      `Institución: ${INSTITUCIONES[carrera?.institucion ?? p.institucion] ?? ''}`, `Carrera: ${carrera?.nombre ?? p.carrera_texto}`,
      `Sede: ${p.sede}`, `Jornada: ${p.jornada}`, `Modalidad: ${p.modalidad}`, `Estado: ${ESTADOS_POSTULANTE[p.estado]}`,
      `Observaciones: ${p.observaciones}`,
    ].filter((l) => !/:\s*$/.test(l)).join('\n');
  }

  const wa = telefonoWhatsApp(p.telefono);

  return (
    <form className="col" onSubmit={guardar}>
      <div className="fila entre">
        <h1>{nuevo ? 'Nuevo postulante' : p.nombre}</h1>
        <div className="fila">
          {!nuevo && <>
            <button type="button" className="btn" onClick={() => nav(`/generador?p=${id}&canal=whatsapp`)}>WhatsApp</button>
            <button type="button" className="btn" onClick={() => nav(`/generador?p=${id}&canal=outlook`)}>Correo</button>
            <button type="button" className="btn" onClick={() => nav(`/propuesta?p=${id}`)}>Propuesta</button>
            {wa && <button className="btn wsp" onClick={async () => avisar((await enviarWhatsApp(p.telefono, `Hola ${p.nombre?.split(' ')[0] ?? ''}`)).motivo)}>Abrir chat</button>}
            <button type="button" className="btn" onClick={() => copiarTexto(fichaCrm()).then(() => avisar('Ficha copiada para el CRM'))}>Copiar ficha</button>
          </>}
          <button className="btn pri" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar'}</button>
        </div>
      </div>
      {duplicados.length > 0 && <div className="aviso">Posible duplicado: {duplicados.map((d) => <Link key={d.id} to={`/postulantes/${d.id}`} style={{ marginRight: 8 }}>{d.nombre} {d.rut ? `(${formatearRut(d.rut)})` : ''}</Link>)}</div>}
      <div className="grid g2" style={{ alignItems: 'start' }}>
        <div className="col">
          <div className="card grid g2">
            <Campo label="Nombre completo *" ancho={2}><input required value={p.nombre} onChange={set('nombre')} autoFocus={nuevo} /></Campo>
            <Campo label="RUT"><input value={p.rut} onChange={set('rut')} onBlur={() => p.rut && setP({ ...p, rut: formatearRut(p.rut) })} placeholder="12.345.678-9" style={p.rut && !validarRut(p.rut) ? { borderColor: 'var(--bad)' } : undefined} /></Campo>
            <Campo label="Teléfono"><input value={p.telefono} onChange={set('telefono')} placeholder="+56 9 …" /></Campo>
            <Campo label="Correo" ancho={2}><input type="email" value={p.email} onChange={set('email')} /></Campo>
            <Campo label="Estado"><select value={p.estado} onChange={set('estado')}>{Object.entries(ESTADOS_POSTULANTE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Campo>
            <Campo label="Próximo seguimiento"><input type="datetime-local" value={p.proximo_seguimiento} onChange={set('proximo_seguimiento')} /></Campo>
          </div>
          <div className="card grid g2">
            <Campo label="Carrera de interés (catálogo)" ancho={2}>
              <SelectorCarrera valor={p.carrera_id} onCambio={(c) => setP({ ...p, carrera_id: c?.id ?? null, institucion: c?.institucion ?? p.institucion })} />
            </Campo>
            {!p.carrera_id && <Campo label="…o escribe la carrera si no está" ancho={2}><input value={p.carrera_texto} onChange={set('carrera_texto')} /></Campo>}
            <Campo label="Institución"><select value={p.institucion} onChange={set('institucion')}><option value="">—</option>{Object.entries(INSTITUCIONES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Campo>
            <Campo label="Sede">{carrera?.sedes?.length ? <select value={p.sede} onChange={set('sede')}><option value="">—</option>{carrera.sedes.map((s) => <option key={s}>{s}</option>)}</select> : <input value={p.sede} onChange={set('sede')} />}</Campo>
            <Campo label="Jornada">{carrera?.jornadas?.length ? <select value={p.jornada} onChange={set('jornada')}><option value="">—</option>{carrera.jornadas.map((s) => <option key={s}>{s}</option>)}</select> : <input value={p.jornada} onChange={set('jornada')} />}</Campo>
            <Campo label="Modalidad">{carrera?.modalidades?.length ? <select value={p.modalidad} onChange={set('modalidad')}><option value="">—</option>{carrera.modalidades.map((s) => <option key={s}>{s}</option>)}</select> : <input value={p.modalidad} onChange={set('modalidad')} />}</Campo>
          </div>
          <div className="card grid g2">
            <Campo label="Situación académica"><input value={p.situacion_academica} onChange={set('situacion_academica')} placeholder="Egresado 2020, 4° medio, técnico titulado…" /></Campo>
            <Campo label="Experiencia laboral"><input value={p.experiencia_laboral} onChange={set('experiencia_laboral')} /></Campo>
            <Campo label="Disponibilidad horaria"><input value={p.disponibilidad} onChange={set('disponibilidad')} /></Campo>
            <Campo label="Necesidades económicas"><input value={p.necesidades_economicas} onChange={set('necesidades_economicas')} placeholder="Gratuidad, CAE, pago en cuotas…" /></Campo>
            <Campo label="Dudas u objeciones" ancho={2}><input value={p.objeciones} onChange={set('objeciones')} /></Campo>
            <Campo label="Observaciones" ancho={2}><textarea value={p.observaciones} onChange={set('observaciones')} /></Campo>
            <Campo label="Origen del contacto"><input value={p.origen} onChange={set('origen')} placeholder="Feria, web, referido, CRM…" /></Campo>
            <Campo label="ID en CRM institucional"><input value={p.crm_externo_id} onChange={set('crm_externo_id')} placeholder="Cuando exista" /></Campo>
          </div>
          {!nuevo && <button type="button" className="btn peligro" style={{ alignSelf: 'flex-start' }} onClick={async () => { if (confirm('¿Eliminar este postulante y su historial?')) { await postulantes.borrar(id); nav('/postulantes'); } }}>Eliminar postulante</button>}
        </div>
        {!nuevo && <div className="col">
          <div className="card col">
            <h2>Registrar interacción</h2>
            <div className="fila">
              {['nota', 'llamada', 'presencial', 'whatsapp', 'outlook'].map((c) => <button type="button" key={c} className={`chip ${nota.canal === c ? 'on' : ''}`} onClick={() => setNota({ ...nota, canal: c })}>{c}</button>)}
            </div>
            <textarea value={nota.contenido} onChange={(e) => setNota({ ...nota, contenido: e.target.value })} placeholder="Qué se conversó, acuerdos, próximos pasos…" />
            <button type="button" className="btn" onClick={agregarNota}>Agregar al historial</button>
          </div>
          <div className="card">
            <h2>Propuestas ({props.length})</h2>
            {props.length ? <ul className="timeline">{props.map((x) => <li key={x.id}><Link to={`/propuesta/${x.id}`}>{x.titulo}</Link> <span className="suave peq">{fechaHora(x.created_at)}</span></li>)}</ul> : <div className="suave peq">Sin propuestas.</div>}
          </div>
          <div className="card">
            <h2>Historial ({historial.length})</h2>
            {historial.length ? <ul className="timeline">{historial.map((h) => (
              <li key={h.id}><span className="badge">{h.canal}</span> <b>{h.tipo ?? ''}</b> <span className="suave peq">{fechaHora(h.created_at)}</span>
                {h.asunto && <div className="peq"><b>{h.asunto}</b></div>}
                {h.contenido && <details><summary className="peq suave">Ver contenido</summary><div className="preview peq">{h.contenido}</div></details>}
              </li>))}</ul> : <div className="suave peq">Sin interacciones.</div>}
          </div>
        </div>}
      </div>
    </form>
  );
}
