import { useEffect, useRef, useState } from 'react';

// Instalar la extensión desde AdmisionGo (Eduardo, 29-12-2026): botón de descarga del instalador y un video
// instructivo hecho en HTML (sin grabaciones), con reproducir/pausar, pasos, velocidad y acercamientos tipo zoom,
// para quien nunca ha instalado una extensión. Después se actualiza sola.
const BASE = `${import.meta.env.BASE_URL || '/'}ext/`;
const INSTALADOR = `${BASE}instalar-admision.bat`;
const DURACION = 7000;

// Cada paso: qué decir, qué pantalla mostrar, dónde acercar (x, y en % de la pantalla; s = zoom) y dónde va el cursor.
const PASOS = [
  { p: 'web', t: 'Presiona «Descargar instalador» aquí en Mi cuenta.', z: [22, 55, 1.5], c: [22, 62] },
  { p: 'descarga', t: 'Abajo (o arriba a la derecha) aparece el archivo «instalar-admision.bat». Haz clic para abrirlo. Si el navegador pregunta, elige «Conservar».', z: [25, 85, 1.6], c: [18, 88] },
  { p: 'aviso', t: 'Si Windows muestra «Windows protegió su PC», presiona «Más información» y luego «Ejecutar de todas formas». Es el instalador de AdmisionGo: no pide claves ni permisos de administrador.', z: [50, 55, 1.35], c: [62, 77] },
  { p: 'consola', t: 'Se abre una ventana negra. Espera a que diga «LISTO». La ruta de la carpeta ya queda copiada. Presiona cualquier tecla para cerrarla.', z: [40, 40, 1.35], c: [40, 34] },
  { p: 'extensiones', t: 'Abre una pestaña nueva y escribe chrome://extensions (en Edge: edge://extensions; en Opera: opera://extensions). Presiona Enter.', z: [5, 10, 1.6], c: [26, 9] },
  { p: 'extensiones', t: 'Arriba a la derecha, activa «Modo de desarrollador».', z: [94, 22, 1.6], c: [93, 22], dev: true },
  { p: 'extensiones', t: 'Presiona «Cargar descomprimida» (en Edge: «Cargar desempaquetada»).', z: [5, 33, 1.6], c: [13, 33], dev: true },
  { p: 'carpeta', t: 'Se abre una ventana para elegir carpeta. Haz clic en la barra de ruta, pega con Ctrl+V y presiona Enter. Luego «Seleccionar carpeta».', z: [50, 50, 1.3], c: [74, 80], dev: true },
  { p: 'lista', t: 'Aparece «AdmisionGo WhatsApp» activada. Recarga con F5 las pestañas de WhatsApp Web, CRM y AdmisionGo.', z: [30, 55, 1.5], c: [44, 66], dev: true },
  { p: 'listo', t: 'Listo. Desde ahora la extensión se actualiza sola cada 30 minutos. Si usas Edge y Chrome, repite desde «Modo de desarrollador» en el otro navegador.', z: [50, 50, 1], c: [50, 60], dev: true },
];

function Pantalla({ paso }) {
  const { p, dev } = paso;
  if (p === 'web') return (
    <div className="ie-web"><div className="ie-nav">AdmisiónGo! · Mi cuenta</div>
      <div className="ie-card"><b>Extensión AdmisionGo</b><span>Para WhatsApp Web, CRM y Outlook</span><button type="button" className="ie-b pri">⬇ Descargar instalador</button></div></div>
  );
  if (p === 'descarga') return (
    <div className="ie-web"><div className="ie-nav">AdmisiónGo! · Mi cuenta</div><div className="ie-card"><b>Extensión AdmisionGo</b><span>Descargando…</span></div>
      <div className="ie-descargas"><span className="ie-chip">📄 instalar-admision.bat <small>Abrir</small></span><span className="ie-chip ie-conservar">¿Conservar? <b>Conservar</b></span></div></div>
  );
  if (p === 'aviso') return (
    <div className="ie-escritorio"><div className="ie-smart"><h4>Windows protegió su PC</h4><p>Microsoft Defender SmartScreen impidió el inicio de una aplicación no reconocida.</p>
      <u>Más información</u><div className="ie-smart-pie"><span className="ie-b">Ejecutar de todas formas</span><span className="ie-b gris">No ejecutar</span></div></div></div>
  );
  if (p === 'consola') return (
    <div className="ie-escritorio"><div className="ie-cmd"><div className="ie-cmd-t">Admision Santo Tomas</div>
      <pre>{'  Admision Santo Tomas: descargando la version mas nueva...\n\n  LISTO: Admision Santo Tomas version 3.0\n  Carpeta: Documentos\\Santo Tomas\\Extension Admision\n\n  Desde ahora la extension se actualiza sola.\n\n  Presione una tecla para continuar . . .'}</pre></div></div>
  );
  if (p === 'carpeta') return (
    <div className="ie-escritorio"><div className="ie-dialogo"><div className="ie-cmd-t">Seleccionar la carpeta de la extensión</div>
      <div className="ie-ruta">C:\Users\…\Documents\Santo Tomás\Extension Admision</div>
      <div className="ie-carpetas"><span>📁 Extension Admision</span></div>
      <div className="ie-dialogo-pie"><span className="ie-b pri">Seleccionar carpeta</span><span className="ie-b gris">Cancelar</span></div></div></div>
  );
  return (
    <div className="ie-web">
      <div className="ie-url">{p === 'extensiones' && !dev ? 'chrome://extensions ↵' : 'chrome://extensions'}</div>
      <div className="ie-ext-cab"><b>Extensiones</b><span className="ie-dev">Modo de desarrollador <i className={dev ? 'on' : ''} /></span></div>
      {dev && <div className="ie-ext-bar"><span className="ie-b borde">Cargar descomprimida</span><span className="ie-b borde">Empaquetar extensión</span><span className="ie-b borde">Actualizar</span></div>}
      {(p === 'lista' || p === 'listo') && <div className="ie-ext-card"><b>AdmisionGo WhatsApp</b><span>Mapea leads de CRM STOL y prepara mensajes, fichas y mallas.</span><i className="on" /></div>}
      {p === 'listo' && <div className="ie-listo">✓ Instalada · se actualiza sola</div>}
    </div>
  );
}

