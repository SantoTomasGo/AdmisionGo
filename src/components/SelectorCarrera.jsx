import { useState, useMemo } from 'react';
import { useApp } from './comunes.jsx';
import { normalizarTexto } from '../lib/formato.js';

// Selector con búsqueda instantánea sobre el catálogo (sin mezclar instituciones).
export default function SelectorCarrera({ valor, onCambio, institucion }) {
  const { carreras } = useApp();
  const actual = carreras.find((c) => c.id === valor);
  const [t, setT] = useState('');
  const [abierto, setAbierto] = useState(false);
  const opciones = useMemo(() => {
    const n = normalizarTexto(t);
    return carreras.filter((c) => (!institucion || c.institucion === institucion) && (!n || normalizarTexto(`${c.nombre} ${c.institucion} ${c.area ?? ''}`).includes(n))).slice(0, 40);
  }, [t, carreras, institucion]);

  return (
    <div style={{ position: 'relative' }}>
      <input
        value={abierto ? t : actual ? `${actual.nombre} · ${actual.institucion}` : ''}
        placeholder="Buscar carrera…"
        onFocus={() => { setAbierto(true); setT(''); }}
        onBlur={() => setTimeout(() => setAbierto(false), 150)}
        onChange={(e) => setT(e.target.value)}
      />
      {abierto && (
        <div className="card" style={{ position: 'absolute', zIndex: 20, left: 0, right: 0, maxHeight: 300, overflowY: 'auto', padding: 4 }}>
          {valor && <div className="chip" style={{ margin: 4 }} onMouseDown={() => onCambio(null)}>Quitar selección</div>}
          {opciones.map((c) => (
            <div key={c.id} style={{ padding: '6px 8px', cursor: 'pointer' }} onMouseDown={() => onCambio(c)}>
              <span className="badge">{c.institucion}</span> {c.nombre}
              {c.modalidades?.length > 0 && <span className="suave peq"> · {c.modalidades.join(', ')}</span>}
            </div>
          ))}
          {!opciones.length && <div className="suave peq" style={{ padding: 8 }}>Sin resultados</div>}
        </div>
      )}
    </div>
  );
}
