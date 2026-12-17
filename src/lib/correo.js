// Correo para Outlook: arma un mensaje HTML corporativo (logo oficial, ficha de la carrera, firma)
// y lo entrega como archivo .eml con "X-Unsent: 1": Outlook de escritorio lo abre como correo nuevo,
// con destinatario, asunto e imágenes listos. El ejecutivo lo revisa y presiona Enviar.

const VERDE = '#004F45';
const CALIDO = '#F26549';
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Logo oficial (SVG blanco) rasterizado tal cual a PNG para que Outlook lo muestre. No se redibuja.
export async function logoPng(base = '') {
  const svg = await fetch(`${base}logos/logo-st-horizontal.svg`).then((r) => r.text());
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const c = document.createElement('canvas');
    c.width = 400; c.height = Math.round(400 * (img.naturalHeight || 39.5) / (img.naturalWidth || 199.5));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return await new Promise((res) => c.toBlob(res, 'image/png'));
  } finally { URL.revokeObjectURL(url); }
}

// HTML del correo. logo y ficha son direcciones de imagen (cid: para el .eml, blob: para la vista previa).
export function htmlCorreo({ cuerpo, firma = '', logo, ficha, carrera, institucion }) {
  const corte = firma ? cuerpo.lastIndexOf(firma) : -1;
  const texto = corte >= 0 ? cuerpo.slice(0, corte) : cuerpo;
  const firmaFinal = corte >= 0 ? firma : '';
  const bloqueFicha = ficha
    ? `<tr><td align="center" style="padding:8px 32px 24px"><img src="${ficha}" width="360" alt="${esc(carrera ?? 'Ficha de la carrera')}" style="display:block;width:360px;max-width:100%;height:auto;border:0;border-radius:8px"></td></tr>`
    : '';
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(carrera ?? 'Admisión Santo Tomás')}</title></head>
<body style="margin:0;padding:0;background:#F1F4F2">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#F1F4F2" style="background:#F1F4F2"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:100%;background:#FFFFFF;border-collapse:collapse">
<tr><td bgcolor="${VERDE}" style="background:${VERDE};padding:22px 32px;border-bottom:4px solid ${CALIDO}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
<td>${logo ? `<img src="${logo}" width="180" alt="Santo Tomás" style="display:block;width:180px;height:auto;border:0">` : '<span style="font-family:Arial,sans-serif;font-size:16pt;color:#FFFFFF;font-weight:bold">Santo Tomás</span>'}</td>
<td align="right" style="font-family:Arial,sans-serif;font-size:9pt;color:#CFE7E1;text-transform:uppercase;letter-spacing:1px">Admisión 2027${institucion ? `<br>${esc(institucion)}` : ''}</td>
</tr></table></td></tr>
<tr><td style="padding:28px 32px 8px;font-family:Arial,sans-serif;font-size:11pt;line-height:1.55;color:#222222">${texto}</td></tr>
${bloqueFicha}
${firmaFinal ? `<tr><td style="padding:0 32px 26px;font-family:Arial,sans-serif">${firmaFinal}</td></tr>` : ''}
<tr><td bgcolor="#F6F8F7" style="background:#F6F8F7;padding:14px 32px;border-top:1px solid #DCE6DD;font-family:Arial,sans-serif;font-size:8.5pt;line-height:1.5;color:#5C666F">Santo Tomás · Admisión. Si tienes dudas, responde este correo y te ayudo personalmente.</td></tr>
</table></td></tr></table></body></html>`;
}

// La ficha va en JPEG dentro del correo: pesa ~6 veces menos que el PNG y se ve igual.
export async function aJpeg(blob, calidad = 0.86) {
  const bmp = await createImageBitmap(blob);
  const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
  const g = c.getContext('2d'); g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0);
  return new Promise((res) => c.toBlob(res, 'image/jpeg', calidad));
}

// ---------- Archivo .eml ----------
const b64Texto = (t) => { const b = new TextEncoder().encode(t); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); };
const lineas = (b64) => b64.replace(/(.{76})/g, '$1\r\n');
const cabecera = (t) => (/^[\x20-\x7e]*$/.test(t) ? t : `=?UTF-8?B?${b64Texto(t)}?=`);
async function b64Blob(blob) {
  const b = new Uint8Array(await blob.arrayBuffer());
  let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
}

export async function armarEml({ para, asunto, texto, cuerpo, firma, carrera, institucion, logoBlob, fichaBlob, adjuntos = [] }) {
  const html = htmlCorreo({ cuerpo, firma, carrera, institucion, logo: logoBlob ? 'cid:logo@admision-st' : null, ficha: fichaBlob ? 'cid:ficha@admision-st' : null });
  const r = Math.random().toString(36).slice(2);
  const [mix, alt, rel] = [`mix-${r}`, `alt-${r}`, `rel-${r}`];
  const partes = [
    'X-Unsent: 1',
    ...(para ? [`To: ${para}`] : []),
    `Subject: ${cabecera(asunto || 'Admisión Santo Tomás')}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/mixed; boundary="${mix}"`,
    '',
    `--${mix}`,
    `Content-Type: multipart/alternative; boundary="${alt}"`,
    '',
    `--${alt}`,
    'Content-Type: text/plain; charset="utf-8"',
    'Content-Transfer-Encoding: base64',
    '',
    lineas(b64Texto(texto || '')),
    `--${alt}`,
    `Content-Type: multipart/related; boundary="${rel}"; type="text/html"`,
    '',
    `--${rel}`,
    'Content-Type: text/html; charset="utf-8"',
    'Content-Transfer-Encoding: base64',
    '',
    lineas(b64Texto(html)),
  ];
  for (const [blob, id, base] of [[logoBlob, 'logo@admision-st', 'santo-tomas'], [fichaBlob, 'ficha@admision-st', 'ficha-carrera']]) {
    if (!blob) continue;
    const tipo = blob.type || 'image/png';
    const nombre = `${base}.${tipo === 'image/jpeg' ? 'jpg' : 'png'}`;
    partes.push(`--${rel}`, `Content-Type: ${tipo}; name="${nombre}"`, 'Content-Transfer-Encoding: base64', `Content-ID: <${id}>`, `Content-Disposition: inline; filename="${nombre}"`, '', lineas(await b64Blob(blob)));
  }
  partes.push(`--${rel}--`, `--${alt}--`);
  // Adjuntos (malla curricular en PDF).
  for (const a of adjuntos) {
    if (!a?.blob) continue;
    const n = cabecera(a.nombre);
    partes.push(`--${mix}`, `Content-Type: ${a.blob.type || 'application/pdf'}; name="${n}"`, 'Content-Transfer-Encoding: base64', `Content-Disposition: attachment; filename="${n}"`, '', lineas(await b64Blob(a.blob)));
  }
  partes.push(`--${mix}--`, '');
  return partes.join('\r\n');
}

export const nombreEml = (asunto) => `${String(asunto || 'Correo Admision').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w ,.-]+/g, '').trim().slice(0, 70) || 'Correo Admision'}.eml`;

// Abre el correo: con la extensión, se guarda y se abre directo en Outlook; sin ella, se descarga el .eml
// (al hacer clic en la descarga se abre en Outlook).
export async function abrirEnOutlook(eml, nombre) {
  const datos = b64Texto(eml);
  if (document.documentElement.dataset.admisionExt) {
    const id = Math.random().toString(36).slice(2);
    const r = await new Promise((ok) => {
      const t = setTimeout(() => { removeEventListener('message', fn); ok(null); }, 20000);
      function fn(e) {
        if (e.source !== window || e.data?.fuente !== 'admision-st-ext' || e.data.id !== id) return;
        clearTimeout(t); removeEventListener('message', fn); ok(e.data);
      }
      addEventListener('message', fn);
      window.postMessage({ fuente: 'admision-st', tipo: 'correo', id, nombre, datos }, '*');
    });
    if (r?.ok) return r;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([eml], { type: 'message/rfc822' }));
  a.download = nombre;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  return { ok: true, abierto: false, motivo: 'Correo descargado: haz clic en la descarga y se abre en Outlook listo para enviar.' };
}
