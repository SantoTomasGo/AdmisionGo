import { useEffect, useMemo, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { postulantes, plantillas as plApi, catalogo, interacciones } from '../lib/datos.js';
import { useApp, EstadoDato } from '../components/comunes.jsx';
import { renderizar, construirContexto, textoAHtml, paraWhatsApp } from '../lib/plantillas.js';
import { copiarTexto, copiarHtml } from '../lib/portapapeles.js';
import { telefonoWhatsApp } from '../lib/formato.js';
import { enviarWhatsApp } from '../lib/whatsapp.js';
import SelectorCarrera from '../components/SelectorCarrera.jsx';

const CATEGORIAS = { primer_contacto: 'Primer contacto', presentacion_carrera: 'Presentación de carrera', propuesta: 'Propuesta', cotizacion: 'Cotización', matricula: 'Matrícula', beneficios: 'Beneficios', consultas: 'Consultas', objeciones: 'Objeciones', seguimiento: 'Seguimiento', reactivacion: 'Reactivación', recordatorio: 'Recordatorio', cierre: 'Cierre' };

export default function Generador() {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const { perfil, carreras, avisar } = useApp();
  const [lista, setLista] = useState([]);
  const [tpls, setTpls] = useState([]);
  const [beneficios, setBeneficios] = useState([]);
  const [canal, setCanal] = useState(params.get('canal') ?? 'whatsapp');
  const [postId, setPostId] = useState(params.get('p') ?? '');
  const [carreraId, setCarreraId] = useState(params.get('c') ?? null);
  const [tplId, setTplId] = useState('');
  const [valores, setValores] = useState([]);
  const [asunto, setAsunto] = useState('');
  const [cuerpo, setCuerpo] = useState('');
  const [editado, setEditado] = useState(false);
  const [buscaP, setBuscaP] = useState('');

  useEffect(() => {
    postulantes.lista().then(setLista);
    plApi.lista().then(setTpls);
    catalogo.beneficios().then(setBeneficios).catch(() => {});
  }, []);

  const post = lista.find((x) => x.id === postId);
  useEffect(() => { if (post?.carrera_id && !params.get('c')) setCarreraId(post.carrera_id); }, [post?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const carrera = carreras.find((c) => c.id === carreraId) ?? null;
  useEffect(() => { if (carreraId) catalogo.valores(carreraId).then(setValores); else setValores([]); }, [carreraId]);

  const delCanal = tpls.filter((t) => t.canal === canal);
  useEffect(() => {
    const cat = params.get('cat');
    const pref = delCanal.find((t) => cat && t.categoria === cat) ?? delCanal.find((t) => t.favorita) ?? delCanal[0];
    if (pref && !delCanal.some((t) => t.id === tplId)) setTplId(pref.id);
  }, [canal, tpls.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const tpl = tpls.find((t) => t.id === tplId);

  const ctx = useMemo(() => construirContexto({ postulante: post ?? {}, carrera, valores, perfil: perfil ?? {}, beneficios }), [post, carrera, valores, perfil, beneficios]);

  // Regenera el texto al cambiar plantilla/postulante/carrera (si no se editó a mano).
  useEffect(() => {
    if (!tpl || editado) return;
    setAsunto(tpl.asunto ? renderizar(tpl.asunto, ctx) : '');
    setCuerpo(renderizar(tpl.cuerpo, ctx));
  }, [tpl, ctx, editado]);

  const faltantes = [...new Set([...(cuerpo + asunto).matchAll(/\[([a-záéíóúñ ]+)\]/gi)].map((m) => m[1]))];
  const wa = telefonoWhatsApp(post?.telefono);

  async function registrar(tipoEnvio) {
    if (!post) return;
    await interacciones.registrar({ postulante_id: post.id, canal, tipo: tpl?.categoria ?? 'mensaje', plantilla_id: tpl?.owner ? tpl.id : null, asunto: asunto || null, contenido: cuerpo });
    avisar(`Copiado y registrado en el historial (${tipoEnvio})`);
  }

  async function copiarOutlook() {
    let html;
    if (perfil?.firma_html && tpl?.cuerpo.includes('{{firma}}')) {
      const marca = '§§FIRMA§§';
      const t = editado ? cuerpo.replace(ctx.firma, marca) : renderizar(tpl.cuerpo, { ...ctx, firma: marca });
      html = textoAHtml(t).replace(new RegExp(`<p[^>]*>${marca}</p>|${marca}`), perfil.firma_html);
    } else html = textoAHtml(cuerpo);
    await copiarHtml(html, cuerpo);
    await registrar('Outlook');
  }

  const postsFiltrados = lista.filter((x) => !buscaP || `${x.nombre} ${x.rut ?? ''}`.toLowerCase().includes(buscaP.toLowerCase())).slice(0, 50);

  return (
    <div className="col">
      <h1>Comunicaciones</h1>
      <div className="grid g2" style={{ alignItems: 'start' }}>
        <div className="col">
          <div className="card col">
            <div className="chips">
              <button className={`chip ${canal === 'whatsapp' ? 'on' : ''}`} onClick={() => { setCanal('whatsapp'); setEditado(false); }}>WhatsApp</button>
              <button className={`chip ${canal === 'outlook' ? 'on' : ''}`} onClick={() => { setCanal('outlook'); setEditado(false); }}>Outlook</button>
            </div>
            <label>Postulante
              <input value={buscaP} onChange={(e) => setBuscaP(e.target.value)} placeholder="Filtrar por nombre o RUT" />
              <select value={postId} onChange={(e) => { setPostId(e.target.value); setEditado(false); }} size={Math.min(6, postsFiltrados.length + 1)}>
                <option value="">— Sin postulante (texto genérico) —</option>
                {postsFiltrados.map((x) => <option key={x.id} value={x.id}>{x.nombre}{x.carreras?.nombre ? ` · ${x.carreras.nombre}` : ''}</option>)}
              </select>
            </label>
            <label>Carrera<SelectorCarrera valor={carreraId} onCambio={(c) => { setCarreraId(c?.id ?? null); setEditado(false); }} /></label>
            {carrera && <div className="fila peq"><EstadoDato estado={carrera.estado} />{ctx.valor_usado ? <><span>Valores {ctx.valor_usado.anio}</span><EstadoDato estado={ctx.valor_usado.estado} /></> : <span className="badge bad">Sin valores registrados</span>}</div>}
          </div>
          <div className="card">
            <h3>Plantilla</h3>
            {Object.entries(CATEGORIAS).map(([cat, nombre]) => {
              const ts = delCanal.filter((t) => t.categoria === cat);
              if (!ts.length) return null;
              return <div key={cat} style={{ marginBottom: 6 }}><div className="suave peq">{nombre}</div><div className="chips">{ts.map((t) => <button key={t.id} className={`chip ${t.id === tplId ? 'on' : ''}`} onClick={() => { setTplId(t.id); setEditado(false); }}>{t.favorita ? '★ ' : ''}{t.nombre}{t.owner ? '' : ' (base)'}</button>)}</div></div>;
            })}
            {!delCanal.length && <div className="vacio">No hay plantillas para este canal.</div>}
          </div>
        </div>
        <div className="card col">
          <div className="fila entre"><h2>Resultado</h2>{editado && <button className="btn peq" onClick={() => setEditado(false)}>Regenerar desde plantilla</button>}</div>
          {canal === 'outlook' && <label>Asunto<input value={asunto} onChange={(e) => { setAsunto(e.target.value); setEditado(true); }} /></label>}
          <textarea className="editor" value={cuerpo} onChange={(e) => { setCuerpo(e.target.value); setEditado(true); }} />
          {faltantes.length > 0 && <div className="aviso">Completa antes de enviar: {faltantes.join(', ')}</div>}
          {ctx.valor_usado && ctx.valor_usado.estado !== 'verificado' && /\$/.test(cuerpo) && <div className="aviso">El mensaje incluye valores no verificados. Ya llevan su advertencia; confírmalos antes de comprometerlos.</div>}
          <div className="fila">
            {canal === 'whatsapp' ? <>
              <button className="btn pri" onClick={async () => { await copiarTexto(paraWhatsApp(cuerpo)); await registrar('WhatsApp'); }}>Copiar para WhatsApp</button>
              {wa && <button className="btn wsp" onClick={async () => { await registrar('WhatsApp'); avisar((await enviarWhatsApp(post.telefono, paraWhatsApp(cuerpo))).motivo); }}>Enviar a WhatsApp Web</button>}
            </> : <>
              <button className="btn pri" onClick={copiarOutlook}>Copiar correo con formato</button>
              <button className="btn" onClick={() => copiarTexto(asunto).then(() => avisar('Asunto copiado'))}>Copiar asunto</button>
              <button className="btn" onClick={() => copiarTexto(cuerpo).then(() => avisar('Cuerpo copiado'))}>Copiar cuerpo</button>
              {post?.email && <a className="btn" href={`mailto:${post.email}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(cuerpo)}`} onClick={() => registrar('Outlook')}>Abrir en Outlook</a>}
            </>}
            {post && <button className="btn" onClick={() => nav(`/propuesta?p=${post.id}${carreraId ? `&c=${carreraId}` : ''}`)}>Generar propuesta PDF</button>}
            <button className="btn" onClick={async () => { const nombre = prompt('Nombre de la nueva plantilla'); if (!nombre) return; await plApi.guardar({ canal, categoria: tpl?.categoria ?? 'consultas', nombre, asunto: tpl?.asunto ?? null, cuerpo: tpl?.cuerpo ?? cuerpo }); plApi.lista().then(setTpls); avisar('Plantilla guardada (con variables)'); }}>Guardar como plantilla</button>
          </div>
          <span className="suave peq">Al copiar, el mensaje queda registrado en el historial del postulante.</span>
        </div>
      </div>
    </div>
  );
}
