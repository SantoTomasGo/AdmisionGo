import { describe, it, expect } from 'vitest';
import { encontrarCarrera } from '../src/lib/carreras.js';

// El CRM escribe algunas carreras distinto al catálogo: igual deben encontrarse, sin confundirlas con otras.
const cs = [
  { id: 1, nombre: 'Técnico en Educación Parvularia y Básica – Carrera Online' },
  { id: 2, nombre: 'Técnico en Educación Inclusiva y Diversidad – Carrera Online' },
  { id: 3, nombre: 'Pedagogía en Educación Parvularia – Carrera Online' },
];
describe('carrera del CRM → catálogo online', () => {
  it('«Parvularia 1° y 2° Básico» es «Parvularia y Básica»', () => {
    expect(encontrarCarrera(cs, 'Técnico en Educación Parvularia 1° Y 2° Básico')?.id).toBe(1);
  });
  it('no confunde técnico con pedagogía', () => {
    expect(encontrarCarrera(cs, 'Pedagogía en Educación Parvularia')?.id).toBe(3);
  });
});
