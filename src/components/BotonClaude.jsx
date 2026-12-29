import { useState } from 'react';
import { leerChatWsp } from '../lib/whatsapp.js';
import { consultaParaClaude, urlProyecto } from '../lib/proyectoClaude.js';
import { copiarTexto } from '../lib/portapapeles.js';
import { telefonoWhatsApp } from '../lib/formato.js';

// «Preguntar a Claude» en cualquier pestaña donde aparece un cliente (Eduardo, 29-12-2026): lee el chat en
// WhatsApp Web (o usa los mensajes que ya trae la pantalla, por ejemplo los del CRM), arma la consulta sin
// teléfonos, correos ni RUT y la deja lista para copiar y abrir el Proyecto de Claude.
export default function BotonClaude({ nombre = '', telefono = '', carrera = '', mensajes = null, canal = 'whatsapp', yaHablamosHoy = false, chico = false }) {
  const [st, setSt] = useState(null);
  const abrir = async () => {
    setSt({ cargando: true });
    let msgs = Array.isArray(mensajes) ? mensajes : []; let motivo = msgs.length ? `${msgs.length} mensajes de esta pantalla.` : '';
    if (telefonoWhatsApp(telefono)) {
      const r = await leerChatWsp(telefono);
      if (r.mensajes?.length) { msgs = r.mensajes; motivo = `Leí ${r.mensajes.length} mensajes del chat de WhatsApp Web.`; } else if (!msgs.length) motivo = r.motivo || 'No encontré mensajes en WhatsApp Web.';
    }
    setSt({ texto: consultaParaClaude({ nombre, carrera, canal, yaHablamosHoy, mensajes: msgs }), motivo, leidos: msgs.length });
  };
  const copiar = async () => {
    if (!(await copiarTexto(st.texto))) { setSt({ ...st, motivo: 'No se pudo copiar. Revisa el permiso del portapapeles.' }); return; }
    window.open(urlProyecto() || 'https://claude.ai/new', '_blank', 'noopener');
    setSt(null);
  };
  return (
    <>
      <button type="button" className={chico ? 'adm-b' : 'btn'} disabled={st?.cargando} onClick={(e) => { e.stopPropagation(); abrir(); }} title="Copia todo el chat con el cliente y su contexto para tu Proyecto de Claude">🤖 {st?.cargando ? 'Leyendo chat…' : 'Preguntar a Claude'}</button>
      {st && !st.cargando && (
        <div className="at-claude" role="dialog" aria-label="Consulta para Claude" onClick={(e) => e.stopPropagation()}>
          <div className="at-claude-cab"><b>🤖 Consulta para Claude</b><button type="button" onClick={() => setSt(null)} aria-label="Cerrar">✕</button></div>
          {st.motivo && <small>{st.motivo}{!st.leidos ? ' Pega el chat donde dice «PEGA AQUÍ».' : ''}</small>}
          <textarea value={st.texto} onChange={(e) => setSt({ ...st, texto: e.target.value })} rows={10} />
          <div className="at-claude-pie"><button type="button" className="btn pri" onClick={copiar}>Copiar y abrir {urlProyecto() ? 'mi Proyecto' : 'Claude'}</button><small>Sin teléfonos, correos ni RUT. La respuesta la pegas en Enviar con «📋 Pegar IA».</small></div>
        </div>
      )}
    </>
  );
}
