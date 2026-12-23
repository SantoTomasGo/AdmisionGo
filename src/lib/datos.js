// Origen de datos. Por defecto, modo local (solo GitHub): catálogo desde el repositorio,
// postulantes solo en este navegador. Supabase queda como opción si algún día se configura.
import { configurado } from './supabase.js';
import * as remoto from './datos-supabase.js';
import * as local from './datos-local.js';

export const modoLocal = !configurado;
const m = configurado ? remoto : local;
import { tituloMasculino } from './formato.js';
export const { revision, postulantes, interacciones, propuestas, plantillas, perfil, documentos } = m;
// Las carreras salen con el título en masculino genérico (ver tituloMasculino).
export const catalogo = { ...m.catalogo, carreras: async (...a) => (await m.catalogo.carreras(...a)).map((c) => ({ ...c, titulo: tituloMasculino(c.titulo), grado: tituloMasculino(c.grado) })),
  carrera: async (...a) => { const c = await m.catalogo.carrera?.(...a); return c ? { ...c, titulo: tituloMasculino(c.titulo) } : c; } };
