// Copiar el correo de tres formas (Eduardo, 29-12-2026):
//  · con formato: el HTML igual a la vista previa (tabla, negritas, banner), para Outlook y Outlook web;
//  · como imagen: un PNG de la vista previa, para pegarlo en el correo;
//  · como texto: texto limpio sin asteriscos, y una versión simple con las imágenes para quien pegue HTML.

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function blobADataUrl(blob) {
  return new Promise((ok, mal) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = mal; r.readAsDataURL(blob); });
}

// Reemplaza cada <img src="blob:…|http…"> por su data URL, para que la imagen viaje dentro del portapapeles.
export async function imagenesEnLinea(html) {
  const srcs = [...new Set([...String(html).matchAll(/<img[^>]+src="([^"]+)"/gi)].map((m) => m[1]).filter((s) => !s.startsWith('data:')))];
  let out = String(html);
  for (const s of srcs) {
    try { const d = await blobADataUrl(await (await fetch(s)).blob()); out = out.split(`"${s}"`).join(`"${d}"`); } catch { /* deja la original */ }
  }
  return out;
}

// Texto sin marcas de WhatsApp: *negrita*, _cursiva_, ~tachado~ quedan como texto normal.
export function textoLimpio(t) {
  return String(t ?? '').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\*([^*\n]+)\*/g, '$1').replace(/(^|\s)_([^_\n]+)_(?=\s|$|[.,;:!?])/g, '$1$2').replace(/~([^~\n]+)~/g, '$1').replace(/\n{3,}/g, '\n\n').trim();
}

// Texto → HTML con formato real: negritas, listas y filas «• Dato: valor» como tabla de dos columnas.
export function textoAHtmlRico(t) {
  const neg = (s) => s.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\*([^*\n]+)\*/g, '<b>$1</b>').replace(/(^|\s)_([^_\n]+)_(?=\s|$|[.,;:!?])/g, '$1<i>$2</i>');
  const td = 'font-family:Arial,sans-serif;font-size:10.5pt;color:#222;padding:5px 10px;border-bottom:1px solid #DCE6DD';
  const html = String(t ?? '').split(/\n{2,}/).map((b) => {
    const ls = b.split('\n').filter((l) => l.trim());
    if (ls.length && ls.every((l) => /^\s*[•\-–]\s+[^:]{2,40}:\s+\S/.test(l))) {
      return `<table cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;border:1px solid #DCE6DD;margin:0 0 12px;min-width:420px">${ls.map((l) => { const [, a, v] = l.match(/^\s*[•\-–]\s+([^:]+):\s+(.*)$/); return `<tr><td style="${td};color:#5C666F">${neg(esc(a))}</td><td style="${td};font-weight:bold">${neg(esc(v))}</td></tr>`; }).join('')}</table>`;
    }
    if (ls.length && ls.every((l) => /^\s*>\s?/.test(l))) return `<div style="margin:6px 0 16px;padding:14px 18px;border:2px solid #008272;border-radius:10px;background:#EEF7F5;text-align:center;color:#00362F">${ls.map((l) => neg(esc(l.replace(/^\s*>\s?/, '')))).join('<br>')}</div>`;
    if (ls.length && ls.every((l) => /^\s*[•\-–]\s+/.test(l))) return `<ul style="margin:0 0 12px 18px;padding:0">${ls.map((l) => `<li style="margin:0 0 3px">${neg(esc(l.replace(/^\s*[•\-–]\s+/, '')))}</li>`).join('')}</ul>`;
    return `<p style="margin:0 0 10px">${ls.map((l) => neg(esc(l))).join('<br>')}</p>`;
  }).join('');
  return `<div style="font-family:Arial,sans-serif;font-size:10.5pt;color:#222;line-height:1.45">${html}</div>`;
}

// Versión simple para «Copiar como texto»: párrafos sin colores ni tablas, con las imágenes arriba/abajo.
export function htmlSimple(texto, imagenes = []) {
  const p = textoLimpio(texto).split(/\n{2,}/).map((b) => `<p style="margin:0 0 10px">${esc(b).replace(/\n/g, '<br>')}</p>`).join('');
  const im = (u) => `<p style="margin:0 0 10px"><img src="${u}" style="max-width:600px;height:auto;border:0" alt=""></p>`;
  const [arriba, ...abajo] = imagenes.filter(Boolean);
  return `<div style="font-family:Calibri,Arial,sans-serif;font-size:11pt;color:#222">${arriba ? im(arriba) : ''}${p}${abajo.map(im).join('')}</div>`;
}

