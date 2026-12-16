export default function SinConfigurar() {
  return (
    <div className="main" style={{ maxWidth: 720, margin: '40px auto' }}>
      <div className="card">
        <h1>Falta conectar la base de datos</h1>
        <p>Esta instalación no tiene configuradas las variables <code>VITE_SUPABASE_URL</code> y <code>VITE_SUPABASE_ANON_KEY</code>.</p>
        <p>En Cloudflare Pages: <b>Settings → Environment variables</b>, agrega ambas (solo la clave <i>anon</i>, nunca la <i>service_role</i>) y vuelve a desplegar.</p>
        <p className="suave">Guía completa en <code>docs/puesta-en-marcha.md</code> del repositorio.</p>
      </div>
    </div>
  );
}
