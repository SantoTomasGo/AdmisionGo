// Sube en uno el último número de versión (2.13.54 -> 2.13.55).
// Uso: node scripts/subir-version.mjs web   (package.json y package-lock.json)
//      node scripts/subir-version.mjs ext   (extension/manifest.json y public/ext/version.json)
import { readFile, writeFile } from 'node:fs/promises';

const mas1 = (v) => { const p = v.split('.').map(Number); p[2] += 1; return p.join('.'); };
const que = process.argv[2];

async function cambiarJson(ruta, fn) {
  const txt = await readFile(ruta, 'utf8');
  const fin = txt.includes('\r\n') ? '\r\n' : '\n';
  const j = JSON.parse(txt);
  fn(j);
  await writeFile(ruta, JSON.stringify(j, null, 2).replace(/\n/g, fin) + fin);
}

if (que === 'web') {
  const { version } = JSON.parse(await readFile('package.json', 'utf8'));
  const nueva = mas1(version);
  await cambiarJson('package.json', (j) => { j.version = nueva; });
  await cambiarJson('package-lock.json', (j) => { j.version = nueva; if (j.packages?.['']) j.packages[''].version = nueva; });
  console.log(`Web: ${version} -> ${nueva}`);
} else if (que === 'ext') {
  const txt = await readFile('extension/manifest.json', 'utf8');
  const { version } = JSON.parse(txt);
  const nueva = mas1(version);
  // Se reemplaza el texto para no cambiar el formato del manifest.
  await writeFile('extension/manifest.json', txt.split(version).join(nueva));
  await writeFile('public/ext/version.json', JSON.stringify({ version: nueva }) + '\n');
  console.log(`Extension: ${version} -> ${nueva}`);
} else {
  console.error('Indica web o ext.');
  process.exit(1);
}
