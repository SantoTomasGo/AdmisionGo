// Empaqueta la extensión: copia la lógica compartida desde src/lib (una sola fuente
// de verdad para plantillas, RUT y formatos) y genera dist-ext/extension.zip.
import { cp, mkdir, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';

await rm('dist-ext', { recursive: true, force: true });
await mkdir('dist-ext/extension', { recursive: true });
await cp('extension', 'dist-ext/extension', { recursive: true });
for (const f of ['rut.js', 'formato.js', 'plantillas.js', 'propuesta.js', 'mensajes.js']) await cp(`src/lib/${f}`, `dist-ext/extension/lib/${f}`);
execFileSync('zip', ['-qr', '../extension.zip', '.'], { cwd: 'dist-ext/extension' });
console.log('dist-ext/extension.zip listo');
