import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { guiaParaCliente } from '../src/lib/guiaCliente.js';

describe('guía para el cliente', () => {
  const g = guiaParaCliente(readFileSync('docs/guia-admision-sede-online-2027.md', 'utf8'), { oferta: 'Tienes **35%** de descuento.' });
  it('no nombra MÍMIR ni notas internas', () => {
    expect(g).not.toMatch(/MÍMIR|MIMIR|BECODE|correo interno|Comunicado interno|OJO:|Ojo:/);
    expect(g).not.toMatch(/\((oficial|secundari)/i);
  });
  it('conserva las carreras y agrega la oferta vigente', () => {
    expect(g).toMatch(/## 7\. Las 38 carreras online/);
    expect(g).toMatch(/Valores 2027 sin descuento:\*\* matrícula \$/);
    expect(g).toMatch(/- Tienes \*\*35%\*\* de descuento\./);
  });
});
