import { useMemo, useState } from 'react';
import { useApp } from './comunes.jsx';
import { copiarHtml, copiarTexto } from '../lib/portapapeles.js';
import { textoAHtmlRico } from '../lib/copiarCorreo.js';
import { tramoVigente, fechaCorta, enCampana } from '../lib/campana.js';
import { extraerDatos, documentosContinuidad, necesitaExperiencia, aniosDesde, solicitudHtml, solicitudTexto, respuestaCliente, nombrePdfSolicitud, ANIOS_SIN_EXPERIENCIA } from '../lib/continuidad.js';
import { pdfSolicitudContinuidad } from '../lib/continuidadPdf.js';

// Continuidad de estudios (Eduardo, 30-12-2026): pega el texto del certificado de título, se llenan los datos,
// marcas los documentos recibidos y sale (1) la respuesta al cliente con formato para pegar en el correo o en
// WhatsApp y (2) la solicitud interna para elevar, en correo con formato y en PDF. Todo queda en este navegador.
const VACIO = { nombre: '', rut: '', email: '', telefono: '', carrera: '', tecnica: '', institucion: '', fechaTitulo: '', bimestre: '' };

export default function ContinuidadEstudios() {
  const { perfil, carreras, avisar } = useApp();
  const [pegado, setPegado] = useState('');
  const [d, setD] = useState(VACIO);
  const [recibidos, setRecibidos] = useState({});
  const [promo, setPromo] = useState(false);
  const [ok, setOk] = useState('');
  const asesor = perfil?.nombre || '';
  const opciones = useMemo(() => (carreras || []).filter((c) => c.continuidad_estudios || /P\/C|continuidad/i.test(c.nombre || '')).map((c) => c.nombre).filter((v, i, a) => a.indexOf(v) === i).sort(), [carreras]);
  const exp = necesitaExperiencia(d.fechaTitulo);
  const anios = aniosDesde(d.fechaTitulo);
  const docs = documentosContinuidad({ experiencia: exp });
  const t = tramoVigente();
  const hayPromo = !!t && !!d.carrera && enCampana(d.carrera.replace(/\s*P\/C$/i, ''));
  const oferta = promo && hayPromo ? (t.mensaje_cliente || `Hoy tenemos *${t.porcentaje}% de descuento en el arancel* (hasta el ${fechaCorta(t.hasta)}).`) : '';
  const datos = { ...d, asesor };
  const respuesta = respuestaCliente(datos, { recibidos, oferta });
  const listo = (k) => { setOk(k); setTimeout(() => setOk(''), 1800); };
  const cambiar = (k) => (e) => setD((x) => ({ ...x, [k]: e.target.value }));
  const leer = () => {
    const x = extraerDatos(pegado);
    if (!Object.keys(x).length) { avisar?.('No encontré datos en ese texto. Copia todo el texto del certificado (Ctrl+A y Ctrl+C en el PDF) y vuelve a pegarlo.'); return; }
    setD((v) => ({ ...v, ...Object.fromEntries(Object.entries(x).filter(([, val]) => val)) }));
    if (x.tecnica) setRecibidos((r) => ({ ...r, titulo: true }));
  };
  const pdf = async () => {
    try {
      const blob = await pdfSolicitudContinuidad(datos, { recibidos });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombrePdfSolicitud(datos); a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000); listo('pdf');
    } catch (e) { avisar?.(`No se pudo crear el PDF: ${e.message}`); }
  };
  const faltaParaElevar = [!d.nombre && 'nombre', !d.rut && 'RUT', !d.carrera && 'carrera de postulación', !d.tecnica && 'carrera técnica', !d.bimestre && 'bimestre de ingreso'].filter(Boolean);

  return (
    <section className="adm-s ce" aria-label="Continuidad de estudios">
      <div className="adm-cab"><h2>Continuidad de estudios (técnico titulado)</h2></div>
      <p className="rc-sub">Para quien ya tiene un título técnico de nivel superior: entra al plan de continuidad, parte en tercer año y la carrera queda en 2 años. Si se tituló hace más de {ANIOS_SIN_EXPERIENCIA} años, acredita 1 año de experiencia en el área con contrato o liquidaciones y certificado de AFP (no se pide certificado de la jefatura).</p>

      <label className="adm-campo crece"><span>1. Pega aquí el texto del certificado de título o del correo del cliente</span>
        <textarea rows={3} value={pegado} onChange={(e) => setPegado(e.target.value)} placeholder="Abre el PDF del certificado, Ctrl+A, Ctrl+C y pega aquí." />
      </label>
      <div className="rc-pie"><button type="button" className="btn pri" onClick={leer} disabled={!pegado.trim()} title={pegado.trim() ? '' : 'Primero pega el texto del certificado'}>Llenar datos con este texto</button></div>

      <h3>2. Revisa los datos</h3>
      <div className="ce-grid">
        <label className="adm-campo"><span>Nombre del postulante</span><input value={d.nombre} onChange={cambiar('nombre')} /></label>
        <label className="adm-campo"><span>RUT</span><input value={d.rut} onChange={cambiar('rut')} placeholder="12.345.678-9" /></label>
        <label className="adm-campo"><span>Correo</span><input type="email" value={d.email} onChange={cambiar('email')} /></label>
        <label className="adm-campo"><span>Teléfono</span><input value={d.telefono} onChange={cambiar('telefono')} placeholder="569…" /></label>
        <label className="adm-campo"><span>Carrera de postulación (continuidad)</span>
          <select value={d.carrera} onChange={cambiar('carrera')}>
            <option value="">Elegir carrera…</option>
            {opciones.map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
        <label className="adm-campo"><span>Bimestre de ingreso</span><input value={d.bimestre} onChange={cambiar('bimestre')} placeholder="Ej.: B1-2027" /></label>
        <label className="adm-campo crece"><span>Carrera técnica de la que se tituló</span><input value={d.tecnica} onChange={cambiar('tecnica')} /></label>
        <label className="adm-campo"><span>Institución</span><input value={d.institucion} onChange={cambiar('institucion')} /></label>
        <label className="adm-campo"><span>Fecha de titulación</span><input type="date" value={d.fechaTitulo} onChange={cambiar('fechaTitulo')} /></label>
      </div>
      {anios != null && <p className={`ce-aviso ${exp ? 'alerta' : ''}`}>{exp ? `Se tituló hace ${anios} años: debe acreditar más de 1 año de experiencia en el área (contrato o liquidaciones y certificado de AFP).` : `Se tituló hace ${anios} año${anios === 1 ? '' : 's'}: no necesita acreditar experiencia.`}</p>}

      <h3>3. Documentos recibidos</h3>
      <div className="ce-docs">
        {docs.map((x) => <label key={x.id} className="ms-check"><input type="checkbox" checked={!!recibidos[x.id]} onChange={(e) => setRecibidos((r) => ({ ...r, [x.id]: e.target.checked }))} /> {x.cliente}</label>)}
      </div>

      <h3>4. Respuesta al cliente</h3>
      {hayPromo && <label className="ms-check"><input type="checkbox" checked={promo} onChange={(e) => setPromo(e.target.checked)} /> Incluir la promoción vigente</label>}
      <pre className="rc-texto">{respuesta}</pre>
      <div className="rc-pie">
        <button type="button" className="btn pri" onClick={async () => { if (await copiarHtml(textoAHtmlRico(respuesta), respuesta.replace(/\*/g, ''))) listo('correo'); }}>{ok === 'correo' ? '✓ Copiado' : 'Copiar para el correo (con formato)'}</button>
        <button type="button" className="btn wsp" onClick={async () => { if (await copiarTexto(respuesta)) listo('wsp'); }}>{ok === 'wsp' ? '✓ Copiado' : 'Copiar para WhatsApp'}</button>
      </div>

      <h3>5. Solicitud interna para elevar</h3>
      <p className="rc-sub"><b>Uso interno:</b> se envía al equipo de Admisión con los documentos adjuntos. Nunca al cliente.</p>
      <pre className="rc-texto">{solicitudTexto(datos, { recibidos })}</pre>
      {faltaParaElevar.length > 0 && <p className="ce-aviso alerta">Falta completar: {faltaParaElevar.join(', ')}. Puedes copiarla igual, pero complétalo antes de enviarla.</p>}
      <div className="rc-pie">
        <button type="button" className="btn" onClick={async () => { if (await copiarHtml(solicitudHtml(datos, { recibidos }), solicitudTexto(datos, { recibidos }))) listo('sol'); }}>{ok === 'sol' ? '✓ Copiado' : 'Copiar solicitud (con formato)'}</button>
        <button type="button" className="btn pri" onClick={pdf}>{ok === 'pdf' ? '✓ Descargado' : 'Descargar solicitud en PDF'}</button>
        <button type="button" className="btn sec" onClick={() => { setD(VACIO); setRecibidos({}); setPegado(''); setPromo(false); }}>Limpiar para otro cliente</button>
      </div>
    </section>
  );
}
