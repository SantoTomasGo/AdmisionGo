import { describe, it, expect } from 'vitest';
import { mensajeSeguimiento, candidatos, contextoDe } from '../src/lib/masivoSeguimiento.js';

describe('masivo de seguimiento (29-12-2026)', () => {
  it('arma el mensaje según el filtro, sin emojis y con cierre de documentos', () => {
    const t = mensajeSeguimiento({ nombre: 'ANA Pérez', carrera_texto: 'Servicio Social' }, 'cotizado', { ejecutivo: 'Eduardo Pérez' });
    expect(t).toMatch(/^Hola Ana, soy \*Eduardo Pérez\*/);
    expect(t).toMatch(/cotización de \*Servicio Social\*/);
    expect(t).toMatch(/Envíame por aquí/);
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
