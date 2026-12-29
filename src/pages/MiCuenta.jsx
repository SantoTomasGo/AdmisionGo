import { useState } from 'react';
import { perfil as api } from '../lib/datos.js';
import { modoLocal } from '../lib/datos.js';
import { firmaInstitucional } from '../lib/firma.js';
import { exportarRespaldo, importarRespaldo, resumenRespaldo } from '../lib/datos-local.js';
import { useApp } from '../components/comunes.jsx';
import Icono from '../components/Icono.jsx';
import CuentasClaude from '../components/CuentasClaude.jsx';
import InstalarExtension from '../components/InstalarExtension.jsx';
import { exportarPreferencias, aplicarPreferencias, usarRecomendadas, mantenerPropias, origenPreferencias } from '../lib/preferencias.js';

export default function MiCuenta() {
  const { perfil, setPerfil, avisar } = useApp();
  const [p, setP] = useState(perfil);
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
    setPerfil(await api.guardar({ ...p, firma_html: '' }));
    avisar('Datos guardados');
  }

  // Configuración de la extensión (masivo, bajas, cola, cápsula…), para que el respaldo sirva en otro navegador.
  const conExt = (tipo, datos) => new Promise((ok) => {
    if (!document.documentElement.dataset.admisionExt) return ok(null);
    const t = setTimeout(() => { window.removeEventListener('message', m); ok(null); }, 4000);
    const m = (e) => { if (e.source === window && e.data?.fuente === 'admision-st-ext' && e.data.tipo === 'ext-respaldo-respuesta') { clearTimeout(t); window.removeEventListener('message', m); ok(e.data); } };
    window.addEventListener('message', m);
    window.postMessage({ fuente: 'admision-st', tipo, datos }, '*');
  });
  async function descargar() {
    const ext = await conExt('ext-respaldo-pedir');
    const j = JSON.parse(exportarRespaldo()); if (ext?.datos) j.extension = ext.datos;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(j)], { type: 'application/json' }));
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
      const fecha = r.fecha ? new Date(r.fecha).toLocaleString('es-CL', { hourCycle: 'h23' }) : 'sin fecha';
      if (!window.confirm(`Respaldo del ${fecha}: ${r.postulantes} postulantes, ${r.interacciones} contactos y ${r.config} ajustes.\n\nSe UNE con lo que hay en este computador (no se borra nada). Los postulantes repetidos (mismo RUT o teléfono) quedan una sola vez, con todos sus contactos. ¿Unirlo?`)) return;
      const n = importarRespaldo(texto);
      const ext = JSON.parse(texto).extension ? await conExt('ext-respaldo-cargar', JSON.parse(texto).extension) : null;
      avisar(`Respaldo unido: ${n.nuevos} postulantes nuevos, ${n.unidos} unificados y ${n.contactos} contactos agregados${ext?.ok ? ` · extensión: ${ext.cargados} ajustes y listas (bajas incluidas)` : JSON.parse(texto).extension ? ' · instala la extensión y vuelve a importar para traer su configuración' : ''}`); setTimeout(() => window.location.reload(), 900);
    } catch (err) { avisar(err.message); }
  }

  return (
    <div className="col mc-ancho">
      <h1>Mi cuenta</h1>
      <div className="mc-dos">
      <div className="mc-izq">
      {modoLocal && (
        <section className="panel mc-pasar">
          <h2>Pasar AdmisionGo a otro navegador o PC</h2>
          <p className="suave">Para no partir de cero en Opera, Edge, Chrome u otro PC: en el navegador que ya usas presiona <b>Exportar todo</b>; en el nuevo, instala la extensión y presiona <b>Importar todo</b>. Trae tu perfil y firma, estilos, plantillas, postulantes e historial, y la configuración de la extensión (masivo, plantillas fijas, bajas, cola y cápsula). Se une con lo que ya haya, sin borrar nada. El archivo tiene datos de postulantes: guárdalo solo en tus cosas.</p>
          <div className="fila">
            <button className="btn pri" onClick={descargar}><Icono n="guardar" t={16} /> Exportar todo</button>
            <label className="btn">⬆ Importar todo<input type="file" accept=".json,application/json" onChange={restaurar} hidden /></label>
          </div>
        </section>
      )}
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
        <p className="suave">Todos usamos la misma <b>firma institucional</b>: se arma sola con tus datos de arriba y el banner de acreditación de Santo Tomás. Así se ve en tus correos:</p>
        <div className="firma-vista" dangerouslySetInnerHTML={{ __html: firmaInstitucional(p) }} />
        <div className="fila">
          <button className="btn pri" onClick={guardar}><Icono n="guardar" t={16} /> Guardar</button>
        </div>
      </section>
      <CuentasClaude />
      {modoLocal && (
        <section className="panel">
          <h2>Estilo y preferencias de WhatsApp y correo</h2>
          <p className="suave">Solo configuración (estilo de ficha, diseño y banner del correo, Outlook app o web, qué se adjunta, flujo después de enviar; la cápsula vuelve a su lugar recomendado). No cambia si trabajas en troncal o remarketing, ni incluye postulantes, mensajes ni tu firma.
            {' '}Ahora usas: <b>{{ recomendada: 'la configuración recomendada', propia: 'tu propia selección', archivo: 'una configuración cargada desde archivo' }[origenPreferencias()] || 'tu propia selección'}</b>.</p>
          <div className="fila">
            <button className="btn pri" onClick={async () => { if (!confirm('¿Cargar la configuración recomendada? Reemplaza tus estilos y opciones de WhatsApp y correo (no toca postulantes ni firma).')) return; try { await usarRecomendadas(); setTimeout(() => location.reload(), 500); } catch (e) { avisar(e.message); } }}><Icono n="actualizar" t={16} /> Usar configuración recomendada</button>
            <button className="btn" onClick={() => { mantenerPropias(); avisar('Listo: se mantiene tu propia selección'); }}>Mantener la mía</button>
            <button className="btn" onClick={() => exportarPreferencias().then(() => avisar('Preferencias descargadas: preferencias-admisiongo.json'))}><Icono n="guardar" t={16} /> Respaldar mis preferencias</button>
            <label className="btn">Cargar preferencias<input type="file" accept=".json,application/json" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; try { await aplicarPreferencias(JSON.parse(await f.text())); location.reload(); } catch (err) { avisar(err.message); } }} /></label>
          </div>
        </section>
      )}
      </div>
      <aside className="mc-der"><InstalarExtension /></aside>
      </div>
    </div>
  );
}
