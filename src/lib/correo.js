// Correo para Outlook: arma un mensaje HTML corporativo (logo oficial, ficha de la carrera, firma)
// y lo entrega como archivo .eml con "X-Unsent: 1": Outlook de escritorio lo abre como correo nuevo,
// con destinatario, asunto e imágenes listos. El ejecutivo lo revisa y presiona Enviar.

const VERDE = '#004F45';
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
// Correo con membrete formal Santo Tomás: banda institucional con el logo oficial, fecha y referencia,
// cuerpo, firma y, como material secundario, una miniatura de la ficha (nunca como lámina principal).
export function htmlCorreo({ cuerpo, firma = '', logo, ficha, carrera, institucion, malla = false, banners = [] }) {
  const corte = firma ? cuerpo.lastIndexOf(firma) : -1;
  const texto = corte >= 0 ? cuerpo.slice(0, corte) : cuerpo;
  const firmaFinal = firma || '';
  const fecha = new Date().toLocaleDateString('es-CL', { day: 'numeric', month: 'long', year: 'numeric' });
  const F = 'font-family:Arial,Helvetica,sans-serif';
  const fichaVisual = ficha
    ? `<tr><td style="padding:18px 40px 4px"><div style="${F};font-size:8pt;letter-spacing:1px;text-transform:uppercase;color:${VERDE};font-weight:bold;margin-bottom:8px">Conoce la carrera</div><img src="${ficha}" width="560" alt="${esc(`Imagen de ${carrera ?? 'la carrera'}`)}" style="display:block;width:560px;max-width:100%;height:auto;border:1px solid #DCE6DD"></td></tr>`
    : '';
  const material = malla
    ? `<tr><td style="padding:0 40px 28px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F5F8F6;border-left:4px solid #008272"><tr><td style="padding:12px 16px;${F};font-size:9pt;line-height:1.5;color:#4A555E"><b style="color:${VERDE}">Documento adjunto</b><br>Malla curricular oficial de la carrera.</td></tr></table></td></tr>`
    : '';
  const bannersVisual = banners.filter(Boolean).map((src, i) => `<tr><td style="padding:${i ? '8px' : '18px'} 40px 0"><img src="${src}" width="560" alt="Material informativo ${i + 1}" style="display:block;width:560px;max-width:100%;height:auto;border:0"></td></tr>`).join('');
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(carrera ?? 'Admisión Santo Tomás')}</title></head>
<body style="margin:0;padding:0;background:#F3F6F4">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#F3F6F4" style="background:#F3F6F4"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="640" cellpadding="0" cellspacing="0" border="0" style="width:640px;max-width:100%;background:#FFFFFF;border-collapse:collapse;border:1px solid #DCE3DE">
<tr><td bgcolor="#FFFFFF" style="background:#FFFFFF;padding:20px 40px;border-top:6px solid ${VERDE};border-bottom:1px solid #DCE6DD">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
<td>${logo ? `<img src="${logo}" width="150" alt="Santo Tomás" style="display:block;width:150px;height:auto;border:0">` : `<span style="${F};font-size:15pt;color:${VERDE};font-weight:bold">Santo Tomás</span>`}</td>
<td align="right" style="${F};font-size:8.5pt;line-height:1.4;color:#6B757D;letter-spacing:.5px">ADMISIÓN 2027${institucion ? `<br>${esc(institucion)}` : ''}</td>
</tr></table></td></tr>
<tr><td style="padding:22px 40px 0;${F};font-size:9pt;color:#6B757D" align="right">${esc(fecha)}</td></tr>
${carrera ? `<tr><td style="padding:6px 40px 0;${F};font-size:9pt;color:#6B757D"><b style="color:#00362F">Ref.:</b> ${esc(carrera)}${institucion ? ` · ${esc(institucion)}` : ''}</td></tr>` : ''}
${fichaVisual}
<tr><td style="padding:18px 40px 8px;${F};font-size:10.5pt;line-height:1.6;color:#222222">${texto}</td></tr>
${bannersVisual}
${firmaFinal ? `<tr><td style="padding:4px 40px 24px;${F}"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-left:3px solid ${VERDE};padding-left:12px">${firmaFinal}</td></tr></table></td></tr>` : ''}
${material}
<tr><td bgcolor="#F5F7F6" style="background:#F5F7F6;padding:14px 40px;border-top:1px solid #DCE6DD;${F};font-size:8pt;line-height:1.5;color:#6B757D">Santo Tomás · Admisión 2027. Este correo fue enviado por tu ejecutivo de admisión; responde directamente para continuar tu proceso.</td></tr>
</table></td></tr></table></body></html>`;
}

// La ficha va en JPEG dentro del correo: pesa ~6 veces menos que el PNG y se ve igual.
export async function aJpeg(blob, calidad = 0.86) {
  const bmp = await createImageBitmap(blob);
  const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
  const g = c.getContext('2d'); g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0);
  return new Promise((res) => c.toBlob(res, 'image/jpeg', calidad));
}

// Banner horizontal para correo: reutiliza la ficha de WhatsApp, pero evita
// insertar la lámina vertical completa dentro de Outlook.
export async function aEmailHero(blob, calidad = 0.86) {
  const bmp = await createImageBitmap(blob);
  const alto = Math.min(bmp.height, Math.round(bmp.width * 0.48));
  const c = document.createElement('canvas'); c.width = bmp.width; c.height = alto;
  c.getContext('2d').drawImage(bmp, 0, 0, bmp.width, alto, 0, 0, bmp.width, alto);
  return new Promise((res) => c.toBlob(res, 'image/jpeg', calidad));
}

// ---------- Archivo .eml ----------
const b64Texto = (t) => { const b = new TextEncoder().encode(t); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); };
const lineas = (b64) => b64.replace(/(.{76})/g, '$1\r\n');
const cabecera = (t) => (/^[\x20-\x7e]*$/.test(t) ? t : `=?UTF-8?B?${b64Texto(t)}?=`);
function prepararImagenesHtml(html) {
  const imagenes = [];
  let n = 0;
  const resultado = String(html ?? '').replace(/src=["'](data:(image\/[^;]+);base64,([^"']+))["']/gi, (_todo, _data, tipo, contenido) => {
    const id = `firma-${n++}@admision-st`;
    imagenes.push({ id, tipo, contenido });
    return `src="cid:${id}"`;
  });
  return { html: resultado, imagenes };
}
async function b64Blob(blob) {
  const b = new Uint8Array(await blob.arrayBuffer());
  let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
}

export async function armarEml({ para, asunto, texto, cuerpo, firma, carrera, institucion, logoBlob, fichaBlob, bannerBlobs = [], adjuntos = [] }) {
  const bannerCids = bannerBlobs.map((_blob, i) => `banner-${i + 1}@admision-st`);
  // La ficha se genera con nombre, carrera, valores y gÃ©nero. Debe quedar
  // referenciada en el HTML con el mismo CID del archivo adjunto.
  const contenido = prepararImagenesHtml(htmlCorreo({
    cuerpo,
    firma,
    carrera,
    institucion,
    malla: adjuntos.length > 0,
    logo: logoBlob ? 'cid:logo@admision-st' : null,
    ficha: fichaBlob ? 'cid:ficha@admision-st' : null,
    banners: bannerCids.map((id) => `cid:${id}`),
  }));
  const html = contenido.html;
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
  for (const [blob, id, base] of [[logoBlob, 'logo@admision-st', 'santo-tomas'], [fichaBlob, 'ficha@admision-st', 'ficha-carrera'], ...bannerBlobs.map((blob, i) => [blob, bannerCids[i], `banner-${i + 1}`])]) {
    if (!blob) continue;
    const tipo = blob.type || 'image/png';
    const nombre = `${base}.${tipo === 'image/jpeg' ? 'jpg' : 'png'}`;
    partes.push(`--${rel}`, `Content-Type: ${tipo}; name="${nombre}"`, 'Content-Transfer-Encoding: base64', `Content-ID: <${id}>`, `Content-Disposition: inline; filename="${nombre}"`, '', lineas(await b64Blob(blob)));
  }
  for (const imagen of contenido.imagenes) {
    const blob = await (await fetch(`data:${imagen.tipo};base64,${imagen.contenido}`)).blob();
    const extension = imagen.tipo.split('/')[1] || 'png';
    const nombre = `firma-${imagen.id.split('-')[1].split('@')[0]}.${extension}`;
    partes.push(`--${rel}`, `Content-Type: ${imagen.tipo}; name="${nombre}"`, 'Content-Transfer-Encoding: base64', `Content-ID: <${imagen.id}>`, `Content-Disposition: inline; filename="${nombre}"`, '', lineas(await b64Blob(blob)));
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
