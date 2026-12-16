import { describe, it, expect } from 'vitest';
import { calcular, propuestaHtml, propuestaTexto } from '../src/lib/propuesta.js';

const valor = { anio: 2027, matricula: 75000, arancel_anual: 2249000, cuotas: 11, estado: 'secundario' };
const carrera = { nombre: 'Analista Programador', institucion: 'IP', titulo: 'TNS Analista Programador', duracion_bimestres: 11, modalidades: ['Online'], ficha_url: 'https://www.tupuedes.cl/x/' };

describe('propuesta rápida', () => {
  it('sin descuentos mantiene los valores', () => {
    const k = calcular(valor);
    expect(k.arancelFinal).toBe(2249000);
    expect(k.cuota).toBe(Math.round(2249000 / 11));
    expect(k.ahorro).toBe(0);
  });
  it('aplica descuentos ingresados y limita a 0-100', () => {
    const k = calcular(valor, { descArancel: 20, descMatricula: 150 });
    expect(k.arancelFinal).toBe(1799200);
    expect(k.matriculaFinal).toBe(0);
    expect(k.ahorro).toBe(449800 + 75000);
  });
  it('sin valores no inventa montos', () => {
    expect(calcular(null)).toBeNull();
    const t = propuestaTexto({ cliente: { nombre: 'Ana Soto' }, carrera, valor: null });
    expect(t).toContain('por confirmar');
    expect(t).not.toMatch(/\$\s?\d/);
  });
  it('HTML para Outlook: tabla con estilos en línea, advertencia de fuente y escape', () => {
    const h = propuestaHtml({ cliente: { nombre: '<b>Ana</b>' }, carrera, valor, condiciones: { descArancel: 10 } });
    expect(h).toContain('bgcolor="#004F45"');
    expect(h).toContain('referenciales');
    expect(h).toContain('&lt;b&gt;Ana');
    expect(h).not.toContain('<b>Ana');
  });
});
