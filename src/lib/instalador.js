// Descarga del instalador oficial (23-12-2026). Algunas redes corporativas bloquean las descargas desde
// santotomasgo.github.io y el navegador guarda un .bat vacío ("No se puede ejecutar esta aplicación").
// Se baja el texto desde la copia de GitHub (raw.githubusercontent.com), se revisa y se guarda desde la página.
const FUENTES = [
  'https://raw.githubusercontent.com/SantoTomasGo/AdmisionGo/sitio-compilado/ext/instalar-admision.bat',
  'ext/instalar-admision.bat',
];
export async function descargarInstalador() {
  for (const url of FUENTES) {
    try {
      const r = await fetch(`${url}?v=${Date.now()}`, { cache: 'no-store' });
      if (!r.ok) continue;
      const texto = await r.text();
      if (!texto.startsWith('@echo off')) continue; // página de bloqueo u otra cosa
      const blob = new Blob([texto.replace(/\r?\n/g, '\r\n')], { type: 'application/octet-stream' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'instalar-admision.bat';
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      return true;
    } catch { /* se prueba la siguiente */ }
  }
  return false;
}
