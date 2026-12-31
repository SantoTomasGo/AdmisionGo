import { capitalizar } from './nombres.js';
import { CLAVE_GLOBAL, unirConfig } from './configPlantilla.js';
// Modo "solo GitHub": misma API que datos-supabase.js, guardada en este navegador.
// - Catálogo, fuentes, biblioteca y plantillas base vienen de los JSON del repositorio
//   (los actualiza la sincronización semanal de GitHub Actions y se publican con GitHub Pages).
// - Postulantes, interacciones, propuestas y firma quedan SOLO en este equipo (nunca en el repositorio).
// - Al publicarse un catálogo nuevo se mezcla sin perder lo registrado ni lo editado aquí.
import { normalizarRut } from './rut.js';
import fuentesJson from '../../data/fuentes.json';
import indice from '../../data/catalogo/indice-carreras-tupuedes.json';
import fichas from '../../data/catalogo/fichas-revisadas.json';
import online from '../../data/catalogo/sede-online-2027-mimir.json';
import con from '../../data/conocimiento/admision-2027.json';
import pl from '../../data/plantillas.json';
import sync from '../../data/sync/propuestas.json';

const CLAVE = 'st-admision-local-v1';
const ahora = () => new Date().toISOString();
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);
const copia = (x) => JSON.parse(JSON.stringify(x));

function semilla() {
  const fuentes = fuentesJson.map((f) => ({ id: `f:${f.clave}`, nombre: f.nombre, url: f.url, tipo: f.tipo, oficial: f.oficial, notas: f.notas ?? null, clave: f.clave }));
  const idF = Object.fromEntries(fuentes.map((f) => [f.clave, f.id]));
  const carreras = indice.carreras.map((c) => ({
    id: `${c.institucion}/${c.slug}`, institucion: c.institucion, slug: c.slug, nombre: c.nombre_provisional, modalidades: c.modalidad_inferida ?? [],
    sedes: [], jornadas: [], ficha_url: c.ficha_url, fuente_url: indice._procedencia.url, fuente_id: idF.tupuedes,
    fecha_consulta: indice._procedencia.fecha_consulta, estado: 'pendiente', activo: true, continuidad_estudios: false,
    notas: `Nombre provisional derivado de la URL. Tipo inferido: ${c.tipo_programa_inferido}. Pendiente de lectura de ficha.`,
  }));
  const valores = [];
  const proc = online._procedencia;
  for (const p of online.programas) {
    const c = carreras.find((x) => x.institucion === p.institucion && x.slug === p.slug_tupuedes);
    if (!c) continue;
    Object.assign(c, {
      nombre: p.nombre, titulo: p.titulo, duracion_bimestres: p.duracion_bimestres, modalidades: ['Online'], sedes: ['Sede Online'],
      continuidad_estudios: p.continuidad_estudios,
      notas: 'Nombre, título y duración tomados de MÍMIR (que cita las mallas oficiales). Confirmar con la ficha oficial.',
    });
    valores.push({
      id: `v:${c.id}:2027:mimir`, carrera_id: c.id, sede: 'Sede Online', jornada: null, anio: 2027, matricula: p.valor_2027.matricula,
      arancel_anual: p.valor_2027.arancel_anual, cuotas: p.valor_2027.cuotas, fuente_id: idF.mimir, fuente_url: proc.url,
      fecha_consulta: proc.fecha_consulta, estado: 'secundario',
      notas: `Sin descuento. MÍMIR declara como origen: ${proc.origen_declarado_por_mimir.join(', ')}. Contrastar con el archivo oficial.`,
    });
  }
  // Datos leídos de las fichas oficiales de tupuedes.cl por la sincronización semanal:
  // se aplican directo (fuente oficial). Nunca tocan valores ni lo editado en este equipo.
  for (const x of sync) {
    const c = carreras.find((k) => k.id === x.clave);
    if (!c) continue;
    const d = Object.fromEntries(Object.entries(x.datos_propuestos).filter(([k, v]) => v !== null && v !== '' && !(Array.isArray(v) && !v.length) && !['institucion', 'slug', 'estado'].includes(k)));
    for (const k of ['sedes', 'jornadas', 'modalidades']) if (d[k]) { d[k] = d[k].filter((v) => !/selecciona|^sedes?$/i.test(v)); if (!d[k].length) delete d[k]; }
    if (d.area && !/^Área /.test(d.area)) delete d.area;
    if (d.nombre) d.nombre = d.nombre.replace(/\s*[–-]\s*carrera online$/i, '');
    Object.assign(c, d, { fuente_id: idF.tupuedes, estado: x.datos_propuestos.estado === 'desactualizado' ? 'desactualizado' : 'verificado', notas: 'Datos de la ficha oficial en tupuedes.cl.' });
  }
  const cambios = [...fichas.carreras.map((f) => ({ id: `carga:${f.institucion}/${f.slug}`, clave: `${f.institucion}/${f.slug}`, datos: f, fuente_url: f.fuente_url, origen: 'carga_inicial' })),
    ].map((x) => {
    const actual = carreras.find((c) => c.id === x.clave) ?? null;
    const f = x.datos;
    return { id: x.id, entidad: 'carreras', entidad_id: actual?.id ?? null, clave: x.clave, datos_propuestos: { ...f, fuente_id: idF.tupuedes },
      datos_actuales: actual ? copia(actual) : null, origen: x.origen, fuente_url: x.fuente_url, estado: 'pendiente', detectado_at: x.detectado_at ?? ahora() };
  });
  const conocimiento = con.articulos.map((a, i) => ({ id: `k:${i}:${a.titulo}`, ...a, fuente_url: con._procedencia.url, fecha_consulta: con._procedencia.fecha_consulta, estado: 'pendiente' }));
  const plantillas = pl.plantillas.map((p) => ({ id: `t:${p.canal}/${p.nombre}`, owner: null, favorita: false, ...p }));
  return { version: VERSION, fuentes, carreras, valores, beneficios: [], conocimiento, cambios, registro: [], postulantes: [], interacciones: [], propuestas: [], plantillas,
    perfil: { id: 'local', rol: 'editor', nombre: '', cargo: 'Ejecutivo de Admisión', institucion_firma: 'Santo Tomás', sede: '', telefono: '', whatsapp: '', correo: '', firma_html: '', foto_data: '' } };
}

