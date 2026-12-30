import { describe, it, expect } from 'vitest';
import { documentosTramite, faltantes, avance, carpetaCliente, mensajeFaltan, mensajeIniciado, notaCrm, promptIA } from '../src/lib/tramite.js';
import { extraerDatos } from '../src/lib/continuidad.js';

const hoy = new Date('2026-12-30');
const p = { nombre: 'Camila Rojas', rut: '12.345.678-K' };

describe('trámite de matrícula', () => {
  it('vía regular pide cédula, licencia y notas de media', () => {
    expect(documentosTramite({ via: 'regular' }).map((x) => x.id)).toEqual(['ci', 'lem', 'nem']);
  });
  it('continuidad con título antiguo agrega contrato y AFP', () => {
    expect(documentosTramite({ via: 'continuidad', fechaTitulo: '2019-05-01' }, hoy).map((x) => x.id)).toContain('afp');
  });
  it('lista lo que falta y cambia a «ya comenzamos» cuando está todo', () => {
    const t = { via: 'regular', carrera: 'Ingeniería en Logística', recibidos: { ci: true } };
    expect(faltantes(t)).toHaveLength(2);
    expect(mensajeFaltan(p, t)).toMatch(/me faltan:/);
    expect(mensajeFaltan(p, { ...t, recibidos: { ci: true, lem: true, nem: true } })).toBe('');
    expect(mensajeIniciado(p, { via: 'continuidad', carrera: 'Ingeniería en Logística P/C' })).toMatch(/Continuidad de Estudios\* para \*Ingeniería en Logística\*/);
  });
  it('avance y carpeta por RUT', () => {
    expect(avance({ via: 'continuidad', solicitud: 'x', recibidos: {} }).pasos.map((x) => x.id)).toEqual(['docs', 'solicitud', 'aprobada', 'crm', 'matricula']);
    expect(carpetaCliente(p)).toBe('12345678-K - Camila Rojas');
  });
  it('nota CRM y prompt sin inventar', () => {
    expect(notaCrm(p, { via: 'continuidad', recibidos: { titulo: true } }, hoy)).toMatch(/en trámite.*Pendientes: CI/);
    expect(notaCrm(p, { via: 'continuidad', solicitud: 'x', recibidos: {} }, hoy)).toMatch(/elevada/);
    expect(promptIA('hola')).toMatch(/No inventes nada/);
  });
  it('lee de vuelta la respuesta de la IA', () => {
    const x = extraerDatos('Nombre Postulante: Camila Rojas\nRUT: 12.345.678-K\nFecha de titulación: 06-01-2021\nDocumentos recibidos: cédula, certificado de título');
    expect(x.fechaTitulo).toBe('2021-01-06');
    expect(x.recibidos).toEqual({ ci: true, titulo: true });
  });
});
