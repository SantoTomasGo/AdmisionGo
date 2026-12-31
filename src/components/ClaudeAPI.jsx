import { useState } from 'react';
import { claudeConfig, guardarClaudeConfig } from '../lib/respuestaIA.js';
import { useApp } from './comunes.jsx';

// «Responder con IA» usa las plantillas (gratis, para todo el equipo). Quien tenga cuenta pagada de la API de
// Claude puede pegar aquí su clave: queda solo en este navegador, nunca se sube a GitHub ni se comparte.
export default function ClaudeAPI() {
  const { avisar } = useApp();
  const [cfg, setCfg] = useState(() => claudeConfig() || { clave: '', modelo: 'claude-haiku-5-5' });
  const [probando, setProbando] = useState(false);
  const activa = Boolean(claudeConfig()?.clave);
  const guardar = () => { guardarClaudeConfig(cfg.clave.trim() ? { ...cfg, clave: cfg.clave.trim() } : null); avisar(cfg.clave.trim() ? 'Claude activado para «Responder con IA».' : 'Claude desactivado: se usan las plantillas.'); setCfg({ ...cfg }); };
  const probar = async () => {
    setProbando(true);
    try {
      const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': cfg.clave.trim(), 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' }, body: JSON.stringify({ model: cfg.modelo, max_tokens: 5, messages: [{ role: 'user', content: 'Responde: ok' }] }) });
      avisar(r.ok ? 'La clave funciona.' : r.status === 401 ? 'La clave no es válida.' : `Claude respondió ${r.status}: revisa créditos o el modelo.`);
    } catch (e) { avisar(`No pude conectar con Claude: ${e.message}`); }
    setProbando(false);
  };
  return (
    <section className="panel">
      <h2>Claude para «Responder con IA» (opcional)</h2>
      <p className="ayuda">Sin clave, «Responder con IA» usa tus plantillas: es gratis y funciona para todo el equipo. Con una clave de la API de Claude (console.anthropic.com, se paga por uso) responde también preguntas que las plantillas no cubren. Si Claude falla o se queda sin créditos, vuelve solo a las plantillas. La clave queda solo en este navegador.</p>
      <div className="fila-form">
        <label>Clave de la API<input type="password" autoComplete="off" value={cfg.clave} onChange={(e) => setCfg({ ...cfg, clave: e.target.value })} placeholder="sk-ant-…" /></label>
        <label>Modelo<select value={cfg.modelo} onChange={(e) => setCfg({ ...cfg, modelo: e.target.value })}>
          <option value="claude-haiku-5-5">Haiku (más barato y rápido)</option>
          <option value="claude-sonnet-5-6">Sonnet (mejor redacción)</option>
        </select></label>
      </div>
      <div className="acciones">
        <button type="button" className="btn pri" onClick={guardar}>{cfg.clave.trim() ? 'Guardar y usar Claude' : 'Usar solo plantillas'}</button>
        <button type="button" className="btn" disabled={!cfg.clave.trim() || probando} onClick={probar} title={cfg.clave.trim() ? 'Hace una consulta mínima para comprobar la clave' : 'Pega primero la clave'}>{probando ? 'Probando…' : 'Probar la clave'}</button>
        <span className="ayuda">{activa ? 'Estado: usando Claude.' : 'Estado: usando plantillas (gratis).'}</span>
      </div>
    </section>
  );
}
