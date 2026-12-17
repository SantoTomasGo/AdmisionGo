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
  `Un prompt por carrera (${lista.length} en total). Cada uno pide a ChatGPT **una sola imagen vertical lista para enviar por WhatsApp**, con 3 láminas apiladas (portada, tu carrera y llamado a la acción), textos grandes para leer en el teléfono y máxima calidad.\n\n**Cómo usarlo:** copia el bloque completo, pégalo en ChatGPT, descarga la imagen y adjúntala en el chat de WhatsApp del postulante. La imagen se guarda y se reutiliza con todos los interesados en esa carrera.`,
  ``,
  `- Datos tomados de las fichas oficiales de tupuedes.cl (consulta ${fecha}). No incluyen precios, becas ni descuentos.`,
  `- ChatGPT no dibuja el logo (no se debe inventar): arriba queda una banda verde lisa.`,
  `- Revisa siempre que ChatGPT haya escrito bien el texto antes de publicar.`,
  `- También puedes copiar cada prompt desde la plataforma: Carreras → elige la carrera → **Copiar prompt de imagen**.`,
  ``,
  `## Índice`,
  ...lista.map((c, i) => { const d = datosLamina(c); return `${i + 1}. ${d.nombre} – ${c.institucion}${d.online ? ' (Online)' : ''}${d.continuidad ? ' – Continuidad' : ''}`; }),
  ``,
  ...lista.flatMap((c, i) => { const d = datosLamina(c); return [`## ${i + 1}. ${d.nombre} – ${INSTITUCIONES[c.institucion]}${d.online ? ' · Online' : ''}${d.continuidad ? ' · Continuidad de estudios' : ''}`, ``, c.ficha_url ? `Ficha oficial: ${c.ficha_url}` : '', ``, '```text', promptImagen(c), '```', ``]; }),
].join('\n');
writeFileSync(new URL('../docs/prompts-imagenes-carreras.md', import.meta.url), out);
console.log(`docs/prompts-imagenes-carreras.md: ${lista.length} prompts`);