// Cambia cuando el repositorio publica datos nuevos.
const VERSION = [indice.carreras.length, online._procedencia.fecha_consulta, fichas.carreras.length, sync.length, sync.at(-1)?.id ?? '', con.articulos.length, pl.plantillas.length, huella(JSON.stringify(pl.plantillas))].join('|');
function huella(t) { let h = 0; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return h; }

// Mezcla el catálogo nuevo del repositorio con lo local: conserva lo editado aquí (local: true),
// los postulantes y las decisiones de revisión ya tomadas.
function mezclar(viejo) {
  const nuevo = semilla();
  for (const t of ['carreras', 'valores', 'beneficios', 'conocimiento', 'plantillas']) {
    const locales = (viejo[t] ?? []).filter((x) => x.local);
    const ids = new Set(locales.map((x) => x.id));
    nuevo[t] = [...nuevo[t].filter((x) => !ids.has(x.id)), ...locales];
  }
  const resueltos = new Set((viejo.cambios ?? []).filter((c) => c.estado !== 'pendiente').map((c) => c.id));
  nuevo.cambios = [...(viejo.cambios ?? []).filter((c) => c.estado !== 'pendiente'), ...nuevo.cambios.filter((c) => !resueltos.has(c.id))];
  for (const k of ['postulantes', 'interacciones', 'propuestas', 'registro', 'perfil']) if (viejo[k]) nuevo[k] = viejo[k];
  return nuevo;
}

let db;
let crudo = null;
function cargar() {
  // Se vuelve a leer si otra pestaña o la extensión cambió los datos.
  let actual = null;
  try { actual = localStorage.getItem(CLAVE); } catch { /* sin almacenamiento */ }
  if (db && actual === crudo) return db;
  try { db = JSON.parse(actual); } catch { db = null; }
  crudo = actual;
  if (!db) { db = semilla(); guardar(); }
  else if (db.version !== VERSION) { db = mezclar(db); guardar(); }
  return db;
}

