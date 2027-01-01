import { useState } from 'react';
import { tramoVigente, fechaCorta } from '../lib/campana.js';
import { detalleBeca } from '../lib/propuesta.js';
import { copiarTexto } from '../lib/portapapeles.js';
import { useApp } from './comunes.jsx';

// Respuestas listas para pegar en WhatsApp Web (Eduardo, 29-12-2026): somos Sede Online, así que solo va lo que
// le sirve a un cliente online (becas, CAE, gratuidad, descuento vigente…), con formato de WhatsApp (*negrita*).
// Todo sale de la guía (docs/guia-admision-sede-online-2027.md) y del comunicado de campaña; nada se inventa aquí.
// «fuente» queda solo en el código como procedencia: no se muestra ni se copia.
function oferta() {
  const t = tramoVigente();
  if (!t) return null;
  return t.mensaje_cliente || `Hoy tenemos *${t.porcentaje}% de descuento en el arancel* (hasta el ${fechaCorta(t.hasta)}).`;
}

export function respuestasCliente({ ejecutivo = '' } = {}) {
  const of = oferta();
  const beca = detalleBeca(null, tramoVigente());
  return [
    // 30-12-2026 (Eduardo, correo de una clienta: «¿cuál es la beca que usted me dice?»): respuesta para quien
    // contesta el «Masivo Jeannette». La «beca aprobada» es la campaña vigente del comunicado de Admisión.
    ...(beca ? [{
      id: 'cual-beca', t: '¿Cuál es la beca?', fuente: 'Comunicado interno de campaña (oficial), mismo dato que el masivo «Masivo Jeannette»',
      texto: [
        'Gracias por responder. Te cuento el detalle de la *beca aprobada* para estudiar online:',
        '',
        beca,
        '',
        'La matrícula es 100% en línea y yo te acompaño en cada paso. Indícame tu carrera y te envío el valor con la beca aplicada.',
        '',
        '¿Comenzamos tu proceso de matrícula? Te guío paso a paso.',
      ].join('\n'),
    }] : []),
    {
      // 01-01-2027 (Eduardo): respuesta fija para quien pregunta por la beca del masivo, sirve con cualquier carrera.
      id: 'beca-asegurar', t: 'La beca, puntualmente (35% hasta el lunes 4)', fuente: 'Pedido de Eduardo, 01-01-2027 · descuento: comunicado interno de campaña',
      texto: [
        'Te explico puntualmente: la beca tiene relación a asegurar tu matrícula antes del día lunes 4 de enero. Si firmas y pagas tu contrato hasta esa fecha, obtienes un *35% de descuento en el arancel* de tu carrera online.',
        '',
        'Para dejarla reservada, envíame por aquí tu *cédula de identidad* por ambos lados, tu *licencia de enseñanza media* y tu *concentración de notas de enseñanza media*. Con eso ingreso tu matrícula y te llega al correo el contrato para firmar en línea.',
        '',
        '¿Comenzamos tu proceso de matrícula? Te guío paso a paso.',
      ].join('\n'),
    },
    {
      // 01-01-2027 (Eduardo): documentos para iniciar la matrícula.
      id: 'documentos-matricula', t: 'Documentos para matricularse', fuente: 'Atenciones de Eduardo, 31-12-2026 y 01-01-2027',
      texto: [
        'Para iniciar tu matrícula necesito que me envíes por aquí tres documentos: tu *cédula de identidad* por ambos lados (o pasaporte), tu *licencia de enseñanza media* y tu *concentración de notas de enseñanza media*.',
        '',
        'Con eso ingreso tu matrícula en el sistema y te llega al correo el contrato para firmar en línea, desde el celular o el computador. Recuerda que el 35% de descuento en el arancel vale si firmas y pagas hasta el lunes 4 de enero.',
        '',
        '¿Comenzamos tu proceso de matrícula? Te guío paso a paso.',
      ].join('\n'),
    },
    {
      id: 'becas', t: 'Becas', fuente: 'Guía 5.2 (oficial) · 5.3 y 5.5 (secundaria: confirmar antes de prometer %)',
      texto: [
        'Te cuento cómo funcionan los beneficios en la *modalidad online*:',
        '',
        '• La *Gratuidad* y la *Beca de Matrícula* no aplican a las carreras online.',
        '• Sí puedes financiar tu arancel con el *CAE* (Crédito con Garantía Estatal), postulando con el *FUAS* del Mineduc.',
        '• Santo Tomás tiene *becas y descuentos internos* según tu situación (por ejemplo, convenio con tu empleador o institución, hermano estudiando en Santo Tomás, segunda carrera o pago al contado). Cuéntame tu caso y te indico cuál aplica.',
        ...(of ? ['', `${of}`] : []),
        '',
        'Indícame si aplica alguno de estos casos y comenzamos tu proceso de matrícula.',
      ].join('\n'),
    },
    {
      id: 'cae', t: 'CAE', fuente: 'Guía 5.3 (capacitación DAE, secundaria) · FUAS (oficial)',
      texto: [
        'Sobre el *CAE* (Crédito con Garantía Estatal):',
        '',
        '• Se postula completando el *FUAS* del Mineduc, dentro del plazo que define el Mineduc.',
        '• Cubre *hasta el arancel de referencia* de la carrera. *No cubre la matrícula*, que se paga al matricularte.',
        '• Si quedas seleccionado, el beneficio se aplica cuando se publican los resultados.',
        '',
        'Indícame si ya completaste el FUAS. Mientras tanto puedes asegurar tu cupo: la matrícula es 100% en línea y yo me encargo de gestionarla contigo. ¿Comenzamos tu proceso de matrícula? Te guío paso a paso.',
      ].join('\n'),
    },
    {
      id: 'gratuidad', t: 'Gratuidad', fuente: 'Guía 5.2 (oficial)',
      texto: [
        'La *Gratuidad no aplica a la modalidad online*. Pero tienes otras alternativas para financiar tu carrera:',
        '',
        '• *CAE*, postulando con el FUAS del Mineduc.',
        '• *Becas y descuentos internos* de Santo Tomás según tu caso.',
        ...(of ? [`• ${of}`] : []),
        '',
        '¿Te cuento cuál te conviene más?',
      ].join('\n'),
    },
    ...(of ? [{
      id: 'descuento', t: 'Descuento vigente', fuente: 'Comunicado interno de campaña (oficial). Recuerda: cotización y matrícula en 0% en sistema.',
      texto: [`${of}`, '', 'Es una muy buena oportunidad para asegurar tu cupo. ¿Comenzamos tu proceso de matrícula? Te guío paso a paso.'].join('\n'),
    }] : []),
    // Forma de vender de una compañera con buenos resultados (chat real 28 al 30-12-2026, Guía 8.1, secundaria).
    // Un paso por mensaje y una pregunta corta al final. Sin emojis ni datos del cliente.
    {
      id: 'modalidad', t: 'Cómo es estudiar online', fuente: 'Guía 2 (oficial) y 8.1 (chat de una compañera, secundaria)',
      texto: [
        'La carrera es *100% online y principalmente asincrónica*:',
        '',
        '• Sin horarios fijos de clases.',
        '• Aula virtual disponible *24/7* desde cualquier dispositivo.',
        '• Compatible con trabajo, familia y otras responsabilidades.',
        '• Se recomienda dedicar *2 a 3 horas diarias* al estudio.',
        '',
        '*¿Cómo se organiza?*',
        '• El año tiene *5 bimestres de 8 semanas*, con 1 semana de descanso entre cada uno.',
        '• En cada bimestre cursas generalmente *2 a 3 asignaturas*.',
        '• Cada asignatura tiene *2 clases en vivo*: en la semana 2 (bienvenida y planificación) y en la semana 5 (dudas y preparación de la evaluación final). Si no puedes conectarte, *quedan grabadas*.',
        '',
        'Además cuentas con docentes especialistas, tutor(a) de acompañamiento, *SOFIA 24/7* y Mesa de Ayuda Tecnológica.',
        '',
        '¿Te acomoda esta modalidad? Si te parece, te envío los valores con los beneficios vigentes y la malla de la carrera.',
      ].join('\n'),
    },
    {
      id: 'promo-redes', t: 'Matrícula gratis en redes', fuente: 'Guía 8.1 (secundaria: lo informado a una compañera el 28-12-2026; confirmar con Admisión si vuelve a aparecer)',
      texto: [
        'Gracias por contarme. Lo revisé: la publicación de *matrícula gratis* corresponde a carreras *presenciales* y a la Universidad. En la *Sede Online* ese beneficio no aplica.',
        '',
        ...(of ? [`Lo que sí tienes en tu carrera online: ${of}`, ''] : []),
        'Si tienes la imagen de la publicación, envíamela y lo reviso con Admisión. ¿Comenzamos tu proceso de matrícula? Te guío paso a paso.',
      ].join('\n'),
    },
    {
      id: 'datos', t: 'Datos para matricular', fuente: 'Guía 8.1 (secundaria)',
      texto: [
        'Mientras cargo tus documentos, indícame estos datos para crear tu perfil:',
        '',
        '• Nombre completo:',
        '• Dirección y comuna:',
        '• Ciudad:',
        '• Etnia:',
        '• Estado civil:',
        '• Correo actualizado:',
        '• ¿Presentas alguna discapacidad?:',
        '',
        'El proceso es así: creo tu perfil, aplico tu beneficio y te envío tus credenciales para que desde tu usuario *firmes* y *pagues* la matrícula.',
      ].join('\n'),
    },
    {
      id: 'paso-a-paso', t: 'Paso a paso firma y pago', fuente: 'Guía 8.1 (secundaria): Autoservicio Santo Tomás',
      texto: [
        '*Paso a paso para tu matrícula, Santo Tomás Online*',
        '',
        'Acceso: https://selferviceprd.santotomas.cl/PROD/twbkwbis.P_GenMenu?name=bmenu.P_MainMnu',
        'ID: ',
        'NIP: ',
        '',
        '*Paso 1: Firma de documentos*',
        '• Ingresa al enlace y presiona «Continuar».',
        '• Verifica tus datos personales y tu carrera.',
        '• Revisa tu correo e ingresa el código de verificación.',
        '• Firma los documentos de matrícula.',
        '',
        '*Paso 2: Pago de matrícula*',
        '• Ingresa al mismo enlace con tus datos y sigue: Alumnos → Cuentas de alumnos y Pago en línea.',
        '• Selecciona «Cuota de matrícula».',
        '• Presiona «Calcular para pagar».',
        '• Selecciona «Pago en línea» y elige *Webpay*.',
        '',
        'Avísame cuando firmes y cuando pagues, así valido todo contigo.',
      ].join('\n'),
    },
    {
      id: 'bienvenida', t: 'Matrícula lista (bienvenida)', fuente: 'Guía 1 (inicio de clases) y 8.1 (secundaria) · tutoría: Guía 2 (oficial)',
      texto: [
        '*¡Felicitaciones! Tu proceso de admisión finalizó con éxito.*',
        '',
        'Inicio de clases: *15 de marzo de 2027*.',
        '',
        'Antes de comenzar:',
        '• Revisa tu correo y confirma que recibiste tu *contrato firmado*. Si no lo encuentras, avísame y te lo reenvío.',
        '• Tu *tutor(a) académico(a)* te contactará para darte la bienvenida y resolver tus primeras dudas.',
        '• Activa tus credenciales pasadas *24 horas* desde tu matrícula, o recupéralas en https://recuperatuclave.santotomas.cl',
        '• La *carga de asignaturas* la gestiona tu tutor(a), que te explicará el proceso antes del inicio de clases.',
        '',
        'Contacto de Tutoría: tutores.sedeonline@santotomas.cl · 600 085 0404 · (2) 2380 5188',
        '',
        '¡Mucho éxito en este nuevo desafío! Bienvenido(a) a Santo Tomás Sede Online.',
      ].join('\n'),
    },
    {
      id: 'matricula', t: 'Cómo matricularse', fuente: 'Guía 5.1 (oficial / correo de Admisión Online) · proceso de la Guía 8.1 (secundaria)',
      texto: [
        'La matrícula es *100% en línea*:',
        '',
        '• Me envías tu cédula por ambos lados y tu licencia de enseñanza media.',
        '• Yo creo tu perfil, aplico tu beneficio y te envío tus credenciales.',
        '• Desde tu usuario *firmas* el contrato y *pagas* la matrícula por *Webpay*, con débito o crédito.',
        '',
        'Asegura hoy tu cupo: la matrícula es 100% en línea y yo me encargo de gestionarla contigo. ¿Comenzamos tu proceso de matrícula? Te guío paso a paso.',
      ].join('\n'),
    },
    {
      // Atención real del 31-12-2026: cliente que ya quiere matricularse. Proceso completo + 35% con tono humano.
      id: 'quiere-matricularse', t: 'Ya quiere matricularse (proceso + 35%)', fuente: 'Atenciones de Eduardo, 31-12-2026 · descuento: comunicado interno de campaña',
      texto: [
        'Qué bueno que quieras dar este paso. Te cuento cómo es el proceso para que tengas todo claro:',
        '',
        '1. Me envías por aquí tu *cédula de identidad* por ambos lados, tu *licencia de enseñanza media* y tu *concentración de notas de enseñanza media*.',
        '2. Con eso ingreso tu matrícula en el sistema.',
        '3. Te llega a tu correo un *contrato para firmar en línea*, desde el celular o el computador.',
        '4. Pagas la matrícula y quedas inscrito.',
        '',
        'Ahora lo importante: hasta el *lunes 4 de enero* tienes *35% de descuento en el arancel* si firmas y pagas tu contrato. Es una buena oportunidad, así que te recomiendo no dejarlo para después.',
        '',
        '¿Comenzamos tu proceso de matrícula? Te guío paso a paso.',
      ].join('\n'),
    },
    {
      id: 'paes', t: 'PAES / puntaje', fuente: 'Guía 8 (oficial)',
      texto: 'No necesitas *PAES ni puntaje*. El IP y el CFT Santo Tomás no los exigen. ¿Comenzamos tu proceso de matrícula? Te guío paso a paso.',
    },
    // Objeciones (30-12-2026, método de los plugins de objeciones): reconocer, preguntar la duda real, dato y paso pequeño.
    {
      id: 'caro', t: 'Está caro', fuente: 'Método de objeciones · valores reales en el cotizador',
      texto: [
        'Te entiendo, es una decisión importante. Para ayudarte bien: ¿lo que más te complica es el valor total o el monto de la cuota mensual?',
        '',
        ...(of ? [of, ''] : []),
        'Si me dices cuánto te acomoda pagar al mes, reviso contigo la mejor opción de cuotas y los beneficios a los que puedas acceder. ¿Comenzamos tu proceso de matrícula? Te guío paso a paso.',
      ].join('\n'),
    },
    {
      id: 'pensar', t: 'Lo voy a pensar', fuente: 'Método de objeciones',
      texto: 'Claro, tómate tu tiempo. Para que lo pienses con toda la información: ¿hay algo que no te haya quedado claro, como la malla, los valores o cómo son las clases online? Así te resuelvo esa duda ahora.' + (of ? `\n\n${of}` : ''),
    },
    {
      id: 'info', t: 'Mándame información', fuente: 'Método de objeciones',
      texto: 'Con gusto. Para enviarte lo que de verdad te sirve: ¿qué te interesa revisar primero, la malla de la carrera, los valores con la promoción o cómo funcionan las clases online?',
    },
    {
      id: 'consultar', t: 'Tengo que consultarlo', fuente: 'Método de objeciones',
      texto: 'Me parece muy bien que lo converses. Si te sirve, te envío un resumen con la carrera, la duración y los valores para que lo revisen juntos. ¿Con quién lo vas a conversar, para incluir lo que más le importe?',
    },
    {
      id: 'otra', t: 'Ya me matriculé en otra parte', fuente: 'Método de objeciones (un no real: no insistir)',
      texto: 'Muchas gracias por contarme y te deseo mucho éxito en tus estudios. Si en algún momento quieres revisar otra alternativa online, aquí quedo atento.',
    },
    {
      id: 'tiempo', t: 'Trabajo / poco tiempo', fuente: 'Guía 8 (secundaria)',
      texto: 'La modalidad online está pensada para quienes trabajan. Las clases son *asincrónicas*: avanzas en tus horarios. Las sesiones en vivo son optativas y *quedan grabadas*. Lo importante es reservar tu tiempo y cumplir las fechas. ¿Comenzamos tu proceso de matrícula? Te guío paso a paso.',
    },
    {
      id: 'convenios', t: 'Convenios', fuente: 'BECODE (secundaria, Manual Online 2025): confirmar % 2027. Detalle y comparación con la promo en el cotizador → Beneficio del cliente.',
      texto: [
        'Santo Tomás tiene *convenios de descuento en el arancel* con instituciones como Carabineros, Ejército, Armada (funcionarios, pensionados Capredena y familiares), Fuerza Aérea, MOP, DGAC, Sindicato BancoEstado y Empresa Arauco.',
        '',
        'Indícame cuál es tu caso (funcionario activo, en retiro o familiar) y te confirmo el descuento que aplica y cómo se compara con la promoción vigente.',
        ...(of ? ['', `${of}`] : []),
        '',
        '¿Comenzamos tu proceso de matrícula? Te guío paso a paso.',
      ].join('\n'),
    },
    {
      id: 'convalidacion', t: 'Convalidación / homologación', fuente: 'Guía 3.3 y 3.5 (oficial) · formato interno de Admisión 29-12-2026',
      texto: [
        'Si vienes de otra institución, puedes postular por *curso superior* y solicitar que te *convaliden u homologuen asignaturas*.',
        '',
        'Qué ramos se reconocen lo define el *jefe de carrera* con un *pre-informe*, revisando tus notas.',
        '',
        'Para solicitarlo necesito:',
        '• Tu *RUT*',
        '• Tu *certificado de título* (o de egreso) y tu *concentración de notas* de la otra institución',
        '• Tu cédula de identidad, tu licencia y tu concentración de notas de enseñanza media',
        '',
        'Envíamelos por aquí y yo gestiono tu solicitud y tu matrícula.',
      ].join('\n'),
    },
    {
      // Equipo de Admisión, 31-12-2026: titulado de Santo Tomás que quiere seguir estudiando.
      id: 'continuidad', t: 'Continuidad (titulado en Santo Tomás)', fuente: 'Equipo de Admisión, 31-12-2026',
      texto: [
        'Como te titulaste en Santo Tomás, en tu caso correspondería una *continuidad de estudios*.',
        '',
        'Eso depende del *año en que obtuviste tu título* y de que tu carrera esté aprobada para esa continuidad. Para revisarlo necesito:',
        '• Tu *certificado de título*',
        '• Tu *concentración de notas*',
        '• Tu *cédula de identidad* por ambos lados',
        '',
        'Envíamelos por aquí y yo gestiono la revisión de tu caso con el área correspondiente.',
      ].join('\n'),
    },
    {
      id: 'diferencias-continuidad', interno: true, t: 'Homologación, convalidación y continuidad (interno)', fuente: 'Equipo de Admisión, 31-12-2026',
      texto: [
        'Homologación: cambio de carrera dentro de la misma institución.',
        'Convalidación: cambio de carrera de una institución a otra.',
        'Continuidad: continuar estudios según las carreras del perfil de egreso.',
        '',
        'Si es continuidad:',
        '1. Revisa que la carrera esté como «aprobada» para esa continuidad.',
        '2. Depende del año en que el cliente sacó el título con Santo Tomás.',
        '3. Pide certificado de título, concentración de notas, cédula de identidad, etc.',
        '4. Envía los documentos a Víctor para que los revise el área correspondiente.',
      ].join('\n'),
    },
    {
      id: 'solicitud-convalidacion', interno: true, t: 'Solicitud interna (homologación)', fuente: 'Formato informado por Admisión el 29-12-2026',
      texto: [
        'Nombre Postulante: ',
        'RUT: ',
        'Carrera postulación: ',
        'Carrera técnica titulado(a): ',
        'Bimestre de ingreso: ',
        'Tipo de Postulante: ',
        'Documentos Entregados: ',
        `Ejecutivo Asignado: ${ejecutivo}`,
      ].join('\n'),
    },
    {
      id: 'acreditacion', t: 'Acreditación', fuente: 'Guía 5.6 (oficial)',
      texto: 'Santo Tomás está acreditado con *Nivel de Excelencia*: el *Instituto Profesional* por 7 años (hasta septiembre de 2033) y el *CFT* por 6 años (hasta diciembre de 2030).',
    },
  ];
}

