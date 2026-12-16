import { useEffect, useState } from 'react';
import { plantillas as api } from '../lib/datos.js';
import { useApp, Campo } from '../components/comunes.jsx';
import { campos } from '../lib/plantillas.js';

const VARIABLES = ['primer_nombre', 'nombre', 'carrera', 'institucion_nombre', 'sede', 'jornada', 'modalidad', 'titulo', 'duracion', 'malla_url', 'ficha_carrera', 'ficha_carrera_corta', 'bloque_valores', 'bloque_valores_corto', 'matricula', 'arancel', 'aviso_valores', 'documentos_matricula', 'beneficios_resumen', 'objeciones', 'ejecutivo_nombre', 'ejecutivo_cargo', 'ejecutivo_telefono', 'firma'];
const CONDICIONES = ['trabaja', 'necesita_financiamiento', 'tiene_objeciones', 'es_ust', 'es_ip_cft', 'carrera_online', 'carrera_vespertina', 'valores_verificados', 'valores_disponibles'];

export default function Plantillas() {
  const { esEditor, avisar } = useApp();
  const [lista, setLista] = useState([]);
  const [sel, setSel] = useState(null);
  const [canal, setCanal] = useState('whatsapp');
  const cargar = () => api.lista().then(setLista);
  useEffect(() => { cargar(); }, []);

  const editable = sel && (sel.owner || esEditor || !sel.id);

  async function guardar() {
    try {
      const g = await api.guardar(sel);
      setSel(g); cargar(); avisar('Plantilla guardada');
    } catch (e) { avisar(e.message); }
  }

  function insertar(txt) {
    const ta = document.getElementById('cuerpo-tpl');
    const i = ta?.selectionStart ?? sel.cuerpo.length;
    setSel({ ...sel, cuerpo: sel.cuerpo.slice(0, i) + txt + sel.cuerpo.slice(i) });
  }

  return (
    <div className="col">
      <div className="fila entre"><h1>Plantillas</h1><button className="btn pri" onClick={() => setSel({ canal, categoria: 'consultas', nombre: 'Nueva plantilla', asunto: canal === 'outlook' ? '' : null, cuerpo: '', favorita: false })}>+ Nueva</button></div>
      <div className="grid g2" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,2fr)', alignItems: 'start' }}>
        <div className="card">
          <div className="chips" style={{ marginBottom: 8 }}>{['whatsapp', 'outlook'].map((c) => <button key={c} className={`chip ${canal === c ? 'on' : ''}`} onClick={() => setCanal(c)}>{c === 'whatsapp' ? 'WhatsApp' : 'Outlook'}</button>)}</div>
          {lista.filter((t) => t.canal === canal).map((t) => (
            <div key={t.id} className="fila entre" style={{ padding: '6px 4px', cursor: 'pointer', background: sel?.id === t.id ? '#f1f3f6' : undefined, borderRadius: 6 }} onClick={() => setSel(t)}>
              <span>{t.favorita ? '★ ' : ''}{t.nombre}</span><span className="suave peq">{t.categoria}{t.owner ? '' : ' · base'}</span>
            </div>
          ))}
        </div>
        {sel ? (
          <div className="card col">
            {!editable && <div className="aviso info">Plantilla base: puedes duplicarla para personalizarla.</div>}
            <div className="grid g3">
              <Campo label="Nombre"><input value={sel.nombre} disabled={!editable} onChange={(e) => setSel({ ...sel, nombre: e.target.value })} /></Campo>
              <Campo label="Categoría"><input value={sel.categoria} disabled={!editable} onChange={(e) => setSel({ ...sel, categoria: e.target.value })} /></Campo>
              <Campo label="Canal"><select value={sel.canal} disabled={!editable} onChange={(e) => setSel({ ...sel, canal: e.target.value })}><option value="whatsapp">WhatsApp</option><option value="outlook">Outlook</option></select></Campo>
            </div>
            {sel.canal === 'outlook' && <Campo label="Asunto"><input value={sel.asunto ?? ''} disabled={!editable} onChange={(e) => setSel({ ...sel, asunto: e.target.value })} /></Campo>}
            <textarea id="cuerpo-tpl" className="editor" value={sel.cuerpo} disabled={!editable} onChange={(e) => setSel({ ...sel, cuerpo: e.target.value })} />
            {editable && <>
              <div className="suave peq">Insertar variable:</div>
              <div className="chips">{VARIABLES.map((v) => <button key={v} className="chip" onClick={() => insertar(`{{${v}}}`)}>{v}</button>)}</div>
              <div className="suave peq">Bloque condicional (solo aparece si se cumple):</div>
              <div className="chips">{CONDICIONES.map((v) => <button key={v} className="chip" onClick={() => insertar(`{{#si ${v}}}\n…\n{{/si}}`)}>si {v}</button>)}</div>
            </>}
            <div className="suave peq">Variables usadas: {campos(sel.cuerpo + (sel.asunto ?? '')).join(', ') || '—'}</div>
            <div className="fila">
              {editable && <button className="btn pri" onClick={guardar}>Guardar</button>}
              {sel.id && <button className="btn" onClick={async () => { const { id, owner, created_at, updated_at, ...resto } = sel; const g = await api.guardar({ ...resto, nombre: `${sel.nombre} (mía)` }); setSel(g); cargar(); avisar('Duplicada'); }}>Duplicar</button>}
              {sel.id && sel.owner && <button className="btn" onClick={async () => { const g = await api.guardar({ id: sel.id, favorita: !sel.favorita }); setSel(g); cargar(); }}>{sel.favorita ? 'Quitar de favoritas' : 'Marcar favorita'}</button>}
              {sel.id && editable && <button className="btn peligro" onClick={async () => { if (confirm('¿Eliminar plantilla?')) { await api.borrar(sel.id); setSel(null); cargar(); } }}>Eliminar</button>}
            </div>
          </div>
        ) : <div className="card vacio">Selecciona una plantilla.</div>}
      </div>
    </div>
  );
}
