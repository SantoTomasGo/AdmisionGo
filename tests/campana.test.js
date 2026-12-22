import { describe, it, expect } from 'vitest';
import { descuentoCampana, enCampana, tramoVigente } from '../src/lib/campana.js';

describe('descuento de campaña', () => {
  it('tramos por semana', () => {
    expect(tramoVigente(new Date('2026-12-22T12:00')).porcentaje).toBe(15);
    expect(tramoVigente(new Date('2026-12-30T12:00')).porcentaje).toBe(20);
    expect(tramoVigente(new Date('2027-01-05T12:00'))).toBeNull();
  });
  it('reconoce P/C, /PC y Plan Continuidad', () => {
    expect(enCampana('Servicio Social P/C')).toBe(true);
    expect(enCampana('Servicio Social – Plan Continuidad de Estudios')).toBe(true);
    expect(enCampana('Contador Auditor P/C')).toBe(true);
    expect(enCampana('Ingeniería en Informática')).toBe(true);
  });
  it('no inventa: carrera no listada no tiene descuento', () => {
    expect(enCampana('Ingeniería en Geomensura P/C')).toBe(false);
    expect(descuentoCampana('Enfermería', new Date('2026-12-22T12:00'))).toBeNull();
  });
});
