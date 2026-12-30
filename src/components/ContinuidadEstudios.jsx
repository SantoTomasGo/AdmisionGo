import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from './comunes.jsx';
import { copiarHtml, copiarTexto } from '../lib/portapapeles.js';
import { textoAHtmlRico } from '../lib/copiarCorreo.js';
import { tramoVigente, fechaCorta, enCampana } from '../lib/campana.js';
import { postulantes, interacciones } from '../lib/datos.js';
import { telefonoWhatsApp } from '../lib/formato.js';
import { enviarWhatsApp, hayExtension } from '../lib/whatsapp.js';
import { sinPlan, extraerDatos, necesitaExperiencia, aniosDesde, solicitudHtml, solicitudTexto, respuestaCliente, nombrePdfSolicitud, ANIOS_SIN_EXPERIENCIA } from '../lib/continuidad.js';
import { pdfSolicitudContinuidad } from '../lib/continuidadPdf.js';
import { VIAS, documentosTramite, faltantes, avance, carpetaCliente, mensajeFaltan, mensajeIniciado, notaCrm, promptIA } from '../lib/tramite.js';
import { carpetasDisponibles, carpetaDelCliente, nombreBase } from '../lib/carpetas.js';

// Trámite de matrícula (Eduardo, 30-12-2026). En Admisión sirve para un caso nuevo de continuidad; en la ficha del
// postulante muestra y guarda su avance (vía regular o continuidad). Todo queda en este navegador, en la ficha.
// 1) Pegas el texto del certificado/correos (o lo ordenas con ChatGPT/Claude usando el prompt) y se llenan los datos.
// 2) Marcas los documentos recibidos, guardas los archivos en su carpeta (RUT - Nombre) y le mandas lo que falta.
// 3) Continuidad: respuesta al cliente con formato y solicitud interna (correo con formato o PDF) para elevar.
// 4) «Registrar en CRM» deja la nota y el lead En Proceso; con todo listo, WhatsApp de «ya comenzamos tu trámite».
const VACIO = { nombre: '', rut: '', email: '', telefono: '' };
const TVACIO = { via: 'continuidad', carrera: '', tecnica: '', institucion: '', fechaTitulo: '', bimestre: '', recibidos: {} };
const ahoraIso = () => new Date().toISOString();

