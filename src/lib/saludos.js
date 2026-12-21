// Reglas para no repetir el encabezado de saludo dentro de una ventana de 24 horas.
const SALUDO_INICIAL = /^\s*(?:hola\b|buenos? d[ií]as\b|buenas? tardes\b|buenas? noches\b|saludos\b)/i;

export function tieneSaludoInicial(texto) {
  return SALUDO_INICIAL.test(String(texto ?? ''));
}

export function quitarSaludoInicial(texto) {
  const original = String(texto ?? '').trim();
  const lineas = original.split('\n');
  if (!lineas.length || !SALUDO_INICIAL.test(lineas[0])) return original;
  let desde = 1;
  while (desde < lineas.length && !lineas[desde].trim()) desde += 1;
  return lineas.slice(desde).join('\n').trim();
}

export function dentroDeUltimas24Horas(fecha, ahora = Date.now()) {
  const tiempo = Date.parse(fecha ?? '');
  return Number.isFinite(tiempo) && tiempo <= ahora && ahora - tiempo < 24 * 60 * 60 * 1000;
}