// Respaldo: el usuario descarga o carga su información local como archivo JSON.
// Incluye la configuración del navegador (modo, plantillas, adjuntos, orden, alertas) para cambiar de PC sin partir de cero.
const esConfig = (k) => k !== CLAVE && (k.startsWith('st-admision-') || k.startsWith('admisiongo_'));
export function exportarRespaldo() {
  const config = {};
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (esConfig(k)) config[k] = localStorage.getItem(k); } } catch { /* sin almacenamiento */ }
  return JSON.stringify({ tipo: 'st-admision-respaldo', version: 2, fecha: ahora(), datos: cargar(), config });
}
// Registro compartido entre navegadores (23-12-2026): lo mismo que el respaldo, pero solo lo personal
// (postulantes, gestiones, propuestas, perfil y lo creado aquí); el catálogo viene del repositorio.
export function exportarCompartido() {
  const d = cargar();
  const solo = (t) => (d[t] ?? []).filter((x) => x.local);
  const datos = { postulantes: d.postulantes, interacciones: d.interacciones, propuestas: d.propuestas, registro: d.registro, perfil: d.perfil,
    carreras: solo('carreras'), valores: solo('valores'), beneficios: solo('beneficios'), conocimiento: solo('conocimiento'), plantillas: solo('plantillas') };
  const config = {};
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (esConfig(k)) config[k] = localStorage.getItem(k); } } catch { /* sin almacenamiento */ }
  return JSON.stringify({ tipo: 'st-admision-respaldo', version: 2, fecha: ahora(), datos, config });
}
export function resumenRespaldo(texto) {
  const j = JSON.parse(texto);
  if (j?.tipo !== 'st-admision-respaldo' || !j.datos?.postulantes) throw new Error('El archivo no es un respaldo de AdmisionGo.');
  return { fecha: j.fecha, postulantes: j.datos.postulantes.length, interacciones: (j.datos.interacciones ?? []).length, config: Object.keys(j.config ?? {}).length };
}
export function importarRespaldo(texto) {
  const j = JSON.parse(texto);
  if (j?.tipo !== 'st-admision-respaldo' || !j.datos?.postulantes) throw new Error('El archivo no es un respaldo de AdmisionGo.');
  // Nunca reemplaza: une lo de este computador con el respaldo. Un mismo postulante (por RUT o teléfono)
  // queda una sola vez; se completan los datos que falten y se juntan todos sus contactos sin repetir.
  const actual = cargar();
  const otro = mezclar(j.datos);
  const r = unirDatos(actual, otro);
  db = actual; guardar();
  // Ajustes: solo se agregan los que no existen aquí (los de este computador se respetan).
  try { for (const [k, v] of Object.entries(j.config ?? {})) if (esConfig(k) && typeof v === 'string' && localStorage.getItem(k) == null) localStorage.setItem(k, v); } catch { /* sin almacenamiento */ }
  // Configuración por plantilla confirmada para todos los navegadores: se une por fecha (gana la más reciente).
  try { const g = j.config?.[CLAVE_GLOBAL]; if (typeof g === 'string') localStorage.setItem(CLAVE_GLOBAL, JSON.stringify(unirConfig(JSON.parse(localStorage.getItem(CLAVE_GLOBAL) || '{}'), JSON.parse(g)))); } catch { /* respaldo sin esa clave */ }
  return r;
}

