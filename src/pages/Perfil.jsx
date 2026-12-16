import { useState, useEffect } from 'react';
import { perfil as api } from '../lib/datos.js';
import { useApp, Campo } from '../components/comunes.jsx';
import { INSTITUCIONES } from '../lib/formato.js';

export default function Perfil() {
  const { perfil, setPerfil, avisar } = useApp();
  const [p, setP] = useState(perfil);
  useEffect(() => setP(perfil), [perfil]);
  if (!p) return <div className="vacio">Cargando…</div>;
  const set = (k) => (e) => setP({ ...p, [k]: e.target.value });

  function firmaSugerida() {
    const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
    return `<table cellpadding="0" cellspacing="0" style="font-family:Calibri,Arial,sans-serif;font-size:10.5pt;color:#222;margin-top:12px"><tr><td style="border-left:3px solid #004F45;padding-left:10px"><b style="color:#004F45;font-size:11.5pt">${esc(p.nombre)}</b><br>${esc(p.cargo)}${p.institucion_firma ? `<br>${esc(p.institucion_firma)}` : ''}${p.sede ? ` · Sede ${esc(p.sede)}` : ''}<br>${[p.telefono, p.correo].filter(Boolean).map(esc).join(' · ')}</td></tr></table>`;
  }

  return (
    <div className="col" style={{ maxWidth: 820 }}>
      <h1>Mi perfil y firma</h1>
      <div className="card grid g2">
        <Campo label="Nombre"><input value={p.nombre ?? ''} onChange={set('nombre')} /></Campo>
        <Campo label="Cargo"><input value={p.cargo ?? ''} onChange={set('cargo')} /></Campo>
        <Campo label="Institución en la firma"><select value={p.institucion_firma ?? ''} onChange={set('institucion_firma')}><option value="">Santo Tomás (general)</option>{Object.values(INSTITUCIONES).map((v) => <option key={v}>{v}</option>)}</select></Campo>
        <Campo label="Sede"><input value={p.sede ?? ''} onChange={set('sede')} /></Campo>
        <Campo label="Teléfono"><input value={p.telefono ?? ''} onChange={set('telefono')} /></Campo>
        <Campo label="WhatsApp (si es distinto)"><input value={p.whatsapp ?? ''} onChange={set('whatsapp')} /></Campo>
        <Campo label="Correo institucional" ancho={2}><input value={p.correo ?? ''} onChange={set('correo')} /></Campo>
        <Campo label="Firma HTML para Outlook (opcional; puedes pegar la firma oficial)" ancho={2}><textarea value={p.firma_html ?? ''} onChange={set('firma_html')} /></Campo>
        <div className="fila"><button className="btn" onClick={() => setP({ ...p, firma_html: firmaSugerida() })}>Generar firma simple con mis datos</button></div>
        {p.firma_html && <div style={{ gridColumn: 'span 2' }}><div className="suave peq">Vista previa:</div><div className="preview" dangerouslySetInnerHTML={{ __html: p.firma_html }} /></div>}
        <div><button className="btn pri" onClick={async () => { try { const g = await api.guardar(p); setPerfil(g); avisar('Perfil guardado'); } catch (e) { avisar(e.message); } }}>Guardar</button></div>
      </div>
      <div className="suave peq">Rol: {p.rol === 'editor' ? 'Editor (puede aprobar cambios de datos institucionales)' : 'Ejecutivo'}</div>
    </div>
  );
}
