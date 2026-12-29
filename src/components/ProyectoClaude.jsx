import { useEffect, useState } from 'react';
import { useApp } from './comunes.jsx';
import { archivosProyecto, urlProyecto, guardarUrlProyecto, URL_GUIA_CLAUDE } from '../lib/proyectoClaude.js';
import { copiarTexto } from '../lib/portapapeles.js';

// Proyecto de Claude (Eduardo, 29-12-2026): descarga los archivos para «Conocimiento del proyecto» y guarda el
// enlace del proyecto para que «Preguntar a Claude» lo abra directo. Si la extensión trae las fichas detalladas
// de las carreras, se suma un sexto archivo.
export default function ProyectoClaude() {
  const { perfil } = useApp();
  const [url, setUrl] = useState(urlProyecto);
  const [mimir, setMimir] = useState([]);
  const [aviso, setAviso] = useState('');
  useEffect(() => {
    const f = (e) => { if (e.source === window && e.data?.fuente === 'admision-st-ext' && e.data.tipo === 'mimir') setMimir(e.data.programas || []); };
    addEventListener('message', f);
    window.postMessage({ fuente: 'admision-st', tipo: 'mimir-pedir' }, '*');
    return () => removeEventListener('message', f);
  }, []);
  const archivos = archivosProyecto({ perfil: perfil || {}, mimir });
  const bajar = (nombre, texto) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([texto], { type: 'text/markdown;charset=utf-8' }));
    a.download = nombre; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  const bajarTodos = () => archivos.slice(1).forEach(([n, t], i) => setTimeout(() => bajar(n, t), i * 400));
  const copiarInstr = async () => setAviso(await copiarTexto(archivos[0][1]) ? 'Instrucciones copiadas: pégalas en «Instrucciones del proyecto».' : 'No se pudo copiar.');
  const guardar = () => { guardarUrlProyecto(url); setAviso(url.trim() ? 'Enlace guardado: «Preguntar a Claude» abrirá tu proyecto.' : 'Enlace borrado: se abrirá un chat nuevo de Claude.'); };
  return (
    <details className="adm-s pc">
      <summary><b>🤖 Proyecto de Claude para responder consultas</b><span>{url ? 'conectado' : 'sin configurar'}</span></summary>
      <ol className="pc-pasos">
        <li>En <b>claude.ai</b> crea un Proyecto (por ejemplo «Admisión Online»).</li>
        <li><button type="button" className="btn" onClick={copiarInstr}>📋 Copiar instrucciones</button> y pégalas en <b>Instrucciones del proyecto</b>.</li>
        <li><button type="button" className="btn" onClick={bajarTodos}>⬇ Descargar archivos de conocimiento ({archivos.length - 1})</button> y súbelos en <b>Conocimiento del proyecto</b>.{!mimir.length && <small> Con la extensión activa se agrega también el archivo de fichas detalladas.</small>}</li>
        <li>Pega aquí el enlace de tu proyecto: <span className="pc-url"><input type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://claude.ai/project/…" /><button type="button" className="btn pri" onClick={guardar}>Guardar</button></span></li>
      </ol>
      <p className="pc-nota">Guía paso a paso para compañeros (también con Claude gratis): <a href={URL_GUIA_CLAUDE} target="_blank" rel="noopener">abrir guía</a> · <button type="button" className="adm-b" onClick={async () => setAviso(await copiarTexto(URL_GUIA_CLAUDE) ? 'Enlace de la guía copiado.' : 'No se pudo copiar.')}>🔗 copiar enlace</button>. Otras cuentas de Claude se agregan en Mi cuenta → Cuentas de Claude.</p>
      <p className="pc-nota">Cuando cambie la campaña, las carreras o tus plantillas, vuelve a descargar los archivos y reemplázalos en el proyecto. No llevan datos de postulantes.</p>
      <ul className="pc-lista">{archivos.map(([n, t]) => <li key={n}><button type="button" className="adm-b" onClick={() => bajar(n, t)}>⬇ {n}</button> <small>{Math.round(t.length / 1000)} mil caracteres</small></li>)}</ul>
      {aviso && <p className="pc-aviso">{aviso}</p>}
    </details>
  );
}
