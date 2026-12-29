import { useEffect, useMemo, useState } from 'react';
import { plantillas as plApi } from '../lib/datos.js';
import { ordenarPlantillas, generar } from '../lib/mensajes.js';
import { fechaHora } from '../lib/formato.js';

// Réplica del masivo de la extensión en el celular (Eduardo, 25-12-2026): las mismas opciones que la cápsula del
// CRM (gestiones, alto programado y plantillas), siempre a la vista lo que quedó guardado en el PC, a quiénes se
// enviará y cuánto tardaría, antes de partir. Las protecciones fijas (tope diario, ritmo, bajas) no se cambian.
const CLAVE = 'mv-config-masivo';
const GESTIONES = [
  ['gWeb', 'WhatsApp Web', 'Ficha y mensaje de la plantilla elegida, desde tu WhatsApp de la oficina.'],
  ['wspCola', '↳ Dejar el WhatsApp Web en cola', 'No lo envía ahora: lo deja en «WhatsApp pendientes».'],
  ['gCrm', 'WhatsApp del CRM', 'La plantilla del botón verde del CRM (si el lead tiene disponibles).'],
  ['gCorreo', 'Correo por Outlook web', 'Si el lead tiene correo.'],
  ['cerrar', 'Cerrar la ficha del lead', 'Al terminar cada lead.'],
];
const horaCorta = (t) => new Date(t).toLocaleTimeString('es-CL', { hourCycle: 'h23', hour: '2-digit', minute: '2-digit' });
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const soloElegibles = (c = { gWeb: true, cerrar: true }) => ({ gWeb: !!c.gWeb, wspCola: !!c.wspCola, gCrm: !!c.gCrm, gCorreo: !!c.gCorreo, cerrar: c.cerrar !== false, alto: { modo: '', horas: 3, hora: '18:00', leads: 20, ...(c.alto || {}) }, plantillaWsp: c.plantillaWsp || '', plantillaCorreo: c.plantillaCorreo || '' });

