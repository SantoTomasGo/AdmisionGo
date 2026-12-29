import { useState } from 'react';
import { tramoVigente, fechaCorta } from '../lib/campana.js';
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
  return [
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
        'Indícame si ya completaste el FUAS y comenzamos tu proceso de matrícula. Envíame por aquí tu cédula de identidad, tu licencia y tu concentración de notas de enseñanza media, y yo gestiono tu matrícula.',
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
      texto: [`${of}`, '', 'Es una muy buena oportunidad para asegurar tu cupo. ¿Comenzamos tu proceso de matrícula? Envíame por aquí tu cédula de identidad, tu licencia y tu concentración de notas de enseñanza media, y yo gestiono tu matrícula.'].join('\n'),
    }] : []),
    {
      id: 'matricula', t: 'Cómo matricularse', fuente: 'Guía 5.1 (oficial / correo de Admisión Online)',
      texto: [
        'La matrícula es *100% en línea*',
        '',
        '• Te matriculas en *matriculaonline.santotomas.cl*',
        '• El pago es por *Webpay*, con débito o crédito.',
        '',
        'Envíame por aquí tu cédula de identidad, tu licencia y tu concentración de notas de enseñanza media, y yo gestiono tu matrícula.',
      ].join('\n'),
    },
    {
      id: 'paes', t: 'PAES / puntaje', fuente: 'Guía 8 (oficial)',
      texto: 'No necesitas *PAES ni puntaje*. El IP y el CFT Santo Tomás no los exigen. ¿Comenzamos tu proceso de matrícula? Te guío paso a paso.',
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
  const copiar = async () => { if (await copiarTexto(r.texto)) { setCopiado(r.id); setTimeout(() => setCopiado(''), 1800); } };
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
        <button type="button" className="btn wsp" onClick={copiar}>{copiado === r.id ? '✓ Copiado' : r.interno ? 'Copiar formato interno' : 'Copiar para WhatsApp'}</button>
      </div>
    </section>
  );
}
