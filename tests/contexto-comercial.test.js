import { describe, it, expect } from 'vitest';
import { contextoComercial, consultaParaClaude } from '../src/lib/proyectoClaude.js';

describe('contexto comercial de la consulta a Claude (29-12-2026)', () => {
  it('detecta la etapa de precio e invita a asegurar el cupo', () => {
    const t = contextoComercial({ carrera: 'Técnico en Trabajo Social', mensajes: [{ dir: 'in', texto: '¿cuánto sale la mensualidad?' }] });
    expect(t).toMatch(/precio/i);
    expect(t).toMatch(/asegurar su cupo/);
  });
  it('sin chat lo trata como primer contacto y la consulta pide un solo bloque', () => {
    expect(contextoComercial({})).toMatch(/primer contacto/);
    expect(consultaParaClaude({ nombre: 'Ana' })).toMatch(/bloque de código/);
  });
});
