import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { catalogo, postulantes, propuestas, interacciones, perfil as perfilApi } from '../lib/datos.js';
import { useApp, EstadoDato } from '../components/comunes.jsx';
import Icono from '../components/Icono.jsx';
import { TIPOS, generar } from '../lib/mensajes.js';
import { componerFicha, blobABase64, ESTILOS_FICHA } from '../lib/ficha.js';
import { calcular } from '../lib/propuesta.js';
import { elegirValor, avisoValor, duracionTexto } from '../lib/plantillas.js';
import { DESC } from '../lib/descuentos.js';
import { htmlCorreo, armarEml, abrirEnOutlook, nombreEml, logoPng } from '../lib/correo.js';

const BANNER_RUTAS = [
  '01-administracion-publica-ip-online.png',
  'propuesta-a-administracion-publica.png',
  'propuesta-b-administracion-publica.png',
  'propuesta-c-administracion-publica.png',
];
import { copiarHtml, copiarImagen, copiarTexto } from '../lib/portapapeles.js';
import { enviarWhatsApp, puedeCompartir, compartirEnCelular } from '../lib/whatsapp.js';
import { cargarMalla } from '../lib/malla.js';
import { normalizarTexto, pesos, telefonoWhatsApp, INSTITUCIONES } from '../lib/formato.js';
import { validarRut, normalizarRut } from '../lib/rut.js';
import { capitalizar, generoPostulante } from '../lib/nombres.js';

const NUEVO = { nombre: '', telefono: '', email: '', rut: '', genero: '', mes_interes: '' };
const normalizarCarrera = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const esOnline = (c) => {
  const datos = [c?.nombre, c?.titulo, ...(c?.modalidades ?? []), ...(c?.sedes ?? [])].join(' ');
  return /online|distancia|e learning|elearning/i.test(datos) && !/presencial/i.test(datos);
};
function encontrarCarrera(carreras, nombre, conValores = new Set()) {
  const buscada = normalizarCarrera(nombre);
  if (!buscada) return null;
  const candidatas = carreras.filter(esOnline);
  const exactas = candidatas.filter((c) => normalizarCarrera(c.nombre) === buscada);
  if (exactas.length) return exactas.sort((a, b) => Number(conValores.has(b.id)) - Number(conValores.has(a.id)))[0];
  const palabras = new Set(buscada.split(' ').filter((x) => x.length > 2));
  return candidatas
    .map((c) => {
      const nombreCarrera = normalizarCarrera(c.nombre);
      const coincidencias = nombreCarrera.split(' ').filter((x) => palabras.has(x)).length;
      const contiene = nombreCarrera.includes(buscada) || buscada.includes(nombreCarrera);
      return { carrera: c, puntaje: (contiene ? 100 : 0) + coincidencias, valores: conValores.has(c.id) ? 1 : 0 };
    })
    .filter((x) => x.puntaje > 0)
    .sort((a, b) => b.puntaje - a.puntaje || b.valores - a.valores || a.carrera.nombre.localeCompare(b.carrera.nombre, 'es'))[0]?.carrera ?? null;
}
const escHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// Vista previa con el formato que WhatsApp muestra (*negrita*, _cursiva_, ~tachado~).
const vistaWsp = (t) => escHtml(t).replace(/\*([^*\n]+)\*/g, '<b>$1</b>').replace(/(^|\s)_([^_\n]+)_/g, '$1<i>$2</i>').replace(/~([^~\n]+)~/g, '<s>$1</s>').replace(/(https?:\/\/\S+)/g, '<u>$1</u>');

