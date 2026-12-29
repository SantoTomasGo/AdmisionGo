import { describe, it, expect } from 'vitest';
import { aMensajes, fusionar } from '../src/lib/historialClaude.js';

describe('historial para Claude (29-12-2026)', () => {
  it('suma registro, correo y chat leído sin duplicar y en orden', () => {
    const reg = [
      { canal: 'outlook', asunto: 'Tu información', contenido: '<p>Hola Ana:</p><p>Te comparto los valores.</p>', created_at: '2026-12-21T18:40:00Z' },
      { canal: 'whatsapp', asunto: 'El cliente escribió (WhatsApp Web)', contenido: 'ya estoy estudiando en santo tomas', created_at: '2026-12-29T12:24:00Z' },
    ].flatMap(aMensajes);
    const m = fusionar(reg, [{ dir: 'in', texto: 'Ya estoy estudiando en Santo Tomás', fecha: '2026-12-29T12:24:30Z' }, { dir: 'out', texto: 'Gracias por avisar', fecha: '2026-12-29T12:30:00Z' }]);
    expect(m).toHaveLength(3);
    expect(m[0]).toMatchObject({ canal: 'outlook', dir: 'out' });
    expect(m[0].texto).not.toMatch(/</);
    expect(m.at(-1).texto).toBe('Gracias por avisar');
  });
});
