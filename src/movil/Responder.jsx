import { useEffect, useMemo, useState } from 'react';
import { catalogo, plantillas as plApi } from '../lib/datos.js';
import { esOnline } from '../lib/carreras.js';
import { quitarSaludoInicial, tieneSaludoInicial } from '../lib/saludos.js';
import { armar, opciones, porCompletar, sugerir, unirPlantillas, ventanaCerrada, yaSaludado } from '../lib/respuestas.js';
import { locales } from './registros.js';
import { fichaDe } from '../components/GuiaAdmision.jsx';

// «Responder» de los avisos (Eduardo, 25-12-2026): sugeridos según lo que escribió el cliente, todos los
// mensajes predeterminados y texto libre. Nada se envía sin revisar el texto y confirmar.
const nueve = (t) => String(t || '').replace(/\D/g, '').slice(-9);

export default function Responder({ aviso, datos, texto, setTexto, enviar, cancelar, compartir }) {
  const [base, setBase] = useState([]);
  const [carreras, setCarreras] = useState([]);
  const [carreraId, setCarreraId] = useState('');
  const [valores, setValores] = useState(null); // null = cargando
  const [opId, setOpId] = useState('');
  const [editado, setEditado] = useState(Boolean(texto)); // un borrador anterior nunca se pisa solo
  const cliente = useMemo(() => (datos?.clientes || []).find((c) => nueve(c.telefono) && nueve(c.telefono) === nueve(aviso.telefono)) || null, [datos, aviso.telefono]);
  // Historial del PC más lo registrado en este celular, lo más reciente primero.
  const hist = useMemo(() => [...locales().filter((x) => nueve(x.telefono) && nueve(x.telefono) === nueve(aviso.telefono)).map((x) => ({ f: x.fecha, c: x.canal, t: x.contenido })), ...(cliente?.hist || [])]
    .sort((a, b) => String(b.f).localeCompare(String(a.f))), [cliente, aviso.telefono]);
  const saludado = yaSaludado(aviso, hist);
  const [sinSaludo, setSinSaludo] = useState(null); // null = lo decide la regla de 24 horas
  const quitar = sinSaludo ?? saludado;

  useEffect(() => {
    plApi.lista().then(setBase).catch(() => {});
    catalogo.carreras().then((l) => {
      const online = l.filter(esOnline).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
      setCarreras(online);
      const nombre = aviso.carrera || cliente?.carrera;
      const f = nombre && fichaDe({ nombre });
      const c = (!aviso.carrera && online.find((x) => x.id === cliente?.carrera_id)) || (f && online.find((x) => fichaDe(x) === f));
      if (c) setCarreraId(c.id);
    }).catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    let vigente = true;
    setValores(carreraId ? null : []);
    if (carreraId) catalogo.valores(carreraId).then((v) => vigente && setValores(v)).catch(() => vigente && setValores([]));
    return () => { vigente = false; };
  }, [carreraId]);

  const plantillas = useMemo(() => unirPlantillas(base, datos?.plantillas), [base, datos]);
  const lista = useMemo(() => opciones(plantillas), [plantillas]);
  const { sugeridas, alerta, nota } = useMemo(() => sugerir(aviso, plantillas, Date.now(), hist), [aviso, plantillas, hist]);
  const carrera = carreras.find((c) => c.id === carreraId) || null;
  const nombre = aviso.nombre || cliente?.nombre || '';
  const crear = (o) => armar(o, { postulante: { nombre, telefono: nueve(aviso.telefono) }, carrera, valores: valores || [], perfil: datos?.perfil || {}, plantillas });
  const op = sugeridas.find((o) => o.id === opId) || lista.find((o) => o.id === opId) || null;
  const armado = op && valores ? crear(op) : null;
  const saludable = Boolean(armado && !editado && tieneSaludoInicial(armado.texto));
  const final = armado ? (quitar ? quitarSaludoInicial(armado.texto) : armado.texto) : null;
  // Cambia la carrera, los valores o el saludo: el mensaje se rehace, salvo que ya lo hayas editado.
  useEffect(() => { if (final != null && !editado) setTexto(final); }, [final, editado]); // eslint-disable-line react-hooks/exhaustive-deps

  const elegir = (id) => {
    if (editado && texto.trim() && !window.confirm('¿Reemplazar lo que escribiste por este mensaje?')) return;
    setOpId(id); setEditado(false); setSinSaludo(null);
    if (!id) setTexto('');
  };
  const faltan = porCompletar(texto);
  const bloqueado = !texto.trim() || faltan.length > 0 || Boolean(op && !editado && !valores);
  const grupos = [...new Set(lista.map((o) => o.grupo))];
  const conv = (aviso.conversacion || []).slice(-4);

  return (
    <div className="mv-responder">
      {conv.length > 1 && <div className="mv-conv">{conv.map((m, i) => <p key={i} className={m.dir === 'in' ? 'in' : 'out'}><b>{m.dir === 'in' ? 'Cliente' : 'Tú'}{m.hace ? ` · ${m.hace}` : ''}</b>{m.texto}</p>)}</div>}
      {alerta && <p className="mv-alerta">⛔ {alerta}</p>}
      {sugeridas.length > 0 && <>
        <b className="mv-sub">Sugeridos según lo que escribió</b>
        {sugeridas.map((o) => (
          <button key={o.id} type="button" className={`mv-sug ${opId === o.id ? 'on' : ''}`} aria-pressed={opId === o.id} onClick={() => elegir(o.id)}>
            <b>{o.nombre}</b><small>{o.motivo}</small>
          </button>
        ))}
      </>}
      {nota && <p className="mv-suave">{nota}</p>}
      <label>Mis mensajes predeterminados
        <select value={opId} onChange={(e) => elegir(e.target.value)}>
          <option value="">Elegir mensaje…</option>
          {grupos.map((g) => <optgroup key={g} label={g}>{lista.filter((o) => o.grupo === g).map((o) => <option key={o.id} value={o.id}>{o.nombre}</option>)}</optgroup>)}
        </select>
      </label>
      <label>Carrera
        <select value={carreraId} onChange={(e) => setCarreraId(e.target.value)}>
          <option value="">Sin carrera</option>
          {carreras.map((c) => <option key={c.id} value={c.id}>{c.nombre} · {c.institucion}</option>)}
        </select>
      </label>
      <label>Tu respuesta
        <textarea className="mv-resp" rows={texto ? 9 : 3} value={texto} onChange={(e) => { setTexto(e.target.value); setEditado(true); }} placeholder="Elige un mensaje de arriba o escribe tu respuesta…" />
      </label>
      {saludable && <label className="mv-chk"><input type="checkbox" checked={quitar} onChange={(e) => setSinSaludo(e.target.checked)} /><span>Quitar saludo inicial{saludado && <small>Ya lo saludaste en las últimas 24 horas</small>}</span></label>}
      {texto.trim() && armado?.notas.map((n) => <p key={n} className="mv-suave">⚠ {n}</p>)}
      {!compartir && ventanaCerrada(aviso) && <p className="mv-suave">⚠ Escribió hace más de 24 horas: es posible que el chat del CRM ya no deje enviar. Si no sale, el PC te avisa y puedes escribirle desde «Atender».</p>}
      {faltan.length > 0 && <p className="mv-alerta">Falta completar: {faltan.map((f) => `[${f}]`).join(', ')}. {faltan.includes('carrera') ? 'Elige la carrera o edita el texto.' : 'Edita el texto antes de enviar.'}</p>}
      <div className="mv-botones">
        {compartir
          ? <button className="mv-b wsp" disabled={bloqueado} onClick={() => compartir(op?.nombre, carrera?.nombre)}>Compartir por WhatsApp</button>
          : <button className="mv-b mv-mini" disabled={bloqueado} onClick={enviar}>📤 Enviar desde el PC</button>}
        <button className={`mv-b sec ${compartir ? '' : 'mv-mini'}`} onClick={cancelar}>Cancelar</button>
      </div>
    </div>
  );
}
