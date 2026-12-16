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

// Estructura observada en la ficha real (Analista Programador online, 16-12-2026)
const htmlOnline = `<html><body><main><p>Instituto Profesional</p><p>Área de Informática</p><h1>Analista Programador – Carrera Online</h1>
<div>Duración</div><div>11 Bimestres</div><div>Modalidad</div><div>Online</div><div>Título</div><div>Técnico de Nivel Superior Analista Programador</div>
<a href="http://www.tupuedes.cl/web/wp-content/uploads/sites/28/2026/06/Perfil-de-Egreso-Analista-Programador.pdf">Ver perfil de egreso</a>
<a href="https://www.tupuedes.cl/web/wp-content/uploads/sites/28/2024/09/IP_Analista-Programador_online_st.pdf">Descargar Malla Curricular</a></main></body></html>`;

describe('parseFicha online', () => {
  it('lee bimestres, modalidad, área, título, malla y perfil', () => {
    const { datos } = parseFicha(htmlOnline, 'https://www.tupuedes.cl/carreras/instituto-profesional/analista-programador-carrera-online/');
    expect(datos.institucion).toBe('IP');
    expect(datos.duracion_bimestres).toBe(11);
    expect(datos.modalidades).toEqual(['Online']);
    expect(datos.area).toBe('Área de Informática');
    expect(datos.titulo).toBe('Técnico de Nivel Superior Analista Programador');
    expect(datos.malla_url).toMatch(/IP_Analista-Programador_online_st\.pdf$/);
    expect(datos.perfil_egreso_url).toMatch(/Perfil-de-Egreso/);
  });
});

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
