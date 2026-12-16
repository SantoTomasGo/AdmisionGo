// Capa de conectores: una interfaz común para traspasar datos entre la plataforma
// y sistemas externos (CRM institucional u otros). Hoy SOLO existe el conector de
// portapapeles/CSV. Un conector de CRM se agrega aquí cuando exista acceso autorizado,
// sin modificar el resto de la extensión ni de la plataforma.
//
// Contrato de un conector:
//   id, nombre, disponible(): Promise<boolean>
//   exportarPostulante(p): Promise<void>      -> envía/copia los datos
//   extraerDeTexto(texto): {nombre?, rut?, email?, telefono?}  -> lee datos visibles
import { normalizarRut, validarRut } from './rut.js';

export const portapapeles = {
  id: 'portapapeles',
  nombre: 'Portapapeles / CSV',
  disponible: async () => true,
  async exportarPostulante(p) {
    const filas = [['Nombre', p.nombre], ['RUT', p.rut], ['Teléfono', p.telefono], ['Correo', p.email], ['Carrera', p.carrera], ['Sede', p.sede], ['Jornada', p.jornada], ['Estado', p.estado]].filter(([, v]) => v);
    await navigator.clipboard.writeText(filas.map(([k, v]) => `${k}: ${v}`).join('\n'));
  },
  extraerDeTexto(texto) {
    const t = String(texto ?? '');
    const rut = (t.match(/\b\d{1,2}\.?\d{3}\.?\d{3}-?[\dkK]\b/) ?? [])[0];
    const email = (t.match(/[\w.+-]+@[\w-]+\.[\w.-]+/) ?? [])[0];
    const telefono = (t.match(/(\+?56\s?)?9[\s-]?\d{4}[\s-]?\d{4}/) ?? [])[0];
    const resto = t.replace(rut ?? '', '').replace(email ?? '', '').replace(telefono ?? '', '').replace(/\s+/g, ' ').trim();
    const nombre = /^[A-Za-zÁÉÍÓÚÑáéíóúñ' ]{5,60}$/.test(resto) ? resto : undefined;
    return { nombre, rut: rut && validarRut(rut) ? normalizarRut(rut) : undefined, email, telefono: telefono?.replace(/[\s-]/g, '') };
  },
};

export const conectores = [portapapeles];
