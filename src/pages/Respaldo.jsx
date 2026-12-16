import { useState } from 'react';
import { exportarRespaldo, importarRespaldo } from '../lib/datos-local.js';
import { copiarTexto } from '../lib/portapapeles.js';
import { useApp } from '../components/comunes.jsx';

// Los postulantes viven solo en este navegador: esta página permite sacar y restaurar una copia.
export default function Respaldo() {
  const { avisar } = useApp();
  const [msg, setMsg] = useState('');

  const descargar = () => {
    const blob = new Blob([exportarRespaldo()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `respaldo-admision-${new Date().toLocaleDateString('sv-SE')}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const cargarArchivo = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const n = importarRespaldo(await f.text());
      setMsg(`Respaldo cargado: ${n} postulantes. Recargando…`);
      setTimeout(() => window.location.reload(), 900);
    } catch (err) { setMsg(err.message); }
  };

  return (
    <div className="col">
      <h1>Respaldo de mis datos</h1>
      <div className="aviso info">
        Tus postulantes, seguimientos, propuestas y firma se guardan <b>solo en este navegador</b>. No se suben a GitHub ni a ningún servidor.
        Si borras los datos del navegador o cambias de computador, se pierden: descarga un respaldo al terminar cada jornada
        y guárdalo en tu OneDrive institucional.
      </div>
      <div className="grid g2">
        <div className="card">
          <h2>Descargar respaldo</h2>
          <p className="suave">Archivo JSON con todo lo registrado en este equipo. Contiene datos personales: guárdalo en una carpeta privada.</p>
          <div className="fila">
            <button className="btn pri" onClick={descargar}>Descargar respaldo</button>
            <button className="btn" onClick={async () => avisar((await copiarTexto(exportarRespaldo())) ? 'Respaldo copiado' : 'No se pudo copiar')}>Copiar como texto</button>
          </div>
        </div>
        <div className="card">
          <h2>Restaurar o pasar a otro equipo</h2>
          <p className="suave">Carga un respaldo descargado antes. Se combina con el catálogo vigente.</p>
          <input type="file" accept="application/json,.json" onChange={cargarArchivo} />
          {msg && <p>{msg}</p>}
        </div>
      </div>
    </div>
  );
}
