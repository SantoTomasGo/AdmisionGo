import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

(0, eval)(readFileSync('extension/lead.js', 'utf8'));
const { leer, esPanel } = globalThis.AdmisionGoLead;
const PANEL = 'Ana Prueba Soto\nContactado\n+56 9 1111 2222\nana@ejemplo.test\nCarrera de Interés\nServicio Social\nFuente: Web\nFecha de creación original: 12-03-2026';

describe('lectura del lead del CRM', () => {
  it('lee el panel completo', () => {
    expect(leer(PANEL)).toMatchObject({ nombre: 'Ana Prueba Soto', telefono: '+56911112222', email: 'ana@ejemplo.test', carrera: 'Servicio Social', mes_interes: 'marzo', anio_interes: '2026', fuente: 'Web', estado: 'Contactado' });
  });
  it('con "seleccionar todo" no toma el menú como nombre', () => {
    expect(leer(`Inicio Leads Reportes\nBuscar contacto\n${PANEL}`).nombre).toBe('Ana Prueba Soto');
  });
  it('acepta un lead sin teléfono si trae correo y rechaza uno sin contacto', () => {
    expect(leer('Ana Prueba Soto\nana@ejemplo.test').email).toBe('ana@ejemplo.test');
    expect(leer('Ana Prueba Soto\nCarrera de Interés\nServicio Social')).toBeNull();
  });
  it('copiar un dato suelto no se confunde con el panel', () => {
    expect(esPanel('+56 9 1111 2222')).toBe(false);
    expect(esPanel(PANEL)).toBe(true);
  });
});

describe('extensión', () => {
  it('tiene un solo receptor de mensajes (dos duplican pestañas y envíos)', () => {
    expect(readFileSync('extension/fondo.js', 'utf8').match(/runtime\.onMessage\.addListener/g)).toHaveLength(1);
  });
  it('la versión anunciada es la del manifiesto', () => {
    expect(JSON.parse(readFileSync('public/ext/version.json', 'utf8')).version).toBe(JSON.parse(readFileSync('extension/manifest.json', 'utf8')).version);
  });
});

describe('agendamiento del CRM', () => {
  const { fechaManana, mismoTelefono } = globalThis.AdmisionGoLead;
  it('agenda para mañana a las 09:00, también a fin de mes y de año', () => {
    expect(fechaManana(new Date(2026, 11, 22, 18, 30))).toBe('2026-12-23T09:00');
    expect(fechaManana(new Date(2026, 11, 31, 10))).toBe('2027-01-01T09:00');
    expect(fechaManana(new Date(2027, 1, 28, 10))).toBe('2027-03-01T09:00');
  });
  it('reconoce el mismo número con o sin +56', () => {
    expect(mismoTelefono('+56 9 2769 0949', '927690949')).toBe(true);
    expect(mismoTelefono('927690949', '912345678')).toBe(false);
  });
});
