// Descuento en la guía de estudio (25-12-2026): aplica el % al arancel de cada carrera. «Sugerido» = campaña
// vigente del correo de Admisión si la carrera está en la lista; se puede cambiar en el menú de arriba.
const CAMP = __CAMP__;
const clave = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/[–-]\s*plan (de )?continuidad( de estudios)?/g, ' pc').replace(/plan (de )?continuidad( de estudios)?/g, ' pc')
  .replace(/\s*\/\s*p\s*\/?\s*c\b|\bp\s*\/\s*c\b/g, ' pc').replace(/[^a-z0-9]+/g, ' ').trim();
const LISTA = new Set(CAMP.carreras.map(clave));
const hoyISO = new Date().toLocaleDateString('sv-SE');
const tramo = CAMP.tramos.find((t) => hoyISO >= t.desde && hoyISO <= t.hasta) || null;
const pesosCL = (n) => '$' + Math.round(n).toLocaleString('es-CL');
const selDesc = document.getElementById('desc');
const filasValores = [...document.querySelectorAll('li')].filter((li) => /Valores 2027/.test(li.textContent)).map((li) => {
  let h = li.parentElement; while (h && h.tagName !== 'H3') h = h.previousElementSibling;
  const t = li.textContent; const num = (re) => Number((t.match(re)?.[1] || '').replace(/\./g, '')) || 0;
  const nombre = (h?.textContent || '').replace(/^\d+(\.\d+)*\.?\s+/, '');
  return { li, nombre, mat: num(/matrícula \$([\d.]+)/), ar: num(/arancel anual \$([\d.]+)/), cu: num(/(\d+) cuotas/) || 11 };
}).filter((x) => x.ar);
function aplicarDescuento() {
  const v = selDesc.value;
  for (const f of filasValores) {
    const sug = tramo && LISTA.has(clave(f.nombre)) ? tramo.porcentaje : 0;
    const pct = v === 'auto' ? sug : Number(v);
    const ar = f.ar * (1 - pct / 100);
    f.li.innerHTML = pct
      ? `<b>Valores 2027 con ${pct}% de descuento${v === 'auto' ? ' (campaña vigente)' : ''}:</b> matrícula ${pesosCL(f.mat)} · arancel anual ${pesosCL(ar)} <s>${pesosCL(f.ar)}</s> · ${f.cu} cuotas de ${pesosCL(ar / f.cu)}.`
      : `<b>Valores 2027 sin descuento${v === 'auto' ? ' (no está en la campaña vigente)' : ''}:</b> matrícula ${pesosCL(f.mat)} · arancel anual ${pesosCL(f.ar)} · ${f.cu} cuotas de ${pesosCL(f.ar / f.cu)}.`;
  }
}
selDesc.options[0].textContent = tramo ? `Descuento sugerido (campaña ${tramo.porcentaje}%)` : 'Descuento sugerido (sin campaña hoy)';
selDesc.onchange = aplicarDescuento;
aplicarDescuento();
