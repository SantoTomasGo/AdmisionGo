// Busca en el catálogo online la carrera que viene escrita en el CRM.
// Si no hay una coincidencia clara devuelve null: es preferible que el ejecutivo elija
// a enviar la ficha y los valores de una carrera equivocada.
const VACIAS = new Set(['de', 'del', 'en', 'la', 'el', 'los', 'las', 'y', 'e', 'con', 'para', 'carrera', 'online', 'distancia', 'modalidad']);
export const palabrasCarrera = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/\bp\s*\/\s*c\b|\b(?:plan\s+(?:de\s+)?)?continuidad(?:\s+de\s+estudios)?\b/g, ' pc ')
  .split(/[^a-z0-9]+/).filter((x) => x && !VACIAS.has(x) && !/^\d+(o|a|er|do|ro|to)?$/.test(x)) // «1° y 2° Básico»: los números no cuentan
  .map((x) => SINONIMOS[x] || x);
// Variantes con que el CRM escribe la misma palabra (p. ej. «Parvularia 1° y 2° Básico» = «Parvularia y Básica»).
const SINONIMOS = { basico: 'basica', basicos: 'basica', basicas: 'basica', parvulario: 'parvularia', parvulos: 'parvularia' };

export const esOnline = (c) => {
  const datos = [c?.nombre, c?.titulo, ...(c?.modalidades ?? []), ...(c?.sedes ?? [])].join(' ');
  return /online|distancia|e learning|elearning/i.test(datos) && !/presencial/i.test(datos);
};

export function encontrarCarrera(carreras, nombre, conValores = new Set()) {
  const buscadas = [...new Set(palabrasCarrera(nombre))];
  if (!buscadas.length) return null;
  const grupos = new Map(); // una misma carrera puede estar en más de una institución
  for (const c of carreras.filter(esOnline)) {
    const palabras = [...new Set(palabrasCarrera(c.nombre))];
    const comunes = palabras.filter((x) => buscadas.includes(x)).length;
    // Técnico o plan de continuidad (P/C) son programas distintos: no se eligen si el CRM no lo dice.
    if (['tecnico', 'pc'].some((x) => palabras.includes(x) !== buscadas.includes(x))) continue;
    const clave = [...palabras].sort().join(' ');
    const g = grupos.get(clave) ?? { opciones: [], comunes, parecido: comunes / new Set([...palabras, ...buscadas]).size };
    g.opciones.push(c);
    grupos.set(clave, g);
  }
  const elegir = (g) => g.opciones.sort((a, b) => Number(conValores.has(b.id)) - Number(conValores.has(a.id)))[0];
  const orden = [...grupos.values()].sort((a, b) => b.parecido - a.parecido);
  const mejor = orden[0];
  if (mejor && mejor.parecido >= 0.6 && mejor.parecido !== orden[1]?.parecido) return elegir(mejor);
  // El CRM a veces trae el nombre abreviado: sirve solo si calza con una única carrera.
  const contienen = orden.filter((g) => g.comunes === buscadas.length);
  return contienen.length === 1 ? elegir(contienen[0]) : null;
}
