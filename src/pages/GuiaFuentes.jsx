import { useMemo, useState } from 'react';
import { useApp, EstadoDato } from '../components/comunes.jsx';
import { INSTITUCIONES, normalizarTexto } from '../lib/formato.js';

// Guía de fuentes originales: enlaza cada carrera a su ficha oficial, malla y perfil de egreso,
// y lista los documentos de origen (públicos e internos) de los que provienen los datos.
const FUENTES_GENERALES = [
  { grupo: 'Oficial público', nombre: 'Portal de Admisión (tupuedes.cl)', url: 'https://www.tupuedes.cl/', uso: 'Fichas de carrera, mallas, perfiles de egreso' },
  { grupo: 'Oficial público', nombre: 'Índice de carreras (sitemap)', url: 'https://www.tupuedes.cl/carrera-sitemap.xml', uso: 'Lista completa de fichas; base de la sincronización semanal' },
  { grupo: 'Oficial público', nombre: 'Carreras online', url: 'https://www.tupuedes.cl/carreras-y-sedes/carreras-online/', uso: 'Oferta Sede Online' },
  { grupo: 'Oficial público', nombre: 'Preguntas frecuentes', url: 'https://www.tupuedes.cl/preguntas-frecuentes/', uso: 'Requisitos, documentos, fechas 2027' },
  { grupo: 'Oficial público', nombre: 'Becas y beneficios', url: 'https://www.tupuedes.cl/becas-beneficios/', uso: 'Categorías de beneficios' },
  { grupo: 'Oficial público', nombre: 'Matrícula en línea', url: 'https://matriculaonline.santotomas.cl/', uso: 'Proceso de matrícula' },
  { grupo: 'Regulador', nombre: 'CNED – INDICES (bases de datos)', url: 'https://cned.cl/institucional/bases-de-datos/', uso: 'Matrícula y arancel informados por institución (año 2026)' },
  { grupo: 'Regulador', nombre: 'Beneficios estudiantiles (Mineduc)', url: 'https://portal.beneficiosestudiantiles.cl/', uso: 'Gratuidad, becas y créditos del Estado' },
  { grupo: 'Interno (solicitar a coordinación)', nombre: 'Aranceles 2027.xlsx', url: null, uso: 'Origen declarado por MÍMIR de los aranceles 2027. Al cargarlo, los valores pasan a “verificado oficial”.' },
  { grupo: 'Interno (solicitar a coordinación)', nombre: 'Cotizador_Resumido_Santo_Tomas_2027.xlsx', url: null, uso: 'Origen declarado por MÍMIR (cotización resumida)' },
  { grupo: 'Interno (solicitar a coordinación)', nombre: 'Tabla de campañas de diciembre (periodo 202732)', url: null, uso: 'Descuentos autorizados por carrera y periodo' },
  { grupo: 'Secundaria', nombre: 'MÍMIR (no oficial)', url: 'https://mimir-stol.victoracosta83.workers.dev/', uso: 'Mapa de referencia; sus valores quedan como fuente secundaria' },
];

export default function GuiaFuentes() {
  const { carreras } = useApp();
  const [t, setT] = useState('');
  const [inst, setInst] = useState('');
  const lista = useMemo(() => carreras.filter((c) => (!inst || c.institucion === inst) && (!t || normalizarTexto(c.nombre).includes(normalizarTexto(t)))), [carreras, t, inst]);
  const grupos = [...new Set(FUENTES_GENERALES.map((f) => f.grupo))];

  return (
    <div className="col">
      <h1>Guía de fuentes</h1>
      <p className="suave">Acceso directo a los documentos originales. Cada dato de la plataforma indica de cuál de estas fuentes proviene.</p>
      <div className="grid g2">
        {grupos.map((g) => (
          <div key={g} className="card">
            <h3>{g}</h3>
            <table><tbody>{FUENTES_GENERALES.filter((f) => f.grupo === g).map((f) => (
              <tr key={f.nombre}><td>{f.url ? <a href={f.url} target="_blank" rel="noreferrer">{f.nombre}</a> : <b>{f.nombre}</b>}<div className="suave peq">{f.uso}</div></td></tr>
            ))}</tbody></table>
          </div>
        ))}
      </div>
      <div className="card col">
        <h2>Documentos por carrera</h2>
        <div className="fila">
          <input style={{ maxWidth: 320 }} value={t} onChange={(e) => setT(e.target.value)} placeholder="Filtrar carrera" />
          <div className="chips">{Object.keys(INSTITUCIONES).map((k) => <button key={k} className={`chip ${inst === k ? 'on' : ''}`} onClick={() => setInst(inst === k ? '' : k)}>{k}</button>)}</div>
        </div>
        <div style={{ overflowX: 'auto' }}><table>
          <thead><tr><th>Inst.</th><th>Carrera</th><th>Ficha oficial</th><th>Malla</th><th>Perfil de egreso</th><th>Datos</th></tr></thead>
          <tbody>{lista.map((c) => (
            <tr key={c.id}>
              <td><span className="badge">{c.institucion}</span></td>
              <td>{c.nombre}</td>
              <td>{c.ficha_url ? <a href={c.ficha_url} target="_blank" rel="noreferrer">Abrir</a> : '—'}</td>
              <td>{c.malla_url ? <a href={c.malla_url} target="_blank" rel="noreferrer">PDF</a> : <span className="suave peq">tras sincronizar</span>}</td>
              <td>{c.perfil_egreso_url ? <a href={c.perfil_egreso_url} target="_blank" rel="noreferrer">PDF</a> : <span className="suave peq">—</span>}</td>
              <td><EstadoDato estado={c.estado} /></td>
            </tr>))}</tbody>
        </table></div>
      </div>
    </div>
  );
}
