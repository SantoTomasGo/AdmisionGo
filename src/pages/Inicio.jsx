import { useEffect, useMemo, useState } from 'react';
import { CAMPANA, tramoVigente, proximoTramo, fechaCorta } from '../lib/campana.js';
import { Link, useNavigate } from 'react-router-dom';
import { postulantes, interacciones } from '../lib/datos.js';
import { useApp } from '../components/comunes.jsx';
import Icono from '../components/Icono.jsx';
import { normalizarTexto, fechaHora } from '../lib/formato.js';
import { ETAPAS, ETAPA, urgencia } from '../lib/seguimiento.js';
import '../theme/inicio.css';
import PlanSeguimiento from '../components/PlanSeguimiento.jsx';
import AvisoColaWsp from '../components/AvisoColaWsp.jsx';

// Inicio: el día del ejecutivo de un vistazo. Todo sale de lo registrado en este equipo
// (postulantes, próximo contacto y gestiones); no hay cifras ni textos de ejemplo.

const CANAL = {
  whatsapp: { t: 'WhatsApp', ic: 'whatsapp' },
  outlook: { t: 'Correo', ic: 'correo' },
  llamada: { t: 'Llamada', ic: 'telefono' },
  nota: { t: 'Nota', ic: 'editar' },
  sistema: { t: 'Propuesta', ic: 'documento' },
};
const ACCESOS = [
  ['/postulantes', 'personas', 'Postulantes', 'Planilla, historial y registro'],
  ['/carreras', 'birrete', 'Carreras y valores', 'Duración, título, matrícula y arancel'],
  ['/mensajes', 'mensajes', 'Mensajes listos', 'Textos para cada etapa'],
];
const DIA = new Intl.DateTimeFormat('es-CL', { weekday: 'long', day: 'numeric', month: 'long' });
const HORA = new Intl.DateTimeFormat('es-CL', { hourCycle: 'h23', hour: '2-digit', minute: '2-digit' });

function saludo(d = new Date()) {
  const h = d.getHours();
  return h < 12 ? 'Buenos días' : h < 20 ? 'Buenas tardes' : 'Buenas noches';
}

