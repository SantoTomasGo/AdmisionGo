import { describe, it, expect } from 'vitest';
import { promptImagen, limpiarNombre, datosLamina } from '../src/lib/promptImagen.js';

const online = { institucion: 'IP', nombre: 'Ingeniería en Ciberseguridad – Plan Continuidad Estudios – Carrera Online Nueva', titulo: 'Ingeniero/a en Ciberseguridad', duracion_bimestres: 10, modalidades: ['Online'], jornadas: ['Online'] };

describe('promptImagen', () => {
  it('limpia las etiquetas del nombre', () => {
    expect(limpiarNombre(online.nombre)).toMatchObject({ nombre: 'Ingeniería en Ciberseguridad', nueva: true, online: true, continuidad: true });
  });
  it('pide solo una foto, sin texto ni logos', () => {
    const p = promptImagen(online);
    expect(p).toContain('Ingeniería en Ciberseguridad');
    expect(p).toContain('VERTICAL');
    expect(p).toMatch(/ningún texto.*logotipo/);
    expect(p).not.toMatch(/\$|%|beca|descuento/i);
    expect(promptImagen(online, { mujer: true })).toContain('mujer chilena');
  });
  it('omite datos que no existen', () => {
    expect(datosLamina({ institucion: 'UST', nombre: 'X', modalidades: ['Presencial', 'Online'] }).online).toBe(false);
  });
});