export default function Atender() {
  const { carreras, perfil, setPerfil, plantillas, avisar } = useApp();
  const estilo = perfil?.estilo_ficha ?? 'B';
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [lista, setLista] = useState([]);
  const [post, setPost] = useState(null); // postulante existente
  const [cli, setCli] = useState(() => ({ ...NUEVO, ...Object.fromEntries(Object.keys(NUEVO).map((k) => [k, params.get(k) ?? ''])) }));
  const [buscaP, setBuscaP] = useState('');
  const [q, setQ] = useState(params.get('programa') ?? '');
  const [carreraId, setCarreraId] = useState(params.get('c'));
  const [valores, setValores] = useState([]);
  const [conValores, setConValores] = useState(new Set());
  const [canal, setCanal] = useState(params.get('canal') === 'outlook' ? 'outlook' : 'whatsapp');
  const [tipo, setTipo] = useState(() => {
    if (params.get('remarketing') === '1') return 'remarketing';
    const t = params.get('tipo') ?? 'propuesta';
    return t === 'cotizacion' ? 'propuesta' : t;
  });
  const [modo, setModo] = useState(() => params.get('remarketing') === '1' ? 'remarketing' : localStorage.getItem('st-admision-modo') || 'troncal');
  const [cond, setCond] = useState({ descArancel: '', descMatricula: '' });
  const [frase, setFrase] = useState(() => params.get('mensaje') ?? '');
  const [plantillaIdActiva, setPlantillaIdActiva] = useState(() => params.get('plantilla') || '');
  const [extra, setExtra] = useState({});
  const [editado, setEditado] = useState(null);
  const [listo, setListo] = useState(null);
  const [envio, setEnvio] = useState(null); // respuesta real de la extensión
  const celular = puedeCompartir();
  const [ficha, setFicha] = useState(null); // { blob, url } imagen de la carrera para WhatsApp

  useEffect(() => {
    postulantes.lista().then((l) => {
      setLista(l);
      const p = l.find((x) => x.id === params.get('p'));
      if (p) elegirPost(p);
    });
    catalogo.todosValores().then((v) => setConValores(new Set(v.map((x) => x.carrera_id))));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (carreraId) catalogo.valores(carreraId).then(setValores); else setValores([]); }, [carreraId]);
  useEffect(() => { setEditado(null); setListo(null); }, [carreraId, canal, tipo, cond, frase, cli, extra]);
  useEffect(() => { localStorage.setItem('st-admision-modo', modo); }, [modo]);
  useEffect(() => {
    const programa = params.get('programa');
    if (carreraId || !programa || !carreras.length) return;
    const encontrada = encontrarCarrera(carreras, programa, conValores);
    if (encontrada) { setCarreraId(encontrada.id); setQ(encontrada.nombre); }
  }, [carreras, carreraId, params, conValores]);
  useEffect(() => {
    // El mensaje lo construye la plantilla seleccionada; no inyectar una segunda copia.
    if (params.get('remarketing') !== '__legacy__') return;
    const nombre = String(perfil.nombre).trim();
    const primerNombre = String(cli.nombre || '').trim().split(/\s+/)[0] || 'Hola';
    const programa = params.get('programa') || 'la carrera que te interesaba';
    const periodo = params.get('mes_interes');
    setFrase(`Hola ${primerNombre} 👋 Soy ${nombre}, de Santo Tomás.\n\n${periodo ? `Te escribo porque en ${periodo} nos contaste que te interesaba estudiar ${programa}.` : `Hace un tiempo nos contaste que te interesaba estudiar ${programa}.`}\nQuisiera saber si aún mantienes interés en estudiar online.\n\n¿Alguien te alcanzó a contar sobre las becas y la continuidad de estudios?\n\nEstoy retomando tu consulta por ${programa} para saber si todavía necesitas orientación. Si ya no te interesa, no hay problema; solo cuéntame para dejarlo registrado.`);
  }, [perfil?.nombre, cli.nombre, params, frase]);
  useEffect(() => {
    if (params.get('mensaje') || params.get('remarketing') === '1') return;
    const clave = cli.telefono || cli.email;
    if (!clave || frase) return;
    try {
      const memoria = JSON.parse(localStorage.getItem(`st-admision-memoria-${clave}`) || 'null');
      if (memoria?.modo) setModo(memoria.modo);
      if (memoria?.tipo) setTipo(memoria.tipo);
      if (memoria?.frase) setFrase(memoria.frase);
    } catch {}
  }, [cli.telefono, cli.email]); // eslint-disable-line react-hooks/exhaustive-deps

  function mensajeRemarketing() {
    const cliente = String(cli.nombre || 'Hola').trim().split(/\s+/)[0];
    const ejecutivo = String(perfil?.nombre || 'tu ejecutivo de admisión').trim();
    const programa = carrera?.nombre || params.get('programa') || 'la carrera que te interesaba';
    const periodo = params.get('mes_interes');
    return `Hola ${cliente} 👋 Soy ${ejecutivo}, de Santo Tomás.\n\n${periodo ? `Te escribo porque en ${periodo} nos contaste que te interesaba estudiar ${programa}.` : `Hace un tiempo nos contaste que te interesaba estudiar ${programa}.`}\nQuisiera saber si aún mantienes interés en estudiar online.\n\n¿Alguien te alcanzó a contar sobre las becas y la continuidad de estudios?\n\nEstoy retomando tu consulta por ${programa} para saber si todavía necesitas orientación. Si ya no te interesa, no hay problema; solo cuéntame para dejarlo registrado.`;
  }
  function cambiarModo(nuevo) {
    setModo(nuevo);
    const categoria = nuevo === 'remarketing' ? 'remarketing' : 'primer_contacto';
    const siguiente = plantillas.find((p) => p.canal === canal && p.categoria === categoria);
    setTipo(categoria);
    setPlantillaIdActiva(siguiente?.id || '');
    setFrase('');
  }
  function elegirPlantilla(p) {
    setPlantillaIdActiva(p.id);
    setTipo(p.categoria);
    setModo(p.categoria === 'remarketing' ? 'remarketing' : 'troncal');
    setFrase('');
  }
  function guardarMemoria() {
    const clave = cli.telefono || cli.email;
    if (!clave) return;
    localStorage.setItem(`st-admision-memoria-${clave}`, JSON.stringify({ modo, tipo, frase, carrera: carrera?.nombre || '', fecha: new Date().toISOString() }));
  }

  // Ficha de la carrera (imagen base + logo + valores con descuento), compuesta en el momento.
  // Con trato femenino se usa la foto con una mujer, si la carrera la tiene.
  const generoFicha = cli.nombre.trim() ? (generoPostulante(cli) ?? 'n') : 'n';
  // Adjuntos elegidos por el ejecutivo, solo para este envío. La ficha queda marcada por defecto
  // al seleccionar una carrera, también en propuestas con valores; se puede quitar manualmente.
  const [conFicha, setConFicha] = useState(false);
  const [conMalla, setConMalla] = useState(true);
  useEffect(() => { setConFicha(Boolean(carreraId)); setConMalla(true); }, [tipo, canal, carreraId, post?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    let vivo = true;
    const car = carreras.find((c) => c.id === carreraId);
    if (!car || !conFicha) { setFicha(null); return undefined; }
    const v = elegirValor(valores, {});
    componerFicha({ carrera: car, valor: tipo === 'propuesta' ? v : null, condiciones: cond, estilo, genero: generoFicha })
      .then((blob) => { if (vivo) setFicha((prev) => { if (prev) URL.revokeObjectURL(prev.url); return { blob, url: URL.createObjectURL(blob) }; }); })
      .catch(() => { if (vivo) setFicha(null); });
    return () => { vivo = false; };
  }, [carreras, carreraId, tipo, cond, valores, estilo, generoFicha, conFicha]);
  // Malla curricular oficial (PDF): se adjunta siempre que la carrera la tenga.
  const [malla, setMalla] = useState(null);
  useEffect(() => { let vivo = true; setMalla(null); const car = carreras.find((c) => c.id === carreraId); if (car) cargarMalla(car).then((m) => { if (vivo) setMalla(m); }); return () => { vivo = false; }; }, [carreras, carreraId]);
  // Logo oficial en PNG para el correo (Outlook no muestra SVG).
  const [logo, setLogo] = useState(null);
  useEffect(() => { logoPng().then((blob) => setLogo({ blob, url: URL.createObjectURL(blob) })).catch(() => {}); }, []);
  const [banners, setBanners] = useState([]);
  useEffect(() => {
    let vivo = true;
    Promise.all(BANNER_RUTAS.map(async (nombre) => {
      const r = await fetch(`${import.meta.env.BASE_URL}banners/${nombre}`);
      if (!r.ok) throw new Error(`No se pudo cargar ${nombre}`);
      const blob = await r.blob();
      return { blob, url: URL.createObjectURL(blob) };
    })).then((items) => { if (vivo) setBanners(items); else items.forEach((x) => URL.revokeObjectURL(x.url)); }).catch(() => { if (vivo) setBanners([]); });
    return () => { vivo = false; };
  }, []);

  function elegirPost(p) {
    setPost(p);
    setCli({ nombre: p.nombre ?? '', telefono: p.telefono ?? '', email: p.email ?? '', rut: p.rut ?? '', genero: p.genero ?? '' });
    if (p.carrera_id) setCarreraId(p.carrera_id);
    setBuscaP('');
  }

  const carrera = carreras.find((c) => c.id === carreraId) ?? null;
  const valor = elegirValor(valores, {});
  const k = calcular(valor, cond);
  const tipoInfo = TIPOS.find((t) => t.id === tipo);
  const opciones = useMemo(() => {
    const n = normalizarTexto(q);
    return carreras.filter((c) => esOnline(c) && (!n || normalizarTexto(`${c.nombre} ${c.titulo ?? ''} ${c.institucion}`).includes(n)))
      .sort((a, b) => Number(conValores.has(b.id)) - Number(conValores.has(a.id)) || a.nombre.localeCompare(b.nombre, 'es')).slice(0, 60);
  }, [carreras, q, conValores]);
  const coinciden = buscaP.length > 1 ? lista.filter((p) => normalizarTexto(`${p.nombre} ${p.rut ?? ''} ${p.telefono ?? ''}`).includes(normalizarTexto(buscaP))).slice(0, 6) : [];

  const postulante = { ...(post ?? {}), ...cli };
  const plantillaMemoria = (() => {
    try { return JSON.parse(localStorage.getItem('st-admision-ultima-config') || 'null'); } catch { return null; }
  })();
  const plantillaId = plantillaIdActiva || (params.get('remarketing') === '1' && plantillaMemoria?.categoria === 'remarketing' ? plantillaMemoria.plantillaId : '');
  const mensajesCanal = useMemo(() => plantillas.filter((p) => p.canal === canal), [plantillas, canal]);
  const mensajesTroncal = mensajesCanal.filter((p) => p.categoria !== 'remarketing');
  const mensajesRemarketing = mensajesCanal.filter((p) => p.categoria === 'remarketing');
  const falta = !cli.nombre.trim() ? 'el nombre del postulante' : (tipoInfo?.necesitaCarrera && !carrera) ? 'la carrera' : null;
  // Las plantillas deben salir completas y limpias. La frase libre solo corresponde
  // a propuestas; en los mensajes categorizados nunca se antepone texto heredado.
  const gen = falta ? null : generar({ tipo, canal, postulante, carrera, valores, perfil, plantillas, condiciones: cond, mensaje: tipo === 'propuesta' ? frase : '', extra: { ...extra, plantilla_id: plantillaId } });
  const vacio = (v) => (Array.isArray(v) ? v.length === 0 : !String(v ?? '').trim());
  const pendientes = (gen?.pide ?? []).filter((x) => !x.opcional && vacio(x.valor));
  const bloqueo = pendientes.length && editado === null ? `Completa en el paso 3: ${pendientes.map((x) => x.label.toLowerCase()).join(', ')}.` : '';
  const texto = editado ?? gen?.texto ?? '';

  async function registrar(medio) {
    if (cli.rut && !validarRut(cli.rut)) { avisar('El RUT no es válido'); return null; }
    let p = post;
    if (!p) {
      const dup = await postulantes.buscarDuplicado({ rut: cli.rut, email: cli.email, telefono: cli.telefono });
      p = dup[0] ? await postulantes.uno(dup[0].id) : null;
    }
    const base = { nombre: capitalizar(cli.nombre), telefono: cli.telefono, email: cli.email, rut: cli.rut ? normalizarRut(cli.rut) : '', ...(cli.genero ? { genero: cli.genero } : {}) };
    if (carrera) Object.assign(base, { carrera_id: carrera.id, institucion: carrera.institucion, modalidad: carrera.modalidades?.[0] ?? '' });
    const avanza = tipo === 'propuesta' ? 'cotizado' : 'contactado';
    p = p
      ? await postulantes.guardar({ ...p, ...base, estado: ['nuevo', 'contactado'].includes(p.estado) || !p.estado ? avanza : p.estado })
      : await postulantes.guardar({ ...base, estado: avanza, origen: 'Plataforma' });
    if (tipo === 'propuesta' && carrera) {
      const item = { carrera, aviso: avisoValor(valor), valor: valor && k ? { ...valor, matricula: k.matriculaFinal, arancel_anual: k.arancelFinal } : valor,
        descuento: k && (k.da || k.dm) ? { arancel: k.da, matricula: k.dm, arancel_original: k.arancel, matricula_original: k.matricula } : null };
      await propuestas.guardar({ postulante_id: p.id, titulo: `Propuesta ${carrera.nombre}`, datos: { fecha: new Date().toISOString(), postulante: { nombre: p.nombre, rut: p.rut, email: p.email, telefono: p.telefono }, items: [item], beneficios: [], mensaje: frase, ejecutivo: { nombre: perfil.nombre, cargo: perfil.cargo, telefono: perfil.telefono, correo: perfil.correo, sede: perfil.sede } } });
    }
    await interacciones.registrar({ postulante_id: p.id, canal: medio, tipo, asunto: gen.asunto || tipoInfo?.nombre, contenido: texto });
    guardarMemoria();
    setPost(p);
    setListo({ post: p });
    postulantes.lista().then(setLista);
    return p;
  }

  async function enviarWsp() {
    if (celular) {
      const archivos = [conFicha && ficha && new File([ficha.blob], `${carrera.nombre}.png`, { type: 'image/png' }), conMalla && malla && new File([malla.blob], malla.nombre, { type: 'application/pdf' })];
      avisar((await compartirEnCelular(texto, archivos)).motivo);
      await registrar('whatsapp');
      return;
    }
    let fichaEnvio = ficha;
    if (conFicha && !fichaEnvio && carrera) {
      const blob = await componerFicha({ carrera, valor: tipo === 'propuesta' ? valor : null, condiciones: cond, estilo, genero: generoFicha }).catch(() => null);
      if (blob) fichaEnvio = { blob };
    }
    const imagen = conFicha && fichaEnvio ? { datos: await blobABase64(fichaEnvio.blob), tipo: 'image/png', nombre: `${carrera.nombre}.png` } : null;
    const documento = conMalla && malla ? { datos: await blobABase64(malla.blob), tipo: 'application/pdf', nombre: malla.nombre } : null;
    setEnvio({ ok: null, motivo: 'Abriendo el chat en tu WhatsApp…' });
    const r = await enviarWhatsApp(cli.telefono, texto, imagen, documento);
    setEnvio(r);
    avisar(r.motivo);
    await registrar('whatsapp');
  }
  async function copiar() {
    const ok = canal === 'outlook' ? await copiarHtml(editado ? textoComoHtml(editado) : gen.html, texto) : await copiarTexto(texto);
    if (!ok) return avisar('No se pudo copiar');
    await registrar(canal);
    avisar(canal === 'outlook' ? 'Correo copiado. En Outlook: Nuevo correo → Ctrl+V' : 'Mensaje copiado');
  }
  async function copiarFicha() {
    const ok = await copiarImagen(ficha?.blob);
    avisar(ok ? 'Ficha PNG copiada. Pégala con Ctrl+V en WhatsApp.' : 'No se pudo copiar la ficha PNG. Revisa el permiso del portapapeles.');
  }
  // Correo listo en Outlook: destinatario, asunto, logo, ficha y firma. El ejecutivo revisa y envía.
  // Estos cuatro banners son de la campaÃ±a de AdministraciÃ³n PÃºblica.
  // No deben aparecer automÃ¡ticamente en carreras distintas.
  const bannersDeCampana = /administraci[oÃ³]n p[uÃº]blica/i.test(carrera?.nombre ?? '') ? banners : [];
  const correoDatos = () => ({ cuerpo: editado !== null ? textoComoHtml(editado) : gen.html, firma: editado !== null ? '' : gen.firma, carrera: carrera?.nombre, institucion: INSTITUCIONES[carrera?.institucion], banners: bannersDeCampana.map((x) => x.url) });
  async function abrirOutlook() {
    const asunto = gen.asunto || tipoInfo?.nombre || 'Admisión Santo Tomás';
    const eml = await armarEml({ ...correoDatos(), para: cli.email?.trim(), asunto, texto, logoBlob: logo?.blob, fichaBlob: conFicha && ficha ? ficha.blob : null, bannerBlobs: bannersDeCampana.map((x) => x.blob), adjuntos: conMalla && malla ? [malla] : [] });
    const r = await abrirEnOutlook(eml, nombreEml(asunto));
    avisar(r.motivo);
    await registrar('outlook');
  }
  async function pdf() {
    const p = await registrar('sistema');
    if (!p) return;
    const [ultima] = await propuestas.de(p.id);
    if (ultima) nav(`/propuesta/${ultima.id}`);
  }
  async function proximo(dias) {
    const d = new Date(); d.setDate(d.getDate() + dias); d.setHours(10, 0, 0, 0);
    await postulantes.guardar({ ...listo.post, proximo_seguimiento: d.toISOString() });
    avisar(`Te lo recordaré en Inicio el ${d.toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' })}`);
    setListo(null);
  }

  return (
    <div className="atender">
      <div className="pasos">
        <section className="paso">
          <h2><span>1</span> Postulante</h2>
          {post ? (
            <div className="elegido"><b>{post.nombre}</b><button className="link" onClick={() => { setPost(null); setCli(NUEVO); }}>Cambiar</button></div>
          ) : (
            <div className="buscar-p">
              <input value={buscaP} onChange={(e) => setBuscaP(e.target.value)} placeholder="Buscar postulante ya registrado" />
              {coinciden.length > 0 && <div className="desplegable">{coinciden.map((p) => <button key={p.id} onClick={() => elegirPost(p)}><b>{p.nombre}</b><span>{p.carreras?.nombre ?? p.telefono ?? ''}</span></button>)}</div>}
              <div className="o">o escribe sus datos</div>
            </div>
          )}
          <input value={cli.nombre} onChange={(e) => setCli({ ...cli, nombre: e.target.value })} onBlur={() => setCli((c) => ({ ...c, nombre: capitalizar(c.nombre) }))} placeholder="Nombre y apellido" />
          {cli.nombre.trim() && <Trato valor={generoPostulante(cli) ?? 'n'} elegir={(g) => setCli({ ...cli, genero: g })} />}
          <div className="dos">
            <input value={cli.telefono} onChange={(e) => setCli({ ...cli, telefono: e.target.value })} placeholder="Teléfono (WhatsApp)" inputMode="tel" />
            <input value={cli.email} onChange={(e) => setCli({ ...cli, email: e.target.value })} placeholder="Correo" type="email" />
          </div>
        </section>

        <section className="paso">
          <h2><span>2</span> Carrera</h2>
          {carrera ? (
            <div className="elegido"><span className="badge">{carrera.institucion}</span><b>{carrera.nombre}</b><button className="link" onClick={() => setCarreraId(null)}>Cambiar</button></div>
          ) : <>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Escribe la carrera" />
            <div className="programas">
              {opciones.map((c) => (
                <button key={c.id} className="programa" onClick={() => setCarreraId(c.id)}>
                  <span className="badge">{c.institucion}</span>
                  <span className="p-nombre">{c.nombre}</span>
                  <span className="p-meta">{[duracionTexto(c), c.modalidades?.join(', ')].filter(Boolean).join(' · ')}{conValores.has(c.id) ? ' · con valores' : ''}</span>
                </button>
              ))}
            </div>
          </>}
        </section>

        <section className="paso">
          <h2><span>3</span> ¿Qué quieres enviar?</h2>
          <div className="modos-mensaje">
            <span className="suave">Modo de trabajo</span>
            <div className="chips">
              <button className={`chip ${modo === 'remarketing' ? 'on' : ''}`} onClick={() => cambiarModo('remarketing')}>Remarketing</button>
              <button className={`chip ${modo === 'troncal' ? 'on' : ''}`} onClick={() => cambiarModo('troncal')}>Troncal</button>
            </div>
            <p className="suave peq">{modo === 'remarketing' ? 'Reactivación con memoria de carrera, contacto e historial.' : 'Mensajes generales de admisión, orientación y propuestas.'}</p>
          </div>
          <div className="canales">
            <button className={canal === 'whatsapp' ? 'on' : ''} onClick={() => setCanal('whatsapp')}><Icono n="whatsapp" /> WhatsApp</button>
            <button className={canal === 'outlook' ? 'on' : ''} onClick={() => setCanal('outlook')}><Icono n="correo" /> Correo Outlook</button>
          </div>
          <div className="mensajes-atender-columnas">
            <div className="mensajes-atender-col mensajes-atender-troncal">
              <div className="mensajes-atender-cab"><b>Troncal</b><span>{mensajesTroncal.length}</span></div>
              <div className="mensajes-atender-lista">
                {mensajesTroncal.map((p) => <button key={p.id} type="button" className={`mensaje-opcion ${plantillaId === p.id ? 'on' : ''}`} onClick={() => elegirPlantilla(p)}>{p.nombre}</button>)}
              </div>
            </div>
            <div className="mensajes-atender-col mensajes-atender-remarketing">
              <div className="mensajes-atender-cab"><b>Remarketing</b><span>{mensajesRemarketing.length}</span></div>
              <div className="mensajes-atender-lista">
                {mensajesRemarketing.map((p) => <button key={p.id} type="button" className={`mensaje-opcion ${plantillaId === p.id ? 'on' : ''}`} onClick={() => elegirPlantilla(p)}>{p.nombre}</button>)}
              </div>
            </div>
          </div>
          {tipo === 'propuesta' && valor && (DESC.aplica(valor) ? (
            <div className="descuentos">
              <span>Campaña de arancel</span>
              <div className="chips">{DESC.campana_arancel.map((n) => <button key={n} className={`chip ${Number(cond.descArancel || 0) === n ? 'on' : ''}`} onClick={() => setCond({ ...cond, descArancel: n ? String(n) : '' })}>{n ? `${n}%` : 'Sin descuento'}</button>)}</div>
              <label className="check"><input type="checkbox" checked={Number(cond.descMatricula) === DESC.matricula_contado.porcentaje} onChange={(e) => setCond({ ...cond, descMatricula: e.target.checked ? String(DESC.matricula_contado.porcentaje) : '' })} /> {DESC.matricula_contado.nombre}</label>
              <p className="suave peq">Opciones del cotizador MÍMIR (fuente secundaria, campaña de diciembre, periodo 202732). {DESC.condiciones}</p>
            </div>
          ) : (
            <div className="dos">
              <label>Descuento en arancel (%)<input type="number" min="0" max="100" value={cond.descArancel} onChange={(e) => setCond({ ...cond, descArancel: e.target.value })} placeholder="0" /></label>
              <label>Descuento en matrícula (%)<input type="number" min="0" max="100" value={cond.descMatricula} onChange={(e) => setCond({ ...cond, descMatricula: e.target.value })} placeholder="0" /></label>
            </div>
          ))}
          {(gen?.pide ?? []).map((x) => (
            <div key={x.id} className="pregunta">
              <span>{x.label}</span>
              {x.opciones ? (
                <div className="opciones">{x.opciones.map((o) => {
                  const sel = Array.isArray(x.valor) ? x.valor : [];
                  return <label key={o} className="opcion"><input type="checkbox" checked={sel.includes(o)} onChange={(e) => setExtra({ ...extra, [x.id]: e.target.checked ? [...sel, o] : sel.filter((d) => d !== o) })} /> {o}</label>;
                })}</div>
              ) : x.largo
                ? <textarea rows={3} value={x.valor} onChange={(e) => setExtra({ ...extra, [x.id]: e.target.value })} placeholder={x.ejemplo} />
                : <input value={x.valor} onChange={(e) => setExtra({ ...extra, [x.id]: e.target.value })} placeholder={x.ejemplo} />}
            </div>
          ))}
        </section>
      </div>

      <section className="revisar">
        <h2><span>4</span> Revisa y envía</h2>
        {carrera && (
          <div className="adjuntos adjuntos-fijos">
            <label className="check"><input type="checkbox" checked={conFicha} onChange={(e) => setConFicha(e.target.checked)} /> Incluir ficha gráfica</label>
            <label className="check"><input type="checkbox" checked={conMalla && Boolean(malla)} disabled={!malla} onChange={(e) => setConMalla(e.target.checked)} /> Adjuntar malla PDF{malla ? ` (${malla.nombre})` : ' · esta carrera aún no tiene la malla oficial copiada'}</label>
          </div>
        )}
        {falta ? <div className="espera"><Icono n="flecha" t={28} /><p>Falta {falta}.</p></div> : <>
          {tipo === 'propuesta' && carrera && (
            <div className="totales">
              <div><span>Matrícula</span><b>{k?.matricula != null ? pesos(k.matriculaFinal) : 'Por confirmar'}</b></div>
              <div><span>Arancel anual</span><b>{k?.arancel != null ? pesos(k.arancelFinal) : 'Por confirmar'}</b></div>
              <div className="dest"><span>Mensualidad</span><b>{k?.cuota ? `${pesos(k.cuota)} x ${k.cuotas}` : 'Por confirmar'}</b></div>
              {valor && <EstadoDato estado={valor.estado} />}
            </div>
          )}
          {canal === 'outlook' && gen.asunto && <div className="asunto"><span>Asunto</span><b>{gen.asunto}</b><button className="btn peq" onClick={() => copiarTexto(gen.asunto).then(() => avisar('Asunto copiado'))}><Icono n="copiar" t={14} /> Copiar asunto</button></div>}
          {editado !== null
            ? <textarea className="editor" value={editado} onChange={(e) => setEditado(e.target.value)} />
            : canal === 'whatsapp'
              ? <div className="wsp-fondo">{ficha && <div className="estilos-ficha"><span>Estilo de la ficha:</span>{ESTILOS_FICHA.map(([id, t]) => <button key={id} type="button" className={`chip ${estilo === id ? 'on' : ''}`} onClick={async () => setPerfil(await perfilApi.guardar({ estilo_ficha: id }))}>{t}</button>)}</div>}{ficha && <img className="ficha-img" src={ficha.url} alt={`Ficha de ${carrera?.nombre ?? 'la carrera'}`} />}<div className="burbuja" dangerouslySetInnerHTML={{ __html: vistaWsp(texto) }} /></div>
              : <div className="correo-vista">{ficha && <div className="estilos-ficha"><span>Estilo de la ficha:</span>{ESTILOS_FICHA.map(([id, t]) => <button key={id} type="button" className={`chip ${estilo === id ? 'on' : ''}`} onClick={async () => setPerfil(await perfilApi.guardar({ estilo_ficha: id }))}>{t}</button>)}</div>}
                  <div className="para"><span>Para</span><b>{cli.email?.trim() || 'Sin correo: agrégalo en el paso 1 o escríbelo en Outlook'}</b></div>
                  <iframe title="Vista previa del correo" className="correo-marco" srcDoc={htmlCorreo({ ...correoDatos(), logo: logo?.url, ficha: conFicha ? ficha?.url : null, malla: conMalla && Boolean(malla) })} onLoad={(e) => { const d = e.target.contentDocument; if (d) e.target.style.height = `${d.documentElement.scrollHeight + 4}px`; }} /></div>}
          <div className="acciones">
            {canal === 'whatsapp' ? <>
              <button className="btn wsp grande" disabled={(!celular && !telefonoWhatsApp(cli.telefono)) || Boolean(bloqueo)} onClick={enviarWsp} title={celular || telefonoWhatsApp(cli.telefono) ? '' : 'Agrega el teléfono en el paso 1'}><Icono n="whatsapp" /> {celular ? 'Compartir en WhatsApp' : 'Enviar por WhatsApp'}</button>
              <button className="btn" disabled={Boolean(bloqueo)} onClick={copiar}><Icono n="copiar" t={16} /> Copiar mensaje</button>
              {ficha && <button className="btn" disabled={Boolean(bloqueo)} onClick={copiarFicha}><Icono n="copiar" t={16} /> Copiar ficha PNG</button>}
              {ficha && <a className="btn" href={ficha.url} download={`${carrera.nombre}.png`}><Icono n="documento" t={16} /> Descargar ficha</a>}
            </> : <>
              <button className="btn pri grande" disabled={Boolean(bloqueo)} onClick={abrirOutlook}><Icono n="correo" /> Abrir en Outlook</button>
              <button className="btn" disabled={Boolean(bloqueo)} onClick={copiar}><Icono n="copiar" t={16} /> Copiar correo</button>
            </>}
            {tipo === 'propuesta' && carrera && <button className="btn" onClick={pdf}><Icono n="documento" t={16} /> Propuesta en PDF</button>}
            {editado === null ? <button className="btn" onClick={() => setEditado(texto)}><Icono n="editar" t={16} /> Editar texto</button> : <button className="btn" onClick={() => setEditado(null)}>Volver al texto original</button>}
          </div>
          {bloqueo && <p className="nota-p">{bloqueo}</p>}
          {canal === 'whatsapp' && !telefonoWhatsApp(cli.telefono) && <p className="nota-p">Para enviar por WhatsApp agrega el teléfono en el paso 1.</p>}
          {envio && canal === 'whatsapp' && <p className={`envio-wsp ${envio.ok === false ? 'error' : envio.ok ? 'ok' : ''}`}>{envio.ok === false ? 'WhatsApp: ' : ''}{envio.motivo}</p>}
          {listo && (
            <div className="hecho">
              <Icono n="check" /> <span>Guardado en el historial de <Link to={`/postulantes/${listo.post.id}`}>{listo.post.nombre}</Link>. ¿Cuándo lo vuelves a contactar?</span>
              <div className="fila">{[['Mañana', 1], ['En 3 días', 3], ['En una semana', 7]].map(([t, d]) => <button key={d} className="btn peq" onClick={() => proximo(d)}>{t}</button>)}</div>
            </div>
          )}
        </>}
      </section>
    </div>
  );
}