export default function ContinuidadEstudios({ postulante = null, alGuardar = null }) {
  const { perfil, carreras, avisar } = useApp();
  const [pegado, setPegado] = useState('');
  const [d, setD] = useState(VACIO);
  const [t, setT] = useState(TVACIO);
  const [pid, setPid] = useState(null);
  const [promo, setPromo] = useState(false);
  const [ok, setOk] = useState('');
  const [base, setBase] = useState('');
  const [crmEnvio, setCrmEnvio] = useState(false);
  const enFicha = !!postulante;

  useEffect(() => {
    if (!postulante) return;
    setPid(postulante.id);
    setD({ nombre: postulante.nombre || '', rut: postulante.rut || '', email: postulante.email || '', telefono: postulante.telefono || '' });
    setT({ ...TVACIO, via: 'regular', carrera: postulante.carreras?.nombre || '', ...(postulante.tramite || {}) });
  }, [postulante?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { nombreBase().then(setBase); }, []);

  const asesor = perfil?.nombre || '';
  const cont = t.via === 'continuidad';
  const opciones = useMemo(() => (carreras || []).filter((c) => (cont ? (c.continuidad_estudios || /P\/C|Plan (de )?Continuidad/i.test(c.nombre || '')) : !/P\/C|Plan (de )?Continuidad/i.test(c.nombre || '')) && (!c.modalidades || c.modalidades.includes('Online')))
    .map((c) => c.nombre).filter((v, i, a) => a.indexOf(v) === i).sort(), [carreras, cont]);
  const exp = cont && necesitaExperiencia(t.fechaTitulo);
  const anios = aniosDesde(t.fechaTitulo);
  const docs = documentosTramite(t);
  const falta = faltantes(t);
  const av = avance(t, postulante?.estado || '');
  const tv = tramoVigente();
  const hayPromo = !!tv && !!t.carrera && enCampana(sinPlan(t.carrera));
  const oferta = promo && hayPromo ? (tv.mensaje_cliente || `Hoy tenemos *${tv.porcentaje}% de descuento en el arancel* (hasta el ${fechaCorta(tv.hasta)}).`) : '';
  const datos = { ...d, ...t, asesor };
  const opts = { recibidos: t.recibidos || {} };
  const respuesta = cont ? respuestaCliente(datos, { ...opts, oferta }) : '';
  const listo = (k) => { setOk(k); setTimeout(() => setOk(''), 1800); };
  const cambiar = (k) => (e) => setD((x) => ({ ...x, [k]: e.target.value }));
  const cambiarT = (k) => (e) => setT((x) => ({ ...x, [k]: e.target.value }));
  const fono = telefonoWhatsApp(d.telefono);

  // Guarda en la ficha (la crea si no existe; si ya hay alguien con ese RUT, correo o teléfono, usa esa ficha).
  async function guardar(extra = {}, { silencioso = false } = {}) {
    const tr = { ...t, ...extra, actualizado: ahoraIso() };
    setT(tr);
    if (!d.nombre.trim() && !d.rut && !d.telefono && !d.email) { if (!silencioso) avisar?.('Completa al menos el nombre o el RUT para guardar en la ficha.'); return null; }
    let id = pid;
    let previo = null;
    if (!id) { const dup = await postulantes.buscarDuplicado({ rut: d.rut, email: d.email, telefono: d.telefono }); if (dup[0]) id = dup[0].id; }
    if (id) previo = await postulantes.uno(id).catch(() => null);
    const etapa = previo?.estado && !['nuevo', 'contactado', 'interesado', 'cotizado', ''].includes(previo.estado) ? previo.estado : 'documentacion';
    const fila = previo ? { ...previo } : { estado: 'documentacion' };
    delete fila.carreras;
    const g = await postulantes.guardar({ ...fila, nombre: d.nombre || fila.nombre, rut: d.rut || fila.rut || '', email: d.email || fila.email || '', telefono: d.telefono || fila.telefono || '', estado: etapa, tramite: tr });
    setPid(g.id);
    alGuardar?.(g);
    if (!silencioso) avisar?.(previo ? 'Guardado en su ficha.' : 'Creé su ficha en Postulantes y guardé el trámite.');
    return g;
  }
  const registrar = (asunto, contenido, id = pid) => id && interacciones.registrar({ postulante_id: id, canal: 'sistema', tipo: 'gestion', asunto, contenido }).catch(() => {});

  const leer = () => {
    const x = extraerDatos(pegado);
    if (!Object.keys(x).length) { avisar?.('No encontré datos en ese texto. Copia todo el texto del certificado (Ctrl+A y Ctrl+C en el PDF), o usa el botón de ChatGPT/Claude y pega aquí su respuesta.'); return; }
    setD((v) => ({ ...v, ...Object.fromEntries(['nombre', 'rut', 'email', 'telefono'].filter((k) => x[k]).map((k) => [k, x[k]])) }));
    setT((v) => {
      const n = { ...v };
      for (const k of ['tecnica', 'institucion', 'fechaTitulo']) if (x[k]) n[k] = x[k];
      if (x.tecnica) n.via = 'continuidad';
      if (x.carreraInteres && !n.carrera) { const q = x.carreraInteres.toLowerCase(); n.carrera = opciones.find((o) => o.toLowerCase().startsWith(q)) || ''; }
      n.recibidos = { ...(v.recibidos || {}), ...(x.recibidos || {}), ...(x.tecnica && !x.recibidos ? { titulo: true } : {}) };
      return n;
    });
  };
  const copiarPrompt = async () => { if (await copiarTexto(promptIA(pegado))) { listo('prompt'); avisar?.('Copiado. Pégalo en ChatGPT o Claude y trae su respuesta a este mismo cuadro.'); } };

  async function pdfBlob() { return pdfSolicitudContinuidad(datos, opts); }
  async function descargarPdf() {
    try {
      const blob = await pdfBlob();
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombrePdfSolicitud(datos); a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000); listo('pdf');
    } catch (e) { avisar?.(`No se pudo crear el PDF: ${e.message}`); }
  }
  async function carpeta(cambiarBase = false) {
    try {
      const archivos = cont && t.tecnica ? [{ nombre: nombrePdfSolicitud(datos), blob: await pdfBlob() }] : [];
      const ruta = await carpetaDelCliente(carpetaCliente(d), archivos, { cambiar: cambiarBase });
      setBase(await nombreBase());
      await guardar({ carpeta: ruta }, { silencioso: true });
      avisar?.(`Carpeta lista: ${ruta}${archivos.length ? ' (con la solicitud en PDF)' : ''}. Guarda ahí los documentos del cliente.`);
    } catch (e) { if (e?.name !== 'AbortError') avisar?.(`No pude crear la carpeta: ${e.message}`); }
  }
  async function marcarElevada() {
    const g = await guardar({ solicitud: ahoraIso() }, { silencioso: true });
    registrar('Continuidad: solicitud elevada', solicitudTexto(datos, opts), g?.id);
    avisar?.('Anotado: solicitud elevada. Ahora regístrala en el CRM para que el lead quede a tu nombre.');
  }
  async function crm() {
    if (!fono) return avisar?.('Falta un teléfono válido para encontrar el lead en el CRM.');
    if (!hayExtension()) return avisar?.('Necesitas la extensión de AdmisionGo para registrar en el CRM.');
    const g = await guardar({}, { silencioso: true });
    const nota = notaCrm(d, t);
    registrar('CRM: trámite registrado', nota, g?.id);
    setCrmEnvio(true);
    window.postMessage({ fuente: 'admision-st', tipo: 'crm-finalizar', telefono: d.telefono, nombre: d.nombre, estado: 'En Proceso', motivo: '', nota }, '*');
    avisar?.('Registrando en el CRM: la extensión busca el lead, deja la nota y lo deja En Proceso.');
  }
  useEffect(() => {
    const fn = (e) => {
      if (e.source !== window || e.data?.fuente !== 'admision-st-ext' || e.data.tipo !== 'crm-finalizar' || !crmEnvio) return;
      if (e.data.paso === 'enviado') { if (!e.data.ok) { setCrmEnvio(false); avisar?.(`No pude registrar en el CRM: ${e.data.motivo}`); } return; }
      setCrmEnvio(false);
      if (e.data.ok) { guardar({ crm: ahoraIso() }, { silencioso: true }); avisar?.(`Registrado en el CRM (En Proceso)${e.data.aviso ? `. Ojo: ${e.data.aviso}` : ''}.`); }
      else avisar?.(`El CRM no terminó: ${e.data.motivo}. Revísalo en el CRM.`);
    };
    addEventListener('message', fn);
    return () => removeEventListener('message', fn);
  }); // se vuelve a enganchar en cada render para leer el estado actual
  async function wsp(texto, asunto) {
    if (!fono) return avisar?.('Falta un teléfono válido para el WhatsApp. Complétalo en los datos.');
    const g = await guardar({}, { silencioso: true });
    const r = await enviarWhatsApp(d.telefono, texto);
    registrar(asunto, texto, g?.id);
    avisar?.(r?.motivo || 'Mensaje preparado en WhatsApp.');
  }
  const faltaParaElevar = [!d.nombre && 'nombre', !d.rut && 'RUT', !t.carrera && 'carrera de postulación', !t.tecnica && 'carrera técnica', !t.bimestre && 'bimestre de ingreso'].filter(Boolean);

  return (
    <section className={`${enFicha ? 'panel' : 'adm-s'} ce`} aria-label="Trámite de matrícula">
      <div className="adm-cab"><h2>{enFicha ? 'Trámite de matrícula' : 'Continuidad de estudios (técnico titulado)'}</h2></div>
      {!enFicha && <p className="rc-sub">Para quien ya tiene un título técnico de nivel superior: entra al plan de continuidad, parte en tercer año y la carrera queda en 2 años. Si se tituló hace {ANIOS_SIN_EXPERIENCIA} años o más, acredita 1 año de experiencia en el área con contrato o liquidaciones y certificado de AFP (no se pide certificado de la jefatura). El procedimiento completo está en la guía: busca «continuidad».</p>}

      <div className="ce-avance" aria-label="Avance del trámite">
        {av.pasos.map((p) => <span key={p.id} className={p.hecho ? 'hecho' : ''}>{p.hecho ? '✓ ' : ''}{p.t}</span>)}
      </div>

      <div className="ce-grid">
        <label className="adm-campo"><span>Vía de ingreso</span>
          <select value={t.via} onChange={cambiarT('via')}>{Object.entries(VIAS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        </label>
        <label className="adm-campo"><span>Carrera de postulación{cont ? ' (continuidad)' : ''}</span>
          <select value={t.carrera} onChange={cambiarT('carrera')}>
            <option value="">Elegir carrera…</option>
            {t.carrera && !opciones.includes(t.carrera) && <option value={t.carrera}>{t.carrera}</option>}
            {opciones.map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
      </div>

      <h3>1. Datos del cliente</h3>
      <label className="adm-campo crece"><span>Pega aquí el texto del certificado, de los correos o del WhatsApp (o la respuesta de ChatGPT/Claude)</span>
        <textarea rows={3} value={pegado} onChange={(e) => setPegado(e.target.value)} placeholder="Abre el PDF del certificado, Ctrl+A, Ctrl+C y pega aquí. Puedes pegar todo junto." />
      </label>
      <div className="rc-pie">
        <button type="button" className="btn pri" onClick={leer} disabled={!pegado.trim()} title={pegado.trim() ? '' : 'Primero pega el texto'}>Llenar datos con este texto</button>
        <button type="button" className="btn" onClick={copiarPrompt} disabled={!pegado.trim()} title={pegado.trim() ? 'Copia el texto con las instrucciones y el formato que AdmisionGo lee' : 'Primero pega el texto'}>{ok === 'prompt' ? '✓ Copiado' : 'Copiar con instrucciones para ChatGPT o Claude'}</button>
        <a className="btn peq" href="https://chatgpt.com/" target="_blank" rel="noreferrer">Abrir ChatGPT</a>
        <a className="btn peq" href="https://claude.ai/new" target="_blank" rel="noreferrer">Abrir Claude</a>
      </div>
      <div className="ce-grid">
        <label className="adm-campo"><span>Nombre</span><input value={d.nombre} onChange={cambiar('nombre')} /></label>
        <label className="adm-campo"><span>RUT</span><input value={d.rut} onChange={cambiar('rut')} placeholder="12.345.678-9" /></label>
        <label className="adm-campo"><span>Correo</span><input type="email" value={d.email} onChange={cambiar('email')} /></label>
        <label className="adm-campo"><span>Teléfono</span><input value={d.telefono} onChange={cambiar('telefono')} placeholder="569…" /></label>
        {cont && <>
          <label className="adm-campo crece"><span>Carrera técnica de la que se tituló</span><input value={t.tecnica} onChange={cambiarT('tecnica')} /></label>
          <label className="adm-campo"><span>Institución</span><input value={t.institucion} onChange={cambiarT('institucion')} /></label>
          <label className="adm-campo"><span>Fecha de titulación</span><input type="date" value={t.fechaTitulo} onChange={cambiarT('fechaTitulo')} /></label>
          <label className="adm-campo"><span>Bimestre de ingreso</span><input value={t.bimestre} onChange={cambiarT('bimestre')} placeholder="Ej.: B1-2027" /></label>
        </>}
      </div>
      {cont && anios != null && <p className={`ce-aviso ${exp ? 'alerta' : ''}`}>{exp ? `Se tituló hace ${anios} años: debe acreditar 1 año de experiencia en el área (contrato o liquidaciones y certificado de AFP).` : `Se tituló hace ${anios} año${anios === 1 ? '' : 's'}: no necesita acreditar experiencia.`}</p>}

      <h3>2. Documentos que ha enviado</h3>
      <div className="ce-docs">
        {docs.map((x) => <label key={x.id} className="ms-check"><input type="checkbox" checked={!!t.recibidos?.[x.id]} onChange={(e) => setT((v) => ({ ...v, recibidos: { ...(v.recibidos || {}), [x.id]: e.target.checked } }))} /> {x.cliente}</label>)}
      </div>
      <p className="rc-sub">Carpeta del cliente: <b>{base ? `${base}\\` : ''}{carpetaCliente(d)}</b>{t.carpeta ? ' · creada' : ''}</p>
      <div className="rc-pie">
        {carpetasDisponibles() && <button type="button" className="btn" onClick={() => carpeta(false)} disabled={!d.rut && !d.nombre} title={d.rut || d.nombre ? '' : 'Completa el RUT o el nombre'}>{t.carpeta ? 'Abrir/actualizar su carpeta' : 'Crear su carpeta'}{cont && t.tecnica ? ' (con la solicitud en PDF)' : ''}</button>}
        {carpetasDisponibles() && base && <button type="button" className="btn peq" onClick={() => carpeta(true)}>Cambiar carpeta base</button>}
        <button type="button" className="btn" onClick={async () => { if (await copiarTexto(carpetaCliente(d))) listo('carp'); }}>{ok === 'carp' ? '✓ Copiado' : 'Copiar nombre de carpeta'}</button>
      </div>
      {falta.length > 0
        ? <><p className="rc-sub">WhatsApp con lo que falta ({falta.length}):</p><pre className="rc-texto">{mensajeFaltan(d, t)}</pre>
          <div className="rc-pie"><button type="button" className="btn wsp" onClick={() => wsp(mensajeFaltan(d, t), 'WhatsApp: documentos que faltan')} disabled={!fono} title={fono ? '' : 'Falta un teléfono válido'}>Preparar en WhatsApp</button><button type="button" className="btn" onClick={async () => { if (await copiarTexto(mensajeFaltan(d, t))) listo('falt'); }}>{ok === 'falt' ? '✓ Copiado' : 'Copiar'}</button></div></>
        : <><p className="ce-aviso">Tiene todos los documentos. WhatsApp de «ya comenzamos tu trámite»:</p><pre className="rc-texto">{mensajeIniciado(d, t)}</pre>
          <div className="rc-pie"><button type="button" className="btn wsp" onClick={() => wsp(mensajeIniciado(d, t), 'WhatsApp: trámite iniciado')} disabled={!fono} title={fono ? '' : 'Falta un teléfono válido'}>Preparar en WhatsApp</button><button type="button" className="btn" onClick={async () => { if (await copiarTexto(mensajeIniciado(d, t))) listo('ini'); }}>{ok === 'ini' ? '✓ Copiado' : 'Copiar'}</button></div></>}

      {cont && <>
        <h3>3. Respuesta al cliente</h3>
        {hayPromo && <label className="ms-check"><input type="checkbox" checked={promo} onChange={(e) => setPromo(e.target.checked)} /> Incluir la promoción vigente</label>}
        <pre className="rc-texto">{respuesta}</pre>
        <div className="rc-pie">
          <button type="button" className="btn pri" onClick={async () => { if (await copiarHtml(textoAHtmlRico(respuesta), respuesta.replace(/\*/g, ''))) listo('correo'); }}>{ok === 'correo' ? '✓ Copiado' : 'Copiar para el correo (con formato)'}</button>
          <button type="button" className="btn wsp" onClick={() => wsp(respuesta, 'WhatsApp: respuesta de continuidad')} disabled={!fono} title={fono ? '' : 'Falta un teléfono válido'}>Preparar en WhatsApp</button>
          <button type="button" className="btn" onClick={async () => { if (await copiarTexto(respuesta)) listo('wsp'); }}>{ok === 'wsp' ? '✓ Copiado' : 'Copiar para WhatsApp'}</button>
        </div>

        <h3>4. Solicitud interna para elevar</h3>
        <p className="rc-sub"><b>Uso interno:</b> se envía al equipo de Admisión con los documentos adjuntos. Nunca al cliente.</p>
        <pre className="rc-texto">{solicitudTexto(datos, opts)}</pre>
        {faltaParaElevar.length > 0 && <p className="ce-aviso alerta">Falta completar: {faltaParaElevar.join(', ')}. Puedes copiarla igual, pero complétalo antes de enviarla.</p>}
        <div className="rc-pie">
          <button type="button" className="btn pri" onClick={async () => { if (await copiarHtml(solicitudHtml(datos, opts), solicitudTexto(datos, opts))) listo('sol'); }}>{ok === 'sol' ? '✓ Copiado' : 'Copiar solicitud (con formato)'}</button>
          <button type="button" className="btn pri" onClick={descargarPdf}>{ok === 'pdf' ? '✓ Descargado' : 'Descargar solicitud en PDF'}</button>
          <button type="button" className="btn" onClick={marcarElevada}>{t.solicitud ? '✓ Solicitud elevada' : 'Ya la envié: marcar como elevada'}</button>
          {t.solicitud && <label className="ms-check"><input type="checkbox" checked={!!t.aprobada} onChange={(e) => guardar({ aprobada: e.target.checked ? ahoraIso() : null }, { silencioso: true })} /> Continuidad aprobada</label>}
        </div>
      </>}

      <h3>{cont ? '5' : '3'}. CRM y ficha</h3>
      <p className="rc-sub">El CRM queda con la nota del trámite y el lead «En Proceso» a tu nombre, así no te lo quitan. Nota: «{notaCrm(d, t)}»</p>
      <div className="rc-pie">
        <button type="button" className="btn pri" onClick={crm} disabled={!fono || crmEnvio} title={fono ? '' : 'Falta un teléfono válido para encontrar el lead'}>{crmEnvio ? 'Registrando en CRM…' : t.crm ? '✓ Registrado · volver a registrar' : 'Registrar en CRM'}</button>
        <button type="button" className="btn" onClick={() => guardar()}>Guardar en la ficha</button>
        {pid && !enFicha && <Link className="btn peq" to={`/postulantes/${pid}`}>Ver su ficha</Link>}
        {!enFicha && <button type="button" className="btn sec" onClick={() => { setD(VACIO); setT(TVACIO); setPid(null); setPegado(''); setPromo(false); }}>Limpiar para otro cliente</button>}
      </div>
    </section>
  );
}