const nueveDe = (t) => String(t ?? '').replace(/\D/g, '').slice(-9);
export function unirDatos(actual, otro) {
  const res = { nuevos: 0, unidos: 0, contactos: 0 };
  const mapa = new Map(); // id del respaldo -> id final
  const clave = (p) => [normalizarRut(p.rut) && `r:${normalizarRut(p.rut)}`, nueveDe(p.telefono).length === 9 && `t:${nueveDe(p.telefono)}`].filter(Boolean);
  const indice = new Map();
  for (const p of actual.postulantes) for (const k of clave(p)) indice.set(k, p);
  for (const p of otro.postulantes ?? []) {
    const ya = actual.postulantes.find((x) => x.id === p.id) || clave(p).map((k) => indice.get(k)).find(Boolean);
    if (ya) {
      const nuevoMasReciente = String(p.updated_at ?? '') > String(ya.updated_at ?? '');
      for (const [k, v] of Object.entries(p)) {
        if (k === 'id' || v == null || v === '') continue;
        if (ya[k] == null || ya[k] === '' || (nuevoMasReciente && !['created_at'].includes(k))) ya[k] = v;
      }
      if (String(p.created_at ?? '') && String(p.created_at) < String(ya.created_at ?? '9')) ya.created_at = p.created_at;
      mapa.set(p.id, ya.id); res.unidos++;
    } else {
      const nuevo = { ...p };
      actual.postulantes.push(nuevo); mapa.set(p.id, nuevo.id); res.nuevos++;
      for (const k of clave(nuevo)) indice.set(k, nuevo);
    }
  }
  const firma = (i) => [i.postulante_id, i.canal, i.tipo, String(i.contenido ?? '').slice(0, 200), String(i.created_at ?? '').slice(0, 16)].join('|');
  const vistas = new Set(actual.interacciones.map(firma));
  const ids = new Set(actual.interacciones.map((i) => i.id));
  for (const i of otro.interacciones ?? []) {
    const n = { ...i, postulante_id: mapa.get(i.postulante_id) ?? i.postulante_id };
    if (ids.has(n.id) || vistas.has(firma(n))) continue;
    actual.interacciones.push(n); vistas.add(firma(n)); ids.add(n.id); res.contactos++;
  }
  for (const t of ['propuestas']) {
    const idsT = new Set((actual[t] ?? []).map((x) => x.id));
    actual[t] = [...(actual[t] ?? []), ...(otro[t] ?? []).filter((x) => !idsT.has(x.id)).map((x) => ({ ...x, postulante_id: mapa.get(x.postulante_id) ?? x.postulante_id }))];
  }
  for (const t of ['carreras', 'valores', 'beneficios', 'conocimiento', 'plantillas']) {
    const idsT = new Set(actual[t].map((x) => x.id));
    actual[t].push(...(otro[t] ?? []).filter((x) => x.local && !idsT.has(x.id)));
  }
  // Perfil: se completa lo que falte (no se pisa lo que ya está aquí).
  actual.perfil = { ...(otro.perfil ?? {}), ...Object.fromEntries(Object.entries(actual.perfil ?? {}).filter(([, v]) => v != null && v !== '')) };
  return res;
}
function guardar() { try { crudo = JSON.stringify(db); localStorage.setItem(CLAVE, crudo); } catch { /* sin almacenamiento: queda en memoria */ } }

const r = (x) => Promise.resolve(copia(x));
const porTexto = (k) => (a, b) => String(a[k] ?? '').localeCompare(String(b[k] ?? ''), 'es');
const CATALOGO = ['carreras', 'valores', 'beneficios', 'conocimiento', 'plantillas'];
// Sincronía total (25-12-2026): cada cambio avisa para que el registro en la nube se actualice al tiro.
function avisarCambio() { try { window.dispatchEvent(new Event('st-datos-cambio')); } catch { /* sin ventana */ } }
function upsert(tabla, fila, extra = {}) {
  const d = cargar();
  if (CATALOGO.includes(tabla)) extra = { ...extra, local: true };
  const t = d[tabla];
  if (fila.id) {
    const i = t.findIndex((x) => x.id === fila.id);
    if (i < 0) throw new Error('Registro no encontrado');
    t[i] = { ...t[i], ...fila, ...extra, updated_at: ahora() };
    registrar(tabla, fila.id, 'update');
    guardar();
    return r(t[i]);
  }
  const nueva = { ...fila, id: uid(), created_at: fila.created_at || ahora(), updated_at: ahora(), ...extra };
  t.push(nueva);
  registrar(tabla, nueva.id, 'insert');
  guardar();
  return r(nueva);
}
function borrar(tabla, id) { const d = cargar(); d[tabla] = d[tabla].filter((x) => x.id !== id); registrar(tabla, id, 'delete'); guardar(); return r(null); }
function registrar(tabla, id, op) {
  if (!['carreras', 'valores', 'beneficios', 'conocimiento'].includes(tabla)) return;
  const d = cargar();
  d.registro.unshift({ id: d.registro.length + 1, tabla, registro_id: id, operacion: op, usuario: 'local', created_at: ahora() });
  d.registro = d.registro.slice(0, 200);
}
const carreraDe = (id, campos) => {
  const c = cargar().carreras.find((x) => x.id === id);
  if (!c) return null;
  return campos ? Object.fromEntries(campos.map((k) => [k, c[k]])) : c;
};

