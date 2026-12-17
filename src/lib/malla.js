// Malla curricular oficial (PDF de tupuedes.cl copiado sin cambios en public/mallas por GitHub Actions).
let indice = null;
async function cargarIndice(base = '') {
  if (!indice) indice = fetch(`${base}mallas/indice.json`, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : { mallas: {} })).catch(() => ({ mallas: {} }));
  return indice;
}
export async function infoMalla(carrera, base = '') {
  if (!carrera?.id) return null;
  return (await cargarIndice(base)).mallas?.[carrera.id] ?? null;
}
// Devuelve { blob, nombre, fuente_url } o null si la carrera aún no tiene malla copiada.
export async function cargarMalla(carrera, base = '') {
  const m = await infoMalla(carrera, base);
  if (!m) return null;
  const r = await fetch(`${base}${m.archivo}`);
  if (!r.ok) return null;
  const blob = await r.blob();
  return { blob: blob.type === 'application/pdf' ? blob : new Blob([blob], { type: 'application/pdf' }), nombre: `Malla ${carrera.nombre}.pdf`, fuente_url: m.fuente_url };
}
