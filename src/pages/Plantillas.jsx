import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { plantillas as api } from '../lib/datos.js';
import { useApp } from '../components/comunes.jsx';
import Icono from '../components/Icono.jsx';
import PromoEditor from '../components/PromoEditor.jsx';
import { TIPOS, ordenarPlantillas } from '../lib/mensajes.js';

const NOMBRE_TIPO = Object.fromEntries(TIPOS.map((t) => [t.id, t.nombre]));
const legible = (s) => String(s ?? '')
  .replace(/\{\{#(si|no) [\w.]+\}\}|\{\{\/(si|no)\}\}/g, '')
  .replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, k) => `«${k.replace(/_/g, ' ')}»`)
  .replace(/\n{3,}/g, '\n\n').trim();

export default function Plantillas() {
  const { plantillas, recargarPlantillas, avisar } = useApp();
  const nav = useNavigate();
  const [canal, setCanal] = useState(() => localStorage.getItem('st-admision-mensajes-canal') || 'whatsapp');
  const [edit, setEdit] = useState(null);
  const [ultima, setUltima] = useState(() => {
    try { return JSON.parse(localStorage.getItem('st-admision-ultima-config') || 'null'); } catch { return null; }
  });
  const lista = plantillas.filter((p) => p.canal === canal).sort(ordenarPlantillas);
  const columnas = useMemo(() => ({
    troncal: lista.filter((p) => p.categoria !== 'remarketing'),
    remarketing: lista.filter((p) => p.categoria === 'remarketing'),
  }), [lista]);

  useEffect(() => { localStorage.setItem('st-admision-mensajes-canal', canal); }, [canal]);

  async function guardar() {
    await api.guardar({ ...edit });
    setEdit(null); recargarPlantillas(); avisar('Mensaje guardado');
  }

  function usar(p) {
    const memoria = { plantillaId: p.id, canal, categoria: p.categoria, nombre: p.nombre, fecha: new Date().toISOString() };
    localStorage.setItem('st-admision-ultima-config', JSON.stringify(memoria));
    setUltima(memoria);
    const qs = new URLSearchParams({ tipo: p.categoria, canal, plantilla: p.id });
    if (p.categoria === 'remarketing') qs.set('remarketing', '1');
    nav(`/atender?${qs.toString()}`);
  }

  const columna = (id, titulo, descripcion) => (
    <section className={`mensajes-columna mensajes-columna-${id}`}>
      <div className="mensajes-columna-cabecera">
        <div><h2>{titulo}</h2><p className="suave peq">{descripcion}</p></div>
        <span className="mensajes-contador">{columnas[id].length}</span>
      </div>
      <div className="mensajes-lista">
        {columnas[id].map((p) => (
          <article key={p.id} className={`mensaje ${ultima?.plantillaId === p.id ? 'mensaje-ultimo' : ''}`}>
            <header><b>{p.nombre}</b>{ultima?.plantillaId === p.id && <span className="mensaje-ultimo-tag">Último usado</span>}</header>
            {edit?.id === p.id ? <>
              {canal === 'outlook' && <input value={edit.asunto ?? ''} onChange={(e) => setEdit({ ...edit, asunto: e.target.value })} />}
              <textarea rows={8} value={edit.cuerpo} onChange={(e) => setEdit({ ...edit, cuerpo: e.target.value })} />
              <p className="suave peq">Lo que está entre llaves dobles se completa solo. No lo borres.</p>
              <div className="fila"><button className="btn pri" onClick={guardar}>Guardar</button><button className="btn" onClick={() => setEdit(null)}>Cancelar</button></div>
            </> : <>
              <pre>{legible(p.cuerpo)}</pre>
              <div className="fila">
                <button className="btn pri" onClick={() => usar(p)}><Icono n="enviar" t={16} /> Usar</button>
                <button className="btn" onClick={() => setEdit({ ...p })}><Icono n="editar" t={16} /> Ajustar</button>
              </div>
            </>}
          </article>
        ))}
      </div>
    </section>
  );

  return (
    <div className="col">
      <div className="titulo-fila"><h1>Mensajes listos</h1></div>
      <PromoEditor />
      <p className="suave">Todo queda visible por campaña. La última plantilla y configuración usada se conserva para el siguiente contacto.</p>
      <div className="canales">
        <button className={canal === 'whatsapp' ? 'on' : ''} onClick={() => setCanal('whatsapp')}><Icono n="whatsapp" /> WhatsApp</button>
        <button className={canal === 'outlook' ? 'on' : ''} onClick={() => setCanal('outlook')}><Icono n="correo" /> Correo Outlook</button>
      </div>
      <div className="mensajes-columnas">
        {columna('troncal', 'Troncal', 'Mensajes de admisión y orientación general')}
        {columna('remarketing', 'Remarketing', 'Campañas de retoma y seguimiento filtrado')}
      </div>
    </div>
  );
}