function textoComoHtml(t) {
  return `<div style="font-family:Arial,sans-serif;font-size:10.5pt;color:#222">${escHtml(t).split(/\n{2,}/).map((b) => `<p style="margin:0 0 10px">${b.replace(/\n/g, '<br>')}</p>`).join('')}</div>`;
}

// Trato del mensaje (bienvenido/bienvenida…). Se deduce del nombre; el ejecutivo lo corrige con un clic.
export function Trato({ valor, elegir }) {
  return (
    <div className="trato"><span>Trato:</span>
      {[['m', 'Masculino'], ['f', 'Femenino'], ['n', 'Neutro']].map(([g, t]) => <button key={g} type="button" className={`chip ${valor === g ? 'on' : ''}`} onClick={() => elegir(g)}>{t}</button>)}
    </div>
  );
}
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { catalogo, postulantes, propuestas, interacciones, perfil as perfilApi } from '../lib/datos.js';
import { useApp, EstadoDato } from '../components/comunes.jsx';
import Icono from '../components/Icono.jsx';
import { TIPOS, generar } from '../lib/mensajes.js';
import { componerFicha, blobABase64, ESTILOS_FICHA } from '../lib/ficha.js';
import { calcular } from '../lib/propuesta.js';
import { elegirValor, avisoValor, duracionTexto } from '../lib/plantillas.js';
import { DESC } from '../lib/descuentos.js';
import { htmlCorreo, armarEml, abrirEnOutlook, nombreEml, logoPng } from '../lib/correo.js';

