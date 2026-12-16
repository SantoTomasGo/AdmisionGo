import { useRef, useState } from 'react';
import { perfil as api } from '../lib/datos.js';
import { modoLocal } from '../lib/datos.js';
import { exportarRespaldo, importarRespaldo } from '../lib/datos-local.js';
import { useApp } from '../components/comunes.jsx';
import Icono from '../components/Icono.jsx';

export default function MiCuenta() {
  const { perfil, setPerfil, avisar } = useApp();
  const [p, setP] = useState(perfil);
  const firmaRef = useRef(null);
  const set = (k) => (e) => setP({ ...p, [k]: e.target.value });

  async function guardar() {
    const firma_html = firmaRef.current?.innerHTML.trim() ? firmaRef.current.innerHTML : '';
    setPerfil(await api.guardar({ ...p, firma_html }));
    avisar('Datos guardados');
  }
  function descargar() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([exportarRespaldo()], { type: 'application/json' }));
    a.download = `copia-admision-${new Date().toLocaleDateString('sv-SE')}.json`;
    a.click();
  }
  async function restaurar(e) {
    const f = e.target.files?.[0];
    if (!f) return;
    try { const n = importarRespaldo(await f.text()); avisar(`Copia cargada: ${n} postulantes`); setTimeout(() => window.location.reload(), 900); } catch (err) { avisar(err.message); }
  }

  return (
    <div className="col angosto">
      <h1>Mi cuenta</h1>
      <section className="panel">
        <h2>Mis datos para la firma</h2>
        <div className="dos"><label>Nombre y apellido<input value={p.nombre ?? ''} onChange={set('nombre')} /></label><label>Cargo<input value={p.cargo ?? ''} onChange={set('cargo')} /></label></div>
        <div className="dos"><label>Sede<input value={p.sede ?? ''} onChange={set('sede')} /></label><label>Teléfono o WhatsApp<input value={p.telefono ?? ''} onChange={set('telefono')} /></label></div>
        <label>Correo institucional<input value={p.correo ?? ''} onChange={set('correo')} /></label>
        <h2 className="mt">Firma de tus correos</h2>
        <p className="suave">Si tienes la firma oficial con logo, ábrela en Outlook, cópiala y pégala aquí. Si lo dejas vacío, se usa una firma con tus datos.</p>
        <div ref={firmaRef} className="firma-pegar" contentEditable suppressContentEditableWarning dangerouslySetInnerHTML={{ __html: perfil.firma_html || '' }} />
        <button className="btn pri" onClick={guardar}><Icono n="guardar" t={16} /> Guardar</button>
      </section>
      {modoLocal && (
        <section className="panel">
          <h2>Copia de seguridad de tus postulantes</h2>
          <p className="suave">Tus postulantes se guardan en este computador. Descarga una copia cada semana y guárdala en tu OneDrive. Si cambias de computador, carga la copia aquí.</p>
          <div className="fila">
            <button className="btn" onClick={descargar}><Icono n="guardar" t={16} /> Descargar copia</button>
            <label className="btn">Cargar copia<input type="file" accept=".json,application/json" onChange={restaurar} hidden /></label>
          </div>
        </section>
      )}
    </div>
  );
}
