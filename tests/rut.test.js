import { describe, it, expect } from 'vitest';
import { validarRut, normalizarRut, formatearRut, dv } from '../src/lib/rut.js';

describe('RUT', () => {
  it('calcula dígito verificador', () => {
    expect(dv('12345678')).toBe('5');
    expect(dv('11111111')).toBe('1');
    expect(dv('10000013')).toBe('K');
  });
  it('valida y normaliza', () => {
    expect(validarRut('12.345.678-5')).toBe(true);
    expect(validarRut('12345678-4')).toBe(false);
    expect(validarRut('10.000.013-k')).toBe(true);
    expect(normalizarRut('12.345.678-5')).toBe('12345678-5');
    expect(formatearRut('123456785')).toBe('12.345.678-5');
  });
});
