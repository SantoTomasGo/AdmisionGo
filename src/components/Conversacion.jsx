// Historial como conversación (Eduardo, 25-12-2026):
// - WhatsApp Web: colores clásicos de WhatsApp (fondo beige, burbuja enviada verde, recibida blanca).
// - WhatsApp del CRM: misma distribución, entorno gris.
// - Tipificaciones, notas y registros del CRM: tarjeta con la paleta del CRM (azul marino / pizarra).
// - Llamadas, correos y notas propias: tarjeta neutra de AdmisionGo.
// Se usa en el celular y en Seguimiento del escritorio. Horas siempre en 24 h.
import './conversacion.css';

const h24 = (d) => (d ? new Date(d).toLocaleTimeString('es-CL', { hourCycle: 'h23', hour: '2-digit', minute: '2-digit' }) : '');
const diaDe = (d) => new Date(d).toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' });
// ¿El texto es (el comienzo de) algo que enviamos? Sin formato (*, _, emojis, espacios).
const plano = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[^a-z0-9ñ]+/g, ' ').trim();
export function esPropio(texto, enviados) {
  const p = plano(texto).replace(/^(tu|tú) /, '').slice(0, 60);
  if (p.length < 12) return false;
  return enviados.some((e) => { const q = plano(e); return q && (q.includes(p) || p.includes(q.slice(0, 60))); });
}
const esEntrante = (it) => /cliente escribi|te escribi|respondi[oó] el cliente|mensaje del cliente/i.test(it.a || '');
const ES_CRM_REGISTRO = /tipificad|tipificaci|nota registrada en el crm|no contactar|sin whatsapp|vuelve a ser contactable|agendad/i;

function claseDe(it) {
  if (it.k === 'tipificacion' || it.c === 'sistema' || ES_CRM_REGISTRO.test(it.a || '')) return 'crm';
  if (it.c === 'whatsapp_crm' || (it.c === 'whatsapp' && /\bCRM\b/.test(it.a || ''))) return 'wspcrm';
  if (it.c === 'whatsapp') return 'wsp';
  return 'otro';
}

// Convierte un registro en burbujas. Las conversaciones leídas por el barrido traen varias líneas
// «Tú (25-12 21:15): …» / «Cliente (…): …»; cada una es su propia burbuja.
function burbujas(it) {
  const t = String(it.t || '').trim();
  const lineas = t.split('\n').filter(Boolean);
  const re = /^(Tú|Cliente)(?: \(([^)]*)\))?: ([\s\S]*)$/;
  if (re.test(lineas[0] || '')) {
    const out = [];
    for (const l of lineas) {
      const m = l.match(re);
      if (m) out.push({ dir: m[1] === 'Tú' ? 'out' : 'in', texto: m[3], hora: (m[2] || '').split(' ').pop() });
      else if (out.length) out[out.length - 1].texto += `\n${l}`;
    }
    return out;
  }
  const entrante = esEntrante(it);
  return [{ dir: entrante ? 'in' : 'out', texto: t || it.a || '', hora: h24(it.f) }];
}

function Burbuja({ b, tipo }) {
  return (
    <div className={`cv-fila ${b.dir}`}>
      <div className={`cv-burbuja ${b.dir} ${tipo}`}>
        <span className="cv-texto">{b.texto}</span>
        <span className="cv-meta">{b.hora}{b.dir === 'out' && <i className="cv-check" aria-hidden="true">✓✓</i>}</span>
      </div>
    </div>
  );
}

const NOMBRE_CANAL = { llamada: '📞 Llamada', outlook: '✉️ Correo', correo: '✉️ Correo', nota: '📝 Nota', presencial: '🤝 Presencial' };

export default function Conversacion({ items = [], vacio = 'Sin gestiones registradas.' }) {
  // Un «el cliente escribió» que en realidad repite un mensaje tuyo (vista previa del chat) no se muestra.
  const enviados = items.filter((x) => x && !esEntrante(x)).map((x) => x.t);
  const orden = [...items].filter((x) => x && x.f && !(esEntrante(x) && esPropio(x.t, enviados))).sort((a, b) => String(a.f).localeCompare(String(b.f)));
  if (!orden.length) return <p className="cv-vacio">{vacio}</p>;
  // Agrupa registros seguidos del mismo tipo de chat en un solo bloque (como una pantalla de WhatsApp).
  const bloques = [];
  for (const it of orden) {
    const clase = claseDe(it);
    const dia = diaDe(it.f);
    const ult = bloques.at(-1);
    if (ult && ult.clase === clase && (clase === 'wsp' || clase === 'wspcrm') && ult.dia === dia) ult.items.push(it);
    else bloques.push({ clase, dia, items: [it] });
  }
  let diaPrevio = '';
  return (
    <div className="cv">
      {bloques.map((b, i) => {
        const sep = b.dia !== diaPrevio; diaPrevio = b.dia;
        return (
          <div key={i}>
            {sep && <div className="cv-dia"><span>{b.dia}</span></div>}
            {b.clase === 'wsp' || b.clase === 'wspcrm' ? (
              <section className={`cv-chat ${b.clase}`}>
                <header>{b.clase === 'wsp' ? 'WhatsApp Web' : 'WhatsApp del CRM'}</header>
                <div className="cv-cuerpo">
                  {b.items.map((it, j) => (
                    <div key={j}>
                      {it.a && !/^Conversación de WhatsApp Web leída/.test(it.a) && <div className="cv-asunto">{it.a} · {h24(it.f)}</div>}
                      {/^Conversación de WhatsApp Web leída/.test(it.a || '') && <div className="cv-asunto">Leído por el barrido · {h24(it.f)}</div>}
                      {burbujas(it).map((x, k) => <Burbuja key={k} b={x} tipo={b.clase} />)}
                    </div>
                  ))}
                </div>
              </section>
            ) : b.items.map((it, j) => (
              <article key={j} className={`cv-tarjeta ${b.clase}`}>
                <div className="cv-tarjeta-cab"><b>{b.clase === 'crm' ? `CRM · ${it.a || 'Registro'}` : `${NOMBRE_CANAL[it.c] || it.c || 'Gestión'}${it.a ? ` · ${it.a}` : ''}`}</b><time>{h24(it.f)}</time></div>
                {it.t && it.t !== it.a && <p>{it.t}</p>}
                {it.nota && <small>{it.nota}</small>}
              </article>
            ))}
          </div>
        );
      })}
    </div>
  );
}
