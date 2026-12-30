// Reglas para no repetir el encabezado de saludo dentro de una ventana de 24 horas.
const SALUDO_INICIAL = /^\s*(?:hola\b|estimad[oa]s?\b|querid[oa]s?\b|buenos? d[ií]as\b|buenas? tardes\b|buenas? noches\b|saludos\b)/i;

export function tieneSaludoInicial(texto) {
  return SALUDO_INICIAL.test(String(texto ?? ''));
}

export function quitarSaludoInicial(texto) {
  const original = String(texto ?? '').trim();
  const lineas = original.split('\n');
  if (!lineas.length || !SALUDO_INICIAL.test(lineas[0])) return original;
  // "Hola Ana, ¿pudiste revisar…?": el mensaje va en la misma línea; se quita solo el saludo.
  const resto = lineas[0].match(/^[^,\n]*,\s*(.+)$/)?.[1] ?? '';
  const esPresentacion = /\bsoy\b/i.test(lineas[0].split(',')[0]) || /^(?:soy|te saluda|mi nombre)\b/i.test(resto);
  if (resto.split(/\s+/).length > 3 && !esPresentacion) {
    lineas[0] = resto.replace(/\p{L}/u, (c) => c.toUpperCase());
    return lineas.join('\n').trim();
  }
  let desde = 1;
  while (desde < lineas.length && !lineas[desde].trim()) desde += 1;
  // Nunca dejar el mensaje vacío: si todo era una línea, se conserva.
  return lineas.slice(desde).join('\n').trim() || original;
}

export function dentroDeUltimas24Horas(fecha, ahora = Date.now()) {
  const tiempo = Date.parse(fecha ?? '');
  return Number.isFinite(tiempo) && tiempo <= ahora && ahora - tiempo < 24 * 60 * 60 * 1000;
}

// Saludo y presentación por separado (Eduardo, 29-12-2026): «Hola Ana 👋» y «Soy Eduardo Pérez, de Santo Tomás»
// se quitan o se ponen cada uno por su cuenta.
const PRESENTA = /(?:^|\s)(?:soy|te saluda|mi nombre es)\s+[^\n.!?]*?(?:santo tom[aá]s\*?|admisi[oó]n\*?)[^\n.!?]*[.!]?/i;

export function tienePresentacion(texto) {
  return PRESENTA.test(String(texto ?? '').split('\n').slice(0, 4).join('\n'));
}

// Quita solo el saludo. Si en la misma línea venía la presentación, la deja.
export function quitarSaludo(texto) {
  const original = String(texto ?? '').trim();
  const lineas = original.split('\n');
  if (!lineas.length || !SALUDO_INICIAL.test(lineas[0])) return original;
  const m = lineas[0].match(PRESENTA);
  if (m) {
    lineas[0] = lineas[0].slice(lineas[0].indexOf(m[0])).trim();
    return lineas.join('\n').trim();
  }
  return quitarSaludoInicial(original);
}

// Quita la frase de presentación de las primeras líneas.
export function quitarPresentacion(texto) {
  const lineas = String(texto ?? '').split('\n');
  for (let i = 0; i < Math.min(4, lineas.length); i += 1) {
    if (PRESENTA.test(lineas[i])) {
      lineas[i] = lineas[i].replace(PRESENTA, '').replace(/\s{2,}/g, ' ').trim();
      break;
    }
  }
  return lineas.join('\n').replace(/^\n+/, '').replace(/\n{3,}/g, '\n\n').trim();
}

// Agrega la presentación: en la línea del saludo («Hola Ana 👋 Soy…») o, si el saludo termina en «:», en su propio
// párrafo; si no hay saludo, al comienzo.
export function ponerPresentacion(texto, frase) {
  const t = String(texto ?? '').trim();
  if (!frase || tienePresentacion(t)) return t;
  const lineas = t.split('\n');
  if (SALUDO_INICIAL.test(lineas[0])) {
    if (/:\s*$/.test(lineas[0]) || lineas[0].split(/\s+/).length > 6) { lineas.splice(1, 0, '', frase); return lineas.join('\n').replace(/\n{3,}/g, '\n\n'); }
    lineas[0] = `${lineas[0].trim()} ${frase}`;
    return lineas.join('\n');
  }
  return `${frase}\n\n${t}`;
}
