import { useEffect, useState } from 'react';
import { postulantes } from '../lib/datos.js';
import PorResponder from '../components/PorResponder.jsx';
import AtencionInteligente from '../components/AtencionInteligente.jsx';
import { hayExtension } from '../lib/whatsapp.js';
import HistorialFlujos from '../components/HistorialFlujos.jsx';
import FlujosContexto from '../components/FlujosContexto.jsx';
import '../theme/inicio.css';
import '../theme/whatsapp-pagina.css';

// Pestaña WhatsApp (Eduardo, 31-12-2026: «esa visual me gusta mucho, debería ser una pestaña de registro de WhatsApp Web»).
// Junta en un solo lugar lo que pasa en WhatsApp Web: quién espera respuesta, lo atendido hoy y la atención automática.
// Usa los mismos componentes de Inicio (no se quitó nada de Inicio).
const MARCAS = [
  ['#F26549', 'Responder', 'el cliente escribió último: ábrelo primero'],
  ['#00A884', '✓ Trabajado hh:mm', 'le escribiste hoy'],
  ['#2F6FB5', 'Mañana', 'lo dejaste para mañana'],
  ['#7B3FC4', 'Trabajar hoy', 'llegó el día que marcaste'],
  ['#8A9A97', 'Último envío dd-mm', 'trabajado otro día'],
  ['#B7C2C0', 'No trabajar', 'apagado; vuelve si el cliente escribe'],
];

export default function WhatsApp() {
  const [lista, setLista] = useState([]);
  useEffect(() => { const f = () => postulantes.lista().then(setLista); f(); window.addEventListener('st-refrescar', f); return () => window.removeEventListener('st-refrescar', f); }, []);
  return (
    <div className="ini wsp-pag">
      <header className="wsp-cab">
        <div>
          <h1>WhatsApp Web</h1>
          <p>Quién te escribió, a quién atendiste hoy y la atención automática. Se actualiza solo mientras WhatsApp Web está abierto.</p>
        </div>
        <ul className="wsp-marcas" aria-label="Qué significa cada marca en la lista de chats">
          {MARCAS.map(([c, t, d]) => <li key={t}><span style={{ background: c }}>{t}</span>{d}</li>)}
        </ul>
      </header>
      {!hayExtension() && <p className="wsp-sin">Esta pestaña necesita la extensión AdmisionGo y WhatsApp Web abierto en este navegador. Instálala desde el botón «Instalar extensión» de arriba y abre web.whatsapp.com.</p>}
      <PorResponder lista={lista} />
      <AtencionInteligente />
      <FlujosContexto />
      <HistorialFlujos />
    </div>
  );
}