const BANNER_RUTAS = [
  '01-administracion-publica-ip-online.png',
  'propuesta-a-administracion-publica.png',
  'propuesta-b-administracion-publica.png',
  'propuesta-c-administracion-publica.png',
];
import { copiarHtml, copiarImagen, copiarTexto } from '../lib/portapapeles.js';
import { enviarWhatsApp, puedeCompartir, compartirEnCelular } from '../lib/whatsapp.js';
import { cargarMalla } from '../lib/malla.js';
import { normalizarTexto, pesos, telefonoWhatsApp, INSTITUCIONES } from '../lib/formato.js';
import { validarRut, normalizarRut } from '../lib/rut.js';
import { capitalizar, generoPostulante } from '../lib/nombres.js';

const NUEVO = { nombre: '', telefono: '', email: '', rut: '', genero: '', mes_interes: '' };
const normalizarCarrera = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const esOnline = (c) => {
  const datos = [c?.nombre, c?.titulo, ...(c?.modalidades ?? []), ...(c?.sedes ?? [])].join(' ');
  return /online|distancia|e learning|elearning/i.test(datos) && !/presencial/i.test(datos);
};
function encontrarCarrera(carreras, nombre, conValores = new Set()) {
  const buscada = normalizarCarrera(nombre);
  if (!buscada) return null;
  const candidatas = carreras.filter(esOnline);
  const exactas = candidatas.filter((c) => normalizarCarrera(c.nombre) === buscada);
  if (exactas.length) return exactas.sort((a, b) => Number(conValores.has(b.id)) - Number(conValores.has(a.id)))[0];
  const palabras = new Set(buscada.split(' ').filter((x) => x.length > 2));
  return candidatas
    .map((c) => {
      const nombreCarrera = normalizarCarrera(c.nombre);
      const coincidencias = nombreCarrera.split(' ').filter((x) => palabras.has(x)).length;
      const contiene = nombreCarrera.includes(buscada) || buscada.includes(nombreCarrera);
      return { carrera: c, puntaje: (contiene ? 100 : 0) + coincidencias, valores: conValores.has(c.id) ? 1 : 0 };
    })
    .filter((x) => x.puntaje > 0)
    .sort((a, b) => b.puntaje - a.puntaje || b.valores - a.valores || a.carrera.nombre.localeCompare(b.carrera.nombre, 'es'))[0]?.carrera ?? null;
}
const escHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// Vista previa con el formato que WhatsApp muestra (*negrita*, _cursiva_, ~tachado~).
const vistaWsp = (t) => escHtml(t).replace(/\*([^*\n]+)\*/g, '<b>$1</b>').replace(/(^|\s)_([^_\n]+)_/g, '$1<i>$2</i>').replace(/~([^~\n]+)~/g, '<s>$1</s>').replace(/(https?:\/\/\S+)/g, '<u>$1</u>');