export default function InstalarExtension() {
  const [i, setI] = useState(0);
  const [play, setPlay] = useState(false);
  const [vel, setVel] = useState(1);
  const [prog, setProg] = useState(0);
  const t0 = useRef(0);
  useEffect(() => {
    if (!play) return undefined;
    t0.current = Date.now() - prog * DURACION / vel;
    const id = setInterval(() => {
      const x = (Date.now() - t0.current) * vel / DURACION;
      if (x >= 1) {
        if (i >= PASOS.length - 1) { setPlay(false); setProg(1); return; }
        setI((n) => n + 1); setProg(0); t0.current = Date.now();
      } else setProg(x);
    }, 80);
    return () => clearInterval(id);
  }, [play, i, vel]); // eslint-disable-line react-hooks/exhaustive-deps
  const ir = (n) => { setI(Math.max(0, Math.min(PASOS.length - 1, n))); setProg(0); t0.current = Date.now(); };
  const paso = PASOS[i];
  const [zx, zy, zs] = paso.z;
  // El acercamiento llega a mitad del paso: primero se ve la pantalla completa y luego el zoom al punto.
  const s = 1 + (zs - 1) * Math.min(1, Math.max(0, (prog - 0.12) / 0.3));
  return (
    <section className="panel ie">
      <h2>Instalar la extensión AdmisionGo</h2>
      <p>La extensión conecta AdmisionGo con WhatsApp Web, el CRM y Outlook. Se instala una vez; después se actualiza sola.</p>
      <div className="ie-acciones">
        <a className="btn pri" href={INSTALADOR} download="instalar-admision.bat">⬇ Descargar instalador</a>
        <a className="btn" href={BASE} target="_blank" rel="noopener noreferrer">Página del instalador</a>
      </div>
      <h3>Video instructivo paso a paso</h3>
      <div className="ie-video">
        <div className="ie-marco"><div className="ie-zoom" style={{ transform: `scale(${s})`, transformOrigin: `${zx}% ${zy}%` }}>
          <Pantalla paso={paso} />
          <span className="ie-cursor" style={{ left: `${paso.c[0]}%`, top: `${paso.c[1]}%` }} />
        </div>
          <div className="ie-sub"><b>Paso {i + 1} de {PASOS.length}</b> {paso.t}</div>
        </div>
        <div className="ie-ctrl">
          <button type="button" onClick={() => ir(i - 1)} disabled={i === 0} aria-label="Paso anterior">⏮</button>
          <button type="button" className="ie-play" onClick={() => { if (!play && i === PASOS.length - 1 && prog >= 1) ir(0); setPlay(!play); }} aria-label={play ? 'Pausar' : 'Reproducir'}>{play ? '⏸' : '▶'}</button>
          <button type="button" onClick={() => ir(i + 1)} disabled={i === PASOS.length - 1} aria-label="Paso siguiente">⏭</button>
          <div className="ie-barra" role="slider" aria-label="Avance" aria-valuemin={1} aria-valuemax={PASOS.length} aria-valuenow={i + 1}>
            {PASOS.map((_, n) => <button key={n} type="button" onClick={() => ir(n)} title={`Paso ${n + 1}`}><i style={{ width: n < i ? '100%' : n === i ? `${prog * 100}%` : '0%' }} /></button>)}
          </div>
          <select value={vel} onChange={(e) => setVel(Number(e.target.value))} aria-label="Velocidad">{[0.5, 0.75, 1, 1.5].map((v) => <option key={v} value={v}>{v}×</option>)}</select>
        </div>
      </div>
      <ol className="ie-lista">{PASOS.map((x, n) => <li key={n} className={n === i ? 'on' : ''}><button type="button" onClick={() => { ir(n); setPlay(false); }}>{x.t}</button></li>)}</ol>
    </section>
  );
}
