import { useMemo, useState } from 'react';
import { interacciones, propuestas } from '../lib/datos.js';
import { buscar } from './GuiaAdmision.jsx';
import { coincideTelefono, busquedaTelefono, fechaHora } from '../lib/formato.js';

// Buscador ultra sensible de Enviar (Eduardo, 29-12-2026): nombre con faltas o sin tildes, teléfono en cualquier
// formato, correo, RUT o carrera. Cada resultado muestra su historial de propuestas, cotizaciones y envíos, y se
// carga con un clic. Todo queda en este navegador (no se sube nada).
const CANAL = { whatsapp: 'WhatsApp', outlook: 'Correo', llamada: 'Llamada', nota: 'Nota', sistema: 'Registro' };
const soloRut = (s) => String(s ?? '').replace(/[^0-9kK]/g, '').toLowerCase();

export default function BuscadorEnviar({ lista = [], elegir, textoElegir = 'Cargar' }) {
  const [q, setQ] = useState('');
  const [abierto, setAbierto] = useState(null);
  const [hist, setHist] = useState({});
  const res = useMemo(() => {
    const t = q.trim();
    if (t.length < 2) return [];
    if (busquedaTelefono(t)) return lista.filter((p) => coincideTelefono(t, p.telefono, p.telefono2) || (soloRut(t).length > 6 && soloRut(p.rut).includes(soloRut(t)))).slice(0, 8);
    if (t.includes('@')) return lista.filter((p) => String(p.email ?? '').toLowerCase().includes(t.toLowerCase())).slice(0, 8);
    return lista.map((p) => ({ p, s: buscar(t, p.nombre, p.email, p.rut, p.carreras?.nombre, p.carrera_texto, p.observaciones) }))
      .filter((x) => x.s > 0).sort((a, b) => b.s - a.s).slice(0, 8).map((x) => x.p);
  }, [q, lista]);
  const verHist = async (p) => {
    if (abierto === p.id) return setAbierto(null);
    setAbierto(p.id);
    if (hist[p.id]) return;
    const [ints, props] = await Promise.all([interacciones.de(p.id).catch(() => []), propuestas.de(p.id).catch(() => [])]);
    const filas = [
      ...props.map((x) => ({ f: x.created_at, c: 'Propuesta', t: x.titulo || 'Propuesta guardada' })),
      ...ints.filter((i) => i.canal !== 'sistema').map((i) => ({ f: i.created_at, c: `${CANAL[i.canal] || i.canal}${/cotiza|propuesta/i.test(i.tipo || '') ? ' · cotización' : ''}`, t: i.asunto || String(i.contenido || '').split('\n')[0].slice(0, 90) })),
    ].sort((a, b) => String(b.f).localeCompare(String(a.f))).slice(0, 12);
    setHist((h) => ({ ...h, [p.id]: filas }));
  };
  return (
    <div className="be">
      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="🔎 Buscar cliente: nombre (con faltas), teléfono, correo, RUT o carrera" aria-label="Buscar cliente registrado" />
      {q.trim().length >= 2 && (
        <div className="be-res">
          {!res.length && <p className="be-vacio">Sin coincidencias en tus registros.</p>}
          {res.map((p) => (
            <div key={p.id} className="be-fila">
              <div className="be-cab">
                <button type="button" className="be-nom" onClick={() => verHist(p)} title="Ver historial"><b>{p.nombre}</b><span>{[p.carreras?.nombre, p.telefono, p.email].filter(Boolean).join(' · ')}</span></button>
                <button type="button" className="btn" onClick={() => verHist(p)}>{abierto === p.id ? 'Ocultar' : 'Historial'}</button>
                <button type="button" className="btn pri" onClick={() => { elegir(p); setQ(''); setAbierto(null); }}>{textoElegir}</button>
              </div>
              {abierto === p.id && (
                <ul className="be-hist">
                  {!hist[p.id] ? <li>Cargando…</li> : !hist[p.id].length ? <li>Sin propuestas ni envíos registrados.</li>
                    : hist[p.id].map((h, i) => <li key={i}><time>{fechaHora(h.f)}</time><span className="be-canal">{h.c}</span>{h.t}</li>)}
                </ul>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
