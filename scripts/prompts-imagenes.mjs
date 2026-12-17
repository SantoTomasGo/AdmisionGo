// Genera docs/prompts-imagenes-carreras.md: un prompt de imagen (4 láminas) por carrera,
// listo para pegar en ChatGPT. Usa los mismos datos del catálogo que la plataforma.
// Uso: node scripts/prompts-imagenes.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { promptImagen, datosLamina, ordenarParaPrompts } from '../src/lib/promptImagen.js';
import { INSTITUCIONES } from '../src/lib/formato.js';

const leer = (p) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'));
const indice = leer('data/catalogo/indice-carreras-tupuedes.json');
const online = leer('data/catalogo/sede-online-2027-mimir.json');
const sync = leer('data/sync/propuestas.json');

const carreras = indice.carreras.map((c) => ({ id: `${c.institucion}/${c.slug}`, institucion: c.institucion, nombre: c.nombre_provisional, modalidades: c.modalidad_inferida ?? [], jornadas: [], ficha_url: c.ficha_url }));
for (const p of online.programas) {
  const c = carreras.find((x) => x.institucion === p.institucion && x.id.endsWith(`/${p.slug_tupuedes}`));
  if (c) Object.assign(c, { nombre: p.nombre, titulo: p.titulo, duracion_bimestres: p.duracion_bimestres, modalidades: ['Online'], continuidad_estudios: p.continuidad_estudios });
}
for (const x of sync) {
  const c = carreras.find((k) => k.id === x.clave);
  if (!c) continue;
  const d = x.datos_propuestos;
  for (const k of ['nombre', 'titulo', 'duracion_semestres', 'duracion_bimestres']) if (d[k] != null && d[k] !== '') c[k] = d[k];
  for (const k of ['modalidades', 'jornadas']) if (d[k]?.length) c[k] = d[k].filter((v) => !/selecciona/i.test(v));
}

const lista = ordenarParaPrompts(carreras);
const fecha = indice._procedencia.fecha_consulta;
const out = [
  `# Prompts de imágenes por carrera – Santo Tomás`,
  ``,
  `Un prompt por carrera (${lista.length} en total). Cada carrera tiene dos prompts de **imagen base** (hombre y mujer, según el trato del postulante): solo una fotografía vertical, sin texto ni logos.\n\nLa ficha que se envía al postulante (logo oficial, título, duración, fechas y valores vigentes) la arma la plataforma sobre esa base al momento de enviar, y se pega en WhatsApp antes del mensaje. Si cambian los valores, la base sigue sirviendo.`,
  ``,
  `- Nunca se dibuja ni se recrea un logo: la plataforma usa el archivo oficial.`,
  `- Guarda cada base como public/imagenes/base/<INST>/<slug>.jpg y la versión mujer como <slug>-mujer.jpg (rutas indicadas en cada prompt), JPG de 1024×1536.`,
  `- También puedes copiar cada prompt desde la plataforma: Carreras → elige la carrera → **Copiar prompt de imagen**.`,
  ``,
  `## Índice`,
  ...lista.map((c, i) => { const d = datosLamina(c); return `${i + 1}. ${d.nombre} – ${c.institucion}${d.online ? ' (Online)' : ''}${d.continuidad ? ' – Continuidad' : ''}`; }),
  ``,
  ...lista.flatMap((c, i) => { const d = datosLamina(c); return [`## ${i + 1}. ${d.nombre} – ${INSTITUCIONES[c.institucion]}${d.online ? ' · Online' : ''}${d.continuidad ? ' · Continuidad de estudios' : ''}`, ``, `Base hombre: public/imagenes/base/${c.id}.jpg`, ``, '```text', promptImagen(c), '```', ``, `Base mujer: public/imagenes/base/${c.id}-mujer.jpg`, ``, '```text', promptImagen(c, { mujer: true }), '```', ``]; }),
].join('\n');
writeFileSync(new URL('../docs/prompts-imagenes-carreras.md', import.meta.url), out);
console.log(`docs/prompts-imagenes-carreras.md: ${lista.length} prompts`);
