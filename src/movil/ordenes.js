// Órdenes del celular al PC de la oficina (Eduardo, 25-12-2026). Se escriben en el Drive privado; la
// extensión del PC las lee cada minuto y las ejecuta en el CRM y WhatsApp Web (ver extension/celular.js).
import { leer, escribir } from './drive.js';

const ARCHIVO = 'admisiongo-movil-ordenes.json';

export const NOMBRE_ORDEN = {
  'masivo-iniciar': 'Iniciar masivo', pausar: 'Pausar masivo', seguir: 'Seguir masivo', detener: 'Detener',
  'cola-enviar': 'Enviar WhatsApp pendientes', encolar: 'Enviar WhatsApp desde el PC', 'bandejas-leer': 'Leer bandejas', resumen: 'Actualizar resumen', 'masivo-config': 'Guardar configuración del masivo', 'revision-completa': 'Revisión completa', 'responder-crm': 'Responder por el CRM', 'responder-wsp': 'Responder por WhatsApp Web',
  barrido: 'Barrido de WhatsApp Web',
  'tipificar-crm': 'Tipificar en el CRM',
  'barrido-general': 'Barrido general (CRM + WhatsApp Web)',
  'barrido-auto': 'Barrido general automático',
};

// datos: { telefono?, nombre?, email?, carrera?, plantilla? }
export async function pedir(accion, datos = {}) {
  const d = (await leer(ARCHIVO)) || { items: [] };
  const limite = Date.now() - 86400000;
  const o = { id: `orden|${Date.now()}|${Math.random().toString(36).slice(2, 7)}`, accion, fecha: new Date().toISOString(), ...datos };
  await escribir(ARCHIVO, { fecha: Date.now(), items: [...(d.items || []).filter((x) => new Date(x.fecha).getTime() > limite), o] });
  const mias = JSON.parse(localStorage.getItem('mv-ordenes') || '[]');
  localStorage.setItem('mv-ordenes', JSON.stringify([...mias, { id: o.id, accion, nombre: datos.nombre || '', fecha: o.fecha }].slice(-30)));
  return o;
}
export const pedidas = () => { try { return JSON.parse(localStorage.getItem('mv-ordenes') || '[]'); } catch { return []; } };
