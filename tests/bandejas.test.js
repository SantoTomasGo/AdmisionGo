import { describe, it, expect } from 'vitest';
import { clasificar, ordenar, enlaceAtender, planDeAccion } from '../src/lib/bandejas.js';

const m = (dir, texto, dias, extra = {}) => ({ dir, texto, dias, hace: `hace ${dias} días`, ...extra });

describe('bandejas del CRM', () => {
  it('lead que escribió último: responder ahora, con intención detectada', () => {
    const l = clasificar({ columna: 'En proceso', mensajes: [m('out', 'Hola', 3), m('in', '¿Cuánto vale la mensualidad?', 0.2)] });
    expect(l.prioridad).toBe('responder');
    expect(l.categoria).toBe('cotizacion');
    expect(l.ventanaAbierta).toBe(true);
  });
  it('formulario nuevo sin respuesta humana: volvió a pedir información', () => {
    const l = clasificar({ columna: 'Listo para ejecutivo', carrera: 'Psicopedagogía', mensajes: [m('in', 'Sí, confirmo', 120), m('out', 'Mi nombre es Ana Pérez', 120), m('in', 'Completé el formulario', 30, { formulario: true }), m('out', '¡Genial!', 30)] });
    expect(l.prioridad).toBe('nuevo_interes');
    expect(l.categoria).toBe('primer_contacto');
    expect(l.asesoresPrevios).toEqual([]);
  });
  it('nunca respondió: reactivar; plantilla reciente: esperar', () => {
    expect(clasificar({ columna: 'No contesta', mensajes: [m('out', 'Hola', 90)] }).prioridad).toBe('reactivar');
    expect(clasificar({ columna: 'Plantilla enviada', mensajes: [m('out', 'Hola', 0.1)] }).prioridad).toBe('esperar');
  });
  it('respondió antes y lo último fue nuestro: retomar; ofertas antiguas se avisan', () => {
    const l = clasificar({ columna: 'En proceso', asesores: ['Geraldin León'], mensajes: [m('in', 'me interesa', 120), m('out', 'incluyendo 50% de descuento en matrícula', 119)] }, 'Eduardo Pérez');
    expect(l.prioridad).toBe('retomar');
    expect(l.asesoresPrevios).toEqual(['Geraldin León']);
    expect(l.ofertas[0]).toMatch(/50%/);
  });
  it('columnas de matrícula y cerrados', () => {
    expect(clasificar({ columna: 'En proceso de matrícula', mensajes: [] }).prioridad).toBe('matricula');
    expect(clasificar({ columna: 'Perdido', mensajes: [m('in', 'hola', 1)] }).prioridad).toBe('cerrado');
  });
  it('ordena por urgencia y arma el enlace a Enviar', () => {
    const lista = ordenar({ outbound: { leads: [{ nombre: 'B', telefono: '+56911111111', columna: 'No contesta', mensajes: [m('out', 'x', 80)] }] }, meta: { leads: [{ nombre: 'A', telefono: '+56922222222', columna: 'Respondió', mensajes: [m('in', 'hola?', 0.5)] }] } });
    expect(lista.map((x) => x.nombre)).toEqual(['A', 'B']);
    expect(enlaceAtender(lista[0])).toContain('telefono=%2B56922222222');
  });
  it('Meta sin ejecutivo: contactar; baja bloquea; plan ordena', () => {
    const meta = clasificar({ origen: 'meta', columna: 'Listo para ejecutivo', mensajes: [m('in', 'Completé el formulario', 200, { formulario: true }), m('out', '¡Genial! Ya tenemos tus datos', 200)] });
    expect(meta.prioridad).toBe('nuevo_interes');
    const baja = clasificar({ columna: 'En proceso', mensajes: [m('out', 'Hola', 1), m('in', 'Darme de baja', 0.5)] });
    expect(baja.prioridad).toBe('baja');
    const plan = planDeAccion([baja, meta, clasificar({ columna: 'En proceso de matrícula', mensajes: [] })]);
    expect(plan.cola.map((x) => x.prioridad)).toEqual(['matricula', 'nuevo_interes']);
  });
  it('saludo automático de otra empresa: no trabajar, no cuenta como responder', () => {
    const l = clasificar({ columna: 'En proceso', mensajes: [m('out', 'Hola Marcos', 0.1), m('in', 'Gracias por comunicarte con diversion_tomygames. Favor si nos hablas para cotización…', 0.08)] });
    expect(l.prioridad).toBe('auto');
    expect(l.noTrabajar).toBe(true);
    expect(planDeAccion([l]).cola.length).toBe(0);
  });
  it('Meta con ventana cerrada: responder por WhatsApp Web', () => {
    const l = clasificar({ origen: 'meta', columna: 'Listo para ejecutivo', avisos: ['Ventana de mensajería de Meta cerrada — el lead debe escribir primero o continúa por WhatsApp.'], mensajes: [m('in', 'Hola, quiero información', 30)] });
    expect(l.metaCerrada).toBe(true);
    expect(l.comoEscribir).toContain('WhatsApp Web');
  });
  it('columna Respondió pero ya le contestamos: no es urgente; «Pendiente de respuesta» sí', () => {
    expect(clasificar({ columna: 'Respondió', mensajes: [m('in', 'me interesa', 3), m('out', 'Te cuento…', 2.5)] }).prioridad).toBe('retomar');
    expect(clasificar({ columna: 'Respondió', mensajes: [m('out', 'Hola', 3)] }).prioridad).toBe('reactivar');
    expect(clasificar({ columna: 'En proceso', estadoTarjeta: 'Pendiente de respuesta', mensajes: [m('out', 'Hola', 3)] }).prioridad).toBe('responder');
  });
});
