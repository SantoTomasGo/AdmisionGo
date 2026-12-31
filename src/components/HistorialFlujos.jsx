import { useEffect, useState } from 'react';
import { hayExtension } from '../lib/whatsapp.js';
import { useApp } from './comunes.jsx';

// Historial de flujos y tarjeta final (plan del 31-12-2026): cada masivo del CRM y cada atención inteligente queda
// anotado con quién lo lanzó (celular o PC), sus cifras y por qué terminó. La tarjeta del último se descarga en PNG.
const h24 = (t) => (t ? new Date(t).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }) : '');
const dia = (t) => (t ? new Date(t).toLocaleDateString('es-CL', { day: '2-digit', month: '2-digit' }) : '');
const dur = (a, b) => { const m = Math.max(0, Math.round(((b || a) - a) / 60000)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };

export function cifrasFlujo(f) {
  if (f.flujo === 'masivo') return [['Leads', f.leads], ['WhatsApp Web', f.web], ['WhatsApp CRM', f.crm], ['Correos', f.correo], ['Tipificados', f.tip], ['Sin WhatsApp', f.sinWsp]];
  return [['Respuestas escritas', f.preparados], ['Interesados', f.interesados], ['No interesados', f.noInteresados], ['Bajas', f.bajas], ['Sin respuesta', f.sinRespuesta], ['Saltados', f.saltados]];
}

function pngTarjeta(f) {
  const c = document.createElement('canvas'); c.width = 1200; c.height = 675;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 1200, 675); g.addColorStop(0, '#00362F'); g.addColorStop(0.6, '#004F45'); g.addColorStop(1, '#008272');
  x.fillStyle = g; x.fillRect(0, 0, 1200, 675);
  x.fillStyle = '#F26549'; x.fillRect(0, 630, 1200, 45);
  x.fillStyle = '#fff'; x.font = '600 54px Oswald, "Roboto Condensed", sans-serif'; x.fillText(f.nombre || 'Flujo', 64, 110);
  x.font = '400 28px Roboto, sans-serif'; x.fillStyle = 'rgba(255,255,255,.85)';
  x.fillText(`${dia(f.inicio)} · ${h24(f.inicio)}–${h24(f.fin)} · ${dur(f.inicio, f.fin)} · lanzado desde ${f.origen === 'celular' ? 'el celular' : 'el PC'}`, 64, 160);
  cifrasFlujo(f).forEach(([t, v], i) => {
    const cx = 64 + (i % 3) * 370; const cy = 220 + Math.floor(i / 3) * 170;
    x.fillStyle = 'rgba(255,255,255,.10)'; x.fillRect(cx, cy, 340, 140);
    x.fillStyle = '#fff'; x.font = '600 64px Oswald, "Roboto Condensed", sans-serif'; x.fillText(String(v || 0), cx + 24, cy + 80);
    x.font = '400 24px Roboto, sans-serif'; x.fillStyle = 'rgba(255,255,255,.85)'; x.fillText(t, cx + 24, cy + 118);
  });
  if (f.motivo) { x.fillStyle = 'rgba(255,255,255,.85)'; x.font = '400 22px Roboto, sans-serif'; x.fillText(`Terminó: ${String(f.motivo).slice(0, 95)}`, 64, 605); }
  x.fillStyle = '#fff'; x.font = '700 22px "Roboto Condensed", Roboto, sans-serif'; x.fillText('AdmisionGo', 64, 660);
  const a = document.createElement('a'); a.download = `flujo-${f.flujo}-${new Date(f.inicio || Date.now()).toISOString().slice(0, 16).replace(/[:T]/g, '-')}.png`; a.href = c.toDataURL('image/png'); a.click();
}

export default function HistorialFlujos() {
  const { avisar } = useApp();
  const [h, setH] = useState([]);
  useEffect(() => {
    const oir = (e) => { if (e.source === window && e.data?.fuente === 'admision-st-ext' && e.data.tipo === 'respuestas-resultado' && Array.isArray(e.data.historial)) setH(e.data.historial); };
    addEventListener('message', oir);
    window.postMessage({ fuente: 'admision-st', tipo: 'respuestas', pid: 'historial-flujos', leer: true }, '*');
    return () => removeEventListener('message', oir);
  }, []);
  if (!hayExtension()) return null;
  const lista = [...h].sort((a, b) => (b.fin || b.inicio || 0) - (a.fin || a.inicio || 0)).slice(0, 20);
  const ult = lista[0];
  return (
    <section className="ini-card hf" aria-label="Historial de flujos">
      <div className="pr-cab"><div><h2>Historial de flujos</h2><p>Cada masivo del CRM y cada atención inteligente, con quién lo lanzó y cómo terminó.</p></div></div>
      {!ult && <p className="hf-vacio">Todavía no hay flujos terminados. Al terminar un masivo o una atención inteligente aparece aquí su tarjeta.</p>}
      {ult && (
        <div className="hf-tarjeta">
          <div className="hf-tit">
            <b>{ult.nombre}</b>
            <span className={`hf-origen ${ult.origen === 'celular' ? 'cel' : 'pc'}`}>{ult.origen === 'celular' ? 'Celular' : 'PC'}</span>
            <span>{dia(ult.inicio)} · {h24(ult.inicio)}–{h24(ult.fin)} · {dur(ult.inicio, ult.fin)}</span>
          </div>
          <ul className="hf-cifras">{cifrasFlujo(ult).map(([t, v]) => <li key={t}><b>{v || 0}</b>{t}</li>)}</ul>
          {ult.motivo && <p className="hf-motivo">Terminó: {ult.motivo}</p>}
          <button type="button" className="btn peq" onClick={() => { pngTarjeta(ult); avisar('Tarjeta descargada en PNG.'); }}>Descargar tarjeta en PNG</button>
        </div>
      )}
      {lista.length > 1 && (
        <ol className="hf-lista">
          {lista.slice(1).map((f) => (
            <li key={f.id}>
              <span className={`hf-origen ${f.origen === 'celular' ? 'cel' : 'pc'}`}>{f.origen === 'celular' ? 'Celular' : 'PC'}</span>
              <b>{f.nombre}</b> <span>{dia(f.inicio)} {h24(f.inicio)}–{h24(f.fin)}</span>
              <span className="hf-mini">{cifrasFlujo(f).slice(0, 3).map(([t, v]) => `${v || 0} ${t.toLowerCase()}`).join(' · ')}</span>
              <button type="button" className="lnk" onClick={() => pngTarjeta(f)}>PNG</button>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
