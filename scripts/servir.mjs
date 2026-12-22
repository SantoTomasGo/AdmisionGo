// Servidor local mínimo para ver una compilación ya hecha (sin Vite ni Rolldown).
// Uso: node scripts/servir.mjs <carpeta> [puerto]
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';

const raiz = path.resolve(process.argv[2] || 'dist');
const puerto = Number(process.argv[3] || 5173);
const tipos = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.pdf': 'application/pdf', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.zip': 'application/zip', '.txt': 'text/plain; charset=utf-8' };

http.createServer(async (req, res) => {
  try {
    let ruta = path.join(raiz, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (!ruta.startsWith(raiz)) { res.writeHead(403).end(); return; }
    if ((await stat(ruta).catch(() => null))?.isDirectory()) ruta = path.join(ruta, 'index.html');
    const datos = await readFile(ruta);
    res.writeHead(200, { 'Content-Type': tipos[path.extname(ruta).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' }).end(datos);
  } catch {
    res.writeHead(404).end('No encontrado');
  }
}).listen(puerto, '127.0.0.1', () => console.log(`Vista previa en http://localhost:${puerto}/#/atender  (cierra esta ventana para terminar)`));
