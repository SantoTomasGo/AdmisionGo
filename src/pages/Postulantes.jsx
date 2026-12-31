import { Fragment, useEffect, useMemo, useState } from 'react';
import { etiqueta } from '../lib/etiquetas.js';
import Conversacion from '../components/Conversacion.jsx';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { postulantes, interacciones } from '../lib/datos.js';
import { useApp } from '../components/comunes.jsx';
import Icono from '../components/Icono.jsx';
import { normalizarTexto, fecha, fechaHora, busquedaTelefono, telefonoWhatsApp } from '../lib/formato.js';
import { verConversacionWsp, hayExtension } from '../lib/whatsapp.js';
import { formatearRut } from '../lib/rut.js';
import MasivoSeguimiento from '../components/MasivoSeguimiento.jsx';
import { contextoDe } from '../lib/masivoSeguimiento.js';
import { ETAPAS, ETAPA, TIPIFICACIONES, TIPIFICACION, aplicarTipificacion, urgencia, planillaCSV } from '../lib/seguimiento.js';

// Planilla de seguimiento: una fila por postulante, etapa con color, tipificación de cada
// gestión (queda en su historial), próximo contacto, búsqueda, filtros y descarga a Excel.
const AGENDA = [
  ['todos', 'Todos'],
  ['vencido', 'Atrasados'],
  ['hoy', 'Para hoy'],
  ['semana', 'Próximos 7 días'],
  ['sin_fecha', 'Sin fecha'],
  ['duplicado', 'Duplicados'],
  ['escribio', 'Me escribieron'],
];
const ORDEN = [
  ['agenda', 'Próximo contacto'],
  ['reciente', 'Último movimiento'],
  ['nombre', 'Nombre'],
];
const aLocal = (iso) => (iso ? new Date(new Date(iso).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10) : '');

