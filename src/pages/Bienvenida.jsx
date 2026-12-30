import { useState } from 'react';
import { perfil as api } from '../lib/datos.js';
import { useApp } from '../components/comunes.jsx';
import { restaurarRespaldo } from '../lib/respaldoCompleto.js';

// Primera vez: solo pide lo que va en la firma de los mensajes.
export default function Bienvenida() {
  const { perfil, setPerfil, avisar } = useApp();
  const [p, setP] = useState({ ...perfil, cargo: perfil.cargo || 'Ejecutivo de Admisión' });
  const set = (k) => (e) => setP({ ...p, [k]: e.target.value });
  async function guardar(e) {
    e.preventDefault();
    if (!p.nombre?.trim()) return avisar('Escribe tu nombre');
    setPerfil(await api.guardar({ ...p, nombre: p.nombre.trim() }));
  }
  return (
    <form className="bienvenida" onSubmit={guardar}>
      <h1>Bienvenido</h1>
      <p>Estos datos van en la firma de tus mensajes y propuestas. Se piden una sola vez.</p>
      <label>Tu nombre y apellido<input autoFocus value={p.nombre ?? ''} onChange={set('nombre')} /></label>
      <label>Cargo<input value={p.cargo ?? ''} onChange={set('cargo')} /></label>
      <div className="dos">
        <label>Sede<input value={p.sede ?? ''} onChange={set('sede')} /></label>
        <label>Teléfono o WhatsApp<input value={p.telefono ?? ''} onChange={set('telefono')} /></label>
      </div>
      <label>Correo institucional<input type="email" value={p.correo ?? ''} onChange={set('correo')} /></label>
      <button className="btn pri grande">Comenzar</button>
      <div className="bienvenida-importar">
        <span>¿Ya usas AdmisionGo en otro navegador o PC?</span>
        <label className="btn">⬆ Importar configuración<input type="file" accept=".json,application/json" onChange={(e) => restaurarRespaldo(e, avisar)} hidden /></label>
        <small>Elige el respaldo que descargaste allá con «Exportar todo» (Mi cuenta). Trae tu perfil, plantillas, ajustes y la configuración de la extensión, sin borrar nada.</small>
      </div>
    </form>
  );
}
