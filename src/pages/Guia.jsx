import { Link } from 'react-router-dom';
import { PRIORIDADES } from '../lib/bandejas.js';

// Guía de uso diario (Eduardo, 23-12-2026): todo lo necesario para trabajar con AdmisionGo y la extensión
// sin depender de Claude. Texto fijo; las reglas de prioridad se toman de src/lib/bandejas.js.
const S = ({ t, children }) => <section className="guia-s"><h2>{t}</h2>{children}</section>;

export default function Guia() {
  return (
    <div className="guia">
      <h1>Guía de uso diario</h1>
      <p className="guia-intro">Cómo trabajar cada día con AdmisionGo y la extensión. Todo funciona solo: no necesitas a Claude para usarlo.</p>

      <S t="1. Al empezar el día">
        <ol>
          <li>Abre el CRM en Edge con tu sesión iniciada, y también WhatsApp Web y Outlook web.</li>
          <li>Abre AdmisionGo. Si la red bloquea la web, usa el ícono <b>AdmisionGo Local</b> del escritorio: es la misma plataforma.</li>
          <li>Revisa que arriba diga <b>Extensión ✓</b>. Si no, usa el ícono <b>Actualizar Admision ST</b> y recarga con F5.</li>
          <li>Ve a <Link to="/bandejas">Bandejas</Link> y presiona <b>⚡ Actualización rápida (~1 min)</b>: abre solo las tarjetas nuevas, las que cambiaron y las con movimiento en las últimas 48 horas. La primera lectura del día es completa (unos 5 minutos); las siguientes toman menos de 1 minuto. <b>🔎 Actualización profunda (~5 min)</b> abre todas, una por una, cuando quieras. La extensión abre una pestaña del CRM, abre cada tarjeta, lee la conversación, la cierra y vuelve sola. Verás «tarjeta 12 de 94» en vivo, con <b>Pausar</b> y <b>Detener</b>.</li>
          <li>En <b>Plan de acción de hoy</b> presiona <b>Empezar: atender uno por uno</b>. Te muestra un cliente a la vez, en este orden: cerrar matrícula, responder a quien te escribió, contactar a quien pidió información y retomar conversaciones. Al terminar cada uno, presiona <b>Listo, siguiente cliente</b>: queda en su historial.</li>
          <li>Tarjeta en rojo con <b>⛔ No trabajar</b>: pidió la baja. La extensión no le envía nada (ni masivo, ni pendientes, ni WhatsApp, ni plantilla del CRM).</li>
          <li>¿No sabes qué responder? <b>Preguntarle a Claude qué responder</b> (o ChatGPT, NotebookLM, Gemini) copia la conversación ordenada, la ficha de la carrera de MÍMIR y las reglas. Pega con Ctrl+V en la IA y revisa la respuesta antes de enviarla.</li>
        </ol>
      </S>

      <S t="2. Bandejas: a quién atender primero">
        <p>Cada cliente queda en un grupo según lo último que pasó en su conversación:</p>
        <ul className="guia-prios">{PRIORIDADES.map(([id, t, d, c]) => <li key={id} style={{ '--p': c }}><b>{t}</b>: {d}.</li>)}</ul>
        <p>Atiende de arriba hacia abajo. En cada tarjeta verás:</p>
        <ul>
          <li>Lo último que dijo el cliente.</li>
          <li><b>Qué hacer</b> y cómo escribirle: con la ventana de 24 h abierta, en el chat del CRM; si está cerrada, con una plantilla o por WhatsApp Web.</li>
          <li>Quién lo atendió antes y si le ofrecieron algún beneficio. <b>Confirma que siga vigente antes de repetirlo.</b></li>
        </ul>
        <p><b>Atender en Enviar</b> abre el cliente con la plantilla sugerida. Revisa el texto, envía y la extensión tipifica. Después marca <b>Hecho hoy</b>.</p>
      </S>

      <S t="3. Qué responder según lo que dicen">
        <ul>
          <li><b>Precio, valor, descuento o beca:</b> usa el cotizador. Solo valores con su fuente; nunca inventes montos.</li>
          <li><b>Matrícula, documentos o pago:</b> plantilla «Información de matrícula».</li>
          <li><b>Horario, malla, modalidad o duración:</b> «Responder consulta», con los datos de <Link to="/carreras">Carreras</Link>.</li>
          <li><b>«No me interesa», «más adelante» o «no tengo tiempo»:</b> «Respuesta a objeción», sin presionar.</li>
          <li><b>«Sí, confirmo» o «me interesa»:</b> «Presentación de carrera».</li>
          <li><b>Nunca respondió:</b> «Reactivación». <b>Llenó el formulario de nuevo:</b> «Primer contacto».</li>
        </ul>
      </S>

      <S t="4. Masivo (recorrido de la base)">
        <ol>
          <li>En el CRM, filtra la bandeja como quieras y presiona <b>▶ Iniciar masivo</b> en la cápsula (<b>⚙ Configurar masivo</b> solo abre las opciones; no envía nada).</li>
          <li>Elige las gestiones (WhatsApp Web, WhatsApp del CRM, correo) y un <b>alto</b>: por cantidad, por hora o por tiempo.</li>
          <li>Antes de partir te muestra cuántos clientes va a trabajar y a qué hora terminaría. Si pasa de las 21:00, te avisa.</li>
          <li>Durante el recorrido verás «cliente 3 de 20» y la hora estimada de término. Al terminar sale el resumen.</li>
          <li>Si lo detienes a mitad de un cliente, usa <b>⏯ Terminar flujo</b> para hacer solo lo que faltó.</li>
          <li>Los WhatsApp que quedaron en cola se envían desde <Link to="/actividad">Actividad</Link> (uno o todos) o desde la cápsula.</li>
        </ol>
      </S>

      <S t="5. Si algo se queda pegado">
        <ul>
          <li><b>Correo que no sale:</b> recarga Outlook web con F5. El masivo ya lo recarga antes de cada correo.</li>
          <li><b>«La extensión se actualizó»:</b> recarga con F5 la página donde lo dice.</li>
          <li><b>La cápsula no responde:</b> abre el menú de la extensión y presiona ⏹ Detener. Después recarga el CRM.</li>
          <li><b>La web no abre (bloqueo de red):</b> usa AdmisionGo Local.</li>
          <li><b>Versiones distintas:</b> presiona «Actualizar aplicación» arriba a la derecha y usa el ícono «Actualizar Admision ST».</li>
        </ul>
      </S>

      <S t="6. Reglas que nunca cambian">
        <ul>
          <li>No inventar precios, becas, beneficios, fechas ni datos de carreras.</li>
          <li>Tipificar siempre después de cada contacto.</li>
          <li>Cuidar el WhatsApp: ritmo humano, tope diario y nada de envíos tarde en la noche.</li>
          <li>Los datos de clientes quedan solo en este computador.</li>
        </ul>
      </S>
    </div>
  );
}
