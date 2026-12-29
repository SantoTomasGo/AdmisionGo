import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { postulantes, interacciones, propuestas } from '../lib/datos.js';
import { useApp } from '../components/comunes.jsx';
import Icono from '../components/Icono.jsx';
import SelectorCarrera from '../components/SelectorCarrera.jsx';
import { ESTADOS_POSTULANTE, fechaHora, telefonoWhatsApp } from '../lib/formato.js';
import { validarRut, normalizarRut } from '../lib/rut.js';
import { enviarWhatsApp } from '../lib/whatsapp.js';
import { Trato } from './Atender.jsx';
import { generoPostulante } from '../lib/nombres.js';
import { primerNombre } from '../lib/formato.js';
import BotonClaude from '../components/BotonClaude.jsx';

const CANAL = { whatsapp: 'WhatsApp', outlook: 'Correo', llamada: 'Llamada', nota: 'Nota', sistema: 'Registro' };
const aLocal = (iso) => (iso ? new Date(new Date(iso).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10) : '');

export default function Postulante() {
  const { id } = useParams();
  const nav = useNavigate();
  const { avisar } = useApp();
  const [p, setP] = useState(null);
  const [orig, setOrig] = useState('');
  const [hist, setHist] = useState([]);
  const [props, setProps] = useState([]);
  const [nota, setNota] = useState('');

  const cargar = () => {
    postulantes.uno(id).then((d) => { const x = { ...d, proximo_seguimiento: aLocal(d.proximo_seguimiento) }; setP(x); setOrig(JSON.stringify(x)); }).catch(() => nav('/postulantes'));
    interacciones.de(id).then(setHist);
    propuestas.de(id).then(setProps);
  };
  useEffect(cargar, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!p) return <div className="vacio">Cargando…</div>;
  const set = (k) => (e) => setP({ ...p, [k]: e.target.value });
  const cambiado = JSON.stringify(p) !== orig;

  async function guardar() {
    if (p.rut && !validarRut(p.rut)) return avisar('El RUT no es válido');
    const g = await postulantes.guardar({ ...p, rut: p.rut ? normalizarRut(p.rut) : '', proximo_seguimiento: p.proximo_seguimiento ? new Date(`${p.proximo_seguimiento}T10:00`).toISOString() : null });
    const x = { ...g, proximo_seguimiento: aLocal(g.proximo_seguimiento) };
    setP({ ...x, carreras: p.carreras }); setOrig(JSON.stringify({ ...x, carreras: p.carreras }));
    avisar('Cambios guardados');
  }
  async function registrar(canal) {
    if (!nota.trim()) return avisar('Escribe qué pasó en la gestión');
    await interacciones.registrar({ postulante_id: p.id, canal, tipo: 'gestion', contenido: nota.trim() });
    setNota(''); interacciones.de(id).then(setHist); avisar('Gestión registrada');
  }

  return (
    <div className="ficha">
      <section className="ficha-cab">
        <div>
          <h1>{p.nombre}</h1>
          <div className="datos-cab">{p.telefono && <span><Icono n="telefono" t={14} /> {p.telefono}</span>}{p.email && <span><Icono n="correo" t={14} /> {p.email}</span>}</div>
        </div>
        <div className="acciones">
          <button className="btn pri grande" onClick={() => nav(`/atender?p=${p.id}`)}><Icono n="enviar" /> Enviar información</button>
          {telefonoWhatsApp(p.telefono) && <button className="btn wsp" onClick={async () => avisar((await enviarWhatsApp(p.telefono, `Hola ${primerNombre(p.nombre)}`)).motivo)}><Icono n="whatsapp" t={16} /> Abrir chat</button>}
          <BotonClaude nombre={p.nombre} telefono={p.telefono} carrera={p.carreras?.nombre || ''} />
        </div>
      </section>

      <div className="dos-col">
        <section className="panel">
          <h2>Datos</h2>
          <label>Etapa<select value={p.estado ?? 'nuevo'} onChange={set('estado')}>{Object.entries(ESTADOS_POSTULANTE).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
          <label>Carrera de interés<SelectorCarrera valor={p.carrera_id} onCambio={(c) => setP({ ...p, carrera_id: c?.id ?? null, institucion: c?.institucion ?? '' })} /></label>
          <label>Próximo contacto<input type="date" value={(p.proximo_seguimiento ?? '').slice(0, 10)} onChange={set('proximo_seguimiento')} /></label>
          <div className="dos">
            <label>Teléfono<input value={p.telefono ?? ''} onChange={set('telefono')} /></label>
            <label>Correo<input value={p.email ?? ''} onChange={set('email')} /></label>
          </div>
          <div className="dos">
            <label>Nombre<input value={p.nombre ?? ''} onChange={set('nombre')} /></label>
            <label>RUT<input value={p.rut ?? ''} onChange={set('rut')} /></label>
          </div>
          <Trato valor={generoPostulante(p) ?? 'n'} elegir={(g) => setP({ ...p, genero: g })} />
          <label>Notas (trabajo, horarios, dudas, financiamiento)<textarea rows={3} value={p.observaciones ?? ''} onChange={set('observaciones')} /></label>
          {cambiado && <button className="btn pri" onClick={guardar}><Icono n="guardar" t={16} /> Guardar cambios</button>}
        </section>

        <section className="panel">
          <h2>Registrar gestión</h2>
          <textarea rows={2} value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Ej.: Llamé, pide la malla y volver a llamar el viernes" />
          <div className="fila"><button className="btn" onClick={() => registrar('llamada')}><Icono n="telefono" t={16} /> Fue una llamada</button><button className="btn" onClick={() => registrar('nota')}><Icono n="editar" t={16} /> Guardar como nota</button></div>
          <h2 className="mt">Historial</h2>
          {props.length > 0 && <div className="props">{props.map((x) => <button key={x.id} className="btn peq" onClick={() => nav(`/propuesta/${x.id}`)}><Icono n="documento" t={14} /> {x.titulo}</button>)}</div>}
          {hist.length ? <ul className="historial">{hist.map((h) => (
            <li key={h.id}><span className={`canal ${h.canal}`}>{CANAL[h.canal] ?? h.canal}</span><div><b>{h.asunto ?? ''}</b><p>{limpio(h.contenido).slice(0, 220)}</p><span className="suave peq">{fechaHora(h.created_at)}</span></div></li>
          ))}</ul> : <p className="suave">Todavía no hay gestiones.</p>}
        </section>
      </div>
    </div>
  );
}

// Quita las marcas de formato de WhatsApp (*negrita*, _cursiva_, ~tachado~) para leer el historial.
function limpio(t) {
  return String(t ?? '').replace(/\*([^*\n]+)\*/g, '$1').replace(/(^|\s)_([^_\n]+)_/g, '$1$2').replace(/~([^~\n]+)~/g, '$1');
}
