// Origen de datos. Por defecto, modo local (solo GitHub): catálogo desde el repositorio,
// postulantes solo en este navegador. Supabase queda como opción si algún día se configura.
import { configurado } from './supabase.js';
import * as remoto from './datos-supabase.js';
import * as local from './datos-local.js';

export const modoLocal = !configurado;
const m = configurado ? remoto : local;
export const { catalogo, revision, postulantes, interacciones, propuestas, plantillas, perfil, documentos } = m;
