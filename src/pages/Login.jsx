import { useState } from 'react';
import { supabase } from '../lib/supabase.js';
import { LOGO_ST } from '../components/comunes.jsx';

export default function Login() {
  const [email, setEmail] = useState('');
  const [codigo, setCodigo] = useState('');
  const [paso, setPaso] = useState('email');
  const [msg, setMsg] = useState(null);

  async function enviar(e) {
    e.preventDefault();
    setMsg(null);
    const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: window.location.origin } });
    if (error) return setMsg(error.message);
    setPaso('codigo');
  }
  async function verificar(e) {
    e.preventDefault();
    const { error } = await supabase.auth.verifyOtp({ email, token: codigo.trim(), type: 'email' });
    if (error) setMsg(error.message);
  }

  return (
    <div style={{ maxWidth: 400, margin: '10vh auto', padding: 16 }}>
      <div className="card col">
        <img src={LOGO_ST} alt="Santo Tomás" style={{ height: 40, alignSelf: 'flex-start' }} onError={(e) => { e.currentTarget.style.display = 'none'; }} />
        <h1>Centro de gestión de admisión</h1>
        {paso === 'email' ? (
          <form className="col" onSubmit={enviar}>
            <label>Correo<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoFocus /></label>
            <button className="btn pri">Enviar enlace de acceso</button>
            <span className="suave peq">Recibirás un enlace y un código de un solo uso. No se usan contraseñas.</span>
          </form>
        ) : (
          <form className="col" onSubmit={verificar}>
            <p>Revisa tu correo <b>{email}</b>. Abre el enlace o escribe el código:</p>
            <input value={codigo} onChange={(e) => setCodigo(e.target.value)} placeholder="Código" inputMode="numeric" />
            <button className="btn pri">Entrar</button>
            <button type="button" className="btn" onClick={() => setPaso('email')}>Cambiar correo</button>
          </form>
        )}
        {msg && <div className="aviso">{msg}</div>}
      </div>
    </div>
  );
}