export const catalogo = {
  carreras: () => r(cargar().carreras.filter((c) => c.activo).sort((a, b) => porTexto('institucion')(a, b) || porTexto('nombre')(a, b))),
  carrera: (id) => r(carreraDe(id)),
  valores: (cid) => r(cargar().valores.filter((v) => v.carrera_id === cid).sort((a, b) => b.anio - a.anio)),
  todosValores: () => r(cargar().valores.map(({ carrera_id, anio, estado }) => ({ carrera_id, anio, estado }))),
  beneficios: () => r([...cargar().beneficios].sort(porTexto('nombre'))),
  fuentes: () => r([...cargar().fuentes].sort(porTexto('nombre'))),
  conocimiento: () => r([...cargar().conocimiento].sort((a, b) => porTexto('categoria')(a, b) || porTexto('titulo')(a, b))),
  guardarCarrera: (c) => upsert('carreras', c),
  guardarValor: (v) => upsert('valores', v),
  borrarValor: (id) => borrar('valores', id),
  guardarBeneficio: (b) => upsert('beneficios', b),
  guardarArticulo: (a) => upsert('conocimiento', a),
};

export const revision = {
  pendientes: () => r(cargar().cambios.filter((c) => c.estado === 'pendiente')),
  aprobar: (id, forzar = false, comentario = null) => {
    const d = cargar();
    const c = d.cambios.find((x) => x.id === id);
    if (!c) return Promise.reject(new Error('Cambio no encontrado'));
    const tabla = c.entidad;
    const actual = c.entidad_id ? d[tabla].find((x) => x.id === c.entidad_id) : null;
    const nuevoEstado = c.datos_propuestos.estado ?? 'pendiente';
    if (actual?.estado === 'verificado' && nuevoEstado !== 'verificado' && !forzar) {
      return Promise.reject(new Error('El dato actual está verificado: un dato no verificado no lo reemplaza sin forzar.'));
    }
    const datos = { ...c.datos_propuestos };
    if (actual) Object.assign(actual, datos, { updated_at: ahora(), local: true });
    else d[tabla].push({ id: c.clave ?? uid(), local: true, activo: true, modalidades: [], sedes: [], jornadas: [], ...datos, created_at: ahora() });
    Object.assign(c, { estado: 'aprobado', revisado_at: ahora(), comentario });
    registrar(tabla, c.entidad_id, actual ? 'update' : 'insert');
    guardar();
    return r(true);
  },
  rechazar: (id, comentario) => { const c = cargar().cambios.find((x) => x.id === id); Object.assign(c, { estado: 'rechazado', revisado_at: ahora(), comentario }); guardar(); return r(null); },
  proponer: (c) => { cargar().cambios.unshift({ id: uid(), estado: 'pendiente', detectado_at: ahora(), ...c }); guardar(); return r(null); },
  registro: () => r(cargar().registro),
};

const conCarrera = (p, campos) => ({ ...p, carreras: p.carrera_id ? carreraDe(p.carrera_id, campos) : null });
export const postulantes = {
  lista: () => r(cargar().postulantes.map((p) => conCarrera(p, ['nombre', 'institucion'])).sort((a, b) => String(b.updated_at).localeCompare(a.updated_at))),
  uno: (id) => { const p = cargar().postulantes.find((x) => x.id === id); return p ? r(conCarrera(p)) : Promise.reject(new Error('Postulante no encontrado')); },
  buscarDuplicado: ({ id, rut, email, telefono }) => {
    const rr = normalizarRut(rut);
    const e = email?.trim().toLowerCase();
    const nueve = (x) => String(x ?? '').replace(/\D/g, '').slice(-9); // +56 9…, 569… y 9… son el mismo número
    const t = nueve(telefono);
    if (!rr && !e && !t) return r([]);
    return r(cargar().postulantes.filter((p) => p.id !== id && ((rr && p.rut === rr) || (e && p.email?.toLowerCase() === e) || (t.length === 9 && (nueve(p.telefono) === t || nueve(p.telefono2) === t))))
      .map(({ id: i, nombre, rut: ru, email: em, telefono: te }) => ({ id: i, nombre, rut: ru, email: em, telefono: te })));
  },
  guardar: (p) => {
    const fila = { ...p, rut: normalizarRut(p.rut), ...(p.nombre ? { nombre: capitalizar(p.nombre) } : {}) };
    delete fila.carreras;
    for (const k of Object.keys(fila)) if (fila[k] === '') fila[k] = null;
    const x = upsert('postulantes', fila, fila.id ? {} : { owner: 'local' }); avisarCambio(); return x;
  },
  borrar: (id) => borrar('postulantes', id),
};

