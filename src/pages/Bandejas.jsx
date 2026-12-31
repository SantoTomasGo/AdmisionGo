import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { enlaceEnviar } from '../lib/llevarAEnviar.js';
import { useApp } from '../components/comunes.jsx';
import Icono from '../components/Icono.jsx';
import { PRIORIDADES, ordenar, enlaceAtender, nueve, informe, planDeAccion } from '../lib/bandejas.js';
import { interacciones } from '../lib/datos.js';
import { incorporarExternos } from '../lib/registroExterno.js';
import { contextoIA, DESTINOS as DESTINOS_BASE, catalogoOnline, detectarCarrera } from '../lib/contextoIA.js';
import { urlProyecto } from '../lib/proyectoClaude.js';
// Con el Proyecto de Claude configurado (Guía de Admisión), aparece primero como destino (29-12-2026).
const DESTINOS = urlProyecto() ? [['Mi Proyecto Claude', urlProyecto()], ...DESTINOS_BASE] : DESTINOS_BASE;
import { enviarWhatsApp, verConversacionWsp } from '../lib/whatsapp.js';
import ColaWsp from '../components/ColaWsp.jsx';
import { coincideTelefono } from '../lib/formato.js';
import BotonClaude from '../components/BotonClaude.jsx';
import { arreglarCarrera } from '../lib/nombres.js';

