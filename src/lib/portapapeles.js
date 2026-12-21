// Copia texto plano o texto + HTML (para pegar con formato en Outlook).
export async function copiarTexto(texto) {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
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
      await navigator.clipboard.write([
        new ClipboardItem({
          'text/html': new Blob([html], { type: 'text/html' }),
          'text/plain': new Blob([textoPlano], { type: 'text/plain' }),
        }),
      ]);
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
    await navigator.clipboard.write([new ClipboardItem({ [tipo]: blob })]);
    return true;
  } catch {
    return false;
  }
}
