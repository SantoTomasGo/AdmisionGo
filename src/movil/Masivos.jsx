import { useEffect, useMemo, useState } from 'react';
import { plantillas as plApi } from '../lib/datos.js';
import { generar, ordenarPlantillas } from '../lib/mensajes.js';
import { CAMPANA, descuentoCampana } from '../lib/campana.js';
import { fechaHora } from '../lib/formato.js';
import { CONTEXTOS, candidatos, marcarEnviados, mensajeSeguimiento, DIAS_SIN_REPETIR } from '../lib/masivoSeguimiento.js';

// Masivos en el celular (Eduardo, 30-12-2026: «la app móvil no refleja lo que realmente es AdmisionGo»). Los mismos
// masivos del PC, en el mismo orden, y en todos la plantilla se elige a mano: no hay plantilla por defecto, ni la que
// traía cada cliente en la cola, ni cotización. La promoción parte desmarcada. El PC hace el envío con sus protecciones.

const nueve = (t) => String(t || '').replace(/\D/g, '').slice(-9);

// Selector obligatorio con vista previa (lo comparten los masivos del celular).
export function PlantillaObligatoria({ valor, cambiar, promo, cambiarPromo, perfil = {} }) {
  const [pl, setPl] = useState([]);
  useEffect(() => { plApi.lista().then((l) => setPl([...l].sort(ordenarPlantillas))).catch(() => {}); }, []);
  const wsp = pl.filter((p) => p.canal === 'whatsapp');
  const p = wsp.find((x) => x.id === valor);
  const campana = descuentoCampana(CAMPANA.carreras?.[0] || '');
  const texto = p ? generar({ tipo: p.categoria, canal: 'whatsapp', postulante: { nombre: 'Camila' }, carrera: null, valores: [], perfil, plantillas: pl, condiciones: promo && campana ? { campana } : {}, extra: { plantilla_id: p.id } })?.texto : '';
  return (
    <div className="mv-obligatoria">
      <b>Plantilla del mensaje <span className="mv-coral">· obligatorio</span></b>
      <select value={valor} onChange={(e) => cambiar(e.target.value)}>
        <option value="">Elige una plantilla…</option>
        <optgroup label="Troncal">{wsp.filter((x) => x.categoria !== 'remarketing').map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</optgroup>
        <optgroup label="Remarketing">{wsp.filter((x) => x.categoria === 'remarketing').map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</optgroup>
      </select>
      {cambiarPromo && <label className="mv-chk"><input type="checkbox" checked={promo} onChange={(e) => cambiarPromo(e.target.checked)} /><span><b>Incluir la promoción vigente</b><small>Viene desmarcada: márcala solo si quieres ofrecerla.</small></span></label>}
      {!wsp.length ? <p className="mv-suave">Cargando plantillas…</p>
        : !p ? <p className="mv-alerta">Elige la plantilla para poder comenzar. A todos les llega esa misma plantilla, con su nombre y su carrera.</p>
          : texto ? <details open><summary>Así les llega (ejemplo con «Camila»)</summary><pre className="mv-pre">{texto}</pre></details> : null}
    </div>
  );
}

function Alto({ alto, setAlto }) {
  const set = (k, v) => setAlto({ ...alto, [k]: v });
  return (
    <>
      <b>⏱ Alto programado</b>
      <div className="mv-seg">{[['', 'Sin alto'], ['leads', 'Clientes'], ['horas', 'Horas'], ['hora', 'A una hora']].map(([m, n]) => <button key={m} className={alto.modo === m ? 'on' : ''} onClick={() => set('modo', m)}>{n}</button>)}</div>
      {alto.modo === 'leads' && <label>Detener después de<input type="number" min="1" inputMode="numeric" value={alto.leads} onChange={(e) => set('leads', Number(e.target.value))} /></label>}
      {alto.modo === 'horas' && <label>Detener después de (horas)<input type="number" min="0.5" step="0.5" inputMode="decimal" value={alto.horas} onChange={(e) => set('horas', Number(e.target.value))} /></label>}
      {alto.modo === 'hora' && <label>Detener a las<input type="text" inputMode="numeric" placeholder="HH:MM (24 h)" maxLength={5} value={alto.hora} onChange={(e) => { let v = e.target.value.replace(/[^0-9:]/g, ''); if (/^[0-9]{3,4}$/.test(v)) v = v.padStart(4, '0').replace(/(..)(..)/, '$1:$2'); set('hora', v); }} /></label>}
    </>
  );
}

// ---------- WhatsApp pendientes (la cola del PC) ----------
export function Pendientes({ res, orden, volver, perfil, solo = '' }) {
  const cola = res?.cola || [];
  const [marcados, setMarcados] = useState(() => new Set(cola.filter((x) => !solo || nueve(x.telefono) === nueve(solo)).map((x) => nueve(x.telefono))));
  const [plantilla, setPlantilla] = useState('');
  const [promo, setPromo] = useState(false);
  const [alto, setAlto] = useState({ modo: 'hora', hora: '21:00', horas: 3, leads: 20 });
  // Mensajes guardados en el PC (30-12-2026): elegir uno trae su plantilla de WhatsApp y su promoción.
  const presets = Object.values(res?.masivo?.config?.presets || {}).filter((p) => p.plantillaWsp).sort((a, b) => (b.fecha || 0) - (a.fecha || 0));
  const marcar = (k) => setMarcados((s0) => { const n = new Set(s0); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  const falta = !plantilla ? 'Elige la plantilla' : !marcados.size ? 'Marca al menos un cliente' : '';
  const enviar = () => orden('cola-enviar', { telefonos: [...marcados], plantilla, promo, alto }, `¿Enviar ${marcados.size} WhatsApp pendientes desde el PC?\n\nTodos con la plantilla elegida${promo ? ', con la promoción' : ', sin promoción'}. El PC busca a cada uno en el CRM, envía con ritmo humano (tope diario) y tipifica.`);
  return (
    <>
      <button className="mv-volver" onClick={volver}>← Hoy</button>
      <div className="mv-card mv-form">
        <h2>📨 WhatsApp pendientes · {cola.length}</h2>
        <p className="mv-suave">Los que quedaron en cola en el PC. Lo que traía cada uno (plantilla, cotización o texto) ya no se usa: les llega la plantilla que elijas aquí.</p>
        {!cola.length ? <p className="mv-ok">No hay WhatsApp en cola.</p> : <>
          <div className="mv-fila"><button className="mv-b mv-mini sec" onClick={() => setMarcados(new Set(cola.map((x) => nueve(x.telefono))))}>Todos</button><button className="mv-b mv-mini sec" onClick={() => setMarcados(new Set())}>Ninguno</button><span className="mv-suave">{marcados.size} marcados</span></div>
          <ul className="mv-lista mv-marcar">{cola.map((x) => { const k = nueve(x.telefono); return (
            <li key={k}><label className="mv-chk"><input type="checkbox" checked={marcados.has(k)} onChange={() => marcar(k)} /><span><b>{x.nombre || k}</b><small>{k} · en cola desde {fechaHora(x.desde)}</small></span></label></li>
          ); })}</ul>
          {presets.length > 0 && <><b>Mensajes guardados en el PC</b><div className="mv-etapas">{presets.map((p) => <button key={p.nombre} className={plantilla === p.plantillaWsp && promo === !!p.promo ? 'on' : ''} onClick={() => { setPlantilla(p.plantillaWsp); setPromo(!!p.promo); }}>{p.nombre}<small>{p.promo ? 'con' : 'sin'} promoción · {p.fichaWsp ? 'con' : 'sin'} ficha</small></button>)}</div></>}
          <PlantillaObligatoria valor={plantilla} cambiar={(v) => { setPlantilla(v); const p = presets.find((x) => x.plantillaWsp === v); if (p) setPromo(!!p.promo); }} promo={promo} cambiarPromo={setPromo} perfil={perfil} />
          <Alto alto={alto} setAlto={setAlto} />
          <p className="mv-suave">Protecciones fijas: máximo 30 WhatsApp Web al día, 1 a 3 min al azar entre chats, bajas fuera y alto ante cualquier aviso. Cada uno queda tipificado.</p>
          <button className="mv-b wsp" disabled={Boolean(falta)} onClick={enviar}>{falta || `▶ Enviar a ${marcados.size} desde el PC`}</button>
        </>}
      </div>
    </>
  );
}

// ---------- Seguimiento por etapa (como el masivo de Postulantes del PC) ----------
const ETAPAS = ['documentacion', 'postulando', 'cotizado', 'interesado', 'hoy', 'vencido', 'contactado', 'sin_respuesta', 'nuevo'];
const finDeHoy = () => new Date(new Date().setHours(23, 59, 59, 999));
const inicioDeHoy = () => new Date(new Date().setHours(0, 0, 0, 0));
function enEtapa(c, id) {
  if (id === 'hoy') return c.proximo && new Date(c.proximo) >= inicioDeHoy() && new Date(c.proximo) <= finDeHoy();
  if (id === 'vencido') return c.proximo && new Date(c.proximo) < inicioDeHoy();
  return c.estado === id;
}
// La copia del PC en el celular trae carrera como texto e historial: se adapta a lo que espera el masivo del PC.
const comoPostulante = (c) => {
  const ult = [...(c.hist || [])].sort((a, b) => String(b.f).localeCompare(String(a.f)))[0];
  return { ...c, carreras: c.carrera ? { nombre: c.carrera } : null, carrera_texto: c.carrera || '', ultima: ult ? { created_at: ult.f, asunto: ult.a || '' } : null };
};

export function Seguimiento({ datos, orden, volver, perfil }) {
  const clientes = useMemo(() => (datos?.clientes || []).map(comoPostulante), [datos]);
  const [etapa, setEtapa] = useState('');
  const [max, setMax] = useState(30);
  const [promo, setPromo] = useState(false);
  const [incluirRecientes, setIncluirRecientes] = useState(false);
  const [propio, setPropio] = useState('');
  const [usarPropio, setUsarPropio] = useState(false);
  const [rev, setRev] = useState(0);
  const lista = useMemo(() => (etapa ? clientes.filter((c) => enEtapa(c, etapa)) : []), [clientes, etapa]);
  const { van, saltados } = useMemo(() => candidatos(lista, { medio: 'web', incluirRecientes }), [lista, incluirRecientes, rev]); // eslint-disable-line react-hooks/exhaustive-deps
  const elegidos = van.slice(0, Math.max(1, Number(max) || 1));
  const textoPara = (p) => {
    if (!usarPropio || !propio.trim()) return mensajeSeguimiento(p, etapa, { ejecutivo: perfil?.nombre || '', promo });
    const nom = String(p.nombre || '').trim().split(/\s+/)[0] || '';
    return propio.replace(/\{nombre\}/gi, nom ? nom[0].toUpperCase() + nom.slice(1).toLowerCase() : '').replace(/\{carrera\}/gi, p.carrera || 'la carrera que te interesa').replace(/ +,/g, ',');
  };
  const titulo = etapa ? CONTEXTOS[etapa]?.titulo : '';
  const motivos = [saltados.reciente && `${saltados.reciente} contactados en los últimos ${DIAS_SIN_REPETIR} días`, saltados.sinDato && `${saltados.sinDato} sin teléfono`, saltados.cerrado && `${saltados.cerrado} cerrados`, saltados.repetido && `${saltados.repetido} repetidos`].filter(Boolean);
  const falta = !etapa ? 'Elige la etapa' : !elegidos.length ? 'No hay clientes para enviar' : usarPropio && !propio.trim() ? 'Escribe tu mensaje' : '';
  const enviar = () => {
    const items = elegidos.map((p) => ({ nombre: p.nombre, telefono: p.telefono, email: p.email || '', carrera: p.carrera || '', textoFinal: textoPara(p) }));
    orden('masivo-seguimiento', { items, titulo, nombre: titulo }, `Masivo de seguimiento · ${titulo}\n\n${items.length} clientes por WhatsApp Web${promo ? ', con la promoción' : ', sin promoción'}. El PC busca a cada uno en el CRM, envía su mensaje y lo tipifica.\n\n¿Comenzar?`);
    marcarEnviados(items.map((x) => x.telefono)); setRev((n) => n + 1);
  };
  const muestra = elegidos[0];
  return (
    <>
      <button className="mv-volver" onClick={volver}>← Hoy</button>
      <div className="mv-card mv-form">
        <h2>🎯 Seguimiento por etapa</h2>
        <p className="mv-suave">Igual que el masivo de Postulantes en el PC: cada cliente recibe un mensaje según su etapa, con su nombre y su carrera.</p>
        <b>¿A quiénes?</b>
        <div className="mv-etapas">{ETAPAS.map((id) => { const n = clientes.filter((c) => enEtapa(c, id) && !['matriculado', 'descartado'].includes(c.estado)).length; return <button key={id} className={etapa === id ? 'on' : ''} disabled={!n} onClick={() => setEtapa(id)}>{CONTEXTOS[id].titulo}<small>{n}</small></button>; })}</div>
        {etapa && <>
          <p className={van.length ? 'mv-ok' : 'mv-alerta'}><b>{van.length} de {lista.length} van</b>{motivos.length ? ` · se saltan: ${motivos.join(', ')}` : ''}</p>
          {saltados.reciente > 0 && <label className="mv-chk"><input type="checkbox" checked={incluirRecientes} onChange={(e) => setIncluirRecientes(e.target.checked)} /><span><b>Incluir a los ya contactados</b><small>{saltados.reciente} en los últimos {DIAS_SIN_REPETIR} días.</small></span></label>}
          <label>Cuántos clientes<input type="number" min="1" max={van.length || 1} inputMode="numeric" value={max} onChange={(e) => setMax(e.target.value)} /></label>
          <b>Mensaje</b>
          <div className="mv-seg"><button className={!usarPropio ? 'on' : ''} onClick={() => setUsarPropio(false)}>Sugerido por etapa</button><button className={usarPropio ? 'on' : ''} onClick={() => setUsarPropio(true)}>Escribir el mío</button></div>
          {usarPropio && <><textarea rows={5} value={propio} onChange={(e) => setPropio(e.target.value)} placeholder="Hola {nombre}, te escribo por {carrera}…" /><small className="mv-suave">{'{nombre}'} y {'{carrera}'} se cambian por los de cada cliente. *texto* = negrita.</small></>}
          {!usarPropio && <label className="mv-chk"><input type="checkbox" checked={promo} onChange={(e) => setPromo(e.target.checked)} /><span><b>Incluir la promoción vigente</b><small>Viene desmarcada.</small></span></label>}
          {muestra && <details open><summary>Mensaje para {muestra.nombre}{muestra.carrera ? ` (${muestra.carrera})` : ''}</summary><pre className="mv-pre">{textoPara(muestra)}</pre></details>}
          <ol className="mv-lista mv-quienes">{elegidos.map((p) => <li key={p.telefono}><b>{p.nombre}</b><small>{p.carrera || 'sin carrera'} · {nueve(p.telefono)}</small></li>)}</ol>
        </>}
        <p className="mv-suave">Protecciones fijas: máximo 30 WhatsApp Web al día, ritmo humano, bajas fuera y alto ante avisos. Cada uno queda tipificado.</p>
        <button className="mv-b wsp" disabled={Boolean(falta)} onClick={enviar}>{falta || `▶ Enviar y tipificar a ${elegidos.length}`}</button>
      </div>
    </>
  );
}

// ---------- Tarjeta de masivos en Hoy ----------
export function Masivos({ res, datos, abrir, orden }) {
  const cola = res?.cola?.length || 0;
  const abiertos = (datos?.clientes || []).filter((c) => !['matriculado', 'descartado'].includes(c.estado)).length;
  const corriendo = Boolean(res?.recorriendo || res?.activo || res?.masivo?.corriendo);
  const activo = corriendo, pausado = Boolean(res?.masivo?.pausado);
  // Mensajes guardados en el PC (30-12-2026): cada uno abre su configuración lista para lanzar.
  const presets = Object.values(res?.masivo?.config?.presets || {}).sort((a, b) => (b.fecha || 0) - (a.fecha || 0));
  return (
    <div className="mv-card mv-masivos">
      <h2>Masivos</h2>
      <p className="mv-suave">Los envía el Chrome de la oficina (con el CRM y WhatsApp Web abiertos). Un mensaje guardado parte con la configuración que dejaste en AdmisionGo › Enviar.</p>
      {presets.length > 0 && <><b>Lanzar un mensaje guardado</b>{presets.map((p) => <button key={p.nombre} className="mv-masivo" disabled={corriendo} onClick={() => abrir('crm', p.nombre)}><b>▶ {p.nombre}</b><span>{[p.gWeb && (p.wspCola ? 'WhatsApp Web en cola' : 'WhatsApp Web'), p.gCrm && 'WhatsApp CRM', p.gCorreo && 'correo'].filter(Boolean).join(' + ')} · {p.promo ? 'con' : 'sin'} promoción{corriendo ? ' · espera que termine el masivo en curso' : ''}</span></button>)}</>}
      <button className="mv-masivo" onClick={() => abrir('crm')}><b>📋 Masivo del CRM</b><span>Recorre la bandeja Remarketing: WhatsApp Web, WhatsApp del CRM y/o correo, y tipifica.</span></button>
      <button className="mv-masivo" onClick={() => abrir('pendientes')}><b>📨 WhatsApp pendientes · {cola}</b><span>{cola ? 'Los que quedaron en cola en el PC: eliges la plantilla y a quiénes.' : 'No hay nada en cola.'}</span></button>
      <button className="mv-masivo" onClick={() => abrir('seguimiento')}><b>🎯 Seguimiento por etapa</b><span>{abiertos} clientes en tu registro: Documentación, Cotizados, Atrasados, Para hoy…</span></button>
      <div className="mv-botones">
        <span className={`mv-estado ${corriendo ? '' : 'mv-suave'}`}><span className={`mv-punto ${corriendo ? 'on' : ''}`} />{corriendo ? 'Hay un masivo trabajando' : 'Ningún masivo trabajando'}</span>
{/* 30-12-2026 (Eduardo: «tiene activos botones como pausar siendo que no hay nada activo»): solo aparecen
            cuando el PC tiene un masivo o pendientes trabajando; si no, se dice por qué no están. */}
        {activo ? <>
          {!pausado && <button className="mv-b mv-mini sec" onClick={() => orden('pausar')}>⏸ Pausar</button>}
          {pausado && <button className="mv-b mv-mini sec" onClick={() => orden('seguir')}>▶ Seguir</button>}
          <button className="mv-b mv-mini alto" onClick={() => orden('detener', {}, '¿Detener el masivo o los pendientes en el PC?')}>⏹ Detener</button>
        </> : <span className="mv-suave">Pausar y detener aparecen cuando parte un masivo.</span>}
      </div>
    </div>
  );
}
