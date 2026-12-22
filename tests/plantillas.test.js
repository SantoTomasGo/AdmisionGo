import { describe, it, expect } from 'vitest';
import { renderizar, construirContexto, elegirValor, textoAHtml, campos, requisitosMatricula } from '../src/lib/plantillas.js';

const carrera = { nombre: 'Ingeniería Civil Industrial', institucion: 'UST', titulo: 'Ingeniero/a Civil Industrial', duracion_semestres: 11, modalidades: ['Presencial'], jornadas: ['Diurna'] };

describe('renderizar', () => {
  it('reemplaza y aplica condicionales', () => {
    const t = 'Hola {{primer_nombre}}{{#si trabaja}}, trabajas{{/si}}{{#no trabaja}}, no trabajas{{/no}}.';
    expect(renderizar(t, { primer_nombre: 'Ana', trabaja: true })).toBe('Hola Ana, trabajas.');
    expect(renderizar(t, { primer_nombre: 'Ana', trabaja: false })).toBe('Hola Ana, no trabajas.');
  });
  it('deja marcador visible si falta un dato (no inventa)', () => {
    expect(renderizar('Arancel: {{arancel}}', {})).toBe('Arancel: [arancel]');
  });
  it('lista campos usados', () => {
    expect(campos('{{a}} {{#si b}}{{c}}{{/si}}')).toEqual(['a', 'b', 'c']);
  });
});

describe('valores', () => {
  const valores = [
    { anio: 2026, matricula: 100, arancel_anual: 1000, estado: 'verificado', sede: 'Santiago', jornada: 'Diurna' },
    { anio: 2027, matricula: 120, arancel_anual: 1200, estado: 'secundario', sede: 'Santiago', jornada: 'Diurna' },
    { anio: 2027, matricula: 130, arancel_anual: 1300, estado: 'desactualizado' },
  ];
  it('prefiere verificado sobre secundario y descarta desactualizado', () => {
    expect(elegirValor(valores, { sede: 'Santiago', jornada: 'Diurna' }).anio).toBe(2026);
    expect(elegirValor([valores[1], valores[2]], {}).estado).toBe('secundario');
    expect(elegirValor([valores[2]])).toBeNull();
  });
  it('sin valores, el contexto avisa que están por confirmar', () => {
    const ctx = construirContexto({ postulante: { nombre: 'Ana Pérez' }, carrera });
    expect(ctx.matricula).toBeNull();
    expect(ctx.bloque_valores).toMatch(/por confirmar/);
  });
  it('valor secundario conserva el bloque de valores', () => {
    const ctx = construirContexto({ postulante: { nombre: 'Ana' }, carrera, valores: [valores[1]] });
    expect(ctx.bloque_valores).toContain('Valores 2027');
  });
});

describe('contexto', () => {
  it('detecta situación laboral, financiamiento e institución', () => {
    const ctx = construirContexto({ postulante: { nombre: 'Juan Soto', experiencia_laboral: 'Trabaja en turnos', necesidades_economicas: 'Necesita gratuidad' }, carrera });
    expect(ctx.primer_nombre).toBe('Juan');
    expect(ctx.trabaja).toBe(true);
    expect(ctx.necesita_financiamiento).toBe(true);
    expect(ctx.es_ust).toBe(true);
    expect(ctx.documentos_matricula).toMatch(/PAES/);
  });
  it('IP no pide PAES en documentos', () => {
    const ctx = construirContexto({ postulante: { nombre: 'A' }, carrera: { ...carrera, institucion: 'IP' } });
    expect(ctx.documentos_matricula).not.toMatch(/PAES/);
  });
});

describe('HTML Outlook', () => {
  it('convierte listas y enlaces', () => {
    const h = textoAHtml('Hola\n\n- uno\n- dos\n\nVer https://x.cl');
    expect(h).toContain('<ul');
    expect(h).toContain('<a href="https://x.cl">');
  });
});

describe('requisitos de matrícula (lista única)', () => {
  it('pide mayor de 18 y los 3 documentos a todos', () => {
    const l = requisitosMatricula({ institucion: 'IP' });
    expect(l[0]).toBe('Ser mayor de 18 años');
    expect(l).toHaveLength(4);
    expect(l.join(' ')).not.toMatch(/PAES|título técnico/);
  });
  it('continuidad suma el certificado de título y sus notas, sin PAES', () => {
    const l = requisitosMatricula({ institucion: 'UST', continuidad_estudios: true });
    expect(l.join(' ')).toMatch(/título técnico/);
    expect(l.join(' ')).not.toMatch(/PAES/);
  });
  it('PAES solo en Universidad regular', () => {
    expect(requisitosMatricula({ institucion: 'UST' }).join(' ')).toMatch(/PAES/);
  });
});
