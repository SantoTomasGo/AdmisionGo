import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import base from '../data/plantillas.json';
import guia from '../data/respuestas-guia.json';
import { armar, opciones, pendienteDe, pidioBaja, esAutomatico, ventanaCerrada, porCompletar, sugerir, unirPlantillas, yaSaludado } from '../src/lib/respuestas.js';

const plantillas = base.plantillas.map((p) => ({ id: `t:${p.canal}/${p.nombre}`, owner: null, ...p }));
const hoy = new Date('2026-12-25T15:00:00Z').getTime();
const s = (texto, conversacion) => sugerir({ texto, conversacion }, plantillas, hoy);
const nombres = (r) => r.sugeridas.map((o) => o.nombre);
const datos = { postulante: { nombre: 'ana soto' }, carrera: { id: 'x', nombre: 'Psicopedagogía', institucion: 'IP', modalidades: ['Online'] }, perfil: { nombre: 'Eduardo Pérez' }, plantillas };

describe('mensajes sugeridos al responder desde el celular', () => {
  it.each([
    ['Hola, cuánto cuesta la mensualidad?', ['Envío de cotización']],
    ['¿Tienen gratuidad?', ['Gratuidad en online']],
    ['hay becas o gratuidad', ['Becas, CAE y descuentos en online']],
    ['Necesito PAES?', ['PAES y puntaje']],
    ['me interesa pero trabajo todo el día y no tengo tiempo', ['Trabajo y no tengo tiempo']],
    ['Qué documentos necesito para matricularme', ['Información de matrícula']],
    ['Me interesa, quiero más información', ['Presentación de carrera']],
    ['cuándo empiezan las clases y qué valor tiene', ['Envío de cotización', 'Inicio de clases']],
    ['me puedes llamar mañana?', ['¿Te llamo?']],
  ])('%s', (t, esperado) => expect(nombres(s(t))).toEqual(esperado));

  it('sin tema claro no sugiere nada', () => {
    for (const t of ['Hola', 'Buenas tardes', 'Mi hermana vive en Talca', '']) {
      expect(s(t).sugeridas).toEqual([]);
      expect(s(t).nota).not.toBe('');
    }
  });
  it('baja, respuesta automática y «no me interesa»: alerta y ninguna sugerencia', () => {
    for (const t of ['No me escriban más', 'Gracias por comunicarte con Ferretería Sur', 'No me interesa, gracias', 'ya me matriculé en otra parte']) {
      expect(s(t).sugeridas).toEqual([]);
      expect(s(t).alerta).not.toBe('');
    }
  });
  it('reconoce la baja aunque no sea el último mensaje, y no la confunde con un mensaje nuestro', () => {
    expect(pidioBaja({ texto: 'Darme de baja' })).toBe(true);
    expect(pidioBaja({ texto: 'gracias', mensajes: [{ texto: 'gracias' }, { texto: 'Darme de baja' }] })).toBe(true);
    expect(pidioBaja({ texto: 'Hola', conversacion: [{ dir: 'out', texto: 'Si quieres, responde BAJA para darte de baja' }, { dir: 'in', texto: 'Hola' }] })).toBe(false);
  });
  it('«???» retoma la última pregunta; automáticos y ventana de 24 horas se reconocen', () => {
    const r = s('???', [{ dir: 'out', texto: '¿Quieres que te prepare los valores?' }, { dir: 'in', texto: '???' }]);
    expect(nombres(r)).toEqual(['Envío de cotización']);
    expect(r.sugeridas[0].motivo).toMatch(/^Espera tu respuesta/);
    expect(esAutomatico({ texto: 'Gracias por comunicarte con juegos inflables' })).toBe(true);
    expect(['hace 2 días', 'hace 1 día', 'hace 11 minutos', 'hace 3 horas'].map((hace) => ventanaCerrada({ hace }))).toEqual([true, true, false, false]);
  });
  it('un «sí» se entiende por lo último que le preguntamos', () => {
    const conv = (p) => [{ dir: 'out', texto: p }, { dir: 'in', texto: 'Sí, por favor' }];
    expect(nombres(s('Sí, por favor', conv('Te resumo Psicopedagogía. ¿Quieres que te prepare los valores?')))).toEqual(['Envío de cotización']);
    expect(nombres(s('Sí, por favor', conv('Hola 👋 ¿Te puedo ayudar con información o dudas?')))).toEqual(['Presentación de carrera']);
    expect(s('Sí, por favor')).toMatchObject({ sugeridas: [], alerta: '' });
  });
  it('caso real: «Hola» retoma lo último que le preguntamos, sin decir «gracias por tu consulta»', () => {
    const hist = [{ c: 'whatsapp', f: '2026-12-25T16:52:00Z', t: 'Hola Ana 👋 Soy Eduardo Pérez, de Santo Tomás. ¿Alguien te alcanzó a contar sobre las becas y la continuidad de estudios?' }];
    const r = sugerir({ texto: 'Hola' }, plantillas, hoy, hist);
    expect(nombres(r)).toEqual(['Becas, CAE y descuentos en online', 'Título técnico y continuidad']);
    expect(armar(r.sugeridas[0], datos).texto).toMatch(/^Hola Ana 👋\n\nPara la modalidad online/);
    expect(nombres(sugerir({ texto: 'Buenas tardes!' }, plantillas, hoy, [{ c: 'llamada', t: '¿becas?' }]))).toEqual([]);
  });
  it('considera todo lo que escribió desde nuestra última respuesta, y no lo ya contestado', () => {
    const a = { texto: 'gracias', conversacion: [{ dir: 'in', texto: '¿piden PAES?' }, { dir: 'out', texto: 'No se pide' }, { dir: 'in', texto: '¿y la práctica?' }, { dir: 'in', texto: 'gracias' }] };
    expect(pendienteDe(a).textos).toEqual(['¿y la práctica?', 'gracias']);
    expect(nombres(sugerir(a, plantillas, hoy))).toEqual(['Práctica profesional']);
  });
});

