import { useEffect, useState } from 'react';
import { hayExtension } from '../lib/whatsapp.js';
import { useApp } from './comunes.jsx';
import Icono from './Icono.jsx';

// «Atención inteligente WhatsApp» (Eduardo, 31-12-2026): el PC recorre los chats de clientes y deja escritas las
// respuestas con IA (nunca envía). Aquí se lanza, se detiene, se programa y se ve qué hizo.
const pedir = (datos) => new Promise((ok) => {
  const pid = Math.random().toString(36).slice(2);
  const t = setTimeout(() => { removeEventListener('message', fn); ok({ error: 'la extensión no respondió' }); }, 20000);
  function fn(e) { if (e.source !== window || e.data?.fuente !== 'admision-st-ext' || e.data.tipo !== 'respuestas-resultado' || e.data.pid !== pid) return; clearTimeout(t); removeEventListener('message', fn); ok(e.data); }
  addEventListener('message', fn);
  window.postMessage({ fuente: 'admision-st', tipo: 'respuestas', pid, ...datos }, '*');
});
const hora = (t) => (t ? new Date(t).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }) : '');
const CLASE = { interesado: 'Interesado', 'no interesado': 'No interesado', baja: 'Pidió la baja', 'sin respuesta': 'Nunca respondió', esperando: 'Respondió antes, ahora no' };

