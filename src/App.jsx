import { useEffect, useRef, useState, useCallback } from 'react';
import { HashRouter, MemoryRouter, Routes, Route, NavLink, Navigate } from 'react-router-dom';
import { supabase, configurado } from './lib/supabase.js';
import { cargarBannerFirma } from './lib/firma.js';
import { modoLocal, catalogo, perfil as perfilApi, plantillas as plApi, postulantes as postApi, interacciones as intApi } from './lib/datos.js';
import { AppCtx } from './components/comunes.jsx';
import Icono from './components/Icono.jsx';
import Version from './components/Version.jsx';
import BuscadorGlobal from './components/BuscadorGlobal.jsx';
import Login from './pages/Login.jsx';
import Inicio from './pages/Inicio.jsx';
import Atender from './pages/Atender.jsx';
import Postulantes from './pages/Postulantes.jsx';
import Postulante from './pages/Postulante.jsx';
import Recorrido from './pages/Recorrido.jsx';
import Actividad from './pages/Actividad.jsx';
import Bandejas from './pages/Bandejas.jsx';
import Guia from './pages/Guia.jsx';
import Admision from './pages/Admision.jsx';
import { ControlLectura } from './components/GuiaAdmision.jsx';
import Catalogo from './pages/Catalogo.jsx';
import Plantillas from './pages/Plantillas.jsx';
import Propuesta from './pages/Propuesta.jsx';
import MiCuenta from './pages/MiCuenta.jsx';
import GuiaFuentes from './pages/GuiaFuentes.jsx';
import Bienvenida from './pages/Bienvenida.jsx';
import { incorporarExternos } from './lib/registroExterno.js';
import { renderizar, construirContexto } from './lib/plantillas.js';
import { iniciarRegistroCompartido, sincronizarRegistro } from './lib/registroCompartido.js';
import { iniciarPreferencias } from './lib/preferencias.js';
import logoAdmisionGo from './assets/logo-admisiongo.png';

const PLANTILLA_PRIMER_CONTACTO_SIN_CARRERA = {
  id: 'base:whatsapp/primer_contacto_general',
  canal: 'whatsapp',
  categoria: 'primer_contacto_general',
  nombre: 'Primer contacto · Sin carrera',
  asunto: '',
  cuerpo: 'Hola {{primer_nombre}} 👋\nSoy {{ejecutivo_nombre}}\n{{ejecutivo_cargo}} de *Santo Tomás*, vi que te interesa estudiar en modalidad Online.\n\n¿Te puedo ayudar con información o dudas?',
  owner: null,
  favorita: true,
};