export default function RespuestasCliente({ compacto = false }) {
  const { perfil } = useApp();
  const lista = respuestasCliente({ ejecutivo: perfil?.nombre || '' });
  const [sel, setSel] = useState(lista[0].id);
  const [copiado, setCopiado] = useState('');
  const r = lista.find((x) => x.id === sel) || lista[0];
  const copiar = async (paraCorreo = false) => { if (await copiarTexto(paraCorreo ? r.texto.replace(/\*/g, '') : r.texto)) { setCopiado(`${r.id}${paraCorreo ? '-c' : ''}`); setTimeout(() => setCopiado(''), 1800); } };
  return (
    <section className={`rc ${compacto ? 'compacto' : 'adm-s'}`} aria-label="Respuestas listas para WhatsApp">
      <div className="adm-cab"><h2>Respuestas para el cliente (WhatsApp)</h2></div>
      <p className="rc-sub">Pensadas para la Sede Online. Copia y pega en el chat de WhatsApp Web.</p>
      <div className="rc-chips" role="tablist">
        {lista.map((x) => <button key={x.id} type="button" role="tab" aria-selected={x.id === r.id} className={x.id === r.id ? 'on' : ''} onClick={() => setSel(x.id)}>{x.t}</button>)}
      </div>
      {r.interno && <p className="rc-sub"><b>Uso interno:</b> complétala y envíala al equipo de Admisión para pedir el pre-informe. Nunca se envía al cliente.</p>}
      <pre className="rc-texto">{r.texto}</pre>
      <div className="rc-pie">
        <button type="button" className="btn wsp" onClick={() => copiar()}>{copiado === r.id ? '✓ Copiado' : r.interno ? 'Copiar formato interno' : 'Copiar para WhatsApp'}</button>
        {!r.interno && <button type="button" className="btn" title="El mismo texto sin asteriscos, para pegarlo en la respuesta de Outlook web" onClick={() => copiar(true)}>{copiado === `${r.id}-c` ? '✓ Copiado' : 'Copiar para correo'}</button>}
      </div>
    </section>
  );
}
