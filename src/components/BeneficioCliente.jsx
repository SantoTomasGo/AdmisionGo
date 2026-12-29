import { useState } from 'react';
import { BECODE, TIPOS_BENEFICIO, beneficioPorCodigo, compararConPromo, respuestaBeneficio } from '../lib/becode.js';
import { copiarTexto } from '../lib/portapapeles.js';

// Cotizador → «Beneficio del cliente» (Eduardo, 29-12-2026). Elige la beca, convenio o descuento que declara el
// cliente; muestra requisitos/documentos (solo para el ejecutivo), compara con la promoción vigente y arma la
// respuesta para WhatsApp. Si el beneficio conviene más que la promoción, se puede aplicar al cotizador.
export default function BeneficioCliente({ promo = 0, hasta = '', carrera = '', nombre = '', onAplicar }) {
  const [codigo, setCodigo] = useState('');
  const [copiado, setCopiado] = useState(false);
  const b = beneficioPorCodigo(codigo);
  const c = b ? compararConPromo(b, promo) : null;
  const copiar = async () => { if (await copiarTexto(respuestaBeneficio(b, { promo, hasta, carrera, nombre }))) { setCopiado(true); setTimeout(() => setCopiado(false), 1800); } };
  return (
    <div className="at-benef">
      <h4>Beneficio del cliente</h4>
      <select aria-label="Beneficio que declara el cliente" value={codigo} onChange={(e) => setCodigo(e.target.value)}>
        <option value="">¿Tiene convenio, beca o descuento?</option>
        {TIPOS_BENEFICIO.map((t) => <optgroup key={t} label={`${t}s`}>{BECODE.filter((x) => x.tipo === t).map((x) => <option key={x.codigo} value={x.codigo}>{x.nombre} · {x.porcentaje != null ? `${x.porcentaje}%` : 'variable'}</option>)}</optgroup>)}
      </select>
      {b && <>
        <p className={`at-benef-res ${c.gana ?? ''}`}>{c.motivo}</p>
        <details className="at-fuente"><summary>Requisitos y documentos (interno)</summary>
          <p><b>Aplica a:</b> {b.aplica_a} · {b.carreras} · Compatible: {b.compatible === true ? 'Sí' : b.compatible === false ? 'No' : 'Por confirmar'}</p>
          {b.requisitos.length > 0 && <><b>Requisitos</b><ul>{b.requisitos.map((r) => <li key={r}>{r}</li>)}</ul></>}
          {b.documentos.length > 0 && <><b>Documentos</b><ul>{b.documentos.map((r) => <li key={r}>{r}</li>)}</ul></>}
          {b.banner.length > 0 && <p><b>Banner:</b> {b.banner.join(' · ')}</p>}
          <p>Referencia secundaria (Manual Online 2025): confirma el porcentaje 2027 con Admisión antes de prometerlo. Al cliente nunca se le nombra la fuente ni el código.</p>
        </details>
        <div className="at-benef-acc">
          <button type="button" className="btn wsp" onClick={copiar}>{copiado ? '✓ Respuesta copiada' : '📋 Copiar respuesta para WhatsApp'}</button>
          {c.gana === 'beneficio' && c.aplica != null && onAplicar && <button type="button" className="btn" onClick={() => onAplicar(c.aplica)}>Aplicar {c.aplica}% al cotizador</button>}
        </div>
      </>}
    </div>
  );
}