export default function Atender() {
  const { carreras, perfil, setPerfil, plantillas, avisar } = useApp();
  const estilo = perfil?.estilo_ficha ?? 'B';
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [lista, setLista] = useState([]);
  const [post, setPost] = useState(null); // postulante existente
  const [cli, setCli] = useState(() => ({ ...NUEVO, ...Object.fromEntries(Object.keys(NUEVO).map((k) => [k, params.get(k) ?? ''])) }));
  const [buscaP, setBuscaP] = useState('');
  const [q, setQ] = useState(params.get('programa') ?? '');
  const [carreraId, setCarreraId] = useState(params.get('c'));
  const [valores, setValores] = useState([]);
  const [conValores, setConValores] = useState(new Set());
  const [canal, setCanal] = useState(params.get('canal') === 'outlook' ? 'outlook' : 'whatsapp');
  const [tipo, setTipo] = useState(() => {
    if (params.get('remarketing') === '1') return 'remarketing';
    const t = params.get('tipo') ?? 'propuesta';
    return t === 'cotizacion' ? 'propuesta' : t;
  });
  const [modo, setModo] = useState(() => params.get('remarketing') === '1' ? 'remarketing' : localStorage.getItem('st-admision-modo') || 'troncal');
  const [cond, setCond] = useState({ descArancel: '', descMatricula: '' });
  const [frase, setFrase] = useState(() => params.get('mensaje') ?? '');
  const [plantillaIdActiva, setPlantillaIdActiva] = useState(() => params.get('plantilla') || '');
  const [extra, setExtra] = useState({});
  const [editado, setEditado] = useState(null);
  const [listo, setListo] = useState(null);
  const [envio, setEnvio] = useState(null); // respuesta real de la extensión
  const celular = puedeCompartir();
  const [ficha, setFicha] = useState(null); // { blob, url } imagen de la carrera para WhatsApp

  useEffect(() => {
    postulantes.lista().then((l) => {
      setLista(l);
      const p = l.find((x) => x.id === params.get('p'));
      if (p) elegirPost(p);
    });
    catalogo.todosValores().then((v) => setConValores(new Set(v.map((x) => x.carrera_id))));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (carreraId) catalogo.valores(carreraId).then(setValores); else setValores([]); }, [carreraId]);
  useEffect(() => { setEditado(null); setListo(null); }, [carreraId, canal, tipo, cond, frase, cli, extra]);
  useEffect(() => { localStorage.setItem('st-admision-modo', modo); }, [modo]);
  useEffect(() => {
    const programa = params.get('programa');
    if (carreraId || !programa || !carreras.length) return;
    const encontrada = encontrarCarrera(carreras, programa, conValores);
    if (encontrada) { setCarreraId(encontrada.id); setQ(encontrada.nombre); }
  }, [carreras, carreraId, params, conValores]);
  useEffect(() => {
    // El mensaje lo construye la plantilla seleccionada; no inyectar una segunda copia.
    if (params.get('remarketing') !== '__legacy__') return;
    const nombre = String(perfil.nombre).trim();
    const primerNombre = String(cli.nombre || '').trim().split(/\s+/)[0] || 'Hola';
    const programa = params.get('programa') || 'la carrera que te interesaba';
    const periodo = params.get('mes_interes');
    setFrase(`Hola ${primerNombre} 👋 Soy ${nombre}, de Santo Tomás.\n\n${periodo ? `Te escribo porque en ${periodo} nos contaste que te interesaba estudiar ${programa}.` : `Hace un tiempo dejaste tus datos porque te interesaba estudiar ${programa}.`}\n\n¿Alguien te alcanzó a contar sobre las becas y la continuidad de estudios?`);
  }, [perfil?.nombre, cli.nombre, params, frase]);
  useEffect(() => {
    if (params.get('mensaje') || params.get('remarketing') === '1') return;
    const clave = cli.telefono || cli.email;
    if (!clave || frase) return;
    try {
      const memoria = JSON.parse(localStorage.getItem(`st-admision-memoria-${clave}`) || 'null');
      if (memoria?.modo) setModo(memoria.modo);
      if (memoria?.tipo) setTipo(memoria.tipo);
      if (memoria?.frase) setFrase(memoria.frase);
    } catch {}
  }, [cli.telefono, cli.email]); // eslint-disable-line react-hooks/exhaustive-deps

  function mensajeRemarketing() {
    const cliente = String(cli.nombre || 'Hola').trim().split(/\s+/)[0];
    const ejecutivo = String(perfil?.nombre || 'tu ejecutivo de admisión').trim();
    const programa = carrera?.nombre || params.get('programa') || 'la carrera que te interesaba';
    const periodo = params.get('mes_interes');
    return `Hola ${cliente} 👋 Soy ${ejecutivo}, de Santo Tomás.\n\n${periodo ? `Te escribo porque en ${periodo} nos contaste que te interesaba estudiar ${programa}.` : `Hace un tiempo dejaste tus datos porque te interesaba estudiar ${programa}.`}\n\n¿Alguien te alcanzó a contar sobre las becas y la continuidad de estudios?`;
  }
  function cambiarModo(nuevo) {
    setModo(nuevo);
    const categoria = nuevo === 'remarketing' ? 'remarketing' : 'primer_contacto';
    const siguiente = plantillas.find((p) => p.canal === canal && p.categoria === categoria);
    setTipo(categoria);
    setPlantillaIdActiva(siguiente?.id || '');
    setFrase('');
  }
  function elegirPlantilla(p) {
    setPlantillaIdActiva(p.id);
    setTipo(p.categoria);
    setModo(p.categoria === 'remarketing' ? 'remarketing' : 'troncal');
    setFrase('');
  }
  function guardarMemoria() {
    const clave = cli.telefono || cli.email;
    if (!clave) return;
    localStorage.setItem(`st-admision-memoria-${clave}`, JSON.stringify({ modo, tipo, frase, carrera: carrera?.nombre || '', fecha: new Date().toISOString() }));
  }

  // Ficha de la carrera (imagen base + logo + valores con descuento), compuesta en el momento.
  // Con trato femenino se usa la foto con una mujer, si la carrera la tiene.
  const generoFicha = cli.nombre.trim() ? (generoPostulante(cli) ?? 'n') : 'n';
  // Adjuntos elegidos por el ejecutivo, solo para este envío. La ficha queda marcada por defecto
  // al seleccionar una carrera, también en propuestas con valores; se puede quitar manualmente.
  const [conFicha, setConFicha] = useState(false);
  const [conMalla, setConMalla] = useState(true);
  useEffect(() => { setConFicha(Boolean(carreraId)); setConMalla(true); }, [tipo, canal, carreraId, post?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    let vivo = true;
    const car = carreras.find((c) => c.id === carreraId);
    if (!car || !conFicha) { setFicha(null); return undefined; }
    const v = elegirValor(valores, {});
    componerFicha({ carrera: car, valor: tipo === 'propuesta' ? v : null, condiciones: cond, estilo, genero: generoFicha })
      .then((blob) => { if (vivo) setFicha((prev) => { if (prev) URL.revokeObjectURL(prev.url); return { blob, url: URL.createObjectURL(blob) }; }); })
      .catch(() => { if (vivo) setFicha(null); });
    return () => { vivo = false; };
  }, [carreras, carreraId, tipo, cond, valores, estilo, generoFicha, conFicha]);
  // Malla curricular oficial (PDF): se adjunta siempre que la carrera la tenga.
  const [malla, setMalla] = useState(null);
  useEffect(() => { let vivo = true; setMalla(null); const car = carreras.find((c) => c.id === carreraId); if (car) cargarMalla(car).then((m) => { if (vivo) setMalla(m); }); return () => { vivo = false; }; }, [carreras, carreraId]);
  // Logo oficial en PNG para el correo (Outlook no muestra SVG).
  const [logo, setLogo] = useState(null);
  useEffect(() => { logoPng().then((blob) => setLogo({ blob, url: URL.createObjectURL(blob) })).catch(() => {}); }, []);
  const [banners, setBanners] = useState([]);
  useEffect(() => {
    let vivo = true;
    Promise.all(BANNER_RUTAS.map(async (nombre) => {
      const r = await fetch(`${import.meta.env.BASE_URL}banners/${nombre}`);
      if (!r.ok) throw new Error(`No se pudo cargar ${nombre}`);
      const blob = await r.blob();
      return { blob, url: URL.createObjectURL(blob) };
    })).then((items) => { if (vivo) setBanners(items); else items.forEach((x) => URL.revokeObjectURL(x.url)); }).catch(() => { if (vivo) setBanners([]); });
    return () => { vivo = false; };
  }, []);

  function elegirPost(p) {
    setPost(p);
    setCli({ nombre: p.nombre ?? '', telefono: p.telefono ?? '', email: p.email ?? '', rut: p.rut ?? '', genero: p.genero ?? '' });
    if (p.carrera_id) setCarreraId(p.carrera_id);
    setBuscaP('');
  }

  const carrera = carreras.find((c) => c.id === carreraId) ?? null;
  const valor = elegirValor(valores, {});
  const k = calcular(valor, cond);
  const tipoInfo = TIPOS.find((t) => t.id === tipo);
  const opciones = useMemo(() => {
    const n = normalizarTexto(q);
    return carreras.filter((c) => esOnline(c) && (!n || normalizarTexto(`${c.nombre} ${c.titulo ?? ''} ${c.institucion}`).includes(n)))
      .sort((a, b) => Number(conValores.has(b.id)) - Number(conValores.has(a.id)) || a.nombre.localeCompare(b.nombre, 'es')).slice(0, 60);
  }, [carreras, q, conValores]);
  const coinciden = buscaP.length > 1 ? lista.filter((p) => normalizarTexto(`${p.nombre} ${p.rut ?? ''} ${p.telefono ?? ''}`).includes(normalizarTexto(buscaP))).slice(0, 6) : [];

  const postulante = { ...(post ?? {}), ...cli };
  const plantillaMemoria = (() => {
    try { return JSON.parse(localStorage.getItem('st-admision-ultima-config') || 'null'); } catch { return null; }
  })();
  const plantillaId = plantillaIdActiva || (params.get('remarketing') === '1' && plantillaMemoria?.categoria === 'remarketing' ? plantillaMemoria.plantillaId : '');
  const mensajesCanal = useMemo(() => plantillas.filter((p) => p.canal === canal), [plantillas, canal]);
  const mensajesTroncal = mensajesCanal.filter((p) => p.categoria !== 'remarketing');
  const mensajesRemarketing = mensajesCanal.filter((p) => p.categoria === 'remarketing');
  const falta = !cli.nombre.trim() ? 'el nombre del postulante' : (tipoInfo?.necesitaCarrera && !carrera) ? 'la carrera' : null;
  // Las plantillas deben salir completas y limpias. La frase libre solo corresponde
  // a propuestas; en los mensajes categorizados nunca se antepone texto heredado.
  const gen = falta ? null : generar({ tipo, canal, postulante, carrera, valores, perfil, plantillas, condiciones: cond, mensaje: tipo === 'propuesta' ? frase : '', extra: { ...extra, plantilla_id: plantillaId } });
  const vacio = (v) => (Array.isArray(v) ? v.length === 0 : !String(v ?? '').trim());
  const pendientes = (gen?.pide ?? []).filter((x) => !x.opcional && vacio(x.valor));
  const bloqueo = pendientes.length && editado === null ? `Completa en el paso 3: ${pendientes.map((x) => x.label.toLowerCase()).join(', ')}.` : '';
  const texto = editado ?? gen?.texto ?? '';

  async function registrar(medio) {
    if (cli.rut && !validarRut(cli.rut)) { avisar('El RUT no es válido'); return null; }
    let p = post;
    if (!p) {
      const dup = await postulantes.buscarDuplicado({ rut: cli.rut, email: cli.email, telefono: cli.telefono });
      p = dup[0] ? await postulantes.uno(dup[0].id) : null;
    }
    const base = { nombre: capitalizar(cli.nombre), telefono: cli.telefono, email: cli.email, rut: cli.rut ? normalizarRut(cli.rut) : '', ...(cli.genero ? { genero: cli.genero } : {}) };
    if (carrera) Object.assign(base, { carrera_id: carrera.id, institucion: carrera.institucion, modalidad: carrera.modalidades?.[0] ?? '' });
    const avanza = tipo === 'propuesta' ? 'cotizado' : 'contactado';
    p = p
      ? await postulantes.guardar({ ...p, ...base, estado: ['nuevo', 'contactado'].includes(p.estado) || !p.estado ? avanza : p.estado })
      : await postulantes.guardar({ ...base, estado: avanza, origen: 'Plataforma' });
    if (tipo === 'propuesta' && carrera) {
      const item = { carrera, aviso: avisoValor(valor), valor: valor && k ? { ...valor, matricula: k.matriculaFinal, arancel_anual: k.arancelFinal } : valor,
        descuento: k && (k.da || k.dm) ? { arancel: k.da, matricula: k.dm, arancel_original: k.arancel, matricula_original: k.matricula } : null };
      await propuestas.guardar({ postulante_id: p.id, titulo: `Propuesta ${carrera.nombre}`, datos: { fecha: new Date().toISOString(), postulante: { nombre: p.nombre, rut: p.rut, email: p.email, telefono: p.telefono }, items: [item], beneficios: [], mensaje: frase, ejecutivo: { nombre: perfil.nombre, cargo: perfil.cargo, telefono: perfil.telefono, correo: perfil.correo, sede: perfil.sede } } });
    }
    await interacciones.registrar({ postulante_id: p.id, canal: medio, tipo, asunto: gen.asunto || tipoInfo?.nombre, contenido: texto });
    guardarMemoria();
    setPost(p);
    setListo({ post: p });
    postulantes.lista().then(setLista);
    return p;
  }

  async function enviarWsp() {
    if (celular) {
      const archivos = [conFicha && ficha && new File([ficha.blob], `${carrera.nombre}.png`, { type: 'image/png' }), conMalla && malla && new File([malla.blob], malla.nombre, { type: 'application/pdf' })];
      avisar((await compartirEnCelular(texto, archivos)).motivo);
      await registrar('whatsapp');
      return;
    }
    let fichaEnvio = ficha;
    if (conFicha && !fichaEnvio && carrera) {
      const blob = await componerFicha({ carrera, valor: tipo === 'propuesta' ? valor : null, condiciones: cond, estilo, genero: generoFicha }).catch(() => null);
      if (blob) fichaEnvio = { blob };
    }
    const imagen = conFicha && fichaEnvio ? { datos: await blobABase64(fichaEnvio.blob), tipo: 'image/png', nombre: `${carrera.nombre}.png` } : null;
    const documento = conMalla && malla ? { datos: await blobABase64(malla.blob), tipo: 'application/pdf', nombre: malla.nombre } : null;
    setEnvio({ ok: null, motivo: 'Abriendo el chat en tu WhatsApp…' });
    const r = await enviarWhatsApp(cli.telefono, texto, imagen, documento);
    setEnvio(r);
    avisar(r.motivo);
    await registrar('whatsapp');
  }
  async function copiar() {
    const ok = canal === 'outlook' ? await copiarHtml(editado ? textoComoHtml(editado) : gen.html, texto) : await copiarTexto(texto);
    if (!ok) return avisar('No se pudo copiar');
    await registrar(canal);
    avisar(canal === 'outlook' ? 'Correo copiado. En Outlook: Nuevo correo → Ctrl+V' : 'Mensaje copiado');
  }
  async function copiarFicha() {
    const ok = await copiarImagen(ficha?.blob);
    avisar(ok ? 'Ficha PNG copiada. Pégala con Ctrl+V en WhatsApp.' : 'No se pudo copiar la ficha PNG. Revisa el permiso del portapapeles.');
  }
  // Correo listo en Outlook: destinatario, asunto, logo, ficha y firma. El ejecutivo revisa y envía.
  // Estos cuatro banners son de la campaÃ±a de AdministraciÃ³n PÃºblica.
  // No deben aparecer automÃ¡ticamente en carreras distintas.
  const bannersDeCampana = /administraci[oÃ³]n p[uÃº]blica/i.test(carrera?.nombre ?? '') ? banners : [];
  const correoDatos = () => ({ cuerpo: editado !== null ? textoComoHtml(editado) : gen.html, firma: editado !== null ? '' : gen.firma, carrera: carrera?.nombre, institucion: INSTITUCIONES[carrera?.institucion], banners: bannersDeCampana.map((x) => x.url) });
  async function abrirOutlook() {
    const asunto = gen.asunto || tipoInfo?.nombre || 'Admisión Santo Tomás';
    const eml = await armarEml({ ...correoDatos(), para: cli.email?.trim(), asunto, texto, logoBlob: logo?.blob, fichaBlob: conFicha && ficha ? ficha.blob : null, bannerBlobs: bannersDeCampana.map((x) => x.blob), adjuntos: conMalla && malla ? [malla] : [] });
    const r = await abrirEnOutlook(eml, nombreEml(asunto));
    avisar(r.motivo);
    await registrar('outlook');
  }
  async function pdf() {
    const p = await registrar('sistema');
    if (!p) return;
    const [ultima] = await propuestas.de(p.id);
    if (ultima) nav(`/propuesta/${ultima.id}`);
  }
  async function proximo(dias) {
    const d = new Date(); d.setDate(d.getDate() + dias); d.setHours(10, 0, 0, 0);
    await postulantes.guardar({ ...listo.post, proximo_seguimiento: d.toISOString() });
    avisar(`Te lo recordaré en Inicio el ${d.toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' })}`);
    setListo(null);
  }

  return (
    <div className="atender">
      <div className="pasos">
        <section className="paso">
          <h2><span>1</span> Postulante</h2>
          {post ? (
            <div className="elegido"><b>{post.nombre}</b><button className="link" onClick={() => { setPost(null); setCli(NUEVO); }}>Cambiar</button></div>
          ) : (
            <div className="buscar-p">
              <input value={buscaP} onChange={(e) => setBuscaP(e.target.value)} placeholder="Buscar postulante ya registrado" />
              {coinciden.length > 0 && <div className="desplegable">{coinciden.map((p) => <button key={p.id} onClick={() => elegirPost(p)}><b>{p.nombre}</b><span>{p.carreras?.nombre ?? p.telefono ?? ''}</span></button>)}</div>}
              <div className="o">o escribe sus datos</div>
            </div>
          )}
          <input value={cli.nombre} onChange={(e) => setCli({ ...cli, nombre: e.target.value })} onBlur={() => setCli((c) => ({ ...c, nombre: capitalizar(c.nombre) }))} placeholder="Nombre y apellido" />
          {cli.nombre.trim() && <Trato valor={generoPostulante(cli) ?? 'n'} elegir={(g) => setCli({ ...cli, genero: g })} />}
          <div className="dos">
            <input value={cli.telefono} onChange={(e) => setCli({ ...cli, telefono: e.target.value })} placeholder="Teléfono (WhatsApp)" inputMode="tel" />
            <input value={cli.email} onChange={(e) => setCli({ ...cli, email: e.target.value })} placeholder="Correo" type="email" />
          </div>
        </section>

        <section className="paso">
          <h2><span>2</span> Carrera</h2>
          {carrera ? (
            <div className="elegido"><span className="badge">{carrera.institucion}</span><b>{carrera.nombre}</b><button className="link" onClick={() => setCarreraId(null)}>Cambiar</button></div>
          ) : <>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Escribe la carrera" />
            <div className="programas">
              {opciones.map((c) => (
                <button key={c.id} className="programa" onClick={() => setCarreraId(c.id)}>
                  <span className="badge">{c.institucion}</span>
                  <span className="p-nombre">{c.nombre}</span>
                  <span className="p-meta">{[duracionTexto(c), c.modalidades?.join(', ')].filter(Boolean).join(' · ')}{conValores.has(c.id) ? ' · con valores' : ''}</span>
                </button>
              ))}
            </div>
          </>}
        </section>

        <section className="paso">
          <h2><span>3</span> ¿Qué quieres enviar?</h2>
          <div className="modos-mensaje">
            <span className="suave">Modo de trabajo</span>
            <div className="chips">
              <button className={`chip ${modo === 'remarketing' ? 'on' : ''}`} onClick={() => cambiarModo('remarketing')}>Remarketing</button>
              <button className={`chip ${modo === 'troncal' ? 'on' : ''}`} onClick={() => cambiarModo('troncal')}>Troncal</button>
            </div>
            <p className="suave peq">{modo === 'remarketing' ? 'Reactivación con memoria de carrera, contacto e historial.' : 'Mensajes generales de admisión, orientación y propuestas.'}</p>
          </div>
          <div className="canales">
            <button className={canal === 'whatsapp' ? 'on' : ''} onClick={() => setCanal('whatsapp')}><Icono n="whatsapp" /> WhatsApp</button>
            <button className={canal === 'outlook' ? 'on' : ''} onClick={() => setCanal('outlook')}><Icono n="correo" /> Correo Outlook</button>
          </div>
          <div className="mensajes-atender-columnas">
            <div className="mensajes-atender-col mensajes-atender-troncal">
              <div className="mensajes-atender-cab"><b>Troncal</b><span>{mensajesTroncal.length}</span></div>
              <div className="mensajes-atender-lista">
                {mensajesTroncal.map((p) => <button key={p.id} type="button" className={`mensaje-opcion ${plantillaId === p.id ? 'on' : ''}`} onClick={() => elegirPlantilla(p)}>{p.nombre}</button>)}
              </div>
            </div>
            <div className="mensajes-atender-col mensajes-atender-remarketing">
              <div className="mensajes-atender-cab"><b>Remarketing</b><span>{mensajesRemarketing.length}</span></div>
              <div className="mensajes-atender-lista">
                {mensajesRemarketing.map((p) => <button key={p.id} type="button" className={`mensaje-opcion ${plantillaId === p.id ? 'on' : ''}`} onClick={() => elegirPlantilla(p)}>{p.nombre}</button>)}
              </div>
            </div>
          </div>
          {tipo === 'propuesta' && valor && (DESC.aplica(valor) ? (
            <div className="descuentos">
              <span>Campaña de arancel</span>
              <div className="chips">{DESC.campana_arancel.map((n) => <button key={n} className={`chip ${Number(cond.descArancel || 0) === n ? 'on' : ''}`} onClick={() => setCond({ ...cond, descArancel: n ? String(n) : '' })}>{n ? `${n}%` : 'Sin descuento'}</button>)}</div>
              <label className="check"><input type="checkbox" checked={Number(cond.descMatricula) === DESC.matricula_contado.porcentaje} onChange={(e) => setCond({ ...cond, descMatricula: e.target.checked ? String(DESC.matricula_contado.porcentaje) : '' })} /> {DESC.matricula_contado.nombre}</label>
              <p className="suave peq">Opciones del cotizador MÍMIR (fuente secundaria, campaña de diciembre, periodo 202732). {DESC.condiciones}</p>
            </div>
          ) : (
            <div className="dos">
              <label>Descuento en arancel (%)<input type="number" min="0" max="100" value={cond.descArancel} onChange={(e) => setCond({ ...cond, descArancel: e.target.value })} placeholder="0" /></label>
              <label>Descuento en matrícula (%)<input type="number" min="0" max="100" value={cond.descMatricula} onChange={(e) => setCond({ ...cond, descMatricula: e.target.value })} placeholder="0" /></label>
            </div>
          ))}
          {(gen?.pide ?? []).map((x) => (
            <div key={x.id} className="pregunta">
              <span>{x.label}</span>
              {x.opciones ? (
                <div className="opciones">{x.opciones.map((o) => {
                  const sel = Array.isArray(x.valor) ? x.valor : [];
                  return <label key={o} className="opcion"><input type="checkbox" checked={sel.includes(o)} onChange={(e) => setExtra({ ...extra, [x.id]: e.target.checked ? [...sel, o] : sel.filter((d) => d !== o) })} /> {o}</label>;
                })}</div>
              ) : x.largo
                ? <textarea rows={3} value={x.valor} onChange={(e) => setExtra({ ...extra, [x.id]: e.target.value })} placeholder={x.ejemplo} />
                : <input value={x.valor} onChange={(e) => setExtra({ ...extra, [x.id]: e.target.value })} placeholder={x.ejemplo} />}
            </div>
          ))}
        </section>
      </div>

      <section className="revisar">
        <h2><span>4</span> Revisa y envía</h2>
        {carrera && (
          <div className="adjuntos adjuntos-fijos">
            <label className="check"><input type="checkbox" checked={conFicha} onChange={(e) => setConFicha(e.target.checked)} /> Incluir ficha gráfica</label>
            <label className="check"><input type="checkbox" checked={conMalla && Boolean(malla)} disabled={!malla} onChange={(e) => setConMalla(e.target.checked)} /> Adjuntar malla PDF{malla ? ` (${malla.nombre})` : ' · esta carrera aún no tiene la malla oficial copiada'}</label>
          </div>
        )}
        {falta ? <div className="espera"><Icono n="flecha" t={28} /><p>Falta {falta}.</p></div> : <>
          {tipo === 'propuesta' && carrera && (
            <div className="totales">
              <div><span>Matrícula</span><b>{k?.matricula != null ? pesos(k.matriculaFinal) : 'Por confirmar'}</b></div>
              <div><span>Arancel anual</span><b>{k?.arancel != null ? pesos(k.arancelFinal) : 'Por confirmar'}</b></div>
              <div className="dest"><span>Mensualidad</span><b>{k?.cuota ? `${pesos(k.cuota)} x ${k.cuotas}` : 'Por confirmar'}</b></div>
              {valor && <EstadoDato estado={valor.estado} />}
            </div>
          )}
          {canal === 'outlook' && gen.asunto && <div className="asunto"><span>Asunto</span><b>{gen.asunto}</b><button className="btn peq" onClick={() => copiarTexto(gen.asunto).then(() => avisar('Asunto copiado'))}><Icono n="copiar" t={14} /> Copiar asunto</button></div>}
          {editado !== null
            ? <textarea className="editor" value={editado} onChange={(e) => setEditado(e.target.value)} />
            : canal === 'whatsapp'
              ? <div className="wsp-fondo">{ficha && <div className="estilos-ficha"><span>Estilo de la ficha:</span>{ESTILOS_FICHA.map(([id, t]) => <button key={id} type="button" className={`chip ${estilo === id ? 'on' : ''}`} onClick={async () => setPerfil(await perfilApi.guardar({ estilo_ficha: id }))}>{t}</button>)}</div>}{ficha && <img className="ficha-img" src={ficha.url} alt={`Ficha de ${carrera?.nombre ?? 'la carrera'}`} />}<div className="burbuja" dangerouslySetInnerHTML={{ __html: vistaWsp(texto) }} /></div>
              : <div className="correo-vista">{ficha && <div className="estilos-ficha"><span>Estilo de la ficha:</span>{ESTILOS_FICHA.map(([id, t]) => <button key={id} type="button" className={`chip ${estilo === id ? 'on' : ''}`} onClick={async () => setPerfil(await perfilApi.guardar({ estilo_ficha: id }))}>{t}</button>)}</div>}
                  <div className="para"><span>Para</span><b>{cli.email?.trim() || 'Sin correo: agrégalo en el paso 1 o escríbelo en Outlook'}</b></div>
                  <iframe title="Vista previa del correo" className="correo-marco" srcDoc={htmlCorreo({ ...correoDatos(), logo: logo?.url, ficha: conFicha ? ficha?.url : null, malla: conMalla && Boolean(malla) })} onLoad={(e) => { const d = e.target.contentDocument; if (d) e.target.style.height = `${d.documentElement.scrollHeight + 4}px`; }} /></div>}
          <div className="acciones">
            {canal === 'whatsapp' ? <>
              <button className="btn wsp grande" disabled={(!celular && !telefonoWhatsApp(cli.telefono)) || Boolean(bloqueo)} onClick={enviarWsp} title={celular || telefonoWhatsApp(cli.telefono) ? '' : 'Agrega el teléfono en el paso 1'}><Icono n="whatsapp" /> {celular ? 'Compartir en WhatsApp' : 'Enviar por WhatsApp'}</button>
              <button className="btn" disabled={Boolean(bloqueo)} onClick={copiar}><Icono n="copiar" t={16} /> Copiar mensaje</button>
              {ficha && <button className="btn" disabled={Boolean(bloqueo)} onClick={copiarFicha}><Icono n="copiar" t={16} /> Copiar ficha PNG</button>}
              {ficha && <a className="btn" href={ficha.url} download={`${carrera.nombre}.png`}><Icono n="documento" t={16} /> Descargar ficha</a>}
            </> : <>
              <button className="btn pri grande" disabled={Boolean(bloqueo)} onClick={abrirOutlook}><Icono n="correo" /> Abrir en Outlook</button>
              <button className="btn" disabled={Boolean(bloqueo)} onClick={copiar}><Icono n="copiar" t={16} /> Copiar correo</button>
            </>}
            {tipo === 'propuesta' && carrera && <button className="btn" onClick={pdf}><Icono n="documento" t={16} /> Propuesta en PDF</button>}
            {editado === null ? <button className="btn" onClick={() => setEditado(texto)}><Icono n="editar" t={16} /> Editar texto</button> : <button className="btn" onClick={() => setEditado(null)}>Volver al texto original</button>}
          </div>
          {bloqueo && <p className="nota-p">{bloqueo}</p>}
          {canal === 'whatsapp' && !telefonoWhatsApp(cli.telefono) && <p className="nota-p">Para enviar por WhatsApp agrega el teléfono en el paso 1.</p>}
          {envio && canal === 'whatsapp' && <p className={`envio-wsp ${envio.ok === false ? 'error' : envio.ok ? 'ok' : ''}`}>{envio.ok === false ? 'WhatsApp: ' : ''}{envio.motivo}</p>}
          {listo && (
            <div className="hecho">
              <Icono n="check" /> <span>Guardado en el historial de <Link to={`/postulantes/${listo.post.id}`}>{listo.post.nombre}</Link>. ¿Cuándo lo vuelves a contactar?</span>
              <div className="fila">{[['Mañana', 1], ['En 3 días', 3], ['En una semana', 7]].map(([t, d]) => <button key={d} className="btn peq" onClick={() => proximo(d)}>{t}</button>)}</div>
            </div>
          )}
        </>}
      </section>
    </div>
  );
}

function textoComoHtml(t) {
  return `<div style="font-family:Arial,sans-serif;font-size:10.5pt;color:#222">${escHtml(t).split(/\n{2,}/).map((b) => `<p style="margin:0 0 10px">${b.replace(/\n/g, '<br>')}</p>`).join('')}</div>`;
}

// Trato del mensaje (bienvenido/bienvenida…). Se deduce del nombre; el ejecutivo lo corrige con un clic.
export function Trato({ valor, elegir }) {
  return (
    <div className="trato"><span>Trato:</span>
      {[['m', 'Masculino'], ['f', 'Femenino'], ['n', 'Neutro']].map(([g, t]) => <button key={g} type="button" className={`chip ${valor === g ? 'on' : ''}`} onClick={() => elegir(g)}>{t}</button>)}
    </div>
  );
}
