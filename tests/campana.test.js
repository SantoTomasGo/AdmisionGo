import { describe, it, expect } from 'vitest';
import { descuentoCampana, enCampana, tramoVigente } from '../src/lib/campana.js';

describe('descuento de campaña', () => {
  it('tramos por semana', () => {
    expect(tramoVigente(new Date('2026-12-22T12:00')).porcentaje).toBe(15);
    expect(tramoVigente(new Date('2026-12-28T12:00')).porcentaje).toBe(20);
    // Comunicado 29-12-2026: 35% en arancel hasta el 4 de enero; la cotización va en 0% y el 35% se pide después.
    expect(tramoVigente(new Date('2026-12-30T12:00')).porcentaje).toBe(35);
    expect(tramoVigente(new Date('2027-01-04T12:00')).interno).toMatch(/0% de descuento/);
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
  it('después de la fecha límite los mensajes vuelven a la normalidad', () => {
    expect(descuentoCampana('Técnico en Trabajo Social', new Date('2027-01-05T09:00'))).toBeNull();
  });
  it('el 35% aplica a todas las carreras online', () => {
    expect(descuentoCampana('Ingeniería en Geomensura P/C', new Date('2026-12-30T12:00'))?.porcentaje).toBe(35);
  });
});

describe('oferta de campaña en el mensaje', () => {
  it('cotización en 0% y la oferta del 35% va aparte, con el arancel que quedaría', async () => {
    const { ofertaCampana } = await import('../src/lib/propuesta.js');
    const campana = { porcentaje: 35, hasta: '2027-01-04', mensaje_cliente: 'Tienes *35% de descuento en el arancel* si firmas y pagas tu contrato hasta el *lunes 4 de enero*.' };
    const valor = { anio: 2027, arancel_anual: 1000000, matricula: 75000, cuotas: 10 };
    const t = ofertaCampana(valor, { descArancel: '0', campana }, {}, new Date('2026-12-29T10:00:00'));
    expect(t).toMatch(/Promoción especial: 35% de descuento en el arancel/);
    expect(t).toMatch(/firmado y pagado a más tardar el lunes 4 de enero/);
    expect(t).toMatch(/Quedan solo 6 días/);
    expect(t).not.toMatch(/horas hábiles/);
    expect(t).toMatch(/\$650\.000/);
    // Con el 35% ya aplicado en la cotización, se explica el plazo sin repetir el monto.
    const ya = ofertaCampana(valor, { descArancel: '35', campana });
    expect(ya).toMatch(/firmado y pagado/);
    expect(ya).not.toMatch(/en vez de/);
    expect(ofertaCampana(valor, { descArancel: '0' })).toBe('');
  });
});
