/* global __VERSION_WEB__ */
import { useCallback, useEffect, useRef, useState } from 'react';
import { conectar, conectadoAntes, leer, tieneToken } from './drive.js';
import { pedir } from './ordenes.js';

// AdmisionGo Control (Eduardo, 31-12-2026): la app del celular es solo un control remoto de los dos flujos
// automáticos del PC de la oficina: «Masivo de flujo CRM» y «Atención inteligente WhatsApp». Lanzar, pausar,
// detener, programar y mirar las cifras. Cada botón responde al tiro: «Orden enviada» → «PC recibió» → resultado.
// La versión anterior (App.jsx) queda guardada sin uso.

const hora = (t) => (t ? new Date(t).toLocaleTimeString('es-CL', { hourCycle: 'h23', hour: '2-digit', minute: '2-digit' }) : '');
const dia = (t) => (t ? new Date(t).toLocaleDateString('es-CL', { weekday: 'short', day: 'numeric', month: 'short' }) : '');
const hace = (t) => { const m = Math.round((Date.now() - new Date(t).getTime()) / 60000); return m < 1 ? 'recién' : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : `hace ${Math.round(m / 1440)} días`; };
const comparar = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); return 0; };
const NOMBRE = {
  'masivo-iniciar': 'Lanzar masivo', pausar: 'Pausar masivo', seguir: 'Seguir masivo', detener: 'Detener masivo', resumen: 'Actualizar cifras',
  respuestas: 'Recorrer WhatsApp ahora', 'respuestas-detener': 'Detener atención inteligente', 'respuestas-auto': 'Guardar programa',
};

function Cifra({ n, t, alerta }) {
  return <div className={`cr-cifra${alerta ? ' alerta' : ''}`}><b>{n ?? '—'}</b><span>{t}</span></div>;
}

function Estado({ tipo, children }) {
  return <span className={`cr-estado ${tipo}`}><i />{children}</span>;
}

// Seguimiento de cada orden: enviada (celular) → recibida (acuse del PC) → hecha / error.
function useOrdenes(recargar) {
  const [lista, setLista] = useState(() => { try { return JSON.parse(localStorage.getItem('cr-ordenes') || '[]'); } catch { return []; } });
  const guardar = (l) => { const x = l.slice(-12); localStorage.setItem('cr-ordenes', JSON.stringify(x)); setLista(x); };
  const ref = useRef(lista); ref.current = lista;
  const enviar = async (accion, datos = {}, confirmar = '') => {
    if (confirmar && !window.confirm(confirmar)) return;
    const tmp = { id: `tmp${Date.now()}`, accion, estado: 'enviando', enviada: Date.now() };
    guardar([...ref.current, tmp]);
    try {
      const o = await pedir(accion, datos);
      guardar(ref.current.map((x) => (x.id === tmp.id ? { ...x, id: o.id, estado: 'enviada' } : x)));
    } catch (e) { guardar(ref.current.map((x) => (x.id === tmp.id ? { ...x, estado: 'error', msg: `No se pudo enviar: ${e.message}` } : x))); }
  };
  const esperando = lista.some((x) => (x.estado === 'enviada' || x.estado === 'recibida') && Date.now() - x.enviada < 10 * 60000);
  useEffect(() => {
    if (!esperando) return undefined;
    const t = setInterval(async () => {
      const a = await leer('admisiongo-movil-acuse.json').catch(() => null);
      const por = new Map((a?.items || []).map((x) => [x.id, x]));
      let cambio = false; let hecha = false;
      const nueva = ref.current.map((x) => {
        const k = por.get(x.id);
        if (!k || x.estado === 'hecha' || x.estado === 'error') return x;
        const estado = k.estado === 'recibida' ? 'recibida' : k.ok === false ? 'error' : 'hecha';
        if (estado === x.estado) return x;
        cambio = true; if (estado !== 'recibida') hecha = true;
        return { ...x, estado, recibida: k.recibida, t: k.t, msg: k.msg || '' };
      });
      if (cambio) guardar(nueva);
      if (hecha) { setTimeout(recargar, 3000); setTimeout(recargar, 25000); }
    }, 5000);
    return () => clearInterval(t);
  }, [esperando, recargar]);
  return { lista, enviar, enCurso: (acc) => lista.some((x) => acc.includes(x.accion) && (x.estado === 'enviando' || x.estado === 'enviada' || x.estado === 'recibida') && Date.now() - x.enviada < 10 * 60000) };
}

