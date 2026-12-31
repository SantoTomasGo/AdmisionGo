import { useEffect, useRef } from 'react';
import { postulantes, catalogo, interacciones } from '../lib/datos.js';
import { historialParaClaude } from '../lib/historialClaude.js';
import { armarRespuesta } from '../lib/respuestaIA.js';
import { useApp } from './comunes.jsx';

// Puente «Responder con IA» (31-12-2026): la extensión manda lo leído en el chat de WhatsApp Web; AdmisionGo
// junta el historial completo del cliente, arma la respuesta (gratis con plantillas o con Claude) y la devuelve
// para que la extensión la deje escrita en el chat. Nunca envía nada.
const t9 = (t) => String(t || '').replace(/\D/g, '').slice(-9);
 const plano = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
// Si el cliente no tiene carrera guardada, se busca la carrera que ya se le mencionó en el chat (la ficha, la cotización).
// Se toma el nombre más largo que aparezca, prefiriendo la versión online. Así la respuesta nunca pregunta lo que ya se dijo.
function carreraDelChat(mensajes, carreras) {
  const txt = plano(mensajes.map((m) => m.texto).join('\n'));
  const hits = carreras.filter((c) => c?.nombre && c.nombre.length > 6 && txt.includes(plano(c.nombre)));
  if (!hits.length) return null;
  const largo = Math.max(...hits.map((c) => c.nombre.length));
  const top = hits.filter((c) => c.nombre.length === largo);
  return top.find((c) => /online/i.test(`${c.modalidad || ''} ${c.sede || ''}`)) || top[0];
}

export default function PuenteIA() {
  const { perfil, carreras, plantillas } = useApp();
  const ref = useRef({ perfil, carreras, plantillas });
  ref.current = { perfil, carreras, plantillas };
  // Marcas «✓ Trabajado» en WhatsApp Web cruzadas con el historial de AdmisionGo (31-12-2026): cada minuto y con
  // cada cambio se publica, por teléfono (principal y alternativo), la última gestión por WhatsApp de los últimos 30 días.
  useEffect(() => {
    const publicar = async () => {
      const desde = new Date(Date.now() - 30 * 86400000).toISOString();
      const lista = await (interacciones.todas?.() || Promise.resolve([])).catch(() => []);
      const m = {};
      for (const i of lista) {
        if (!i.created_at || i.created_at < desde || i.entrante || i.canal !== 'whatsapp') continue;
        for (const tel of [i.postulante?.telefono, i.postulante?.telefono2]) {
          const t = t9(tel); if (t.length !== 9) continue;
          const f = Date.parse(i.created_at);
          const x = m[t] || (m[t] = { f: 0, x: [] });
          if (f > x.f) x.f = f;
          if (x.x.length < 4 && i.contenido) x.x.push(String(i.contenido).replace(/\s+/g, ' ').slice(0, 90));
        }
      }
      window.postMessage({ fuente: 'admision-st', tipo: 'trabajados', m }, '*');
    };
    publicar(); setTimeout(publicar, 5000); // la extensión puede cargar después que la página
    const t = setInterval(publicar, 60000);
    window.addEventListener('st-refrescar', publicar);
    return () => { clearInterval(t); window.removeEventListener('st-refrescar', publicar); };
  }, []);
  useEffect(() => {
    const oir = async (e) => {
      if (e.source !== window || e.data?.fuente !== 'admision-st-ext' || e.data.tipo !== 'ia-pedido') return;
      const { id, telefono, titulo, mensajes = [], categoria = '', sub = '' } = e.data;
      const responder = (r) => window.postMessage({ ...r, fuente: 'admision-st', tipo: 'ia-respuesta', id }, '*');
      try {
        const { perfil: pf, carreras: cs, plantillas: pl } = ref.current;
        const lista = await postulantes.lista().catch(() => []);
        // 31-12-2026: también por el número alternativo (antes no encontraba a la clienta y salía «[primer nombre]»).
        const p = t9(telefono).length === 9 ? lista.find((x) => t9(x.telefono) === t9(telefono)) || lista.find((x) => t9(x.telefono2) === t9(telefono)) || null : null;
        const h = await historialParaClaude({ telefono, postulanteId: p?.id || '', leidos: mensajes }).catch(() => ({ mensajes }));
        const carrera = (p?.carrera_id && cs.find((c) => c.id === p.carrera_id)) || carreraDelChat(h.mensajes || mensajes, cs) || null;
        const valores = carrera ? await catalogo.valores(carrera.id).catch(() => []) : [];
        // Sin ficha: el nombre sale del saludo que ya le mandamos («Hola Agustín», «Estimada Camila»); nunca una letra suelta.
        const delSaludo = (h.mensajes || mensajes).filter((m) => m.dir === 'out').map((m) => String(m.texto || '').match(/^(?:hola|estimad[oa]|buen(?:os|as)\s+\S+)\s+([A-ZÁÉÍÓÚÑ][a-záéíóúñ]{2,})/i)?.[1]).find(Boolean) || '';
        const tituloNombre = /^\+?[\d\s()-]+$/.test(titulo || '') || String(titulo || '').trim().length < 3 ? '' : titulo;
        const postulante = p || { nombre: delSaludo || tituloNombre || '', telefono };
        const r = await armarRespuesta({ mensajes: h.mensajes || mensajes, postulante, carrera, valores, perfil: pf, plantillas: pl, forzarCategoria: categoria, forzarSub: sub });
        if (p && r.texto) interacciones.registrar({ postulante_id: p.id, canal: 'nota', tipo: 'nota', asunto: `Respuesta con IA preparada en WhatsApp Web (${r.intencion?.nombre || ''})`, contenido: `${r.fuente === 'claude' ? 'Claude' : `Plantilla «${r.plantilla?.nombre || ''}»`} · clasificación: ${r.clasificacion}` }).catch(() => {});
        responder({ ok: true, texto: r.texto, intencion: r.intencion?.nombre || '', clasificacion: r.clasificacion, plantilla: r.plantilla?.nombre || '', motor: r.fuente, avisos: r.avisos || [], nombre: p?.nombre || postulante.nombre || '', registrado: Boolean(p), carrera: carrera?.nombre || '', mensajes: (h.mensajes || []).length });
      } catch (err) { responder({ ok: false, motivo: err.message }); }
    };
    window.addEventListener('message', oir);
    return () => window.removeEventListener('message', oir);
  }, []);
  return null;
}