export default function App() {
  const [sesion, setSesion] = useState(undefined);
  useEffect(() => {
    if (!configurado) return;
    supabase.auth.getSession().then(({ data }) => setSesion(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSesion(s));
    return () => data.subscription.unsubscribe();
  }, []);
  // Dentro de un marco (vista previa) la dirección no se puede usar: se navega en memoria.
  const Router = window.self !== window.top ? MemoryRouter : HashRouter;
  if (!configurado) return <Router><Plataforma /><ControlLectura /></Router>;
  if (sesion === undefined) return <div className="vacio">Cargando…</div>;
  if (!sesion) return <Login />;
  return <HashRouter><Plataforma /><ControlLectura /></HashRouter>;
}

// [ruta, ícono, nombre en la barra (corto, para que la barra sea idéntica en todas las secciones), nombre completo]
const MENU = [
  ['/', 'inicio', 'Inicio', 'Inicio'],
  ['/atender', 'enviar', 'Enviar', 'Enviar información'],
  ['/postulantes', 'personas', 'Postulantes', 'Postulantes'],
  ['/actividad', 'tendencia', 'Actividad', 'Actividad'],
  ['/bandejas', 'bandeja', 'Bandejas', 'Bandejas del CRM (Outbound y Meta)'],
  ['/carreras', 'birrete', 'Carreras', 'Carreras y valores'],
  ['/admision', 'documento', 'Admisión', 'Guía de Admisión Sede Online: requisitos, vías de ingreso y carreras'],
  ['/mensajes', 'mensajes', 'Mensajes', 'Mensajes listos'],
];

// Ejemplo de cada plantilla para verlo antes de iniciar un masivo (Eduardo, 29-12-2026: «es como empezarlo a ciegas»).
// Usa un cliente de ejemplo; lo que depende de la carrera y sus valores queda entre corchetes.
function ejemploPlantilla(p, perfil = {}) {
  try {
    const ctx = construirContexto({ postulante: { nombre: 'Camila Rojas' }, perfil });
    return renderizar(p.cuerpo || '', { ...ctx, primer_nombre: 'Camila', nombre: 'Camila Rojas' }).slice(0, 1500);
  } catch { return ''; }
}

function Plataforma() {
  const [perfil, setPerfil] = useState(null);
  const [carreras, setCarreras] = useState([]);
  const [plantillas, setPlantillas] = useState([]);
  const [toast, setToast] = useState(null);

  const relojAviso = useRef(null);
  const avisar = useCallback((m) => { setToast(m); clearTimeout(relojAviso.current); relojAviso.current = setTimeout(() => setToast(null), 3200); }, []);
  const recargarCatalogo = useCallback(() => catalogo.carreras().then(setCarreras).catch((e) => avisar(e.message)), [avisar]);
  const recargarPlantillas = useCallback(() => plApi.lista().then((lista) => {
    const tieneBase = lista.some((p) => p.canal === 'whatsapp' && p.categoria === 'primer_contacto_general');
    const todas = tieneBase ? lista : [...lista, PLANTILLA_PRIMER_CONTACTO_SIN_CARRERA];
    setPlantillas(todas);
    // Lista de plantillas para el cuadro «Iniciar masivo» de la extensión: ahí se puede cambiar siempre (29-12-2026).
  }).catch(() => {}), []);
  useEffect(() => {
    const todas = plantillas;
    try { localStorage.setItem('st-admision-plantillas', JSON.stringify(todas.filter((p) => p.id && ['whatsapp', 'outlook'].includes(p.canal)).map((p) => ({ id: p.id, nombre: p.nombre, canal: p.canal, categoria: p.categoria || '', ejemplo: ejemploPlantilla(p, perfil ?? {}) })))); } catch { /* sin almacenamiento */ }
  }, [plantillas, perfil]);
  const [actualizando, setActualizando] = useState('');
  const limpiarCacheAplicacion = useCallback(async () => {
    // Actualiza a la fuerza la extensión y la web. Solo elimina cachés técnicas del navegador:
    // no toca localStorage, IndexedDB ni ningún dato (historial, postulantes, perfiles).
    // 0) Sincroniza Edge y Chrome (30-12-2026, Eduardo: «el mismo botón de actualizar debería sincronizar»). Ya no
    //    corre sola cada 20-30 s, porque ponía lenta la navegación. Une sin borrar nada.
    if (document.documentElement.dataset.admisionExt) {
      setActualizando('Sincronizando navegadores…');
      await Promise.all([
        sincronizarRegistro().catch(() => {}),
        new Promise((ok) => {
          const id = `sx-${Date.now()}`;
          const t = setTimeout(() => { window.removeEventListener('message', m); ok(); }, 90000);
          function m(e) { if (e.source !== window || e.data?.fuente !== 'admision-st-ext' || e.data.tipo !== 'sincronizar-ext-respuesta' || e.data.id !== id) return; clearTimeout(t); window.removeEventListener('message', m); ok(); }
          window.addEventListener('message', m);
          window.postMessage({ fuente: 'admision-st', tipo: 'sincronizar-ext', id }, '*');
        }),
      ]);
    }
    // 1) Extensión: si está instalada, se le pide bajar y activar la última versión y se espera su respuesta.
    if (document.documentElement.dataset.admisionExt) {
      setActualizando('Actualizando extensión…');
      await new Promise((listo) => {
        const fin = setTimeout(() => { window.removeEventListener('message', m); listo(); }, 4 * 60000);
        function m(e) {
          if (e.source !== window || e.data?.fuente !== 'admision-st-ext' || e.data.tipo !== 'actualizar-estado') return;
          if (e.data.detalle) setActualizando(e.data.detalle);
          if (e.data.fin) { clearTimeout(fin); window.removeEventListener('message', m); setTimeout(listo, 1500); }
        }
        window.addEventListener('message', m);
        window.postMessage({ fuente: 'admision-st', tipo: 'actualizar-todo' }, '*');
      });
    }
    // 2) Web: se borran cachés y se recarga pidiendo la página nueva al servidor (no la del navegador).
    setActualizando('Actualizando web…');
    const limite = new Promise((resolve) => setTimeout(resolve, 2000));
    try {
      await Promise.race([Promise.all([
        ('caches' in window) ? window.caches.keys().then((nombres) => Promise.all(nombres.map((n) => window.caches.delete(n)))) : Promise.resolve(),
        navigator.serviceWorker ? navigator.serviceWorker.getRegistrations().then((registros) => Promise.all(registros.map((r) => r.unregister()))) : Promise.resolve(),
      ]), limite]);
    } finally {
      const u = new URL(window.location.href);
      u.searchParams.set('v', Date.now());
      window.location.replace(u.toString());
    }
  }, []);

  useEffect(() => {
    // Primera vez en este navegador: carga la configuración recomendada (la de Eduardo) antes de leer el perfil.
    // Si cargó algo y no viene de un envío automático del CRM, recarga una vez para que todas las pantallas la tomen.
    cargarBannerFirma().catch(() => {}).then(() => (modoLocal ? iniciarPreferencias() : false))
      .then((cargo) => { if (cargo && !/auto=1/.test(location.hash)) { setTimeout(() => location.reload(), 500); return; } return perfilApi.mio().then(setPerfil); })
      .catch((e) => avisar(e.message));
    recargarCatalogo();
    recargarPlantillas();
  }, [recargarCatalogo, recargarPlantillas, avisar]);
  // Registro compartido entre navegadores (solo en modo local: los datos viven en el navegador).
  useEffect(() => { if (modoLocal) iniciarRegistroCompartido(); }, []);

  const ctx = { perfil, setPerfil, carreras, recargarCatalogo, plantillas, recargarPlantillas, avisar, esEditor: perfil?.rol === 'editor' };
  // Lo registrado desde la extensión aparece sin recargar, solo en pantallas de consulta
  // (inicio y planilla): nunca mientras se escribe un mensaje o se editan datos de un postulante.
  const [rev, setRev] = useState(0);
  useEffect(() => {
    const f = () => { const h = window.location.hash.split('?')[0]; if (['', '#', '#/', '#/postulantes'].includes(h) && !document.activeElement?.matches('input, textarea, select, [contenteditable]')) setRev((r) => r + 1); };
    window.addEventListener('st-datos-externos', f);
    // Envíos por el WhatsApp del CRM detectados por la extensión: se anotan en el registro personal.
    const m = async (e) => {
      if (e.source !== window || e.data?.fuente !== 'admision-st-ext' || e.data.tipo !== 'registro-externo') return;
      const ids = await incorporarExternos(e.data.items);
      window.postMessage({ fuente: 'admision-st', tipo: 'registro-externo-ok', ids }, '*');
      if (ids.length) window.dispatchEvent(new Event('st-datos-externos'));
    };
    window.addEventListener('message', m);
    // Lista de leads ya trabajados (teléfono/correo + fecha de la última gestión) para que la extensión
    // marque la bandeja del CRM como "trabajado" o "pendiente".
    const trabajados = () => Promise.all([postApi.lista(), intApi.ultimas()]).then(([l, u]) => {
      const items = {};
      for (const p of l) {
        const f = u[p.id]?.created_at; if (!f) continue;
        const t = String(p.telefono ?? '').replace(/\D/g, '').slice(-9);
        if (t.length === 9) items[t] = f;
        if (p.email) items[`e:${p.email.trim().toLowerCase()}`] = f;
      }
      window.postMessage({ fuente: 'admision-st', tipo: 'trabajados', items }, '*');
    }).catch(() => {});
    // AdmisionGo Móvil (24-12-2026): copia de clientes e historial (con fecha y hora) para la extensión,
    // que la guarda en el Drive privado del ejecutivo. No cambia nada en esta pantalla.
    const respaldoMovil = () => Promise.all([postApi.lista(), intApi.todas(), perfilApi.mio()]).then(([l, todas, pf]) => {
      const hist = {};
      for (const i of todas) { const h = (hist[i.postulante_id] ||= []); if (h.length < 60) h.push({ f: i.created_at, c: i.canal, k: i.tipo || '', a: i.asunto || '', t: String(i.contenido || '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, 1500) }); }
      const clientes = l.map((p) => ({ id: p.id, nombre: p.nombre || '', telefono: p.telefono || '', email: p.email || '', carrera: p.carreras?.nombre || '', carrera_id: p.carrera_id || '', estado: p.estado || '', proximo: p.proximo_seguimiento || '', obs: String(p.observaciones || '').slice(0, 400), etiquetas: p.etiquetas || [], act: p.updated_at || '', hist: hist[p.id] || [] }));
      const perfil = { nombre: pf?.nombre || '', cargo: pf?.cargo || '', telefono: pf?.telefono || '', whatsapp: pf?.whatsapp || '', correo: pf?.correo || '', institucion_firma: pf?.institucion_firma || '', sede: pf?.sede || '' };
      window.postMessage({ fuente: 'admision-st', tipo: 'respaldo-movil', datos: { fecha: Date.now(), perfil, clientes } }, '*');
    }).catch(() => {});
    // Registro único (25-12-2026): TODAS las gestiones, completas y con id estable, para el registro en la nube
    // que alimenta al celular. El id es el del registro externo si vino de afuera (así no se duplica).
    const registroTotal = () => Promise.all([postApi.lista(), intApi.todas()]).then(([l, todas]) => {
      const pm = new Map(l.map((p) => [p.id, p]));
      const items = todas.map((i) => { const p = pm.get(i.postulante_id) || {}; return { id: i.ext_id || `pc|${i.id}`, f: i.created_at, c: i.canal, k: i.tipo || '', a: i.asunto || '', t: String(i.contenido || '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/[ \t]+/g, ' ').trim().slice(0, 4000), tel: String(p.telefono || '').replace(/\D/g, '').slice(-9), em: String(p.email || '').trim().toLowerCase(), n: p.nombre || '' }; });
      window.postMessage({ fuente: 'admision-st', tipo: 'registro-pc', datos: { fecha: Date.now(), items } }, '*');
    }).catch(() => {});
    const sincronia = () => { respaldoMovil(); registroTotal(); };
    let tc = 0;
    const alCambiar = () => { clearTimeout(tc); tc = setTimeout(sincronia, 4000); };
    window.addEventListener('st-datos-cambio', alCambiar);
    window.addEventListener('st-datos-externos', alCambiar);
    const tm0 = setTimeout(sincronia, 8000);
    const tm = setInterval(sincronia, 2 * 60000);
    const t0 = setTimeout(trabajados, 3000);
    const ti = setInterval(trabajados, 5 * 60000);
    window.addEventListener('st-datos-externos', trabajados);
    return () => { clearTimeout(tc); window.removeEventListener('st-datos-cambio', alCambiar); window.removeEventListener('st-datos-externos', alCambiar); clearTimeout(t0); clearInterval(ti); clearTimeout(tm0); clearInterval(tm); window.removeEventListener('st-datos-externos', trabajados); window.removeEventListener('st-datos-externos', f); window.removeEventListener('message', m); };
  }, []);

  if (!perfil) return <div className="vacio">Cargando…</div>;

  return (
    <AppCtx.Provider value={ctx}>
      <header className="barra no-print">
        <div className="barra-in">
          <NavLink to="/" className="marca" aria-label="AdmisiónGo!"><img src={logoAdmisionGo} alt="AdmisiónGo!" /></NavLink>
          <nav aria-label="Navegación principal">{MENU.map(([to, ic, t, largo]) => <NavLink key={to} to={to} end={to === '/'} title={largo} aria-label={largo}><Icono n={ic} t={18} /><span>{t}</span></NavLink>)}</nav>
          {/* Lugar para el buscador de clientes de Enviar (29-12-2026): la página lo pone aquí con un portal. */}
          <div id="barra-slot" className="barra-slot"><BuscadorGlobal /></div>
          <div className="barra-acciones">
          <Version />
          <button className="boton-cache" type="button" onClick={limpiarCacheAplicacion} disabled={Boolean(actualizando)} title="Sincroniza Edge y Chrome, y fuerza la última versión de la web y de la extensión; conserva todos los datos">
            <Icono n="actualizar" t={16} /> <span>{actualizando || 'Actualizar aplicación'}</span>
          </button>
          <NavLink to="/mi-cuenta" className="cuenta" title="Mi cuenta"><span className="avatar-cuenta">{perfil.foto_data ? <img src={perfil.foto_data} alt="" /> : (perfil.nombre || 'Mi cuenta').split(' ').slice(0, 2).map(x => x[0]).join('').toUpperCase()}</span><span>{perfil.nombre?.split(' ')[0] || 'Mi cuenta'}</span></NavLink>
          </div>
        </div>
      </header>
      <main className="pagina" key={rev}>
        {!perfil.nombre ? <Bienvenida /> : (
          <Routes>
            <Route path="/" element={<Inicio />} />
            <Route path="/atender" element={<Atender />} />
            <Route path="/postulantes" element={<Postulantes />} />
            <Route path="/postulantes/:id" element={<Postulante />} />
            <Route path="/recorrido" element={<Recorrido />} />
            <Route path="/actividad" element={<Actividad />} />
            <Route path="/bandejas" element={<Bandejas />} />
            <Route path="/guia" element={<Guia />} />
            <Route path="/admision" element={<Admision />} />
            <Route path="/carreras" element={<Catalogo />} />
            <Route path="/mensajes" element={<Plantillas />} />
            <Route path="/propuesta/:id" element={<Propuesta />} />
            <Route path="/mi-cuenta" element={<MiCuenta />} />
            <Route path="/fuentes" element={<GuiaFuentes />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        )}
      </main>
      {toast && <div className="toast">{toast}</div>}
    </AppCtx.Provider>
  );
}
