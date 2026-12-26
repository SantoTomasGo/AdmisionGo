// Etiquetas de conversación que pone el barrido de WhatsApp Web (extension/whatsapp.js, función clasificar).
// Mismos ids en la extensión, AdmisionGo y el celular. Los nombres son los que debe tener la etiqueta en
// WhatsApp Business para que el PC también la marque allá.
export const ETIQUETAS = {
  'por-responder': { nombre: 'Por responder', color: '#F26549' },
  interesado: { nombre: 'Interesado', color: '#009C88' },
  valores: { nombre: 'Valores / becas', color: '#008272' },
  matricula: { nombre: 'Matrícula / documentos', color: '#004F45' },
  llamar: { nombre: 'Pide llamada', color: '#B7791F' },
  'sin-respuesta': { nombre: 'Sin respuesta', color: '#8A9A96' },
  'no-interesa': { nombre: 'No interesado', color: '#6B7280' },
  baja: { nombre: 'Pidió la baja', color: '#3F3F46' },
  otro: { nombre: 'Otro tema', color: '#7C6FB0' },
};
export const etiqueta = (id) => ETIQUETAS[id] || { nombre: id, color: '#8A9A96' };
