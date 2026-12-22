// Lectura de un lead de CRM STOL a partir del texto visible (panel, selección o copia al portapapeles).
// Script clásico: se carga antes de crm.js y también lo usan las pruebas (tests/lead-crm.test.js).
(() => {
  'use strict';
  const phoneRe = /(?<!\d)(?:\+?56[\s-]?)?9[\s-]?\d{4}[\s-]?\d{4}(?!\d)/;
  const emailRe = /[\w.+-]+@[\w-]+\.[\w.-]+/;
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const ESTADO = /^(Nuevo|Contactado|En Proceso|Reasignación Histórica|No interesado|Matriculado|Finalizado)$/i;
  const clean = (value) => String(value ?? '').replace(/\s+/g, ' ').trim();
  const simple = (value) => clean(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  // Acepta "Etiqueta" con el valor en la línea siguiente y también "Etiqueta: valor".
  function valorDe(lines, label) {
    const buscada = simple(label);
    for (let i = 0; i < lines.length; i++) {
      const linea = simple(lines[i]);
      if (linea === buscada || linea === `${buscada}:`) return lines[i + 1] ?? '';
      if (linea.startsWith(`${buscada}:`)) return clean(lines[i].slice(lines[i].indexOf(':') + 1));
    }
    return '';
  }

  const pareceNombre = (linea) => /^[\p{L}'’.-]+(?: [\p{L}'’.-]+){1,6}$/u.test(linea) && !ESTADO.test(linea)
    && !/\b(carrera|inter[eé]s|fuente|fecha|estado|tel[eé]fono|correo|email|inicio|leads?|reportes?|men[uú]|gesti[oó]n|historial|detalle|datos|contacto|buscar|cerrar|editar|guardar|mapear|enviar|crm)\b/iu.test(linea);

  function buscarNombre(lines) {
    for (const etiqueta of ['Nombre completo', 'Nombre']) {
      const valor = valorDe(lines, etiqueta);
      if (pareceNombre(valor)) return valor;
    }
    if (pareceNombre(lines[0] ?? '')) return lines[0];
    // Con "seleccionar todo" se copia también el menú: el nombre es el más cercano sobre el contacto.
    const contacto = lines.findIndex((l) => phoneRe.test(l) || emailRe.test(l));
    for (let i = contacto - 1; i >= 0; i--) if (pareceNombre(lines[i])) return lines[i];
    return '';
  }

  function leer(raw, nameHint = '') {
    const lines = String(raw || '').split(/\r?\n/).map(clean).filter(Boolean);
    const text = lines.join('\n');
    const nombre = clean(nameHint) || buscarNombre(lines);
    const email = clean(text.match(emailRe)?.[0]);
    const telefono = clean(text.match(phoneRe)?.[0]).replace(/[\s-]/g, '');
    if (!nombre || (!telefono && !email)) return null;
    const fecha = text.match(/Fecha de creación original:\s*(\d{1,2})[-/](\d{1,2})[-/](\d{4})/i);
    return {
      nombre, telefono, email,
      carrera: valorDe(lines, 'Carrera de Interés'),
      mes_interes: fecha ? MESES[Number(fecha[2]) - 1] ?? '' : '',
      anio_interes: fecha ? fecha[3] : '',
      estado: lines.find((l) => ESTADO.test(l)) ?? '',
      fuente: clean(text.match(/Fuente:\s*([^\n]+)/i)?.[1]),
      detalleVisible: text.slice(0, 30000),
    };
  }

  // Copiar un teléfono suelto no debe mapear nada: se exigen dos señales propias del panel.
  const esPanel = (raw) => [/Carrera de Inter[eé]s/i, /Fuente:/i, /Fecha de creación original/i].filter((re) => re.test(String(raw ?? ''))).length >= 2;

  // Fecha para el input datetime-local del agendamiento: mañana a las 09:00 (hora local).
  function fechaManana(ahora = new Date(), hora = '09:00') {
    const d = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() + 1);
    const dos = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}T${hora}`;
  }
  // Mismo número aunque uno venga con +56 o espacios.
  const mismoTelefono = (a, b) => { const x = String(a ?? '').replace(/\D/g, '').slice(-9); return x.length === 9 && x === String(b ?? '').replace(/\D/g, '').slice(-9); };

  globalThis.AdmisionGoLead = { leer, esPanel, fechaManana, mismoTelefono };
})();
