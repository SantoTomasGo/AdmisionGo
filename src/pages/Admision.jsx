import { useState } from 'react';
import RespuestasCliente from '../components/RespuestasCliente.jsx';
import ProyectoClaude from '../components/ProyectoClaude.jsx';
import ContinuidadEstudios from '../components/ContinuidadEstudios.jsx';
import { SECCIONES, CARRERAS, CalculoDescuento, Cuerpo, buscar, sinNumero, useAcciones, valoresDe } from '../components/GuiaAdmision.jsx';

// Guía de Admisión Sede Online 2027 (Eduardo, 24-12-2026): consulta rápida mientras se atiende a un cliente.
export default function Admision() {
  const [q, setQ] = useState('');
  const [carrera, setCarrera] = useState('');
  const { acciones } = useAcciones();

  const qn = q.trim();
  const coincide = (t, lineas) => !qn || buscar(qn, t, lineas) > 0;
  const ficha = CARRERAS.find((b) => b.t === carrera);
  const hayAlgo = SECCIONES.some((s) => coincide(s.t, s.intro) || s.bloques.some((b) => coincide(b.t, b.lineas)));

  return (
    <div className="adm">
      <h1>Admisión Sede Online 2027</h1>
      <p className="adm-intro">Todo lo que el cliente necesita saber de la Sede Online: cómo se estudia, vías de ingreso, requisitos, financiamiento y las 38 carreras online del IP y CFT. Escrito para copiar y pegar en WhatsApp.</p>

      <div className="adm-filtros">
        <label className="adm-campo">
          <span>Carrera del cliente</span>
          <select value={carrera} onChange={(e) => { setCarrera(e.target.value); setQ(''); }}>
            <option value="">Elegir carrera…</option>
            {CARRERAS.map((b) => <option key={b.t} value={b.t}>{sinNumero(b.t)}</option>)}
          </select>
        </label>
        <label className="adm-campo crece">
          <span>Buscar en la guía</span>
          <input type="search" value={q} onChange={(e) => { setQ(e.target.value); setCarrera(''); }} placeholder="Busca por tema, aunque tenga faltas: extranjero, plata, convalidar, sicopedagogia, cred*" />
        </label>
      </div>

      {!qn && <RespuestasCliente />}
      {!qn && <ContinuidadEstudios />}
      {!qn && <ProyectoClaude />}

      {ficha && (
        <section className="adm-s adm-ficha">
          <div className="adm-cab"><h2>{sinNumero(ficha.t)}</h2>{acciones('ficha', sinNumero(ficha.t), ficha.lineas, true)}</div>
          <CalculoDescuento ficha={ficha} />
          <Cuerpo lineas={ficha.lineas.filter((l) => !/Valores 2027/.test(l))} />
        </section>
      )}

      {!ficha && !qn && <nav className="adm-indice">{SECCIONES.map((s, i) => <a key={i} href={`#adm-${i}`} onClick={(e) => { e.preventDefault(); document.getElementById(`adm-${i}`)?.scrollIntoView({ behavior: 'smooth' }); }}>{s.t}</a>)}</nav>}

      {!ficha && SECCIONES.map((s, i) => {
        const introOk = coincide(s.t, s.intro);
        const bloques = qn ? s.bloques.filter((b) => introOk || coincide(b.t, b.lineas)) : s.bloques;
        if (qn && !introOk && !bloques.length) return null;
        const lineas = [...(introOk ? s.intro : []), ...bloques.flatMap((b) => [b.t, ...b.lineas])];
        return (
          <section key={i} id={`adm-${i}`} className="adm-s">
            <div className="adm-cab"><h2>{s.t}</h2>{acciones(`s${i}`, s.t, lineas)}</div>
            {introOk && <Cuerpo lineas={s.intro} />}
            {bloques.map((b) => (
              <div key={b.t} className="adm-bloque">
                <div className="adm-cab peq"><h3>{b.t}</h3>{acciones(`b${i}-${b.t}`, sinNumero(b.t), b.lineas, true)}</div>
                {valoresDe(b) && <CalculoDescuento ficha={b} />}
                <Cuerpo lineas={valoresDe(b) ? b.lineas.filter((l) => !/Valores 2027/.test(l)) : b.lineas} />
              </div>
            ))}
          </section>
        );
      })}
      {qn && !hayAlgo && <p className="adm-nota">No hay resultados para «{q}». Prueba con otra palabra.</p>}
    </div>
  );
}
