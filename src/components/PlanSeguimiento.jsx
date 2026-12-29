import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { planSeguimiento } from '../lib/masivoSeguimiento.js';
import { urgencia } from '../lib/seguimiento.js';
import { tramoVigente, fechaCorta } from '../lib/campana.js';

// Plan del día en Inicio (Eduardo, 29-12-2026: «tengo mala memoria y no me organizo bien»): qué filtros recorrer
// en masivo y en qué orden, de lo más cerca de matricular a lo más frío. Cada paso abre Postulantes con su masivo listo.
export default function PlanSeguimiento({ lista = [] }) {
  const plan = useMemo(() => planSeguimiento(lista.map((p) => ({ ...p, urg: urgencia(p) }))), [lista]);
  if (!plan.length) return null;
  const t = tramoVigente();
  const enlace = (x) => `/postulantes?${x.etapa ? `estado=${x.etapa}` : `agenda=${x.agenda}`}&masivo=1`;
  return (
    <section className="ps">
      <div className="ps-cab">
        <h2>Tu plan de seguimiento de hoy</h2>
        <p>Recorre estos filtros en orden: primero los más cerca de matricular.{t?.porcentaje ? ` La promoción de ${t.porcentaje}% vence el ${fechaCorta(t.hasta)}: úsala en cada mensaje.` : ''} Un cliente que ya contactaste en los últimos días se salta solo.</p>
      </div>
      <ol className="ps-lista">
        {plan.map((x, i) => (
          <li key={x.id}>
            <span className="ps-n">{i + 1}</span>
            <div><b>{x.titulo} <small>{x.n}</small></b><span>{x.motivo}</span></div>
            <Link className="btn pri" to={enlace(x)}>▶ Gestionar en masivo</Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
