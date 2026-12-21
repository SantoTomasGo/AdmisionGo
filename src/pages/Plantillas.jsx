import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { plantillas as api } from '../lib/datos.js';
import { useApp } from '../components/comunes.jsx';
import Icono from '../components/Icono.jsx';
import { TIPOS } from '../lib/mensajes.js';

const NOMBRE_TIPO = Object.fromEntries(TIPOS.map((t) => [t.id, t.nombre]));
// Muestra los datos automáticos como etiquetas legibles en vez de código.
const legible = (s) => String(s ?? '')
  .replace(/\{\{#(si|no) [\w.]+\}\}|\{\{\/(si|no)\}\}/g, '')
  .replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, k) => `«${k.replace(/_/g, ' ')}»`)
  .replace(/\n{3,}/g, '\n\n').trim();

export default function Plantillas() {
  const { plantillas, recargarPlantillas, avisar } = useApp();
  const nav = useNavigate();
  const [canal, setCanal] = useState('whatsapp');
  const [edit, setEdit] = useState(null);
  const lista = plantillas.filter((p) => p.canal === canal);

  async function guardar() {
    await api.guardar({ ...edit });
    setEdit(null); recargarPlantillas(); avisar('Mensaje guardado');
  }
  return (
    <div className="col">
      <div className="titulo-fila"><h1>Mensajes listos</h1></div>
      <p className="suave">Cada mensaje se completa solo con los datos del postulante, la carrera y tu firma. Elige uno y pulsa <b>Usar</b>.</p>
      <div className="canales">
        <button className={canal === 'whatsapp' ? 'on' : ''} onClick={() => setCanal('whatsapp')}><Icono n="whatsapp" /> WhatsApp</button>
        <button className={canal === 'outlook' ? 'on' : ''} onClick={() => setCanal('outlook')}><Icono n="correo" /> Correo Outlook</button>
      </div>
      <div className="mensajes-grid">
        {lista.map((p) => (
          <article key={p.id} className="mensaje">
            <header><b>{p.nombre}</b><span className="suave peq">{NOMBRE_TIPO[p.categoria] ?? ''}</span></header>
            {edit?.id === p.id ? <>
              {canal === 'outlook' && <input value={edit.asunto ?? ''} onChange={(e) => setEdit({ ...edit, asunto: e.target.value })} />}
              <textarea rows={12} value={edit.cuerpo} onChange={(e) => setEdit({ ...edit, cuerpo: e.target.value })} />
              <p className="suave peq">Lo que está entre llaves dobles se completa solo. No lo borres.</p>
              <div className="fila"><button className="btn pri" onClick={guardar}>Guardar</button><button className="btn" onClick={() => setEdit(null)}>Cancelar</button></div>
            </> : <>
              <pre>{legible(p.cuerpo)}</pre>
              <div className="fila">
                <button className="btn pri" onClick={() => nav(`/atender?tipo=${p.categoria}&canal=${canal}${p.categoria === 'remarketing' ? '&remarketing=1' : ''}`)}><Icono n="enviar" t={16} /> Usar</button>
                <button className="btn" onClick={() => setEdit({ ...p })}><Icono n="editar" t={16} /> Ajustar texto</button>
              </div>
            </>}
          </article>
        ))}
      </div>
    </div>
  );
}
