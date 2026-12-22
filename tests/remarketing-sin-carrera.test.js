import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { generar } from '../src/lib/mensajes.js';

// Ningún mensaje de remarketing puede salir incompleto: con o sin carrera conocida.
const plantillas = JSON.parse(fs.readFileSync('data/plantillas.json', 'utf8')).plantillas.map((p, i) => ({ id: `p${i}`, ...p }));
const remarketing = plantillas.filter((p) => p.categoria === 'remarketing');

describe('remarketing con y sin carrera', () => {
  for (const carrera_texto of ['', 'Psicopedagogía']) {
    it.each(remarketing.map((p) => [p.nombre, p]))(`%s ${carrera_texto ? 'con' : 'sin'} carrera`, (_n, p) => {
      const g = generar({ tipo: 'remarketing', canal: 'whatsapp', postulante: { nombre: 'Johana Andrades', mes_interes: 'mayo', ...(carrera_texto ? { carrera_texto } : {}) }, carrera: null, valores: [], perfil: { nombre: 'Eduardo Pérez' }, plantillas, condiciones: {}, extra: { plantilla_id: p.id } });
      expect(g.faltan).toEqual([]);
      expect(g.texto).not.toMatch(/\[|\{\{|\*\*|\s[,.]|Sin especificar/);
    });
  }
});
