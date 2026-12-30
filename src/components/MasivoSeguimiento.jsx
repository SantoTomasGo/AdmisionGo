import { useEffect, useMemo, useState } from 'react';
import { promoGuardada } from '../lib/campana.js';
import { useApp } from './comunes.jsx';
import { CONTEXTOS, mensajeSeguimiento, candidatos, marcarEnviados, DIAS_SIN_REPETIR } from '../lib/masivoSeguimiento.js';

const esc = (t) => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const vistaWsp = (t) => esc(t).replace(/\*([^*\n]+)\*/g, '<b>$1</b>').replace(/\n/g, '<br>');

// Botón de masivo sobre el filtro que está a la vista en Postulantes (Eduardo, 29-12-2026): arma un mensaje por
// cliente según el contexto del filtro y lo manda a la extensión, que en el CRM busca a cada uno, envía y tipifica.
const MEDIOS = [['web', 'WhatsApp Web'], ['correo', 'Correo'], ['web+correo', 'WhatsApp + correo']];

export default function MasivoSeguimiento({ lista = [], ctx = 'todos', abiertoInicial = false }) {
  const { perfil, avisar } = useApp();
  const [abierto, setAbierto] = useState(abiertoInicial);
  const [medio, setMedio] = useState('web');
  const [max, setMax] = useState(30);
  const [estado, setEstado] = useState('');
  const [ejemplo, setEjemplo] = useState(0);
  // Mensaje propio (Eduardo, 30-12-2026): si lo escribes, va ese a todos, con {nombre} y {carrera} de cada uno.
  const [propio, setPropio] = useState('');
  const [usarPropio, setUsarPropio] = useState(false);
  useEffect(() => { setAbierto(abiertoInicial); }, [abiertoInicial, ctx]);
  const titulo = (CONTEXTOS[ctx] || CONTEXTOS.todos).titulo;
  const [rev, setRev] = useState(0);
  // Por defecto se saltan los contactados en los últimos días; el ejecutivo puede incluirlos (30-12-2026).
  const [incluirRecientes, setIncluirRecientes] = useState(false);
  const { van, saltados } = useMemo(() => candidatos(lista, { medio, incluirRecientes }), [lista, medio, rev, incluirRecientes]); // eslint-disable-line react-hooks/exhaustive-deps
  const motivos = [saltados.reciente && `${saltados.reciente} ya contactados en los últimos ${DIAS_SIN_REPETIR} días`, saltados.repetido && `${saltados.repetido} repetidos`, saltados.sinDato && `${saltados.sinDato} sin ${medio === 'correo' ? 'teléfono o correo' : 'teléfono'}`, saltados.baja && `${saltados.baja} pidieron la baja`, saltados.cerrado && `${saltados.cerrado} cerrados`].filter(Boolean);
  const elegidos = van.slice(0, Math.max(1, Number(max) || 1));
  const ejecutivo = perfil?.nombre || '';
  const muestra = elegidos[ejemplo % Math.max(1, elegidos.length)];
  const hayExt = Boolean(document.documentElement.dataset.admisionExt);
  useEffect(() => {
    const m = (e) => { if (e.source === window && e.data?.fuente === 'admision-st-ext' && e.data.tipo === 'cola-wsp-respuesta') setEstado(e.data.ok ? 'Partió en el CRM: mira la cápsula (cliente, paso y término estimado). Cada uno queda tipificado.' : `No partió: ${e.data.error || 'la extensión no respondió'}`); };
    window.addEventListener('message', m); return () => window.removeEventListener('message', m);
  }, []);
  if (!lista.length || ctx === 'todos') return null;
  const textoPara = (p) => {
    if (!usarPropio || !propio.trim()) return mensajeSeguimiento(p, ctx, { ejecutivo, promo: promoGuardada() });
    const nom = String(p.nombre || '').trim().split(/\s+/)[0] || '';
    const car = p.carreras?.nombre || p.carrera_texto || 'la carrera que te interesa';
    return propio.replace(/\{nombre\}/gi, nom ? nom[0].toUpperCase() + nom.slice(1).toLowerCase() : '').replace(/\{carrera\}/gi, car).replace(/ +,/g, ',');
  };
  const iniciar = () => {
    if (!elegidos.length) return;
    if (!window.confirm(`Masivo de seguimiento · ${titulo}\n\n${elegidos.length} clientes por ${MEDIOS.find(([m]) => m === medio)[1]}. La extensión busca a cada uno en el CRM, envía su mensaje y lo tipifica.\n\n¿Comenzar?`)) return;
    const items = elegidos.map((p) => { const t = textoPara(p); return { nombre: p.nombre, telefono: p.telefono, email: p.email || '', carrera: p.carreras?.nombre || p.carrera_texto || '', textoFinal: t, textoCorreo: t, medio, origen: 'seguimiento' }; });
    window.postMessage({ fuente: 'admision-st', tipo: 'cola-wsp-agregar', items, reemplazar: true }, '*');
    marcarEnviados(items.map((x) => x.telefono)); setRev((n) => n + 1); // no se repiten en otro filtro
    setTimeout(() => window.postMessage({ fuente: 'admision-st', tipo: 'cola-wsp-enviar', telefonos: items.map((x) => x.telefono), directo: true, titulo }, '*'), 600);
    setEstado('Enviando la lista al CRM…');
    avisar?.(`Masivo de seguimiento: ${items.length} clientes enviados a la extensión`);
  };
  return (
    <section className={`ms ${abierto ? 'on' : ''}`}>
      <div className="ms-cab">
        <div><b>Masivo · {titulo}</b><span>{van.length} de {lista.length} clientes van{motivos.length ? ` · se saltan: ${motivos.join(', ')}` : ''}</span></div>
        <button type="button" className="btn pri" onClick={() => setAbierto(!abierto)}>{abierto ? 'Cerrar' : `Escribir a estos ${van.length} clientes`}</button>
      </div>
      {abierto && (
        <div className="ms-cuerpo">
          <div className="ms-opc">
            <div><small>Medio</small><div className="ms-seg">{MEDIOS.map(([m, t]) => <button key={m} type="button" className={medio === m ? 'on' : ''} onClick={() => setMedio(m)}>{t}</button>)}</div></div>
            <label><small>Cuántos clientes</small><input type="number" min="1" max={van.length || 1} value={max} onChange={(e) => setMax(e.target.value)} /></label>
            {(saltados.reciente > 0 || incluirRecientes) && <label className="ms-check"><input type="checkbox" checked={incluirRecientes} onChange={(e) => setIncluirRecientes(e.target.checked)} /> Incluir también a los ya contactados en los últimos {DIAS_SIN_REPETIR} días{saltados.reciente ? ` (${saltados.reciente})` : ''}</label>}
            <div className="ms-nota">WhatsApp Web: máximo 30 por día, ritmo humano y alto ante cualquier aviso. Siempre se tipifica cada cliente en el CRM.</div>
          </div>
          <div className="ms-msg">
            <small>Mensaje</small>
            <div className="ms-seg"><button type="button" className={!usarPropio ? 'on' : ''} onClick={() => setUsarPropio(false)}>Usar el mensaje sugerido</button><button type="button" className={usarPropio ? 'on' : ''} onClick={() => setUsarPropio(true)}>Escribir mi propio mensaje</button></div>
            {usarPropio && <textarea rows={5} value={propio} onChange={(e) => setPropio(e.target.value)} placeholder={'Hola {nombre}, soy ' + (ejecutivo || 'tu ejecutivo') + ', de *Santo Tomás*. Te escribo por {carrera}…'} />}
            {usarPropio && <small className="suave">Escribe {'{nombre}'} y {'{carrera}'}: se cambian por los de cada cliente. Usa *texto* para negrita.</small>}
          </div>
          {muestra && (
            <div className="ms-ej">
              <div className="ms-ej-cab"><small>Mensaje para <b>{muestra.nombre}</b> ({muestra.carreras?.nombre || muestra.carrera_texto || 'sin carrera'})</small><button type="button" className="lnk" onClick={() => setEjemplo((n) => n + 1)}>Ver el de otro cliente</button></div>
              <div className="at-burbuja" dangerouslySetInnerHTML={{ __html: vistaWsp(textoPara(muestra)) }} />
              <small className="suave">{usarPropio ? 'Así le llega a este cliente. Revisa otro para confirmar.' : 'Cada cliente recibe su mensaje con su nombre y su carrera.'}</small>
            </div>
          )}
          <div className="ms-pie">
            {!hayExt && <span className="ms-aviso">Necesitas la extensión instalada (Mi cuenta → Instalar la extensión) y la pestaña del CRM abierta.</span>}
            {estado && <span className="ms-estado">{estado}</span>}
            {/* Sin nadie para enviar (Eduardo, 30-12-2026: «no soy adivino»): decir por qué y ofrecer la salida. */}
            {!van.length && (
              <span className="ms-aviso">
                <b>No hay clientes para enviar.</b> {motivos.length ? `Se saltan: ${motivos.join(', ')}.` : 'Esta lista está vacía.'}
                {saltados.reciente > 0 && !incluirRecientes && <> <button type="button" className="lnk" onClick={() => setIncluirRecientes(true)}>Incluir a los {saltados.reciente} ya contactados</button></>}
                {!saltados.reciente && saltados.sinDato > 0 && ' Completa el teléfono en la ficha de cada uno para incluirlos.'}
              </span>
            )}
            <button type="button" className="btn pri" disabled={!elegidos.length || !hayExt} onClick={iniciar}>▶ Enviar y tipificar a {elegidos.length} clientes</button>
          </div>
        </div>
      )}
    </section>
  );
}
