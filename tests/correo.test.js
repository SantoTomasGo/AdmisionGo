import { describe, expect, it } from 'vitest';
import { htmlCorreo } from '../src/lib/correo.js';
import { contextoCarrera } from '../src/lib/bannerCorreo.js';

describe('correo profesional', () => {
  it('lleva logo sobre banda verde, banner de la carrera y firma, sin fichas verticales', () => {
    const html = htmlCorreo({ cuerpo: '<p>Hola Ana</p><p>Firma</p>', firma: '<p>Firma</p>', logo: 'cid:logo', banner: 'cid:banner', carrera: 'Administración Pública', institucion: 'Instituto Profesional Santo Tomás', malla: true });
    expect(html).toContain('src="cid:logo"');
    expect(html).toContain('src="cid:banner"');
    expect(html).toContain('Malla curricular adjunta');
    expect(html.match(/<img /g)).toHaveLength(2);
    expect(html.indexOf('Hola Ana')).toBeLessThan(html.indexOf('border-left:3px solid #F26549'));
  });
  it('sin banner ni malla no deja bloques vacíos', () => {
    const html = htmlCorreo({ cuerpo: '<p>Hola</p>', logo: null });
    expect(html).not.toContain('<img');
    expect(html).not.toContain('Malla curricular');
  });
});

describe('contexto de la carrera para el banner', () => {
  it.each([
    ['Técnico en Enfermería', 'salud-ciencias-sociales'],
    ['Servicio Social', 'general'],
    ['Trabajo Social', 'general'],
    ['Psicología', 'general'],
    ['Analista Programador', 'tecnologia-ingenieria'],
    ['Técnico en Automatización e Instrumentación', 'tecnologia-ingenieria'],
    ['Educación Parvularia', 'general'],
    ['Psicopedagogía', 'general'],
    ['Administración Pública', 'administracion-educacion'],
    ['Contador Auditor', 'administracion-educacion'],
    ['Derecho', 'general'],
  ])('%s → %s', (nombre, esperado) => expect(contextoCarrera(nombre)).toBe(esperado));
});
