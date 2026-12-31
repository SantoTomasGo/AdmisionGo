/* global __VERSION_WEB__ */
import { descuentoCampana, fechaCorta, guardarPromo } from '../lib/campana.js';
import { configDe, guardarLocal } from '../lib/configPlantilla.js';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { catalogo, postulantes, propuestas, interacciones, perfil as perfilApi, modoLocal } from '../lib/datos.js';
import '../theme/atender.css';
import { useApp, EstadoDato } from '../components/comunes.jsx';
import BeneficioCliente from '../components/BeneficioCliente.jsx';
import Icono from '../components/Icono.jsx';
import PanelGuia from '../components/PanelGuia.jsx';
import BuscadorEnviar from '../components/BuscadorEnviar.jsx';
import { TIPOS, generar, ordenarPlantillas, plantillaPara, datosSinCompletar, invitaCorreo, ponerLineaAdjunto } from '../lib/mensajes.js';
import { componerFicha, blobABase64, fichaGeneral, ESTILOS_FICHA, ESTILO_FICHA_DEFECTO } from '../lib/ficha.js';
import { componerCotizacion, nombrePdfCotizacion } from '../lib/cotizacionPdf.js';
import { calcular } from '../lib/propuesta.js';
import { elegirValor, avisoValor, duracionTexto } from '../lib/plantillas.js';
import { DESC } from '../lib/descuentos.js';
import { htmlCorreo, imagenBotonWhatsapp, armarEml, abrirEnOutlook, abrirEnOutlookWeb, nombreEml, logoPng, ESTILOS_CORREO, ESTILO_CORREO_DEFECTO } from '../lib/correo.js';
import { componerBannerCorreo, BANNERS } from '../lib/bannerCorreo.js';
import { usarRecomendadas } from '../lib/preferencias.js';

import { copiarHtml, copiarImagen, copiarTexto } from '../lib/portapapeles.js';
import { textoAHtmlRico, textoLimpio, htmlSimple, htmlAPng, imagenesEnLinea, blobADataUrl, fondoOpaco, paraOutlook } from '../lib/copiarCorreo.js';
import { enviarWhatsApp, puedeCompartir, compartirEnCelular, leerChatWsp } from '../lib/whatsapp.js';
import { consultaParaClaude } from '../lib/proyectoClaude.js';
import { PieClaude, copiarYAbrirClaude } from '../components/BotonClaude.jsx';
import { historialParaClaude } from '../lib/historialClaude.js';
import { cargarMalla } from '../lib/malla.js';
import { encontrarCarrera, esOnline } from '../lib/carreras.js';
import { normalizarTexto, pesos, telefonoWhatsApp, INSTITUCIONES, primerNombre, busquedaTelefono, sinEmojis } from '../lib/formato.js';
import { validarRut, normalizarRut } from '../lib/rut.js';
import { capitalizar, generoPostulante } from '../lib/nombres.js';
import { dentroDeUltimas24Horas, quitarSaludo, tieneSaludoInicial, tienePresentacion, quitarPresentacion, ponerPresentacion } from '../lib/saludos.js';
import { enDias } from '../lib/seguimiento.js';

// Número chileno sin espacios (+569XXXXXXXX); si no calza, se deja como está.
const telLimpio = (v) => { const d = String(v ?? '').replace(/\D/g, ''); return (d.length === 9 && d.startsWith('9')) || (d.length === 11 && d.startsWith('569')) ? `+56${d.slice(-9)}` : String(v ?? ''); };
const NUEVO = { nombre: '', telefono: '', telefono2: '', email: '', rut: '', genero: '', mes_interes: '', anio_interes: '' };
// Sin cliente real cargado, la pantalla muestra siempre un cliente de ejemplo con el número de prueba de Eduardo
// (autorizado por él, 23-12-2026), para que cada ejecutivo vea y configure el flujo completo.
// 23-12-2026 (Eduardo): el ejemplo viene completo, sin nada ambiguo. Correo en example.com (dominio reservado,
// nunca llega a nadie) y RUT de prueba 11.111.111-1. Además se elige sola una carrera Online (ver efecto abajo).
const EJEMPLO = { ...NUEVO, nombre: 'Camila Rojas', telefono: '+56927690949', email: 'camila.rojas@example.com', rut: '11.111.111-1', genero: 'f', mes_interes: 'Marzo', anio_interes: '2027' };
const esEjemplo = (c) => c.nombre === EJEMPLO.nombre && c.telefono === EJEMPLO.telefono;
const leerConfiguracionAtender = () => {
  try { return JSON.parse(localStorage.getItem('st-admision-config-atender') || 'null') || {}; } catch { return {}; }
};
// Memoria por canal (23-12-2026): el masivo usa lo último elegido para WhatsApp y, aparte, para correo.
const leerConfiguracionCanal = (canal) => {
  try { const c = JSON.parse(localStorage.getItem(`st-admision-config-atender-${canal}`) || 'null'); if (c) return c; } catch { /* sigue */ }
  const g = leerConfiguracionAtender();
  return g.canal === canal ? g : {};
};
// Los checks recuerdan la última elección del ejecutivo (en este navegador).
const leerAdjuntos = () => { try { return { ficha: true, malla: true, ...JSON.parse(localStorage.getItem('st-admision-adjuntos') || '{}') }; } catch { return { ficha: true, malla: true }; } };
const guardarAdjunto = (k, v) => localStorage.setItem('st-admision-adjuntos', JSON.stringify({ ...leerAdjuntos(), [k]: v }));
// "Quitar saludo inicial" se recuerda por contacto durante 24 horas (después vuelve el saludo).
// promo sin valor: parte desactivada (Eduardo, 30-12-2026); ?promo=1 la trae marcada solo si el masivo la eligió.
const SIN_CONDICIONES = { descArancel: '', descMatricula: '', validez: 24 };
const tipoDeUrl = (params) => {
  const t = params.get('remarketing') === '1' ? 'remarketing' : params.get('tipo');
  return t === 'cotizacion' ? 'propuesta' : t;
};
const escHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// Vista previa con el formato que WhatsApp muestra (*negrita*, _cursiva_, ~tachado~).
const vistaWsp = (t) => escHtml(t).replace(/\*([^*\n]+)\*/g, '<b>$1</b>').replace(/(^|\s)_([^_\n]+)_/g, '$1<i>$2</i>').replace(/~([^~\n]+)~/g, '<s>$1</s>').replace(/(https?:\/\/\S+)/g, '<u>$1</u>');

