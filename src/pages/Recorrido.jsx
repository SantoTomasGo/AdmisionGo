import { useEffect, useState } from 'react';
import { useApp } from '../components/comunes.jsx';
import Icono from '../components/Icono.jsx';

// Recorrido de la base, configurado y controlado desde AdmisionGo. El recorrido corre en la pestaña
// del CRM (bandeja de leads) mediante la extensión. Antes de partir muestra qué leads recorrerá,
// cuáles salta y por qué, por qué medio y a qué ritmo. El recorrido envía solo (decisión de Eduardo, 22-12-2026).
const MEDIOS = [['web', 'WhatsApp Web'], ['crm', 'WhatsApp del CRM'], ['correo', 'Correo (Outlook)'], ['web+crm', 'WhatsApp Web + WhatsApp CRM'], ['web+correo', 'WhatsApp Web + correo'], ['crm+correo', 'WhatsApp del CRM + correo'], ['web+crm+correo', 'WhatsApp Web + CRM + correo']];
const DEFECTO = { medio: 'web', limite: 30, min: 60, max: 120, saltarContactados: true, saltarTrabajados: true, diasTrabajado: 7 };

function pedir(accion, config) {
  return new Promise((listo) => {
    const id = `rec-${Date.now()}-${Math.random()}`;
    const fin = setTimeout(() => { window.removeEventListener('message', m); listo({ error: 'La extensión no respondió. Revisa que esté instalada y activa (arriba debe decir Extensión ✓).' }); }, 8000);
    function m(e) {
      if (e.source !== window || e.data?.fuente !== 'admision-st-ext' || e.data.tipo !== 'recorrido-respuesta' || e.data.id !== id) return;
      clearTimeout(fin); window.removeEventListener('message', m); listo(e.data);
    }
    window.addEventListener('message', m);
    window.postMessage({ fuente: 'admision-st', tipo: 'recorrido', id, accion, config }, '*');
  });
}
const fechaCorta = (iso) => new Date(iso).toLocaleDateString('es-CL', { day: '2-digit', month: '2-digit' });

