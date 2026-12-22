import { describe, it, expect } from 'vitest';
import { unirDatos } from '../src/lib/datos-local.js';

const base = () => ({ postulantes: [], interacciones: [], propuestas: [], carreras: [], valores: [], beneficios: [], conocimiento: [], plantillas: [], perfil: {} });

describe('unir respaldo (nunca reemplaza)', () => {
  it('unifica por teléfono o RUT y junta contactos sin repetir', () => {
    const a = base();
    a.postulantes.push({ id: 'a1', nombre: 'Ana', telefono: '+56 9 1111 2222', email: '', updated_at: '2026-12-20' });
    a.interacciones.push({ id: 'i1', postulante_id: 'a1', canal: 'whatsapp', tipo: 'seguimiento', contenido: 'hola', created_at: '2026-12-20T10:00' });
    const b = base();
    b.postulantes.push({ id: 'b1', nombre: 'Ana', telefono: '56911112222', email: 'ana@x.cl', updated_at: '2026-12-19' });
    b.postulantes.push({ id: 'b2', nombre: 'Luis', rut: '11.111.111-1', telefono: '' });
    b.interacciones.push({ id: 'j1', postulante_id: 'b1', canal: 'whatsapp', tipo: 'seguimiento', contenido: 'hola', created_at: '2026-12-20T10:00' });
    b.interacciones.push({ id: 'j2', postulante_id: 'b1', canal: 'correo', tipo: 'seguimiento', contenido: 'correo', created_at: '2026-12-21T10:00' });
    a.perfil = { nombre: 'Eduardo', direccion: '' }; b.perfil = { nombre: 'Otro', direccion: 'Av. X' };
    const r = unirDatos(a, b);
    expect(r).toEqual({ nuevos: 1, unidos: 1, contactos: 1 });
    expect(a.postulantes).toHaveLength(2);
    expect(a.postulantes[0].email).toBe('ana@x.cl');
    expect(a.interacciones.filter((i) => i.postulante_id === 'a1')).toHaveLength(2);
    expect(a.perfil).toEqual({ nombre: 'Eduardo', direccion: 'Av. X' });
  });
});
