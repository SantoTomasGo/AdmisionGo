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

// HTML del correo (estándar de correo profesional: tabla de 640 px, estilos en línea, texto real y no imagen).
// Estructura: banda verde con el logo oficial · banner de la carrera · mensaje · adjunto · firma · pie.
// logo y banner son direcciones de imagen (cid: en el .eml, blob: en la vista previa).
// Diseños de correo (23-12-2026), independientes del estilo de la ficha de WhatsApp.
// 23-12-2026: + Elegante, Tarjeta, Boletín y Académico (pedido de Eduardo: más alternativas).
export const ESTILOS_CORREO = [['clasico', 'Clásico'], ['destacado', 'Destacado'], ['carta', 'Carta personal'], ['minimal', 'Minimal'],
  ['elegante', 'Elegante'], ['tarjeta', 'Tarjeta'], ['boletin', 'Boletín'], ['academico', 'Académico']];
export const ESTILO_CORREO_DEFECTO = 'clasico';

// Botón «Escríbeme por WhatsApp» (Eduardo, 30-12-2026): abre el chat con el ejecutivo que envía el correo, con un
// mensaje ya escrito que tiene relación con este correo. Es un enlace para el cliente (no el envío de la extensión).
export const URL_BOTON_WSP = 'https://santotomasgo.github.io/AdmisionGo/iconos/boton-whatsapp.png';
let botonCache = null;
// Imagen del botón como data URL, para incrustarla en el correo (desde la misma web o la copia local).
export async function imagenBotonWhatsapp() {
  if (botonCache) return botonCache;
  for (const u of [typeof document !== 'undefined' ? new URL('iconos/boton-whatsapp.png', document.baseURI).href : '', URL_BOTON_WSP].filter(Boolean)) {
    try { const r = await fetch(u); if (r.ok) { const b = await r.blob(); botonCache = await new Promise((ok) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.onerror = () => ok(''); fr.readAsDataURL(b); }); if (botonCache) return botonCache; } } catch { /* sigue con la otra */ }
  }
  return '';
}
export function botonWhatsapp(whatsapp, imgIncrustada = '') {
  let d = String(whatsapp?.telefono || '').replace(/\D/g, '');
  if (d.length === 9) d = `56${d}`;
  if (d.length < 11) return '';
  const url = `https://wa.me/${d}${whatsapp.texto ? `?text=${encodeURIComponent(whatsapp.texto)}` : ''}`;
  // Botón con el diseño que eligió Eduardo (30-12-2026): imagen publicada (píldora verde, logo de WhatsApp,
  // «Escríbeme por WhatsApp» y flecha). Si el correo bloquea imágenes, se ve el texto alternativo como enlace.
  // Va incrustada (data: → cid en el .eml, adjunto en línea en Outlook web): Outlook de escritorio bloquea las
  // imágenes de internet y el botón no se veía (Eduardo, 30-12-2026). La URL publicada queda solo de respaldo.
  const img = imgIncrustada || URL_BOTON_WSP;
  return `<tr><td align="center" style="padding:10px 40px 26px;text-align:center"><a href="${esc(url)}" target="_blank" style="display:inline-block;text-decoration:none;font-family:Helvetica,Arial,sans-serif;font-size:16px;font-weight:bold;color:#008272"><img src="${img}" width="300" height="78" alt="Escríbeme por WhatsApp" style="display:block;width:300px;max-width:100%;height:auto;border:0;margin:0 auto"></a></td></tr>`;
}

