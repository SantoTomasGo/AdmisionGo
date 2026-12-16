// Carga inicial de datos institucionales y plantillas base en Supabase.
// - Inserta solo lo que no existe (nunca pisa registros existentes).
// - Todo entra como 'pendiente' hasta revisión humana.
// Uso: SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/cargar-semilla.mjs
import { readFile } from 'node:fs/promises';
import { createClient } from '@supabase/supabase-js';

const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('Faltan SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}
const sb = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const leer = async (p) => JSON.parse(await readFile(p, 'utf8'));
const ok = (r, ctx) => { if (r.error) throw new Error(`${ctx}: ${r.error.message}`); return r.data; };

async function main() {
  // Fuentes
  const fuentes = await leer('data/fuentes.json');
  const existentes = ok(await sb.from('fuentes').select('id, nombre'), 'fuentes');
  const idFuente = {};
  for (const f of fuentes) {
    let fila = existentes.find((e) => e.nombre === f.nombre);
    if (!fila) fila = ok(await sb.from('fuentes').insert({ nombre: f.nombre, url: f.url, tipo: f.tipo, oficial: f.oficial, notas: f.notas ?? null }).select().single(), 'insert fuente');
    idFuente[f.clave] = fila.id;
  }

  // Índice de carreras (nombres provisionales, estado pendiente)
  const indice = await leer('data/catalogo/indice-carreras-tupuedes.json');
  const ya = ok(await sb.from('carreras').select('institucion, slug'), 'carreras');
  const set = new Set(ya.map((c) => `${c.institucion}/${c.slug}`));
  const nuevas = indice.carreras.filter((c) => !set.has(`${c.institucion}/${c.slug}`)).map((c) => ({
    institucion: c.institucion, slug: c.slug, nombre: c.nombre_provisional, modalidades: c.modalidad_inferida,
    ficha_url: c.ficha_url, fuente_url: indice._procedencia.url, fuente_id: idFuente.tupuedes,
    fecha_consulta: indice._procedencia.fecha_consulta, estado: 'pendiente',
    notas: `Nombre provisional derivado de la URL. Tipo inferido: ${c.tipo_programa_inferido}. Pendiente de lectura de ficha.`,
  }));
  if (nuevas.length) ok(await sb.from('carreras').insert(nuevas), 'insert carreras');
  console.log(`Carreras nuevas: ${nuevas.length}`);

  // Fichas ya leídas: entran como propuesta a la cola de revisión
  const fichas = await leer('data/catalogo/fichas-revisadas.json');
  for (const f of fichas.carreras) {
    const actual = ok(await sb.from('carreras').select('*').eq('institucion', f.institucion).eq('slug', f.slug).maybeSingle(), 'ficha');
    ok(await sb.from('cambios_propuestos').insert({
      entidad: 'carreras', entidad_id: actual?.id ?? null, clave: `${f.institucion}/${f.slug}`,
      datos_propuestos: { ...f, fuente_id: idFuente.tupuedes }, datos_actuales: actual, origen: 'carga_inicial', fuente_url: f.fuente_url,
    }), 'propuesta ficha');
  }

  // Biblioteca
  const con = await leer('data/conocimiento/admision-2027.json');
  const titulos = new Set(ok(await sb.from('conocimiento').select('titulo'), 'conocimiento').map((x) => x.titulo));
  const arts = con.articulos.filter((a) => !titulos.has(a.titulo)).map((a) => ({
    ...a, fuente_url: con._procedencia.url, fecha_consulta: con._procedencia.fecha_consulta, estado: 'pendiente',
  }));
  if (arts.length) ok(await sb.from('conocimiento').insert(arts), 'insert conocimiento');
  console.log(`Artículos nuevos: ${arts.length}`);

  // Plantillas base (owner null)
  const pl = await leer('data/plantillas.json');
  const base = ok(await sb.from('plantillas').select('canal, nombre').is('owner', null), 'plantillas');
  const bset = new Set(base.map((p) => `${p.canal}/${p.nombre}`));
  const nuevasP = pl.plantillas.filter((p) => !bset.has(`${p.canal}/${p.nombre}`)).map((p) => ({ ...p, owner: null }));
  if (nuevasP.length) ok(await sb.from('plantillas').insert(nuevasP), 'insert plantillas');
  console.log(`Plantillas base nuevas: ${nuevasP.length}`);
}

main().catch((e) => { console.error(e.message); process.exit(1); });
