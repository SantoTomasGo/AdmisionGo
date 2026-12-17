// Datos exactos (los mismos de la plataforma) para componer la pieza de WhatsApp de cada carrera.
// Uso: node scripts/fichas-imagen.mjs [salida.json]  → lista de fichas, primero las online.
import { readFileSync, writeFileSync } from 'node:fs';
import { datosLamina, ordenarParaPrompts } from '../src/lib/promptImagen.js';
import { pesos } from '../src/lib/formato.js';

const leer = (p) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'));
const indice = leer('data/catalogo/indice-carreras-tupuedes.json');
const online = leer('data/catalogo/sede-online-2027-mimir.json');
const sync = leer('data/sync/propuestas.json');

const carreras = indice.carreras.map((c) => ({ id: `${c.institucion}/${c.slug}`, institucion: c.institucion, nombre: c.nombre_provisional, modalidades: c.modalidad_inferida ?? [], jornadas: [] }));
for (const x of sync) {
  const c = carreras.find((k) => k.id === x.clave); if (!c) continue;
  const d = x.datos_propuestos;
  for (const k of ['nombre', 'titulo', 'duracion_semestres', 'duracion_bimestres']) if (d[k] != null && d[k] !== '') c[k] = d[k];
  for (const k of ['modalidades', 'jornadas']) if (d[k]?.length) c[k] = d[k].filter((v) => !/selecciona/i.test(v));
}
for (const p of online.programas) {
  const c = carreras.find((x) => x.institucion === p.institucion && x.id.endsWith(`/${p.slug_tupuedes}`));
  if (c) c.valor = p.valor_2027;
}
// Condición Sede Online 2027 informada por la fuente secundaria (ver _procedencia.nota del JSON online).
const INICIO_ONLINE = '15 de marzo de 2027';

const fichas = ordenarParaPrompts(carreras).map((c, i) => {
  const d = datosLamina(c);
  const v = c.valor;
  const datos = [['Duración', d.duracion], ['Modalidad', d.modalidad], ['Jornada', d.jornada], v && d.online && ['Inicio de clases', INICIO_ONLINE]].filter((x) => x && x[1]);
  const valores = v ? [['Matrícula', pesos(v.matricula)], ['Arancel anual', pesos(v.arancel_anual)], [`${v.cuotas} cuotas de`, `${pesos(Math.round(v.arancel_anual / v.cuotas))}*`]] : [];
  return {
    n: i + 1, id: c.id, archivo: `${String(i + 1).padStart(2, '0')} ${d.nombre} - ${c.institucion}${d.online ? ' Online' : ''}${d.continuidad ? ' Continuidad' : ''}.png`,
    nombre: d.nombre, institucion: d.institucion, etiqueta: d.etiqueta, titulo: d.titulo ?? d.nombre, datos, valores,
    titulo_valores: v ? `VALORES ${v.anio} · SIN DESCUENTO` : null,
    nota: v ? `*Valor aproximado. Valores ${v.anio} sin descuento, referenciales de la Sede Online, sujetos a confirmación. Pregúntame por los descuentos y beneficios vigentes para tu caso.` : null,
  };
});
writeFileSync(process.argv[2] ?? 'fichas-imagen.json', JSON.stringify(fichas, null, 1));
console.log(fichas.length, 'fichas;', fichas.filter((f) => f.valores.length).length, 'con valores');
