import { describe, it, expect } from 'vitest';
import { mensajeSeguimiento, candidatos, contextoDe } from '../src/lib/masivoSeguimiento.js';

describe('masivo de seguimiento (29-12-2026)', () => {
  it('arma el mensaje según el filtro, sin emojis y con cierre de documentos', () => {
    const t = mensajeSeguimiento({ nombre: 'ANA Pérez', carrera_texto: 'Servicio Social' }, 'cotizado', { ejecutivo: 'Eduardo Pérez' });
    expect(t).toMatch(/^Hola Ana, soy \*Eduardo Pérez\*/);
    expect(t).toMatch(/cotización de \*Servicio Social\*/);
    expect(t).toMatch(/asegurar tu cupo/);
    expect(t).not.toMatch(/cédula/);
    expect(t).not.toMatch(/\p{Extended_Pictographic}/u);
  });
  it('salta repetidos, cerrados y contactados hace poco; si el cliente escribió, entra', () => {
    const hoy = new Date().toISOString();
    const { van, saltados } = candidatos([
      { telefono: '+56911111111', estado: 'cotizado' },
      { telefono: '911111111', estado: 'cotizado' },
      { telefono: '922222222', estado: 'matriculado' },
      { telefono: '933333333', estado: 'cotizado', ultima: { created_at: hoy, asunto: 'Mensaje enviado (WhatsApp Web)' } },
      { telefono: '944444444', estado: 'cotizado', ultima: { created_at: hoy, asunto: 'El cliente escribió (WhatsApp Web)' } },
    ]);
    expect(van.map((p) => p.telefono)).toEqual(['+56911111111', '944444444']);
    expect(saltados).toMatchObject({ repetido: 1, cerrado: 1, reciente: 1 });
  });
  it('la etapa manda sobre la agenda', () => { expect(contextoDe({ agenda: 'vencido', etapa: 'cotizado' })).toBe('cotizado'); });
});

import { arreglarCarrera } from '../src/lib/nombres.js';
describe('nombre de carrera desde el CRM (29-12-2026)', () => {
  it('corrige la mayúscula después de la tilde y las mayúsculas completas', () => {
    expect(arreglarCarrera('TéCnico En EducacióN Especial')).toBe('Técnico en Educación Especial');
    expect(arreglarCarrera('INGENIERÍA EN ADMINISTRACIÓN DE EMPRESAS')).toBe('Ingeniería en Administración de Empresas');
    expect(arreglarCarrera('técnico en enfermería')).toBe('Técnico en Enfermería');
    expect(arreglarCarrera('Contabilidad General')).toBe('Contabilidad General');
  });
});

import { mallaPendiente } from '../src/lib/masivoSeguimiento.js';
describe('malla pendiente (29-12-2026)', () => {
  it('toma a quien recibió «Te adjunto la malla» y salta a quien después recibió la malla', () => {
    const h = new Date().toISOString(); const d = new Date(Date.now() + 60000).toISOString();
    const lista = [{ id: 'a', telefono: '911111111' }, { id: 'b', telefono: '922222222' }, { id: 'c', telefono: '933333333' }];
    const g = [
      { postulante_id: 'a', canal: 'whatsapp', created_at: h, contenido: 'Hola... Te adjunto la malla curricular en PDF de X.' },
      { postulante_id: 'b', canal: 'whatsapp', created_at: h, contenido: 'Te adjunto la malla curricular en PDF.' },
      { postulante_id: 'b', canal: 'whatsapp', created_at: d, contenido: 'Te dejo la malla curricular en PDF de *X* para que la revises con calma.' },
      { postulante_id: 'c', canal: 'outlook', created_at: h, contenido: 'Te adjunto la malla' },
    ];
    expect(mallaPendiente(lista, g).map((p) => p.id)).toEqual(['a']);
  });
});

import { pedirDocumentos, avanzado } from '../src/lib/plantillas.js';
describe('cierre según la etapa (29-12-2026)', () => {
  it('no exige documentos en primer contacto', () => {
    expect(avanzado('nuevo')).toBe(false);
    expect(avanzado('cotizado')).toBe(true);
    // 30-12-2026: ya no pide documentos; incentiva y cierra con la frase acordada.
    expect(pedirDocumentos(null, { directo: false })).not.toMatch(/cédula/);
    expect(pedirDocumentos(null)).not.toMatch(/cédula/);
    expect(pedirDocumentos(null)).toMatch(/¿Comenzamos tu proceso de matrícula\? Te guío paso a paso\.$/);
  });
});
