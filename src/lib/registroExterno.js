// Envíos hechos fuera de AdmisionGo (por ahora: WhatsApp del CRM) que la extensión detecta en el
// panel del lead. Se incorporan al registro personal: se busca al postulante por teléfono o correo
// (o se crea) y se anota la gestión con su fecha real, sin duplicar.
import { postulantes, interacciones, modoLocal } from './datos.js';
import { enDias } from './seguimiento.js';

export async function incorporarExternos(items = []) {
  const hechos = [];
  for (const it of items) {
    try {
      if (!it?.id || !(it.telefono || it.email)) { if (it?.id) hechos.push(it.id); continue; }
      const [dup] = await postulantes.buscarDuplicado({ telefono: it.telefono, email: it.email });
      let pid = dup?.id;
      if (!pid) {
        if (!it.nombre) { hechos.push(it.id); continue; }
        const p = await postulantes.guardar({ nombre: it.nombre, telefono: it.telefono || null, email: it.email || null, estado: 'contactado', observaciones: it.carrera ? `Carrera de interés según el CRM: ${it.carrera}` : null });
        pid = p.id;
      }
      const previas = await interacciones.de(pid);
      if (it.contenido && !previas.some((i) => i.ext_id === it.id || (i.contenido === it.contenido && i.canal === it.canal))) {
        await interacciones.registrar({ postulante_id: pid, canal: it.canal, tipo: it.tipificacion ? 'tipificacion' : 'seguimiento', asunto: it.asunto, contenido: it.contenido, created_at: it.fecha, ...(modoLocal && it.origen ? { origen: it.origen } : {}), ...(modoLocal ? { ext_id: it.id } : {}) });
      }
      if (it.sinWhatsApp) {
        const p = await postulantes.uno(pid);
        const marca = `Sin WhatsApp (${new Date(it.fecha).toLocaleDateString('es-CL')})`;
        if (!String(p.observaciones || '').includes('Sin WhatsApp')) await postulantes.guardar({ ...p, observaciones: [p.observaciones, marca].filter(Boolean).join(' · ') });
      }
      if (it.baja) {
        // Pidió la baja: etapa «Desiste», sin próximo seguimiento y marcado en observaciones.
        const p = await postulantes.uno(pid);
        const marca = `NO CONTACTAR: pidió la baja (${new Date(it.fecha).toLocaleDateString('es-CL')})`;
        await postulantes.guardar({ ...p, estado: 'descartado', proximo_seguimiento: null, observaciones: String(p.observaciones || '').includes('NO CONTACTAR') ? p.observaciones : [marca, p.observaciones].filter(Boolean).join(' · ') });
      }
      if (it.tipificacion) {
        const p = await postulantes.uno(pid);
        await postulantes.guardar({ ...p, estado: !p.estado || p.estado === 'nuevo' ? 'contactado' : p.estado, proximo_seguimiento: enDias(1, new Date(it.fecha)) });
      }
      if (Array.isArray(it.etiquetas)) {
        const p = await postulantes.uno(pid);
        await postulantes.guardar({ ...p, etiquetas: it.etiquetas });
      }
      if (it.etapa || it.proximo) {
        const p = await postulantes.uno(pid);
        await postulantes.guardar({ ...p, ...(it.etapa ? { estado: it.etapa } : {}), ...(it.proximo ? { proximo_seguimiento: it.proximo } : {}) });
      }
      hechos.push(it.id);
    } catch { /* se reintenta la próxima vez */ }
  }
  return hechos;
}
