import { describe, it, expect } from 'vitest';
import { catalogoOnline, detectarCarrera, contextoIA } from '../src/lib/contextoIA.js';

describe('contexto para IA', () => {
  const cat = catalogoOnline([]);
  it('reconoce una carrera mal nombrada por la más parecida del listado', () => {
    const d = detectarCarrera({ carrera: 'Sin especificar', mensajes: [{ dir: 'in', texto: 'Hola, quiero información sobre Técnico en Educación Especial (Sede Online).' }] }, cat);
    expect(d.candidatos[0].programa).toBe('Técnico en Educación Inclusiva y Diversidad');
  });
  it('incluye el listado completo y el marco de la escuela de Educación', () => {
    const t = contextoIA({ nombre: 'Ana Soto', carrera: 'Psicopedagogía', columna: 'En proceso', mensajes: [] });
    expect(t).toContain('LISTADO DE CARRERAS ONLINE');
    expect(t).toContain('Certificado de inhabilidades');
    expect(t).not.toContain('Soto');
  });
});
