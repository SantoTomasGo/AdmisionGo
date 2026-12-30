import { describe, it, expect } from 'vitest';

// Vitest corre en Node: localStorage de prueba en memoria.
if (typeof globalThis.localStorage === 'undefined') {
  const m = new Map();
  globalThis.localStorage = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}
import { configDe, guardarLocal, guardarGlobal, distintaDeGlobal, unirConfig, CLAVE_LOCAL, CLAVE_GLOBAL } from '../src/lib/configPlantilla.js';

describe('configuración por plantilla', () => {
  it('por defecto: ficha y malla marcadas', () => {
    localStorage.removeItem(CLAVE_LOCAL); localStorage.removeItem(CLAVE_GLOBAL);
    expect(configDe('p1', 'whatsapp')).toMatchObject({ ficha: true, malla: true, origen: 'defecto' });
  });
  it('recuerda el cambio de esa plantilla y canal, sin tocar otras', () => {
    guardarLocal('p1', 'whatsapp', { ficha: false });
    expect(configDe('p1', 'whatsapp').ficha).toBe(false);
    expect(configDe('p2', 'whatsapp').ficha).toBe(true);
    expect(configDe('p1', 'outlook').ficha).toBe(true);
    expect(distintaDeGlobal('p1', 'whatsapp')).toBe(true);
  });
  it('la confirmada para todos se usa en un navegador nuevo', () => {
    guardarGlobal('p1', 'whatsapp', { ficha: false, malla: true });
    localStorage.removeItem(CLAVE_LOCAL);
    expect(configDe('p1', 'whatsapp')).toMatchObject({ ficha: false, origen: 'todos' });
  });
  it('une por fecha, gana la más reciente', () => {
    const u = unirConfig({ a: { ficha: true, t: '2026-12-30T10:00' } }, { a: { ficha: false, t: '2026-12-30T11:00' }, b: { malla: false, t: '1' } });
    expect(u.a.ficha).toBe(false);
    expect(u.b.malla).toBe(false);
  });
});