// PNG de un HTML completo (la vista previa del correo). Usa SVG foreignObject: las imágenes deben ir en línea.
export async function htmlAPng(html, ancho = 700) {
  const limpio = (await imagenesEnLinea(html)).replace(/<script[\s\S]*?<\/script>/gi, '');
  const cuerpo = (limpio.match(/<body[^>]*>([\s\S]*)<\/body>/i)?.[1] ?? limpio);
  const estilos = [...limpio.matchAll(/<style[^>]*>[\s\S]*?<\/style>/gi)].map((m) => m[0]).join('');
  // Mide el alto real en un iframe oculto.
  const fr = document.createElement('iframe');
  fr.style.cssText = `position:fixed;left:-10000px;top:0;width:${ancho}px;height:10px;border:0`;
  document.body.appendChild(fr);
  fr.contentDocument.open(); fr.contentDocument.write(limpio); fr.contentDocument.close();
  await new Promise((r) => setTimeout(r, 300));
  const alto = Math.min(Math.max(fr.contentDocument.documentElement.scrollHeight, 200), 8000);
  fr.remove();
  const xhtml = new XMLSerializer().serializeToString(Object.assign(document.createElement('div'), { innerHTML: `${estilos}${cuerpo}` }));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${ancho}" height="${alto}"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml" style="background:#fff;width:${ancho}px">${xhtml}</div></foreignObject></svg>`;
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await img.decode();
  const k = 2; const c = document.createElement('canvas'); c.width = ancho * k; c.height = alto * k;
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.scale(k, k); x.drawImage(img, 0, 0);
  return new Promise((ok) => c.toBlob(ok, 'image/png'));
}

// Outlook instalado aplana la transparencia de los PNG a blanco: el logo blanco quedaba como un cuadro blanco.
// Para copiar, el logo se dibuja sobre el mismo verde de la banda.
export async function fondoOpaco(blob, color = '#004F45') {
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = mal; i.src = url; });
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
    const x = c.getContext('2d'); x.fillStyle = color; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0);
    return c.toDataURL('image/png');
  } finally { URL.revokeObjectURL(url); }
}

// Outlook (Word) ignora el color y la letra puestos en la celda: se copian a un <span> alrededor del texto.
function aHex(c) {
  const v = String(c || '').trim();
  if (/^#[0-9a-f]{3,6}$/i.test(v)) return v;
  const m = v.match(/rgba?\((\d+)\D+(\d+)\D+(\d+)/i);
  return m ? `#${[m[1], m[2], m[3]].map((x) => Number(x).toString(16).padStart(2, '0')).join('')}` : '';
}

export function paraOutlook(html) {
  // Outlook no hereda el color ni la letra del recuadro (29-12-2026: texto negro sobre verde). Cada texto recibe en
  // su propio <span> los valores que hereda de sus contenedores, buscando hacia arriba.
  const doc = new DOMParser().parseFromString(String(html), 'text/html');
  const props = ['color', 'font-family', 'font-size', 'font-weight', 'letter-spacing', 'line-height'];
  const caminar = doc.createTreeWalker(doc.body, 4);
  const textos = [];
  while (caminar.nextNode()) if (caminar.currentNode.textContent.trim()) textos.push(caminar.currentNode);
  for (const n of textos) {
    const st = {};
    for (let el = n.parentElement; el && el !== doc.body; el = el.parentElement) {
      for (const p of props) if (!st[p] && el.style?.getPropertyValue(p)) st[p] = el.style.getPropertyValue(p);
      if (!st.color && el.getAttribute('color')) st.color = el.getAttribute('color');
    }
    const lista = Object.entries(st);
    if (!lista.length) continue;
    const sp = doc.createElement('span');
    sp.setAttribute('style', lista.map(([p, v]) => `${p}:${v}${p === 'color' ? ' !important' : ''}`).join(';'));
    n.replaceWith(sp);
    // Además una etiqueta <font color> (Outlook de escritorio la respeta aunque ignore el estilo).
    const hex = aHex(st.color);
    if (hex) { const fo = doc.createElement('font'); fo.setAttribute('color', hex); fo.appendChild(n); sp.appendChild(fo); } else sp.appendChild(n);
  }
  return doc.body.innerHTML;
}