export default function ConfigMasivo({ masivo, orden, volver, perfil = {} }) {
  const hayPc = Boolean(masivo && !masivo.error && masivo.config);
  const guardada = useMemo(() => soloElegibles(hayPc ? masivo.config : undefined), [hayPc, masivo?.config]); // eslint-disable-line react-hooks/exhaustive-deps
  const [c, setC] = useState(() => { try { return { ...guardada, ...JSON.parse(localStorage.getItem(CLAVE) || 'null') }; } catch { return guardada; } });
  const [pl, setPl] = useState([]);
  useEffect(() => { plApi.lista().then((l) => setPl([...l].sort(ordenarPlantillas))).catch(() => {}); }, []);
  useEffect(() => { localStorage.setItem(CLAVE, JSON.stringify(c)); }, [c]);
  // Al abrir la pantalla se pide al PC la lista y la configuración al día (sin que tengas que presionar nada).
  useEffect(() => { if (!hayPc || Date.now() - (masivo?.fecha || 0) > 5 * 60000) orden('resumen', {}, '', true); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (k, v) => setC((x) => ({ ...x, [k]: v, ...(k === 'gWeb' && !v ? { wspCola: false } : {}) }));
  const setAlto = (k, v) => setC((x) => ({ ...x, alto: { ...x.alto, [k]: v } }));

  // Sin respuesta del PC igual se configura y se parte: la orden lleva todos los parámetros.
  const m = hayPc ? masivo : { leads: [], mensajes: {}, wspHoy: 0, quedanHoy: null, segWeb: 120, pagina: 0, enRemarketing: true };
  const leads = m.leads || [];
  const hayLista = hayPc && leads.length > 0;
  const van = leads.filter((l) => l.va);
  const saltan = leads.filter((l) => !l.va);
  // Proyección (mismo cálculo que la extensión, aproximado): tope diario, alto y segundos por cliente.
  const por = 30 + (c.gWeb && !c.wspCola ? m.segWeb || 120 : 0) + (c.gCrm ? 12 : 0) + (c.gCorreo ? 45 : 0);
  let total = van.length, nota = 'de esta página del CRM; si no pones alto, sigue con las páginas siguientes';
  if (c.alto.modo === 'leads') { total = Math.min(van.length, Number(c.alto.leads) || 20); nota = `alto después de ${c.alto.leads} leads`; }
  let finAlto = 0;
  if (c.alto.modo === 'horas') finAlto = Date.now() + Number(c.alto.horas || 3) * 3600000;
  if (c.alto.modo === 'hora') { const [h, m] = c.alto.hora.split(':').map(Number); const d = new Date(); d.setHours(h, m, 0, 0); if (d <= new Date()) d.setDate(d.getDate() + 1); finAlto = d.getTime(); }
  if (finAlto) { total = Math.min(van.length, Math.max(1, Math.floor((finAlto - Date.now()) / 1000 / por))); nota = `los que caben hasta las ${horaCorta(finAlto)}`; }
  if (c.gWeb && !c.wspCola && m.quedanHoy != null && m.quedanHoy < total) { total = m.quedanHoy; nota = `tope diario de WhatsApp: te quedan ${m.quedanHoy} hoy`; }
  const fin = Date.now() + total * por * 1000;
  const tarde = new Date(fin).getHours() >= 21 || new Date(fin).getDate() !== new Date().getDate();
  const ninguna = !c.gWeb && !c.gCrm && !c.gCorreo;
  const cambiada = !igual(c, guardada);
  const plWsp = pl.filter((p) => p.canal === 'whatsapp');
  const plCorreo = pl.filter((p) => p.canal === 'outlook');
  const nombrePl = (id) => pl.find((p) => p.id === id)?.nombre;
  const mWsp = c.plantillaWsp ? nombrePl(c.plantillaWsp) : m.mensajes?.whatsapp?.plantilla;
  const mCorreo = c.plantillaCorreo ? nombrePl(c.plantillaCorreo) : m.mensajes?.outlook?.plantilla;
  const canales = [c.gWeb && (c.wspCola ? 'WhatsApp Web en cola' : 'WhatsApp Web'), c.gCrm && 'WhatsApp CRM', c.gCorreo && 'correo', 'tipificar', c.cerrar && 'cerrar ficha'].filter(Boolean).join(' + ');
  const resumen = `${total} clientes · ${canales}${c.gWeb ? ` · WhatsApp: «${mWsp || 'la recordada en AdmisionGo'}»` : ''}${c.gCorreo ? ` · correo: «${mCorreo || 'la recordada'}»` : ''} · terminaría cerca de las ${horaCorta(fin)}`;
  const textoAlto = c.alto.modo === 'leads' ? `${c.alto.leads} leads` : c.alto.modo === 'horas' ? `${c.alto.horas} h` : c.alto.modo === 'hora' ? `a las ${c.alto.hora}` : 'sin alto';
  const iniciar = () => orden('masivo-iniciar', { config: { ...c, aceptarTarde: false } }, !hayLista ? `¿Iniciar el masivo en el PC?\n\n${canales}${c.gWeb ? ` · WhatsApp: «${mWsp || 'la recordada en AdmisionGo'}»` : ''} · alto: ${textoAlto}.\n\nEl PC trabaja la vista Remarketing del CRM con estos parámetros. Mira el avance en «Hoy».` : `¿Iniciar el masivo en el PC?\n\n${resumen}.\n\nPrimeros: ${van.slice(0, total).slice(0, 8).map((l) => l.nombre).join(', ')}${total > 8 ? '…' : ''}`);

  return (
    <>
      <button className="mv-volver" onClick={volver}>← Hoy</button>
      <div className="mv-card mv-form">
        <h2>Configuración del masivo</h2>
        {hayPc ? <p className="mv-suave">Guardada en el PC: {fechaHora(masivo.fecha)}{cambiada ? ' · ⚠ tienes cambios sin guardar' : ' · coincide con lo que ves'}</p>
          : <p className="mv-alerta">Aún no llega la configuración del PC{masivo?.error ? ` (${masivo.error})` : ''}. Igual puedes elegir todo e iniciar: la orden viaja con estos parámetros y el PC la ejecuta en menos de 1 minuto.</p>}
        {m.corriendo && <p className="mv-alerta">El masivo está {m.pausado ? 'pausado' : 'trabajando'} ahora: los cambios se aplican al guardar.</p>}
        <b>¿Qué gestiones hago en cada lead?</b>
        {GESTIONES.map(([k, t, ayuda]) => (
          <label key={k} className={`mv-chk ${k === 'wspCola' && !c.gWeb ? 'off' : ''}`}>
            <input type="checkbox" checked={!!c[k]} disabled={k === 'wspCola' && !c.gWeb} onChange={(e) => set(k, e.target.checked)} />
            <span><b>{t}</b><small>{ayuda}</small></span>
          </label>
        ))}
        <label className="mv-chk off"><input type="checkbox" checked disabled /><span><b>Tipificar en el CRM (siempre)</b><small>Obligatorio después de cada envío.</small></span></label>
        {ninguna && <p className="mv-alerta">Elige al menos un envío.</p>}

        <b>⏱ Alto programado</b>
        <div className="mv-seg">{[['', 'Sin alto'], ['leads', 'Leads'], ['horas', 'Horas'], ['hora', 'A una hora']].map(([m, n]) => <button key={m} className={c.alto.modo === m ? 'on' : ''} onClick={() => setAlto('modo', m)}>{n}</button>)}</div>
        {c.alto.modo === 'leads' && <label>Detener después de<input type="number" min="1" inputMode="numeric" value={c.alto.leads} onChange={(e) => setAlto('leads', Number(e.target.value))} /></label>}
        {c.alto.modo === 'horas' && <label>Detener después de (horas)<input type="number" min="0.5" step="0.5" inputMode="decimal" value={c.alto.horas} onChange={(e) => setAlto('horas', Number(e.target.value))} /></label>}
        {c.alto.modo === 'hora' && <label>Detener a las<input type="text" inputMode="numeric" placeholder="HH:MM (24 h)" maxLength={5} pattern="([01][0-9]|2[0-3]):[0-5][0-9]" value={c.alto.hora} onChange={(e) => { let v = e.target.value.replace(/[^0-9:]/g, ''); if (/^[0-9]{3,4}$/.test(v)) v = v.padStart(4, '0').replace(/(..)(..)/, '$1:$2'); setAlto('hora', v); }} /></label>}

        {c.gWeb && <label>Plantilla de WhatsApp<select value={c.plantillaWsp} onChange={(e) => set('plantillaWsp', e.target.value)}>
          <option value="">La recordada en AdmisionGo{m.mensajes?.whatsapp?.plantilla ? ` («${m.mensajes.whatsapp.plantilla}»)` : ''}</option>
          {plWsp.map((p) => <option key={p.id} value={p.id}>{p.categoria === 'remarketing' ? 'Remarketing · ' : ''}{p.nombre}</option>)}
        </select></label>}
        {/* 2.2 (Eduardo, 28-12-2026): vista previa siempre visible antes del masivo, con saludo (el masivo nunca lo quita). */}
        {c.gWeb && (() => { const p = pl.find((x) => x.id === c.plantillaWsp); const t = p ? generar({ tipo: p.categoria, canal: 'whatsapp', postulante: { nombre: 'Nombre del cliente' }, carrera: null, valores: [], perfil, plantillas: pl, condiciones: {}, extra: { plantilla_id: p.id } })?.texto : m.mensajes?.whatsapp?.texto; return t ? <details open><summary>Vista previa del WhatsApp (así les llegará; el nombre y la carrera cambian por cliente)</summary><pre className="mv-pre">{t}</pre></details> : <p className="mv-alerta">Elige una plantilla para ver la vista previa antes de partir.</p>; })()}
        {c.gCorreo && <label>Plantilla de correo<select value={c.plantillaCorreo} onChange={(e) => set('plantillaCorreo', e.target.value)}>
          <option value="">La recordada en AdmisionGo{m.mensajes?.outlook?.plantilla ? ` («${m.mensajes.outlook.plantilla}»)` : ''}</option>
          {plCorreo.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
        </select></label>}
        <p className="mv-suave">Protecciones fijas (no se cambian): máximo 30 WhatsApp Web al día (hoy van {m.wspHoy}{m.quedanHoy != null ? `, quedan ${m.quedanHoy}` : ''}), 1 a 3 min al azar entre chats, pausas largas, salta contactados, trabajados en 7 días y bajas, y alto ante cualquier aviso de WhatsApp.</p>
        <div className="mv-fila"><button className="mv-b sec" disabled={!cambiada || ninguna} onClick={() => orden('masivo-config', { config: c })}>💾 Guardar en el PC</button><button className="mv-b sec" disabled={!cambiada} onClick={() => setC(guardada)}>Descartar cambios</button></div>
      </div>

      <div className="mv-card">
        <h2>A quiénes se enviará</h2>
        {!hayLista && <p className="mv-suave">La lista exacta aparece cuando el PC responde (al abrir esta pantalla se pide sola). Sin lista, el PC parte igual con tus parámetros y respeta el alto, el tope diario y las bajas.</p>}
        {m.buscador && <p className="mv-alerta">El buscador del CRM tiene «{m.buscador}»: la bandeja muestra solo eso. Al iniciar desde aquí lo limpio y trabajo la bandeja completa.</p>}
        {!m.enRemarketing && <p className="mv-alerta">El CRM no está en la vista Remarketing: al iniciar, la extensión va a Remarketing y la lista puede cambiar.</p>}
        {hayLista && <p className={tarde ? 'mv-alerta' : 'mv-ok'}><b>{total} clientes</b> ({nota}) · ~{Math.round(por / 6) / 10} min c/u · terminaría cerca de las <b>{horaCorta(fin)}</b>{tarde ? '. Es después de las 21:00: pon un alto, el PC no parte así.' : ''}</p>}
        <ol className="mv-lista mv-quienes">{van.map((l, i) => <li key={l.telefono + i} className={i < total ? '' : 'fuera'}><b>{l.nombre}</b><small>{l.estado || 'sin estado'} · {String(l.telefono).slice(-9)}{i >= total ? ' · queda para después (alto o tope)' : ''}</small></li>)}</ol>
        {saltan.length > 0 && <details><summary>Se saltan {saltan.length} (y por qué)</summary><ul className="mv-lista">{saltan.map((l, i) => <li key={i}>{l.nombre}<small>{l.motivo}</small></li>)}</ul></details>}
        {hayLista && <p className="mv-suave">Lista de la página que el CRM tiene abierta en el PC ({m.pagina} leads en pantalla), leída {fechaHora(masivo.fecha)}.</p>}
        <button className="mv-b" disabled={ninguna || (hayLista && (tarde || !total)) || m.corriendo} onClick={iniciar}>▶ Iniciar con esta configuración</button>
        {/* Siempre a mano (Eduardo, 25-12-2026): aunque el celular aún no sepa si el PC partió, se puede pausar o detener. */}
        <div className="mv-botones">
          <button className="mv-b mv-mini" onClick={() => orden('pausar')}>⏸ Pausar</button>
          <button className="mv-b mv-mini" onClick={() => orden('seguir')}>▶ Seguir</button>
          <button className="mv-b mv-mini alto" onClick={() => orden('detener', {}, '¿Detener el masivo en el PC?')}>⏹ Detener</button>
        </div>
      </div>
    </>
  );
}