// Celular (Eduardo, 30-12-2026: «feo si lo mira desde un celular»): en pantallas angostas el correo usa todo el ancho,
// los márgenes de 40 px bajan a 16 px y las imágenes se achican. Gmail, Outlook y Apple Mail leen este <style>;
// los que no, muestran el diseño normal.
const CSS_CELULAR = '<style>@media only screen and (max-width:620px){.st-w{width:100%!important}.st-p{padding-left:16px!important;padding-right:16px!important}.st-w img{max-width:100%!important;height:auto!important}}</style>';
function paraCelular(html) {
  return html
    .replace('</head>', `${CSS_CELULAR}</head>`)
    .replace(/<table role="presentation" width="640"/g, '<table class="st-w" role="presentation" width="640"')
    .replace(/<td ((?:bgcolor="[^"]*" )?)style="([^"]*?padding:[^";]*\b40px[^"]*)"/g, '<td class="st-p" $1style="$2"');
}
export function htmlCorreo(datos) {
  // Va justo después del texto del mensaje, en todos los estilos (marca fija: antes buscaba el texto y fallaba).
  // Texto centrado (plantillas como «Masivo Jeannette», 30-12-2026): todo lo anterior a la firma; la firma queda igual.
  let d = datos;
  if (datos.centrado && datos.cuerpo) {
    const corte = datos.firma ? datos.cuerpo.lastIndexOf(datos.firma) : -1;
    const antes = corte >= 0 ? datos.cuerpo.slice(0, corte) : datos.cuerpo;
    d = { ...datos, cuerpo: `<div style="text-align:center">${antes}</div>${corte >= 0 ? datos.cuerpo.slice(corte) : ''}` };
  }
  return paraCelular(htmlCorreoBase(d).replace('<!--st-wsp-->', botonWhatsapp(datos.whatsapp, datos.botonImg)));
}

function htmlCorreoBase({ cuerpo, firma = '', logo, banner, carrera, institucion, malla = false, cabecera = null, estilo = ESTILO_CORREO_DEFECTO }) {
  if (!ESTILOS_CORREO.some(([id]) => id === estilo)) estilo = ESTILO_CORREO_DEFECTO;
  if (estilo !== 'clasico') return htmlCorreoVariante({ cuerpo, firma, logo, banner, carrera, institucion, malla, cabecera, estilo });
  const corte = firma ? cuerpo.lastIndexOf(firma) : -1;
  const texto = corte >= 0 ? cuerpo.slice(0, corte) : cuerpo;
  const F = "font-family:Roboto,'Segoe UI',Arial,Helvetica,sans-serif";
  const alt = carrera ? `${carrera}${institucion ? ` · ${institucion}` : ''}` : 'Admisión 2027 · Santo Tomás';
  const bannerHtml = banner
    ? `<tr><td style="padding:0;line-height:0;font-size:0"><img src="${banner}" width="640" alt="${esc(alt)}" style="display:block;width:640px;max-width:100%;height:auto;border:0"></td></tr>`
    : '';
  const adjunto = malla
    ? `<tr><td style="padding:4px 40px 8px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid #D7E3DF;border-radius:8px"><tr>
<td width="44" valign="middle" style="padding:12px 0 12px 14px"><div style="width:30px;height:36px;border-radius:4px;background:#F26549;${F};font-size:9px;line-height:36px;font-weight:bold;color:#FFFFFF;text-align:center">PDF</div></td>
<td valign="middle" style="padding:12px 14px;${F};font-size:13px;line-height:1.45;color:#4A5753"><b style="color:${VERDE}">Malla curricular adjunta</b><br>Revisa las asignaturas de la carrera en el archivo PDF de este correo.</td></tr></table></td></tr>`
    : '';
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="x-apple-disable-message-reformatting"><title>${esc(alt)}</title></head>
<body style="margin:0;padding:0;background:#EEF2F0;-webkit-text-size-adjust:100%">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#EEF2F0" style="background:#EEF2F0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="640" cellpadding="0" cellspacing="0" border="0" style="width:640px;max-width:100%;background:#FFFFFF;border-collapse:separate;border-radius:10px;overflow:hidden">
${cabecera ? `<tr><td style="padding:0;line-height:0"><img src="${cabecera}" width="640" alt="Santo Tomás · Admisión 2027" style="display:block;width:640px;max-width:100%;height:auto;border:0"></td></tr>` : `<tr><td bgcolor="${VERDE}" style="background:${VERDE};padding:18px 40px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
<td valign="middle">${logo ? `<img src="${logo}" width="140" alt="Santo Tomás" style="display:block;width:140px;height:auto;border:0">` : `<span style="${F};font-size:18px;color:#FFFFFF;font-weight:bold">Santo Tomás</span>`}</td>
<td valign="middle" align="right" style="${F};font-size:11px;letter-spacing:1.5px;color:#B9DCD5;font-weight:bold">ADMISIÓN 2027</td>
</tr></table></td></tr>`}
${bannerHtml}
<tr><td style="padding:32px 40px 16px;${F};font-size:15px;line-height:1.6;color:#1F2A28">${texto}</td></tr>
<!--st-wsp-->
${adjunto}
${firma ? (/data-firma="institucional"/.test(firma) ? `<tr><td style="padding:20px 40px 32px">${firma}</td></tr>` : `<tr><td style="padding:16px 40px 32px;${F};font-size:14px;line-height:1.5;color:#1F2A28"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-left:3px solid #F26549;padding-left:14px">${firma}</td></tr></table></td></tr>`) : '<tr><td style="padding:0 0 24px"></td></tr>'}
<tr><td bgcolor="#F5F8F7" style="background:#F5F8F7;padding:18px 40px;border-top:1px solid #E1EAE7;${F};font-size:12px;line-height:1.5;color:#6B7773">Recibes este correo porque conversaste con tu ejecutivo de admisión de Santo Tomás. Responde a este mismo correo para continuar tu proceso.</td></tr>
</table></td></tr></table></body></html>`;
}

// Variantes del correo. Mismo estándar (tabla de 640 px, estilos en línea, texto real); el logo oficial
// siempre va sobre verde (es blanco) y nunca se redibuja.
function htmlCorreoVariante({ cuerpo, firma, logo, banner, carrera, institucion, malla, cabecera, estilo }) {
  const corte = firma ? cuerpo.lastIndexOf(firma) : -1;
  const texto = corte >= 0 ? cuerpo.slice(0, corte) : cuerpo;
  const F = "font-family:Roboto,'Segoe UI',Arial,Helvetica,sans-serif";
  const T = "font-family:Oswald,'Arial Narrow',Arial,sans-serif";
  const alt = carrera ? `${carrera}${institucion ? ` · ${institucion}` : ''}` : 'Admisión 2027 · Santo Tomás';
  const logoImg = (ancho) => (logo ? `<img src="${logo}" width="${ancho}" alt="Santo Tomás" style="display:block;width:${ancho}px;height:auto;border:0">` : `<span style="${F};font-size:16px;color:#FFFFFF;font-weight:bold">Santo Tomás</span>`);
  const cabeceraVerde = (pad, ancho) => (cabecera ? `<tr><td style="padding:0;line-height:0"><img src="${cabecera}" width="640" alt="Santo Tomás · Admisión 2027" style="display:block;width:640px;max-width:100%;height:auto;border:0"></td></tr>`
    : `<tr><td bgcolor="${VERDE}" style="background:${VERDE};padding:${pad}"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td valign="middle">${logoImg(ancho)}</td><td valign="middle" align="right" style="${F};font-size:11px;letter-spacing:1.5px;color:#B9DCD5;font-weight:bold">ADMISIÓN 2027</td></tr></table></td></tr>`);
  const adjunto = (borde) => (malla ? `<tr><td style="padding:4px 40px 8px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid ${borde};border-radius:8px"><tr><td width="44" valign="middle" style="padding:12px 0 12px 14px"><div style="width:30px;height:36px;border-radius:4px;background:#F26549;${F};font-size:9px;line-height:36px;font-weight:bold;color:#FFFFFF;text-align:center">PDF</div></td><td valign="middle" style="padding:12px 14px;${F};font-size:13px;line-height:1.45;color:#4A5753"><b style="color:${VERDE}">Malla curricular adjunta</b><br>Revisa las asignaturas de la carrera en el archivo PDF de este correo.</td></tr></table></td></tr>` : '');
  const firmaHtml = (borde) => (firma ? (/data-firma="institucional"/.test(firma) ? `<tr><td style="padding:20px 40px 32px">${firma}</td></tr>` : `<tr><td style="padding:16px 40px 32px;${F};font-size:14px;line-height:1.5;color:#1F2A28"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-left:3px solid ${borde};padding-left:14px">${firma}</td></tr></table></td></tr>`) : '<tr><td style="padding:0 0 24px"></td></tr>');
  const pie = (fondo, color) => `<tr><td bgcolor="${fondo}" style="background:${fondo};padding:18px 40px;${F};font-size:12px;line-height:1.5;color:${color}">Recibes este correo porque conversaste con tu ejecutivo de admisión de Santo Tomás. Responde a este mismo correo para continuar tu proceso.</td></tr>`;
  const llamado = `<tr><td align="left" style="padding:4px 40px 20px"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="#F26549" style="background:#F26549;border-radius:999px;padding:13px 26px;${F};font-size:14px;font-weight:bold;letter-spacing:.5px;color:#FFFFFF">Responde este correo y te asesoro</td></tr></table></td></tr>`;
  const envolver = (fondoPagina, filas, extra = '') => `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="x-apple-disable-message-reformatting"><title>${esc(alt)}</title></head>
<body style="margin:0;padding:0;background:${fondoPagina};-webkit-text-size-adjust:100%">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${fondoPagina}" style="background:${fondoPagina}"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="640" cellpadding="0" cellspacing="0" border="0" style="width:640px;max-width:100%;background:#FFFFFF;border-collapse:separate;${extra}">
${filas}
</table></td></tr></table></body></html>`;
  const imgBanner = banner ? `<img src="${banner}" width="640" alt="${esc(alt)}" style="display:block;width:640px;max-width:100%;height:auto;border:0">` : '';

  if (estilo === 'destacado') {
    // Destacado (29-12-2026: franja clara, igual en la vista previa y en Outlook): banner, franja con el nombre de la carrera en grande, mensaje y botón coral.
    return envolver('#E6EFEC', `${cabeceraVerde('16px 40px', 130)}
${imgBanner ? `<tr><td style="padding:0;line-height:0">${imgBanner}</td></tr>` : ''}
${carrera ? `<tr><td bgcolor="#E3F1EE" style="background:#E3F1EE;padding:22px 40px 24px;border-bottom:5px solid #F26549"><div style="${F};font-size:11px;letter-spacing:2px;font-weight:bold;color:#F26549">TU CARRERA</div><div style="${T};font-size:28px;line-height:1.15;font-weight:bold;color:#004F45;margin-top:4px">${esc(String(carrera).toLocaleUpperCase('es-CL'))}</div>${institucion ? `<div style="${F};font-size:14px;color:#008272;margin-top:4px">${esc(institucion)}</div>` : ''}</td></tr>` : ''}
<tr><td style="padding:30px 40px 14px;${F};font-size:15px;line-height:1.6;color:#1F2A28">${texto}</td></tr>
<!--st-wsp-->
${llamado}
${adjunto('#D7E3DF')}
${firmaHtml('#F26549')}
${pie('#F5F8F7', '#4A5753')}`, 'border-radius:12px;overflow:hidden');
  }
  if (estilo === 'carta') {
    // Carta personal: sin banner publicitario; franja verde fina con el logo, texto amplio y firma destacada.
    return envolver('#F4F6F5', `${cabeceraVerde('12px 44px', 110)}
<tr><td style="padding:0;line-height:0;font-size:0"><div style="height:4px;background:#F26549"></div></td></tr>
${carrera ? `<tr><td style="padding:30px 48px 0;${F};font-size:12px;letter-spacing:1.5px;font-weight:bold;color:#008272">SOBRE ${esc(String(carrera).toUpperCase())}</td></tr>` : ''}
<tr><td style="padding:14px 48px 18px;${F};font-size:16px;line-height:1.7;color:#22302D">${texto}</td></tr>
<!--st-wsp-->
${adjunto('#E1EAE7')}
${firmaHtml('#004F45')}
${pie('#FFFFFF', '#8A9592')}`, 'border:1px solid #E1EAE7');
  }
  const titulo = carrera ? `<div style="${T};font-size:26px;line-height:1.2;font-weight:bold;color:${VERDE};text-transform:uppercase">${esc(carrera)}</div>${institucion ? `<div style="${F};font-size:14px;color:#008272;margin-top:4px">${esc(institucion)}</div>` : ''}` : '';
  if (estilo === 'elegante') {
    // Elegante: mucho blanco, cabecera verde profunda, líneas finas y título centrado bajo el banner.
    return envolver('#F7F9F8', `${cabeceraVerde('18px 48px', 120)}
${imgBanner ? `<tr><td style="padding:0;line-height:0">${imgBanner}</td></tr>` : ''}
${carrera ? `<tr><td align="center" style="padding:30px 48px 6px;text-align:center"><div style="height:1px;width:60px;background:${VERDE};margin:0 auto 16px"></div>${titulo}</td></tr>` : ''}
<tr><td style="padding:22px 56px 14px;${F};font-size:15px;line-height:1.75;color:#24302E">${texto}</td></tr>
<!--st-wsp-->
${adjunto('#E1EAE7')}
${firmaHtml('#004F45')}
<tr><td style="padding:0 56px"><div style="height:1px;background:#E1EAE7"></div></td></tr>
${pie('#FFFFFF', '#8A9592')}`, 'border:1px solid #E6ECEA');
  }
  if (estilo === 'tarjeta') {
    // Tarjeta: fondo gris claro, tarjeta blanca redondeada con sombra suave, banner redondeado y botón verde.
    return envolver('#EDF1F0', `${cabeceraVerde('16px 36px', 120)}
${imgBanner ? `<tr><td style="padding:22px 28px 0;line-height:0"><img src="${banner}" width="584" alt="${esc(alt)}" style="display:block;width:584px;max-width:100%;height:auto;border:0;border-radius:14px"></td></tr>` : ''}
${carrera ? `<tr><td style="padding:24px 36px 0">${titulo}</td></tr>` : ''}
<tr><td style="padding:18px 36px 10px;${F};font-size:15px;line-height:1.6;color:#1F2A28">${texto}</td></tr>
<!--st-wsp-->
<tr><td align="left" style="padding:4px 36px 22px"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="${VERDE}" style="background:${VERDE};border-radius:10px;padding:13px 24px;${F};font-size:14px;font-weight:bold;color:#FFFFFF">Responde este correo y te asesoro</td></tr></table></td></tr>
${adjunto('#DCE6E3')}
${firmaHtml('#008272')}
${pie('#F5F8F7', '#6B7773')}`, 'border-radius:16px;overflow:hidden;box-shadow:0 6px 24px rgba(0,54,47,.10)');
  }
  if (estilo === 'boletin') {
    // Boletín: cabecera, franja con la carrera a la izquierda y banner debajo; recuadro destacado con el llamado.
    return envolver('#E9EFED', `${cabeceraVerde('14px 40px', 120)}
${carrera ? `<tr><td bgcolor="#F1F6F4" style="background:#F1F6F4;padding:18px 40px;border-left:6px solid ${VERDE}"><div style="${F};font-size:11px;letter-spacing:2px;font-weight:bold;color:#008272">ADMISIÓN 2027</div>${titulo}</td></tr>` : ''}
${imgBanner ? `<tr><td style="padding:0;line-height:0">${imgBanner}</td></tr>` : ''}
<tr><td style="padding:28px 40px 12px;${F};font-size:15px;line-height:1.6;color:#1F2A28">${texto}</td></tr>
<!--st-wsp-->
<tr><td style="padding:4px 40px 20px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="#E6F2EF" style="background:#E6F2EF;border-radius:8px;padding:16px 20px;${F};font-size:14px;line-height:1.5;color:#00362F"><b>¿Conversamos?</b> Responde este correo y te ayudo a avanzar con tu postulación.</td></tr></table></td></tr>
${adjunto('#D7E3DF')}
${firmaHtml('#004F45')}
${pie('#F5F8F7', '#4A5753')}`, 'border-radius:8px;overflow:hidden');
  }
  if (estilo === 'academico') {
    // Académico: sobrio, tipo carta institucional; filete doble verde, sin banner y firma formal.
    return envolver('#F3F5F4', `${cabeceraVerde('16px 52px', 120)}
<tr><td style="padding:0 52px;line-height:0;font-size:0"><div style="height:3px;background:${VERDE};margin-top:6px"></div><div style="height:1px;background:${VERDE};margin-top:3px"></div></td></tr>
${carrera ? `<tr><td style="padding:26px 52px 0">${titulo}</td></tr>` : ''}
<tr><td style="padding:18px 52px 16px;${F};font-size:15px;line-height:1.75;color:#22302D">${texto}</td></tr>
<!--st-wsp-->
${adjunto('#E1EAE7')}
${firmaHtml('#004F45')}
<tr><td style="padding:0 52px"><div style="height:1px;background:${VERDE};opacity:.4"></div></td></tr>
${pie('#FFFFFF', '#7A8683')}`, 'border:1px solid #DDE5E2');
  }
  // Minimal: blanco, sin tarjeta; banner con bordes redondeados dentro del margen y línea verde.
  return envolver('#FFFFFF', `${cabeceraVerde('14px 40px', 120)}
${imgBanner ? `<tr><td style="padding:24px 40px 0;line-height:0"><img src="${banner}" width="560" alt="${esc(alt)}" style="display:block;width:560px;max-width:100%;height:auto;border:0;border-radius:10px"></td></tr>` : ''}
<tr><td style="padding:26px 40px 14px;${F};font-size:15px;line-height:1.6;color:#1F2A28">${texto}</td></tr>
<!--st-wsp-->
${adjunto('#E6ECEA')}
${firmaHtml('#009C88')}
<tr><td style="padding:0 40px"><div style="height:1px;background:#E1EAE7"></div></td></tr>
${pie('#FFFFFF', '#8A9592')}`);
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

export async function armarEml({ para, asunto, texto, cuerpo, firma, carrera, institucion, logoBlob, bannerBlob, adjuntos = [], estilo, whatsapp, centrado }) {
  // Las imágenes van incrustadas: el HTML las referencia con el mismo CID de cada parte.
  const contenido = prepararImagenesHtml(htmlCorreo({
    cuerpo,
    firma,
    carrera,
    institucion,
    estilo,
    whatsapp, centrado, botonImg: whatsapp?.telefono ? await imagenBotonWhatsapp() : '',
    malla: adjuntos.some((a) => /pdf$/i.test(a?.nombre || '') || a?.blob?.type === 'application/pdf'),
    logo: logoBlob ? 'cid:logo@admision-st' : null,
    banner: bannerBlob ? 'cid:banner@admision-st' : null,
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
  for (const [blob, id, base] of [[logoBlob, 'logo@admision-st', 'santo-tomas'], [bannerBlob, 'banner@admision-st', 'banner-carrera']]) {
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
// Outlook web: la extensión redacta el correo en la pestaña de Outlook web (outlook.cloud.microsoft).
// html lleva las imágenes como data: (logo, banner y firma); adjuntos = [{ nombre, blob }].
const aDataUrl = (blob) => new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => ok(null); r.readAsDataURL(blob); });
// Outlook web no muestra imágenes SVG incrustadas (el logo salía como un recuadro blanco): se pasan a PNG.
// fondo: el logo blanco se pinta sobre el verde institucional (opaco), así se ve también con Outlook en modo oscuro.
async function imagenParaCorreo(blob, fondo = null) {
  if (!blob) return null;
  if (!fondo && !/svg/i.test(blob.type || '')) return aDataUrl(blob);
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = mal; i.src = url; });
    const ancho = 520, alto = Math.round(ancho * ((img.naturalHeight || 1) / (img.naturalWidth || 1)));
    const c = document.createElement('canvas'); c.width = ancho; c.height = alto || 120;
    const g = c.getContext('2d');
    if (fondo) { g.fillStyle = fondo; g.fillRect(0, 0, c.width, c.height); }
    g.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/png');
  } catch { return null; } finally { URL.revokeObjectURL(url); }
}
// Banda superior como UNA imagen (verde, logo y «ADMISIÓN 2027»): Outlook en modo oscuro aclara los
// fondos de color del correo, pero no cambia una imagen. Así se ve igual que en la vista previa.
async function cabeceraCorreo(logoBlob) {
  const esc = 2, W = 640 * esc, pad = 40 * esc, anchoLogo = 140 * esc;
  let img = null;
  if (logoBlob) {
    const url = URL.createObjectURL(logoBlob);
    try { img = await new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = mal; i.src = url; }); } catch { img = null; } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
  }
  const altoLogo = img ? Math.round(anchoLogo * ((img.naturalHeight || 1) / (img.naturalWidth || 1))) : 28 * esc;
  const H = altoLogo + 36 * esc;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#004F45'; g.fillRect(0, 0, W, H);
  if (img) g.drawImage(img, pad, (H - altoLogo) / 2, anchoLogo, altoLogo);
  else { g.fillStyle = '#FFFFFF'; g.font = `bold ${18 * esc}px Arial`; g.textBaseline = 'middle'; g.fillText('Santo Tomás', pad, H / 2); }
  g.fillStyle = '#B9DCD5'; g.font = `bold ${11 * esc}px Arial`; g.textBaseline = 'middle'; g.textAlign = 'right';
  const txt = 'ADMISIÓN 2027'; let x = W - pad;
  for (let i = txt.length - 1; i >= 0; i--) { g.fillText(txt[i], x, H / 2); x -= g.measureText(txt[i]).width + 1.5 * esc; }
  return c.toDataURL('image/png');
}
export async function abrirEnOutlookWeb({ para, asunto, texto, cuerpo, firma, carrera, institucion, logoBlob, bannerBlob, adjuntos = [], nombre, telefono, estilo, whatsapp, centrado }) {
  if (!document.documentElement.dataset.admisionExt) return { ok: false, motivo: 'Para usar Outlook web necesitas la extensión de AdmisionGo activa.' };
  const html = htmlCorreo({ cuerpo, firma, carrera, institucion, estilo, whatsapp, centrado, botonImg: whatsapp?.telefono ? await imagenBotonWhatsapp() : '', malla: adjuntos.some((a) => /pdf$/i.test(a?.nombre || '') || a?.blob?.type === 'application/pdf'), logo: await imagenParaCorreo(logoBlob, '#004F45'), cabecera: await cabeceraCorreo(logoBlob).catch(() => null), banner: await imagenParaCorreo(bannerBlob) });
  const adj = [];
  for (const a of adjuntos) if (a?.blob) adj.push({ nombre: a.nombre, tipo: a.blob.type || 'application/pdf', datos: (await aDataUrl(a.blob)).split(',')[1] });
  const id = `owa-${Date.now()}`;
  const r = await new Promise((listo) => {
    const fin = setTimeout(() => { window.removeEventListener('message', m); listo({ ok: false, motivo: 'Outlook web no respondió a tiempo.' }); }, 90000);
    function m(e) {
      if (e.source !== window || e.data?.fuente !== 'admision-st-ext' || e.data.tipo !== 'outlook-web-listo' || e.data.id !== id) return;
      clearTimeout(fin); window.removeEventListener('message', m); listo(e.data);
    }
    window.addEventListener('message', m);
    window.postMessage({ fuente: 'admision-st', tipo: 'outlook-web', id, para, asunto, texto, html, adjuntos: adj, nombre, telefono }, '*');
  });
  if (!r.ok) return { ok: false, motivo: `Outlook web: ${r.motivo}` };
  if (r.enviado) return { ok: true, enviado: true, motivo: 'Correo enviado desde Outlook web.' };
  return { ok: true, motivo: `Correo listo en Outlook web${r.notas?.length ? ` (revisa: ${r.notas.join(', ')})` : ''}. Revisa y presiona Enviar.` };
}

export async function abrirEnOutlook(eml, nombre) {
  // Con la extensión: ella guarda el correo y lo abre en Outlook (sin el aviso de Edge "¿es seguro?").
  // Si la extensión no acusa recibo en 1,5 s, se descarga como antes (sin demoras).
  if (document.documentElement.dataset.admisionExt) {
    const id = `eml-${Date.now()}`;
    const r = await new Promise((listo) => {
      let fin = setTimeout(() => { window.removeEventListener('message', m); listo(null); }, 1500);
      function m(e) {
        if (e.source !== window || e.data?.fuente !== 'admision-st-ext' || e.data.id !== id) return;
        if (e.data.tipo === 'eml-recibido') { clearTimeout(fin); fin = setTimeout(() => { window.removeEventListener('message', m); listo({ guardado: true }); }, 20000); return; }
        if (e.data.tipo !== 'eml-listo') return;
        clearTimeout(fin); window.removeEventListener('message', m); listo(e.data);
      }
      window.addEventListener('message', m);
      window.postMessage({ fuente: 'admision-st', tipo: 'abrir-eml', id, nombre, eml }, '*');
    });
    if (r?.abierto) return { ok: true, abierto: true, motivo: 'Correo abierto en Outlook, listo para revisar y enviar.' };
    if (r?.guardado) return { ok: true, abierto: false, motivo: 'Correo guardado en Descargas\\Admision: ábrelo desde la barra de descargas y se abre en Outlook.' };
  }
  // Sin extensión: descarga directa e inmediata.
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([eml], { type: 'message/rfc822' }));
  a.download = nombre;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  return { ok: true, abierto: false, motivo: 'Correo descargado: haz clic en la descarga y se abre en Outlook listo para enviar.' };
}
