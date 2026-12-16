import { describe, it, expect } from 'vitest';
import { parseFicha, diferencias, institucionDesdeUrl } from '../scripts/sync/parse-ficha.mjs';

// HTML sintético: valida la lógica del extractor. La estructura real de tupuedes.cl
// se valida en la primera ejecución del workflow de sincronización (las propuestas
// pasan por revisión humana, así que un error de lectura no altera datos verificados).
const html = `<html><body><main><h1>Ingeniería Civil Industrial</h1>
<div><span>Duración</span><span>11 semestres</span></div>
<div><span>Título</span><span>Ingeniero/a Civil Industrial</span></div>
<div><span>Jornada</span><span>Diurna</span></div>
<a href="/web/wp-content/uploads/UST_Ingenieria-Civil-Industrial_st.pdf">Descarga malla</a>
</main></body></html>`;

describe('parseFicha', () => {
  it('extrae campos básicos y la institución desde la URL', () => {
    const { datos, huella } = parseFicha(html, 'https://www.tupuedes.cl/carreras/universidad-santo-tomas/ingenieria-civil-industrial/');
    expect(datos.institucion).toBe('UST');
    expect(datos.slug).toBe('ingenieria-civil-industrial');
    expect(datos.nombre).toBe('Ingeniería Civil Industrial');
    expect(datos.duracion_semestres).toBe(11);
    expect(datos.titulo).toBe('Ingeniero/a Civil Industrial');
    expect(datos.jornadas).toEqual(['Diurna']);
    expect(datos.malla_url).toMatch(/_st\.pdf$/);
    expect(huella).toHaveLength(64);
  });
  it('nunca propone borrar datos con campos vacíos', () => {
    expect(diferencias({ titulo: 'A', sedes: ['X'] }, { titulo: null, sedes: [] })).toEqual({});
    expect(diferencias({ titulo: 'A' }, { titulo: 'B' })).toEqual({ titulo: 'B' });
  });
  it('mapea rutas de institución', () => {
    expect(institucionDesdeUrl('https://www.tupuedes.cl/carreras/centro-de-formacion-tecnica/topografia/').institucion).toBe('CFT');
  });
});
