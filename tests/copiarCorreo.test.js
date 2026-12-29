import { describe, it, expect } from 'vitest';
import { textoAHtmlRico, textoLimpio, htmlSimple } from '../src/lib/copiarCorreo.js';

const t = 'Hola Ana:\n\nTe dejo el detalle de *Técnico en Trabajo Social*.\n\n• Matrícula 2027: $75.000\n• Arancel anual 2027: $2.086.000\n\n• Ser mayor de 18 años\n• Cédula';

describe('copiar el correo', () => {
  it('con formato: negritas reales y tabla, sin asteriscos', () => {
    const h = textoAHtmlRico(t);
    expect(h).toContain('<b>Técnico en Trabajo Social</b>');
    expect(h).toContain('<table');
    expect(h).toContain('<ul');
    expect(h).not.toContain('*');
  });
  it('como texto: limpio, sin asteriscos', () => {
    expect(textoLimpio(t)).not.toContain('*');
    expect(textoLimpio(t)).toContain('Técnico en Trabajo Social');
  });
  it('texto con imágenes', () => {
    const h = htmlSimple(t, ['data:image/png;base64,AAAA']);
    expect(h).toContain('<img src="data:image/png;base64,AAAA"');
    expect(h).not.toContain('*');
  });
});
