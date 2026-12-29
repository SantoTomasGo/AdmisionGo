import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { enlaceEnviar } from '../lib/llevarAEnviar.js';
import { leerChatWsp, hayExtension } from '../lib/whatsapp.js';
import { consultaParaClaude, destinosClaude, consultaPara } from '../lib/proyectoClaude.js';
import { useApp } from './comunes.jsx';
import { copiarTexto } from '../lib/portapapeles.js';
import { historialParaClaude } from '../lib/historialClaude.js';
import { telefonoWhatsApp } from '../lib/formato.js';

// «Preguntar a Claude» en cualquier pestaña donde aparece un cliente (Eduardo, 29-12-2026): lee el chat en
// WhatsApp Web (o usa los mensajes que ya trae la pantalla, por ejemplo los del CRM), arma la consulta sin
// teléfonos, correos ni RUT y la deja lista para copiar y abrir el Proyecto de Claude.
// Botones para abrir la consulta en el proyecto principal o en una cuenta alternativa (Mi cuenta → Cuentas de Claude).
// Abre Claude en una pestaña nueva. Con la extensión la abre ella: así funciona aunque la lectura del chat
// haya tardado (el navegador bloquea ventanas que no vienen de un clic reciente).
export function abrirClaude(url) {
  const u = url || 'https://claude.ai/new';
  if (hayExtension()) { window.postMessage({ fuente: 'admision-st', tipo: 'abrir-claude', url: u }, '*'); return true; }
  return Boolean(window.open(u, '_blank'));
}
// «Preguntar a la IA» de un clic (Eduardo, 29-12-2026): el chat se lee en segundo plano (sin cambiar de pestaña),
// la consulta se copia y se abre altiro el Proyecto de Claude. Si algo falla, se muestra el cuadro de siempre.
export async function copiarYAbrirClaude(texto, perfil = {}) {
  const [d] = destinosClaude();
  if (!(await copiarTexto(consultaPara(d, texto, perfil)))) return false;
  abrirClaude(d.url);
  return true;
}

export function PieClaude({ texto, alListo, alFallar }) {
  const { perfil } = useApp();
  const destinos = destinosClaude();
  const ir = async (d) => {
    if (!(await copiarTexto(consultaPara(d, texto, perfil || {})))) return alFallar?.();
    abrirClaude(d.url);
    alListo?.(d);
  };
  return <span className="at-claude-destinos">{destinos.map((d, i) => <button key={d.url + i} type="button" className={`btn${i === 0 ? ' pri' : ''}`} onClick={() => ir(d)} title={d.url}>Copiar y abrir {d.nombre}</button>)}</span>;
}

export default function BotonClaude({ nombre = '', telefono = '', email = '', postulanteId = '', carrera = '', mensajes = null, canal = 'whatsapp', yaHablamosHoy = false, chico = false }) {
  const { perfil } = useApp();
  const [st, setSt] = useState(null);
  const navegar = useNavigate();
  // La respuesta de Claude siempre pasa por Enviar información (ficha, adjuntos y tipificación incluidos).
  const llevar = async () => {
    let t = ''; try { t = await navigator.clipboard.readText(); } catch { /* sin permiso */ }
    if (!t.trim()) { setSt((s) => ({ ...(s || {}), esperaRespuesta: true, motivo: 'No encontré nada copiado: en Claude copia la respuesta y vuelve a presionar.' })); return; }
    setSt(null);
    navegar(enlaceEnviar({ nombre, telefono, email, carrera, texto: t, canal }));
  };
  const abrir = async () => {
    setSt({ cargando: true });
    let msgs = Array.isArray(mensajes) ? mensajes : []; let motivo = msgs.length ? `${msgs.length} mensajes de esta pantalla.` : '';
    let leidos = [];
    if (telefonoWhatsApp(telefono)) {
      const r = await leerChatWsp(telefono);
      leidos = r.mensajes || [];
      if (!leidos.length && !msgs.length) motivo = r.motivo || 'No encontré mensajes en WhatsApp Web.';
    }
    // Registro guardado + lo leído ahora + lo que trae la pantalla, sin duplicar y en orden.
    const h = await historialParaClaude({ telefono, email, postulanteId, leidos: [...msgs, ...leidos] }).catch(() => null);
    if (h?.mensajes.length) { msgs = h.mensajes; motivo = `Historial: ${h.mensajes.length} mensajes (${leidos.length} leídos ahora en WhatsApp Web${h.nuevos ? `, ${h.nuevos} nuevos guardados` : ''}${h.correos ? `, ${h.correos} correo${h.correos === 1 ? '' : 's'}` : ''}).`; } else if (leidos.length) msgs = leidos;
    const texto = consultaParaClaude({ nombre, carrera, canal, yaHablamosHoy, mensajes: msgs });
    if (msgs.length && await copiarYAbrirClaude(texto, perfil || {})) { setSt({ texto, motivo: `${motivo} Consulta copiada y Claude abierto: pégala con Ctrl+V.`, leidos: msgs.length, esperaRespuesta: true }); return; }
    setSt({ texto, motivo, leidos: msgs.length });
  };
  return (
    <>
      <button type="button" className={chico ? 'adm-b' : 'btn'} disabled={st?.cargando} onClick={(e) => { e.stopPropagation(); abrir(); }} title="Copia todo el chat con el cliente y su contexto para tu Proyecto de Claude">🤖 {st?.cargando ? 'Leyendo chat…' : 'Preguntar a Claude'}</button>
      {st?.esperaRespuesta && (
        <div className="at-claude" role="dialog" aria-label="Respuesta de Claude" onClick={(e) => e.stopPropagation()}>
          <div className="at-claude-cab"><b>🤖 Respuesta de Claude</b><button type="button" onClick={() => setSt(null)} aria-label="Cerrar">✕</button></div>
          <small>{st.motivo}</small>
          <p style={{ margin: '8px 0' }}>Cuando Claude responda, copia el mensaje y presiona el botón: se abre <b>Enviar información</b> con el cliente y el mensaje listos para sumar ficha o adjuntos, enviar y tipificar.</p>
          <div className="at-claude-pie"><button type="button" className="btn pri" onClick={llevar}>📋 Pegar respuesta y llevar a Enviar</button></div>
        </div>
      )}
      {st && !st.cargando && !st.esperaRespuesta && (
        <div className="at-claude" role="dialog" aria-label="Consulta para Claude" onClick={(e) => e.stopPropagation()}>
          <div className="at-claude-cab"><b>🤖 Consulta para Claude</b><button type="button" onClick={() => setSt(null)} aria-label="Cerrar">✕</button></div>
          {st.motivo && <small>{st.motivo}{!st.leidos ? ' Pega el chat donde dice «PEGA AQUÍ».' : ''}</small>}
          <textarea value={st.texto} onChange={(e) => setSt({ ...st, texto: e.target.value })} rows={10} />
          <div className="at-claude-pie"><PieClaude texto={st.texto} alListo={() => setSt(null)} alFallar={() => setSt({ ...st, motivo: 'No se pudo copiar. Revisa el permiso del portapapeles.' })} /><small>Sin teléfonos, correos ni RUT.</small> <button type="button" className="btn" onClick={llevar}>📋 Pegar respuesta y llevar a Enviar</button></div>
        </div>
      )}
    </>
  );
}