function Ordenes({ lista }) {
  const ult = [...lista].reverse().slice(0, 5);
  if (!ult.length) return null;
  const txt = (x) => ({
    enviando: 'Enviando orden…',
    enviada: `Orden enviada ${hora(x.enviada)} · esperando que el PC la tome (máx. 30 s)`,
    recibida: `PC recibió la orden ${hora(x.recibida)} · trabajando`,
    hecha: `Listo ${hora(x.t)} · ${x.msg}`,
    error: x.msg || 'No resultó',
  }[x.estado]);
  return (
    <section className="cr-card cr-ordenes">
      <h3>Órdenes al PC</h3>
      <ul>{ult.map((x) => <li key={x.id} className={x.estado}><b>{NOMBRE[x.accion] || x.accion}</b><span>{txt(x)}</span></li>)}</ul>
    </section>
  );
}

function Masivo({ res, enviar, enCurso }) {
  const m = res?.masivo || {};
  const sinCrm = Boolean(m.error);
  const estado = sinCrm ? ['gris', 'CRM sin respuesta'] : m.corriendo && m.pausado ? ['amarillo', 'En pausa'] : m.corriendo || res?.recorriendo ? ['verde', 'Trabajando'] : ['gris', 'Detenido'];
  const c = m.config || {};
  const a = c.alto || {};
  const alto = a.modo === 'leads' ? `alto a los ${a.leads} clientes` : a.modo === 'horas' ? `alto en ${a.horas} h` : a.modo === 'hora' ? `alto a las ${a.hora}` : 'sin alto';
  const canales = [c.gWeb && (c.wspCola ? 'WhatsApp Web en cola' : 'WhatsApp Web'), c.gCrm && 'WhatsApp del CRM', c.gCorreo && 'correo', 'tipificar'].filter(Boolean).join(' + ');
  const van = (m.leads || []).filter((l) => l.va).length;
  const paso = [...(res?.log || [])].reverse().find((e) => !/celular|sincron/i.test(e.s));
  const ocupado = enCurso(['masivo-iniciar', 'pausar', 'seguir', 'detener']);
  const u = res?.ultimoResumen;
  return (
    <section className="cr-card cr-flujo">
      <header><h2>Masivo de flujo CRM</h2><Estado tipo={estado[0]}>{estado[1]}</Estado></header>
      <p className="cr-que">Recorre los leads del CRM: WhatsApp, correo y tipificación.</p>
      <div className="cr-cifras">
        <Cifra n={res?.wspHoy} t="WhatsApp hoy" />
        <Cifra n={m.quedanHoy} t="Quedan hoy (tope)" />
        <Cifra n={(res?.cola || []).length} t="En cola" />
        <Cifra n={(res?.porTipificar || []).length} t="Por tipificar" alerta={(res?.porTipificar || []).length > 0} />
      </div>
      {c && Object.keys(c).length > 0 && <p className="cr-config"><b>Configuración del PC:</b> {canales} · {alto}{van ? ` · ${van} clientes en la página` : ''}{c.gWeb && m.mensajes?.whatsapp?.plantilla ? ` · plantilla «${m.mensajes.whatsapp.plantilla}»` : ''}</p>}
      {paso && estado[0] !== 'gris' && <p className="cr-paso">Ahora: {paso.s}{paso.d ? ` · ${paso.d}` : ''} <small>{hora(paso.t)}</small></p>}
      {sinCrm && <p className="cr-aviso">El PC no logra leer el CRM ({m.error}). Revisa que el CRM esté abierto en la oficina.</p>}
      <div className="cr-botones">
        {!(m.corriendo || res?.recorriendo) && <button className="cr-b principal" disabled={ocupado} onClick={() => enviar('masivo-iniciar', {}, 'El PC lanzará el masivo con la configuración guardada en el PC. ¿Lanzar?')}>Lanzar masivo</button>}
        {m.corriendo && !m.pausado && <button className="cr-b" disabled={ocupado} onClick={() => enviar('pausar')}>Pausar</button>}
        {m.corriendo && m.pausado && <button className="cr-b principal" disabled={ocupado} onClick={() => enviar('seguir')}>Seguir</button>}
        {(m.corriendo || res?.recorriendo) && <button className="cr-b peligro" disabled={ocupado} onClick={() => enviar('detener', {}, '¿Detener el masivo?')}>Detener</button>}
      </div>
      {ocupado && <p className="cr-nota">Hay una orden en camino: espera la respuesta del PC.</p>}
      {u?.fin && <p className="cr-ultimo">Último masivo: {dia(u.fin)} {hora(u.inicio)}–{hora(u.fin)} · {u.leads || 0} clientes · {u.web || 0} WhatsApp · {u.correo || 0} correos · {u.tip || 0} tipificados</p>}
    </section>
  );
}

