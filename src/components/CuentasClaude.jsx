import { useState } from 'react';
import { useApp } from './comunes.jsx';
import { urlProyecto, guardarUrlProyecto, cuentasClaude, guardarCuentasClaude, esProyectoClaude, guiaConfigurarClaude, URL_GUIA_CLAUDE } from '../lib/proyectoClaude.js';
import { copiarTexto } from '../lib/portapapeles.js';

// Cuentas de Claude del ejecutivo (Eduardo, 29-12-2026): el proyecto principal y otras cuentas por si se acaban
// los mensajes o se usa Claude gratis. Todo queda en este navegador; no se sube al repositorio.
export default function CuentasClaude() {
  const { avisar } = useApp();
  const [principal, setPrincipal] = useState(urlProyecto);
  const [lista, setLista] = useState(() => { const l = cuentasClaude(); return l.length ? l : [{ nombre: '', url: '' }]; });
  const cambiar = (i, k) => (e) => setLista(lista.map((c, j) => (j === i ? { ...c, [k]: e.target.value } : c)));
  const guardar = () => {
    guardarUrlProyecto(principal);
    guardarCuentasClaude(lista);
    avisar('Cuentas de Claude guardadas. «Preguntar a Claude» te mostrará un botón por cada una.');
  };
  const bajarGuia = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([guiaConfigurarClaude], { type: 'text/markdown;charset=utf-8' }));
    a.download = 'configurar-claude-admisiongo.md'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  return (
    <section className="panel cc">
      <h2>Cuentas de Claude</h2>
      <p className="suave">«🤖 Preguntar a Claude» copia la consulta y abre una de estas cuentas. Si se acaban los mensajes de una, usa otra. Con Claude gratis (sin Proyectos) pon <b>https://claude.ai/new</b>: AdmisionGo pega también las instrucciones y los datos clave.</p>
      <label className="cc-fila">Proyecto principal<input type="url" value={principal} onChange={(e) => setPrincipal(e.target.value)} placeholder="https://claude.ai/project/…" /></label>
      <h3 className="mt">Cuentas alternativas</h3>
      {lista.map((c, i) => (
        <div className="cc-fila cc-alt" key={i}>
          <input value={c.nombre} onChange={cambiar(i, 'nombre')} placeholder="Nombre (ej.: Claude gratis, cuenta 2)" />
          <input type="url" value={c.url} onChange={cambiar(i, 'url')} placeholder="https://claude.ai/project/… o https://claude.ai/new" />
          <small>{c.url ? (esProyectoClaude(c.url) ? 'Proyecto' : 'Chat normal: se pegan instrucciones') : ''}</small>
          <button type="button" className="btn" onClick={() => setLista(lista.length > 1 ? lista.filter((_, j) => j !== i) : [{ nombre: '', url: '' }])} aria-label="Quitar esta cuenta">✕</button>
        </div>
      ))}
      <div className="fila">
        <button type="button" className="btn" onClick={() => setLista([...lista, { nombre: '', url: '' }])}>+ Agregar cuenta</button>
        <button type="button" className="btn pri" onClick={guardar}>Guardar</button>
        <button type="button" className="btn" onClick={bajarGuia}>⬇ Guía para configurar Claude (.md)</button>
        <button type="button" className="btn" onClick={async () => avisar(await copiarTexto(URL_GUIA_CLAUDE) ? 'Enlace de la guía copiado: pásaselo a tus compañeros.' : 'No se pudo copiar.')} title={URL_GUIA_CLAUDE}>🔗 Copiar enlace de la guía para compañeros</button>
      </div>
    </section>
  );
}
