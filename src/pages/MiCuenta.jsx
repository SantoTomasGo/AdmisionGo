import { useRef, useState } from 'react';
import { perfil as api } from '../lib/datos.js';
import { modoLocal } from '../lib/datos.js';
import { firmaInstitucional } from '../lib/firma.js';
import { exportarRespaldo, importarRespaldo, resumenRespaldo } from '../lib/datos-local.js';
import { useApp } from '../components/comunes.jsx';
import Icono from '../components/Icono.jsx';

export default function MiCuenta() {
  const { perfil, setPerfil, avisar } = useApp();
  const [p, setP] = useState(perfil);
  const firmaRef = useRef(null);
  const set = (k) => (e) => setP({ ...p, [k]: e.target.value });

  async function fotoComprimida(file) {
    const src = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = src;
      await image.decode();
      const side = Math.min(image.naturalWidth, image.naturalHeight);
      const x = (image.naturalWidth - side) / 2;
      const y = (image.naturalHeight - side) / 2;
      const canvas = document.createElement('canvas');
      canvas.width = 256; canvas.height = 256;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(image, x, y, side, side, 0, 0, 256, 256);
      return canvas.toDataURL('image/jpeg', 0.84);
    } finally { URL.revokeObjectURL(src); }
  }

  async function importarFoto(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) { avisar('Selecciona una foto PNG, JPG o WEBP'); return; }
    if (file.size > 6 * 1024 * 1024) { avisar('La foto no puede superar 6 MB'); return; }
    try {
      const foto_data = await fotoComprimida(file);
      setP((actual) => ({ ...actual, foto_data }));
      avisar('Foto cargada. Presiona Guardar');
    } catch { avisar('No se pudo leer la foto'); }
  }

  async function guardar() {
    const firma_html = firmaRef.current?.innerHTML.trim() ? firmaRef.current.innerHTML : '';
    setPerfil(await api.guardar({ ...p, firma_html }));
    avisar('Datos guardados');
  }
  function importarFirma(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg'].includes(file.type)) { avisar('Selecciona una imagen PNG o JPG'); return; }
    if (file.size > 5 * 1024 * 1024) { avisar('La firma PNG/JPG no puede superar 5 MB'); return; }
    const reader = new FileReader();
    reader.onload = () => {
      if (!firmaRef.current || typeof reader.result !== 'string') return;
      firmaRef.current.innerHTML = `<img src="${reader.result}" alt="Firma institucional" style="display:block;max-width:520px;height:auto">`;
      avisar('Firma PNG/JPG importada. Presiona Guardar');
    };
    reader.onerror = () => avisar('No se pudo leer la firma PNG');
    reader.readAsDataURL(file);
  }
  function descargar() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([exportarRespaldo()], { type: 'application/json' }));
    a.download = `respaldo-admisiongo-${new Date().toLocaleDateString('sv-SE')}.json`;
    a.click();
    avisar('Respaldo descargado: perfil, configuración e historial. Contiene datos de postulantes: guárdalo solo en tus cosas.');
  }
  async function restaurar(e) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try {
      const texto = await f.text();
      const r = resumenRespaldo(texto);
      const fecha = r.fecha ? new Date(r.fecha).toLocaleString('es-CL') : 'sin fecha';
      if (!window.confirm(`Respaldo del ${fecha}: ${r.postulantes} postulantes, ${r.interacciones} contactos y ${r.config} ajustes.\n\nReemplaza lo que hay en este computador. ¿Cargarlo?`)) return;
      const n = importarRespaldo(texto); avisar(`Respaldo cargado: ${n} postulantes`); setTimeout(() => window.location.reload(), 900);
    } catch (err) { avisar(err.message); }
  }

  return (
    <div className="col angosto">
      <h1>Mi cuenta</h1>
      <section className="panel">
        <h2>Mis datos para la firma</h2>
        <div className="dos"><label>Nombre y apellido<input value={p.nombre ?? ''} onChange={set('nombre')} /></label><label>Cargo<input value={p.cargo ?? ''} onChange={set('cargo')} /></label></div>
        <div className="dos"><label>Sede<input value={p.sede ?? ''} onChange={set('sede')} /></label><label>Teléfono o WhatsApp<input value={p.telefono ?? ''} onChange={set('telefono')} /></label></div>
        <div className="dos"><label>Correo institucional<input value={p.correo ?? ''} onChange={set('correo')} /></label><label>Dirección de tu sede (opcional)<input value={p.direccion ?? ''} onChange={set('direccion')} placeholder="Ej.: Av. Andrés Bello 2711, Las Condes" /></label></div>
        <h2 className="mt">Tu foto de usuario</h2>
        <p className="suave">Se recorta al centro y se guarda como una miniatura privada para tu avatar de AdmisionGo.</p>
        <div className="foto-perfil-editor">
          <div className="foto-perfil-preview">{p.foto_data ? <img src={p.foto_data} alt="Vista previa de tu foto" /> : <span>{(p.nombre || 'Mi cuenta').split(' ').slice(0, 2).map(x => x[0]).join('').toUpperCase()}</span>}</div>
          <div className="col foto-perfil-acciones">
            <label className="btn">Subir foto<input type="file" accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp" onChange={importarFoto} hidden /></label>
            {p.foto_data && <button type="button" className="btn" onClick={() => setP({ ...p, foto_data: '' })}>Quitar foto</button>}
          </div>
        </div>
        <h2 className="mt">Firma de tus correos</h2>
        <p className="suave">Por defecto tus correos llevan la <b>firma institucional</b>: tus datos de arriba y el banner de acreditación de Santo Tomás. Así se ve:</p>
        <div className="firma-vista" dangerouslySetInnerHTML={{ __html: firmaInstitucional(p) }} />
        <p className="suave">Si prefieres otra firma, pégala aquí (reemplaza la institucional). Déjalo vacío para usar la institucional.</p>
        <div ref={firmaRef} className="firma-pegar" contentEditable suppressContentEditableWarning dangerouslySetInnerHTML={{ __html: perfil.firma_html || '' }} />
        <div className="fila">
          <label className="btn">Importar firma PNG/JPG<input type="file" accept="image/png,image/jpeg,.png,.jpg,.jpeg" onChange={importarFirma} hidden /></label>
          {(p.firma_html || firmaRef.current?.innerHTML) && <button type="button" className="btn" onClick={() => { if (firmaRef.current) firmaRef.current.innerHTML = ''; setP({ ...p, firma_html: '' }); }}>Quitar firma</button>}
          <button className="btn pri" onClick={guardar}><Icono n="guardar" t={16} /> Guardar</button>
        </div>
      </section>
      {modoLocal && (
        <section className="panel">
          <h2>Respaldo: perfil, configuración e historial</h2>
          <p className="suave">Todo se guarda en este computador. Exporta un respaldo y, en otro PC (o en la versión publicada), impórtalo para seguir donde quedaste: tu perfil y firma, estilos y ajustes, postulantes y contactos. El archivo tiene datos de postulantes: no lo compartas con nadie más.</p>
          <div className="fila">
            <button className="btn" onClick={descargar}><Icono n="guardar" t={16} /> Exportar respaldo</button>
            <label className="btn">Importar respaldo<input type="file" accept=".json,application/json" onChange={restaurar} hidden /></label>
          </div>
        </section>
      )}
    </div>
  );
}