describe('armado del mensaje', () => {
  const op = (n) => opciones(plantillas, hoy).find((o) => o.nombre === n);
  it('la respuesta de la guía completa la plantilla, sin espacios pendientes', () => {
    for (const o of opciones(plantillas, hoy).filter((x) => x.guia)) {
      const { texto } = armar(o, datos);
      expect(texto).toContain(o.guia.texto.split('\n')[0]);
      expect(porCompletar(texto)).toEqual([]);
    }
  });
  it('lo que falta queda marcado para no enviarlo', () => {
    expect(porCompletar(armar(op('Responder consulta'), datos).texto)).toEqual(['respuesta']);
    expect(porCompletar(armar(op('Presentación de carrera'), { ...datos, carrera: null }).texto)).toContain('carrera');
  });
  it('sin el enlace de la malla no queda la línea «📄 Malla» suelta', () => {
    const carrera = { ...datos.carrera, malla_url: 'https://www.tupuedes.cl/malla.pdf' };
    expect(armar(op('Presentación de carrera'), { ...datos, carrera }).texto).not.toMatch(/Malla/);
  });
  it('avisa cuando el dato no es oficial o la plantilla nombra la gratuidad', () => {
    expect(armar(op('Inicio de clases'), datos).notas.join()).toMatch(/MÍMIR/);
    expect(armar(op('Gratuidad en online'), datos).notas).toEqual([]);
    expect(armar(op('Explicación de beneficios'), datos).notas.join()).toMatch(/gratuidad/);
  });
  it('usa la plantilla editada en el PC en vez de la original', () => {
    const mia = { ...plantillas.find((p) => p.canal === 'whatsapp' && p.categoria === 'cotizacion'), cuerpo: 'Mi versión' };
    const todas = unirPlantillas(plantillas, [mia]);
    expect(todas).toHaveLength(plantillas.length);
    const o = sugerir({ texto: '¿precio?' }, todas, hoy).sugeridas[0];
    expect(armar(o, { ...datos, plantillas: todas }).texto).toBe('Mi versión');
  });
  it('las fechas pasadas dejan de ofrecerse', () => {
    expect(opciones(plantillas, new Date('2027-04-01T15:00:00Z').getTime()).some((o) => o.nombre === 'Inicio de clases')).toBe(false);
  });
  it('saludo: detecta si ya lo saludamos en las últimas 24 horas', () => {
    expect(yaSaludado({ conversacion: [{ dir: 'out', texto: 'Hola Ana', dias: 0.2 }] })).toBe(true);
    expect(yaSaludado({ conversacion: [{ dir: 'out', texto: 'Hola Ana', dias: 2 }] })).toBe(false);
    expect(yaSaludado({}, [{ c: 'whatsapp', f: new Date(hoy - 3600000).toISOString(), t: 'Hola Ana, …' }], hoy)).toBe(true);
  });
  it('las secciones citadas existen en la guía', () => {
    const md = readFileSync('docs/guia-admision-sede-online-2027.md', 'utf8');
    for (const g of guia.respuestas) expect(md).toMatch(new RegExp(`^#{2,3} ${g.seccion.replace('.', '\\.')}[. ]`, 'm'));
  });
});
