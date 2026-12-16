// Sincronización del catálogo desde el sitemap oficial de tupuedes.cl.
// - Detecta fichas nuevas, retiradas o modificadas (huella del contenido).
// - NUNCA escribe directo en el catálogo: deja propuestas en `cambios_propuestos`.
// - Sin credenciales de Supabase corre en modo prueba y solo genera un informe.
//
// Uso: node scripts/sync/sync-tupuedes.mjs [--limite 10]
// Variables: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (solo como secreto de GitHub Actions).
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createClient } from '@supabase/supabase-js';
import { parseFicha, diferencias, institucionDesdeUrl } from './parse-ficha.mjs';

const SITEMAP = 'https://www.tupuedes.cl/carrera-sitemap.xml';
const HUELLAS = 'data/sync/huellas-tupuedes.json';
const INFORME = 'data/sync/ultimo-informe.json';
const UA = 'AdmisionST-Sync/1.0 (+uso personal de ejecutivo de admision)';
const PAUSA_MS = 1500;

const args = process.argv.slice(2);
const limite = args.includes('--limite') ? Number(args[args.indexOf('--limite') + 1]) : Infinity;
const hoy = new Date().toISOString().slice(0, 10);
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

const sb = process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
  ? createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
  : null;

async function obtener(url) {
  const r = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!r.ok) throw new Error(`${r.status} en ${url}`);
  return r.text();
}

async function main() {
  const xml = await obtener(SITEMAP);
  const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim()).filter((u) => u.includes('/carreras/'));
  const previas = JSON.parse(await readFile(HUELLAS, 'utf8').catch(() => '{}'));
  const nuevas = {};
  const PROPUESTAS = 'data/sync/propuestas.json';
  const propuestasArchivo = JSON.parse(await readFile(PROPUESTAS, 'utf8').catch(() => '[]'));
  const informe = { fecha: new Date().toISOString(), total_sitemap: urls.length, nuevas: [], modificadas: [], retiradas: [], errores: [], propuestas: 0, modo: sb ? 'supabase' : 'github' };

  for (const url of urls.slice(0, limite)) {
    try {
      const html = await obtener(url);
      const { datos, huella } = parseFicha(html, url);
      nuevas[url] = huella;
      const antes = previas[url];
      if (antes === huella) continue;
      (antes ? informe.modificadas : informe.nuevas).push(url);
      await proponer(datos);
    } catch (e) {
      informe.errores.push({ url, error: String(e.message || e) });
      if (previas[url]) nuevas[url] = previas[url];
    }
    await dormir(PAUSA_MS);
  }

  if (limite === Infinity) {
    for (const url of Object.keys(previas)) if (!urls.includes(url)) informe.retiradas.push(url);
    for (const url of informe.retiradas) await proponerRetiro(url);
  }

  await mkdir('data/sync', { recursive: true });
  await writeFile(HUELLAS, JSON.stringify({ ...previas, ...nuevas }, null, 1));
  await writeFile(INFORME, JSON.stringify(informe, null, 1));
  if (!sb) {
    // Deja solo la última propuesta por carrera (las anteriores quedan en el historial de git).
    const ultima = new Map();
    for (const x of propuestasArchivo) ultima.set(x.clave, x);
    await writeFile(PROPUESTAS, JSON.stringify([...ultima.values()], null, 1));
  }
  console.log(`Sitemap: ${informe.total_sitemap} · nuevas: ${informe.nuevas.length} · modificadas: ${informe.modificadas.length} · retiradas: ${informe.retiradas.length} · errores: ${informe.errores.length} · propuestas: ${informe.propuestas}`);

  async function proponer(datos) {
    if (!datos.institucion || !datos.slug) return;
    const clave = `${datos.institucion}/${datos.slug}`;
    if (!sb) {
      // Modo solo GitHub: la propuesta queda en data/sync/propuestas.json y la app la muestra en Revisión.
      propuestasArchivo.push({ id: `${clave}@${hoy}`, entidad: 'carreras', clave, datos_propuestos: { ...datos, fecha_consulta: hoy, estado: 'pendiente' }, origen: 'sync:tupuedes', fuente_url: datos.fuente_url, detectado_at: new Date().toISOString() });
      informe.propuestas++;
      return;
    }
    const { data: actual } = await sb.from('carreras').select('*').eq('institucion', datos.institucion).eq('slug', datos.slug).maybeSingle();
    const cambios = diferencias(actual, datos);
    if (!Object.keys(cambios).length) return;
    // Evita duplicar una propuesta pendiente idéntica.
    const { data: pend } = await sb.from('cambios_propuestos').select('id, datos_propuestos').eq('clave', clave).eq('estado', 'pendiente');
    if (pend?.some((p) => JSON.stringify(p.datos_propuestos) === JSON.stringify({ ...cambios, fecha_consulta: hoy, estado: 'pendiente' }))) return;
    const { error } = await sb.from('cambios_propuestos').insert({
      entidad: 'carreras',
      entidad_id: actual?.id ?? null,
      clave,
      datos_propuestos: actual ? { ...cambios, fecha_consulta: hoy, estado: 'pendiente' } : { ...datos, fecha_consulta: hoy, estado: 'pendiente' },
      datos_actuales: actual ?? null,
      origen: 'sync:tupuedes',
      fuente_url: datos.fuente_url,
    });
    if (error) throw error;
    informe.propuestas++;
  }

  async function proponerRetiro(url) {
    const { institucion, slug } = institucionDesdeUrl(url) ?? {};
    if (!institucion) return;
    const clave = `${institucion}/${slug}`;
    const datos_propuestos = { activo: false, estado: 'desactualizado', notas: `Ficha ya no aparece en el sitemap oficial (${hoy}).` };
    if (!sb) {
      propuestasArchivo.push({ id: `${clave}@${hoy}`, entidad: 'carreras', clave, datos_propuestos, origen: 'sync:tupuedes', fuente_url: SITEMAP, detectado_at: new Date().toISOString() });
      informe.propuestas++;
      return;
    }
    const { data: actual } = await sb.from('carreras').select('*').eq('institucion', institucion).eq('slug', slug).maybeSingle();
    if (!actual) return;
    await sb.from('cambios_propuestos').insert({ entidad: 'carreras', entidad_id: actual.id, clave, datos_propuestos, datos_actuales: actual, origen: 'sync:tupuedes', fuente_url: SITEMAP });
    informe.propuestas++;
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