export default function AtencionInteligente() {
  const { avisar } = useApp();
  const [st, setSt] = useState(null);
  const [cfg, setCfg] = useState(null);
  const [verItems, setVerItems] = useState(false);
  useEffect(() => {
    const oir = (e) => { if (e.source === window && e.data?.fuente === 'admision-st-ext' && e.data.tipo === 'respuestas-resultado' && !e.data.pid) { setSt(e.data.estado || null); setCfg((c) => c || e.data.config || {}); } };
    addEventListener('message', oir);
    pedir({ leer: true }).then((r) => { if (!r.error) { setSt(r.estado || null); setCfg({ activo: false, desde: '09:00', hasta: '21:00', cadaMin: 120, max: 30, sinRespuestaDias: 2, ...(r.config || {}) }); } });
    return () => removeEventListener('message', oir);
  }, []);
  if (!hayExtension()) return null;
  const corriendo = st?.estado === 'respondiendo' && Date.now() - (st.fecha || 0) < 10 * 60000;
  const lanzar = async (soloEscribieron = false, forzarEnvio = false) => { avisar('Orden enviada al PC…'); const r = await pedir({ ahora: true, max: cfg?.max, sinRespuestaDias: cfg?.sinRespuestaDias, soloEscribieron, desdeAbajo: soloEscribieron, enviarSolo: soloEscribieron && (forzarEnvio || Boolean(cfg?.enviarSolo)) }); avisar(r.error || r.msg || 'Recorrido iniciado.'); };
  const detener = async () => { const r = await pedir({ detener: true }); avisar(r.error || r.msg || 'Deteniendo.'); };
  const guardar = async (n) => { setCfg(n); const r = await pedir({ ...n }); avisar(r.error || r.msg); if (r.config) setCfg(r.config); };
  const items = st?.items || [];
  return (
    <section className="ini-card ai" aria-label="Atención inteligente WhatsApp">
      <div className="pr-cab">
        <div>
          <h2>Atención inteligente WhatsApp</h2>
          <p>Recorre tus chats de WhatsApp Web y deja escrita la respuesta de cada cliente según lo que preguntó. A los que no contestaron les deja un seguimiento. No envía nada: tú revisas y presionas Enviar.</p>
        </div>
        <div className="ai-acc">
          {corriendo
            ? <button type="button" className="btn peq" onClick={detener}><Icono n="alerta" t={14} /> Detener</button>
            : <>
              <button type="button" className="btn pri peq ai-solo-btn" onClick={() => lanzar(true, true)} title="Baja al final de la lista de WhatsApp Web y, del más antiguo al más nuevo, responde con IA a los que te escribieron, revisa que no tenga avisos y envía. Lo dudoso queda preparado. Máximo 30 al día con el masivo; reloj en cada pausa."><Icono n="whatsapp" t={14} /> Atender solo, desde el más antiguo</button>
              <button type="button" className="btn pri peq" onClick={() => lanzar(true)} title="Solo los chats donde el cliente escribió último; se salta a quienes ya les escribiste hoy"><Icono n="whatsapp" t={14} /> Responder a los que me escribieron</button>
              <button type="button" className="btn peq" onClick={() => lanzar(false)} title="Todos los chats: responde a los que escribieron y deja seguimiento a los que no contestan"><Icono n="enviar" t={14} /> Recorrer todo</button>
            </>}
        </div>
      </div>
      {st && (
        <p className={`ai-estado${corriendo ? ' vivo' : ''}`}>
          {corriendo ? 'En curso' : st.estado === 'error' ? 'Se detuvo con error' : 'Último recorrido'}
          {` · ${st.origen === 'celular' ? 'lanzado desde el celular' : st.origen === 'automático' ? 'programado' : 'lanzado desde el PC'} · ${hora(st.inicio)}${st.fin ? `–${hora(st.fin)}` : ''}`}
          {` · ${st.enviados ? `${st.enviados} enviadas solas · ` : ''}${st.preparados || 0} respuestas escritas · ${st.interesados || 0} interesados · ${st.noInteresados || 0} no interesados · ${st.bajas || 0} bajas · ${st.saltados || 0} saltados`}
          {st.motivo ? ` · ${st.motivo}` : ''}
        </p>
      )}
      {corriendo && st.actual && (
        <p className="ai-dedo" aria-live="polite"><span aria-hidden="true">👉</span> Atendiendo ahora en WhatsApp Web: <b>{st.actual.titulo || `+56 ${st.actual.telefono}`}</b> desde las {hora(st.actual.desde)}</p>
      )}
      {items.length > 0 && <button type="button" className="lnk" onClick={() => setVerItems((v) => !v)}>{verItems ? 'Ocultar detalle' : `Ver los ${items.length} chats revisados`}</button>}
      {verItems && (
        <ol className="ai-items">
          {items.slice().reverse().map((i) => (
            <li key={`${i.telefono}-${i.hora}`}><b>+56 {i.telefono}</b> <span className={`ai-clase ${String(i.clasificacion || '').replace(/\s/g, '-')}`}>{CLASE[i.clasificacion] || i.clasificacion || '—'}</span> {i.accion === 'preparado' ? `respuesta escrita (${i.intencion}${i.motor === 'claude' ? ', Claude' : ''})` : `saltado: ${i.motivo}`}</li>
          ))}
        </ol>
      )}
      {cfg && (
        <div className="ai-prog">
          <label className="ai-sw"><input type="checkbox" checked={Boolean(cfg.activo)} onChange={(e) => guardar({ ...cfg, activo: e.target.checked })} /> Programado</label>
          <label>de <input type="time" value={cfg.desde} onChange={(e) => setCfg({ ...cfg, desde: e.target.value })} onBlur={() => guardar(cfg)} /></label>
          <label>a <input type="time" value={cfg.hasta} onChange={(e) => setCfg({ ...cfg, hasta: e.target.value })} onBlur={() => guardar(cfg)} /></label>
          <label>cada <select value={cfg.cadaMin} onChange={(e) => guardar({ ...cfg, cadaMin: Number(e.target.value) })}>{[60, 120, 180, 240].map((m) => <option key={m} value={m}>{m / 60} h</option>)}</select></label>
          <label>hasta <select value={cfg.max} onChange={(e) => guardar({ ...cfg, max: Number(e.target.value) })}>{[10, 20, 30, 40, 60].map((m) => <option key={m} value={m}>{m}</option>)}</select> respuestas</label>
          <label>seguimiento si no contesta en <select value={cfg.sinRespuestaDias} onChange={(e) => guardar({ ...cfg, sinRespuestaDias: Number(e.target.value) })}>{[1, 2, 3, 5, 7].map((m) => <option key={m} value={m}>{m} {m === 1 ? 'día' : 'días'}</option>)}</select></label>
        </div>
      )}
      <label className="ai-solo"><input type="checkbox" checked={Boolean(cfg?.enviarSolo)} onChange={(e) => guardar({ ...cfg, enviarSolo: e.target.checked, soloEscribieron: e.target.checked || Boolean(cfg?.soloEscribieron) })} /> <b>Enviar solo</b> en «Responder a los que me escribieron» y en el programado: AdmisionGo presiona Enviar cuando la respuesta está completa y el cliente está interesado. Máximo 30 WhatsApp al día (suma con el masivo); pausa larga entre envíos; se detiene si WhatsApp muestra un aviso. Lo dudoso queda preparado para ti.</label>
      <p className="ai-nota">Necesita el PC encendido con WhatsApp Web y AdmisionGo abiertos. Se pausa sola si estás usando WhatsApp o hay un masivo.</p>
    </section>
  );
}
