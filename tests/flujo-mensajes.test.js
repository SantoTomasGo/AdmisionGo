import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { generar, plantillaPara } from '../src/lib/mensajes.js';
import { quitarSaludoInicial } from '../src/lib/saludos.js';
import { encontrarCarrera } from '../src/lib/carreras.js';

const plantillas = JSON.parse(readFileSync('data/plantillas.json', 'utf8')).plantillas.map((p) => ({ id: `t:${p.canal}/${p.nombre}`, ...p }));
const base = { postulante: { nombre: 'Ana Prueba', carrera_texto: 'Servicio Social' }, perfil: { nombre: 'Eduardo' }, plantillas };

describe('quitar saludo', () => {
  it('ningún mensaje de WhatsApp queda vacío', () => {
    for (const p of plantillas.filter((x) => x.canal === 'whatsapp')) {
      const { texto } = generar({ ...base, tipo: p.categoria, canal: 'whatsapp', extra: { plantilla_id: p.id } });
      expect(quitarSaludoInicial(texto).length, p.nombre).toBeGreaterThan(20);
    }
  });
  it('conserva la pregunta que va en la misma línea del saludo', () => {
    expect(quitarSaludoInicial('Hola Ana, ¿pudiste revisar la info?')).toBe('¿Pudiste revisar la info?');
    expect(quitarSaludoInicial('Hola Ana 👋 Soy Eduardo, de Santo Tomás.\n\nTe escribo.')).toBe('Te escribo.');
  });
});

describe('remarketing', () => {
  const rem = plantillas.filter((p) => p.categoria === 'remarketing');
  it('cada botón entrega un texto distinto en WhatsApp y en Outlook', () => {
    for (const canal of ['whatsapp', 'outlook']) {
      // Las del canal y, si falta alguna con ese nombre, la del otro canal (así se ofrecen en Atender).
      const lista = rem.filter((p) => p.canal === canal || !rem.some((q) => q.canal === canal && q.nombre === p.nombre));
      const textos = lista.map((p) => generar({ ...base, tipo: 'remarketing', canal, extra: { plantilla_id: p.id } }).texto);
      expect(new Set(textos).size).toBe(lista.length);
    }
  });
  it('en Outlook lleva asunto y firma', () => {
    const g = generar({ ...base, tipo: 'remarketing', canal: 'outlook', extra: {} });
    expect(g.asunto).not.toBe('');
    expect(g.asunto).not.toMatch(/remarketing/i);
    expect(g.html).toContain('Eduardo');
    expect(g.html).not.toContain('§');
  });
  it('sin plantilla elegida indica cuál se usa', () => expect(plantillaPara(plantillas, 'whatsapp', 'remarketing', '')?.categoria).toBe('remarketing'));
});

describe('carrera que viene del CRM', () => {
  const c = (id, nombre, modalidades = ['Online']) => ({ id, nombre, modalidades });
  const lista = [c('1', 'Ingeniería en Informática'), c('2', 'Ingeniería en Informática P/C'), c('3', 'Ingeniería en Logística'), c('4', 'Administración Pública'), c('5', 'Técnico en Administración Pública'), c('6', 'Servicio Social', ['Presencial'])];
  it('encuentra la misma carrera aunque diga Online', () => {
    expect(encontrarCarrera(lista, 'Ingeniería en Informática (Online)')?.id).toBe('1');
    expect(encontrarCarrera(lista, 'ADMINISTRACION PUBLICA')?.id).toBe('4');
    expect(encontrarCarrera(lista, 'Ingeniería en Informática Plan Continuidad')?.id).toBe('2');
  });
  it('no elige otra por parecido', () => {
    expect(encontrarCarrera(lista, 'Ingeniería en Construcción')).toBeNull();
    expect(encontrarCarrera(lista, 'Ingeniería')).toBeNull();
    expect(encontrarCarrera(lista, 'Servicio Social')).toBeNull();
  });
});
