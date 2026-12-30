import { describe, it, expect } from 'vitest';
import { extraerDatos, necesitaExperiencia, documentosContinuidad, solicitudTexto, respuestaCliente } from '../src/lib/continuidad.js';

const CERT = 'CERTIFICADO DE TITULO Certifico que con fecha 06 de Enero de 2019 doña Camila Andrea Rojas Soto Rut: 12.345.678-K cumplió con los requisitos exigidos por El CENTRO DE FORMACIÓN TÉCNICA EJEMPLO y ha obtenido el Título Técnico Nivel Superior en Logística Número 1 del Registro';
const hoy = new Date('2026-12-30');

describe('continuidad de estudios', () => {
  it('lee los datos del certificado sin inventar', () => {
    const d = extraerDatos(CERT);
    expect(d.nombre).toBe('Camila Andrea Rojas Soto');
    expect(d.rut).toBe('12.345.678-K');
    expect(d.tecnica).toBe('Técnico Nivel Superior en Logística');
    expect(d.fechaTitulo).toBe('2019-01-06');
    expect(d.email).toBe(undefined);
  });
  it('pide experiencia solo si se tituló hace 5 años o más', () => {
    expect(necesitaExperiencia('2019-01-06', hoy)).toBe(true);
    expect(necesitaExperiencia('2024-03-01', hoy)).toBe(false);
    expect(documentosContinuidad({ experiencia: true }).map((x) => x.id)).toContain('afp');
  });
  it('la solicitud sigue el formato del correo tipo', () => {
    const s = solicitudTexto({ ...extraerDatos(CERT), carrera: 'Ingeniería en Logística P/C', asesor: 'Eduardo' }, { recibidos: { titulo: true }, ahora: hoy });
    expect(s).toMatch(/Tipo de Postulante: Continuidad/);
    expect(s).toMatch(/Documentos: Certificado de título/);
    expect(s).toMatch(/Documentos pendientes: CI, LEM, NEM/);
  });
  it('la respuesta al cliente incentiva y cierra a matrícula', () => {
    const r = respuestaCliente({ ...extraerDatos(CERT), carrera: 'Ingeniería en Logística P/C' }, { recibidos: { titulo: true }, ahora: hoy });
    expect(r).toMatch(/tercer año/);
    expect(r).toMatch(/no necesitas un certificado de tu jefatura/);
    expect(r).not.toMatch(/P\/C/);
    const r2 = respuestaCliente({ carrera: 'Ingeniería en Logística – Plan Continuidad de Estudios' }, { ahora: hoy });
    expect(r2).toMatch(/a \*Ingeniería en Logística\* en modalidad/);
    expect(r).toMatch(/¿Comenzamos tu proceso de matrícula\? Te guío paso a paso\.$/);
  });
});