export default function Recorrido() {
  const { avisar } = useApp();
  const [config, setConfig] = useState(DEFECTO);
  const [vista, setVista] = useState(null);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);
  const hayExt = Boolean(document.documentElement.dataset.admisionExt);

  useEffect(() => { if (hayExt) pedir('leer-config').then((r) => r.config && setConfig({ ...DEFECTO, ...r.config })); }, [hayExt]);

  const cambiar = (k, v) => {
    const c = { ...config, [k]: v };
    setConfig(c);
    pedir('guardar', c); // la cápsula del CRM y un recorrido en curso lo toman al tiro
    if (vista) setVista(null);
  };
  async function revisar() {
    setCargando(true); setError('');
    const r = await pedir('vista', config);
    setCargando(false);
    if (r.error) { setError(r.error); setVista(null); return; }
    setVista(r);
  }
  async function accion(a) {
    const r = await pedir(a, config);
    if (r.error) return setError(r.error);
    avisar(a === 'iniciar' ? 'Recorrido iniciado en la pestaña del CRM' : a === 'pausar' ? 'Recorrido en pausa' : 'Recorrido detenido');
    setTimeout(revisar, 800);
  }

  const leads = vista?.leads ?? [];
  const van = leads.filter((l) => l.va);
  const usaWeb = config.medio.startsWith('web');
  const quedanWsp = Math.max(0, config.limite - (vista?.wspHoy ?? 0));
  const alcance = usaWeb ? Math.min(van.length, quedanWsp) : van.length;
  const minutos = Math.round((alcance * ((config.min + config.max) / 2 + 40) + Math.floor(alcance / 15) * 390) / 60);

  if (!hayExt) return <div className="col"><h1>Recorrido de la base</h1><div className="card">Para recorrer la base necesitas la extensión de AdmisionGo. <a href="ext/" target="_blank" rel="noreferrer">Instalarla</a>.</div></div>;
  return (
    <div className="col">
      <div className="titulo-fila"><h1>Recorrido de la base</h1></div>
      <p className="suave">Recorre los leads que tengas en pantalla en la bandeja del CRM, uno por uno. Envía el WhatsApp (y, si lo eliges, la plantilla del WhatsApp del CRM), tipifica como Contactado, cierra la ficha y sigue con el siguiente. Al presionar Iniciar, en el CRM se abre una ventana para elegir qué gestiones hace (WhatsApp Web, WhatsApp del CRM, correo por Outlook web, tipificar, cerrar ficha). Cada pestaña se pone al frente mientras trabaja. Puedes pausar o detener cuando quieras.</p>

      <div className="rec-grid">
        <div className="card rec-config">
          <h3>1. Cómo recorrer</h3>
          <label>Medio
            <select value={config.medio} onChange={(e) => cambiar('medio', e.target.value)}>{MEDIOS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
          </label>
          <label>Límite de WhatsApp Web por día
            <input type="number" min="1" max="200" value={config.limite} onChange={(e) => cambiar('limite', Math.max(1, +e.target.value || 1))} />
          </label>
          <label>Espera entre chats (segundos)
            <span className="rec-rango"><input type="number" min="20" value={config.min} onChange={(e) => cambiar('min', Math.max(20, +e.target.value || 20))} /> a <input type="number" min="25" value={config.max} onChange={(e) => cambiar('max', Math.max(config.min + 5, +e.target.value || 25))} /></span>
          </label>
          <label className="rec-check"><input type="checkbox" checked={config.saltarContactados} onChange={(e) => cambiar('saltarContactados', e.target.checked)} /> Saltar los que ya están «Contactado» en el CRM</label>
          <label className="rec-check"><input type="checkbox" checked={config.saltarTrabajados} onChange={(e) => cambiar('saltarTrabajados', e.target.checked)} /> Saltar los que ya trabajé en los últimos
            <input type="number" min="1" max="60" value={config.diasTrabajado} onChange={(e) => cambiar('diasTrabajado', Math.max(1, +e.target.value || 7))} style={{ width: 56 }} /> días</label>
          <p className="suave peq">Para cuidar tu WhatsApp: ritmo humano, una pausa de 6 a 10 minutos cada 10 mensajes, el límite diario (sugerido 30) y un alto inmediato si WhatsApp muestra cualquier aviso. El correo lo envías tú en Outlook. La plantilla es la que tengas elegida en «Enviar información».</p>
          <button className="btn pri" onClick={revisar} disabled={cargando}><Icono n="buscar" t={16} /> {cargando ? 'Revisando la bandeja…' : 'Ver qué va a recorrer'}</button>
          {error && <p className="rec-error">{error}</p>}
        </div>

        <div className="card rec-plan">
          <h3>2. Qué va a recorrer</h3>
          {!vista ? <p className="suave">Abre el CRM en la bandeja de leads, fíltrala como quieras y presiona «Ver qué va a recorrer».</p> : (<>
            <div className="rec-resumen">
              <div><b>{leads.length}</b><span>leads en pantalla</span></div>
              <div className="ok"><b>{van.length}</b><span>recorrerá</span></div>
              <div className="sal"><b>{leads.length - van.length}</b><span>saltará</span></div>
              <div><b>{leads.filter((l) => !l.trabajado).length}</b><span>pendientes</span></div>
            </div>
            <p className="rec-como">Por <b>{MEDIOS.find(([v]) => v === config.medio)?.[1]}</b>, cada {config.min}–{config.max} s.
              {usaWeb && <> Hoy llevas {vista.wspHoy} WhatsApp Web; quedan <b>{quedanWsp}</b> antes del límite.</>} Alcanza a {alcance} leads, en aprox. <b>{minutos} min</b>.</p>
            <div className="planilla-envoltura rec-tabla">
              <table className="planilla">
                <thead><tr><th>Lead</th><th>Estado CRM</th><th>En AdmisionGo</th><th>Recorrido</th></tr></thead>
                <tbody>{leads.map((l) => (
                  <tr key={l.telefono} className={l.va ? '' : 'rec-salta'}>
                    <td><b>{l.nombre || '—'}</b><span className="suave peq">{l.telefono}</span></td>
                    <td>{l.estado || '—'}</td>
                    <td>{l.trabajado ? <span className="rec-tag t">✓ trabajado {fechaCorta(l.trabajado)}</span> : <span className="rec-tag p">● pendiente</span>}</td>
                    <td>{l.va ? <span className="rec-tag va">Irá</span> : <span className="suave peq">Salta: {l.motivo}</span>}</td>
                  </tr>))}
                </tbody>
              </table>
            </div>
            <div className="fila">
              {!vista.corriendo && <button className="btn pri" disabled={!van.length} onClick={() => accion('iniciar')}>▶ Iniciar recorrido en el CRM</button>}
              {vista.corriendo && <button className="btn pri" onClick={() => accion(vista.pausado ? 'iniciar' : 'pausar')}>{vista.pausado ? '▶ Seguir' : '⏸ Pausar'}</button>}
              {vista.corriendo && <button className="btn peligro" onClick={() => accion('detener')}>⏹ Detener</button>}
              <button className="btn" onClick={revisar}>Actualizar vista</button>
            </div>
          </>)}
        </div>
      </div>
    </div>
  );
}
