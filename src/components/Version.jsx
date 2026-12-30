import { useEffect, useState } from 'react';
import { escucharRegistro } from '../lib/registroCompartido.js';
import { descargarInstalador } from '../lib/instalador.js';

/* global __VERSION_WEB__ */
const mayor = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0); return false; };

// Versión de la plataforma y de la extensión, siempre visibles, para saber si están al día.
export default function Version() {
  const [ext, setExt] = useState(() => document.documentElement.dataset.admisionExt ?? null);
  const [publicada, setPublicada] = useState(null);
  const [registro, setRegistro] = useState(null);
  useEffect(() => escucharRegistro(setRegistro), []);
  useEffect(() => {
    const t = setInterval(() => setExt(document.documentElement.dataset.admisionExt ?? null), 2000);
    fetch(`ext/version.json?v=${Date.now()}`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((j) => setPublicada(j?.version ?? null)).catch(() => {});
    return () => clearInterval(t);
  }, []);
  const atrasada = ext && publicada && mayor(publicada, ext);
  // En el celular no hay extensión: solo se muestra la versión de la web.
  if (!ext && /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)) return <div className="versiones"><span className="ok">Web {__VERSION_WEB__}</span></div>;
  return (
    <div className="versiones" title="Versiones en uso">
      <span>Web {__VERSION_WEB__}</span>
      {ext
        ? (atrasada
          ? <span className="atrasada" title="Se instala sola en segundo plano y se activa cuando no estés atendiendo. No tienes que hacer nada.">Extensión {ext} · llega la {publicada}</span>
          : <span className="ok">Extensión {ext} ✓</span>)
        : <a href="ext/" target="_blank" rel="noreferrer" className="atrasada">Instalar extensión</a>}
      {ext && registro && <span className={registro.activo ? 'ok' : 'atrasada'} title={registro.error ? `${registro.texto} (${registro.error})` : 'Edge y Chrome se unen al presionar «Actualizar aplicación» (archivo común en tu carpeta Documentos). Nunca se borra nada. No corre sola, para que la página no se ponga lenta.'}>{registro.activo ? `Sincronizado ${new Date(registro.ultima).toLocaleTimeString('es-CL', { hourCycle: 'h23', hour: '2-digit', minute: '2-digit' })} ✓` : registro.error ? 'Sincronización con aviso' : 'Sincroniza con «Actualizar aplicación»'}</span>}
      <a href="ext/instalar-admision.bat" className="instalador" onClick={(e) => { e.preventDefault(); descargarInstalador().then((ok) => { if (!ok) window.open('ext/', '_blank'); }); }} title="Baja el instalador oficial: instala o repara la extensión (Edge y Chrome), el registro compartido y el acceso directo AdmisionGo">Instalador oficial</a>
    </div>
  );
}
