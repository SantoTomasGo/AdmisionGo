// Normalización y validación de RUT chileno (módulo 11).
export function limpiarRut(rut) {
  return String(rut ?? '').replace(/[^0-9kK]/g, '').toUpperCase();
}

export function dv(cuerpo) {
  let suma = 0;
  let mul = 2;
  for (let i = cuerpo.length - 1; i >= 0; i--) {
    suma += Number(cuerpo[i]) * mul;
    mul = mul === 7 ? 2 : mul + 1;
  }
  const r = 11 - (suma % 11);
  return r === 11 ? '0' : r === 10 ? 'K' : String(r);
}

export function validarRut(rut) {
  const l = limpiarRut(rut);
  if (l.length < 2) return false;
  const cuerpo = l.slice(0, -1);
  if (!/^\d{6,8}$/.test(cuerpo)) return false;
  return dv(cuerpo) === l.slice(-1);
}

// Formato canónico guardado en la base: 12345678-K
export function normalizarRut(rut) {
  const l = limpiarRut(rut);
  if (!l) return null;
  return `${l.slice(0, -1)}-${l.slice(-1)}`;
}

export function formatearRut(rut) {
  const n = normalizarRut(rut);
  if (!n) return '';
  const [c, d] = n.split('-');
  return `${c.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}-${d}`;
}
