// Firma institucional de los correos (plantilla base de Eduardo, 22-12-2026): datos del ejecutivo en texto
// (nombre, cargo, sede, dirección, correo y teléfono) y abajo el banner oficial de acreditación
// (public/firmas/acreditacion-st.jpg, siempre el mismo). Tablas y estilos en línea: Outlook los respeta.
export const RUTA_BANNER_FIRMA = 'firmas/acreditacion-st.jpg';
const ALT_BANNER = 'Santo Tomás · CFT acreditado 6 años e IP acreditado 7 años, nivel de excelencia';
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// El banner va incrustado (data:) para que viaje dentro del correo (.eml lo convierte en imagen adjunta).
let bannerData = null;
export async function cargarBannerFirma(base = '') {
  if (bannerData) return bannerData;
  try {
    const blob = await (await fetch(base + RUTA_BANNER_FIRMA)).blob();
    bannerData = await new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => ok(null); r.readAsDataURL(blob); });
  } catch { bannerData = null; }
  return bannerData;
}

export function firmaInstitucional(perfil = {}, banner = bannerData) {
  if (!perfil?.nombre) return '';
  const cargo = [perfil.cargo || 'Ejecutivo(a) de Admisión', 'Santo Tomás', perfil.sede && `Sede ${perfil.sede.replace(/^Sede\s+/i, '')}`].filter(Boolean).join(' ');
  const tel = String(perfil.telefono || '').trim();
  const telLink = tel.replace(/[^\d+]/g, '');
  const F = 'font-family:Arial,Helvetica,sans-serif';
  const contacto = [
    perfil.correo && `<a href="mailto:${esc(perfil.correo)}" style="color:#008272;text-decoration:none">${esc(perfil.correo)}</a>`,
    tel && `<a href="tel:${esc(telLink)}" style="color:#1F2A28;text-decoration:none">${esc(tel)}</a>`,
  ].filter(Boolean).join('<span style="color:#B9C9C5">&nbsp;&nbsp;|&nbsp;&nbsp;</span>');
  return `<table data-firma="institucional" role="presentation" cellpadding="0" cellspacing="0" border="0" style="${F};color:#1F2A28;margin-top:8px">
<tr><td style="padding:0 0 0 14px;border-left:4px solid #F26549">
<div style="${F};font-size:15px;font-weight:bold;color:#004F45;line-height:1.3">${esc(perfil.nombre)}</div>
<div style="${F};font-size:13px;font-weight:bold;color:#00362F;line-height:1.4;margin-top:2px">${esc(cargo)}</div>
${perfil.direccion ? `<div style="${F};font-size:13px;color:#4B6B66;line-height:1.4;margin-top:8px">${esc(perfil.direccion)}</div>` : ''}
${contacto ? `<div style="${F};font-size:13px;line-height:1.5;margin-top:${perfil.direccion ? 2 : 8}px">${contacto}</div>` : ''}
</td></tr>
${banner ? `<tr><td style="padding:16px 0 0"><img src="${banner}" width="464" alt="${esc(ALT_BANNER)}" style="display:block;width:464px;max-width:100%;height:auto;border:0;border-radius:6px"></td></tr>` : ''}
</table>`;
}
