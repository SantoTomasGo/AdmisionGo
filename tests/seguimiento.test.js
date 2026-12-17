import { describe, it, expect } from 'vitest';
import { aplicarTipificacion, enDias, urgencia, planillaCSV } from '../src/lib/seguimiento.js';

describe('seguimiento', () => {
  const vie = new Date('2026-12-18T15:00:00');
  it('agenda en días hábiles (viernes + 1 = lunes)', () => { expect(new Date(enDias(1, vie)).getDay()).toBe(1); });
  it('no contesta mueve a No contesta y agenda', () => {
    const c = aplicarTipificacion({ estado: 'contactado' }, 'no_contesta', vie);
    expect(c.estado).toBe('sin_respuesta'); expect(c.proximo_seguimiento).toBeTruthy();
  });
  it('desiste limpia la fecha', () => { expect(aplicarTipificacion({ estado: 'interesado' }, 'no_interesado')).toEqual({ estado: 'descartado', proximo_seguimiento: null }); });
  it('un matriculado no retrocede', () => { expect(aplicarTipificacion({ estado: 'matriculado' }, 'no_contesta').estado).toBeUndefined(); });
  it('urgencia', () => {
    const hoy = new Date('2026-12-17T12:00:00');
    expect(urgencia({ proximo_seguimiento: '2026-12-15T13:00:00Z' }, hoy)).toBe('vencido');
    expect(urgencia({ proximo_seguimiento: new Date('2026-12-17T10:00:00').toISOString() }, hoy)).toBe('hoy');
    expect(urgencia({ estado: 'matriculado' }, hoy)).toBe('cerrado');
    expect(urgencia({}, hoy)).toBe('sin_fecha');
  });
  it('csv para Excel', () => { const t = planillaCSV([{ nombre: 'Ana "Pía"', estado: 'cotizado' }]); expect(t.startsWith('\uFEFF')).toBe(true); expect(t).toContain('"Ana ""Pía"""'); expect(t).toContain('Cotizado'); });
});
