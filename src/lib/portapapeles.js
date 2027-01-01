// Copia texto plano o texto + HTML (para pegar con formato en Outlook).
// Nunca dejar colgado un envío por el portapapeles (01-01-2027).
const conTope = (p, ms = 1500) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('portapapeles sin respuesta')), ms))]);

export async function copiarTexto(texto) {
  try {
    // 01-01-2027: sin un clic en la página (masivo) writeText puede quedar colgado y el WhatsApp nunca partía. Máximo 1,5 s.
    const ok = await Promise.race([navigator.clipboard.writeText(texto).then(() => true), new Promise((_, no) => setTimeout(() => no(new Error('portapapeles sin respuesta')), 1500))]);
    return ok;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = texto;
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  }
}

export async function copiarHtml(html, textoPlano) {
  if (window.ClipboardItem && navigator.clipboard?.write) {
    try {
      await conTope(navigator.clipboard.write([
        new ClipboardItem({
          'text/html': new Blob([html], { type: 'text/html' }),
          'text/plain': new Blob([textoPlano], { type: 'text/plain' }),
        }),
      ]));
      return true;
    } catch { /* continúa con el método alternativo */ }
  }
  const div = document.createElement('div');
  div.innerHTML = html;
  div.style.position = 'fixed';
  div.style.left = '-9999px';
  document.body.appendChild(div);
  const r = document.createRange();
  r.selectNodeContents(div);
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(r);
  const ok = document.execCommand('copy');
  sel.removeAllRanges();
  div.remove();
  return ok;
}

// Copia una ficha PNG como imagen real, no como enlace ni como texto.
export async function copiarImagen(blob) {
  if (!blob || !navigator.clipboard?.write || !window.ClipboardItem) return false;
  try {
    const tipo = blob.type || 'image/png';
    await conTope(navigator.clipboard.write([new ClipboardItem({ [tipo]: blob })]));
    return true;
  } catch {
    return false;
  }
}
