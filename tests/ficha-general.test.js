import { describe, it, expect } from 'vitest';
import { datosFicha, fichaGeneral, rutaBase } from '../src/lib/ficha.js';

describe('ficha para leads sin carrera', () => {
  it('usa la foto general según el modo y no muestra valores', () => {
    expect(rutaBase(fichaGeneral('troncal'))).toBe('imagenes/base/general/estudiar-online.jpg');
    expect(rutaBase(fichaGeneral('remarketing'), 'f')).toBe('imagenes/base/general/remarketing-mujer.jpg');
    const d = datosFicha({ carrera: fichaGeneral('troncal'), valor: { arancel: 1 } });
    expect(d.valores).toEqual([]);
    expect(d.tituloValores).toBeNull();
    expect(JSON.stringify(d)).not.toMatch(/\$|undefined|null,"datos"/);
  });
});
