import { describe, it, expect } from 'vitest';
import { unir } from '../extension/sincronizar.js';

// Simula dos navegadores que se turnan con el mismo archivo común.
function vuelta(nav, estado, archivo, ahora) {
  const r = unir(estado.local, archivo, estado.memo, nav, ahora);
  estado.local = { ...estado.local, ...r.poner };
  estado.memo = r.memo;
  return r.archivo;
}
const T = Date.parse('2026-12-30T10:00:00');
const item = (tel, fecha, extra = {}) => ({ nombre: `Cliente ${tel}`, telefono: `+569${tel}`, fecha, intentos: 0, ...extra });

describe('sincronizar Edge y Chrome', () => {
  it('une las colas de WhatsApp sin perder a nadie', () => {
    const chrome = { local: { admisiongoColaWsp: [item('11111111', T), item('22222222', T + 1)] }, memo: {} };
    const edge = { local: { admisiongoColaWsp: [item('33333333', T + 2)] }, memo: {} };
    let a = vuelta('chrome', chrome, {}, T + 10);
    a = vuelta('edge', edge, a, T + 20);
    a = vuelta('chrome', chrome, a, T + 30);
    expect(chrome.local.admisiongoColaWsp.map((x) => x.telefono)).toEqual(['+56911111111', '+56922222222', '+56933333333']);
    expect(edge.local.admisiongoColaWsp).toHaveLength(3);
  });

  it('lo que se envió en un navegador sale también de la cola del otro', () => {
    const chrome = { local: { admisiongoColaWsp: [item('11111111', T), item('22222222', T)] }, memo: {} };
    const edge = { local: {}, memo: {} };
    let a = vuelta('chrome', chrome, {}, T + 10);
    a = vuelta('edge', edge, a, T + 20);
    // Edge envía al 1111 y lo saca de su cola.
    edge.local.admisiongoColaWsp = edge.local.admisiongoColaWsp.filter((x) => !x.telefono.endsWith('11111111'));
    a = vuelta('edge', edge, a, T + 30);
    a = vuelta('chrome', chrome, a, T + 40);
    expect(chrome.local.admisiongoColaWsp.map((x) => x.telefono)).toEqual(['+56922222222']);
    // Queda anotado en el archivo con su hora: no se pierde.
    expect(a.hechos.admisiongoColaWsp['911111111']).toBe(T + 30);
  });

  it('no repite un WhatsApp Web ya enviado desde el otro navegador antes de sincronizar', () => {
    const chrome = { local: { admisiongoColaWsp: [item('11111111', T)] }, memo: {} };
    const edge = { local: { admisiongoEnviosExt: [{ tel: '911111111', medio: 'whatsapp', fecha: T + 5 }] }, memo: {} };
    let a = vuelta('edge', edge, {}, T + 10);
    a = vuelta('chrome', chrome, a, T + 20);
    expect(chrome.local.admisiongoColaWsp).toEqual([]);
    expect(chrome.local.admisiongoEnviosExt).toHaveLength(1);
  });

  it('un cliente que vuelve a entrar a la cola después de enviado, vuelve', () => {
    const chrome = { local: { admisiongoColaWsp: [item('11111111', T)] }, memo: {} };
    let a = vuelta('chrome', chrome, {}, T + 10);
    chrome.local.admisiongoColaWsp = [];
    a = vuelta('chrome', chrome, a, T + 20);
    chrome.local.admisiongoColaWsp = [item('11111111', T + 100)];
    a = vuelta('chrome', chrome, a, T + 110);
    expect(chrome.local.admisiongoColaWsp).toHaveLength(1);
  });

  it('suma los WhatsApp Web del día de los dos navegadores para el tope', () => {
    const hoy = new Date(T).toLocaleDateString('sv-SE');
    const chrome = { local: { admisiongoWspDiario: { fecha: hoy, n: 20, ultimo: T } }, memo: {} };
    const edge = { local: { admisiongoWspDiario: { fecha: hoy, n: 5, ultimo: T } }, memo: {} };
    let a = vuelta('chrome', chrome, {}, T + 10);
    a = vuelta('edge', edge, a, T + 20);
    a = vuelta('chrome', chrome, a, T + 30);
    expect(chrome.local.admisiongoWspDiario.n).toBe(25);
    expect(edge.local.admisiongoWspDiario.n).toBe(25);
    // Chrome envía 2 más.
    chrome.local.admisiongoWspDiario = { ...chrome.local.admisiongoWspDiario, n: 27 };
    a = vuelta('chrome', chrome, a, T + 40);
    a = vuelta('edge', edge, a, T + 50);
    expect(edge.local.admisiongoWspDiario.n).toBe(27);
    a = vuelta('chrome', chrome, a, T + 60);
    expect(chrome.local.admisiongoWspDiario.n).toBe(27);
  });

  it('las bajas se suman y nunca se pierden', () => {
    const chrome = { local: { admisiongoNoContactar: { 111111111: { fecha: T, frase: 'no me escriba' } } }, memo: {} };
    const edge = { local: { admisiongoNoContactar: { 222222222: { fecha: T, frase: 'baja' } } }, memo: {} };
    let a = vuelta('chrome', chrome, {}, T + 10);
    a = vuelta('edge', edge, a, T + 20);
    a = vuelta('chrome', chrome, a, T + 30);
    expect(Object.keys(chrome.local.admisiongoNoContactar).sort()).toEqual(['111111111', '222222222']);
    expect(Object.keys(edge.local.admisiongoNoContactar).sort()).toEqual(['111111111', '222222222']);
  });

  it('ajustes: gana el último que se cambió; la primera vez manda el archivo', () => {
    const chrome = { local: { admisiongoRecorridoConfig: { plantillaWsp: 't:whatsapp/Primer contacto' } }, memo: {} };
    const edge = { local: { admisiongoRecorridoConfig: { plantillaWsp: 'otra' } }, memo: {} };
    let a = vuelta('chrome', chrome, {}, T + 10);
    a = vuelta('edge', edge, a, T + 20);
    expect(edge.local.admisiongoRecorridoConfig.plantillaWsp).toBe('t:whatsapp/Primer contacto');
    edge.local.admisiongoRecorridoConfig = { plantillaWsp: 't:whatsapp/Masivo Jeannette' };
    a = vuelta('edge', edge, a, T + 30);
    a = vuelta('chrome', chrome, a, T + 40);
    expect(chrome.local.admisiongoRecorridoConfig.plantillaWsp).toBe('t:whatsapp/Masivo Jeannette');
  });

  it('el historial de envíos se suma completo en el archivo', () => {
    const chrome = { local: { admisiongoEnviosExt: [{ tel: '1', medio: 'correo', fecha: T }] }, memo: {} };
    const edge = { local: { admisiongoEnviosExt: [{ tel: '2', medio: 'correo', fecha: T + 1 }] }, memo: {} };
    let a = vuelta('chrome', chrome, {}, T + 10);
    a = vuelta('edge', edge, a, T + 20);
    a = vuelta('chrome', chrome, a, T + 30);
    expect(a.datos.admisiongoEnviosExt).toHaveLength(2);
    expect(chrome.local.admisiongoEnviosExt).toHaveLength(2);
  });
});
