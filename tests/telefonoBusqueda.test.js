import { describe, it, expect } from 'vitest';
import { busquedaTelefono, coincideTelefono } from '../src/lib/formato.js';

describe('buscar por teléfono pegado', () => {
  it('acepta cualquier formato y compara los últimos 9 dígitos', () => {
    for (const q of ['+56 9 6448 4163', '56964484163', '(9) 6448-4163', '9 6448 4163', '+56-9-6448-4163']) {
      expect(busquedaTelefono(q)).toBe('964484163');
      expect(coincideTelefono(q, '+56964484163')).toBe(true);
    }
  });
  it('un texto no es teléfono', () => {
    expect(busquedaTelefono('Ana Pérez')).toBe('');
    expect(coincideTelefono('Ana', '964484163')).toBe(false);
  });
});
