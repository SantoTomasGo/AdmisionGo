import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

// Lámina en Inicio (Eduardo, 29-12-2026): avisa si hay WhatsApp Web atrasados en la cola de la extensión,
// para que no se queden sin atender (otros vendedores podrían tomar esos clientes).
const t9 = (t) => String(t || '').replace(/\D/g, '').slice(-9);
const hace = (ms) => {
  const h = Math.floor(ms / 3600000);
  if (h >= 48) return `${Math.floor(h / 24)} días`;
  if (h >= 1) return `${h} h`;
  return `${Math.max(1, Math.floor(ms / 60000))} min`;
};

export default function AvisoColaWsp() {
  const [cola, setCola] = useState(null);
  const [aviso, setAviso] = useState('');
  useEffect(() => {
    const oir = (e) => {
      if (e.source !== window || e.data?.fuente !== 'admision-st-ext') return;
      if (e.data.tipo === 'cola-wsp') setCola(e.data.cola || []);
      if (e.data.tipo === 'cola-wsp-respuesta') setAviso(e.data.ok ? 'Partió en el CRM: mira la cápsula. Cada uno queda tipificado.' : (e.data.error || 'La extensión no respondió.'));
    };
    window.addEventListener('message', oir);
    window.postMessage({ fuente: 'admision-st', tipo: 'cola-wsp-pedir' }, '*');
    return () => window.removeEventListener('message', oir);
  }, []);
  if (!cola?.length) return null;
  const ahora = Date.now();
  const fechas = cola.map((x) => Number(x.fecha) || 0).filter(Boolean);
  const viejo = fechas.length ? Math.min(...fechas) : 0;
  const atrasados = cola.filter((x) => x.fecha && ahora - x.fecha > 3600000).length;
  const enviar = () => {
    setAviso('Pidiendo al CRM que envíe…');
    window.postMessage({ fuente: 'admision-st', tipo: 'cola-wsp-enviar', telefono: '', telefonos: cola.map((x) => x.telefono) }, '*');
  };
  return (
    <section className="ms on aw" aria-label="WhatsApp Web atrasados">
      <div className="ms-cab">
        <div>
          <b>WhatsApp Web pendientes · {cola.length}</b>
          <span>{viejo ? `El más antiguo lleva ${hace(ahora - viejo)} en cola` : 'Quedaron en cola en el masivo'}{atrasados ? ` · ${atrasados} con más de 1 hora` : ''}. Envíalos para no perder a esos clientes.</span>
        </div>
        <div className="aw-botones">
          <Link className="btn" to="/actividad">Ver lista</Link>
          <button type="button" className="btn pri" onClick={enviar}>▶ Enviar todos ({cola.length})</button>
        </div>
      </div>
      <div className="ms-cuerpo">
        <small className="suave">{cola.slice(0, 8).map((x) => String(x.nombre || t9(x.telefono)).split(' ')[0]).join(', ')}{cola.length > 8 ? ` y ${cola.length - 8} más` : ''}. Necesitas la pestaña del CRM y WhatsApp Web abiertas.</small>
        {aviso && <span className="ms-estado">{aviso}</span>}
      </div>
    </section>
  );
}
