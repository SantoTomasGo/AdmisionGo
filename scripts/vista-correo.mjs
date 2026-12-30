// Vista previa real de un mensaje antes de publicar (skill «revisar-antes-de-publicar», 30-12-2026).
// Arma el correo o WhatsApp con el mismo código de la plataforma (generar + htmlCorreo) y un cliente de prueba,
// y lo deja como página HTML para mirarlo en el navegador tal como lo verá el cliente.
//
// Uso: node scripts/vista-correo.mjs --plantilla "Masivo Jeannette" [--canal outlook|whatsapp] [--carrera "Nombre"]
//        [--sin-carrera] [--promo] [--malla] [--nombre "Camila Rojas"] [--ejecutivo "Nombre"]
// Deja los archivos en %TEMP%\admisiongo-vista\ y escribe la ruta. Para verlos:
//   node scripts/servir.mjs "%TEMP%\admisiongo-vista" 8765   →  http://127.0.0.1:8765/
// Las imágenes de https://santotomasgo.github.io/AdmisionGo/ se reemplazan por las de public/ (así se ve lo nuevo
// aunque todavía no esté publicado). No usa datos reales de postulantes.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const val = (k, d = '') => { const i = args.indexOf(`--${k}`); return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : d; };
const tiene = (k) => args.includes(`--${k}`);
const opciones = {
  plantilla: val('plantilla'),
  canal: val('canal', 'outlook'),
  carrera: tiene('sin-carrera') ? '' : val('carrera', 'Ingeniería en Administración de Empresas'),
  promo: tiene('promo'),
  malla: tiene('malla'),
  nombre: val('nombre', 'Camila Rojas'),
  ejecutivo: val('ejecutivo', 'Ejecutivo de Prueba'),
};
if (!opciones.plantilla) { console.error('Falta --plantilla "Nombre de la plantilla"'); process.exit(1); }

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const salida = path.join(os.tmpdir(), 'admisiongo-vista');
mkdirSync(salida, { recursive: true });

