import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { catalogo, postulantes, propuestas, interacciones, perfil as perfilApi } from '../lib/datos.js';
import { useApp, EstadoDato } from '../components/comunes.jsx';
import Icono from '../components/Icono.jsx';
import { TIPOS, generar, ordenarPlantillas, plantillaPara } from '../lib/mensajes.js';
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
import { encontrarCarrera, esOnline } from '../lib/carreras.js';
import { normalizarTexto, pesos, telefonoWhatsApp, INSTITUCIONES } from '../lib/formato.js';
import { validarRut, normalizarRut } from '../lib/rut.js';
import { capitalizar, generoPostulante } from '../lib/nombres.js';
import { dentroDeUltimas24Horas, quitarSaludoInicial, tieneSaludoInicial } from '../lib/saludos.js';

const NUEVO = { nombre: '', telefono: '', email: '', rut: '', genero: '', mes_interes: '' };
const leerConfiguracionAtender = () => {
  try { return JSON.parse(localStorage.getItem('st-admision-config-atender') || 'null') || {}; } catch { return {}; }
};
const SIN_CONDICIONES = { descArancel: '', descMatricula: '' };
const tipoDeUrl = (params) => {
  const t = params.get('remarketing') === '1' ? 'remarketing' : params.get('tipo');
  return t === 'cotizacion' ? 'propuesta' : t;
};
const escHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// Vista previa con el formato que WhatsApp muestra (*negrita*, _cursiva_, ~tachado~).
const vistaWsp = (t) => escHtml(t).replace(/\*([^*\n]+)\*/g, '<b>$1</b>').replace(/(^|\s)_([^_\n]+)_/g, '$1<i>$2</i>').replace(/~([^~\n]+)~/g, '<s>$1</s>').replace(/(https?:\/\/\S+)/g, '<u>$1</u>');

