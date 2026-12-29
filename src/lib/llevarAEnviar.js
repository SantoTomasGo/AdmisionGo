// «Llevar a Enviar» (Eduardo, 29-12-2026): toda respuesta hecha con Claude pasa por Enviar información, así se le
// pueden sumar ficha, malla, fotos o adjuntos y al enviar se tipifica en el CRM con el flujo de esa sección.
export const formatoIA = (t) => String(t || '').replace(/\r/g, '').replace(/\*\*(.+?)\*\*/g, '*$1*').replace(/__(.+?)__/g, '_$1_').replace(/^#{1,6}\s*/gm, '').replace(/^```[a-z]*\s*$/gim, '').replace(/\n{3,}/g, '\n\n').trim();

export function enlaceEnviar({ nombre = '', telefono = '', email = '', carrera = '', texto = '', canal = 'whatsapp' } = {}) {
  const q = new URLSearchParams();
  if (nombre) q.set('nombre', nombre);
  if (telefono) q.set('telefono', telefono);
  if (email) q.set('email', email);
  if (carrera) q.set('programa', carrera);
  q.set('tipo', 'consultas');
  if (canal) q.set('canal', canal);
  q.set('ia', '1');
  if (texto) q.set('textofinal', formatoIA(texto));
  return `/atender?${q.toString()}`;
}