function Atencion({ res, enviar, enCurso }) {
  const r = res?.recorridoResp || null;
  const a = res?.respAuto || {};
  const [prog, setProg] = useState(null);
  const p = prog || { activo: Boolean(a.activo), desde: a.desde || '09:00', hasta: a.hasta || '21:00', cadaMin: a.cadaMin || 120, max: a.max || 30, sinRespuestaDias: a.sinRespuestaDias || 2 };
  const cambiar = (k, v) => setProg({ ...p, [k]: v });
  const trabajando = r?.estado === 'respondiendo' && Date.now() - (r.fecha || 0) < 15 * 60000;
  const estado = trabajando ? ['verde', 'Trabajando'] : a.activo ? ['azul', `Programado ${a.desde}–${a.hasta}`] : ['gris', 'Detenido'];
  const ocupado = enCurso(['respuestas', 'respuestas-detener', 'respuestas-auto']);
  const n = (k) => (r ? r[k] || 0 : null);
  return (
    <section className="cr-card cr-flujo">
      <header><h2>Atención inteligente WhatsApp</h2><Estado tipo={estado[0]}>{estado[1]}</Estado></header>
      <p className="cr-que">Recorre los chats de WhatsApp Web y deja cada respuesta escrita. Tú la revisas y presionas Enviar.</p>
      {r && <p className="cr-config">{trabajando ? 'En curso' : 'Última vuelta'}: {dia(r.inicio)} {hora(r.inicio)}{r.estado !== 'respondiendo' ? `–${hora(r.fecha)}` : ''} · lanzada desde {r.origen === 'celular' ? 'el celular' : r.origen === 'programado' ? 'el programa' : 'el PC'}</p>}
      {r?.motivo && !trabajando && <p className="cr-aviso">Por qué terminó: {r.motivo}</p>}
      <div className="cr-cifras">
        <Cifra n={n('preparados')} t="Respuestas listas" />
        <Cifra n={n('interesados')} t="Interesados" />
        <Cifra n={n('sinRespuesta')} t="Sin respuesta" />
        <Cifra n={n('noInteresados')} t="No interesados" />
        <Cifra n={n('bajas')} t="Pidieron baja" alerta={n('bajas') > 0} />
        <Cifra n={n('saltados')} t="Saltados" />
      </div>
      <div className="cr-botones">
        {!trabajando && <label className="cr-check cr-solo"><input type="checkbox" checked={Boolean(a.enviarSolo)} disabled={ocupado} onChange={(e) => enviar('respuestas-auto', { ...p, enviarSolo: e.target.checked, soloEscribieron: e.target.checked || Boolean(a.soloEscribieron) })} /> <span><b>Enviar solo</b>: AdmisionGo presiona Enviar a los que te escribieron, si la respuesta está completa y el cliente está interesado. Máximo 30 al día sumado al masivo, con pausas largas; se detiene si WhatsApp avisa algo.</span></label>}
        {!trabajando && <button className="cr-b principal" disabled={ocupado} onClick={() => enviar('respuestas', { max: p.max, sinRespuestaDias: p.sinRespuestaDias, soloEscribieron: true, enviarSolo: Boolean(a.enviarSolo) })}>{a.enviarSolo ? 'Atender solo a los que me escribieron' : 'Responder a los que me escribieron'}</button>}
        {!trabajando && <button className="cr-b" disabled={ocupado} onClick={() => enviar('respuestas', { max: p.max, sinRespuestaDias: p.sinRespuestaDias })}>Recorrer todo</button>}
        {trabajando && <button className="cr-b peligro" disabled={ocupado} onClick={() => enviar('respuestas-detener')}>Detener</button>}
      </div>
      <details className="cr-prog" open={Boolean(prog)}>
        <summary>Programar vueltas automáticas {a.activo ? '(activo)' : '(apagado)'}</summary>
        <label className="cr-check"><input type="checkbox" checked={p.activo} onChange={(e) => cambiar('activo', e.target.checked)} /> Activar programa</label>
        <div className="cr-campos">
          <label>Desde<input type="time" value={p.desde} onChange={(e) => cambiar('desde', e.target.value)} /></label>
          <label>Hasta<input type="time" value={p.hasta} onChange={(e) => cambiar('hasta', e.target.value)} /></label>
          <label>Cada<select value={p.cadaMin} onChange={(e) => cambiar('cadaMin', Number(e.target.value))}>{[60, 120, 180, 240].map((x) => <option key={x} value={x}>{x / 60} h</option>)}</select></label>
          <label>Hasta<select value={p.max} onChange={(e) => cambiar('max', Number(e.target.value))}>{[10, 20, 30, 40, 60].map((x) => <option key={x} value={x}>{x} chats</option>)}</select></label>
          <label>Seguimiento<select value={p.sinRespuestaDias} onChange={(e) => cambiar('sinRespuestaDias', Number(e.target.value))}>{[1, 2, 3, 5, 7].map((x) => <option key={x} value={x}>a los {x} {x === 1 ? 'día' : 'días'}</option>)}</select></label>
        </div>
        <button className="cr-b" disabled={ocupado || !prog} onClick={() => { enviar('respuestas-auto', p); setProg(null); }}>{prog ? 'Guardar programa' : 'Sin cambios'}</button>
        <p className="cr-nota">Recomendado: de 09:00 a 21:00, cada 2 h, 30 chats. Necesita el PC prendido con WhatsApp Web abierto.</p>
      </details>
    </section>
  );
}

