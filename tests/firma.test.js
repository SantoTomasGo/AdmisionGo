import { describe, it, expect } from 'vitest';
import { firmaInstitucional } from '../src/lib/firma.js';

describe('firma institucional', () => {
  it('usa los datos del perfil y el banner, sin inventar', () => {
    const h = firmaInstitucional({ nombre: 'Ana Pérez', cargo: 'Ejecutiva de Admisión', sede: 'Online', correo: 'ana@santotomas.cl', telefono: '+56 9 1111 2222' }, 'data:image/jpeg;base64,AAA');
    expect(h).toContain('Ana Pérez');
    expect(h).toContain('Ejecutiva de Admisión Santo Tomás Sede Online');
    expect(h).toContain('mailto:ana@santotomas.cl');
    expect(h).toContain('tel:+56911112222');
    expect(h).toContain('data:image/jpeg;base64,AAA');
    expect(h).not.toMatch(/undefined|null/);
  });
  it('sin nombre no hay firma', () => { expect(firmaInstitucional({})).toBe(''); });
});