export default function Atender() {
  const { carreras, perfil, setPerfil, plantillas, avisar } = useApp();
  const estilo = perfil?.estilo_ficha ?? 'B';
  const nav = useNavigate();
  const [params] = useSearchParams();
  const queryKey = params.toString();
  const configuracionInicial = leerConfiguracionAtender();
  const [lista, setLista] = useState([]);
  const [post, setPost] = useState(null); // postulante existente
  const [cli, setCli] = useState(() => ({ ...NUEVO, ...Object.fromEntries(Object.keys(NUEVO).map((k) => [k, params.get(k) ?? ''])) }));
  const [buscaP, setBuscaP] = useState('');
  const [q, setQ] = useState('');
  const [carreraId, setCarreraId] = useState(params.get('c'));
  const [valores, setValores] = useState([]);
  const [conValores, setConValores] = useState(null); // null = todavía cargando
  const [canal, setCanal] = useState(() => params.get('canal') || configuracionInicial.canal || 'whatsapp');
  const [tipo, setTipo] = useState(() => {
    const t = tipoDeUrl(params) ?? configuracionInicial.tipo ?? 'propuesta';
    return t === 'cotizacion' ? 'propuesta' : t;
  });
  const [modo, setModo] = useState(() => {
    const t = tipoDeUrl(params);
    if (t) return t === 'remarketing' ? 'remarketing' : 'troncal';
    return configuracionInicial.modo || localStorage.getItem('st-admision-modo') || 'troncal';
  });
  const [cond, setCond] = useState(SIN_CONDICIONES);
  const [frase, setFrase] = useState(() => params.get('mensaje') ?? '');
  const [plantillaIdActiva, setPlantillaIdActiva] = useState(() => params.get('plantilla') || configuracionInicial.plantillaId || '');
  const [extra, setExtra] = useState({});
  const [editado, setEditado] = useState(null);
  const [listo, setListo] = useState(null);
  const [envio, setEnvio] = useState(null); // respuesta real de la extensión
  const [saludoReciente, setSaludoReciente] = useState(false);
  const [saludoManual, setSaludoManual] = useState(null); // null = decisión automática según el historial
  const [carreraCrm, setCarreraCrm] = useState(''); // carrera tal como viene del CRM
  const [ocupado, setOcupado] = useState(false);
  const enCurso = useRef(false);
  // Cambia con cada cliente: lo que termine tarde del cliente anterior no debe tocar la pantalla del nuevo.
  const cliente = useRef(0);
  const programaResuelto = useRef(null);
  const celular = puedeCompartir();
  const [ficha, setFicha] = useState(null); // { blob, url } imagen de la carrera para WhatsApp

  function nuevoCliente() {
    cliente.current += 1;
    enCurso.current = false;
    setOcupado(false);
    setEnvio(null);
    setListo(null);
    setEditado(null);
    setExtra({});
    setCond(SIN_CONDICIONES); // los descuentos son de cada cliente
    setCarreraCrm('');
    setConFicha(Boolean(carreraId));
    setConMalla(true);
  }

  useEffect(() => {
    let vivo = true;
    postulantes.lista().then((l) => {
      if (!vivo) return;
      setLista(l);
      const p = l.find((x) => x.id === params.get('p'));
      if (!p) return;
      elegirPost(p);
      if (params.get('c')) setCarreraId(params.get('c'));
      const t = tipoDeUrl(params);
      if (t) { setTipo(t); setModo(t === 'remarketing' ? 'remarketing' : 'troncal'); }
      if (params.get('canal')) setCanal(params.get('canal'));
    }).catch((e) => avisar(e.message));
    return () => { vivo = false; };
  }, [queryKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    catalogo.todosValores().then((v) => setConValores(new Set(v.map((x) => x.carrera_id)))).catch(() => setConValores(new Set()));
  }, []);
  useEffect(() => {
    let vivo = true;
    setValores([]);
    if (carreraId) catalogo.valores(carreraId).then((v) => { if (vivo) setValores(v); }).catch(() => {});
    return () => { vivo = false; };
  }, [carreraId]);
  useEffect(() => { setEditado(null); setListo(null); }, [carreraId, canal, tipo, cond, frase, cli, extra, plantillaIdActiva]);
  useEffect(() => {
    let vivo = true;
    setSaludoReciente(false);
    setSaludoManual(null);
    const buscar = async () => {
      const ids = post?.id
        ? [post.id]
        : (await postulantes.buscarDuplicado({ rut: cli.rut, email: cli.email, telefono: cli.telefono })).map((p) => p.id);
      for (const id of ids) {
        const historial = await interacciones.de(id);
        if (historial.some((i) => dentroDeUltimas24Horas(i.created_at) && tieneSaludoInicial(i.contenido))) {
          if (vivo) setSaludoReciente(true);
          return;
        }
      }
    };
    if (cli.nombre.trim() && (cli.telefono || cli.email || cli.rut)) buscar().catch(() => {});
    return () => { vivo = false; };
  }, [post?.id, cli.nombre, cli.telefono, cli.email, cli.rut]);
  useEffect(() => { localStorage.setItem('st-admision-modo', modo); }, [modo]);
  useEffect(() => {
    localStorage.setItem('st-admision-config-atender', JSON.stringify({
      canal, tipo, modo, plantillaId: plantillaIdActiva,
      categoria: modo === 'remarketing' ? 'remarketing' : tipo,
      fecha: new Date().toISOString(),
    }));
  }, [canal, tipo, modo, plantillaIdActiva]);
  useEffect(() => {
    const incoming = Object.fromEntries(Object.keys(NUEVO).map((k) => [k, params.get(k) ?? '']));
    const vieneDelCrm = Boolean(incoming.nombre || incoming.telefono || incoming.email || params.get('programa') || params.get('flujo'));
    if (!vieneDelCrm) return;
    const tipoEntrante = tipoDeUrl(params) || 'propuesta';
    const esRemarketing = tipoEntrante === 'remarketing';
    const canalEntrante = params.get('canal') || 'whatsapp';
    const memoria = leerConfiguracionAtender();
    const plantillaEntrante = params.get('plantilla') || (
      memoria.canal === canalEntrante && memoria.categoria === tipoEntrante
        ? memoria.plantillaId || '' : ''
    );
    nuevoCliente();
    setCli({ ...NUEVO, ...incoming });
    setPost(null);
    setBuscaP('');
    setQ('');
    setCarreraCrm(params.get('programa') || '');
    setCarreraId(params.get('c') || null);
    setCanal(canalEntrante);
    setTipo(tipoEntrante);
    setModo(esRemarketing ? 'remarketing' : 'troncal');
    setFrase(params.get('mensaje') || '');
    setPlantillaIdActiva(plantillaEntrante);
  }, [queryKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const programa = params.get('programa');
    // Se busca una sola vez por cliente: si el ejecutivo presiona "Cambiar", no se vuelve a elegir sola.
    if (carreraId || !programa || !carreras.length || !conValores || programaResuelto.current === queryKey) return;
    programaResuelto.current = queryKey;
    const encontrada = encontrarCarrera(carreras, programa, conValores);
    if (encontrada) setCarreraId(encontrada.id);
    else if (carreras.some((c) => esOnline(c) && normalizarTexto(c.nombre).includes(normalizarTexto(programa)))) setQ(programa);
  }, [carreras, carreraId, params, queryKey, conValores]);
  useEffect(() => {
    // Lo que pide el enlace (por ejemplo "Contactar" o el CRM) manda sobre lo recordado.
    if (params.get('mensaje') || tipoDeUrl(params)) return;
    const clave = cli.telefono || cli.email;
    if (!clave || frase) return;
    try {
      const memoria = JSON.parse(localStorage.getItem(`st-admision-memoria-${clave}`) || 'null');
      if (memoria?.modo) setModo(memoria.modo);
      if (memoria?.tipo) setTipo(memoria.tipo);
      if (memoria?.plantillaId) setPlantillaIdActiva(memoria.plantillaId);
      if (memoria?.frase) setFrase(memoria.frase);
    } catch {}
  }, [cli.telefono, cli.email]); // eslint-disable-line react-hooks/exhaustive-deps

  function cambiarModo(nuevo) {
    const categoria = nuevo === 'remarketing' ? 'remarketing' : 'primer_contacto';
    elegirPlantilla(plantillaPara(plantillas, canal, categoria) ?? { id: '', categoria });
  }
  function elegirPlantilla(p) {
    setPlantillaIdActiva(p.id);
    // "Cotización" es la propuesta con valores: abre descuentos, totales y PDF.
    setTipo(p.categoria === 'cotizacion' ? 'propuesta' : p.categoria);
    setModo(p.categoria === 'remarketing' ? 'remarketing' : 'troncal');
    setFrase('');
    setEditado(null); // el botón siempre responde, aunque se estuviera editando otro texto
  }
  function guardarMemoria() {
    const clave = cli.telefono || cli.email;
    if (!clave) return;
    localStorage.setItem(`st-admision-memoria-${clave}`, JSON.stringify({ modo, tipo, frase, plantillaId: plantillaActiva?.id || '', carrera: carrera?.nombre || '', fecha: new Date().toISOString() }));
  }

  // Ficha de la carrera (imagen base + logo + valores con descuento), compuesta en el momento.
  // Con trato femenino se usa la foto con una mujer, si la carrera la tiene.
  const generoFicha = cli.nombre.trim() ? (generoPostulante(cli) ?? 'n') : 'n';
  // Adjuntos elegidos por el ejecutivo, solo para este envío. La ficha queda marcada por defecto
  // al seleccionar una carrera, también en propuestas con valores; se puede quitar manualmente.
  const [conFicha, setConFicha] = useState(false);
  const [conMalla, setConMalla] = useState(true);
  useEffect(() => { setConFicha(Boolean(carreraId)); setConMalla(true); }, [tipo, canal, carreraId]);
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
  useEffect(() => { let vivo = true; setMalla(null); const car = carreras.find((c) => c.id === carreraId); if (car) cargarMalla(car).then((m) => { if (vivo) setMalla(m); }).catch(() => {}); return () => { vivo = false; }; }, [carreras, carreraId]);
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
    nuevoCliente();
    setPost(p);
    setCli({ ...NUEVO, nombre: p.nombre ?? '', telefono: p.telefono ?? '', email: p.email ?? '', rut: p.rut ?? '', genero: p.genero ?? '' });
    setCarreraId(p.carrera_id || null); // nunca arrastrar la carrera del cliente anterior
    setBuscaP('');
  }

  const carrera = carreras.find((c) => c.id === carreraId) ?? null;
  const valor = elegirValor(valores, {});
  const k = calcular(valor, cond);
  const tipoInfo = TIPOS.find((t) => t.id === tipo);
  const tieneValores = (id) => Boolean(conValores?.has(id));
  const opciones = useMemo(() => {
    const n = normalizarTexto(q);
    return carreras.filter((c) => esOnline(c) && (!n || normalizarTexto(`${c.nombre} ${c.titulo ?? ''} ${c.institucion}`).includes(n)))
      .sort((a, b) => Number(tieneValores(b.id)) - Number(tieneValores(a.id)) || a.nombre.localeCompare(b.nombre, 'es')).slice(0, 60);
  }, [carreras, q, conValores]); // eslint-disable-line react-hooks/exhaustive-deps
  const coinciden = buscaP.length > 1 ? lista.filter((p) => normalizarTexto(`${p.nombre} ${p.rut ?? ''} ${p.telefono ?? ''}`).includes(normalizarTexto(buscaP))).slice(0, 6) : [];

  const postulante = { ...(post ?? {}), ...cli, ...(carreraCrm ? { carrera_texto: carreraCrm } : {}) };
  const mensajesCanal = useMemo(() => plantillas.filter((p) => p.canal === canal).sort(ordenarPlantillas), [plantillas, canal]);
  const mensajesTroncal = mensajesCanal.filter((p) => p.categoria !== 'remarketing');
  // Outlook no tiene remarketing propio: se ofrecen los mismos textos, con asunto y firma de correo.
  const mensajesRemarketing = useMemo(() => {
    const todos = plantillas.filter((p) => p.categoria === 'remarketing').sort(ordenarPlantillas);
    const propios = todos.filter((p) => p.canal === canal);
    return propios.length ? propios : todos;
  }, [plantillas, canal]);
  // La plantilla que realmente se usa es la que se marca en los botones.
  const plantillaActiva = tipo === 'propuesta'
    ? (() => { const l = mensajesCanal.filter((p) => ['propuesta', 'cotizacion'].includes(p.categoria)); return l.find((p) => p.id === plantillaIdActiva) ?? l[0]; })()
    : plantillaPara(plantillas, canal, tipo, plantillaIdActiva);
  const plantillaId = plantillaActiva?.id ?? '';
  // En remarketing basta el nombre de la carrera que trae el CRM, aunque no esté en el catálogo online.
  const faltaCarrera = tipoInfo?.necesitaCarrera && !carrera && !(tipo === 'remarketing' && carreraCrm);
  const falta = !cli.nombre.trim() ? 'el nombre del postulante (paso 1)' : faltaCarrera ? 'elegir la carrera (paso 2)' : null;
  // Las plantillas deben salir completas y limpias. La frase libre solo corresponde
  // a propuestas; en los mensajes categorizados nunca se antepone texto heredado.
  const gen = falta ? null : generar({ tipo, canal, postulante, carrera, valores, perfil, plantillas, condiciones: cond, mensaje: tipo === 'propuesta' ? frase : '', extra: { ...extra, plantilla_id: plantillaId } });
  const vacio = (v) => (Array.isArray(v) ? v.length === 0 : !String(v ?? '').trim());
  const pendientes = (gen?.pide ?? []).filter((x) => !x.opcional && vacio(x.valor));
  // Nunca dejar enviar un mensaje con "[carrera]" sin completar.
  const sinCarrera = (gen?.faltan ?? []).some((x) => /carrera|valores/i.test(x));
  const bloqueo = editado !== null ? '' : sinCarrera ? 'Este mensaje nombra la carrera: elígela en el paso 2.'
    : pendientes.length ? `Completa en el paso 3: ${pendientes.map((x) => x.label.toLowerCase()).join(', ')}.` : '';
  const textoBase = editado ?? gen?.texto ?? '';
  const omitirSaludo = saludoManual === null ? saludoReciente : saludoManual;
  const texto = omitirSaludo ? quitarSaludoInicial(textoBase) : textoBase;

  async function registrar(medio) {
    const turno = cliente.current;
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
    if (turno !== cliente.current) return p; // ya se cargó otro cliente: queda registrado, sin tocar la pantalla
    if (tieneSaludoInicial(texto)) setSaludoReciente(true);
    setPost(p);
    setListo({ post: p });
    postulantes.lista().then(setLista);
    return p;
  }

  // Evita dobles clics y que un error deje la pantalla esperando para siempre.
  const accion = (fn) => async () => {
    if (enCurso.current) return;
    const turno = cliente.current;
    enCurso.current = true;
    setOcupado(true);
    try { await fn(turno); }
    catch (e) {
      const motivo = `No se pudo completar: ${e?.message || 'error inesperado'}`;
      avisar(motivo);
      if (turno === cliente.current) setEnvio({ ok: false, motivo });
    } finally {
      if (turno === cliente.current) { enCurso.current = false; setOcupado(false); }
    }
  };

  async function enviarWsp(turno) {
    if (celular) {
      const archivos = [conFicha && ficha && carrera && new File([ficha.blob], `${carrera.nombre}.png`, { type: 'image/png' }), conMalla && malla && new File([malla.blob], malla.nombre, { type: 'application/pdf' })];
      const c = await compartirEnCelular(texto, archivos);
      avisar(c.motivo);
      if (c.ok) await registrar('whatsapp');
      return;
    }
    setEnvio({ ok: null, motivo: 'Preparando el mensaje…' });
    // Se compone al enviar: así la ficha siempre corresponde a la carrera y los valores en pantalla.
    const blob = conFicha && carrera ? await componerFicha({ carrera, valor: tipo === 'propuesta' ? valor : null, condiciones: cond, estilo, genero: generoFicha }).catch(() => ficha?.blob ?? null) : null;
    const fichaEnvio = blob ? { blob } : null;
    // La malla puede seguir cargando: se espera en vez de omitirla.
    const mallaEnvio = conMalla && carrera ? (malla ?? await cargarMalla(carrera).catch(() => null)) : null;
    const imagen = conFicha && fichaEnvio ? { datos: await blobABase64(fichaEnvio.blob), tipo: 'image/png', nombre: `${carrera.nombre}.png` } : null;
    const documento = mallaEnvio ? { datos: await blobABase64(mallaEnvio.blob), tipo: 'application/pdf', nombre: mallaEnvio.nombre } : null;
    if (turno !== cliente.current) return;
    setEnvio({ ok: null, motivo: 'Abriendo el chat en tu WhatsApp…' });
    const r = await enviarWhatsApp(cli.telefono, texto, imagen, documento);
    if (turno === cliente.current) setEnvio(r);
    avisar(r.motivo);
    // Si WhatsApp falló no hubo contacto: no se anota en el historial ni se quita el saludo al reintentar.
    if (r.ok || r.sinExtension) await registrar('whatsapp');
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
  // Estos cuatro banners son de la campaña de Administración Pública.
  // No deben aparecer automáticamente en carreras distintas.
  const bannersDeCampana = /administraci[oó]n p[uú]blica/i.test(carrera?.nombre ?? '') ? banners : [];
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
            <div className="elegido"><b>{post.nombre}</b><button className="link" onClick={() => { nuevoCliente(); setPost(null); setCli(NUEVO); }}>Cambiar</button></div>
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
            <div className="elegido"><span className="badge">{carrera.institucion}</span><b>{carrera.nombre}</b><button className="link" onClick={() => { setCarreraId(null); setCarreraCrm(''); setQ(''); }}>Cambiar</button></div>
          ) : <>
            {carreraCrm && carreras.length > 0 && conValores && <p className="nota-p">El CRM indica «{carreraCrm}». No encontré una coincidencia segura en el catálogo online: elige la carrera de la lista para incluir ficha, valores y malla.</p>}
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Escribe la carrera" />
            <div className="programas">
              {opciones.map((c) => (
                <button key={c.id} className="programa" onClick={() => setCarreraId(c.id)}>
                  <span className="badge">{c.institucion}</span>
                  <span className="p-nombre">{c.nombre}</span>
                  <span className="p-meta">{[duracionTexto(c), c.modalidades?.join(', ')].filter(Boolean).join(' · ')}{tieneValores(c.id) ? ' · con valores' : ''}</span>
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
                {mensajesTroncal.map((p) => <button key={p.id} type="button" className={`mensaje-opcion mensaje-opcion-${p.categoria} ${plantillaId === p.id ? 'on' : ''}`} onClick={() => elegirPlantilla(p)}>{p.nombre}</button>)}
              </div>
            </div>
            <div className="mensajes-atender-col mensajes-atender-remarketing">
              <div className="mensajes-atender-cab"><b>Remarketing</b><span>{mensajesRemarketing.length}</span></div>
              <div className="mensajes-atender-lista">
                {mensajesRemarketing.map((p) => <button key={p.id} type="button" className={`mensaje-opcion mensaje-opcion-${p.categoria} ${plantillaId === p.id ? 'on' : ''}`} onClick={() => elegirPlantilla(p)}>{p.nombre}</button>)}
              </div>
            </div>
          </div>
          {falta && <p className="nota-p">Para ver este mensaje falta {falta}.</p>}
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
          {tieneSaludoInicial(textoBase) && <label className="check saludo-control"><input type="checkbox" checked={omitirSaludo} onChange={(e) => setSaludoManual(e.target.checked)} /> Quitar saludo inicial{saludoReciente ? ' (ya hubo contacto en las últimas 24 horas)' : ''}</label>}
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
              <button className="btn wsp grande" disabled={ocupado || (!celular && !telefonoWhatsApp(cli.telefono)) || Boolean(bloqueo)} onClick={accion(enviarWsp)} title={celular || telefonoWhatsApp(cli.telefono) ? '' : 'Agrega el teléfono en el paso 1'}><Icono n="whatsapp" /> {celular ? 'Compartir en WhatsApp' : ocupado ? 'Preparando…' : 'Enviar por WhatsApp'}</button>
              <button className="btn" disabled={ocupado || Boolean(bloqueo)} onClick={accion(copiar)}><Icono n="copiar" t={16} /> Copiar mensaje</button>
              {ficha && carrera && <button className="btn" disabled={Boolean(bloqueo)} onClick={copiarFicha}><Icono n="copiar" t={16} /> Copiar ficha PNG</button>}
              {ficha && carrera && <a className="btn" href={ficha.url} download={`${carrera.nombre}.png`}><Icono n="documento" t={16} /> Descargar ficha</a>}
            </> : <>
              <button className="btn pri grande" disabled={ocupado || Boolean(bloqueo)} onClick={accion(abrirOutlook)}><Icono n="correo" /> Abrir en Outlook</button>
              <button className="btn" disabled={ocupado || Boolean(bloqueo)} onClick={accion(copiar)}><Icono n="copiar" t={16} /> Copiar correo</button>
            </>}
            {tipo === 'propuesta' && carrera && <button className="btn" disabled={ocupado} onClick={accion(pdf)}><Icono n="documento" t={16} /> Propuesta en PDF</button>}
            {editado === null ? <button className="btn" onClick={() => setEditado(texto)}><Icono n="editar" t={16} /> Editar texto</button> : <button className="btn" onClick={() => setEditado(null)}>Volver al texto original</button>}
          </div>
          {bloqueo && <p className="nota-p">{bloqueo}</p>}
          {canal === 'whatsapp' && !telefonoWhatsApp(cli.telefono) && <p className="nota-p">Para enviar por WhatsApp agrega el teléfono en el paso 1.</p>}
          {envio && canal === 'whatsapp' && <p className={`envio-wsp ${envio.ok === false ? 'error' : envio.ok ? 'ok' : ''}`}>{envio.ok === false ? 'WhatsApp: ' : ''}{envio.motivo}</p>}
          {listo && (
            <div className="hecho">
              <Icono n="check" /> <span>Guardado en el historial de <Link to={`/postulantes/${listo.post.id}`}>{listo.post.nombre}</Link>. ¿Cuándo lo vuelves a contactar?</span>
              <div className="fila">{[['Mañana', 1], ['En 3 días', 3], ['En una semana', 7]].map(([t, d]) => <button key={d} className="btn peq" onClick={accion(() => proximo(d))}>{t}</button>)}</div>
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
