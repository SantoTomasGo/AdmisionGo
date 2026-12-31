import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { postulantes, interacciones, propuestas } from '../lib/datos.js';
import { useApp } from '../components/comunes.jsx';
import Icono from '../components/Icono.jsx';
import SelectorCarrera from '../components/SelectorCarrera.jsx';
import { ESTADOS_POSTULANTE, fechaHora, telefonoWhatsApp } from '../lib/formato.js';
import { validarRut, normalizarRut } from '../lib/rut.js';
import { enviarWhatsApp, hayExtension, verConversacionWsp } from '../lib/whatsapp.js';
import { RESULTADOS_CRM, resultadoCrm } from '../lib/resultadosCrm.js';
import { Trato } from './Atender.jsx';
import { generoPostulante } from '../lib/nombres.js';
import { primerNombre } from '../lib/formato.js';
import BotonClaude from '../components/BotonClaude.jsx';
import ContinuidadEstudios from '../components/ContinuidadEstudios.jsx';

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
  const [resultado, setResultado] = useState('');
  const [crm, setCrm] = useState(null); // null | 'enviando' | 'en-crm'

  const cargar = () => {
    postulantes.uno(id).then((d) => { const x = { ...d, proximo_seguimiento: aLocal(d.proximo_seguimiento) }; setP(x); setOrig(JSON.stringify(x)); }).catch(() => nav('/postulantes'));
    interacciones.de(id).then(setHist);
    propuestas.de(id).then(setProps);
  };
  useEffect(cargar, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  // Respuesta de la extensión al «Tipificar en CRM»: primero «recibido», luego el resultado del flujo en el CRM.
  useEffect(() => {
    const fn = (e) => {
      if (e.source !== window || e.data?.fuente !== 'admision-st-ext' || e.data.tipo !== 'crm-finalizar') return;
      if (e.data.paso === 'enviado') { if (!e.data.ok) { setCrm(null); avisar(`No pude tipificar en el CRM: ${e.data.motivo}`); } else setCrm('en-crm'); return; }
      setCrm(null);
      avisar(e.data.ok ? `Tipificado en el CRM${e.data.ya ? ' (ya estaba así)' : ''}.${e.data.aviso ? ` Ojo: ${e.data.aviso}.` : ''}` : `El CRM no terminó: ${e.data.motivo}. Revísalo en el CRM.`);
    };
    addEventListener('message', fn);
    return () => removeEventListener('message', fn);
  }, [avisar]);
  if (!p) return <div className="vacio">Cargando…</div>;
  const set = (k) => (e) => setP({ ...p, [k]: e.target.value });
  const cambiado = JSON.stringify(p) !== orig;

  async function guardar() {
    if (p.rut && !validarRut(p.rut)) return avisar('El RUT no es válido');
    const fresco = await postulantes.uno(p.id).catch(() => null); // el trámite se guarda aparte: no pisarlo
    const g = await postulantes.guardar({ ...p, ...(fresco ? { tramite: fresco.tramite } : {}), rut: p.rut ? normalizarRut(p.rut) : '', proximo_seguimiento: p.proximo_seguimiento ? new Date(`${p.proximo_seguimiento}T10:00`).toISOString() : null });
    const x = { ...g, proximo_seguimiento: aLocal(g.proximo_seguimiento) };
    setP({ ...x, carreras: p.carreras }); setOrig(JSON.stringify({ ...x, carreras: p.carreras }));
    avisar('Cambios guardados');
  }
  async function registrar(canal) {
    if (!nota.trim()) return avisar('Escribe qué pasó en la gestión');
    await interacciones.registrar({ postulante_id: p.id, canal, tipo: 'gestion', contenido: nota.trim() });
    setNota(''); interacciones.de(id).then(setHist); avisar('Gestión registrada');
  }

  // «Tipificar en CRM» (Eduardo, 29-12-2026): eliges el resultado final y la extensión hace todo el flujo en el CRM.
  async function tipificarCrm() {
    const r = resultadoCrm(resultado);
    if (!r) return avisar('Elige el resultado de la gestión');
    if (!telefonoWhatsApp(p.telefono)) return avisar('Falta un teléfono válido para encontrar el lead en el CRM');
    if (!hayExtension()) return avisar('Necesitas la extensión de AdmisionGo para tipificar en el CRM');
    const texto = nota.trim() ? `${r.nota} ${nota.trim()}` : r.nota;
    await interacciones.registrar({ postulante_id: p.id, canal: 'sistema', tipo: 'gestion', asunto: `Resultado: ${r.t}`, contenido: `${texto}\nCRM: ${r.estado}${r.motivo ? ` · ${r.motivo}` : ''}` });
    if (r.local && p.estado !== r.local) { const g = await postulantes.guardar({ ...p, estado: r.local, proximo_seguimiento: p.proximo_seguimiento ? new Date(`${p.proximo_seguimiento}T10:00`).toISOString() : null }); const x = { ...g, proximo_seguimiento: aLocal(g.proximo_seguimiento), carreras: p.carreras }; setP(x); setOrig(JSON.stringify(x)); }
    setNota(''); interacciones.de(id).then(setHist);
    setCrm('enviando');
    window.postMessage({ fuente: 'admision-st', tipo: 'crm-finalizar', telefono: p.telefono, nombre: p.nombre, estado: r.estado, motivo: r.motivo, nota: texto }, '*');
    avisar('Tipificando en el CRM: la extensión busca el lead, deja la nota y cambia el estado.');
  }
  const resSel = resultadoCrm(resultado);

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
          <BotonClaude nombre={p.nombre} telefono={p.telefono} email={p.email || ''} postulanteId={p.id} carrera={p.carreras?.nombre || ''} />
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
          <div className="fila res-crm">
            <select value={resultado} onChange={(e) => setResultado(e.target.value)} aria-label="Resultado de la gestión"><option value="">Resultado de la gestión…</option>{RESULTADOS_CRM.map((r) => <option key={r.id} value={r.id}>{r.t}</option>)}</select>
            <button className="btn pri" disabled={!resultado || Boolean(crm)} onClick={tipificarCrm}>{crm ? 'Tipificando en CRM…' : 'Tipificar en CRM'}</button>
          </div>
          {resSel && <small className="suave">En el CRM queda: <b>{resSel.estado}{resSel.motivo ? ` · ${resSel.motivo}` : ''}</b>. Nota: «{resSel.nota}{nota.trim() ? ` ${nota.trim()}` : ''}». Si la conversación sigue abierta, se finaliza con el mismo motivo.</small>}
          <h2 className="mt">Historial</h2>
          {props.length > 0 && <div className="props">{props.map((x) => <button key={x.id} className="btn peq" onClick={() => nav(`/propuesta/${x.id}`)}><Icono n="documento" t={14} /> {x.titulo}</button>)}</div>}
          {hist.length ? <ul className="historial">{hist.map((h) => (
            <li key={h.id}>{h.canal === 'whatsapp' && telefonoWhatsApp(p.telefono)
              // Eduardo (31-12-2026): la etiqueta WhatsApp abre la conversación en la pestaña de WhatsApp Web, sin escribir nada.
              ? <button type="button" className="canal whatsapp canal-abrir" title="Abrir esta conversación en WhatsApp Web (no escribe nada)" onClick={async () => avisar((await verConversacionWsp(p.telefono)).motivo || 'Conversación abierta en WhatsApp Web.')}><Icono n="whatsapp" t={12} /> Ver chat</button>
              : <span className={`canal ${h.canal}`}>{CANAL[h.canal] ?? h.canal}</span>}<div><b>{h.asunto ?? ''}</b><p>{limpio(h.contenido).slice(0, 220)}</p><span className="suave peq">{fechaHora(h.created_at)}</span></div></li>
          ))}</ul> : <p className="suave">Todavía no hay gestiones.</p>}
        </section>
      </div>
      <ContinuidadEstudios postulante={p} alGuardar={(g) => { setP((x) => ({ ...x, tramite: g.tramite, estado: g.estado })); setOrig((o) => { try { const j = JSON.parse(o); return JSON.stringify({ ...j, tramite: g.tramite, estado: g.estado }); } catch { return o; } }); interacciones.de(id).then(setHist); }} />
    </div>
  );
}

// Quita las marcas de formato de WhatsApp (*negrita*, _cursiva_, ~tachado~) para leer el historial.
function limpio(t) {
  return String(t ?? '').replace(/\*([^*\n]+)\*/g, '$1').replace(/(^|\s)_([^_\n]+)_/g, '$1$2').replace(/~([^~\n]+)~/g, '$1');
}
