// Resultado final de la gestión → tipificación en el CRM (Eduardo, 29-12-2026): en la ficha del postulante se elige
// el resultado y la extensión hace todo el flujo en el CRM (buscar el lead, nota, estado y motivo).
// Estados y motivos tal como aparecen en el CRM (leídos el 29-12-2026 en «Cambiar Estado» y «Motivo de Cerrado»).
export const RESULTADOS_CRM = [
  { id: 'ya-estudia-st', t: 'Ya estudia en Santo Tomás (presencial)', estado: 'Cerrado', motivo: 'Interesado en Carrera Presencial', local: 'descartado', nota: 'Cliente indica que ya estudia en Santo Tomás en modalidad presencial.' },
  { id: 'presencial', t: 'Prefiere carrera presencial', estado: 'Cerrado', motivo: 'Interesado en Carrera Presencial', local: 'descartado', nota: 'Cliente prefiere una carrera presencial.' },
  { id: 'no-interesado', t: 'No interesado', estado: 'Cerrado', motivo: 'No interesado', local: 'descartado', nota: 'Cliente indica que no está interesado.' },
  { id: 'otra-institucion', t: 'Matriculado en otra institución', estado: 'Cerrado', motivo: 'Matriculado en otra institución', local: 'descartado', nota: 'Cliente indica que se matriculó en otra institución.' },
  { id: 'economicos', t: 'Problemas económicos', estado: 'Cerrado', motivo: 'Problemas Económicos', local: 'descartado', nota: 'Cliente indica problemas económicos para matricularse.' },
  { id: 'gratuidad', t: 'Busca gratuidad', estado: 'Cerrado', motivo: 'Gratuidad', local: 'descartado', nota: 'Cliente busca gratuidad (no aplica a carreras online).' },
  { id: 'fuas', t: 'Espera resultados FUAS', estado: 'Cerrado', motivo: 'Espera de Resultados Fuas', local: 'descartado', nota: 'Cliente espera los resultados del FUAS.' },
  { id: 'no-impartida', t: 'Carrera no impartida online', estado: 'Cerrado', motivo: 'Carrera no impartida en Sede Online', local: 'descartado', nota: 'La carrera que busca no se imparte en la Sede Online.' },
  { id: 'extranjero', t: 'Extranjero sin documentos', estado: 'Cerrado', motivo: 'Extranjero sin Documentos', local: 'descartado', nota: 'Cliente extranjero sin documentos para matricularse.' },
  { id: 'sin-respuesta', t: 'Sin respuesta', estado: 'Cerrado', motivo: 'Lead sin Respuesta', local: 'descartado', nota: 'Lead sin respuesta después de varios contactos.' },
  { id: 'sin-datos', t: 'Sin datos de contacto', estado: 'Cerrado', motivo: 'No tiene datos de contacto', local: 'descartado', nota: 'Lead sin datos de contacto válidos.' },
  { id: 'futuro', t: 'Interesado a futuro', estado: 'Interesado Futuro', motivo: '', local: 'contactado', nota: 'Cliente interesado para un próximo periodo.' },
  { id: 'matriculado', t: 'Matriculado con nosotros', estado: 'Matriculado', motivo: '', local: 'matriculado', nota: 'Cliente matriculado.' },
];
export const resultadoCrm = (id) => RESULTADOS_CRM.find((r) => r.id === id) || null;
