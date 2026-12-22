// Empaqueta la extensión: copia la lógica compartida desde src/lib (una sola fuente
// de verdad para plantillas, RUT y formatos) y genera dist-ext/extension.zip.
import { cp, mkdir, rm, readFile, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';

await rm('dist-ext', { recursive: true, force: true });
await mkdir('dist-ext/extension', { recursive: true });
await cp('extension', 'dist-ext/extension', { recursive: true });
for (const f of ['rut.js', 'formato.js', 'plantillas.js', 'propuesta.js', 'mensajes.js', 'ficha.js', 'contexto.js', 'nombres.js']) await cp(`src/lib/${f}`, `dist-ext/extension/lib/${f}`);
// Descuentos (dato secundario de MÍMIR): el JSON se incrusta en un módulo para la extensión.
{
  const src = await readFile('src/lib/descuentos.js', 'utf8');
  const json = await readFile('data/catalogo/descuentos-mimir-2027.json', 'utf8');
  await writeFile('dist-ext/extension/lib/descuentos.js', src.replace(/^import d from .*$/m, `const d = ${json.trim()};`));
}
try {
  execFileSync('zip', ['-qr', '../extension.zip', '.'], { cwd: 'dist-ext/extension' });
} catch (e) {
  // Windows no suele traer el ejecutable `zip`; Compress-Archive produce el
  // mismo archivo que necesita el instalador y mantiene el build portable.
  execFileSync('powershell.exe', ['-NoProfile', '-Command',
    "Compress-Archive -Path 'dist-ext/extension/*' -DestinationPath 'dist-ext/extension.zip' -Force"], { stdio: 'inherit' });
}
// Para la actualización centralizada: la plataforma publica el .zip y su versión en /ext.
const { version } = JSON.parse(await readFile('extension/manifest.json', 'utf8'));
await writeFile('dist-ext/version.json', JSON.stringify({ version }));
if (process.argv.includes('--pages')) {
  await mkdir('dist/ext', { recursive: true });
  await cp('dist-ext/extension.zip', 'dist/ext/extension.zip');
  await cp('dist-ext/version.json', 'dist/ext/version.json');
  // Versión de la web publicada: la lee PUBLICAR_ADMISIONGO.bat para confirmar que Pages terminó.
  const web = JSON.parse(await readFile('package.json', 'utf8')).version;
  await writeFile('dist/version-web.json', JSON.stringify({ version: web }));
}
console.log(`dist-ext/extension.zip listo (versión ${version})`);