const nombreDe = (pid) => ({ nombre: cargar().postulantes.find((x) => x.id === pid)?.nombre ?? '(eliminado)' });
export const interacciones = {
  de: (pid) => r(cargar().interacciones.filter((i) => i.postulante_id === pid).sort((a, b) => b.created_at.localeCompare(a.created_at))),
  recientes: () => r([...cargar().interacciones].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 15).map((i) => ({ ...i, postulantes: nombreDe(i.postulante_id) }))),
  // Última gestión de cada postulante (para la planilla de seguimiento).
  conteos: () => { const m = {}; for (const i of cargar().interacciones) m[i.postulante_id] = (m[i.postulante_id] ?? 0) + 1; return r(m); },
  // Clientes que alguna vez te escribieron: fecha de su último mensaje (filtro «Me escribieron», 30-12-2026).
  escribieron: () => { const m = {}; for (const i of cargar().interacciones) if (i.entrante || /cliente escribi|te escribi|respondi[oó] el cliente|mensaje del cliente/i.test(i.asunto || '')) { if (!m[i.postulante_id] || i.created_at > m[i.postulante_id]) m[i.postulante_id] = i.created_at; } return r(m); },
  ultimas: () => { const m = {}; for (const i of cargar().interacciones) if (!m[i.postulante_id] || i.created_at > m[i.postulante_id].created_at) m[i.postulante_id] = i; return r(m); },
  registrar: (i) => { const x = upsert('interacciones', i, { owner: 'local' }); avisarCambio(); return x; },
  // Todas las gestiones con el nombre del postulante (vista «Actividad»).
  todas: () => { const d = cargar(); const pm = new Map(d.postulantes.map((p) => [p.id, p])); return r([...d.interacciones].sort((a, b) => b.created_at.localeCompare(a.created_at)).map((i) => ({ ...i, postulante: pm.get(i.postulante_id) ?? null }))); },
};

export const propuestas = {
  de: (pid) => r(cargar().propuestas.filter((p) => p.postulante_id === pid).sort((a, b) => b.created_at.localeCompare(a.created_at))),
  todas: () => r([...cargar().propuestas].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 100).map((p) => ({ ...p, postulantes: nombreDe(p.postulante_id) }))),
  una: (id) => { const p = cargar().propuestas.find((x) => x.id === id); return p ? r({ ...p, postulantes: cargar().postulantes.find((x) => x.id === p.postulante_id) ?? null }) : Promise.reject(new Error('Propuesta no encontrada')); },
  guardar: (p) => upsert('propuestas', p, { owner: 'local' }),
};

export const plantillas = {
  lista: () => r([...cargar().plantillas].sort((a, b) => porTexto('canal')(a, b) || porTexto('categoria')(a, b) || porTexto('nombre')(a, b))),
  guardar: (p) => upsert('plantillas', p, p.id ? {} : { owner: 'local' }),
  borrar: (id) => borrar('plantillas', id),
};

export const perfil = {
  mio: () => r(cargar().perfil),
  guardar: (p) => { const d = cargar(); d.perfil = { ...d.perfil, ...p, rol: d.perfil.rol, id: d.perfil.id }; guardar(); return r(d.perfil); },
};

const sinNube = () => Promise.reject(new Error('Subir archivos requiere almacenamiento en la nube. En esta versión guárdalos en tu OneDrive.'));
export const documentos = { lista: () => r([]), subir: sinNube, url: sinNube };
