// Copia las mallas curriculares oficiales (PDF de tupuedes.cl) a public/mallas/<INST>/<slug>.pdf
// para adjuntarlas a los correos y a WhatsApp desde la plataforma (mismo origen, sin CORS).
// Los PDF no se modifican. Solo se baja de nuevo si el archivo cambió en el origen.
// Uso: node scripts/sync/mallas.mjs [--limite 10]
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const UA = 'AdmisionST-Sync/1.0 (+uso personal de ejecutivo de admision)';
const INDICE = 'public/mallas/indice.json';
const args = process.argv.slice(2);
const limite = args.includes('--limite') ? Number(args[args.indexOf('--limite') + 1]) : Infinity;
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

const propuestas = JSON.parse(await readFile('data/sync/propuestas.json', 'utf8'));
const previo = JSON.parse(await readFile(INDICE, 'utf8').catch(() => '{"mallas":{}}'));
const indice = { _procedencia: { fuente: 'tupuedes.cl (mallas oficiales en PDF)', estado: 'oficial', actualizado: new Date().toISOString() }, mallas: { ...previo.mallas } };
let n = 0, nuevas = 0, errores = 0;
for (const x of propuestas) {
  const url = x.datos_propuestos?.malla_url;
  if (!url || n >= limite) continue;
  n++;
  const [inst, slug] = x.clave.split('/');
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA } });
    if (!r.ok) throw new Error(`${r.status}`);
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.subarray(0, 4).toString() !== '%PDF') throw new Error('no es PDF');
    const sha = createHash('sha256').update(buf).digest('hex');
    if (previo.mallas[x.clave]?.sha256 !== sha) {
      await mkdir(`public/mallas/${inst}`, { recursive: true });
      await writeFile(`public/mallas/${inst}/${slug}.pdf`, buf);
      nuevas++;
    }
    indice.mallas[x.clave] = { archivo: `mallas/${inst}/${slug}.pdf`, nombre: decodeURIComponent(url.split('/').pop()), fuente_url: url, sha256: sha, bytes: buf.length, fecha_consulta: new Date().toISOString().slice(0, 10) };
  } catch (e) { errores++; console.error(x.clave, e.message); }
  await dormir(800);
}
await mkdir('public/mallas', { recursive: true });
await writeFile(INDICE, JSON.stringify(indice, null, 1));
console.log(`Mallas revisadas: ${n}, nuevas o cambiadas: ${nuevas}, errores: ${errores}`);