// Entrada temporal dentro de src/ (para que resuelva los imports igual que la plataforma).
const entrada = path.join(raiz, 'src', '__vista-correo.mjs');
const bundle = path.join(salida, 'vista.mjs');
writeFileSync(entrada, `
import { generar, invitaCorreo, ponerLineaAdjunto } from './lib/mensajes.js';
import { textoAHtmlRico } from './lib/copiarCorreo.js';
import { htmlCorreo } from './lib/correo.js';
import { descuentoCampana } from './lib/campana.js';
import plantillasJson from '../data/plantillas.json';
const o = JSON.parse(process.env.VISTA_OPCIONES);
const lista = (Array.isArray(plantillasJson) ? plantillasJson : plantillasJson.plantillas).map((p) => ({ id: 't:' + p.canal + '/' + p.nombre, ...p }));
const tpl = lista.find((p) => p.canal === o.canal && p.nombre === o.plantilla);
if (!tpl) { console.error('No hay plantilla «' + o.plantilla + '» para ' + o.canal + '. Disponibles: ' + lista.filter((p) => p.canal === o.canal).map((p) => p.nombre).join(', ')); process.exit(2); }
const carrera = o.carrera ? { nombre: o.carrera, institucion: 'IP' } : null;
const campana = o.promo && carrera ? descuentoCampana(carrera.nombre) : null;
const perfil = { nombre: o.ejecutivo, cargo: 'Ejecutivo de Admisión Santo Tomás Sede OnLine', telefono: '+56900000000', whatsapp: '+56900000000' };
const g = generar({ tipo: tpl.categoria || 'remarketing', canal: o.canal, postulante: { nombre: o.nombre, telefono: '+56927690949' }, carrera, valores: [], perfil, plantillas: lista, condiciones: { ...(campana ? { campana } : {}), campanaBeca: carrera ? descuentoCampana(carrera.nombre) : descuentoCampana('') }, extra: { plantilla_id: tpl.id } });
// Igual que Atender: con malla, el correo lleva la invitación a escribir antes del botón (o de la firma).
if (o.malla && o.canal === 'outlook') {
  const linea = invitaCorreo(carrera?.nombre || '');
  g.texto = ponerLineaAdjunto(g.texto, linea, g.firmaTexto);
  if (!g.html.includes('Escríbeme y te cuento todo')) {
    const p = textoAHtmlRico(linea).replace(/^<div[^>]*>/, '').replace(/<.div>$/, '');
    const ib0 = g.html.search(/bot[oó]n de WhatsApp/);
    const ib = ib0 >= 0 ? g.html.lastIndexOf('<p', ib0) : -1;
    const i = ib >= 0 ? ib : g.firma ? g.html.lastIndexOf(g.firma) : -1;
    g.html = i >= 0 ? g.html.slice(0, i) + p + g.html.slice(i) : g.html + p;
  }
}
const html = o.canal === 'outlook'
  ? htmlCorreo({ cuerpo: g.html, firma: g.firma, centrado: Boolean(tpl.centrado), malla: o.malla, carrera: carrera?.nombre, whatsapp: { telefono: perfil.whatsapp, texto: g.wspCliente || '' } })
  : null;
process.stdout.write(JSON.stringify({ asunto: g.asunto, texto: g.texto, wspCliente: g.wspCliente || '', html, promo: Boolean(campana) }));
`);
try {
  const esbuild = process.platform === 'win32' ? 'npx.cmd' : 'npx';
  execFileSync(esbuild, ['--yes', 'esbuild@0.24.0', 'src/__vista-correo.mjs', '--bundle', '--platform=node', '--format=esm', '--loader:.md=text', `--outfile="${bundle}"`, '--log-level=error'], { stdio: 'inherit', cwd: raiz, shell: process.platform === 'win32' });
} finally {
  try { (await import('node:fs')).unlinkSync(entrada); } catch { /* ya no está */ }
}
const r = JSON.parse(execFileSync(process.execPath, [bundle], { env: { ...process.env, VISTA_OPCIONES: JSON.stringify(opciones) } }).toString());

// Imágenes publicadas → las de public/ (data URL).
const tipos = { '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
const local = (h) => String(h || '').replace(/https:\/\/santotomasgo\.github\.io\/AdmisionGo\/([^"')\s]+)/g, (url, rel) => {
  const f = path.join(raiz, 'public', rel);
  return existsSync(f) ? `data:${tipos[path.extname(f).toLowerCase()] || 'application/octet-stream'};base64,${readFileSync(f).toString('base64')}` : url;
});
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const nombreArchivo = `${opciones.canal}-${opciones.plantilla}${opciones.carrera ? '' : '-sin-carrera'}${opciones.promo ? '-promo' : ''}`.normalize('NFD').replace(/[^\w-]+/g, '-').toLowerCase() + '.html';
const pagina = r.html
  ? local(r.html).replace('<body', `<body data-asunto="${esc(r.asunto || '')}"`)
  : `<!doctype html><meta charset="utf-8"><body style="background:#EFEAE2;font-family:Segoe UI,Arial,sans-serif;padding:30px"><div style="max-width:520px;margin:auto;background:#D9FDD3;border-radius:10px;padding:12px 14px;white-space:pre-wrap;font-size:15px;line-height:1.4">${esc(r.texto).replace(/\*([^*\n]+)\*/g, '<b>$1</b>')}</div></body>`;
writeFileSync(path.join(salida, nombreArchivo), pagina);
writeFileSync(path.join(salida, 'index.html'), pagina);
console.log(`Asunto: ${r.asunto || '(sin asunto)'}\nPromoción incluida: ${r.promo ? 'sí' : 'no'}\n--- Texto ---\n${r.texto}\n${r.wspCliente ? `--- Mensaje del botón de WhatsApp ---\n${r.wspCliente}\n` : ''}--- Vista ---\n${path.join(salida, nombreArchivo)}\nServir: node scripts/servir.mjs "${salida}" 8765  →  http://127.0.0.1:8765/`);
