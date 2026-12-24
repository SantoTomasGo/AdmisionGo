import { useEffect, useState } from 'react';
import { SECCIONES, Cuerpo, buscar, fichaDe, matrizDe, seccion, sinNumero, useAcciones } from './GuiaAdmision.jsx';

// Columna derecha de Atender (Eduardo, 24-12-2026): datos esenciales de la carrera cargada para
// resolver dudas en el minuto, con pestañas tipo cápsula, scroll propio y lectura en voz alta.
// Todo sale de la guía (tupuedes.cl oficial + MÍMIR secundario); nada se inventa aquí.
const CLAVE = 'st-panel-guia';
const pesos = (n) => `$${Math.round(n).toLocaleString('es-CL')}`;

const PESTANAS = [
  ['carrera', 'Carrera'],
  ['requisitos', 'Requisitos'],
  ['beneficios', 'Beneficios'],
  ['modalidad', 'Modalidad'],
  ['respuestas', 'Respuestas'],
];

// Valores de la línea «Valores 2027 sin descuento (MÍMIR)» de la ficha.
function valoresDe(ficha) {
  const l = ficha?.lineas.find((x) => /Valores 2027/.test(x));
  if (!l) return null;
  const num = (re) => Number((l.match(re)?.[1] || '').replace(/\./g, '')) || 0;
  const v = { matricula: num(/matrícula \$([\d.]+)/), arancel: num(/arancel anual \$([\d.]+)/), cuotas: num(/(\d+) cuotas/) || 11 };
  return v.arancel ? v : null;
}

export default function PanelGuia({ carrera, campana }) {
  const [abierto, setAbierto] = useState(() => { try { const g = localStorage.getItem(CLAVE); return g ? g === '1' : window.innerWidth >= 1300; } catch { return window.innerWidth >= 1300; } });
  const [tab, setTab] = useState('carrera');
  const [q, setQ] = useState('');
  const { acciones, voz } = useAcciones();
  useEffect(() => { try { localStorage.setItem(CLAVE, abierto ? '1' : '0'); } catch { /* sin almacenamiento */ } }, [abierto]);
  useEffect(() => { voz.parar(); setQ(''); }, [carrera?.nombre]); // eslint-disable-line react-hooks/exhaustive-deps

  const ficha = fichaDe(carrera);
  const matriz = matrizDe(ficha ? sinNumero(ficha.t) : carrera?.nombre);
  const v = valoresDe(ficha);
  const esPC = /P\/C|continuidad/i.test(carrera?.nombre || '') || ficha?.lineas.some((l) => /Plan de Continuidad/.test(l));

  if (!abierto) return <button type="button" className="pg-abrir" onClick={() => setAbierto(true)} title="Mostrar datos de la carrera y requisitos">📘 Guía</button>;

  // Bloques a mostrar según la pestaña (o la búsqueda).
  const sec = (re) => seccion(re);
  const bloquesDe = (s) => (s ? [{ id: s.t, t: s.t, lineas: s.intro.filter((l) => !l.startsWith('|')) }, ...s.bloques.map((b) => ({ id: b.t, t: b.t, lineas: b.lineas }))].filter((b) => b.lineas.some((l) => l.trim())) : []);
  let bloques = [];
  const qn = q.trim();
  if (qn) {
    bloques = SECCIONES.flatMap(bloquesDe).map((b) => ({ ...b, p: buscar(qn, b.t, b.lineas) })).filter((b) => b.p > 0).sort((a, b) => b.p - a.p).slice(0, 12);
  } else if (tab === 'requisitos') {
    const vias = bloquesDe(sec(/Vías de ingreso/i));
    const pc = bloquesDe(sec(/Planes de Continuidad/i));
    bloques = esPC ? [...pc, ...vias] : [...vias, ...pc];
  } else if (tab === 'beneficios') bloques = bloquesDe(sec(/Matrícula, valores/i));
  else if (tab === 'modalidad') bloques = bloquesDe(sec(/Cómo es estudiar/i));
  else if (tab === 'respuestas') bloques = [...bloquesDe(sec(/Respuestas cortas/i)), ...bloquesDe(sec(/Lo esencial/i))];

  return (
    <aside className="pg" aria-label="Guía de admisión de la carrera">
      <div className="pg-cab">
        <b>Guía de Admisión</b>
        <button type="button" className="pg-x" onClick={() => { voz.parar(); setAbierto(false); }} title="Ocultar la guía">✕</button>
      </div>
      <input className="pg-buscar" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por tema (acepta faltas y *): extranjero, plata…" aria-label="Buscar en la guía" />
      {!qn && <nav className="pg-tabs" role="tablist">{PESTANAS.map(([id, t]) => <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => { voz.parar(); setTab(id); }}>{t}</button>)}</nav>}

      <div className="pg-cuerpo">
        {!qn && tab === 'carrera' && (!carrera
          ? <p className="pg-vacio">Elige una carrera en el paso de arriba y aquí verás su título, duración, valores, requisitos, campo laboral y certificaciones.</p>
          : !ficha
            ? <p className="pg-vacio">«{carrera.nombre}» no está entre las 38 carreras online de la guía. Revisa las pestañas Requisitos y Beneficios, o la ficha oficial.</p>
            : <>
              <div className="pg-bloque pg-ficha">
                <div className="adm-cab peq"><h3>{sinNumero(ficha.t)}</h3>{acciones('ficha', sinNumero(ficha.t), ficha.lineas, true)}</div>
                {v && <div className="pg-calc">
                  <div><span>Matrícula</span><b>{pesos(v.matricula)}</b></div>
                  <div><span>Arancel anual</span><b>{pesos(v.arancel)}</b></div>
                  <div><span>{v.cuotas} cuotas de</span><b>{pesos(v.arancel / v.cuotas)}</b></div>
                  {campana && <div className="camp"><span>Con campaña {campana.porcentaje}%</span><b>{pesos(v.arancel * (1 - campana.porcentaje / 100) / v.cuotas)}</b><small>arancel {pesos(v.arancel * (1 - campana.porcentaje / 100))} · {campana.condicion}</small></div>}
                  <small className="pg-fuente">Sin descuento, MÍMIR (secundaria). Para la propuesta usa el cotizador.</small>
                </div>}
                <Cuerpo lineas={ficha.lineas.filter((l) => !/Valores 2027/.test(l))} />
              </div>
              {matriz && <div className="pg-bloque"><h3>Convalidación y RAP (MÍMIR)</h3><Cuerpo lineas={matriz} /><p className="pg-fuente">«Sí» = figura en la matriz, no que esté aprobado: confirmar con la carrera.</p></div>}
            </>)}
        {bloques.map((b) => (
          <div key={b.id} className="pg-bloque">
            <div className="adm-cab peq"><h3>{sinNumero(b.t)}</h3>{acciones(b.id, sinNumero(b.t), b.lineas, true)}</div>
            <Cuerpo lineas={b.lineas} />
          </div>
        ))}
        {qn && !bloques.length && <p className="pg-vacio">Sin resultados para «{q}».</p>}
        <p className="pg-fuente">Fuente: tupuedes.cl (oficial) y MÍMIR (secundaria), consultados el 24-12-2026. Guía completa en <a href="#/admision">Admisión</a>.</p>
      </div>
    </aside>
  );
}
