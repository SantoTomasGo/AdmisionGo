import { describe, it, expect } from 'vitest';
import { promptImagen, limpiarNombre, datosLamina } from '../src/lib/promptImagen.js';

const online = { institucion: 'IP', nombre: 'Ingeniería en Ciberseguridad – Plan Continuidad Estudios – Carrera Online Nueva', titulo: 'Ingeniero/a en Ciberseguridad', duracion_bimestres: 10, modalidades: ['Online'], jornadas: ['Online'] };

describe('promptImagen', () => {
  it('limpia las etiquetas del nombre', () => {
    expect(limpiarNombre(online.nombre)).toMatchObject({ nombre: 'Ingeniería en Ciberseguridad', nueva: true, online: true, continuidad: true });
  });
  it('usa solo datos de la ficha y no inventa valores', () => {
    const p = promptImagen(online);
    expect(p).toContain('"INGENIERÍA EN CIBERSEGURIDAD"');
    expect(p).toContain('"Ingeniero/a en Ciberseguridad"');
    expect(p).toContain('"Duración: 10 bimestres"');
    expect(p).toContain('"NUEVA · CARRERA ONLINE · PLAN CONTINUIDAD DE ESTUDIOS"');
    const textos = p.match(/"[^"]*"/g).join(' ');
    expect(textos).not.toMatch(/\$|%|beca|descuento/i);
    expect(p).not.toContain('Jornada: Online');
    expect(p).toContain('VERTICAL');
  });
  it('omite datos que no existen', () => {
    const p = promptImagen({ institucion: 'UST', nombre: 'Agronomía Advance', titulo: 'Ingeniero(a) Agrónomo(a)', modalidades: ['Presencial', 'Online'], jornadas: ['Vespertina'] });
    expect(p).not.toContain('Duración');
    expect(datosLamina({ institucion: 'UST', nombre: 'X', modalidades: ['Presencial', 'Online'] }).online).toBe(false);
  });
});