function Historial({ res }) {
  const h = [...(res?.historialFlujos || [])].sort((a, b) => (b.fin || b.inicio) - (a.fin || a.inicio)).slice(0, 15);
  return (
    <section className="cr-card">
      <h3>Historial de flujos</h3>
      {!h.length && <p className="cr-nota">Aún no termina ningún flujo. Cada masivo y cada vuelta de atención quedan aquí, con fecha, horario y si los lanzaste desde el celular o el PC.</p>}
      <ul className="cr-hist">{h.map((x) => (
        <li key={x.id}>
          <div><b>{x.nombre}</b><span className={`cr-origen ${x.origen === 'celular' ? 'cel' : ''}`}>{x.origen === 'celular' ? 'Celular' : x.origen === 'programado' ? 'Programado' : 'PC'}</span></div>
          <small>{dia(x.inicio)} · {hora(x.inicio)}–{hora(x.fin)}</small>
          <small>{x.flujo === 'masivo'
            ? `${x.leads || 0} clientes · ${x.web || 0} WhatsApp · ${x.crm || 0} WhatsApp CRM · ${x.correo || 0} correos · ${x.tip || 0} tipificados`
            : `${x.preparados || 0} respuestas listas · ${x.interesados || 0} interesados · ${x.sinRespuesta || 0} sin respuesta · ${x.bajas || 0} bajas`}</small>
        </li>
      ))}</ul>
    </section>
  );
}

