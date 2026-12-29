// La Guía de Admisión se lee desde la perspectiva del cliente (Eduardo, 29-12-2026): lo que sale ahí se pega
// tal cual al postulante. Por eso se quitan las fuentes (MÍMIR, «oficial», correos internos), las notas para el
// ejecutivo y las secciones internas. La procedencia sigue guardada en docs/guia-admision-sede-online-2027.md.
const FUERA_SECCION = /Respuestas cortas|Autoevaluaci|Fuentes/i;
const FUERA_LINEA = [
  /^>\s*\*\*Cómo leer/i, /^Para ejecutivos/i, /^>\s*Ojo/i, /^Fuente:/i, /^Manual Online/i, /^\*\*MÍMIR/i, /^\*\*Oficial/i,
  /MÍMIR \(cotizador/i, /^- Antes \(correo interno/i, /Comunicado interno/i,
];
const CAMBIOS = [
  [/según la capacitación DAE recogida en MÍMIR,\s*/gi, ''],
  [/,?\s*según las guías de modalidad\s*/gi, ' '],
  [/,?\s*según la DAE\s*/gi, ' '],
  [/\s*\((?:[^()]*MÍMIR[^()]*|oficial[^()]*|secundari[oa][^()]*|correo de Admisión[^()]*)\)/gi, ''],
  [/^### (\d+\.\d+) BECODE · beneficios internos de referencia/, '### $1 Becas y descuentos internos'],
  [/^Matriz de Gestión Académica.*$/, 'Según tus estudios previos puedes solicitar convalidación, homologación o RAP (reconocimiento de aprendizajes previos). Cada solicitud la evalúa la carrera.'],
  [/^Valores \*\*sin descuento\*\* de MÍMIR.*$/, 'Valores 2027 sin descuento. Requisitos, campo laboral y certificaciones según la ficha de cada carrera.'],
  [/: confirma si la carrera online del postulante es[^.]*\./, '.'],
  [/el postulante/gi, 'el estudiante'],
  [/ · Ojo: /g, ' · Importante: '],
  [/\s*\(ficha oficial\)/gi, ''],
  [/\s*y se rigen por el \*\*Manual BECODE\*\* del año/gi, ''],
  [/\s*según la guía 2026/gi, ''],
  [/\(la guía indica /gi, '('],
  [/\bMÍMIR\b/g, ''],
  [/ {2,}/g, ' '],
  [/\s+([.,;])/g, '$1'],
];

export function guiaParaCliente(md, { oferta = '' } = {}) {
  const out = [];
  let fuera = false;
  for (const l0 of md.split(/\r?\n/)) {
    if (l0.startsWith('## ')) fuera = FUERA_SECCION.test(l0);
    if (fuera) continue;
    if (FUERA_LINEA.some((re) => re.test(l0))) continue;
    let l = l0;
    for (const [re, r] of CAMBIOS) l = l.replace(re, r);
    out.push(l.replace(/\s+$/, ''));
    if (oferta && /^### \d+\.\d+ Descuentos de campaña/.test(l0)) out.push(`- ${oferta}`);
  }
  return out.join('\n');
}