export default function Postulantes() {
  const nav = useNavigate();
  const { avisar } = useApp();
  const [params, setParams] = useSearchParams();
  const [lista, setLista] = useState(null);
  const [ultimas, setUltimas] = useState({}); const [escribieron, setEscribieron] = useState({});
  const [conteos, setConteos] = useState({});
  const [abierto, setAbierto] = useState(null); // postulante con el historial desplegado
  const [q, setQ] = useState('');
  const agenda = params.get('agenda') ?? 'todos';
  const etapa = params.get('estado') ?? '';
  const inst = params.get('inst') ?? '';
  const orden = params.get('orden') ?? 'agenda';
  const fijar = (k, v) => { const n = new URLSearchParams(params); if (v) n.set(k, v); else n.delete(k); setParams(n, { replace: true }); };

  const cargar = () => Promise.all([postulantes.lista(), interacciones.ultimas(), interacciones.conteos(), interacciones.escribieron?.() ?? {}]).then(([l, u, c, e]) => { setLista(l); setUltimas(u); setConteos(c); setEscribieron(e || {}); });
  useEffect(() => { cargar(); const f = () => cargar(); window.addEventListener('st-refrescar', f); return () => window.removeEventListener('st-refrescar', f); }, []);

  // Duplicados: mismo teléfono (últimos 9 dígitos), RUT o correo en más de una fila.
  const duplicados = useMemo(() => {
    const grupos = new Map();
    const clave = (p) => [
      String(p.telefono ?? '').replace(/\D/g, '').slice(-9).length === 9 && `t:${String(p.telefono).replace(/\D/g, '').slice(-9)}`,
      p.rut && `r:${String(p.rut).replace(/[^\dkK]/g, '').toUpperCase()}`,
      p.email && `e:${p.email.trim().toLowerCase()}`,
    ].filter(Boolean);
    for (const p of lista ?? []) for (const k of clave(p)) grupos.set(k, [...(grupos.get(k) ?? []), p]);
    const d = {};
    for (const [k, ps] of grupos) if (ps.length > 1) for (const p of ps) {
      const otros = ps.filter((x) => x.id !== p.id).map((x) => x.nombre);
      const por = { t: 'teléfono', r: 'RUT', e: 'correo' }[k[0]];
      d[p.id] = [...(d[p.id] ?? []), `${por}: ${otros.join(', ')}`];
    }
    return d;
  }, [lista]);
  const filas = useMemo(() => (lista ?? []).map((p) => ({ ...p, ultima: ultimas[p.id] ?? null, urg: urgencia(p), dup: duplicados[p.id] ?? null, escribio: escribieron[p.id] ?? null })), [lista, ultimas, duplicados, escribieron]);
  const cuenta = useMemo(() => {
    const c = { todos: filas.length };
    for (const p of filas) { c[p.urg] = (c[p.urg] ?? 0) + 1; if (p.dup) c.duplicado = (c.duplicado ?? 0) + 1; if (p.escribio) c.escribio = (c.escribio ?? 0) + 1; c[`e:${p.estado ?? 'nuevo'}`] = (c[`e:${p.estado ?? 'nuevo'}`] ?? 0) + 1; }
    c.semana = (c.semana ?? 0) + (c.hoy ?? 0);
    return c;
  }, [filas]);

  const filtrados = useMemo(() => {
    const n = normalizarTexto(q).trim();
    const d = busquedaTelefono(q) || n.replace(/\D/g, '');
    const ok = filas.filter((p) => (agenda === 'todos' || p.urg === agenda || (agenda === 'semana' && p.urg === 'hoy') || (agenda === 'duplicado' && p.dup) || (agenda === 'escribio' && p.escribio))
      && (!etapa || (p.estado ?? 'nuevo') === etapa)
      && (!inst || p.carreras?.institucion === inst)
      && (!n || normalizarTexto(`${p.nombre} ${p.email ?? ''} ${p.carreras?.nombre ?? ''} ${p.observaciones ?? ''} ${p.ultima?.asunto ?? ''}`).includes(n) || (d.length > 3 && `${p.rut ?? ''}${p.telefono ?? ''} ${p.telefono2 ?? ''}`.replace(/\D/g, '').includes(d))));
    const prio = { vencido: 0, hoy: 1, semana: 2, futuro: 3, sin_fecha: 4, cerrado: 5 };
    const cmp = {
      agenda: (a, b) => prio[a.urg] - prio[b.urg] || String(a.proximo_seguimiento ?? '').localeCompare(String(b.proximo_seguimiento ?? '')),
      reciente: (a, b) => String(b.ultima?.created_at ?? b.updated_at).localeCompare(String(a.ultima?.created_at ?? a.updated_at)),
      nombre: (a, b) => a.nombre.localeCompare(b.nombre, 'es'),
    }[orden];
    return ok.sort(cmp);
  }, [filas, q, agenda, etapa, inst, orden]);

  async function cambiar(p, cambios, aviso) {
    await postulantes.guardar({ id: p.id, ...cambios });
    await cargar();
    if (aviso) avisar(aviso);
  }
  async function tipificar(p, tipId) {
    const t = TIPIFICACION[tipId];
    if (!t) return;
    const cambios = aplicarTipificacion(p, tipId);
    await interacciones.registrar({ postulante_id: p.id, canal: 'llamada', tipo: 'tipificacion', asunto: t.nombre, contenido: 'Registrado en la planilla de seguimiento.' });
    await cambiar(p, cambios, cambios.proximo_seguimiento ? `${t.nombre}: próximo contacto ${fecha(cambios.proximo_seguimiento)}` : `${t.nombre}: registrado`);
  }
  function descargar() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([planillaCSV(filtrados)], { type: 'text/csv;charset=utf-8' }));
    a.download = `seguimiento-postulantes-${new Date().toLocaleDateString('sv-SE')}.csv`;
    a.click();
  }

  if (!lista) return <div className="vacio">Cargando…</div>;
  return (
    <div className="col">
      <div className="titulo-fila">
        <h1>Seguimiento de postulantes</h1>
        <div className="fila">
          {lista.length > 0 && <button className="btn" onClick={descargar}><Icono n="guardar" t={16} /> Descargar a Excel</button>}
          <button className="btn" onClick={() => nav('/recorrido')}><Icono n="enviar" t={16} /> Recorrido de la base</button>
          <button className="btn pri" onClick={() => nav('/atender')}><Icono n="mas" t={16} /> Atender postulante nuevo</button>
        </div>
      </div>

      {lista.length === 0 ? (
        <div className="invita"><p>Aún no tienes postulantes. Se registran solos cuando les envías información.</p><button className="btn pri" onClick={() => nav('/atender')}>Atender al primero</button></div>
      ) : (<>
        <Alertas cuenta={cuenta} fijar={fijar} filas={filas} />
        <div className="resumen-seg">
          {AGENDA.slice(1, 4).map(([id, t]) => (
            <button key={id} className={`kpi k-${id} ${agenda === id ? 'on' : ''}`} onClick={() => fijar('agenda', agenda === id ? '' : id)}><b>{cuenta[id] ?? 0}</b><span>{t}</span></button>
          ))}
          <button className={`kpi k-mat ${etapa === 'matriculado' ? 'on' : ''}`} onClick={() => fijar('estado', etapa === 'matriculado' ? '' : 'matriculado')}><b>{cuenta['e:matriculado'] ?? 0}</b><span>Matriculados</span></button>
        </div>

        <div className="barra-seg">
          <div className="buscador chico"><Icono n="buscar" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nombre, RUT, teléfono, correo, carrera o nota" /></div>
          <select value={inst} onChange={(e) => fijar('inst', e.target.value)} aria-label="Institución">
            <option value="">UST, IP y CFT</option><option value="UST">Universidad (UST)</option><option value="IP">Instituto Profesional (IP)</option><option value="CFT">CFT</option>
          </select>
          <select value={orden} onChange={(e) => fijar('orden', e.target.value === 'agenda' ? '' : e.target.value)} aria-label="Ordenar">
            {ORDEN.map(([id, t]) => <option key={id} value={id}>Ordenar: {t}</option>)}
          </select>
        </div>
        <div className="chips">
          {AGENDA.map(([id, t]) => <button key={id} className={`chip ${agenda === id ? 'on' : ''}`} onClick={() => fijar('agenda', id === 'todos' ? '' : id)}>{t} <small>{cuenta[id] ?? 0}</small></button>)}
        </div>
        <div className="chips etapas-seg">
          <button className={`chip ${!etapa ? 'on' : ''}`} onClick={() => fijar('estado', '')}>Todas las etapas</button>
          {ETAPAS.map((e) => (
            <button key={e.id} className={`chip etapa-chip ${etapa === e.id ? 'on' : ''}`} style={{ '--c': e.color, '--f': e.fondo }} onClick={() => fijar('estado', etapa === e.id ? '' : e.id)}>
              <i /> {e.nombre} <small>{cuenta[`e:${e.id}`] ?? 0}</small>
            </button>
          ))}
        </div>

        <MasivoSeguimiento lista={filtrados} ctx={contextoDe({ agenda, etapa })} abiertoInicial={params.get('masivo') === '1'} />

        <div className="planilla-envoltura">
          <table className="planilla">
            <thead><tr><th>Postulante</th><th>Carrera</th><th>Etapa</th><th>Última gestión</th><th>Registrar gestión</th><th>Próximo contacto</th><th /></tr></thead>
            <tbody>
              {filtrados.map((p) => {
                const e = ETAPA[p.estado ?? 'nuevo'] ?? ETAPAS[0];
                const total = conteos[p.id] ?? 0;
                const abiertoAqui = abierto === p.id;
                return (
                  <Fragment key={p.id}>
                  <tr className={`u-${p.urg}${abiertoAqui ? ' con-hist' : ''}`} style={{ '--c': e.color }}>
                    <td data-l="Postulante" className="col-nombre" onClick={() => nav(`/postulantes/${p.id}`)}>
                      <b>{p.nombre}</b>{(p.etiquetas || []).map((id) => <span key={id} className="marca-etiqueta" style={{ background: etiqueta(id).color }}>{etiqueta(id).nombre}</span>)}{p.dup && <span className="marca-dup" title={`También aparece como ${p.dup.join(' · ')}`}>Duplicado</span>}
                      <span className="suave peq">{[p.telefono, p.rut && formatearRut(p.rut)].filter(Boolean).join(' · ') || p.email}</span>
                    </td>
                    <td data-l="Carrera">{p.carreras ? <><span className={`inst i-${p.carreras.institucion}`}>{p.carreras.institucion}</span> {p.carreras.nombre}</> : <span className="suave">Sin carrera</span>}</td>
                    <td data-l="Etapa">
                      <select className="sel-etapa" style={{ color: e.color, background: e.fondo, borderColor: e.color }} value={p.estado ?? 'nuevo'}
                        onChange={(ev) => cambiar(p, { estado: ev.target.value }, `Etapa: ${ETAPA[ev.target.value].nombre}`)} aria-label="Etapa">
                        {ETAPAS.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
                      </select>
                    </td>
                    <td data-l="Última gestión">{p.ultima ? <><span className="pt-gestion"><CanalGestion canal={p.ultima.canal} />{p.ultima.asunto ?? 'Gestión'}</span><span className="suave peq">{fechaHora(p.ultima.created_at)}</span>
                      {total > 0 && <button type="button" className={`hist-btn${abiertoAqui ? ' on' : ''}`} aria-expanded={abiertoAqui} onClick={() => setAbierto(abiertoAqui ? null : p.id)}>{total} {total === 1 ? 'gestión' : 'gestiones'}<span className="hist-flecha" aria-hidden="true">›</span></button>}</> : <span className="suave">Sin gestiones</span>}</td>
                    <td data-l="Registrar">
                      <select className="sel-tip" value="" onChange={(ev) => tipificar(p, ev.target.value)} aria-label="Registrar gestión">
                        <option value="">Elegir resultado…</option>
                        {TIPIFICACIONES.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
                      </select>
                    </td>
                    <td data-l="Próximo contacto">
                      <input type="date" className={`fecha-seg f-${p.urg}`} value={aLocal(p.proximo_seguimiento)}
                        onChange={(ev) => cambiar(p, { proximo_seguimiento: ev.target.value ? new Date(`${ev.target.value}T10:00`).toISOString() : null }, ev.target.value ? `Próximo contacto: ${fecha(new Date(`${ev.target.value}T10:00`))}` : 'Sin fecha de contacto')} />
                      {p.urg === 'vencido' && <span className="marca-urg">Atrasado</span>}
                      {p.urg === 'hoy' && <span className="marca-urg hoy">Hoy</span>}
                    </td>
                    <td className="col-acc"><button className="btn peq" onClick={() => nav(`/atender?p=${p.id}`)}><Icono n="enviar" t={14} /> Enviar</button></td>
                  </tr>
                  <tr className="hist-fila" aria-hidden={!abiertoAqui}><td colSpan={7}>
                    <div className={`hist-caja${abiertoAqui ? ' on' : ''}`}><div className="hist-in">{abiertoAqui && <Historial p={p} total={total} />}</div></div>
                  </td></tr>
                  </Fragment>
                );
              })}
            </tbody>
          </table>
          {!filtrados.length && <p className="suave centro">Nadie coincide con la búsqueda o los filtros.</p>}
        </div>
        <p className="suave peq">Al elegir un resultado se guarda en el historial del postulante, se ajusta la etapa y se agenda el próximo contacto (días hábiles). Puedes cambiar la fecha cuando quieras.</p>
      </>)}
    </div>
  );
}

// Medio de la última gestión: WhatsApp (verde) o correo Outlook (azul), para ver de un vistazo cómo se contactó.
const CANALES = { whatsapp_crm: ['whatsapp', 'WhatsApp del CRM', 'wspcrm'], whatsapp: ['whatsapp', 'WhatsApp Web', 'wsp'], outlook: ['correo', 'Correo (Outlook)', 'mail'], correo: ['correo', 'Correo (Outlook)', 'mail'], llamada: ['telefono', 'Llamada', 'tel'] };
// Historial cronológico de gestiones del postulante (más reciente arriba), con extensión y retracción.
function Historial({ p, total }) {
  const pid = p.id;
  const [items, setItems] = useState(null);
  useEffect(() => { interacciones.de(pid).then(setItems).catch(() => setItems([])); }, [pid]);
  if (!items) return <p className="hist-cargando">Cargando historial…</p>;
  // Como conversación: WhatsApp Web en colores de WhatsApp, WhatsApp del CRM en gris y tipificaciones con la paleta del CRM.
  const conv = items.map((i) => ({ f: i.created_at, c: i.canal, k: i.tipo, a: i.asunto || '', t: String(i.contenido || '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' ').trim() }));
  return (
    <div className="hist">
      <div className="hist-cab"><b>Historial de gestiones</b><span>{total} en total</span></div>
      <div className="hist-cuerpo">
        <div className="hist-conv"><Conversacion items={conv} /></div>
        <MediosOriginales p={p} />
      </div>
    </div>
  );
}

// «Ver en el medio original» (Eduardo, 31-12-2026): junto al historial, botones para abrir la conversación real
// en WhatsApp Web, la ficha del lead en el CRM y los correos en Outlook web. Usan las pestañas que ya están
// abiertas, no escriben ni envían nada.
function MediosOriginales({ p }) {
  const { avisar } = useApp();
  const ext = hayExtension();
  const tel = telefonoWhatsApp(p.telefono);
  const correo = String(p.email || '').trim();
  const sinExt = 'Necesitas la extensión de AdmisionGo en este navegador.';
  const verWsp = async () => avisar((await verConversacionWsp(p.telefono)).motivo || 'Conversación abierta en WhatsApp Web.');
  const verCrm = () => { window.postMessage({ fuente: 'admision-st', tipo: 'crm-buscar', origen: 'remarketing', telefono: p.telefono || '', email: correo, nombre: p.nombre || '' }, '*'); avisar('Abriendo su ficha en el CRM (Remarketing).'); };
  const verCorreo = () => { window.postMessage({ fuente: 'admision-st', tipo: 'outlook-buscar', q: correo }, '*'); avisar('Buscando sus correos en Outlook web.'); };
  return (
    <aside className="hist-medios" aria-label="Ver en el medio original">
      <b>Ver en el medio original</b>
      <p>Abre la conversación real en la pestaña que ya tienes abierta. No escribe ni envía nada.</p>
      <button type="button" className="hm-btn hm-wsp" disabled={!ext || !tel} onClick={verWsp}><Icono n="whatsapp" t={18} /><span>Ver chat en WhatsApp Web<small>{!ext ? sinExt : tel ? p.telefono : 'Falta un teléfono válido'}</small></span></button>
      <button type="button" className="hm-btn hm-crm" disabled={!ext || (!tel && !correo)} onClick={verCrm}><Icono n="documento" t={18} /><span>Ver ficha en el CRM<small>{!ext ? sinExt : tel || correo ? 'Remarketing: busca y abre su lead' : 'Falta teléfono o correo'}</small></span></button>
      <button type="button" className="hm-btn hm-mail" disabled={!ext || !correo} onClick={verCorreo}><Icono n="correo" t={18} /><span>Ver correos en Outlook web<small>{!ext ? sinExt : correo || 'Falta el correo'}</small></span></button>
    </aside>
  );
}

function CanalGestion({ canal }) {
  const c = CANALES[canal];
  if (!c) return null;
  return <span className={`pt-canal pt-canal-${c[2]}`} title={c[1]} aria-label={c[1]}><Icono n={c[0]} t={14} /></span>;
}

// Alertas de agenda: aviso visible al entrar y, si el ejecutivo lo activa, aviso de Windows
// cuando llega la hora de un contacto agendado (se revisa cada 5 minutos mientras la web está abierta).
function Alertas({ cuenta, fijar, filas }) {
  const [permiso, setPermiso] = useState(() => (typeof Notification === 'undefined' ? 'no' : Notification.permission));
  useEffect(() => {
    if (permiso !== 'granted') return undefined;
    const revisar = () => {
      const avisados = JSON.parse(localStorage.getItem('admisiongo_alertas') || '[]');
      const ahora = Date.now();
      const toca = filas.filter((p) => p.proximo_seguimiento && !['matriculado', 'descartado'].includes(p.estado) && new Date(p.proximo_seguimiento).getTime() <= ahora && !avisados.includes(`${p.id}|${p.proximo_seguimiento}`));
      if (!toca.length) return;
      new Notification('AdmisionGo: contactos agendados', { body: toca.length === 1 ? `Toca contactar a ${toca[0].nombre}.` : `Toca contactar a ${toca.length} postulantes: ${toca.slice(0, 3).map((p) => p.nombre.split(' ')[0]).join(', ')}${toca.length > 3 ? '…' : ''}.`, tag: 'admisiongo-agenda' });
      localStorage.setItem('admisiongo_alertas', JSON.stringify([...avisados, ...toca.map((p) => `${p.id}|${p.proximo_seguimiento}`)].slice(-2000)));
    };
    revisar();
    const t = setInterval(revisar, 5 * 60000);
    return () => clearInterval(t);
  }, [permiso, filas]);
  const atrasados = cuenta.vencido ?? 0, hoy = cuenta.hoy ?? 0, dup = cuenta.duplicado ?? 0;
  if (!atrasados && !hoy && !dup && permiso !== 'default') return null;
  return (
    <div className="alerta-seg">
      {(atrasados > 0 || hoy > 0) && <span>🔔 Tienes {hoy > 0 && <button className="lnk" onClick={() => fijar('agenda', 'hoy')}>{hoy} para hoy</button>}{hoy > 0 && atrasados > 0 && ' y '}{atrasados > 0 && <button className="lnk" onClick={() => fijar('agenda', 'vencido')}>{atrasados} atrasado{atrasados > 1 ? 's' : ''}</button>}.</span>}
      {dup > 0 && <span>⚠ <button className="lnk" onClick={() => fijar('agenda', 'duplicado')}>{dup} postulantes repetidos</button> por teléfono, RUT o correo.</span>}
      {permiso === 'default' && <button className="btn peq" onClick={() => Notification.requestPermission().then(setPermiso)}>Avisarme en Windows a la hora agendada</button>}
    </div>
  );
}
