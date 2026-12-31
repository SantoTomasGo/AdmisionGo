import { capitalizar } from './nombres.js';
// Acceso a datos centralizado. Todas las consultas pasan por aquí.
import { supabase, q } from './supabase.js';
import { normalizarRut } from './rut.js';

export const catalogo = {
  carreras: () => q(supabase.from('carreras').select('*').eq('activo', true).order('institucion').order('nombre')),
  carrera: (id) => q(supabase.from('carreras').select('*').eq('id', id).single()),
  valores: (carreraId) => q(supabase.from('valores').select('*').eq('carrera_id', carreraId).order('anio', { ascending: false })),
  todosValores: () => q(supabase.from('valores').select('carrera_id, anio, estado')),
  beneficios: () => q(supabase.from('beneficios').select('*').order('institucion').order('nombre')),
  fuentes: () => q(supabase.from('fuentes').select('*').order('nombre')),
  conocimiento: () => q(supabase.from('conocimiento').select('*').order('categoria').order('titulo')),
  guardarCarrera: (c) => q(supabase.from('carreras').update(c).eq('id', c.id).select().single()),
  guardarValor: (v) => q(v.id ? supabase.from('valores').update(v).eq('id', v.id).select().single() : supabase.from('valores').insert(v).select().single()),
  borrarValor: (id) => q(supabase.from('valores').delete().eq('id', id)),
  guardarBeneficio: (b) => q(b.id ? supabase.from('beneficios').update(b).eq('id', b.id).select().single() : supabase.from('beneficios').insert(b).select().single()),
  guardarArticulo: (a) => q(a.id ? supabase.from('conocimiento').update(a).eq('id', a.id).select().single() : supabase.from('conocimiento').insert(a).select().single()),
};

export const revision = {
  pendientes: () => q(supabase.from('cambios_propuestos').select('*').eq('estado', 'pendiente').order('detectado_at', { ascending: false }).limit(200)),
  aprobar: (id, forzar = false, comentario = null) => q(supabase.rpc('aprobar_cambio', { p_id: id, p_forzar: forzar, p_comentario: comentario })),
  rechazar: (id, comentario) => q(supabase.from('cambios_propuestos').update({ estado: 'rechazado', revisado_at: new Date().toISOString(), comentario }).eq('id', id)),
  proponer: (c) => q(supabase.from('cambios_propuestos').insert(c)),
  registro: () => q(supabase.from('registro_cambios').select('*').order('id', { ascending: false }).limit(200)),
};

export const postulantes = {
  lista: () => q(supabase.from('postulantes').select('*, carreras(nombre, institucion)').order('updated_at', { ascending: false })),
  uno: (id) => q(supabase.from('postulantes').select('*, carreras(*)').eq('id', id).single()),
  buscarDuplicado: async ({ id, rut, email, telefono }) => {
    const ors = [];
    const r = normalizarRut(rut);
    if (r) ors.push(`rut.eq.${r}`);
    if (email) ors.push(`email.ilike.${email.trim()}`);
    if (telefono) ors.push(`telefono.eq.${telefono.trim()}`);
    if (!ors.length) return [];
    let qq = supabase.from('postulantes').select('id, nombre, rut, email, telefono').or(ors.join(','));
    if (id) qq = qq.neq('id', id);
    return q(qq);
  },
  guardar: (p) => {
    const fila = { ...p, rut: normalizarRut(p.rut), ...(p.nombre ? { nombre: capitalizar(p.nombre) } : {}) };
    delete fila.carreras;
    for (const k of Object.keys(fila)) if (fila[k] === '') fila[k] = null;
    if (fila.telefono2 == null) delete fila.telefono2; // columna solo en el registro local
    return q(fila.id ? supabase.from('postulantes').update(fila).eq('id', fila.id).select().single() : supabase.from('postulantes').insert(fila).select().single());
  },
  borrar: (id) => q(supabase.from('postulantes').delete().eq('id', id)),
};

export const interacciones = {
  de: (postulanteId) => q(supabase.from('interacciones').select('*').eq('postulante_id', postulanteId).order('created_at', { ascending: false })),
  recientes: () => q(supabase.from('interacciones').select('*, postulantes(nombre)').order('created_at', { ascending: false }).limit(15)),
  conteos: async () => { const l = await q(supabase.from('interacciones').select('postulante_id').limit(5000)); const m = {}; for (const i of l) m[i.postulante_id] = (m[i.postulante_id] ?? 0) + 1; return m; },
  escribieron: async () => { const l = await q(supabase.from('interacciones').select('postulante_id, asunto, created_at').order('created_at', { ascending: false }).limit(5000)); const m = {}; for (const i of l) if (/cliente escribi|te escribi|respondi[oó] el cliente|mensaje del cliente/i.test(i.asunto || '')) m[i.postulante_id] ??= i.created_at; return m; },
  ultimas: async () => { const l = await q(supabase.from('interacciones').select('id, postulante_id, canal, tipo, asunto, created_at').order('created_at', { ascending: false }).limit(2000)); const m = {}; for (const i of l) m[i.postulante_id] ??= i; return m; },
  registrar: (i) => q(supabase.from('interacciones').insert(i).select().single()),
  todas: async () => (await q(supabase.from('interacciones').select('*, postulantes(id, nombre, telefono, email)').order('created_at', { ascending: false }).limit(3000))).map((i) => ({ ...i, postulante: i.postulantes ?? null })),
};

export const propuestas = {
  de: (postulanteId) => q(supabase.from('propuestas').select('*').eq('postulante_id', postulanteId).order('created_at', { ascending: false })),
  todas: () => q(supabase.from('propuestas').select('*, postulantes(nombre)').order('created_at', { ascending: false }).limit(100)),
  una: (id) => q(supabase.from('propuestas').select('*, postulantes(*)').eq('id', id).single()),
  guardar: (p) => q(supabase.from('propuestas').insert(p).select().single()),
};

export const plantillas = {
  lista: () => q(supabase.from('plantillas').select('*').order('canal').order('categoria').order('nombre')),
  guardar: (p) => q(p.id ? supabase.from('plantillas').update(p).eq('id', p.id).select().single() : supabase.from('plantillas').insert(p).select().single()),
  borrar: (id) => q(supabase.from('plantillas').delete().eq('id', id)),
};

export const perfil = {
  mio: async () => {
    const { data: { user } } = await supabase.auth.getUser();
    return q(supabase.from('perfiles').select('*').eq('id', user.id).single());
  },
  guardar: (p) => {
    const { id, nombre, cargo, institucion_firma, sede, telefono, whatsapp, correo, firma_html, foto_data } = p;
    const cambios = { nombre, cargo, institucion_firma, sede, telefono, whatsapp, correo, firma_html };
    if (foto_data !== undefined) cambios.foto_data = foto_data;
    return q(supabase.from('perfiles').update(cambios).eq('id', id).select().single());
  },
};

export const documentos = {
  lista: () => q(supabase.storage.from('documentos').list('', { limit: 200, sortBy: { column: 'created_at', order: 'desc' } })),
  subir: (archivo) => {
    const nombre = `${new Date().toISOString().slice(0, 10)}_${archivo.name.replace(/[^\w.-]+/g, '_')}`;
    return q(supabase.storage.from('documentos').upload(nombre, archivo, { upsert: false }));
  },
  url: async (nombre) => (await q(supabase.storage.from('documentos').createSignedUrl(nombre, 300))).signedUrl,
};
