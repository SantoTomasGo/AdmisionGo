import { describe, it, expect } from 'vitest';
import { RESULTADOS_CRM, resultadoCrm } from '../src/lib/resultadosCrm.js';

const MOTIVOS_CERRADO = ['Problemas Económicos', 'No interesado', 'Carrera no impartida en Sede Online', 'Gratuidad', 'Espera de Resultados Fuas', 'Extranjero sin Documentos', 'Matriculado en otra institución', 'Interesado en Carrera Presencial', 'Lead sin Respuesta', 'No tiene datos de contacto'];
describe('resultados de gestión → CRM', () => {
  it('cada motivo de «Cerrado» existe tal cual en el CRM', () => {
    for (const r of RESULTADOS_CRM.filter((x) => x.estado === 'Cerrado')) expect(MOTIVOS_CERRADO).toContain(r.motivo);
  });
  it('ya estudia presencial en Santo Tomás → Cerrado · Interesado en Carrera Presencial', () => {
    expect(resultadoCrm('ya-estudia-st')).toMatchObject({ estado: 'Cerrado', motivo: 'Interesado en Carrera Presencial' });
  });
});