// Bandejas del CRM (Eduardo, 23-12-2026): Outbound y Meta en un solo lugar, 100% leídas del CRM por la
// extensión. Muestra a quién atender, qué plantillas recibió cada cliente (cuándo y quién las mandó),
// quién pidió la baja (bloqueado) y el historial de AdmisionGo. Cada acción queda en el historial del cliente.
const CLAVE = 'st-admision-bandejas';
const leerLocal = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const haceTexto = (ms) => { const min = Math.round((Date.now() - ms) / 60000); return min < 60 ? `hace ${Math.max(1, min)} min` : min < 1440 ? `hace ${Math.round(min / 60)} h` : `hace ${Math.round(min / 1440)} días`; };
const recorte = (t, n = 160) => { const s = String(t || '').replace(/\s+/g, ' ').trim(); return s.length > n ? `${s.slice(0, n)}…` : s; };
const fecha = (iso) => new Date(iso).toLocaleString('es-CL', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric', hourCycle: 'h23', hour: '2-digit', minute: '2-digit' });
const COLOR_QUIEN = { 'CRM automático': '#8A9A96', 'Tu extensión': '#008272', 'Otros asesores': '#E08A00' };

export default function Bandejas() {
  const navegar = useNavigate();
  const { perfil, avisar } = useApp();
  const [datos, setDatos] = useState(() => leerLocal(CLAVE, {}));
  const [noContactar, setNoContactar] = useState({});
  const [enviosExt, setEnviosExt] = useState([]);
  const [historial, setHistorial] = useState({});
  const [origen, setOrigen] = useState('');
  // ?filtro= desde la pestaña WhatsApp (Flujos por contexto).
  const [filtro, setFiltro] = useState(() => new URLSearchParams(window.location.hash.split('?')[1] || '').get('filtro') || '');
  const [q, setQ] = useState('');
  const [abierto, setAbierto] = useState({});
  const [aviso, setAviso] = useState('');
  const [conExt, setConExt] = useState(false);
  const [lectura, setLectura] = useState(null);
  const [registroLectura, setRegistroLectura] = useState([]);
  const [mimir, setMimir] = useState({ programas: [] });
  const destino = DESTINOS[0][0]; // por defecto (tu Proyecto de Claude si está configurado); cada tarjeta elige otra IA en su propio desplegable
  const [anonimo, setAnonimo] = useState(true);
  const [copiado, setCopiado] = useState('');
  const [enPlan, setEnPlan] = useState(false);
  const [saltados, setSaltados] = useState([]);

  const cargarHistorial = async () => {
    try {
      const todas = await interacciones.todas();
      const m = {};
      for (const i of todas) { const k = nueve(i.postulante?.telefono); if (k.length === 9) (m[k] ||= { pid: i.postulante.id, lista: [] }).lista.push(i); }
      setHistorial(m);
    } catch { /* sin historial */ }
  };
  useEffect(() => {
    cargarHistorial();
    const oir = (e) => {
      if (e.source !== window || e.data?.fuente !== 'admision-st-ext') return;
      if (e.data.tipo === 'bandejas') { setConExt(true); const b = e.data.bandejas || {}; if (Object.keys(b).length) { setDatos(b); localStorage.setItem(CLAVE, JSON.stringify(b)); setAviso(''); } }
      if (e.data.tipo === 'no-contactar') { setNoContactar(e.data.lista || {}); setTimeout(cargarHistorial, 2500); }
      if (e.data.tipo === 'envios-ext') setEnviosExt(e.data.lista || []);
      if (e.data.tipo === 'mimir') setMimir(e.data);
      if (e.data.tipo === 'bandejas-estado' && e.data.estado) { const est = e.data.estado; setLectura(est); setRegistroLectura((a) => (a[0]?.texto === est.texto ? a : [{ hora: new Date(est.fecha).toLocaleTimeString('es-CL', { hourCycle: 'h23' }), texto: est.texto }, ...a].slice(0, 60))); }
      if (e.data.tipo === 'bandejas-respuesta') setAviso(e.data.ok ? 'La extensión abrió el CRM en otra pestaña y está leyendo cada cliente (solo mira, no cambia nada). Cuando termine vuelve sola aquí.' : (e.data.error || 'La extensión no respondió: actualízala y recarga esta página.'));
    };
    window.addEventListener('message', oir);
    window.postMessage({ fuente: 'admision-st', tipo: 'bandejas-pedir' }, '*');
    window.postMessage({ fuente: 'admision-st', tipo: 'mimir-pedir' }, '*');
    return () => window.removeEventListener('message', oir);
  }, []);

  const leer = (cola, modo = 'rapido') => { setRegistroLectura([]); setAviso(`Pidiendo a la extensión ${modo === 'todo' ? 'una lectura completa' : 'una actualización rápida'} del CRM…`); window.postMessage({ fuente: 'admision-st', tipo: 'bandejas-leer', cola, modo }, '*'); };
  // Al día: cada minuto se revisa cuánto tiene la última lectura. Con «Actualizar sola» marcado (se recuerda en
  // este navegador), si pasaron más de 30 min y no hay una lectura en curso, pide una actualización rápida
  // (en horario hábil). Si no está marcado, solo avisa en rojo.
  const [autoAct, setAutoAct] = useState(() => localStorage.getItem('st-bandejas-auto') === '1');
  const [ahora, setAhora] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setAhora(Date.now()), 60000); return () => clearInterval(t); }, []);
  const ultimaLectura = Math.max(0, ...['outbound', 'meta'].map((o) => datos?.[o]?.fecha || 0));
  const minSinLeer = ultimaLectura ? Math.round((ahora - ultimaLectura) / 60000) : null;
  const leyendoAhora = lectura && ['leyendo', 'pausado'].includes(lectura.estado) && ahora - lectura.fecha < 180000;
  const desactualizada = conExt && (minSinLeer == null || minSinLeer >= 30);
  useEffect(() => {
    if (!autoAct || !desactualizada || leyendoAhora) return;
    const h = new Date(ahora); const habil = h.getDay() !== 0 && h.getHours() >= 8 && h.getHours() < 21;
    const ultimoPedido = Number(sessionStorage.getItem('st-bandejas-auto-ultimo') || 0);
    if (!habil || ahora - ultimoPedido < 25 * 60000) return;
    sessionStorage.setItem('st-bandejas-auto-ultimo', String(ahora));
    leer(['outbound', 'meta']);
  }, [autoAct, desactualizada, leyendoAhora, ahora]); // eslint-disable-line react-hooks/exhaustive-deps
  // Acciones que quedan en el historial del cliente (Seguimiento).
  const anotar = async (l, asunto, contenido) => {
    await incorporarExternos([{ id: `bandeja|${nueve(l.telefono)}|${Date.now()}`, canal: 'otro', nombre: l.nombre, telefono: nueve(l.telefono), email: l.email || '', asunto, contenido, carrera: l.carrera, fecha: new Date().toISOString() }]);
    cargarHistorial();
  };
  const bloquear = (l, quitar = false) => {
    if (!quitar && !window.confirm(`¿Dejar a ${l.nombre} en «No contactar»? La extensión no le enviará más WhatsApp, plantillas ni correos.`)) return;
    window.postMessage({ fuente: 'admision-st', tipo: 'no-contactar', telefono: l.telefono, nombre: l.nombre, email: l.email, frase: quitar ? '' : 'marcado a mano en Bandejas', quitar }, '*');
    if (!conExt) anotar(l, quitar ? 'Vuelve a ser contactable' : 'No contactar: pidió la baja', quitar ? 'Se quitó de «No contactar».' : 'Marcado a mano en Bandejas.');
  };
  const controlLectura = (accion) => window.postMessage({ fuente: 'admision-st', tipo: 'bandejas-control', accion }, '*');
  const [iaPor, setIaPor] = useState({});
  // Al traspasar a «Enviar información» va la carrera real: la del CRM si existe tal cual; si dice «Sin especificar»
  // o la nombran mal, la más parecida del listado según lo que escribió el cliente (la misma detección que usa la IA).
  const catalogo = useMemo(() => catalogoOnline(mimir.programas || []), [mimir.programas]);
  const carreraReal = (l) => { const d = detectarCarrera(l, catalogo); return d.exacta?.programa || d.candidatos[0]?.programa || ''; };
  const irA = (l, simple = false) => enlaceAtender({ ...l, carrera: carreraReal(l), ...(simple ? { categoria: 'consultas' } : {}) }) + (simple ? '&ia=1' : '');
  // Volver desde «Enviar información»: el cliente que se estaba trabajando queda destacado con neón.
  const [foco, setFoco] = useState(() => { try { const f = JSON.parse(sessionStorage.getItem('st-bandeja-foco') || 'null'); return f && Date.now() - f.t < 6 * 3600000 ? f.k : ''; } catch { return ''; } });
  const marcarFoco = (k) => { setFoco(k); try { sessionStorage.setItem('st-bandeja-foco', JSON.stringify({ k, t: Date.now() })); } catch { /* sin almacenamiento */ } };
  useEffect(() => {
    if (!foco) return undefined;
    const t = setTimeout(() => document.querySelector(`[data-k="${CSS.escape(foco)}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 400);
    return () => clearTimeout(t);
  }, [foco, datos]); // eslint-disable-line react-hooks/exhaustive-deps
  // Responder por WhatsApp Web pegando la respuesta de la IA (o escribiéndola). Nunca se envía sola.
  const [respIA, setRespIA] = useState({});
  const [estadoWsp, setEstadoWsp] = useState({});
  const formatoIA = (t) => String(t || '').replace(/\r/g, '').replace(/\*\*(.+?)\*\*/g, '*$1*').replace(/__(.+?)__/g, '_$1_').replace(/^#{1,6}\s*/gm, '').replace(/\n{3,}/g, '\n\n').trim();
  const pegarIA = async (k) => { try { const t = await navigator.clipboard.readText(); setRespIA((a) => ({ ...a, [k]: formatoIA(t) })); } catch { setEstadoWsp((a) => ({ ...a, [k]: 'El navegador no dejó leer lo copiado: pégalo con Ctrl+V en el cuadro.' })); } };
  const prepararWsp = async (l, k) => {
    const texto = formatoIA(respIA[k]);
    if (!texto) return;
    marcarFoco(k);
    setEstadoWsp((a) => ({ ...a, [k]: 'Preparando en WhatsApp Web…' }));
    // Tipificar siempre (Eduardo, 29-12-2026): apenas presionas Enviar, la extensión vuelve al CRM, abre el lead,
    // lo tipifica con este mensaje como nota y cierra la ficha. El envío lo haces tú.
    window.postMessage({ fuente: 'admision-st', tipo: 'flujo-uno', nombre: l.nombre, telefono: l.telefono, email: '', carrera: l.carrera || '', plantilla: '', wspAuto: false, wspCrm: false, correo: false, correoSolo: false, tipificar: true, cerrar: true }, '*');
    const r = await enviarWhatsApp(l.telefono, texto);
    setEstadoWsp((a) => ({ ...a, [k]: r.ok ? `${r.motivo} Al enviarlo, se tipifica solo en el CRM.` : r.motivo }));
    await anotar(l, 'Respuesta preparada en WhatsApp Web', `${l.metaCerrada ? 'Ventana de Meta cerrada: se respondió por WhatsApp Web. ' : ''}${r.ok ? 'Mensaje listo en el chat (lo envía el ejecutivo).' : `No se pudo preparar: ${r.motivo}`}\n\n${texto}`);
  };
  // Si ya lo enviaste (o lo mandaste por otro lado), tipifica igual: Contactado con el mensaje como nota.
  const tipificarYa = (l, k) => {
    const texto = formatoIA(respIA[k] || '');
    window.postMessage({ fuente: 'admision-st', tipo: 'crm-finalizar', telefono: l.telefono, nombre: l.nombre, estado: 'Contactado', motivo: '', nota: `Respuesta enviada por WhatsApp Web desde AdmisionGo (${new Date().toLocaleString('es-CL', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })})${texto ? `:\n${texto}` : '.'}` }, '*');
    setEstadoWsp((a) => ({ ...a, [k]: 'Tipificando en el CRM: Contactado, con el mensaje como nota…' }));
    anotar(l, 'Tipificado en el CRM', `Contactado (WhatsApp Web)${texto ? `\n\n${texto}` : ''}`);
  };
  const copiarIA = async (l, destino) => {
    const texto = contextoIA(l, { mimir: mimir.programas || [], ejecutivo: perfil?.nombre || '', anonimo });
    try { await navigator.clipboard.writeText(texto); } catch { setCopiado('No pude copiar: tu navegador bloqueó el portapapeles.'); return; }
    const url = DESTINOS.find(([n]) => n === destino)?.[1];
    if (url) window.open(url, '_blank', 'noopener');
    setCopiado(`Copiado el contexto de ${String(l.nombre).split(' ')[0]} (${texto.length.toLocaleString('es-CL')} caracteres). En ${destino} pega con Ctrl+V y presiona Enter.`);
    anotar(l, 'Contexto copiado para IA', `Se copió su conversación y la ficha de la carrera para consultar en ${destino}${anonimo ? ' (sin datos personales)' : ''}.`);
  };
  const listo = (l) => anotar(l, 'Atendido desde Bandejas', `Revisado en la bandeja ${l.origen === 'meta' ? 'Meta' : 'Outbound'} (columna «${l.columna}»).`);

  const todos = useMemo(() => ordenar(datos, perfil?.nombre || '', noContactar, enviosExt), [datos, perfil?.nombre, noContactar, enviosExt]);
  const visibles = todos.filter((l) => (!origen || l.origen === origen) && (!q || coincideTelefono(q, l.telefono) || `${l.nombre} ${l.telefono} ${l.carrera} ${l.email}`.toLowerCase().includes(q.trim().toLowerCase())));
  const hoyIso = new Date().toISOString().slice(0, 10);
  const atendidoHoy = (l) => (historial[nueve(l.telefono)]?.lista || []).some((i) => String(i.created_at).slice(0, 10) === hoyIso && i.asunto !== 'Contexto copiado para IA');
  const conteo = Object.fromEntries(PRIORIDADES.map(([id]) => [id, visibles.filter((l) => l.prioridad === id).length]));
  const lista = visibles.filter((l) => (filtro ? l.prioridad === filtro : l.prioridad !== 'cerrado'));
  const inf = informe(visibles);
  // Plan de acción: pendientes de hoy (no atendidos hoy ni saltados), en orden de prioridad.
  const plan = planDeAccion(visibles.filter((l) => !atendidoHoy(l)));
  const colaPlan = plan.cola.filter((l) => !saltados.includes(`${l.origen}|${nueve(l.telefono)}`));
  const actualPlan = colaPlan[0];
  const hechosHoy = visibles.filter(atendidoHoy).length;
  const totalPlan = plan.cola.length + hechosHoy;
  const horas = (min) => (min >= 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${min} min`);
  const fechas = ['outbound', 'meta'].map((o) => datos?.[o]?.fecha && `${o === 'meta' ? 'Meta' : 'Outbound'} ${haceTexto(datos[o].fecha)}${datos[o].resumen && !datos[o].resumen.completa ? ` (rápida: ${datos[o].resumen.abiertas} cambiaron)` : ''}${datos[o].completa === new Date().toLocaleDateString('sv-SE') ? '' : ' · falta la completa de hoy'}`).filter(Boolean);
  const maxP = Math.max(1, ...inf.porPlantilla.map(([, n]) => n));
  const alternar = (k, parte) => setAbierto((a) => ({ ...a, [k]: a[k] === parte ? '' : parte }));

  // Datos de contacto arriba de cada ficha, cada uno con copiar limpio en un clic (teléfono +569…, sin espacios).
  const [copiadoC, setCopiadoC] = useState('');
  const copiarDato = async (clave, valor) => {
    try { await navigator.clipboard.writeText(valor); } catch {
      const t = document.createElement('textarea'); t.value = valor; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove();
    }
    setCopiadoC(clave); setTimeout(() => setCopiadoC((c) => (c === clave ? '' : c)), 1500);
  };
  const telLimpio = (t) => { const d = String(t || '').replace(/\D/g, ''); return d.length === 9 ? `+56${d}` : d.length === 11 && d.startsWith('56') ? `+${d}` : d ? `+${d}` : ''; };
  const contactos = (l) => [
    ['Nombre', String(l.nombre || '').trim().replace(/\s+/g, ' ')],
    ['Teléfono', telLimpio(l.telefono)],
    ['Correo', String(l.email || '').trim().toLowerCase()],
    ['RUT', String(l.rut || '').trim().replace(/\s+/g, '')],
  ].filter(([, v]) => v);
  const tarjeta = (l) => {
    const p = PRIORIDADES.find(([id]) => id === l.prioridad);
    const k = `${l.origen}|${nueve(l.telefono)}|${l.carrera}`;
    const ult = l.ultIn || l.ultimoMsg;
    const h = historial[nueve(l.telefono)];
    const ultH = h?.lista?.[0];
    return (
      <li key={k} data-k={k} className={`bj-lead${atendidoHoy(l) ? ' hecho' : ''}${l.noTrabajar ? ' baja' : ''}${foco === k ? ' bj-foco' : ''}`} style={{ '--p': p?.[3] }}>
        <div className="bj-contacto" aria-label="Datos de contacto">
          {contactos(l).map(([et, v]) => <button key={et} type="button" className={copiadoC === `${k}|${et}` ? 'ok' : ''} onClick={() => copiarDato(`${k}|${et}`, v)} title={`Copiar ${et.toLowerCase()}: ${v}`}><small>{et}</small> {v} <span>{copiadoC === `${k}|${et}` ? '✓ copiado' : '📋'}</span></button>)}
        </div>
        <div className="bj-cab">
          <div>
            <b>{l.nombre || l.telefono}</b>
            <span className="bj-meta">{[l.telefono, arreglarCarrera(l.carrera), l.origen === 'meta' ? 'Meta' : 'Outbound', `columna «${l.columna}»`].filter(Boolean).join(' · ')}</span>
          </div>
          <span className="bj-prio">{l.noTrabajar ? `⛔ No trabajar · ${p?.[1]}` : p?.[1]}</span>
        </div>
        {l.prioridad === 'baja' && <p className="bj-baja">⛔ Pidió la baja: «{recorte(l.baja, 120)}». La extensión ya no le escribe.</p>}
        {l.prioridad === 'auto' && <p className="bj-baja">⛔ Respuesta automática de otra empresa: «{recorte(l.auto.texto, 120)}» ({l.auto.hace}). No es el cliente respondiendo.</p>}
        {ult && !l.noTrabajar && <p className="bj-ult">{ult.dir === 'in' ? (ult.formulario ? '📝 Llenó el formulario' : '💬 Te escribió') : '↗ Lo último fue nuestro'} {ult.hace}: «{recorte(ult.texto)}»</p>}
        {l.metaCerrada && <p className="bj-aviso">⚠ Ventana de mensajería de Meta cerrada: el cliente debe escribir primero por Instagram/Messenger. Respóndele por <b>WhatsApp Web</b>.</p>}
        <p className="bj-sug"><b>Qué hacer:</b> {l.motivo} {l.comoEscribir}</p>
        <div className="bj-plant">
          <span>Plantillas recibidas: <b>{l.plantillas.length}</b>{l.sinRespuesta >= 3 ? ` · ⚠ ${l.sinRespuesta} seguidas sin que responda` : ''}</span>
          {l.plantillas.map((x, i) => <span key={i} className="bj-pl" style={{ '--q': COLOR_QUIEN[x.quien.startsWith('Asesor') ? 'Otros asesores' : x.quien] }} title={x.quien}>{x.nombre.replace(/_/g, ' ')} · {x.hace.replace('hace ', '').replace('alrededor de ', '')} · {x.quien}</span>)}
        </div>
        {l.asesoresPrevios.length > 0 && <p className="bj-nota">Lo atendió antes: {l.asesoresPrevios.join(', ')}. Preséntate tú y retoma desde donde quedó.</p>}
        {l.ofertas.length > 0 && <p className="bj-nota bj-ojo">Le ofrecieron «{l.ofertas.join('», «')}». Confirma que siga vigente antes de repetirlo.</p>}
        <p className="bj-nota">En tu AdmisionGo: {ultH ? <>{h.lista.length} registro(s) · último: {ultH.asunto || ultH.canal} ({fecha(ultH.created_at)})</> : 'sin registros todavía'}{atendidoHoy(l) ? ' · ✓ atendido hoy' : ''}</p>
        <div className="bj-acc">
          {l.noTrabajar && <button type="button" className="btn" disabled title="No se trabaja: pidió la baja o contestó un bot">Escribirle con la plantilla sugerida</button>}
          {l.noTrabajar && <button type="button" className="btn" disabled>Preguntarle a {destino} qué responder</button>}
          {!['cerrado'].includes(l.prioridad) && !l.noTrabajar && <Link className="btn pri" to={irA(l)} onClick={() => marcarFoco(k)} title="Abre «Enviar información» con este cliente y la plantilla sugerida; al enviar queda tipificado y registrado">Escribirle con la plantilla sugerida</Link>}
          {!l.noTrabajar && <span className="bj-ia-tarjeta"><select value={iaPor[k] || destino} onChange={(e) => setIaPor((a) => ({ ...a, [k]: e.target.value }))} title="Elige en qué IA consultar por este cliente">{DESTINOS.map(([n]) => <option key={n}>{n}</option>)}</select><button type="button" className="btn" onClick={() => copiarIA(l, iaPor[k] || destino)} title="Copia su conversación ordenada, la ficha de la carrera (MÍMIR) y un prompt con las reglas; abre la IA elegida para pegarlo">Preguntarle a {iaPor[k] || destino} qué responder</button></span>}
          <Link className="btn" to={irA(l, true)} onClick={() => marcarFoco(k)} title="Lleva sus datos a «Enviar información» para responderle desde AdmisionGo; con «Volver a Bandejas» regresas aquí con este cliente destacado">Responder desde AdmisionGo</Link>
          {!l.noTrabajar && <button type="button" className={`btn${l.metaCerrada ? ' pri' : ''}`} onClick={() => { alternar(k, 'wsp'); marcarFoco(k); }} title="Pega la respuesta de la IA (o escríbela) y queda lista en WhatsApp Web; tú presionas Enviar. Queda en su historial">✍ Responder por WhatsApp Web</button>}
          <a className="btn" href={`https://www.crmstol.com/${l.origen === 'meta' ? 'flujo-meta-sales-managers' : 'flujo-outbound-sales-managers'}`} target="_blank" rel="noopener noreferrer" onClick={() => window.postMessage({ fuente: 'admision-st', tipo: 'crm-buscar', telefono: l.telefono, nombre: l.nombre, origen: l.origen }, '*')} title="Abre la bandeja del CRM en otra pestaña; la extensión busca a este cliente y abre su ficha (solo lectura)">Abrir en el CRM ↗</a>
          <button type="button" className="btn" onClick={async () => { marcarFoco(k); setEstadoWsp((a) => ({ ...a, [k]: 'Abriendo la conversación en WhatsApp Web…' })); const r = await verConversacionWsp(l.telefono); setEstadoWsp((a) => ({ ...a, [k]: r.motivo })); }} title="Abre su chat en WhatsApp Web sin escribir nada">💬 Ver conversación en WhatsApp Web</button>
          <BotonClaude nombre={l.nombre} telefono={l.telefono} carrera={l.carrera || ''} mensajes={(l.mensajes || []).map((x) => ({ dir: x.dir, texto: x.texto, fecha: null }))} />
          <button type="button" className="btn" onClick={() => alternar(k, 'chat')}>{abierto[k] === 'chat' ? 'Ocultar' : 'Ver'} lo que hablaron en el CRM ({l.mensajes?.length || 0})</button>
          <button type="button" className="btn" onClick={() => alternar(k, 'hist')}>{abierto[k] === 'hist' ? 'Ocultar' : 'Ver'} historial en AdmisionGo ({h?.lista.length || 0})</button>
          {l.noTrabajar && <button type="button" className="btn" disabled>Ya lo atendí</button>}
          {!['cerrado'].includes(l.prioridad) && !l.noTrabajar && <button type="button" className="btn" onClick={() => listo(l)} title="Anota en su historial que lo revisaste hoy">Ya lo atendí (anotar en su historial)</button>}
          {l.prioridad === 'baja'
            ? <button type="button" className="btn" onClick={() => bloquear(l, true)} title="Solo si el cliente volvió a pedir información">Volvió a interesarse: permitir escribirle</button>
            : <button type="button" className="btn bj-rojo" onClick={() => bloquear(l)}>Pidió la baja: no contactar</button>}
        </div>
        {estadoWsp[k] && abierto[k] !== 'wsp' && <p className="bj-nota">{estadoWsp[k]}</p>}
        {abierto[k] === 'wsp' && (
          <div className="bj-wsp">
            <p>1) En la IA copia solo el mensaje sugerido · 2) presiona «Pegar lo copiado» (corrige ** a * y separa los bloques) · 3) revisa · 4) «Llevar a Enviar» (sumas ficha o adjuntos y se tipifica sola) o «Preparar en WhatsApp Web». No se envía solo: tú presionas Enviar. Al enviarlo, se tipifica solo en el CRM y queda anotado en su historial.</p>
            <textarea rows={7} value={respIA[k] || ''} onChange={(e) => setRespIA((a) => ({ ...a, [k]: e.target.value }))} placeholder="Pega aquí la respuesta de la IA (Ctrl+V) o escríbela" />
            <div className="bj-acc">
              <button type="button" className="btn" onClick={() => pegarIA(k)}>📋 Pegar lo copiado</button>
              <button type="button" className="btn pri" disabled={!respIA[k]?.trim()} title="Abre Enviar información con el cliente y este mensaje: ahí sumas ficha o adjuntos, envías y se tipifica sola" onClick={() => navegar(enlaceEnviar({ nombre: l.nombre, telefono: l.telefono, email: l.email || '', carrera: carreraReal(l), texto: respIA[k] }))}>Llevar a Enviar</button>
              <button type="button" className="btn" disabled={!respIA[k]?.trim()} onClick={() => prepararWsp(l, k)}>Preparar en WhatsApp Web</button>
              <button type="button" className="btn" title="Si ya lo enviaste: deja el lead como Contactado en el CRM con este mensaje como nota" onClick={() => tipificarYa(l, k)}>Ya lo envié: tipificar en CRM</button>
              {estadoWsp[k] && <small>{estadoWsp[k]}</small>}
            </div>
          </div>
        )}
        {abierto[k] === 'chat' && <ol className="bj-chat">{(l.mensajes || []).map((x, i) => <li key={i} className={x.dir === 'in' ? 'in' : 'out'}><span>{x.dir === 'in' ? (x.formulario ? 'Formulario' : 'Cliente') : (x.plantilla ? `Plantilla ${x.plantilla}` : 'Santo Tomás')}{x.canal ? ` · ${x.canal}` : ''} · {x.hace}</span>{x.texto}</li>)}{!l.mensajes?.length && <li className="out"><span>Sin mensajes</span>{(l.avisos || []).join(' ')}</li>}</ol>}
        {abierto[k] === 'hist' && <ol className="bj-hist">{(h?.lista || []).map((i) => <li key={i.id}><b>{fecha(i.created_at)}</b> · {i.asunto || i.canal}{i.contenido ? ` — ${recorte(i.contenido, 140)}` : ''}</li>)}{!h && <li>Aún no hay registros de este cliente. Se crean solos al escribirle, tipificar o marcarlo aquí.</li>}{h && <li><Link to={`/postulantes/${h.pid}`}>Abrir su ficha en Seguimiento →</Link></li>}</ol>}
      </li>
    );
  };

  return (
    <div className="bj">
      <header className="act-cab">
        <div>
          <h1>Bandejas del CRM</h1>
          <p>Todo sale del CRM (Outbound y Meta), leído por la extensión: a quién atender, qué plantillas recibió cada cliente y quién las mandó, y quién pidió la baja. Queda solo en este computador. <Link to="/guia">Guía de uso diario</Link></p>
        </div>
        <label className="act-buscar"><Icono n="buscar" t={16} /><input type="search" placeholder="Buscar nombre, teléfono o carrera" value={q} onChange={(e) => setQ(e.target.value)} /></label>
      </header>

      <div className="bj-barra">
        <button type="button" className="btn pri" onClick={() => leer(['outbound', 'meta'])} title="Abre solo las tarjetas nuevas, las que cambiaron y las con movimiento en 48 h; el resto usa lo ya leído. La primera del día es completa. Solo lectura">⚡ Actualización rápida (~1 min)</button>
        <button type="button" className="btn" onClick={() => leer(['outbound', 'meta'], 'todo')} title="Abre todas las tarjetas de Outbound y Meta, una por una (unos 5 minutos). Solo lectura">🔎 Actualización profunda (~5 min)</button>
        <small className="bj-modos">Rápida: abre solo los clientes nuevos o con movimiento y reutiliza el resto. Profunda: abre y vuelve a leer todos los clientes, uno por uno (la primera del día siempre es profunda). <b>Automática:</b> la extensión hace una lectura profunda todos los días a las 07:00 y a las 21:00, sola (con el PC y el navegador abiertos; si estaban apagados, apenas se abren hasta las 11:59 o las 23:59). Nunca durante un masivo ni mientras estás atendiendo.</small>
        <button type="button" className="btn" onClick={() => leer(['outbound'])}>Solo Outbound</button>
        <button type="button" className="btn" onClick={() => leer(['meta'])}>Solo Meta</button>
        <span className="bj-fecha">{fechas.length ? `Última lectura: ${fechas.join(' · ')}` : 'Aún no se ha leído el CRM.'}</span>
      </div>
      <div className={`bj-aldia${desactualizada ? ' tarde' : ''}`}>
        <span>{minSinLeer == null ? '⚠ Tu bandeja aún no se ha leído hoy.' : desactualizada ? `⚠ Tu bandeja tiene ${minSinLeer >= 120 ? `${Math.round(minSinLeer / 60)} h` : `${minSinLeer} min`} sin actualizar: puede haber clientes esperando respuesta.` : `✓ Bandeja al día (leída hace ${Math.max(1, minSinLeer)} min).`}</span>
        {desactualizada && !leyendoAhora && <button type="button" className="btn pri" onClick={() => leer(['outbound', 'meta'])}>⚡ Actualizar ahora</button>}
        <label title="Mientras esta pestaña esté abierta, de lunes a sábado entre 8:00 y 21:00, pide una actualización rápida cada 30 min (abre el CRM en otra pestaña ~1 min y vuelve sola aquí)"><input type="checkbox" checked={autoAct} onChange={(e) => { setAutoAct(e.target.checked); localStorage.setItem('st-bandejas-auto', e.target.checked ? '1' : '0'); }} /> Actualizar sola cada 30 min</label>
      </div>
      {aviso && <p className="act-cola-aviso">{aviso}</p>}
      {lectura && (
        <section className={`bj-lectura ${lectura.estado}`}>
          <div className="bj-lect-cab">
            <b>{lectura.estado === 'leyendo' ? '🔎 Leyendo el CRM (solo lectura, no envía ni cambia nada)' : lectura.estado === 'pausado' ? '⏸ Lectura en pausa' : lectura.estado === 'detenido' ? '⏹ Lectura detenida' : '✓ Lectura terminada'}</b>
            {lectura.total > 0 && <span>{lectura.n} de {lectura.total}</span>}
            {['leyendo', 'pausado'].includes(lectura.estado) && Date.now() - lectura.fecha < 120000 && <>
              {lectura.estado === 'leyendo' ? <button type="button" className="btn" onClick={() => controlLectura('pausa')}>⏸ Pausar</button> : <button type="button" className="btn pri" onClick={() => controlLectura('seguir')}>▶ Seguir</button>}
              <button type="button" className="btn bj-rojo" onClick={() => controlLectura('detener')}>⏹ Detener (guarda lo leído)</button>
            </>}
          </div>
          {lectura.total > 0 && <div className="bj-avance"><i style={{ width: `${Math.min(100, (lectura.n / lectura.total) * 100)}%` }} /></div>}
          <p>{lectura.texto}</p>
          {registroLectura.length > 1 && <details><summary>Ver registro ({registroLectura.length})</summary><ol className="bj-hist">{registroLectura.map((x, i) => <li key={i}><b>{x.hora}</b> · {x.texto}</li>)}</ol></details>}
        </section>
      )}
      {todos.length > 0 && (
        <div className="bj-ia bj-ia-mini">
          <label><input type="checkbox" checked={anonimo} onChange={(e) => setAnonimo(e.target.checked)} /> Sin datos personales (solo el primer nombre)</label>
          <small>{mimir.programas?.length ? `Ficha MÍMIR: ${mimir.programas.length} carreras${mimir.fecha_corte ? `, corte ${mimir.fecha_corte}` : ''}${mimir.aviso ? ` · ${mimir.aviso}` : ''}` : (mimir.error || 'Cargando fichas de MÍMIR desde la extensión…')}</small>
          {copiado && <p className="act-cola-aviso">{copiado}</p>}
        </div>
      )}
      {!conExt && !todos.length && <p className="act-cola-aviso">Necesitas la extensión activa y la sesión iniciada en el CRM. Luego presiona «Traer del CRM».</p>}

      {todos.length > 0 && (
        <section className="bj-plan">
          <div className="bj-plan-cab">
            <div>
              <h2>Plan de acción de hoy</h2>
              <p>{plan.cola.length ? `${plan.cola.length} clientes pendientes · unos ${horas(plan.minutos)} · ${hechosHoy} ya atendidos hoy` : `Todo al día: ${hechosHoy} atendidos hoy.`}</p>
            </div>
            {plan.cola.length > 0 && !enPlan && <button type="button" className="btn pri" onClick={() => { setSaltados([]); setEnPlan(true); }}>Empezar: atender uno por uno</button>}
            {enPlan && <button type="button" className="btn" onClick={() => setEnPlan(false)}>Salir del plan</button>}
          </div>
          {totalPlan > 0 && <div className="bj-avance"><i style={{ width: `${(hechosHoy / totalPlan) * 100}%` }} /></div>}
          {/* Tres láminas en columnas (Eduardo, 29-12-2026): solo los pasos con clientes; lo listo y lo que no se toca, al pie. */}
          <div className="bj-laminas">
            {plan.pasos.filter((p) => p.clientes.length > 0).map((p, i) => (
              <button type="button" key={p.id} className="bj-lamina" onClick={() => { setFiltro(p.id); setTimeout(() => document.getElementById('bj-filtro')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60); }} title="Ver estos clientes">
                <span className="bj-lamina-paso">Paso {i + 1}</span>
                <b className="bj-lamina-n">{p.clientes.length}</b>
                <span className="bj-lamina-t">{p.titulo}</span>
                <small>{p.detalle}</small>
                <span className="bj-lamina-pie">~{horas(p.minutos)} · Ver clientes →</span>
              </button>
            ))}
          </div>
          <p className="bj-plan-nota">{plan.pasos.filter((p) => !p.clientes.length).map((p) => <span key={p.id}>✓ {p.titulo}: listo</span>)}<span>No tocar: {conteo.reactivar + conteo.esperar} sin respuesta (el CRM ya les mandó plantillas) · {conteo.baja} pidieron la baja</span></p>
          {enPlan && (actualPlan ? (
            <div className="bj-plan-actual">
              <p className="bj-plan-n">Cliente {hechosHoy + saltados.length + 1} de {totalPlan} · {actualPlan.paso}</p>
              <ul className="bj-lista">{tarjeta(actualPlan)}</ul>
              <div className="bj-acc">
                <button type="button" className="btn pri" onClick={() => listo(actualPlan)}>Listo, siguiente cliente →</button>
                <button type="button" className="btn" onClick={() => setSaltados((a) => [...a, `${actualPlan.origen}|${nueve(actualPlan.telefono)}`])}>Saltar por ahora</button>
              </div>
            </div>
          ) : <p className="act-cola-aviso">Terminaste el plan de hoy{saltados.length ? ` (saltaste ${saltados.length}: siguen en la lista)` : ''}.</p>)}
        </section>
      )}
      {todos.length > 0 && (
        <section className="bj-informe">
          <div className="bj-dato"><b>{visibles.length}</b><span>clientes en tus bandejas</span></div>
          <div className="bj-dato"><b>{inf.total}</b><span>plantillas recibidas en total</span>
            <div className="bj-barras">{Object.entries(inf.porQuien).map(([qq, n]) => <i key={qq} style={{ flex: n, background: COLOR_QUIEN[qq] }} title={`${qq}: ${n}`} />)}</div>
            <small>{Object.entries(inf.porQuien).map(([qq, n]) => `${qq} ${n}`).join(' · ')}</small>
          </div>
          <div className="bj-dato"><b>{inf.insistidos}</b><span>recibieron 3 o más seguidas sin responder</span></div>
          <div className="bj-dato bj-rojo-d"><b>{inf.bajas}</b><span>pidieron la baja (bloqueados)</span></div>
          <div className="bj-dato bj-ancho"><span>Plantillas más enviadas</span>
            {inf.porPlantilla.slice(0, 4).map(([n, c]) => <div key={n} className="bj-fila"><em>{n.replace(/_/g, ' ')}</em><i style={{ width: `${(c / maxP) * 100}%` }} /><b>{c}</b></div>)}
          </div>
        </section>
      )}

      <div className="chips" role="group" aria-label="Origen">
        {[['', 'Todas'], ['outbound', 'Outbound'], ['meta', 'Meta']].map(([id, t]) => <button key={id} type="button" className={`chip${origen === id ? ' on' : ''}`} onClick={() => setOrigen(id)}>{t}</button>)}
      </div>
      <ColaWsp />
      <div className="bj-prios">
        {PRIORIDADES.map(([id, t, d, c]) => <button key={id} type="button" title={d} className={`bj-kpi${filtro === id ? ' on' : ''}`} style={{ '--p': c }} onClick={() => { setFiltro(filtro === id ? '' : id); setTimeout(() => document.getElementById('bj-filtro')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60); }}><b>{conteo[id]}</b><span>{t}</span><small>{d}</small></button>)}
      </div>

      <div id="bj-filtro" className="bj-filtro">
        <b>{filtro ? PRIORIDADES.find((p) => p[0] === filtro)?.[1] : 'Todos (sin cerrados)'}</b><span>{lista.length} cliente(s){filtro ? ` · ${PRIORIDADES.find((p) => p[0] === filtro)?.[2]}` : ''}</span>
        {filtro && <button type="button" className="btn" onClick={() => setFiltro('')}>Ver todos</button>}
        {!['baja', 'auto', 'cerrado', 'esperar'].includes(filtro) && lista.some((l) => !l.noTrabajar) && <button type="button" className="btn pri" onClick={() => { const xs = lista.filter((l) => !l.noTrabajar && l.telefono); window.postMessage({ fuente: 'admision-st', tipo: 'cola-wsp-agregar', items: xs.map((l) => ({ nombre: l.nombre || '', telefono: l.telefono, email: l.email || '', carrera: typeof l.carrera === 'string' ? l.carrera : '' })) }, '*'); avisar?.(`${xs.length} cliente(s) en la cola de WhatsApp pendientes. Revísalos arriba antes de enviar.`); }} title="Los deja en «WhatsApp pendientes»: solo WhatsApp Web, con saludo; tú eliges a quién enviar">📨 Poner en WhatsApp pendientes ({lista.filter((l) => !l.noTrabajar).length})</button>}
      </div>
      <ul className="bj-lista">{lista.map(tarjeta)}</ul>
      {!lista.length && todos.length > 0 && <p className="vacio">Nada en este grupo.</p>}
    </div>
  );
}
