import { useState } from 'react';
import { CAMPANA, promoPropia, guardarPromoPropia, tramoVigente, fechaCorta } from '../lib/campana.js';

// Editor de promoción (Eduardo, 29-12-2026): para cambiar o crear una promoción a mano, sin esperar cambios en el
// código. Queda en este navegador. Fuera de sus fechas, los mensajes vuelven solos a la normalidad.
const VACIA = { activa: true, reemplaza: true, titulo: 'Promoción especial', porcentaje: '', desde: '', hasta: '', condicion: '', interno: '', todas_online: true, texto_cliente: '' };

export default function PromoEditor() {
  const [p, setP] = useState(() => ({ ...VACIA, ...(promoPropia() || {}) }));
  const [aviso, setAviso] = useState('');
  const hoy = tramoVigente();
  const archivo = CAMPANA.tramos.find((t) => t.porcentaje && new Date().toLocaleDateString('sv-SE') <= t.hasta) || CAMPANA.tramos.at(-1);
  const set = (k) => (e) => setP({ ...p, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const guardar = () => {
    if (!(Number(p.porcentaje) > 0) || !p.desde || !p.hasta || p.hasta < p.desde) return setAviso('Completa el porcentaje y las fechas (la fecha límite no puede ser antes del inicio).');
    guardarPromoPropia({ ...p, porcentaje: Number(p.porcentaje) });
    setAviso('Promoción guardada. Los mensajes la incluyen mientras esté entre sus fechas.');
  };
  const cargarArchivo = () => archivo && setP({ ...VACIA, porcentaje: archivo.porcentaje, desde: archivo.desde, hasta: archivo.hasta, condicion: archivo.condicion || '', interno: archivo.interno || '', todas_online: archivo.todas_online !== false });
  const borrar = () => { guardarPromoPropia(null); setP(VACIA); setAviso('Promoción propia borrada: se usa la del comunicado mientras esté vigente.'); };
  return (
    <details className="promo-ed" open={!hoy}>
      <summary><b>🎯 Promoción en los mensajes</b><span>{hoy ? `vigente: ${hoy.porcentaje}% hasta el ${fechaCorta(hoy.hasta)}${hoy.propia ? ' (tuya)' : ' (comunicado)'}` : 'sin promoción vigente: los mensajes van normales'}</span></summary>
      <div className="promo-ed-info">
        <p><b>Dónde se agrega:</b> en todos los mensajes que llevan carrera (troncales, remarketing y cotización), por WhatsApp, correo y PDF. No se agrega en «Primer contacto · sin carrera» ni en «Cierre». En Enviar, cada mensaje tiene el check <b>🎯 Incluir promoción</b> para quitarla.</p>
        <p><b>Después de la fecha límite</b> desaparece sola y los mensajes vuelven a la normalidad (con su vigencia de 24/48 h).</p>
      </div>
      <div className="promo-ed-campos">
        <label>Nombre<input value={p.titulo} onChange={set('titulo')} placeholder="Promoción especial" /></label>
        <label>% en arancel<input type="number" min="1" max="100" value={p.porcentaje} onChange={set('porcentaje')} /></label>
        <label>Desde<input type="date" value={p.desde} onChange={set('desde')} /></label>
        <label>Fecha límite<input type="date" value={p.hasta} onChange={set('hasta')} /></label>
        <label className="ancho">Condición (va al cliente)<input value={p.condicion} onChange={set('condicion')} placeholder="Con contrato firmado y pagado al…" /></label>
        <label className="ancho">Nota interna (nunca va al cliente)<input value={p.interno} onChange={set('interno')} placeholder="Ej.: la matrícula se pasa con 0% y después se pide el descuento" /></label>
        <label className="ancho">Texto al cliente (opcional; si lo dejas vacío se arma solo)
          <textarea rows={3} value={p.texto_cliente} onChange={set('texto_cliente')} placeholder="*Promoción especial: {porcentaje} de descuento en el arancel*. Solo con contrato firmado y pagado a más tardar el {fecha} (quedan {dias} días). Tu arancel queda en *{arancel}* ({cuotas} cuotas de {cuota})." />
          <small>Puedes usar: {'{porcentaje} {fecha} {dias} {arancel} {cuotas} {cuota} {arancel_normal}'} · *negrita* para WhatsApp.</small>
        </label>
        <label className="chk"><input type="checkbox" checked={p.todas_online} onChange={set('todas_online')} /> Todas las carreras online</label>
        <label className="chk"><input type="checkbox" checked={p.activa} onChange={set('activa')} /> Activa</label>
      </div>
      <div className="promo-ed-acc">
        <button type="button" className="btn pri" onClick={guardar}>Guardar promoción</button>
        {archivo && <button type="button" className="btn" onClick={cargarArchivo}>Cargar la del comunicado ({archivo.porcentaje}%)</button>}
        <button type="button" className="btn" onClick={borrar}>Borrar la mía</button>
      </div>
      {aviso && <p className="promo-ed-aviso">{aviso}</p>}
    </details>
  );
}