// El CRM a veces trae la carrera como "Sin especificar": eso no es una carrera.
const programaCrm = (v) => { const t = String(v ?? '').trim(); return /^(sin especificar|no especificad[ao]|no especifica|sin informaci[oó]n|sin carrera|n\/?a|ninguna?|-+|—|undefined|null)$/i.test(t) || /\[object/i.test(t) ? '' : t; };

// La plantilla elegida a mano se recuerda por pestaña y tipo (Eduardo, 30-12-2026: «se cambia solo al botón de
// comenzar matrícula, me aburre eso»): si la de la pantalla no sirve en esta pestaña o tipo, vuelve la que elegiste,
// nunca una sugerida (la propia, la favorita o la primera de la lista).
const CLAVE_ELEGIDAS = 'st-admision-plantilla-elegida';
const leerElegidas = () => { try { return JSON.parse(localStorage.getItem(CLAVE_ELEGIDAS) || '{}') || {}; } catch { return {}; } };
const elegidaDe = (canal, tipo) => { const m = leerElegidas(); return m[`${canal}|${tipo}`] || m[`*|${tipo}`] || ''; };
const guardarElegida = (canal, tipo, id) => { try { const m = leerElegidas(); m[`${canal}|${tipo}`] = id; m[`*|${tipo}`] = id; localStorage.setItem(CLAVE_ELEGIDAS, JSON.stringify(m)); } catch { /* sin almacenamiento */ } };

export default function Atender() {
  const { carreras, perfil, setPerfil, plantillas, avisar } = useApp();
  const estilo = perfil?.estilo_ficha ?? ESTILO_FICHA_DEFECTO;
  // El diseño del correo se elige aparte del estilo de la ficha de WhatsApp.
  const estiloCorreo = perfil?.estilo_correo ?? ESTILO_CORREO_DEFECTO;
  const estiloBanner = perfil?.estilo_banner ?? 'auto';
  const nav = useNavigate();
  const [params] = useSearchParams();
  const queryKey = params.toString();
  const configuracionInicial = leerConfiguracionAtender();
  const [lista, setLista] = useState([]);
  const [post, setPost] = useState(null); // postulante existente
  const [verTel2, setVerTel2] = useState(false);
  const [cli, setCli] = useState(() => (Object.keys(NUEVO).some((k) => params.get(k)) ? { ...NUEVO, ...Object.fromEntries(Object.keys(NUEVO).map((k) => [k, params.get(k) ?? ''])) } : EJEMPLO));
  const [buscaP, setBuscaP] = useState('');
  const [q, setQ] = useState('');
  const [verCarreras, setVerCarreras] = useState(false);
  const [carreraId, setCarreraId] = useState(params.get('c'));
  const [valores, setValores] = useState([]);
  const [conValores, setConValores] = useState(null); // null = todavía cargando
  const [canal, setCanal] = useState(() => params.get('canal') || (leerAdjuntos().flujoUno2?.medioWeb === false ? 'outlook' : configuracionInicial.canal) || 'whatsapp');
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
  const [slotBarra, setSlotBarra] = useState(null);
  useEffect(() => { setSlotBarra(document.getElementById('barra-slot')); }, []);
  const [frase, setFrase] = useState(() => params.get('mensaje') ?? '');
  const [plantillaIdActiva, setPlantillaIdActiva] = useState(() => params.get('plantilla') || configuracionInicial.plantillaId || '');
  const [extra, setExtra] = useState({});
  const [editado, setEditado] = useState(null);
  // 2.5 Deshacer / Rehacer (Eduardo, 28-12-2026): guarda los estados del texto del mensaje.
  const histTexto = useRef({ atras: [], adelante: [], previo: null, mover: false });
  useEffect(() => {
    const h = histTexto.current;
    if (h.mover) { h.mover = false; h.previo = editado; return undefined; }
    const t = setTimeout(() => { if (h.previo !== editado) { h.atras.push(h.previo); if (h.atras.length > 80) h.atras.shift(); h.adelante = []; h.previo = editado; setVerHist((n) => n + 1); } }, 500);
    return () => clearTimeout(t);
  }, [editado]);
  const [, setVerHist] = useState(0);
  const deshacer = () => { const h = histTexto.current; if (!h.atras.length) return; h.adelante.push(editado); h.mover = true; setEditado(h.atras.pop()); setVerHist((n) => n + 1); };
  const rehacer = () => { const h = histTexto.current; if (!h.adelante.length) return; h.atras.push(editado); h.mover = true; setEditado(h.adelante.pop()); setVerHist((n) => n + 1); };
  // Texto propio (editado o pegado desde la IA): se conserva al ver la vista previa y al cambiar datos del
  // cliente o la carrera; solo se descarta con «Descartar cambios» o al elegir otra plantilla.
  const [editorAbierto, setEditorAbierto] = useState(false);
  const textoPropio = useRef(false);
  const formatoIA = (t) => String(t || '').replace(/\r/g, '').replace(/\*\*(.+?)\*\*/g, '*$1*').replace(/__(.+?)__/g, '_$1_').replace(/^#{1,6}\s*/gm, '').replace(/\n{3,}/g, '\n\n').trim();
  const pegarRespuestaIA = async () => {
    let t = '';
    try { t = formatoIA(await navigator.clipboard.readText()); } catch { /* sin permiso */ }
    textoPropio.current = true;
    setEditado(t || '');
    // Se ve al instante en la vista previa (reemplaza lo anterior); el editor se abre solo si no había nada copiado.
    setEditorAbierto(!t);
  };
  const [listo, setListo] = useState(null);
  const [envio, setEnvio] = useState(null); // respuesta real de la extensión
  const [saludoReciente, setSaludoReciente] = useState(false);
  const [presManual, setPresManual] = useState(null); // null = va con el saludo
  const [saludoManual, setSaludoManual] = useState(null); // null = decisión automática según el historial
  const [carreraCrm, setCarreraCrm] = useState(''); // carrera tal como viene del CRM
  const [ocupado, setOcupado] = useState(false);
  const enCurso = useRef(false);
  const antesCotizar = useRef(null); // mensaje que estaba elegido antes de abrir el cotizador
  // Con el cliente de ejemplo se elige una carrera Online una sola vez, para que ficha, mensaje y banner se vean completos.
  const ejemploConCarrera = useRef(false);
  useEffect(() => {
    if (ejemploConCarrera.current || carreraId || !carreras.length || !esEjemplo(cli)) return;
    const online = carreras.filter((c) => (c.modalidades ?? []).some((m) => /online/i.test(m)));
    const c = online.find((x) => /administraci[oó]n de empresas/i.test(x.nombre)) ?? online[0] ?? carreras[0];
    ejemploConCarrera.current = true;
    if (c) setCarreraId(c.id);
  }, [carreras, carreraId, cli]);
  // Posición del scroll de la vista previa del correo: se conserva al recalcular (cotizador, checks).
  const scrollCorreo = useRef(0);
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
    histTexto.current = { atras: [], adelante: [], previo: null, mover: true }; // otro cliente: el historial de Deshacer no se mezcla
    setExtra({});
    setCond(SIN_CONDICIONES); // los descuentos son de cada cliente
    setCarreraCrm('');
    setConFicha(leerAdjuntos().ficha);
    setConMalla(leerAdjuntos().malla);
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
  useEffect(() => { if (!textoPropio.current) setEditado(null); setListo(null); }, [carreraId, canal, tipo, cond, frase, cli, extra, plantillaIdActiva]);
  useEffect(() => {
    let vivo = true;
    setSaludoReciente(false);
    // Cada cliente parte con saludo y presentación marcados: ya no se recuerda lo desmarcado (30-12-2026).
    setSaludoManual(null);
    setPresManual(null);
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
    const conf = JSON.stringify({
      canal, tipo, modo, plantillaId: plantillaIdActiva,
      categoria: modo === 'remarketing' ? 'remarketing' : tipo,
      fecha: new Date().toISOString(),
    });
    localStorage.setItem('st-admision-config-atender', conf);
    localStorage.setItem(`st-admision-config-atender-${canal}`, conf);
  }, [canal, tipo, modo, plantillaIdActiva]);
  useEffect(() => {
    const incoming = Object.fromEntries(Object.keys(NUEVO).map((k) => [k, params.get(k) ?? '']));
    const vieneDelCrm = Boolean(incoming.nombre || incoming.telefono || incoming.email || params.get('programa') || params.get('flujo'));
    if (!vieneDelCrm) return;
    // Lo que el CRM pide explícitamente manda; lo que no pide se toma de la última configuración del ejecutivo.
    const tipoPedido = tipoDeUrl(params);
    const memoria = leerConfiguracionCanal(params.get('canal') || leerConfiguracionAtender().canal || 'whatsapp');
    const tipoEntrante = tipoPedido || memoria.tipo || 'propuesta';
    const esRemarketing = tipoPedido ? tipoPedido === 'remarketing' : (memoria.modo === 'remarketing');
    const canalEntrante = params.get('canal') || memoria.canal || 'whatsapp';
    const plantillaEntrante = params.get('plantilla') || (
      memoria.canal === canalEntrante && (!tipoPedido || memoria.categoria === tipoEntrante)
        ? memoria.plantillaId || '' : ''
    );
    nuevoCliente();
    setCli({ ...NUEVO, ...incoming });
    setPost(null);
    setBuscaP('');
    setQ('');
    setCarreraCrm(programaCrm(params.get('programa')));
    setCarreraId(params.get('c') || null);
    setCanal(canalEntrante);
    setTipo(tipoEntrante);
    setModo(esRemarketing ? 'remarketing' : 'troncal');
    setFrase(params.get('mensaje') || '');
    setPlantillaIdActiva(plantillaEntrante);
    // Texto editado en AdmisionGo Móvil (Eduardo, 25-12-2026): es obligatoriamente lo que se envía al cliente.
    // Malla pendiente: solo la malla con su línea corta; nunca un texto anterior.
    const textoMovil = params.get('adjunto') === 'malla' ? '' : params.get('textofinal');
    textoPropio.current = Boolean(textoMovil);
    if (textoMovil) setEditado(textoMovil);
    const vig = params.get('validez') === null ? NaN : Number(params.get('validez'));
    if ([0, 24, 48].includes(vig)) setCond((c) => ({ ...c, validez: vig }));
  }, [queryKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const programa = programaCrm(params.get('programa'));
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

  function elegirPlantilla(p) {
    setPlantillaIdActiva(p.id);
    guardarElegida(canal, p.categoria === 'cotizacion' ? 'propuesta' : p.categoria, p.id);
    // "Cotización" es la propuesta con valores: abre descuentos, totales y PDF.
    setTipo(p.categoria === 'cotizacion' ? 'propuesta' : p.categoria);
    setModo(p.categoria === 'remarketing' ? 'remarketing' : 'troncal');
    setFrase('');
    setEditado(null); textoPropio.current = false; setEditorAbierto(false); // el botón siempre responde, aunque se estuviera editando otro texto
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
  const [ordenPropio, setOrdenPropio] = useState(() => { try { return JSON.parse(localStorage.getItem('st-admision-orden-plantillas') || '{}') || {}; } catch { return {}; } });
  const guardarOrdenPropio = (o) => { setOrdenPropio(o); localStorage.setItem('st-admision-orden-plantillas', JSON.stringify(o)); };
  const arrastrando = useRef(null);
  const [conFicha, setConFicha] = useState(false);
  const [conMalla, setConMalla] = useState(true);
  const [soloAdjuntos, setSoloAdjuntos] = useState(false); // envía solo la malla y/o la ficha con una línea corta
  const [outlookWeb, setOutlookWeb] = useState(() => leerAdjuntos().outlookWeb2 !== false); // por defecto activo (decisión de Eduardo, 22-12-2026)
  // Uno a uno semiautomático (lo elige el ejecutivo): el correo de Outlook web se envía solo y/o
  // el CRM tipifica solo como Contactado apenas se confirma el envío.
  const [correoSolo, setCorreoSolo] = useState(() => leerAdjuntos().correoSolo2 !== false);
  // Flujo uno a uno: qué hace la extensión sola después del primer envío (lo elige el ejecutivo; se recuerda).
  // Por defecto todo activo; tipificar es obligatorio siempre (decisión de Eduardo, 22-12-2026).
  const [flujo, setFlujo] = useState(() => ({ wspAuto: true, wspCrm: true, correo: true, cerrar: true, abierto: true, ...(leerAdjuntos().flujoUno2 || {}), tipificar: true }));
  const cambiarFlujo = (k, v) => { const n = { ...flujo, [k]: v, tipificar: true }; setFlujo(n); guardarAdjunto('flujoUno2', n); };
  // El canal que está a la vista siempre está entre los medios elegidos (si llega otro desde el CRM o Bandejas, se suma).
  useEffect(() => {
    if (canal === 'whatsapp' && flujo.medioWeb === false) setFlujo((f) => ({ ...f, medioWeb: true }));
    if (canal === 'outlook' && !flujo.correo) setFlujo((f) => ({ ...f, correo: true }));
  }, [canal]); // eslint-disable-line react-hooks/exhaustive-deps
  const avisarFlujo = () => {
    if (params.get('auto') === '1' || celular) return;
    window.postMessage({ fuente: 'admision-st', tipo: 'flujo-uno', nombre: cli.nombre, telefono: cli.telefono, email: cli.email?.trim() || '', carrera: carrera?.nombre || '', plantilla: plantillaIdActiva || '', ...flujo, correo: flujo.correo && canal === 'whatsapp' && flujo.medioWeb !== false && Boolean(cli.email?.trim()), correoSolo: flujo.correo || (canal === 'outlook' && correoSolo), tipificar: true, wspAuto: canal === 'whatsapp' && flujo.wspAuto }, '*');
  };
  // La extensión lee esta preferencia en el CRM al terminar el envío.
  // 2.1 (Eduardo, 28-12-2026): ficha y malla se eligen por separado en WhatsApp y en correo.
  // 30-12-2026 (Eduardo): cada plantilla recuerda su ficha y malla (lib/configPlantilla.js); por defecto ambas marcadas.
  // «Solo adjuntos» vuelve a desmarcarse con cada cliente y cada plantilla: es siempre manual, nunca por defecto.
  useEffect(() => { const c = configDe(plantillaIdActiva, canal); setConFicha(c.ficha); setConMalla(c.malla); setSoloAdjuntos(false); }, [tipo, canal, carreraId, plantillaIdActiva, params]);
  // «Mandar la malla pendiente» (29-12-2026): llega con adjunto=malla y envía solo la malla con una línea corta.
  // Va con su propia marca (mallaPendiente), no con la casilla «Solo adjuntos», que nunca se marca sola.
  const mallaPendiente = params.get('adjunto') === 'malla';
  useEffect(() => { if (!mallaPendiente) return; setConFicha(false); setConMalla(true); }, [tipo, canal, carreraId, params, mallaPendiente]);
  // Un solo botón guarda (Eduardo, 30-12-2026): marcar o desmarcar ya no guarda solo ni pregunta por otros navegadores.
  const cambiarConfig = (campo, v) => { if (campo === 'ficha') setConFicha(v); else setConMalla(v); };
  const soloEfectivo = soloAdjuntos || mallaPendiente;
  useEffect(() => {
    let vivo = true;
    // Sin carrera elegida, la ficha general (foto propia de la lámina 13, sin valores).
    const car = carreras.find((c) => c.id === carreraId) ?? (canal === 'whatsapp' ? fichaGeneral(modo) : null);
    if (!car || !conFicha) { setFicha(null); return undefined; }
    const v = elegirValor(valores, {});
    componerFicha({ carrera: car, valor: tipo === 'propuesta' ? v : null, condiciones: cond, estilo, genero: generoFicha })
      .then((blob) => { if (vivo) setFicha((prev) => { if (prev) URL.revokeObjectURL(prev.url); return { blob, url: URL.createObjectURL(blob) }; }); })
      .catch(() => { if (vivo) setFicha(null); });
    return () => { vivo = false; };
  }, [carreras, carreraId, tipo, cond, valores, estilo, generoFicha, conFicha, canal, modo]);
  // Malla curricular oficial (PDF): se adjunta siempre que la carrera la tenga.
  const [malla, setMalla] = useState(null);
  useEffect(() => { let vivo = true; setMalla(null); const car = carreras.find((c) => c.id === carreraId); if (car) cargarMalla(car).then((m) => { if (vivo) setMalla(m); }).catch(() => {}); return () => { vivo = false; }; }, [carreras, carreraId]);
  // Logo oficial en PNG para el correo (Outlook no muestra SVG).
  const [logo, setLogo] = useState(null);
  useEffect(() => { logoPng().then((blob) => setLogo({ blob, url: URL.createObjectURL(blob) })).catch(() => {}); }, []);
  // Banner superior del correo según el contexto de la carrera (solo se arma al elegir Outlook).
  const [bannerCorreo, setBannerCorreo] = useState(null);
  useEffect(() => {
    let vivo = true;
    const car = carreras.find((c) => c.id === carreraId) ?? null;
    if (canal !== 'outlook') return undefined;
    componerBannerCorreo({ carrera: car, genero: generoFicha, modo, estilo: estiloCorreo, banner: estiloBanner })
      .then((blob) => { if (vivo && blob) setBannerCorreo((prev) => { if (prev) URL.revokeObjectURL(prev.url); return { blob, url: URL.createObjectURL(blob) }; }); })
      .catch(() => { if (vivo) setBannerCorreo(null); });
    return () => { vivo = false; };
  }, [canal, carreras, carreraId, generoFicha, modo, estiloCorreo, estiloBanner]);

  function elegirPost(p) {
    nuevoCliente(); setVerTel2(false);
    setPost(p);
    setCli({ ...NUEVO, nombre: p.nombre ?? '', telefono: p.telefono ?? '', telefono2: telLimpio(p.telefono2 ?? ''), email: p.email ?? '', rut: p.rut ?? '', genero: p.genero ?? '' });
    setCarreraId(p.carrera_id || null); // nunca arrastrar la carrera del cliente anterior
    setBuscaP('');
  }

  const carrera = carreras.find((c) => c.id === carreraId) ?? null;
  const fichaCarrera = carrera ?? (canal === 'whatsapp' ? fichaGeneral(modo) : null);
  const valor = elegirValor(valores, {});
  const k = calcular(valor, cond);
  // Campaña vigente (correo de Admisión): se propone sola en la propuesta si la carrera está en la lista.
  const campana = descuentoCampana(carrera?.nombre);
  // Promoción vigente (Eduardo, 29-12-2026): botón destacado que la incluye en el mensaje con su contexto y plazo.
  // La casilla de la promoción se recuerda (Eduardo, 29-12-2026: «quité la casilla del 35% y la puso igual»).
  // ?promo=1/0: la promoción con que partió el masivo de ese cliente (WhatsApp pendientes, terminar flujo).
  const promoUrl = params.get('promo');
  const promoOn = Boolean(campana?.porcentaje) && (cond.promo ?? (promoUrl !== null ? promoUrl === '1' : false)) !== false; // 30-12-2026: la promoción parte siempre desactivada; se marca a mano
  // Activar la promoción limpia el % elegido a mano (en esta promo la cotización va en 0%); elegir otro % la desmarca.
  const ponerPromo = (v) => guardarPromo(v) || setCond((c) => ({ ...c, promo: v, ...(v ? { descArancel: String(campana?.porcentaje ?? '') } : Number(c.descArancel) === Number(campana?.porcentaje) ? { descArancel: '' } : {}) }));
  const descUrl = params.get('desc');
  useEffect(() => {
    if (tipo !== 'propuesta') return;
    // El descuento que pidió AdmisionGo Móvil (desc=) manda; si no, la campaña vigente se propone sola.
    if (descUrl != null && descUrl !== '') setCond((c) => (c.descArancel === descUrl ? c : { ...c, descArancel: descUrl }));
    // Promoción marcada (Eduardo, 29-12-2026): la cotización lleva el descuento de la promoción en los números.
    else if (campana && cond.promo === true) setCond((c) => (c.descArancel ? c : { ...c, descArancel: String(campana.porcentaje) }));
  }, [carrera?.id, tipo, campana?.porcentaje, descUrl]); // eslint-disable-line react-hooks/exhaustive-deps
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
  // Compartidos (Eduardo, 29-12-2026): sirven igual en troncal y en remarketing; van en una fila del ancho de ambas columnas.
  const COMPARTIDAS = ['cotizacion', 'beneficios', 'objeciones', 'consultas', 'matricula', 'recordatorio', 'cierre'];
  const mensajesCompartidos = mensajesCanal.filter((p) => COMPARTIDAS.includes(p.categoria));
  const mensajesTroncal = mensajesCanal.filter((p) => p.categoria !== 'remarketing' && !COMPARTIDAS.includes(p.categoria));
  // Outlook no tiene remarketing propio: se ofrecen los mismos textos, con asunto y firma de correo.
  const mensajesRemarketing = useMemo(() => {
    const todos = plantillas.filter((p) => p.categoria === 'remarketing').sort(ordenarPlantillas);
    const propios = todos.filter((p) => p.canal === canal);
    // Si las del canal son solo «para elegir» (Masivo Jeannette), se muestran junto a las del otro canal.
    return propios.every((p) => p.noPorDefecto) ? [...propios, ...todos.filter((p) => p.canal !== canal && !propios.some((q) => q.nombre === p.nombre))] : propios;
  }, [plantillas, canal]);
  // La plantilla que realmente se usa es la que se marca en los botones.
  const plantillaActiva = tipo === 'propuesta'
    ? (() => { const l = mensajesCanal.filter((p) => ['propuesta', 'cotizacion'].includes(p.categoria)); return l.find((p) => p.id === plantillaIdActiva) ?? l[0]; })()
    : plantillaPara(plantillas, canal, tipo, plantillaIdActiva, elegidaDe(canal, tipo));
  const plantillaId = plantillaActiva?.id ?? '';
  // En remarketing basta el nombre de la carrera que trae el CRM, aunque no esté en el catálogo online.
  // Sin carrera, el remarketing igual sale si la plantilla no la nombra (p. ej. "Retomar contacto" sin carrera);
  // si la nombra, el bloqueo de más abajo pide elegirla.
  const faltaCarrera = tipoInfo?.necesitaCarrera && !carrera && tipo !== 'remarketing';
  const falta = !cli.nombre.trim() ? 'el nombre del postulante (paso 1)' : faltaCarrera && editado === null ? 'elegir la carrera (paso 2)' : null;
  // Las plantillas deben salir completas y limpias. La frase libre solo corresponde
  // a propuestas; en los mensajes categorizados nunca se antepone texto heredado.
  const gen = falta ? null : generar({ tipo, canal, postulante, carrera, valores, perfil, plantillas, condiciones: { ...cond, ...(promoOn ? { campana } : {}), campanaBeca: campana }, mensaje: tipo === 'propuesta' ? frase : '', extra: { ...extra, plantilla_id: plantillaId } });
  const vacio = (v) => (Array.isArray(v) ? v.length === 0 : !String(v ?? '').trim());
  const pendientes = (gen?.pide ?? []).filter((x) => !x.opcional && vacio(x.valor));
  // Nunca dejar enviar un mensaje con "[carrera]" sin completar.
  const sinCarrera = (gen?.faltan ?? []).some((x) => /carrera|valores/i.test(x));
  const bloqueoBase = editado !== null ? '' : sinCarrera ? 'Este mensaje nombra la carrera: elígela en el paso 2.'
    : pendientes.length ? `Completa en el paso 3: ${pendientes.map((x) => x.label.toLowerCase()).join(', ')}.` : '';
  const textoBase = editado ?? gen?.texto ?? '';
  // Saludo por defecto (Eduardo, 28-12-2026): en masivos y en WhatsApp pendientes va siempre con saludo, salvo que
  // lo saques tú; cotizaciones y becas van sin saludo; en lo demás manda el historial de 24 horas.
  const sinSaludoPorTipo = /propuesta|cotizaci|benef|beca/i.test(`${tipo} ${plantillaActiva?.categoria ?? ''} ${plantillaActiva?.nombre ?? ''}`);
  const conSaludoPorFlujo = params.get('auto') === '1' || params.get('flujo') === 'pendientes';
  // Correos: siempre con saludo y presentación por defecto (Eduardo, 30-12-2026); se pueden desmarcar.
  // REGLA (Eduardo, 30-12-2026: «jamás debías quitar la presentación o el saludo de manera predeterminada»):
  // saludo y presentación parten SIEMPRE marcados, en todo canal, plantilla y flujo. Ya no los quitan ni el contacto
  // de las últimas 24 horas, ni las cotizaciones/becas, ni lo que desmarcaste con otro cliente. Solo tu check, en esta pantalla.
  void sinSaludoPorTipo; void conSaludoPorFlujo;
  const omitirSaludo = saludoManual !== null ? saludoManual : false;
  // Saludo y presentación por separado (29-12-2026). La presentación va por defecto con el saludo; cada una tiene su check.
  const presOn = presManual !== null ? presManual : true;
  const frasePres = perfil?.nombre ? (canal === 'whatsapp' ? `Soy *${perfil.nombre}*, de *Santo Tomás*.` : `Soy ${perfil.nombre}${perfil.cargo ? `, ${perfil.cargo}` : ''} de Santo Tomás.`) : '';
  const conSaludo = omitirSaludo ? quitarSaludo(textoBase) : textoBase;
  const textoSaludo = editado !== null || !frasePres ? conSaludo : presOn ? ponerPresentacion(conSaludo, frasePres) : quitarPresentacion(conSaludo);
  // Línea que dice qué se adjunta (2.1). Si editaste el texto, se respeta tal cual (sin agregar nada).
  const adjFicha = conFicha && Boolean(fichaCarrera), adjMalla = conMalla && Boolean(malla) && Boolean(carrera);
  // 30-12-2026 (Eduardo: «error grave»): el correo ya no dice «Te adjunto la ficha de la carrera (imagen)»; solo se nombra la malla.
  const queAdjunto = [adjMalla && 'la malla curricular en PDF'].filter(Boolean).join(' y ');
  const nombreCarrera = carrera?.nombre || '';
  // Correo (Eduardo, 30-12-2026): no se anuncia la malla; se invita a escribir para que el cliente responda.
  const lineaAdjunto = !queAdjunto ? '' : canal === 'outlook' ? invitaCorreo(nombreCarrera) : `Te adjunto ${queAdjunto}${nombreCarrera ? ` de *${nombreCarrera}*` : ''}.`;
  const textoConIconos = soloEfectivo && (adjFicha || adjMalla)
    ? (canal === 'outlook'
      ? `Hola ${primerNombre(cli.nombre) || ''}:`.replace(' :', ':') + `\n\nTe adjunto ${[adjFicha && 'la ficha', adjMalla && 'la malla curricular en PDF'].filter(Boolean).join(' y ')}${nombreCarrera ? ` de *${nombreCarrera}*` : ''} para que la revises con calma.${gen?.firmaTexto ? `\n\n${gen.firmaTexto}` : ''}`
      : `${adjFicha && !adjMalla ? 'Te dejo la ficha' : adjMalla && !adjFicha ? 'Te dejo la malla curricular en PDF' : 'Te dejo la ficha y la malla curricular en PDF'}${nombreCarrera ? ` de *${nombreCarrera}*` : ''} para que la revises con calma.`)
    : editado !== null ? textoSaludo : ponerLineaAdjunto(textoSaludo, lineaAdjunto, gen?.firmaTexto);

  // Sin emojis en nada de lo que lee el cliente (Eduardo, 29-12-2026); si lo editas a mano, se respeta tal cual.
  const texto = editado !== null ? textoConIconos : sinEmojis(textoConIconos);
  // Ningún mensaje sale con un dato sin completar, ni siquiera editado a mano (Eduardo, 29-12-2026: llegó un asunto con «[carrera]»).
  const restos = datosSinCompletar(`${canal === 'outlook' ? (gen?.asunto ?? '') : ''}\n${texto}`);
  const bloqueo = bloqueoBase || (restos.length ? `Falta completar ${restos.join(', ')} en el mensaje antes de enviarlo.` : '');

  // Mensaje recordado por canal: la extensión lo muestra en el CRM antes de cada masivo (Mantener / Cambiar).
  useEffect(() => {
    if (!plantillaActiva || params.get('auto') === '1') return;
    const crudo = String(plantillaActiva.cuerpo ?? plantillaActiva.texto ?? '').replace(/\{\{#si [^}]+\}\}|\{\{\/si\}\}/g, '').replace(/\{\{(\w+)\}\}/g, (_, k) => `[${k.replace(/_/g, ' ')}]`);
    localStorage.setItem(`st-admision-vista-${canal}`, JSON.stringify({
      canal, modo, tipo, plantillaId: plantillaActiva.id, plantilla: plantillaActiva.nombre,
      asunto: canal === 'outlook' ? (gen?.asunto || plantillaActiva.asunto || '') : '',
      texto: String(texto || crudo).slice(0, 1800), ejemplo: texto ? cli.nombre : '', fecha: new Date().toISOString(),
    }));
  }, [canal, modo, tipo, plantillaActiva?.id, texto]); // eslint-disable-line react-hooks/exhaustive-deps

  // Llegada desde el CRM con «Cambiar» (resaltar=whatsapp|outlook): se abre ese canal con su plantilla recordada
  // y marco neón azul. El ejecutivo ajusta lo que quiera con calma y presiona «Continuar» para volver al CRM
  // (23-12-2026, Eduardo: sin cuenta regresiva aquí; la cuenta 3-2-1 con «Cancelar» la muestra el CRM).
  const resaltar = params.get('resaltar');
  const [neon, setNeon] = useState(null);
  // «💾 Guardar para masivos» (Eduardo, 30-12-2026): la configuración del masivo se guarda aquí, en AdmisionGo,
  // cuando te gusta un mensaje: su plantilla (por canal) y los medios marcados. «Iniciar masivo» del CRM la trae lista.
  const [masivoCfg, setMasivoCfg] = useState(null);
  // WhatsApp Web en cola en los masivos (Eduardo, 30-12-2026: «¿por qué dejó de avisar las pausas?»: estaba en cola,
  // el masivo no enviaba WhatsApp Web y por eso no había pausas). Ahora se ve y se cambia aquí; null = lo guardado.
  const [colaWsp, setColaWsp] = useState(null);
  const pedirRecorrido = (accion, config) => new Promise((listo) => {
    if (!document.documentElement.dataset.admisionExt) return listo({ error: 'Necesitas la extensión de AdmisionGo activa.' });
    const id = `rec-${Date.now()}-${Math.random()}`;
    const fin = setTimeout(() => { window.removeEventListener('message', m); listo({ error: 'La extensión no respondió.' }); }, 8000);
    function m(e) { if (e.source !== window || e.data?.fuente !== 'admision-st-ext' || e.data.tipo !== 'recorrido-respuesta' || e.data.id !== id) return; clearTimeout(fin); window.removeEventListener('message', m); listo(e.data); }
    window.addEventListener('message', m);
    window.postMessage({ fuente: 'admision-st', tipo: 'recorrido', id, accion, config }, '*');
  });
  useEffect(() => { const t = setTimeout(() => pedirRecorrido('leer-config').then((r) => r.config && setMasivoCfg(r.config)), 1500); return () => clearTimeout(t); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!resaltar) return;
    const m = leerConfiguracionCanal(resaltar);
    setCanal(resaltar);
    if (m.tipo) setTipo(m.tipo);
    if (m.modo) setModo(m.modo);
    setPlantillaIdActiva(m.plantillaId || '');
    setNeon({ canal: resaltar, inicial: m.plantillaId || '' });
  }, [resaltar, queryKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const volverAlCrm = () => {
    setNeon(null);
    window.postMessage({ fuente: 'admision-st', tipo: 'masivo-plantilla-lista', canal: neon?.canal, plantilla: plantillaActiva?.nombre || '' }, '*');
    nav('/atender', { replace: true });
  };

  async function registrar(medio) {
    const turno = cliente.current;
    if (cli.rut && !validarRut(cli.rut)) { avisar('El RUT no es válido'); return null; }
    let p = post;
    if (!p) {
      const dup = await postulantes.buscarDuplicado({ rut: cli.rut, email: cli.email, telefono: cli.telefono });
      p = dup[0] ? await postulantes.uno(dup[0].id) : null;
    }
    const base = { nombre: capitalizar(cli.nombre), telefono: cli.telefono, ...(cli.telefono2 ? { telefono2: telLimpio(cli.telefono2) } : {}), email: cli.email, rut: cli.rut ? normalizarRut(cli.rut) : '', ...(cli.genero ? { genero: cli.genero } : {}) };
    if (carrera) Object.assign(base, { carrera_id: carrera.id, institucion: carrera.institucion, modalidad: carrera.modalidades?.[0] ?? '' });
    const avanza = tipo === 'propuesta' ? 'cotizado' : 'contactado';
    // Ningún contacto queda sin próximo paso: si no tenía una fecha futura, se agenda para el día hábil siguiente.
    const agenda = (q) => (medio !== 'sistema' && !(q?.proximo_seguimiento && new Date(q.proximo_seguimiento) > new Date()) ? { proximo_seguimiento: enDias(1) } : {});
    const cambiosEnvio = cambiosDatos(p, base);
    p = p
      ? await postulantes.guardar({ ...p, ...base, ...agenda(p), estado: ['nuevo', 'contactado'].includes(p.estado) || !p.estado ? avanza : p.estado })
      : await postulantes.guardar({ ...base, ...agenda(null), estado: avanza, origen: 'Plataforma' });
    await anotarCambios(p.id, cambiosEnvio);
    if (tipo === 'propuesta' && carrera) {
      const item = { carrera, aviso: avisoValor(valor), valor: valor && k ? { ...valor, matricula: k.matriculaFinal, arancel_anual: k.arancelFinal } : valor,
        descuento: k && (k.da || k.dm) ? { arancel: k.da, matricula: k.dm, arancel_original: k.arancel, matricula_original: k.matricula } : null };
      await propuestas.guardar({ postulante_id: p.id, titulo: `Propuesta ${carrera.nombre}`, datos: { fecha: new Date().toISOString(), postulante: { nombre: p.nombre, rut: p.rut, email: p.email, telefono: p.telefono }, items: [item], beneficios: [], mensaje: frase, ejecutivo: { nombre: perfil.nombre, cargo: perfil.cargo, telefono: perfil.telefono, correo: perfil.correo, sede: perfil.sede } } });
    }
    // origen: «masivo» si lo pidió el recorrido de la extensión (auto=1); si no, «uno a uno» (vista Actividad).
    await interacciones.registrar({ postulante_id: p.id, canal: medio, tipo, asunto: gen.asunto || tipoInfo?.nombre, contenido: texto, ...(modoLocal ? { origen: params.get('auto') === '1' ? 'masivo' : 'uno a uno' } : {}) });
    guardarMemoria();
    if (turno !== cliente.current) return p; // ya se cargó otro cliente: queda registrado, sin tocar la pantalla
    if (tieneSaludoInicial(texto)) setSaludoReciente(true);
    setPost(p);
    setListo({ post: p });
    postulantes.lista().then(setLista);
    return p;
  }

  // Evita dobles clics y que un error deje la pantalla esperando para siempre.
  const [encadenarCorreo, setEncadenarCorreo] = useState(false);
  const [todoPendiente, setTodoPendiente] = useState(false);
  const forzarWeb = useRef(false);
  const enviarTodo = async (turno) => {
    await enviarWsp(turno);
    if (turno !== cliente.current) return;
    forzarWeb.current = true;
    setEncadenarCorreo(true);
    setCanal('outlook');
  };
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

  // Cotización (Eduardo, 25-12-2026): sin ficha de imagen; va la cotización en PDF con el mensaje como texto del adjunto.
  // Cambio (Eduardo, 28-12-2026): la cotización ya va como texto; NUNCA se adjunta además en PDF (quedaba pegada en
  // «adjuntar documento» y se duplicaba). Solo existe la opción de adjuntar la malla en PDF.
  const cotizaEnPdf = false;
  const pdfCotizacion = async () => {
    const blob = await componerCotizacion({ cliente: cli, carrera, valor, condiciones: { ...cond, ...(promoOn ? { campana } : {}), campanaBeca: campana }, ejecutivo: { nombre: perfil?.nombre, cargo: perfil?.cargo, telefono: perfil?.whatsapp || perfil?.telefono, correo: perfil?.correo } });
    return { blob, nombre: nombrePdfCotizacion(carrera, cli) };
  };
  // 2.7 (Eduardo, 28-12-2026): lámina de cotización opcional, un solo diseño corporativo (Blanco editorial).
  async function lamina(accion) {
    try {
      const blob = await componerFicha({ carrera, valor, condiciones: cond, estilo: 'B', genero: generoFicha });
      if (accion === 'copiar' && navigator.clipboard?.write && typeof ClipboardItem !== 'undefined') {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        avisar('Lámina copiada: pégala con Ctrl+V donde quieras.');
        return;
      }
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `Cotización ${carrera.nombre}${cli.nombre ? ` - ${primerNombre(cli.nombre)}` : ''}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      avisar(accion === 'copiar' ? 'Tu navegador no deja copiar imágenes: la descargué.' : 'Lámina descargada.');
    } catch (e) { avisar(`No pude armar la lámina: ${e.message}`); }
  }
  async function enviarWsp(turno, numero = cli.telefono) {
    avisarFlujo();
    if (celular && cotizaEnPdf) {
      const p = await pdfCotizacion().catch(() => null);
      const c = await compartirEnCelular(texto, [p && new File([p.blob], p.nombre, { type: 'application/pdf' })]);
      avisar(c.motivo);
      if (c.ok) await registrar('whatsapp');
      return;
    }
    if (!celular && cotizaEnPdf) {
      setEnvio({ ok: null, motivo: 'Preparando la cotización en PDF…' });
      const p = await pdfCotizacion();
      const documento = { datos: await blobABase64(p.blob), tipo: 'application/pdf', nombre: p.nombre, conTexto: true };
      if (turno !== cliente.current) return;
      setEnvio({ ok: null, motivo: 'Abriendo el chat en tu WhatsApp…' });
      const r = await enviarWhatsApp(numero, texto, null, documento);
      if (turno === cliente.current) setEnvio(r);
      avisar(r.motivo);
      if (r.ok || r.sinExtension) await registrar('whatsapp');
      return;
    }
    if (celular) {
      const archivos = [conFicha && ficha && fichaCarrera && new File([ficha.blob], `${fichaCarrera.nombre}.png`, { type: 'image/png' }), conMalla && malla && new File([malla.blob], malla.nombre, { type: 'application/pdf' })];
      const c = await compartirEnCelular(texto, archivos);
      avisar(c.motivo);
      if (c.ok) await registrar('whatsapp');
      return;
    }
    setEnvio({ ok: null, motivo: 'Preparando el mensaje…' });
    // Se compone al enviar: así la ficha siempre corresponde a la carrera y los valores en pantalla.
    const blob = conFicha && fichaCarrera ? await componerFicha({ carrera: fichaCarrera, valor: tipo === 'propuesta' ? valor : null, condiciones: cond, estilo, genero: generoFicha }).catch(() => ficha?.blob ?? null) : null;
    const fichaEnvio = blob ? { blob } : null;
    // La malla puede seguir cargando: se espera en vez de omitirla.
    const mallaEnvio = conMalla && carrera ? (malla ?? await cargarMalla(carrera).catch(() => null)) : null;
    const imagen = conFicha && fichaEnvio ? { datos: await blobABase64(fichaEnvio.blob), tipo: 'image/png', nombre: `${fichaCarrera.nombre}.png` } : null;
    // Solo la malla (sin ficha): el PDF sale con la línea corta como comentario, en un mismo envío (Eduardo, 29-12-2026).
    const documento = mallaEnvio ? { datos: await blobABase64(mallaEnvio.blob), tipo: 'application/pdf', nombre: mallaEnvio.nombre, ...(soloEfectivo && !imagen ? { conTexto: true } : {}) } : null;
    if (turno !== cliente.current) return;
    setEnvio({ ok: null, motivo: 'Abriendo el chat en tu WhatsApp…' });
    const r = await enviarWhatsApp(numero, texto, imagen, documento);
    if (turno === cliente.current) setEnvio(r);
    avisar(r.motivo);
    // Si WhatsApp falló no hubo contacto: no se anota en el historial ni se quita el saludo al reintentar.
    if (r.ok || r.sinExtension) await registrar('whatsapp');
  }
  async function copiar() {
    if (canal === 'outlook') return copiarRespuesta();
    const ok = await copiarTexto(texto);
    if (!ok) return avisar('No se pudo copiar');
    await registrar(canal);
    avisar(canal === 'outlook' ? 'Correo copiado. En Outlook: Nuevo correo → Ctrl+V' : 'Mensaje copiado');
  }
  async function copiarFicha() {
    const ok = await copiarImagen(ficha?.blob);
    avisar(ok ? 'Ficha PNG copiada. Pégala con Ctrl+V en WhatsApp.' : 'No se pudo copiar la ficha PNG. Revisa el permiso del portapapeles.');
  }
  // Correo listo en Outlook: destinatario, asunto, logo, ficha y firma. El ejecutivo revisa y envía.
  // 2.6: una sola firma. Si el texto cambió (sin saludo, adjuntos), el cuerpo se arma desde ese texto sin la firma
  // y se agrega solo la firma configurada en AdmisionGo. Si lo editaste, va tu texto tal cual (sin otra firma).
  const sinFirmaTexto = (t) => (gen?.firmaTexto ? String(t).replace(gen.firmaTexto, '').trimEnd() : t);
  // El cuerpo HTML sale de la plantilla (tabla y negritas reales). Si solo cambió el saludo o la línea de adjuntos,
  // se ajusta ese HTML en vez de rearmarlo desde texto plano (antes salían asteriscos y se perdía la tabla).
  const cuerpoDesdeGen = () => {
    let h = gen.html || '';
    if (textoSaludo !== textoBase) {
      // Quita del HTML los párrafos iniciales de saludo/presentación y pone los que quedaron en el texto.
      const plano = (x) => x.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim();
      let m;
      while ((m = h.match(/^(\s*<div[^>]*>\s*)<p[^>]*>([\s\S]*?)<\/p>/)) && (tieneSaludoInicial(plano(m[2])) || tienePresentacion(plano(m[2])))) h = m[1] + h.slice(m[0].length);
      const lead = [];
      for (const b of textoSaludo.split(/\n{2,}/)) { if (tieneSaludoInicial(b) || tienePresentacion(b)) lead.push(b); else break; }
      if (lead.length) h = h.replace(/^(\s*<div[^>]*>)/, (x) => x + textoAHtmlRico(lead.join('\n\n')).replace(/^<div[^>]*>|<\/div>$/g, ''));
    }
    if (lineaAdjunto && texto.includes(lineaAdjunto) && !h.includes('Te adjunto') && !h.includes('Escríbeme y te cuento todo')) {
      const p = textoAHtmlRico(lineaAdjunto).replace(/^<div[^>]*>|<\/div>$/g, '');
      const ib = h.search(/<p[^>]*>(?:(?!<\/p>)[\s\S])*bot[oó]n de WhatsApp/);
      const i = ib >= 0 ? ib : gen.firma ? h.lastIndexOf(gen.firma) : -1;
      h = i >= 0 ? h.slice(0, i) + p + h.slice(i) : h.replace(/<\/div>\s*$/, `${p}</div>`);
      if (h === gen.html) h += p;
    }
    return h;
  };
  const cuerpoCorreo = () => (editado !== null ? textoComoHtml(editado) : soloEfectivo && (adjFicha || adjMalla) ? textoComoHtml(sinFirmaTexto(texto)) : texto !== gen.texto ? cuerpoDesdeGen() : gen.html);
  const correoDatos = () => ({ estilo: estiloCorreo, cuerpo: cuerpoCorreo(), firma: editado !== null ? '' : gen.firma, carrera: carrera?.nombre, institucion: INSTITUCIONES[carrera?.institucion], whatsapp: { telefono: perfil?.whatsapp || perfil?.telefono, texto: gen?.wspCliente || '' }, centrado: editado === null && Boolean(plantillaActiva?.centrado) });
  async function abrirOutlook() {
    const asunto = gen.asunto || tipoInfo?.nombre || 'Admisión Santo Tomás';
    const datosCorreo = { ...correoDatos(), para: cli.email?.trim(), asunto, texto, logoBlob: logo?.blob, bannerBlob: bannerCorreo?.blob, adjuntos: [adjMalla && malla, adjFicha && ficha?.blob && { nombre: `${fichaCarrera.nombre}.png`, blob: ficha.blob }].filter(Boolean) };
    let r;
    const usaWeb = outlookWeb || forzarWeb.current || params.get('owa') === '1' || params.get('auto') === '1';
    forzarWeb.current = false;
    if (usaWeb && params.get('auto') !== '1') { avisarFlujo(); if (correoSolo) window.postMessage({ fuente: 'admision-st', tipo: 'auto-uno', email: cli.email?.trim(), telefono: cli.telefono, correo: true }, '*'); }
    if (usaWeb) r = await abrirEnOutlookWeb({ ...datosCorreo, nombre: cli.nombre, telefono: cli.telefono });
    else r = await abrirEnOutlook(await armarEml(datosCorreo), nombreEml(asunto));
    avisar(r.motivo);
    if (!r.ok) return;
    // La extensión ofrece tipificar en el CRM con "Correo" como medio y este texto como nota.
    // Con Outlook web, la extensión avisa sola cuando el correo se envía de verdad.
    if (!outlookWeb && params.get('owa') !== '1' && params.get('auto') !== '1') window.postMessage({ fuente: 'admision-st', tipo: 'correo-enviado', nombre: cli.nombre, telefono: cli.telefono, email: cli.email, texto }, '*');
    await registrar('outlook');
  }
  // Responder un correo que te escribió el postulante (Eduardo, 29-12-2026): copia el cuerpo con formato y la firma,
  // sin asunto ni destinatario, para pegarlo con Ctrl+V en «Responder» de Outlook o de Outlook web.
  // El portapapeles lleva HTML (Outlook lo pega con formato) y texto plano (para cualquier otro programa).
  // Botón «Escríbeme por WhatsApp» en la vista previa (Eduardo, 30-12-2026: «no se ve el botón»): la imagen va
  // incrustada, igual que en el correo real, y no depende de que el navegador alcance la web publicada.
  const [botonImg, setBotonImg] = useState('');
  useEffect(() => { imagenBotonWhatsapp().then((b) => b && setBotonImg(b)).catch(() => {}); }, []);
  const htmlVista = (logoUrl = logo?.url) => htmlCorreo({ ...correoDatos(), logo: logoUrl, banner: bannerCorreo?.url, malla: conMalla && Boolean(malla), botonImg });
  const tipificarCorreo = async () => {
    if (params.get('auto') !== '1') window.postMessage({ fuente: 'admision-st', tipo: 'correo-enviado', nombre: cli.nombre, telefono: cli.telefono, email: cli.email, texto }, '*');
    await registrar('outlook');
  };
  // Copiar solo copia (Eduardo, 29-12-2026): no salta al CRM. Tipificar sigue siendo obligatorio, con «Ya lo envié».
  const [porTipificar, setPorTipificar] = useState(false);
  useEffect(() => { setPorTipificar(false); }, [cli.telefono, cli.email]);
  const notaAdj = () => (adjMalla || adjFicha ? ' Los adjuntos (malla/ficha) agrégalos con el clip.' : '');
  // Con formato: igual a la vista previa (banner, tabla, negritas). Las imágenes van dentro del portapapeles.
  async function copiarRespuesta() {
    // Logo sobre fondo verde (Outlook pinta de blanco la transparencia) y colores de letra en <span>.
    let logoCopia = logo?.url;
    try { if (logo?.blob) logoCopia = await fondoOpaco(logo.blob, '#004F45'); } catch { /* usa el original */ }
    const html = paraOutlook((await imagenesEnLinea(htmlVista(logoCopia))).replace(/^[\s\S]*?<body[^>]*>|<\/body>[\s\S]*$/gi, ''));
    const ok = await copiarHtml(html, textoLimpio(texto));
    if (!ok) return avisar('No se pudo copiar. Revisa el permiso del portapapeles.');
    avisar('Copiado con formato. Pégalo en Outlook (app o web) con Ctrl+V. Cuando lo envíes, presiona «Ya lo respondí · tipificar en CRM».' + notaAdj());
    setPorTipificar(true);
  }
  // Como imagen: PNG de la vista previa, para pegarlo en el correo.
  async function copiarComoImagen() {
    let ok = false;
    try {
      const png = htmlAPng(htmlVista(), 680);
      if (window.ClipboardItem && navigator.clipboard?.write) { await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]); ok = true; } else ok = await copiarImagen(await png);
    } catch { ok = false; }
    avisar(ok ? 'Correo copiado como imagen. Pégalo con Ctrl+V en el correo.' : 'No se pudo copiar como imagen. Usa «Con formato».');
    if (ok) setPorTipificar(true);
  }
  // Como texto: sin asteriscos; si el programa acepta HTML, pega además el banner y la ficha como imágenes.
  async function copiarComoTexto() {
    const imgs = [];
    try { if (bannerCorreo?.blob) imgs.push(await blobADataUrl(bannerCorreo.blob)); if (adjFicha && ficha?.blob) imgs.push(await blobADataUrl(ficha.blob)); } catch { /* sin imágenes */ }
    const ok = await copiarHtml(htmlSimple(texto, imgs), textoLimpio(texto));
    if (!ok) return avisar('No se pudo copiar. Revisa el permiso del portapapeles.');
    avisar('Copiado como texto limpio' + (imgs.length ? ' con imágenes (si el programa no las acepta, pega solo el texto)' : '') + '.' + notaAdj());
    setPorTipificar(true);
  }
  // «Preguntar a Claude» (29-12-2026): lee el chat del cliente en WhatsApp Web (con la extensión), arma la consulta
  // con todo el chat y el contexto, y la muestra para copiarla y abrir el Proyecto de Claude. La respuesta vuelve
  // con «Pegar IA». Se copia con un clic propio porque el portapapeles exige que la página tenga el foco.
  const [claude, setClaude] = useState(null);
  async function preguntarClaude() {
    setClaude({ cargando: true, texto: '' });
    let mensajes = []; let motivo = '';
    if (!celular && telefonoWhatsApp(cli.telefono)) { const r = await leerChatWsp(cli.telefono); mensajes = r.mensajes || []; motivo = r.ok ? (mensajes.length ? `Leí ${mensajes.length} mensajes del chat de WhatsApp Web.` : 'El chat de WhatsApp Web está vacío.') : r.motivo; }
    // Historial completo (29-12-2026): registro guardado (todos mis números de WhatsApp, correos, CRM) + lo leído ahora.
    const h = await historialParaClaude({ telefono: cli.telefono, email: cli.email, postulanteId: params.get('p') || cli.id || '', leidos: mensajes }).catch(() => null);
    if (h?.mensajes.length) { const leidosAhora = mensajes.length; mensajes = h.mensajes; motivo = `Historial: ${mensajes.length} mensajes (${leidosAhora} leídos ahora en WhatsApp Web${h.nuevos ? `, ${h.nuevos} nuevos guardados` : ''}${h.correos ? `, ${h.correos} correo${h.correos === 1 ? '' : 's'}` : ''}).`; }
    const texto = consultaParaClaude({ nombre: cli.nombre, carrera: carrera?.nombre || '', canal, yaHablamosHoy: saludoReciente, borrador: editado ?? '', mensajes });
    // Un clic (29-12-2026): con el chat leído se copia y se abre Claude altiro; el cuadro queda solo como respaldo.
    if (mensajes.length && await copiarYAbrirClaude(texto, perfil || {})) { setClaude(null); avisar(`${motivo} Consulta copiada y Claude abierto: pégala con Ctrl+V. La respuesta vuelve con «Pegar IA».`); return; }
    setClaude({ cargando: false, texto, motivo, leidos: mensajes.length });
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

  // ---------- Pantalla: todo a la vista, sin desplazar la página ----------
  const limpiar = () => { setVerTel2(false); ejemploConCarrera.current = false; nuevoCliente(); setPost(null); setCli(EJEMPLO); setCarreraId(null); setCarreraCrm(''); setQ(''); setFrase(''); setEncadenarCorreo(false); if (params.toString()) nav('/atender', { replace: true }); setTimeout(() => document.getElementById('at-nombre')?.select(), 50); };
  const soltarCarrera = () => { setCarreraId(null); setCarreraCrm(''); setQ(''); setVerCarreras(true); };
  const elegirCarrera = (id) => { setCarreraId(id); setVerCarreras(false); };
  const sinPerderFoco = (e) => e.preventDefault(); // el clic en una lista no debe cerrarla antes de elegir

  const campoNombre = (
    <div className="at-campo at-nombre">
      <label htmlFor="at-nombre">Postulante{esEjemplo(cli) && <span className="at-ejemplo" title="Cliente de ejemplo con el número de prueba: sirve para ver y configurar todo. Escribe un nombre o teléfono para atender a alguien real.">ejemplo · número de prueba</span>}</label>
      <input id="at-nombre" autoComplete="off" value={cli.nombre} placeholder="Nombre, o busca uno registrado" onFocus={(e) => { if (esEjemplo(cli)) e.target.select(); }}
        onChange={(e) => { setCli(esEjemplo(cli) ? { ...NUEVO, nombre: e.target.value } : { ...cli, nombre: e.target.value }); setBuscaP(post ? '' : e.target.value); }}
        onBlur={() => { setBuscaP(''); setCli((c) => ({ ...c, nombre: capitalizar(c.nombre) })); }} />
      {coinciden.length > 0 && <div className="at-lista" onMouseDown={sinPerderFoco}>
        <p>Ya registrados</p>
        {coinciden.map((p) => <button key={p.id} type="button" onClick={() => elegirPost(p)}><b>{p.nombre}</b><span>{p.carreras?.nombre ?? p.telefono ?? ''}</span></button>)}
      </div>}
    </div>
  );
  const campoTelefono = <div className="at-campo at-tel"><label htmlFor="at-tel">Teléfono{!verTel2 && !cli.telefono2 && <button type="button" className="at-mas-tel" onClick={() => setVerTel2(true)} title="Guarda un número alternativo del mismo cliente">+ Agregar otro número</button>}</label><input id="at-tel" value={cli.telefono} onFocus={(e) => { if (esEjemplo(cli)) e.target.select(); }} onChange={(e) => setCli(esEjemplo(cli) ? { ...NUEVO, telefono: e.target.value } : { ...cli, telefono: e.target.value })} onPaste={(e) => { const t = e.clipboardData?.getData('text') || ''; const d = busquedaTelefono(t); if (d.length === 9) { e.preventDefault(); setCli(esEjemplo(cli) ? { ...NUEVO, telefono: d } : { ...cli, telefono: d }); } }} placeholder="WhatsApp" inputMode="tel" />
    {(verTel2 || cli.telefono2) && <div className="at-tel2">
      <input aria-label="Número alternativo" value={cli.telefono2 || ''} placeholder="Número alternativo" inputMode="tel" onChange={(e) => { const v = e.target.value; const d = v.replace(/\D/g, ''); const ok = (d.length === 9 && d.startsWith('9')) || (d.length === 11 && d.startsWith('569')); setCli({ ...cli, telefono2: ok ? `+56${d.slice(-9)}` : v }); }} onPaste={(e) => { const d = busquedaTelefono(e.clipboardData?.getData('text') || ''); if (d.length === 9) { e.preventDefault(); setCli({ ...cli, telefono2: `+56${d}` }); } }} onBlur={() => { const d = String(cli.telefono2 || '').replace(/\D/g, ''); if (d.length === 9 || (d.length === 11 && d.startsWith('56'))) setCli({ ...cli, telefono2: `+56${d.slice(-9)}` }); }} />
      <span className="at-tel2-acc"><button type="button" disabled={!String(cli.telefono2 || '').replace(/\D/g, '')} onClick={() => setCli({ ...cli, telefono: cli.telefono2, telefono2: cli.telefono })} title="WhatsApp se envía a este número; el otro queda guardado como alternativo">Hacer principal</button><button type="button" onClick={() => { setCli({ ...cli, telefono2: '' }); setVerTel2(false); }}>Quitar</button></span>
    </div>}
  </div>;
  const campoCorreo = <div className="at-campo at-mail"><label htmlFor="at-mail">Correo</label><input id="at-mail" value={cli.email} onChange={(e) => setCli({ ...cli, email: e.target.value })} placeholder="Opcional para WhatsApp" type="email" />
    {post && cli.email.trim() && cli.email.trim().toLowerCase() !== String(post.email || '').trim().toLowerCase() && <div className="at-confirmar"><span>Antes: {post.email || '(sin correo)'}</span><button type="button" onClick={guardarDatos} title="Guarda el correo corregido y lo deja anotado en el historial del cliente">Confirmar correo nuevo</button></div>}
  </div>;
  const trato = generoPostulante(cli) ?? 'n';
  const campoTrato = (
    <div className="at-campo at-trato"><span className="at-rotulo">Trato</span>
      <div className="at-seg">{[['f', 'Ella'], ['m', 'Él'], ['n', 'Neutro']].map(([g, t]) => <button key={g} type="button" aria-pressed={trato === g} className={trato === g ? 'on' : ''} onClick={() => setCli({ ...cli, genero: g })}>{t}</button>)}</div>
    </div>
  );
  const campoCarrera = (
    <div className="at-campo at-carrera">
      <label htmlFor="at-carrera">Carrera</label>
      {carrera
        ? <button id="at-carrera" type="button" className="at-elegida" onClick={soltarCarrera} title="Cambiar carrera"><i>{carrera.institucion}</i><b>{carrera.nombre}</b><span>Cambiar</span></button>
        : <input id="at-carrera" autoComplete="off" value={q} placeholder="Escribe la carrera" onFocus={() => setVerCarreras(true)} onBlur={() => setVerCarreras(false)}
            onChange={(e) => { setQ(e.target.value); setVerCarreras(true); }}
            onKeyDown={(e) => { if (e.key === 'Enter' && opciones[0]) elegirCarrera(opciones[0].id); if (e.key === 'Escape') setVerCarreras(false); }} />}
      {!carrera && verCarreras && <div className="at-lista" onMouseDown={sinPerderFoco}>
        {opciones.map((c) => (
          <button key={c.id} type="button" onClick={() => elegirCarrera(c.id)}>
            <b>{c.nombre}</b><span>{[c.institucion, duracionTexto(c), tieneValores(c.id) ? 'con valores' : ''].filter(Boolean).join(' · ')}</span>
          </button>
        ))}
        {!opciones.length && <p>No hay carreras online con ese nombre.</p>}
      </div>}
    </div>
  );
  // Guardar datos del cliente en el registro interno sin enviar nada (31-12-2026).
  // Todo cambio de datos queda en el historial del cliente (31-12-2026: «debe quedar un historial siempre»).
  function cambiosDatos(p, base) {
    if (!p) return [];
    const tel = (x) => String(x ?? '').replace(/\D/g, '').slice(-9);
    const txt = (x) => String(x ?? '').trim().toLowerCase();
    return [['nombre', 'Nombre', txt], ['telefono', 'Teléfono', tel], ['telefono2', 'Número alternativo', tel], ['email', 'Correo', txt], ['rut', 'RUT', txt]]
      .filter(([k, , n]) => base[k] !== undefined && n(p[k]) !== n(base[k]))
      .map(([k, t]) => `${t}: ${p[k] || '(vacío)'} → ${base[k] || '(vacío)'}`);
  }
  const anotarCambios = (id, lineas) => (lineas.length ? interacciones.registrar({ postulante_id: id, canal: 'sistema', asunto: 'Datos del cliente actualizados', contenido: lineas.join('\n') }).catch(() => {}) : null);
  async function guardarDatos() {
    if (esEjemplo(cli)) { avisar('Escribe primero los datos del cliente.'); return; }
    if (!cli.nombre.trim() && !telefonoWhatsApp(cli.telefono) && !cli.email.trim()) { avisar('Falta el nombre, el teléfono o el correo.'); return; }
    if (cli.rut && !validarRut(cli.rut)) { avisar('El RUT no es válido'); return; }
    let p = post;
    if (!p) { const dup = await postulantes.buscarDuplicado({ rut: cli.rut, email: cli.email, telefono: cli.telefono }); p = dup[0] ? await postulantes.uno(dup[0].id) : null; }
    const base = { nombre: capitalizar(cli.nombre), telefono: cli.telefono, telefono2: telLimpio(cli.telefono2 || ''), email: cli.email, rut: cli.rut ? normalizarRut(cli.rut) : '', ...(cli.genero ? { genero: cli.genero } : {}) };
    if (carrera) Object.assign(base, { carrera_id: carrera.id, institucion: carrera.institucion, modalidad: carrera.modalidades?.[0] ?? '' });
    const cambios = cambiosDatos(p, base);
    if (p && !cambios.length && !(carrera && carrera.id !== p.carrera_id)) { avisar('No hay cambios que guardar.'); return; }
    const g = p ? await postulantes.guardar({ ...p, ...base }) : await postulantes.guardar({ ...base, estado: 'nuevo', origen: 'Plataforma' });
    await anotarCambios(g.id, cambios);
    setPost(g);
    avisar(p ? 'Datos del cliente actualizados en tu registro.' : 'Cliente guardado en tu registro.');
  }
  const botonGuardar = <button type="button" className="at-nuevo at-guardar-datos" onClick={guardarDatos} title="Guarda nombre, teléfonos, correo, trato y carrera en tu registro, sin enviar nada"><Icono n="guardar" t={16} /> Guardar datos</button>;
  const botonNuevo = <button type="button" className="at-nuevo" onClick={limpiar} title="Limpia la pantalla para atender a otra persona"><Icono n="mas" t={16} /> Nuevo</button>;

  // «Enviar todo» manda por los dos canales: va arriba, junto a las pestañas, y se ve con cualquiera abierta.
  // Desde Correo primero cambia a WhatsApp (para armar ese mensaje) y sigue sola.
  const puedeTodoAmbos = !celular && Boolean(cli.email?.trim()) && Boolean(telefonoWhatsApp(cli.telefono));
  const plantillaCotizar = mensajesCanal.find((p) => ['cotizacion', 'propuesta'].includes(p.categoria));
  const abrirCotizador = () => { antesCotizar.current = plantillaActiva && !['propuesta', 'cotizacion'].includes(plantillaActiva.categoria) ? plantillaActiva : null; elegirPlantilla(plantillaCotizar); };
  // Cotizador (Eduardo, 30-12-2026): un botón rectangular en el espacio libre de la barra de pestañas, no una tarjeta.
  const botonCotizador = carrera && plantillaCotizar && tipo !== 'propuesta' && (
    <button type="button" className="at-cotizar-btn" onClick={abrirCotizador} title={`Calcula mensualidad, matrícula y arancel de ${carrera.nombre}${campana ? ` (campaña vigente ${campana.porcentaje}%)` : ''}`}>
      <Icono n="calculadora" t={15} /> Cotizador
    </button>
  );
  const botonTodo = puedeTodoAmbos && (
    <button type="button" className="at-enviar-todo" disabled={ocupado || Boolean(falta) || Boolean(bloqueo)} title="Envía por los dos canales: prepara el WhatsApp (ficha y texto) y después el correo por Outlook web, con malla"
      onClick={() => { if (canal === 'whatsapp') accion(enviarTodo)(); else { setTodoPendiente(true); setCanal('whatsapp'); } }}>
      <Icono n="enviar" t={17} /> Enviar todo <small>WhatsApp + Correo</small>
    </button>
  );
  // Paso 1 (Eduardo, 29-12-2026): primero se eligen los medios (WhatsApp Web, WhatsApp del CRM, correo); luego
  // aparecen las opciones de cada uno por separado. Así se puede mandar, por ejemplo, solo un correo de respuesta.
  const medios = { web: flujo.medioWeb !== false, crm: Boolean(flujo.wspCrm), correo: Boolean(flujo.correo) };
  const alternarMedio = (k) => {
    const n = { ...medios, [k]: !medios[k] };
    if (!n.web && !n.correo) return avisar('Elige al menos WhatsApp Web o correo (la plantilla del CRM se agrega después de tu envío).');
    const nf = { ...flujo, medioWeb: n.web, wspCrm: n.crm, correo: n.correo, tipificar: true };
    setFlujo(nf); guardarAdjunto('flujoUno2', nf);
    if (canal === 'whatsapp' && !n.web) setCanal('outlook');
    if (canal === 'outlook' && !n.correo) setCanal('whatsapp');
    if (k === 'web' && n.web && !medios.web) setCanal('whatsapp');
    if (k === 'correo' && n.correo && !medios.web) setCanal('outlook');
  };
  const selectorMedios = !celular && params.get('auto') !== '1' && (
    <div className="at-medios" role="tablist" aria-label="Por dónde envías">
      {/* 29-12-2026 (Eduardo): una sola fila de pestañas. El check elige si se envía por ese medio; tocar la pestaña
          muestra sus opciones (WhatsApp del CRM no tiene opciones: su pestaña solo se marca o desmarca). */}
      {[['web', 'whatsapp', 'WhatsApp Web', 'whatsapp', 'WSP Web'], ['correo', 'correo', 'Correo', 'outlook', 'Correo']].map(([k, ic, t, c, corto]) => {
        const activa = c && canal === c;
        const ver = () => { if (!c) return alternarMedio(k); if (!medios[k]) alternarMedio(k); else setCanal(c); };
        return (
          <div key={k} role={c ? 'tab' : undefined} aria-selected={c ? activa : undefined} className={`at-medio${medios[k] ? ' elegido' : ''}${activa ? ' activa' : ''}`} onClick={ver} title={c ? 'Toca para ver sus opciones' : 'La plantilla del botón verde del CRM, después de tu envío'}>
            <input type="checkbox" checked={medios[k]} aria-label={`Enviar por ${t}`} onClick={(e) => e.stopPropagation()} onChange={() => alternarMedio(k)} />
            <Icono n={ic} t={15} /> <span className="at-medio-t">{t}</span><span className="at-medio-c">{corto}</span>
          </div>
        );
      })}
      {medios.web && medios.correo && botonTodo}
    </div>
  );
  // 30-12-2026 (Eduardo: «antes esos tenían un check»): en la pantalla que abre el CRM / el flujo del masivo
  // (auto=1) las pestañas vuelven a tener su check, que mete o saca ese medio de la configuración del masivo.
  // Se guarda al tiro en la extensión y vale para el próximo «Iniciar masivo» (el que ya corre no cambia).
  const autoPc = !celular && params.get('auto') === '1';
  const alternarMasivo = async (k) => {
    const r = await pedirRecorrido('leer-config');
    if (r.error) return avisar(r.error);
    const base = r.config || {};
    const c = { ...base, [k]: !base[k] };
    if (!c.gWeb && !c.gCorreo && !c.gCrm) return avisar('El masivo necesita al menos un medio: deja marcado WhatsApp Web o correo.');
    if (!c.gWeb) c.wspCola = false;
    const w = await pedirRecorrido('guardar', c);
    if (w.error) return avisar(w.error);
    setMasivoCfg(c);
    avisar(`Masivo: ${k === 'gWeb' ? 'WhatsApp Web' : 'correo'} ${c[k] ? 'incluido' : 'quitado'}. Vale para el próximo «Iniciar masivo».`);
  };
  const checkMasivo = (k, t) => autoPc && (
    <input type="checkbox" className="at-canal-check" checked={Boolean(masivoCfg?.[k])} disabled={!masivoCfg}
      aria-label={`Incluir ${t} en el masivo`} title={masivoCfg ? `Marcado: el masivo envía por ${t}. Desmarcado: no lo usa.` : 'Leyendo la configuración del masivo desde la extensión…'}
      onClick={(e) => e.stopPropagation()} onChange={() => alternarMasivo(k)} />
  );
  const canales = (celular || params.get('auto') === '1') && (
    // Nivel 1 (23-12-2026, Eduardo): dos categorías grandes, WhatsApp y Correo. Las opciones de cada una van debajo.
    // Desde el 29-12-2026 solo aparecen los medios elegidos en el paso 1.
    <div className="at-canales-principal" role="tablist" aria-label="Canal de envío">
      {(medios.web || celular || params.get('auto') === '1') && <button type="button" role="tab" aria-selected={canal === 'whatsapp'} className={canal === 'whatsapp' ? 'on' : ''} onClick={() => setCanal('whatsapp')}>{checkMasivo('gWeb', 'WhatsApp Web')}<Icono n="whatsapp" t={19} /> WhatsApp Web</button>}
      {(medios.correo || celular || params.get('auto') === '1') && <button type="button" role="tab" aria-selected={canal === 'outlook'} className={canal === 'outlook' ? 'on' : ''} onClick={() => setCanal('outlook')}>{checkMasivo('gCorreo', 'correo')}<Icono n="correo" t={19} /> Correo</button>}
      {medios.web && medios.correo && botonTodo}
    </div>
  );
  // Orden propio del ejecutivo: arrastra un botón para subir los que más usa. Sin orden guardado,
  // quedan en el orden del proceso. Se recuerda en este navegador.
  const ordenar = (clase, items) => {
    const ids = ordenPropio[clase];
    if (!ids?.length) return items;
    const pos = (p) => { const i = ids.indexOf(p.nombre); return i < 0 ? 999 : i; };
    return [...items].sort((a, b) => pos(a) - pos(b));
  };
  const soltarEn = (clase, items, destino) => {
    const nombres = ordenar(clase, items).map((p) => p.nombre);
    const desde = nombres.indexOf(arrastrando.current); const hasta = nombres.indexOf(destino);
    if (desde < 0 || hasta < 0 || desde === hasta) return;
    nombres.splice(hasta, 0, nombres.splice(desde, 1)[0]);
    guardarOrdenPropio({ ...ordenPropio, [clase]: nombres });
  };
  const grupo = (titulo, clase, items) => (
    <div className={`at-grupo ${clase}`}>
      <h3>{titulo}{ordenPropio[clase]?.length > 0 && <button type="button" className="at-orden-reset" title="Volver al orden del proceso" onClick={() => { const { [clase]: _, ...resto } = ordenPropio; guardarOrdenPropio(resto); }}>↺</button>}</h3>
      {ordenar(clase, items).map((p) => <button key={p.id} type="button" draggable aria-pressed={plantillaId === p.id} title={`${p.nombre} · arrástralo para cambiar su lugar`} className={`${plantillaId === p.id ? 'on' : ''}${neon && plantillaId === p.id ? ' at-neon' : ''}`} onClick={() => elegirPlantilla(p)}
        onDragStart={(e) => { arrastrando.current = p.nombre; e.dataTransfer.effectAllowed = 'move'; }}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); soltarEn(clase, items, p.nombre); }}>{p.nombre.replace(/^Remarketing · /, '')}</button>)}
    </div>
  );
  const diasPromo = campana?.hasta ? Math.ceil((new Date(`${campana.hasta}T00:00:00`) - new Date(new Date().toDateString())) / 86400000) : null;
  // Vigencia (Eduardo, 29-12-2026): con promoción, la vigencia es la de la promoción (firmado y pagado al día límite),
  // marcada por defecto y con sus condiciones a la vista. Elegir 24 h, 48 h o sin caducidad quita la promoción.
  const vigenciaUI = (
    <div className="at-cotiza-vig at-vig">
      <span>Vigencia</span>
      <div className="at-seg" role="group" aria-label="Vigencia de la cotización">
        {campana?.porcentaje && <button type="button" aria-pressed={promoOn} className={`at-vig-promo${promoOn ? ' on' : ''}`} onClick={() => ponerPromo(true)} title="Vigencia de la promoción: contrato firmado y pagado a más tardar el día límite">🎯 Promoción · hasta {fechaCorta(campana.hasta)}</button>}
        {[24, 48, 0].map((h) => { const on = !promoOn && Number(cond.validez ?? 24) === h; return <button key={h} type="button" aria-pressed={on} className={on ? 'on' : ''} onClick={() => setCond({ ...cond, validez: h, promo: false })} title={h ? `Válida por ${h} horas hábiles (sin sábados, domingos ni feriados)${campana ? '. Quita la promoción del mensaje.' : ''}` : 'Sin caducidad: el mensaje no menciona plazos'}>{h ? `${h} h hábiles` : 'Sin caducidad'}</button>; })}
      </div>
      {promoOn && <small className="at-vig-cond">Condición de la promoción: {campana.porcentaje}% en el arancel con contrato <b>firmado y pagado</b> a más tardar el <b>{fechaCorta(campana.hasta)}</b>. El mensaje al cliente lo explica con los días que quedan; no menciona 24/48 horas.</small>}
    </div>
  );
  const promoUI = campana?.porcentaje ? (
    <section className={`at-promo${promoOn ? ' on' : ''}`} aria-label="Promoción vigente">
      <button type="button" className="at-promo-btn" aria-pressed={promoOn} onClick={() => ponerPromo(!promoOn)} title={promoOn ? 'Quitar la promoción del mensaje' : 'Incluir la promoción en el mensaje'}>
        🎯 Promoción {campana.porcentaje}%<span>{promoOn ? 'incluida en el mensaje' : 'no incluida · clic para agregarla'}</span>
      </button>
      <p className="at-promo-plazo">Firmado y pagado hasta el <b>{fechaCorta(campana.hasta)}</b>{diasPromo != null ? (diasPromo <= 0 ? ' · ¡último día!' : ` · quedan ${diasPromo} día${diasPromo === 1 ? '' : 's'}`) : ''}</p>
      <details className="at-promo-det"><summary>Condiciones y contexto</summary>
        <ul className="at-promo-ctx">
          <li><b>{campana.porcentaje}% de descuento en el arancel</b>{campana.todas_online ? ', todas las carreras online' : ''}.</li>
          <li>Plazo: contrato <b>firmado y pagado</b> a más tardar el <b>{fechaCorta(campana.hasta)}</b>{diasPromo != null ? (diasPromo <= 0 ? ' · ¡hoy es el último día!' : ` · quedan ${diasPromo} día${diasPromo === 1 ? '' : 's'}`) : ''}.</li>
          <li>En el mensaje: qué es la promoción, el plazo, los días que quedan y cómo queda el arancel. Sin «24/48 horas».</li>
          {campana.interno && <li className="at-promo-int">⚠ Interno: {campana.interno}</li>}
          {campana.fuente && <li className="at-promo-fte">{campana.fuente}</li>}
        </ul>
      </details>
      {tipo !== 'propuesta' && <div className="at-promo-vig">{vigenciaUI}</div>}
    </section>
  ) : null;
  const filaCompartidos = mensajesCompartidos.length ? <nav className="at-compartidos" aria-label="Mensajes compartidos entre troncal y remarketing">{grupo('Compartidos · Troncal y Remarketing', 'compartido', mensajesCompartidos)}</nav> : null;
  const colTroncal = <nav className="at-col at-mensajes" aria-label="Mensajes troncales">{promoUI}{tipo === 'propuesta' && campana?.interno && <aside className="at-cotiza-interno at-interno-izq" aria-label="Cómo se ingresa en el sistema"><b>⚠ Solo para ti · en el sistema</b><p>{campana.interno.replace(/^OJO:\s*/i, '').replace(/^./, (x) => x.toUpperCase())}</p><p>Al cliente, en cambio, la cotización le muestra los valores con el {campana.porcentaje}% y el mensaje explica el plazo de la promoción.</p></aside>}{grupo('Troncal', 'troncal', mensajesTroncal)}</nav>;

  // Cotización: protagonista de la columna derecha (arriba de Remarketing). Con propuesta activa muestra
  // valores, descuentos y ahorro; si no, un acceso directo para cotizar la carrera elegida.
  function cerrarCotizador() {
    const previa = antesCotizar.current && mensajesCanal.find((p) => p.id === antesCotizar.current.id);
    const p = previa ?? mensajesCanal.find((x) => !['propuesta', 'cotizacion'].includes(x.categoria) && x.categoria !== 'remarketing') ?? mensajesCanal.find((x) => !['propuesta', 'cotizacion'].includes(x.categoria));
    antesCotizar.current = null;
    if (p) elegirPlantilla(p);
  }
  const cotizacion = carrera && (tipo === 'propuesta' ? (
    <section className="at-cotiza" aria-label="Cotizador">
      <header><h3><Icono n="calculadora" t={17} /> Cotizador</h3>{valor && <EstadoDato estado={valor.estado} />}</header>
      <p className="at-cotiza-carrera">{carrera.nombre}</p>
      {/* Cerrar en el mismo lugar donde estaba «Abrir cotizador» (Eduardo, 23-12-2026): vuelve al mensaje anterior. */}
      <button type="button" className="btn at-cotiza-cerrar" onClick={cerrarCotizador}><Icono n="flecha" t={15} /> Cerrar cotizador</button>
      <div className="at-cotiza-paso"><span className="at-cotiza-n">1</span> Elige las condiciones</div>
      {campana && <div className="at-cotiza-camp"><span><b>Campaña {campana.porcentaje}%</b> · {fechaCorta(campana.desde)} al {fechaCorta(campana.hasta)}</span>{Number(cond.descArancel) !== campana.porcentaje && <button type="button" onClick={() => setCond({ ...cond, descArancel: String(campana.porcentaje) })}>Aplicar</button>}<small>{campana.condicion}</small></div>}
      {valor && <div className="at-cotiza-desc">
        <h4>Descuento en arancel</h4>
        {DESC.aplica(valor) ? <>
          <div className="at-seg at-desc" role="group" aria-label="Descuento en arancel">{DESC.campana_arancel.map((n) => { const on = Number(cond.descArancel || 0) === n; return <button key={n} type="button" aria-pressed={on} className={on ? 'on' : ''} onClick={() => setCond({ ...cond, descArancel: n ? String(n) : '', ...(n ? { promo: Number(n) === Number(campana?.porcentaje) } : {}) })}>{n ? `${n}%` : 'Sin'}</button>; })}</div>
          <label className="at-check"><input type="checkbox" checked={Number(cond.descMatricula) === DESC.matricula_contado.porcentaje} onChange={(e) => setCond({ ...cond, descMatricula: e.target.checked ? String(DESC.matricula_contado.porcentaje) : '' })} /> {DESC.matricula_contado.nombre}</label>
          <details className="at-fuente"><summary>Fuente secundaria (MÍMIR)</summary>Campaña de diciembre, periodo 202732. {DESC.condiciones}</details>
        </> : (
          <div className="dos">
            <label>Arancel (%)<input type="number" min="0" max="100" value={cond.descArancel} onChange={(e) => setCond({ ...cond, descArancel: e.target.value })} placeholder="0" /></label>
            <label>Matrícula (%)<input type="number" min="0" max="100" value={cond.descMatricula} onChange={(e) => setCond({ ...cond, descMatricula: e.target.value })} placeholder="0" /></label>
          </div>
        )}
      </div>}
      {valor && <BeneficioCliente promo={promoOn ? campana?.porcentaje : 0} hasta={promoOn && campana?.hasta ? fechaCorta(campana.hasta) : ''} carrera={carrera.nombre} nombre={primerNombre(cli.nombre) || ''} onAplicar={(n) => setCond({ ...cond, descArancel: String(n), promo: false })} />}
      {vigenciaUI}
      <div className="at-cotiza-paso"><span className="at-cotiza-n">2</span> Resultado</div>
      <div className="at-cotiza-res">
      <dl className="at-cotiza-filas">
        <div className="principal"><dt>Mensualidad{k?.cuota ? ` · ${k.cuotas} cuotas` : ''}</dt><dd>{k?.cuota ? <>{k.da ? <s>{pesos(Math.round(k.arancel / k.cuotas))}</s> : null}{pesos(k.cuota)}</> : 'Por confirmar'}</dd></div>
        <div><dt>Matrícula</dt><dd>{k?.matricula != null ? <>{k.dm ? <s>{pesos(k.matricula)}</s> : null}{pesos(k.matriculaFinal)}</> : 'Por confirmar'}</dd></div>
        <div><dt>Arancel anual</dt><dd>{k?.arancel != null ? <>{k.da ? <s>{pesos(k.arancel)}</s> : null}{pesos(k.arancelFinal)}</> : 'Por confirmar'}</dd></div>
        {k?.ahorro > 0 && <div className="ahorro"><dt>Ahorro primer año</dt><dd>{pesos(k.ahorro)}</dd></div>}
      </dl>
      </div>
      {carrera && <div className="at-lamina" title="Una sola lámina corporativa con los valores de esta cotización (opcional)">
        <span>🖼 Lámina de cotización</span>
        <button type="button" onClick={() => lamina('copiar')}>Copiar imagen</button>
        <button type="button" onClick={() => lamina('descargar')}>Descargar</button>
      </div>}
    </section>
  ) : null);
  const preguntas = (gen?.pide ?? []).map((x) => (
    <section key={x.id} className="at-bloque">
      <h3>{x.label}</h3>
      {x.opciones ? x.opciones.map((o) => {
        const sel = Array.isArray(x.valor) ? x.valor : [];
        return <label key={o} className="at-check"><input type="checkbox" checked={sel.includes(o)} onChange={(e) => setExtra({ ...extra, [x.id]: e.target.checked ? [...sel, o] : sel.filter((d) => d !== o) })} /> {o}</label>;
      }) : x.largo
        ? <textarea rows={4} aria-label={x.label} value={x.valor} onChange={(e) => setExtra({ ...extra, [x.id]: e.target.value })} placeholder={x.ejemplo} />
        : <input aria-label={x.label} value={x.valor} onChange={(e) => setExtra({ ...extra, [x.id]: e.target.value })} placeholder={x.ejemplo} />}
    </section>
  ));
  const opcionesEnvio = (
    <div className="at-incluye at-sub" role="group" aria-label={canal === 'outlook' ? 'Opciones del correo' : 'Opciones de WhatsApp'}>
      {/* Interruptor Outlook app ↔ Outlook web (23-12-2026, Eduardo): a la vista se entiende que es uno u otro.
          «Enviar solo» queda siempre en su lugar; con Outlook app se ve apagado porque solo funciona en la web. */}
      {canal === 'outlook' && <div className="at-interruptor" role="radiogroup" aria-label="Dónde se abre el correo">
        <button type="button" role="radio" aria-checked={!outlookWeb} className={!outlookWeb ? 'on' : ''} title="Abre el correo en el Outlook instalado en este computador" onClick={() => { setOutlookWeb(false); guardarAdjunto('outlookWeb2', false); }}>Outlook app</button>
        <button type="button" className="at-int-pista" aria-hidden="true" tabIndex={-1} data-web={outlookWeb ? '1' : '0'} onClick={() => { const v = !outlookWeb; setOutlookWeb(v); guardarAdjunto('outlookWeb2', v); }}><span /></button>
        <button type="button" role="radio" aria-checked={outlookWeb} className={outlookWeb ? 'on' : ''} title="Redacta el correo en Outlook web (outlook.cloud.microsoft)" onClick={() => { setOutlookWeb(true); guardarAdjunto('outlookWeb2', true); }}>Outlook web</button>
      </div>}
      {canal === 'outlook' && <label className={`at-check${outlookWeb ? '' : ' apagado'}`} title={outlookWeb ? 'Outlook web presiona Enviar solo para este destinatario.' : 'Solo funciona con Outlook web'}><input type="checkbox" checked={outlookWeb && correoSolo} disabled={!outlookWeb} onChange={(e) => { setCorreoSolo(e.target.checked); guardarAdjunto('correoSolo2', e.target.checked); }} /> Enviar solo</label>}
      {fichaCarrera && <label className="at-check"><input type="checkbox" checked={conFicha} onChange={(e) => cambiarConfig('ficha', e.target.checked)} /> {canal === 'outlook' ? 'Ficha (imagen)' : 'Ficha'}</label>}
      {canal === 'outlook' && <label className="at-banner-sel">Banner <select value={estiloBanner} onChange={async (e) => setPerfil(await perfilApi.guardar({ estilo_banner: e.target.value }))}>{BANNERS.map(([id, t]) => <option key={id} value={id}>{t}</option>)}</select></label>}
      {canal === 'outlook' && <label className="at-banner-sel">Diseño <select value={estiloCorreo} onChange={async (e) => setPerfil(await perfilApi.guardar({ estilo_correo: e.target.value }))}>{ESTILOS_CORREO.map(([id, t]) => <option key={id} value={id}>{t}</option>)}</select></label>}
      {fichaCarrera && canal === 'whatsapp' && conFicha && <label className="at-banner-sel">Estilo <select value={estilo} onChange={async (e) => setPerfil(await perfilApi.guardar({ estilo_ficha: e.target.value }))}>{ESTILOS_FICHA.map(([id, t]) => <option key={id} value={id}>{t}</option>)}</select></label>}
      {carrera && <label className="at-check" title={malla?.nombre}><input type="checkbox" checked={conMalla && Boolean(malla)} disabled={!malla} onChange={(e) => cambiarConfig('malla', e.target.checked)} /> {malla ? 'Malla PDF' : 'Sin malla'}</label>}
      {((conFicha && fichaCarrera) || (conMalla && malla)) && <label className="at-check" title="Envía solo lo adjunto, con una línea corta que dice qué es (sin el mensaje de la plantilla)"><input type="checkbox" checked={soloAdjuntos} onChange={(e) => setSoloAdjuntos(e.target.checked)} /> Solo adjuntos</label>}
      {mallaPendiente && <span className="at-check" title="Masivo de malla pendiente: va solo la malla con una línea corta">Malla pendiente: solo la malla</span>}
      {(tieneSaludoInicial(textoBase) || (frasePres && editado === null)) && <span className="at-saludo-par" role="group" aria-label="Saludo y presentación">
        {tieneSaludoInicial(textoBase) && <label className="at-check" title={saludoReciente ? 'Ya hubo contacto en las últimas 24 horas. Igual va marcado: desmárcalo tú si no quieres saludar.' : 'Siempre parte marcado. Desmarcarlo vale solo para este envío.'}><input type="checkbox" checked={!omitirSaludo} onChange={(e) => setSaludoManual(!e.target.checked)} /> Saludo{saludoReciente && <small>contacto &lt; 24 h</small>}</label>}
        {frasePres && editado === null && <label className="at-check" title={`Inserta o quita «${frasePres.replace(/\*/g, '')}»`}><input type="checkbox" checked={presOn} onChange={(e) => setPresManual(e.target.checked)} /> Presentación</label>}</span>}
      {canal === 'whatsapp' && medios.web && !celular && params.get('auto') !== '1' && <label className="at-check" title="La extensión presiona Enviar en WhatsApp Web. Después siempre se tipifica en el CRM."><input type="checkbox" checked={flujo.wspAuto} onChange={(e) => cambiarFlujo('wspAuto', e.target.checked)} /> Enviar solo</label>}
      <button type="button" className="at-reiniciar solo-icono" aria-label="Configuración recomendada" title="Vuelve a la configuración recomendada de WhatsApp y correo (no toca postulantes ni firma). Para respaldar la tuya: Mi cuenta." onClick={async () => { if (!confirm('¿Volver a la configuración recomendada de WhatsApp y correo?')) return; try { await usarRecomendadas(); setTimeout(() => location.reload(), 500); } catch (e) { avisar(e.message); } }}><Icono n="actualizar" t={14} /></button>
    </div>
  );
  const herramientas = !falta && (
    <div className="at-herr">
      {editado === null && <button type="button" onClick={() => { textoPropio.current = true; setEditado(texto); setEditorAbierto(true); }} title="Editar el texto (también puedes hacer clic sobre la vista previa)"><Icono n="editar" t={15} /> Editar</button>}
      {editado !== null && (editorAbierto
        ? <button type="button" onClick={() => setEditorAbierto(false)} title="Muestra cómo se verá tu texto en WhatsApp, sin perderlo">👁 Ver cómo queda</button>
        : <button type="button" onClick={() => setEditorAbierto(true)} title="Vuelve al editor con tu texto"><Icono n="editar" t={15} /> Seguir editando</button>)}
      <button type="button" disabled={!histTexto.current.atras.length} onClick={deshacer} title="Deshacer el último cambio del texto" aria-label="Deshacer" className="at-ico">↶</button>
      <button type="button" disabled={!histTexto.current.adelante.length} onClick={rehacer} title="Rehacer el cambio deshecho" aria-label="Rehacer" className="at-ico">↷</button>
      <button type="button" onClick={preguntarClaude} disabled={claude?.cargando} title="Copia todo el chat con el cliente y su contexto para tu Proyecto de Claude">🤖 Preguntar a Claude</button>
      <button type="button" onClick={pegarRespuestaIA} title="Pega lo que copiaste de la IA con formato de WhatsApp (negrita con un asterisco, bloques separados)">📋 Pegar IA</button>
      {editado !== null && <button type="button" onClick={() => { if (window.confirm('¿Descartar tu texto y volver a la plantilla original?')) { textoPropio.current = false; setEditado(null); setEditorAbierto(false); } }} title="Vuelve a la plantilla original (se pierde tu texto)">Descartar cambios</button>}
      <button type="button" disabled={ocupado || Boolean(bloqueo)} onClick={accion(copiar)} title="Copiar el texto"><Icono n="copiar" t={15} /> Copiar</button>
      {tipo === 'propuesta' && carrera && <button type="button" disabled={ocupado} onClick={accion(pdf)} title="Propuesta en PDF"><Icono n="documento" t={15} /> PDF</button>}
    </div>
  );
  // Flujo uno a uno: se elige aquí; la extensión lo hace solo apenas envías el primer mensaje.
  // 29-12-2026 (Eduardo): el cuadro «Flujo después de enviar» ocupaba mucho; tipificar va siempre (sin mostrarlo)
  // y «WhatsApp solo» quedó como un check chico en la fila del paso 1.
  const flujoUnoUI = null;
  const barraHerramientas = <div className="at-barra">{selectorMedios}{canales}{opcionesEnvio}</div>;

  // Desde Bandejas («Responder desde AdmisionGo»): invitación a pegar la respuesta de la IA sobre la vista previa.
  const invitaIA = params.get('ia') === '1' && editado === null && (
    <div className="at-invita-ia"><span>¿Ya tienes la respuesta de la IA? Cópiala allá y pégala aquí: se verá al instante en la vista previa.</span><button type="button" className="btn pri" onClick={pegarRespuestaIA}>📋 Pegar respuesta de la IA</button></div>
  );
  // Aviso en cada mensaje (Eduardo, 29-12-2026): dice si el mensaje lleva la promoción y la quita o agrega con un check.
  const llevaPromo = promoOn && Boolean(gen?.texto) && texto.includes(`${campana.porcentaje}%`);
  const avisoPromo = campana?.porcentaje && gen && !falta ? (
    <label className={`at-promo-aviso${llevaPromo ? ' on' : ''}`}>
      <input type="checkbox" checked={promoOn} onChange={() => ponerPromo(!promoOn)} />
      <span>🎯 <b>Incluir promoción {campana.porcentaje}%</b> · {llevaPromo ? `este mensaje la incluye (vence el ${fechaCorta(campana.hasta)})` : promoOn ? 'este mensaje no la lleva (plantilla sin carrera o de cierre)' : 'este mensaje va normal, sin la promoción'}</span>
    </label>
  ) : null;
  const vistaPrevia = falta ? (
    <div className="at-vista at-espera"><Icono n="mensajes" t={30} /><p>Falta {falta.replace(/ \(paso \d\)/, '')}.</p>{cli.nombre.trim() && <button type="button" className="btn" onClick={pegarRespuestaIA} title="Pega la respuesta de la IA sin elegir plantilla">📋 Pegar respuesta de la IA</button>}</div>
  ) : editado !== null && editorAbierto ? (
    <textarea className="at-vista at-editor" aria-label="Texto del mensaje" autoFocus value={editado} onChange={(e) => setEditado(e.target.value)} placeholder="Escribe o pega aquí (Ctrl+V) la respuesta de la IA" />
  ) : canal === 'whatsapp' ? (
    <div className="at-vista at-chat">
      {ficha && fichaCarrera && <figure>
        <img src={ficha.url} alt={`Ficha de ${fichaCarrera.nombre}`} />
        <figcaption><button type="button" onClick={copiarFicha}><Icono n="copiar" t={14} /> Copiar</button><a href={ficha.url} download={`${fichaCarrera.nombre}.png`}><Icono n="documento" t={14} /> Descargar</a></figcaption>
      </figure>}
      <div className="at-burbuja at-editable" tabIndex={0} role="region" aria-label="Mensaje (clic para editar)" title="Clic para editar este texto" onClick={() => { if (editado === null) setEditado(texto); textoPropio.current = true; setEditorAbierto(true); }} dangerouslySetInnerHTML={{ __html: vistaWsp(texto) }} />
    </div>
  ) : (
    <div className="at-vista at-correo">
      <p><span>Para</span><b>{cli.email?.trim() || 'Sin correo: agrégalo arriba o escríbelo en Outlook'}</b></p>
      {gen.asunto && <p><span>Asunto</span><b>{gen.asunto}</b><button type="button" className="link" onClick={() => copiarTexto(gen.asunto).then(() => avisar('Asunto copiado'))}>Copiar</button></p>}
      <iframe title="Vista previa del correo" onLoad={(e) => { const w = e.currentTarget.contentWindow; if (!w) return; w.scrollTo(0, scrollCorreo.current); w.addEventListener('scroll', () => { scrollCorreo.current = w.scrollY; }); }} srcDoc={htmlCorreo({ ...correoDatos(), logo: logo?.url, banner: bannerCorreo?.url, malla: conMalla && Boolean(malla) })} />
    </div>
  );

  const faltaTelefono = canal === 'whatsapp' && !celular && !telefonoWhatsApp(cli.telefono);
  // Recorrido de la base (extensión): con auto=1 el envío se PREPARA solo cuando todo está listo.
  // Nunca se envía: en WhatsApp el ejecutivo presiona Enter y en Outlook presiona Enviar.
  const autoHecho = useRef('');
  const [versionOk, setVersionOk] = useState(params.get('auto') !== '1');
  useEffect(() => {
    if (params.get('auto') !== '1') return;
    fetch(`version-web.json?t=${Date.now()}`, { cache: 'no-store' }).then((r) => r.json())
      .then((v) => { if (v?.version && v.version !== __VERSION_WEB__) location.reload(); else setVersionOk(true); })
      .catch(() => setVersionOk(true));
  }, [queryKey]); // eslint-disable-line react-hooks/exhaustive-deps
  // Incluye el canal: el WhatsApp y el correo del mismo lead son dos envíos automáticos distintos
  // (antes el correo quedaba bloqueado porque «ya se había hecho» el del WhatsApp).
  const clavesAuto = `${params.get('flujo') || ''}|${params.get('canal') || canal}|${params.get('owa') || ''}|${cli.telefono}|${cli.email}`;
  useEffect(() => {
    if (params.get('auto') !== '1' || !versionOk || celular || autoHecho.current === clavesAuto) return undefined;
    if (ocupado || falta || bloqueo || !texto) return undefined;
    // Pestaña reutilizada: esperar a que en pantalla estén los datos de ESTE lead, no los del anterior.
    if ((params.get('telefono') || '') !== cli.telefono || (params.get('email') || '') !== cli.email) return undefined;
    if (canal === 'whatsapp' && faltaTelefono) return undefined;
    if (canal === 'outlook' && !cli.email?.trim()) return undefined;
    const t = setTimeout(() => { autoHecho.current = clavesAuto; accion(canal === 'whatsapp' ? enviarWsp : abrirOutlook)(); }, 1800);
    return () => clearTimeout(t);
  });
  // Recorrido: si a los 15 s no se pudo preparar (falta carrera, un dato o el teléfono), se avisa a la
  // extensión para que pase al siguiente lead en vez de esperar 4 minutos.
  const motivoAuto = falta ? `falta ${falta.replace(/ \(paso \d\)/, '')}` : bloqueo ? bloqueo.replace(/ en el paso \d/, '') : faltaTelefono ? 'el teléfono no sirve para WhatsApp' : '';
  useEffect(() => {
    if (params.get('auto') !== '1' || !versionOk || !motivoAuto) return undefined;
    const t = setTimeout(() => { if (autoHecho.current !== clavesAuto) window.postMessage({ fuente: 'admision-st', tipo: 'auto-falla', telefono: cli.telefono, email: cli.email, motivo: motivoAuto }, '*'); }, 15000);
    return () => clearTimeout(t);
  }, [motivoAuto, clavesAuto, versionOk]); // eslint-disable-line react-hooks/exhaustive-deps
  // Red de seguridad: si a los 40 s el envío automático no partió (por cualquier motivo), se avisa a la
  // extensión para que el recorrido siga con lo siguiente en vez de esperar 4 o 5 minutos sin hacer nada.
  useEffect(() => {
    if (params.get('auto') !== '1' || celular) return undefined;
    const t = setTimeout(() => { if (autoHecho.current !== clavesAuto) window.postMessage({ fuente: 'admision-st', tipo: 'auto-falla', telefono: cli.telefono, email: cli.email, motivo: 'AdmisionGo no alcanzó a preparar el envío' }, '*'); }, 40000);
    return () => clearTimeout(t);
  }, [clavesAuto]); // eslint-disable-line react-hooks/exhaustive-deps
  const aviso = falta ? '' : bloqueo ? bloqueo.replace(' en el paso 2', '').replace('Completa en el paso 3:', 'Completa:') : faltaTelefono ? 'Agrega el teléfono para enviar por WhatsApp.' : '';
  // «Enviar todo», segundo paso: con el canal ya en Outlook y el correo armado, se abre en Outlook web.
  useEffect(() => {
    if (!encadenarCorreo || canal !== 'outlook' || ocupado || !gen || falta) return undefined;
    const t = setTimeout(() => { setEncadenarCorreo(false); forzarWeb.current = true; accion(abrirOutlook)(); }, 1500);
    return () => clearTimeout(t);
  }, [encadenarCorreo, canal, ocupado, gen, falta]); // eslint-disable-line react-hooks/exhaustive-deps
  // «Enviar todo» pedido desde la pestaña Correo: ya en WhatsApp y con el mensaje armado, parte solo.
  useEffect(() => {
    if (!todoPendiente || canal !== 'whatsapp' || ocupado || !gen || falta) return undefined;
    const t = setTimeout(() => { setTodoPendiente(false); accion(enviarTodo)(); }, 800);
    return () => clearTimeout(t);
  }, [todoPendiente, canal, ocupado, gen, falta]); // eslint-disable-line react-hooks/exhaustive-deps
  const barraEnvio = (
    <footer className="at-envio">
      {carreraCrm && !carrera && carreras.length > 0 && conValores && <p className="at-aviso">El CRM indica «{carreraCrm}» y no hay una coincidencia segura en el catálogo online. Elige la carrera para incluir ficha, valores y malla.</p>}
      {aviso && <p className="at-aviso">{aviso}</p>}
      {canal === 'outlook' && String(perfil?.whatsapp || perfil?.telefono || '').replace(/\D/g, '').length < 9 && <p className="at-aviso">Para que el correo lleve el botón «Escríbeme por WhatsApp», escribe tu WhatsApp en <Link to="/mi-cuenta">Mi cuenta</Link> (Teléfono o WhatsApp).</p>}
      {envio && canal === 'whatsapp' && <p role="status" className={`at-aviso ${envio.ok === false ? 'error' : 'ok'}`}>{envio.ok === false ? 'WhatsApp: ' : ''}{envio.motivo}</p>}
      {/* Cliente con dos números (31-12-2026): después de enviar al principal, el mismo mensaje al otro. */}
      {canal === 'whatsapp' && !celular && envio?.ok && telefonoWhatsApp(cli.telefono2 || '') && <p className="at-aviso ok at-otro-num">Este cliente tiene otro número. Cuando hayas enviado este, <button type="button" className="btn peq" onClick={() => enviarWsp(cliente.current, cli.telefono2)}><Icono n="whatsapp" t={14} /> Preparar también para {cli.telefono2}</button></p>}
      {listo && <div className="at-aviso ok"><span>Guardado en <Link to={`/postulantes/${listo.post.id}`}>{listo.post.nombre}</Link>. ¿Cuándo lo vuelves a contactar?</span>
        {[['Mañana', 1], ['En 3 días', 3], ['En una semana', 7]].map(([t, d]) => <button key={d} type="button" onClick={accion(() => proximo(d))}>{t}</button>)}</div>}
      {herramientas}
      {claude && <div className="at-claude" role="dialog" aria-label="Consulta para Claude">
        <div className="at-claude-cab"><b>🤖 Consulta para Claude</b><button type="button" onClick={() => setClaude(null)} aria-label="Cerrar">✕</button></div>
        {claude.cargando ? <p>Leyendo el chat en WhatsApp Web…</p> : <>
          {claude.motivo && <small>{claude.motivo}{!claude.leidos ? ' Pega el chat donde dice «PEGA AQUÍ».' : ''}</small>}
          <textarea value={claude.texto} onChange={(e) => setClaude({ ...claude, texto: e.target.value })} rows={10} />
          <div className="at-claude-pie"><PieClaude texto={claude.texto} alListo={() => { setClaude(null); avisar('Consulta copiada. En Claude pega con Ctrl+V y presiona Enter. Después copia la respuesta y aquí usa «📋 Pegar IA».'); }} alFallar={() => avisar('No se pudo copiar. Revisa el permiso del portapapeles.')} /><small>Sin teléfonos, correos ni RUT.</small></div>
        </>}
      </div>}
      <div className="at-acciones">
        {/* 30-12-2026 (Eduardo: «horrible… agranda esos 2 botones chicos y ponles nombres intuitivos»): dos filas claras.
            Arriba lo de los masivos (más discreto); abajo lo de este cliente, con el botón de enviar como protagonista. */}
        <div className="at-fila-masivo">
        {/* 29-12-2026 (Eduardo): la plantilla del WhatsApp del CRM no la maneja el ejecutivo: es un check aparte, no una pestaña. */}
        {!celular && params.get('auto') !== '1' && <label className="at-check at-crm" title="Después de tu envío, la extensión manda la plantilla del botón verde del CRM"><input type="checkbox" checked={medios.crm} onChange={() => alternarMedio('crm')} /> + WhatsApp del CRM</label>}
        {!celular && params.get('auto') !== '1' && medios.web && <label className="at-check at-crm" title="Solo para masivos: marcado, el masivo no envía el WhatsApp Web (sin pausas anti-bloqueo) y lo deja en «WhatsApp pendientes» para después. Se guarda con «💾 Guardar configuración»."><input type="checkbox" checked={colaWsp ?? Boolean(masivoCfg?.wspCola)} onChange={(e) => setColaWsp(e.target.checked)} /> Masivo: WhatsApp Web en cola</label>}
        {/* En la pantalla que abre el flujo/masivo (auto=1) no hay checks ni Guardar, a propósito. Este botón lleva a la
            pantalla normal de Enviar para cambiar la configuración del masivo (Eduardo, 30-12-2026). */}
        {!celular && params.get('auto') === '1' && <button type="button" className="btn at-guardar-masivo" onClick={() => nav('/atender')} title="Abre Enviar en modo normal: ahí marcas los medios, «Masivo: WhatsApp Web en cola» y presionas «💾 Guardar configuración». Si hay un masivo corriendo, deténlo antes desde la cápsula.">⚙ Configuración del masivo</button>}
        {/* Un solo botón para guardar configuraciones (Eduardo, 30-12-2026). Guarda la ficha y la malla de esta plantilla
            y, para los masivos, esta plantilla (en su pestaña), los medios marcados y la promoción. «Iniciar masivo» del CRM
            muestra esto tal cual, sin preguntar. «▶ Lanzar masivo» guarda y parte en el CRM con esta configuración. */}
        {!celular && params.get('auto') !== '1' && plantillaId && (() => {
          const clave = canal === 'outlook' ? 'plantillaCorreo' : 'plantillaWsp';
          const guardada = configDe(plantillaId, canal);
          const ya = guardada.origen !== 'defecto' && guardada.ficha === conFicha && guardada.malla === conMalla && masivoCfg?.[clave] === plantillaId && Boolean(masivoCfg?.promo) === Boolean(promoOn) && Boolean(masivoCfg?.gWeb) === medios.web && Boolean(masivoCfg?.gCrm) === medios.crm && Boolean(masivoCfg?.gCorreo) === medios.correo && (colaWsp == null || Boolean(masivoCfg?.wspCola) === colaWsp);
          const medTxt = [medios.web && ((colaWsp ?? Boolean(masivoCfg?.wspCola)) ? 'WhatsApp Web en cola (sin envío ni pausas)' : 'WhatsApp Web'), medios.crm && 'WhatsApp del CRM', medios.correo && 'correo'].filter(Boolean).join(' + ');
          const guardarTodo = async (silencioso = false) => {
            guardarLocal(plantillaId, canal, { ficha: conFicha, malla: conMalla });
            const r = await pedirRecorrido('leer-config');
            if (r.error) { if (!silencioso) avisar(`Ficha y malla guardadas. Los masivos no: ${r.error}`); return null; }
            const c = { ...(r.config || {}), [clave]: plantillaId, promo: Boolean(promoOn), gWeb: medios.web, gCrm: medios.crm, gCorreo: medios.correo, wspCola: medios.web && (colaWsp ?? Boolean(r.config?.wspCola)) };
            // Configuración por mensaje (Eduardo, 30-12-2026: «si selecciono mensaje Jeannette debería ofrecerme la configuración
            // que seleccioné y mostrarme cuál es»): cada «Guardar» deja también la de este mensaje, que la app del celular
            // muestra y ofrece para lanzar tal cual. Se guarda por nombre: la de WhatsApp y la de correo del mismo mensaje se juntan.
            const nomPl = String(plantillaActiva?.nombre || plantillaId).trim();
            const kPl = nomPl.toLowerCase();
            const cfW = c.plantillaWsp ? configDe(c.plantillaWsp, 'whatsapp') : null;
            const cfC = c.plantillaCorreo ? configDe(c.plantillaCorreo, 'outlook') : null;
            c.presets = { ...(r.config?.presets || {}), [kPl]: { nombre: nomPl, fecha: Date.now(), gWeb: c.gWeb, gCrm: c.gCrm, gCorreo: c.gCorreo, wspCola: Boolean(c.wspCola), promo: c.promo,
              plantillaWsp: c.plantillaWsp || '', plantillaCorreo: c.plantillaCorreo || '', fichaWsp: Boolean(cfW?.ficha), mallaWsp: Boolean(cfW?.malla), mallaCorreo: Boolean(cfC?.malla) } };
            const w = await pedirRecorrido('guardar', c);
            if (w.error) { avisar(w.error); return null; }
            setMasivoCfg(c); setColaWsp(null);
            const otra = canal === 'outlook' ? (c.gWeb && !c.plantillaWsp ? ' Falta guardar la de WhatsApp: elígela en la pestaña WhatsApp y guarda.' : '') : (c.gCorreo && !c.plantillaCorreo ? ' Falta guardar la de correo: elígela en la pestaña Correo y guarda.' : '');
            if (!silencioso) avisar(`💾 Configuración guardada: «${plantillaActiva?.nombre}» para ${canal === 'outlook' ? 'correo' : 'WhatsApp'}, ${conFicha ? 'con' : 'sin'} ficha, ${conMalla ? 'con' : 'sin'} malla, ${promoOn ? 'con' : 'sin'} promoción; masivos con ${medTxt}.${otra}`);
            return c;
          };
          const lanzar = async () => {
            const c = await guardarTodo(true);
            if (!c) return;
            const falta = [c.gWeb && !c.plantillaWsp && 'WhatsApp', c.gCorreo && !c.plantillaCorreo && 'correo'].filter(Boolean);
            if (falta.length) return avisar(`Falta guardar la plantilla de ${falta.join(' y ')}: elígela en esa pestaña y presiona «💾 Guardar configuración».`);
            if (!window.confirm(`¿Lanzar el masivo en el CRM con esta configuración?\n\n${medTxt}${c.plantillaWsp ? `\nWhatsApp: «${plantillas.find((p) => p.id === c.plantillaWsp)?.nombre || ''}»` : ''}${c.plantillaCorreo ? `\nCorreo: «${plantillas.find((p) => p.id === c.plantillaCorreo)?.nombre || ''}»` : ''}\n${c.promo ? 'Con' : 'Sin'} promoción. Se detiene ${c.alto?.modo === 'hora' ? `a las ${c.alto.hora}` : c.alto?.modo === 'leads' ? `después de ${c.alto.leads} clientes` : c.alto?.modo === 'horas' ? `después de ${c.alto.horas} h` : 'al terminar la bandeja'}.\n\nEl CRM recorre la bandeja Remarketing y tipifica cada cliente.`)) return;
            const r = await pedirRecorrido('lanzar', c);
            avisar(r.error ? `No partió: ${r.error}` : '▶ Masivo lanzado en el CRM con tu configuración.');
          };
          return <>
            <button type="button" className={`btn at-guardar-masivo${ya ? ' on' : ''}`} onClick={() => guardarTodo()} title="Guarda la ficha y la malla de esta plantilla y, para tus masivos, esta plantilla, los medios marcados y la promoción. Nada se guarda solo.">{ya ? '✓ Configuración guardada' : '💾 Guardar configuración'}</button>
            <button type="button" className="btn at-guardar-masivo" onClick={lanzar} title="Guarda esta configuración y parte el masivo en el CRM (bandeja Remarketing), sin más ventanas">▶ Lanzar masivo</button>
          </>;
        })()}
        </div>
        <div className="at-fila-cliente">
        {canal === 'whatsapp'
          ? <><button type="button" className="btn wsp grande" disabled={ocupado || Boolean(falta) || faltaTelefono || Boolean(bloqueo)} onClick={accion(enviarWsp)}><Icono n="whatsapp" /> {celular ? 'Compartir en WhatsApp' : ocupado ? 'Preparando…' : 'Enviar por WhatsApp'}</button></>
          : <button type="button" className="btn pri grande" disabled={ocupado || Boolean(falta) || Boolean(bloqueo)} onClick={accion(abrirOutlook)}><Icono n="correo" /> Abrir en Outlook</button>}
        {canal === 'outlook' && !celular && <span className="at-copiar-txt">Copiar:</span>}
        {canal === 'outlook' && !celular && <button type="button" className="btn grande at-responder" disabled={ocupado || Boolean(falta) || Boolean(bloqueo)} onClick={accion(copiarRespuesta)} title="Igual a la vista previa (banner, tabla y negritas), para responder o pegar en Outlook y Outlook web"><Icono n="copiar" t={16} /> Con formato</button>}
        {canal === 'outlook' && !celular && porTipificar && <button type="button" className="btn pri at-ya-envie" disabled={ocupado} onClick={accion(async () => { setPorTipificar(false); await tipificarCorreo(); })} title="Cuando ya respondiste en Outlook web: la extensión busca el lead en el CRM, lo tipifica (Contactado · Correo) y pega este correo como nota de la gestión">✓ Ya lo respondí · tipificar en CRM</button>}
        {canal === 'outlook' && !celular && <span className="at-copias"><button type="button" className="btn" disabled={ocupado || Boolean(falta) || Boolean(bloqueo)} onClick={accion(copiarComoImagen)} title="Copia la vista previa del correo como una sola imagen, para pegarla donde no se aceptan correos con formato"><Icono n="copiar" t={16} /> Como imagen</button><button type="button" className="btn" disabled={ocupado || Boolean(falta) || Boolean(bloqueo)} onClick={accion(copiarComoTexto)} title="Copia solo el texto, sin asteriscos ni formato, por si el programa no acepta el formato"><Icono n="documento" t={16} /> Texto simple</button></span>}
        </div>
      </div>
    </footer>
  );

  // Cliente arriba; Troncal y Remarketing en dos columnas; mensaje al centro con sus opciones
  // arriba y el botón de enviar siempre visible abajo a la derecha.
  return (
    <div className={`at con-guia${carrera && tipo === 'propuesta' ? ' at-cotizando' : ''}${neon ? ' at-con-neon' : ''}`}>
      {neon && <div className="at-masivo-aviso" role="status">
        <b>Masivo en pausa:</b> {plantillaId && plantillaId !== neon.inicial ? <>elegiste «{plantillaActiva?.nombre}».</> : <>este es el mensaje {neon.canal === 'outlook' ? 'de correo' : 'de WhatsApp'} que les llegará a los clientes (marco azul).</>} Ajusta lo que quieras con calma (plantilla, diseño, ficha). El masivo no parte desde aquí: lo confirmas en el CRM.
        <span className="at-masivo-botones">
          {plantillaId && <button type="button" className="btn" title="Queda elegida en cada masivo. Igual puedes cambiarla en «Iniciar masivo»." onClick={() => { window.postMessage({ fuente: 'admision-st', tipo: 'plantilla-fija', canal, id: plantillaId }, '*'); avisar(`💾 Guardada: «${plantillaActiva?.nombre}» será la plantilla de ${canal === 'outlook' ? 'correo' : 'WhatsApp Web'} en cada masivo`); }}>💾 Guardar «{plantillaActiva?.nombre}» para siempre ({canal === 'outlook' ? 'correo' : 'WhatsApp'})</button>}
          <button type="button" className="btn pri" onClick={volverAlCrm}>Listo, volver al CRM →</button>
        </span>
      </div>}
      {params.get('auto') !== '1' && slotBarra && createPortal(<BuscadorEnviar lista={lista} elegir={elegirPost} />, slotBarra)}
      <header className={`at-cliente${params.get('flujo') === 'bandeja' || params.get('desde') === 'crm' ? ' con-volver' : ''}`}>{campoNombre}{campoTelefono}{campoCorreo}{campoTrato}{campoCarrera}<div className="at-botones-cli">{botonGuardar}{botonNuevo}</div>{params.get('desde') === 'crm' && <button type="button" className="btn at-volver-bandeja" onClick={() => window.postMessage({ fuente: 'admision-st', tipo: 'ir-crm' }, '*')} title="Vuelve a la pestaña del CRM. Lo que guardaste con «💾 Guardar configuración» ya lo usa «WhatsApp pendientes».">← Volver al CRM</button>}{params.get('flujo') === 'bandeja' && <button type="button" className="btn at-volver-bandeja" onClick={() => nav('/bandejas')} title="Vuelves al mismo lugar de la lista, con este cliente destacado">← Bandejas</button>}</header>
      {filaCompartidos}
      {colTroncal}
      {/* 30-12-2026 (Eduardo: «arriba no tiene nada que ver con las pestañas de medios»): el Cotizador va bajo la lista de mensajes. */}
      <aside className="at-col at-lado">{cotizacion}{grupo('Remarketing', 'remarketing', mensajesRemarketing)}{botonCotizador && <div className="at-cotizar-zona">{botonCotizador}</div>}{preguntas}</aside>
      <section className="at-centro">{barraHerramientas}{flujoUnoUI}{invitaIA}{avisoPromo}{vistaPrevia}{barraEnvio}</section>
      <PanelGuia carrera={carrera} campana={campana} />
    </div>
  );
}

// Texto editado → HTML con negritas reales, listas y filas «• Dato: valor» como tabla (29-12-2026).
function textoComoHtml(t) {
  return textoAHtmlRico(t);
}

// Trato del mensaje (bienvenido/bienvenida…). Se deduce del nombre; el ejecutivo lo corrige con un clic.
export function Trato({ valor, elegir }) {
  return (
    <div className="trato"><span>Trato:</span>
      {[['m', 'Masculino'], ['f', 'Femenino'], ['n', 'Neutro']].map(([g, t]) => <button key={g} type="button" className={`chip ${valor === g ? 'on' : ''}`} onClick={() => elegir(g)}>{t}</button>)}
    </div>
  );
}