function Versiones({ ext }) {
  const [pub, setPub] = useState({});
  useEffect(() => {
    Promise.all(['../version-web.json', '../ext/version.json'].map((u) => fetch(`${u}?t=${Date.now()}`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null)))
      .then(([w, e]) => setPub({ web: w?.version || '', ext: e?.version || '' }));
  }, []);
  const actualizar = async () => { try { const r = await navigator.serviceWorker?.getRegistration(); await r?.update(); const k = await caches.keys(); await Promise.all(k.map((x) => caches.delete(x))); } catch { /* sin caché */ } location.reload(); };
  const webVieja = pub.web && comparar(pub.web, __VERSION_WEB__) > 0;
  return (
    <div className="cr-versiones">
      {webVieja ? <button onClick={actualizar}>App {__VERSION_WEB__} · tocar para pasar a la {pub.web}</button> : <span>App {__VERSION_WEB__}</span>}
      {ext && <span className={pub.ext && comparar(pub.ext, ext) > 0 ? 'vieja' : ''}>PC {ext}{pub.ext && comparar(pub.ext, ext) > 0 ? ` · llega la ${pub.ext}` : ''}</span>}
    </div>
  );
}

export default function ControlRemoto() {
  const [listo, setListo] = useState(tieneToken());
  const [res, setRes] = useState(null);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);
  const cargar = useCallback(async () => {
    setCargando(true);
    try { setRes(await leer('admisiongo-celular.json')); setError(''); } catch (e) { setError(e.message); }
    setCargando(false);
  }, []);
  const entrar = async (interactivo) => { try { await conectar(interactivo); setListo(true); } catch (e) { setError(`No se pudo conectar: ${e.message}`); } };
  useEffect(() => { if (!listo && conectadoAntes()) entrar(false); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!listo) return undefined;
    cargar();
    const t = setInterval(() => { if (!document.hidden) cargar(); }, 30000);
    const v = () => { if (!document.hidden) cargar(); };
    document.addEventListener('visibilitychange', v);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', v); };
  }, [listo, cargar]);
  const { lista, enviar, enCurso } = useOrdenes(cargar);
  const edad = res?.fecha ? Date.now() - res.fecha : Infinity;
  const pcOk = edad < 15 * 60000;

  return (
    <div className="cr">
      <header className="cr-top">
        <img src="../logos/admisiongo-icono.png" alt="" />
        <div>
          <h1>AdmisionGo Control</h1>
          <Versiones ext={res?.ext} />
        </div>
        {listo && <button className="cr-recargar" onClick={cargar} disabled={cargando} aria-label="Actualizar cifras">{cargando ? '…' : '↻'}</button>}
      </header>
      <main className="cr-main">
        {!listo ? (
          <section className="cr-card"><h2>Conecta tu cuenta de Google</h2>
            <p className="cr-que">La misma cuenta con que conectaste «📱 Celular» en la extensión del PC.</p>
            <button className="cr-b principal" onClick={() => entrar(true)}>Conectar con Google</button>
            {error && <p className="cr-aviso">{error}</p>}
          </section>
        ) : (
          <>
            <section className={`cr-pc ${pcOk ? 'ok' : 'mal'}`}>
              <Estado tipo={pcOk ? 'verde' : 'rojo'}>{pcOk ? 'PC de la oficina conectado' : 'El PC no está reportando'}</Estado>
              <p>{res?.fecha ? `Último reporte ${hace(res.fecha)} (${dia(res.fecha)} ${hora(res.fecha)})` : 'Aún no llega ningún reporte del PC.'}</p>
              {!pcOk && <p className="cr-paso-pc">Las órdenes no van a llegar hasta que lo arregles en el PC: abre el menú de la extensión AdmisionGo (ícono arriba a la derecha en Chrome) y presiona «📱 Celular». Si Google lo pide, entra con tu cuenta.</p>}
              {error && <p className="cr-aviso">{error}</p>}
            </section>
            <Ordenes lista={lista} />
            <Masivo res={res} enviar={enviar} enCurso={enCurso} />
            <Atencion res={res} enviar={enviar} enCurso={enCurso} />
            <Historial res={res} />
          </>
        )}
      </main>
    </div>
  );
}