function iniciales(nombre) {
  const p = String(nombre ?? '').trim().split(/\s+/).filter(Boolean);
  return ((p[0]?.[0] ?? '') + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase() || '·';
}

// Tono estable por persona (variaciones de la paleta institucional) para distinguir avatares.
const TONOS = ['#004f45', '#008272', '#009c88', '#00362f', '#2f6f66', '#c4513a'];
function tono(id) {
  let h = 0;
  for (const ch of String(id ?? '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return TONOS[h % TONOS.length];
}

function haceCuanto(iso, ahora = new Date()) {
  const d = new Date(iso);
  const min = Math.round((ahora - d) / 60000);
  if (min < 1) return 'recién';
  if (min < 60) return `hace ${min} min`;
  const ini = new Date(ahora); ini.setHours(0, 0, 0, 0);
  if (d >= ini) return `hoy, ${HORA.format(d)}`;
  const ayer = new Date(ini); ayer.setDate(ayer.getDate() - 1);
  if (d >= ayer) return `ayer, ${HORA.format(d)}`;
  return d.toLocaleDateString('es-CL', { day: 'numeric', month: 'short' });
}

// Junta gestiones seguidas iguales (mismo postulante, canal y asunto) en una sola fila con contador.
function agruparMovimientos(mov) {
  const out = [];
  for (const m of mov) {
    const prev = out[out.length - 1];
    const asunto = m.asunto ?? m.contenido?.slice(0, 70) ?? '';
    if (prev && prev.postulante_id === m.postulante_id && prev.canal === m.canal && prev.asunto === asunto) prev.veces += 1;
    else out.push({ ...m, asunto, veces: 1 });
  }
  return out;
}

function cuando(p, u) {
  const d = new Date(p.proximo_seguimiento);
  if (u === 'hoy') return `Hoy, ${HORA.format(d)}`;
  const ini = new Date(); ini.setHours(0, 0, 0, 0);
  const dias = Math.ceil((ini - d) / 86400000);
  return dias <= 1 ? 'Atrasado desde ayer' : `Atrasado ${dias} días`;
}

function Avatar({ id, nombre, canal }) {
  return (
    <span className="ini-av" style={{ background: tono(id) }}>
      {iniciales(nombre)}
      {canal && CANAL[canal] && <i className={`ini-av-canal c-${canal}`}><Icono n={CANAL[canal].ic} t={11} /></i>}
    </span>
  );
}

function Buscador({ lista, carreras }) {
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const res = useMemo(() => {
    const n = normalizarTexto(q).trim();
    if (n.length < 2) return null;
    const d = n.replace(/\D/g, '');
    return {
      p: lista.filter((x) => normalizarTexto(`${x.nombre} ${x.email ?? ''}`).includes(n) || (d.length > 3 && `${x.rut ?? ''}${x.telefono ?? ''}`.replace(/\D/g, '').includes(d))).slice(0, 5),
      c: carreras.filter((c) => normalizarTexto(`${c.nombre} ${c.titulo ?? ''}`).includes(n)).slice(0, 5),
    };
  }, [q, lista, carreras]);
  return (
    <div className="ini-buscar">
      <div className="ini-buscar-caja">
        <Icono n="buscar" t={19} />
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setQ('')} placeholder="Buscar postulante (nombre, RUT, teléfono) o carrera" aria-label="Buscar" />
      </div>
      {res && (
        <div className="ini-res">
          {res.p.length > 0 && <small>Postulantes</small>}
          {res.p.map((p) => (
            <button key={p.id} onClick={() => nav(`/postulantes/${p.id}`)}>
              <Avatar id={p.id} nombre={p.nombre} /><span><b>{p.nombre}</b><em>{p.carreras?.nombre ?? 'Sin carrera'}</em></span>
            </button>
          ))}
          {res.c.length > 0 && <small>Carreras</small>}
          {res.c.map((c) => (
            <button key={c.id} onClick={() => nav(`/carreras?id=${encodeURIComponent(c.id)}`)}>
              <span className="ini-res-ic"><Icono n="birrete" t={16} /></span><span><b>{c.nombre}</b><em>{c.institucion}{c.modalidades?.length ? ` · ${c.modalidades.join(', ')}` : ''}</em></span>
            </button>
          ))}
          {!res.p.length && !res.c.length && (
            <div className="ini-res-nada">Sin coincidencias. <Link to={`/atender?nombre=${encodeURIComponent(q)}`}>Atender a «{q.trim()}» como postulante nuevo</Link></div>
          )}
        </div>
      )}
    </div>
  );
}

function Kpis({ k }) {
  const items = [
    ['vencido', 'alerta', 'Atrasados', 'Contactos que ya debían hacerse'],
    ['hoy', 'reloj', 'Para hoy', 'Agendados para hoy'],
    ['semana', 'calendario', 'Próximos 7 días', 'Agendados esta semana'],
    ['activos', 'personas', 'En proceso', 'Postulantes sin cerrar'],
  ];
  return (
    <section className="ini-kpis">
      {items.map(([id, ic, t, d]) => (
        <Link key={id} to={id === 'activos' ? '/postulantes' : `/postulantes?agenda=${id}`} className={`ini-kpi k-${id} ${id === 'vencido' && k[id] ? 'alerta' : ''}`} title={d}>
          <span className="ini-kpi-ic"><Icono n={ic} t={20} /></span>
          <b>{k[id]}</b>
          <span className="ini-kpi-t">{t}</span>
        </Link>
      ))}
    </section>
  );
}

function Agenda({ pend, total, proximo }) {
  const nav = useNavigate();
  return (
    <div className="ini-card ini-agenda">
      <header>
        <h2>Tu agenda de hoy</h2>
        {pend.length > 0 && <Link to="/postulantes?agenda=hoy" className="ini-ver">Ver planilla <Icono n="flecha" t={15} /></Link>}
      </header>
      {pend.length === 0 && (
        <div className="ini-vacio">
          <span className="ini-vacio-ic"><Icono n={total ? 'check' : 'personas'} t={22} /></span>
          {total
            ? <p><b>Estás al día.</b> No tienes contactos atrasados ni agendados para hoy.{proximo && <> El próximo es <Link to={`/postulantes/${proximo.id}`}>{proximo.nombre}</Link>, el {DIA.format(new Date(proximo.proximo_seguimiento))}.</>}</p>
            : <p><b>Aún no registras postulantes.</b> Al atender al primero, aquí verás a quién contactar cada día.</p>}
        </div>
      )}
      <ul>
        {pend.slice(0, 7).map(({ p, u }) => {
          const e = ETAPA[p.estado ?? 'nuevo'] ?? ETAPA.nuevo;
          return (
            <li key={p.id} className={u}>
              <Link to={`/postulantes/${p.id}`} className="ini-agenda-quien">
                <Avatar id={p.id} nombre={p.nombre} />
                <span><b>{p.nombre}</b><em>{p.carreras?.nombre ?? 'Sin carrera'}</em></span>
              </Link>
              <span className="ini-etapa" style={{ color: e.color, background: e.fondo }}>{e.nombre}</span>
              <span className={`ini-cuando ${u}`}>{cuando(p, u)}</span>
              <button className="ini-btn" onClick={() => nav(`/atender?p=${p.id}&tipo=seguimiento`)}>Contactar</button>
            </li>
          );
        })}
      </ul>
      {pend.length > 7 && <Link to="/postulantes?agenda=vencido" className="ini-mas">y {pend.length - 7} más en la planilla</Link>}
    </div>
  );
}

function Accesos({ horizontal }) {
  return (
    <div className={`ini-accesos ${horizontal ? 'h' : ''}`}>
      <Link to="/atender" className="ini-cta">
        <span className="ini-cta-ic"><Icono n="enviar" t={22} /></span>
        <span><b>Enviar información</b><em>Propuesta, WhatsApp o correo en 4 pasos</em></span>
        <Icono n="flecha" t={18} />
      </Link>
      {ACCESOS.map(([to, ic, t, d]) => (
        <Link key={to} to={to} className="ini-acceso">
          <span className="ini-acceso-ic"><Icono n={ic} t={20} /></span>
          <span><b>{t}</b><em>{d}</em></span>
          <Icono n="flecha" t={16} />
        </Link>
      ))}
    </div>
  );
}

function Actividad({ mov }) {
  const grupos = agruparMovimientos(mov).slice(0, 7);
  return (
    <div className="ini-card ini-actividad">
      <header><h2>Actividad reciente</h2></header>
      {grupos.length === 0 && <p className="ini-nota">Aquí aparecerán los mensajes, llamadas y propuestas que registres.</p>}
      <ol>
        {grupos.map((m) => (
          <li key={m.id}>
            <Link to={`/postulantes/${m.postulante_id}`}>
              <Avatar id={m.postulante_id} nombre={m.postulantes?.nombre} canal={m.canal} />
              <span className="ini-act-txt">
                <b>{m.postulantes?.nombre ?? 'Postulante'}</b>
                <em>{CANAL[m.canal]?.t ?? m.canal} · {m.asunto}{m.veces > 1 && <i className="ini-veces">×{m.veces}</i>}</em>
              </span>
              <time dateTime={m.created_at} title={fechaHora(m.created_at)}>{haceCuanto(m.created_at)}<small className="ini-act-fh">{fechaHora(m.created_at)}</small></time>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Embudo({ lista }) {
  const tot = lista.length;
  const etapas = ETAPAS.map((e) => ({ ...e, n: lista.filter((p) => (p.estado ?? 'nuevo') === e.id).length })).filter((e) => e.n);
  const mat = lista.filter((p) => p.estado === 'matriculado').length;
  return (
    <div className="ini-card ini-embudo">
      <header>
        <h2>Tus postulantes por etapa</h2>
        <span className="ini-total"><b>{tot}</b> en total{mat > 0 && <> · <b>{mat}</b> matriculado{mat > 1 ? 's' : ''}</>}</span>
      </header>
      <div className="ini-barra" role="img" aria-label="Distribución por etapa">
        {etapas.map((e) => <Link key={e.id} to={`/postulantes?estado=${e.id}`} style={{ flexGrow: e.n, background: e.color }} title={`${e.nombre}: ${e.n}`} />)}
      </div>
      <div className="ini-leyenda">
        {etapas.map((e) => (
          <Link key={e.id} to={`/postulantes?estado=${e.id}`}><i style={{ background: e.color }} />{e.nombre}<b>{e.n}</b></Link>
        ))}
      </div>
    </div>
  );
}

// Novedad: descuentos de campaña (correo de Admisión del 22-12-2026), en una lámina cuadrada.
function Novedad() {
  const hoy = tramoVigente();
  const prox = proximoTramo();
  const [ver, setVer] = useState(false);
  if (!hoy && !prox) return null;
  return (
    <section className="ini-nov">
      <article className="nov-lamina" aria-label="Novedad: descuentos de campaña">
        <span className="nov-tag">Novedad</span>
        <h2>Descuentos de campaña</h2>
        <p className="nov-sub">Sede Online · {CAMPANA.carreras.length} carreras</p>
        <div className="nov-tramos">
          {CAMPANA.tramos.map((t) => <div key={t.desde} className={hoy?.desde === t.desde ? 'on' : ''}><b>{t.porcentaje}%</b><span>{fechaCorta(t.desde)} al {fechaCorta(t.hasta)}</span>{hoy?.desde === t.desde && <i>vigente</i>}</div>)}
        </div>
        <p className="nov-cond">{hoy?.condicion || CAMPANA.condicion}</p>
        {hoy?.interno && <p className="nov-cond nov-ojo">⚠ {hoy.interno}</p>}
        <button type="button" className="nov-ver" onClick={() => setVer(!ver)}>{ver ? 'Ocultar carreras' : 'Ver carreras'}</button>
      </article>
      {ver && <div className="card nov-lista"><h3>Carreras con descuento</h3><ul>{CAMPANA.carreras.map((c) => <li key={c}>{c}</li>)}</ul><p className="suave peq">Fuente: correo de Admisión a los ejecutivos. En «Enviar información» → Propuesta el descuento se propone solo.</p></div>}
    </section>
  );
}

// Barrido general automático (CRM + WhatsApp Web) en segundo plano; la extensión lo ejecuta (celular.js).
function pedirExt(m) {
  return new Promise((resolve) => {
    const id = Math.random().toString(36).slice(2);
    const f = (e) => { if (e.source === window && e.data?.fuente === 'admision-st-ext' && e.data.tipo === 'barrido-auto-respuesta' && e.data.id === id) { window.removeEventListener('message', f); resolve(e.data); } };
    window.addEventListener('message', f);
    window.postMessage({ fuente: 'admision-st', tipo: 'barrido-auto', id, ...m }, '*');
    setTimeout(() => { window.removeEventListener('message', f); resolve({ error: 'la extensión no respondió' }); }, 8000);
  });
}
function BarridoGeneral() {
  const [a, setA] = useState(null);
  const [msg, setMsg] = useState('');
  useEffect(() => { pedirExt({ leer: true }).then((r) => setA(r.config || {})); }, []);
  if (!a) return null;
  const poner = async (m) => { const r = await pedirExt(m); setMsg(r.error || r.msg || ''); const x = await pedirExt({ leer: true }); setA(x.config || {}); };
  return (
    <div className="ini-barrido">
      <b>🔄 Barrido general (CRM + WhatsApp Web)</b>
      <span>{a.activo ? `Activo cada ${a.cadaMin || 60} min (8:00 a 22:00)` : 'Apagado'}{a.ultimo ? ` · último ${fechaHora(a.ultimo)}` : ''}</span>
      <div>{[0, 30, 60, 120].map((m) => <button key={m} type="button" className={(m === 0 ? !a.activo : a.activo && Number(a.cadaMin || 60) === m) ? 'on' : ''} onClick={() => poner(m === 0 ? { activo: false } : { activo: true, cadaMin: m })}>{m === 0 ? 'Apagado' : `${m} min`}</button>)}
        <button type="button" onClick={() => poner({ ahora: true })}>Barrer ahora</button></div>
      {msg && <small>{msg}</small>}
    </div>
  );
}

export default function Inicio() {
  const { perfil, carreras } = useApp();
  const [lista, setLista] = useState([]);
  const [mov, setMov] = useState([]);
  useEffect(() => { const f = () => { postulantes.lista().then(setLista); interacciones.recientes().then(setMov); }; f(); window.addEventListener('st-refrescar', f); return () => window.removeEventListener('st-refrescar', f); }, []);

  const { k, pend, proximo } = useMemo(() => {
    const k = { vencido: 0, hoy: 0, semana: 0, activos: 0 };
    const pend = [];
    let proximo = null;
    for (const p of lista) {
      const u = urgencia(p);
      if (u !== 'cerrado') k.activos += 1;
      if (u === 'vencido' || u === 'hoy') { k[u] += 1; pend.push({ p, u }); }
      if (u === 'hoy' || u === 'semana') k.semana += 1;
      if ((u === 'semana' || u === 'futuro') && (!proximo || p.proximo_seguimiento < proximo.proximo_seguimiento)) proximo = p;
    }
    pend.sort((a, b) => a.p.proximo_seguimiento.localeCompare(b.p.proximo_seguimiento));
    return { k, pend, proximo };
  }, [lista]);

  const nombre = perfil.nombre?.split(' ')[0] ?? '';
  const hoy = DIA.format(new Date());

  return (
    <div className="ini ini-b">
      <section className="ini-hero">
        <div className="ini-hola">
          <span className="ini-fecha">{hoy.charAt(0).toUpperCase() + hoy.slice(1)}</span>
          <h1>{saludo()}{nombre && `, ${nombre}`}</h1>
          <p>{pend.length ? `Tienes ${pend.length} ${pend.length === 1 ? 'contacto pendiente' : 'contactos pendientes'} para hoy.` : lista.length ? 'No tienes contactos pendientes para hoy.' : 'Empieza atendiendo a tu primer postulante.'}</p>
        </div>
        <Buscador lista={lista} carreras={carreras} />
      </section>
      <Novedad />
      {/* «Por responder» y «Atención inteligente» se movieron a la pestaña WhatsApp (Eduardo, 31-12-2026: «Sí, sácalas»). */}
      <Link to="/whatsapp" className="ini-ir-wsp"><Icono n="whatsapp" t={18} /> Por responder y atención inteligente están en la pestaña <b>WhatsApp</b></Link>
      <Kpis k={k} />
      <AvisoColaWsp />
      {/* Lámina «Malla pendiente» quitada a pedido de Eduardo (30-12-2026). Los datos siguen guardados. */}
      <PlanSeguimiento lista={lista} />
      <BarridoGeneral />
      <section className="ini-grid">
        <Agenda pend={pend} total={lista.length} proximo={proximo} />
        <Accesos />
      </section>
      <section className="ini-grid">
        <Actividad mov={mov} />
        {lista.length > 0 && <Embudo lista={lista} />}
      </section>
    </div>
  );
}
