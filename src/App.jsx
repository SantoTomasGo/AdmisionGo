import { useEffect, useState, useCallback } from 'react';
import { HashRouter, MemoryRouter, Routes, Route, NavLink, useNavigate } from 'react-router-dom';
import { supabase, configurado } from './lib/supabase.js';
import { catalogo, perfil as perfilApi, revision, modoLocal } from './lib/datos.js';
import { AppCtx, LOGO_ST } from './components/comunes.jsx';
import Login from './pages/Login.jsx';
import Inicio from './pages/Inicio.jsx';
import Postulantes from './pages/Postulantes.jsx';
import Postulante from './pages/Postulante.jsx';
import Catalogo from './pages/Catalogo.jsx';
import Carrera from './pages/Carrera.jsx';
import Generador from './pages/Generador.jsx';
import Propuesta from './pages/Propuesta.jsx';
import Plantillas from './pages/Plantillas.jsx';
import Biblioteca from './pages/Biblioteca.jsx';
import Revision from './pages/Revision.jsx';
import Perfil from './pages/Perfil.jsx';
import GuiaFuentes from './pages/GuiaFuentes.jsx';
import Respaldo from './pages/Respaldo.jsx';
import PropuestaRapida from './pages/PropuestaRapida.jsx';

export default function App() {
  const [sesion, setSesion] = useState(undefined);

  useEffect(() => {
    if (!configurado) return;
    supabase.auth.getSession().then(({ data }) => setSesion(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSesion(s));
    return () => data.subscription.unsubscribe();
  }, []);

  // Sin Supabase: modo local (solo GitHub). Los datos de postulantes quedan en este navegador.
  // Dentro de un marco (vista previa) la URL no se puede usar: se navega en memoria.
  const Router = window.self !== window.top ? MemoryRouter : HashRouter;
  if (!configurado) return <Router><Plataforma sesion={{ user: { email: 'Datos guardados en este equipo' } }} /></Router>;
  if (sesion === undefined) return <div className="vacio">Cargando…</div>;
  if (!sesion) return <Login />;
  return <HashRouter><Plataforma sesion={sesion} /></HashRouter>;
}

function Plataforma({ sesion }) {
  const [perfil, setPerfil] = useState(null);
  const [carreras, setCarreras] = useState([]);
  const [pendientes, setPendientes] = useState(0);
  const [toast, setToast] = useState(null);

  const avisar = useCallback((m) => { setToast(m); setTimeout(() => setToast(null), 2200); }, []);
  const recargarCatalogo = useCallback(() => catalogo.carreras().then(setCarreras).catch((e) => avisar(e.message)), [avisar]);
  const recargarPendientes = useCallback(() => revision.pendientes().then((p) => setPendientes(p.length)).catch(() => {}), []);

  useEffect(() => {
    perfilApi.mio().then(setPerfil).catch((e) => avisar(e.message));
    recargarCatalogo();
    recargarPendientes();
  }, [recargarCatalogo, recargarPendientes, avisar]);

  const ctx = { sesion, perfil, setPerfil, carreras, recargarCatalogo, avisar, esEditor: perfil?.rol === 'editor', pendientes, recargarPendientes };

  return (
    <AppCtx.Provider value={ctx}>
      <div className="shell">
        <nav className="side">
          <div className="logo"><img src={LOGO_ST} alt="Santo Tomás" onError={(e) => { e.currentTarget.style.display = 'none'; }} /><div className="logo-sub">Plataforma de Admisión</div></div>
          <NavLink to="/" end>Propuesta rápida</NavLink>
          <NavLink to="/panel">Panel</NavLink>
          <NavLink to="/postulantes">Postulantes</NavLink>
          <NavLink to="/generador">Comunicaciones</NavLink>
          <NavLink to="/propuesta">Comparar programas</NavLink>
          <NavLink to="/catalogo">Carreras</NavLink>
          <NavLink to="/biblioteca">Biblioteca</NavLink>
          <NavLink to="/fuentes">Guía de fuentes</NavLink>
          <NavLink to="/plantillas">Plantillas</NavLink>
          <NavLink to="/revision">Revisión {pendientes > 0 && <span className="badge warn">{pendientes}</span>}</NavLink>
          <div className="grow" />
          {!document.documentElement.dataset.admisionExt && <a href="https://github.com/SantoTomasGo/AdmisionGo#extensión-para-edge-y-chrome" target="_blank" rel="noreferrer">Instalar extensión</a>}
          <NavLink to="/perfil">Mi perfil y firma</NavLink>
          {modoLocal
            ? <NavLink to="/respaldo">Respaldo de mis datos</NavLink>
            : <a href="#" onClick={(e) => { e.preventDefault(); supabase.auth.signOut(); }}>Cerrar sesión</a>}
          <div className="pie">{sesion.user.email}</div>
        </nav>
        <main className="main">
          <BarraSuperior />
          <Routes>
            <Route path="/" element={<PropuestaRapida />} />
            <Route path="/panel" element={<Inicio />} />
            <Route path="/postulantes" element={<Postulantes />} />
            <Route path="/postulantes/:id" element={<Postulante />} />
            <Route path="/catalogo" element={<Catalogo />} />
            <Route path="/catalogo/:id" element={<Carrera />} />
            <Route path="/generador" element={<Generador />} />
            <Route path="/propuesta" element={<Propuesta />} />
            <Route path="/propuesta/:id" element={<Propuesta />} />
            <Route path="/plantillas" element={<Plantillas />} />
            <Route path="/biblioteca" element={<Biblioteca />} />
            <Route path="/revision" element={<Revision />} />
            <Route path="/perfil" element={<Perfil />} />
            <Route path="/fuentes" element={<GuiaFuentes />} />
            <Route path="/respaldo" element={<Respaldo />} />
          </Routes>
        </main>
      </div>
      {toast && <div className="toast">{toast}</div>}
    </AppCtx.Provider>
  );
}

function BarraSuperior() {
  const nav = useNavigate();
  const [t, setT] = useState('');
  return (
    <div className="topbar no-print">
      <form className="buscar" onSubmit={(e) => { e.preventDefault(); nav(`/catalogo?q=${encodeURIComponent(t)}`); }}>
        <input value={t} onChange={(e) => setT(e.target.value)} placeholder="Buscar carrera… (Enter)" />
      </form>
      <button className="btn pri" onClick={() => nav('/postulantes/nuevo')}>+ Postulante</button>
      <button className="btn" onClick={() => nav('/generador')}>Redactar</button>
    </div>
  );
}
