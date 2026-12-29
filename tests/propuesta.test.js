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
  it('HTML para Outlook: tabla con estilos en línea y escape', () => {
    const h = propuestaHtml({ cliente: { nombre: '<b>Ana</b>' }, carrera, valor, condiciones: { descArancel: 10 } });
    expect(h).toContain('bgcolor="#004F45"');
    expect(h).toContain('&lt;b&gt;');
    expect(h).not.toMatch(/<b>ana/i);
  });
});

import { propuestaWhatsApp } from '../src/lib/propuesta.js';
describe('propuesta para WhatsApp', () => {
  it('usa formato nativo de WhatsApp y no inventa montos sin valores', () => {
    const t = propuestaWhatsApp({ cliente: { nombre: 'Ana Soto' }, carrera, valor, condiciones: { descArancel: 20 } });
    expect(t).toContain('*Analista Programador*');
    expect(t).not.toMatch(/\p{Extended_Pictographic}/u);
    expect(t).toMatch(/~\$\s?2\.249\.000~/);
    expect(t).not.toContain('**');
    const s = propuestaWhatsApp({ cliente: { nombre: 'Ana' }, carrera, valor: null });
    expect(s).not.toMatch(/\$\s?\d/);
  });
});

import { capitalizar, generoDe } from '../src/lib/nombres.js';
describe('nombres', () => {
  it('mayúscula inicial y partículas en minúscula', () => {
    expect(capitalizar('RODRIGO GONZÁLEZ de LA fuente')).toBe('Rodrigo González de la Fuente');
    expect(capitalizar('  maría-josé  o\'higgins ')).toBe("María-José O'Higgins");
  });
  it('género por diccionario y neutro si no se sabe', () => {
    expect(generoDe('Valentina Muñoz')).toBe('f');
    expect(generoDe('RODRIGO')).toBe('m');
    expect(generoDe('José María Pérez')).toBe('m');
    expect(generoDe('María José Soto')).toBe('f');
    expect(generoDe('Alex Rivas')).toBe(null);
    expect(generoDe('Xochitl')).toBe(null);
  });
});

import { sinEmojis } from '../src/lib/formato.js';
describe('sinEmojis (tono serio, 29-12-2026)', () => {
  it('quita emojis y deja viñetas, negritas y tachados', () => {
    expect(sinEmojis('Hola Ana 👋\n🎯 *35%* ~$1~ 🔥\n• Uno ✅')).toBe('Hola Ana\n*35%* ~$1~\n• Uno');
  });
});
