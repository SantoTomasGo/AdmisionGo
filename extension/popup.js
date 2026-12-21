// Acceso rápido de la extensión: postulantes, carreras, mensajes y gestiones sin abrir la plataforma.
// Los datos vienen de la plataforma (la copia la deja el content script); lo que se registra aquí
// se guarda como "pendiente" y la plataforma lo incorpora apenas está abierta.
import { abrirPlataforma } from './lib/plataforma.js';
import { portapapeles } from './lib/conectores.js';
import { normalizarRut, validarRut } from './lib/rut.js';
import { TIPOS, generar, llevaFicha } from './lib/mensajes.js';
import { componerFicha, blobABase64 } from './lib/ficha.js';
import { PLATAFORMA } from './lib/plataforma.js';
import { DESC } from './lib/descuentos.js';
import { calcular } from './lib/propuesta.js';
import { elegirValor, duracionTexto } from './lib/plantillas.js';
import { normalizarTexto, pesos, telefonoWhatsApp, fechaHora, ESTADOS_POSTULANTE, ESTADOS_DATO, INSTITUCIONES } from './lib/formato.js';
import { generoPostulante } from './lib/nombres.js';

const $ = (id) => document.getElementById(id);
const vista = $('vista');
const CANAL = { whatsapp: 'WhatsApp', outlook: 'Correo', llamada: 'Llamada', nota: 'Nota', sistema: 'Registro' };
const TIPOS_RAPIDOS = ['propuesta', 'seguimiento', 'primer_contacto', 'presentacion_carrera', 'matricula', 'beneficios', 'consultas', 'objeciones', 'reactivacion', 'recordatorio', 'cierre'];

// ---------- utilidades ----------
function h(tag, attrs = {}, ...hijos) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs ?? {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of hijos.flat(Infinity)) if (c !== null && c !== undefined && c !== false) el.append(c.nodeType ? c : String(c));
  return el;
}
// replaceChildren sin "false" ni listas anidadas.
const poner = (el, ...hijos) => el.replaceChildren(...hijos.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false));
let tMsg;
const aviso = (t) => { $('msg').textContent = t; $('msg').classList.add('ver'); clearTimeout(tMsg); tMsg = setTimeout(() => $('msg').classList.remove('ver'), 3200); };
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const vistaWsp = (t) => esc(t).replace(/\*([^*\n]+)\*/g, '<b>$1</b>').replace(/(^|\s)_([^_\n]+)_/g, '$1<i>$2</i>').replace(/~([^~\n]+)~/g, '<s>$1</s>');
const limpio = (t) => String(t ?? '').replace(/\*([^*\n]+)\*/g, '$1').replace(/(^|\s)_([^_\n]+)_/g, '$1$2').replace(/~([^~\n]+)~/g, '$1');
const uid = () => crypto.randomUUID();
const ir = (ruta) => abrirPlataforma(ruta).then(() => window.close());

async function copiarTexto(t) { try { await navigator.clipboard.writeText(t); return true; } catch { return false; } }
async function copiarHtml(html, texto) {
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([texto], { type: 'text/plain' }) })]);
    return true;
  } catch { return copiarTexto(texto); }
}

// ---------- datos ----------
let db = null;
function aplicar(d, op) {
  if (op.op === 'interaccion') { if (!d.interacciones.some((i) => i.id === op.fila.id)) d.interacciones.push({ created_at: op.fecha, ...op.fila }); }
  else if (op.op === 'postulante') { const p = d.postulantes.find((x) => x.id === op.id); if (p) Object.assign(p, op.cambios, { updated_at: op.fecha }); }
}
async function cargar() {
  const { datos, pendientes = [] } = await chrome.storage.local.get(['datos', 'pendientes']);
  try { db = datos ? JSON.parse(datos) : null; } catch { db = null; }
  if (db) for (const op of pendientes) aplicar(db, op);
}
async function encolar(op) {
  const o = { uid: uid(), fecha: new Date().toISOString(), ...op };
  const { pendientes = [] } = await chrome.storage.local.get('pendientes');
  await chrome.storage.local.set({ pendientes: [...pendientes, o] });
  aplicar(db, o);
}
const carreraDe = (id) => db.carreras.find((c) => c.id === id) ?? null;
const valoresDe = (id) => (db.valores ?? []).filter((v) => v.carrera_id === id);
const historial = (pid) => db.interacciones.filter((i) => !pid || i.postulante_id === pid).sort((a, b) => String(b.created_at).localeCompare(a.created_at));
const nombreDe = (pid) => db.postulantes.find((p) => p.id === pid)?.nombre ?? '';

// ---------- pantallas ----------
function movimiento(m, conNombre) {
  return h('li', { class: 'mov', onclick: conNombre ? () => verPostulante(m.postulante_id) : null },
    h('span', { class: `canal ${m.canal}` }, CANAL[m.canal] ?? m.canal),
    h('div', {}, conNombre && h('b', {}, nombreDe(m.postulante_id)), h('p', {}, limpio(m.asunto || m.contenido).slice(0, 90)), h('small', {}, fechaHora(m.created_at))));
}

function inicio() {
  $('q').value = '';
  const fin = new Date(); fin.setHours(23, 59, 59, 999);
  const hoy = db ? db.postulantes.filter((p) => p.proximo_seguimiento && new Date(p.proximo_seguimiento) <= fin && !['matriculado', 'descartado'].includes(p.estado))
    .sort((a, b) => a.proximo_seguimiento.localeCompare(b.proximo_seguimiento)) : [];
  const ult = db ? historial().slice(0, 5) : [];
  poner(vista, 
    !db && h('section', { class: 'tarjeta' }, h('h2', {}, 'Conecta tus datos'), h('p', {}, 'Abre la plataforma una vez y aquí verás tus postulantes, carreras y mensajes.'), h('button', { class: 'pri', onclick: () => ir('') }, 'Abrir la plataforma')),
    db && h('div', { class: 'accesos' },
      h('button', { onclick: () => ir('atender') }, h('b', {}, 'Enviar información'), h('span', {}, 'Propuesta, WhatsApp o correo')),
      h('button', { onclick: () => listaPostulantes() }, h('b', {}, 'Mis postulantes'), h('span', {}, `${db.postulantes.length} registrados`))),
    hoy.length > 0 && h('section', { class: 'tarjeta' }, h('h2', {}, `Para contactar hoy (${hoy.length})`), h('ul', { class: 'lista' }, hoy.slice(0, 5).map(filaPostulante))),
    ult.length > 0 && h('section', { class: 'tarjeta' }, h('h2', {}, 'Últimos movimientos'), h('ul', { class: 'lista' }, ult.map((m) => movimiento(m, true)))),
    pegarDatos(),
  );
}

function pegarDatos() {
  let datos = {};
  const chips = h('div', { class: 'chips' });
  const ta = h('textarea', { rows: 3, placeholder: 'Pega aquí los datos que copiaste del correo, CRM o WhatsApp', oninput: () => {
    datos = portapapeles.extraerDeTexto(ta.value);
    const et = { nombre: 'Nombre', rut: 'RUT', telefono: 'Teléfono', email: 'Correo' };
    chips.replaceChildren(...Object.entries(et).filter(([k]) => datos[k]).map(([k, t]) => h('span', {}, `${t}: ${datos[k]}`)));
  } });
  return h('section', { class: 'tarjeta' }, h('h2', {}, '¿Tienes los datos de un cliente copiados?'), ta, chips,
    h('button', { class: 'pri', onclick: () => {
      if (!ta.value.trim()) return aviso('Pega primero los datos del cliente');
      if (datos.rut && !validarRut(datos.rut)) return aviso('El RUT copiado no es válido');
      const q = new URLSearchParams(Object.entries({ ...datos, rut: datos.rut ? normalizarRut(datos.rut) : '' }).filter(([, v]) => v));
      ir(`atender?${q}`);
    } }, 'Preparar propuesta con estos datos'));
}

function filaPostulante(p) {
  const c = carreraDe(p.carrera_id);
  return h('li', { class: 'item', onclick: () => verPostulante(p.id) },
    h('div', {}, h('b', {}, p.nombre), h('span', {}, [c?.nombre, p.telefono].filter(Boolean).join(' · ') || 'Sin carrera elegida')),
    h('em', { class: `etapa e-${p.estado ?? 'nuevo'}` }, ESTADOS_POSTULANTE[p.estado ?? 'nuevo'] ?? p.estado));
}

function filaCarrera(c) {
  return h('li', { class: 'item', onclick: () => verCarrera(c.id) },
    h('div', {}, h('b', {}, c.nombre), h('span', {}, [INSTITUCIONES[c.institucion] ?? c.institucion, duracionTexto(c)].filter(Boolean).join(' · '))),
    h('em', { class: 'inst' }, c.institucion));
}

function listaPostulantes() {
  const l = [...db.postulantes].sort((a, b) => String(b.updated_at).localeCompare(a.updated_at));
  poner(vista, volver(), h('section', { class: 'tarjeta' }, h('h2', {}, 'Mis postulantes'),
    l.length ? h('ul', { class: 'lista' }, l.slice(0, 40).map(filaPostulante)) : h('p', {}, 'Aún no registras postulantes. Se guardan solos al enviarles información.'),
    h('button', { onclick: () => ir('postulantes') }, 'Ver todos en la plataforma')));
}

function buscar(texto) {
  const n = normalizarTexto(texto);
  if (!n) return inicio();
  if (!db) return;
  const ps = db.postulantes.filter((p) => normalizarTexto(`${p.nombre} ${p.rut ?? ''} ${p.telefono ?? ''} ${p.email ?? ''}`).includes(n)).slice(0, 6);
  const cs = db.carreras.filter((c) => c.activo !== false && normalizarTexto(`${c.nombre} ${c.titulo ?? ''} ${c.institucion}`).includes(n)).slice(0, 8);
  poner(vista, 
    ps.length > 0 && h('section', { class: 'tarjeta' }, h('h2', {}, 'Postulantes'), h('ul', { class: 'lista' }, ps.map(filaPostulante))),
    cs.length > 0 && h('section', { class: 'tarjeta' }, h('h2', {}, 'Carreras'), h('ul', { class: 'lista' }, cs.map(filaCarrera))),
    !ps.length && !cs.length && h('section', { class: 'tarjeta' }, h('p', {}, `No encontré “${texto}”.`),
      h('button', { class: 'pri', onclick: () => ir(`atender?nombre=${encodeURIComponent(texto)}`) }, `Registrar a “${texto}” y enviarle información`)),
  );
}

const volver = () => h('button', { class: 'volver', onclick: () => inicio() }, '‹ Volver');

function verCarrera(id) {
  const c = carreraDe(id);
  const v = elegirValor(valoresDe(id), {});
  const k = calcular(v, {});
  const datos = [['Institución', INSTITUCIONES[c.institucion] ?? c.institucion], ['Título', c.titulo], ['Duración', duracionTexto(c)], ['Modalidad', c.modalidades?.join(', ')], ['Jornada', c.jornadas?.join(', ')]].filter(([, x]) => x);
  const resumen = [c.nombre, ...datos.map(([a, b]) => `${a}: ${b}`), v && k && `Matrícula: ${pesos(v.matricula)}`, v && k && `Arancel anual: ${pesos(v.arancel_anual)}`, k?.cuota && `Mensualidad: ${pesos(k.cuota)} x ${k.cuotas}`].filter(Boolean).join('\n');
  poner(vista, volver(), h('section', { class: 'tarjeta' },
    h('h1', {}, c.nombre),
    h('dl', { class: 'datos' }, datos.map(([a, b]) => [h('dt', {}, a), h('dd', {}, b)])),
    v ? h('div', { class: 'valores' },
      h('div', {}, h('span', {}, 'Matrícula'), h('b', {}, pesos(v.matricula) ?? 'Por confirmar')),
      h('div', {}, h('span', {}, 'Arancel anual'), h('b', {}, pesos(v.arancel_anual) ?? 'Por confirmar')),
      k?.cuota && h('div', { class: 'dest' }, h('span', {}, 'Mensualidad'), h('b', {}, `${pesos(k.cuota)} x ${k.cuotas}`)),
      h('small', {}, [ESTADOS_DATO[v.estado]?.etiqueta, v.anio && `Año ${v.anio}`].filter(Boolean).join(' · ')))
      : h('p', { class: 'nota' }, 'Los valores de esta carrera no son públicos. Confírmalos antes de enviar una propuesta.'),
    h('div', { class: 'botones' },
      h('button', { class: 'pri', onclick: () => ir(`atender?c=${encodeURIComponent(id)}`) }, 'Enviar a un postulante'),
      h('button', { onclick: async () => aviso((await copiarTexto(resumen)) ? 'Resumen copiado' : 'No se pudo copiar') }, 'Copiar resumen'),
      c.ficha_url && h('button', { onclick: () => chrome.tabs.create({ url: c.ficha_url }) }, 'Ficha oficial'))));
}

function verPostulante(id) {
  const p = db.postulantes.find((x) => x.id === id);
  if (!p) return inicio();
  const carrera = carreraDe(p.carrera_id);
  const valores = carrera ? valoresDe(carrera.id) : [];
  const est = { canal: telefonoWhatsApp(p.telefono) ? 'whatsapp' : 'outlook', tipo: carrera ? 'propuesta' : 'seguimiento', cond: { descArancel: '', descMatricula: '' }, extra: {} };
  const zona = h('div');
  const nota = h('textarea', { rows: 2, placeholder: 'Ej.: Llamé, pide la malla. Volver a llamar el viernes' });

  async function registrarEnvio(medio, gen) {
    const avanza = est.tipo === 'propuesta' ? 'cotizado' : 'contactado';
    await encolar({ op: 'interaccion', fila: { id: uid(), postulante_id: p.id, canal: medio, tipo: est.tipo, asunto: gen.asunto || TIPOS.find((t) => t.id === est.tipo)?.nombre, contenido: gen.texto } });
    if (!p.estado || ['nuevo', 'contactado'].includes(p.estado)) await encolar({ op: 'postulante', id: p.id, cambios: { estado: avanza } });
  }

  function pintar() {
    const tiposVisibles = TIPOS.filter((t) => TIPOS_RAPIDOS.includes(t.id) && (!t.necesitaCarrera || carrera));
    if (!tiposVisibles.some((t) => t.id === est.tipo)) est.tipo = tiposVisibles[0].id;
    const gen = generar({ tipo: est.tipo, canal: est.canal, postulante: p, carrera, valores, perfil: db.perfil ?? {}, plantillas: db.plantillas ?? [], condiciones: est.cond, extra: est.extra });
    const vacio = (v) => (Array.isArray(v) ? !v.length : !String(v ?? '').trim());
    const falta = (gen.pide ?? []).filter((x) => !x.opcional && vacio(x.valor));
    const tel = telefonoWhatsApp(p.telefono);
    const valor = est.tipo === 'propuesta' ? elegirValor(valores, {}) : null;

    poner(zona, 
      h('div', { class: 'canales' }, [['whatsapp', 'WhatsApp'], ['outlook', 'Correo Outlook']].map(([c, t]) => h('button', { class: est.canal === c ? 'on' : '', onclick: () => { est.canal = c; pintar(); } }, t))),
      h('label', { class: 'campo' }, '¿Qué le envías?',
        h('select', { onchange: (e) => { est.tipo = e.target.value; pintar(); } }, tiposVisibles.map((t) => h('option', { value: t.id, selected: t.id === est.tipo }, t.nombre)))),
      valor && h('div', { class: 'dos' },
        ...(DESC.aplica(valor)
          ? [h('label', { class: 'campo' }, 'Campaña de arancel', h('select', { onchange: (e) => { est.cond.descArancel = e.target.value; pintar(); } }, DESC.campana_arancel.map((n) => h('option', { value: n ? String(n) : '', ...(Number(est.cond.descArancel || 0) === n ? { selected: true } : {}) }, n ? `${n}%` : 'Sin descuento')))),
            h('label', { class: 'campo' }, h('input', { type: 'checkbox', ...(Number(est.cond.descMatricula) === DESC.matricula_contado.porcentaje ? { checked: true } : {}), onchange: (e) => { est.cond.descMatricula = e.target.checked ? String(DESC.matricula_contado.porcentaje) : ''; pintar(); } }), ` ${DESC.matricula_contado.nombre}`)]
          : [h('label', { class: 'campo' }, 'Descuento arancel %', h('input', { type: 'number', min: 0, max: 100, value: est.cond.descArancel, placeholder: '0', onchange: (e) => { est.cond.descArancel = e.target.value; pintar(); } })),
            h('label', { class: 'campo' }, 'Descuento matrícula %', h('input', { type: 'number', min: 0, max: 100, value: est.cond.descMatricula, placeholder: '0', onchange: (e) => { est.cond.descMatricula = e.target.value; pintar(); } }))])),
      (gen.pide ?? []).map((x) => h('label', { class: 'campo' }, x.label,
        x.opciones
          ? h('div', { class: 'opciones' }, x.opciones.map((o) => {
            const sel = Array.isArray(x.valor) ? x.valor : [];
            return h('label', { class: 'opcion' }, h('input', { type: 'checkbox', checked: sel.includes(o), onchange: (e) => { est.extra[x.id] = e.target.checked ? [...sel, o] : sel.filter((d) => d !== o); pintar(); } }), o);
          }))
          : h(x.largo ? 'textarea' : 'input', { rows: x.largo ? 3 : null, placeholder: x.ejemplo, onchange: (e) => { est.extra[x.id] = e.target.value; pintar(); } }, ...(x.largo ? [String(x.valor ?? '')] : [])))),
      est.canal === 'outlook' && gen.asunto && h('p', { class: 'asunto' }, h('span', {}, 'Asunto: '), gen.asunto),
      est.canal === 'whatsapp'
        ? h('div', { class: 'wsp-fondo' }, h('div', { class: 'burbuja', html: vistaWsp(gen.texto) }))
        : h('div', { class: 'correo', html: gen.html }),
      falta.length > 0 && h('p', { class: 'nota' }, `Completa: ${falta.map((x) => x.label.toLowerCase()).join(', ')}.`),
      h('div', { class: 'botones' },
        est.canal === 'whatsapp'
          ? [
            h('button', { class: 'wsp', disabled: !tel || falta.length > 0, title: tel ? '' : 'Este postulante no tiene teléfono', onclick: async () => {
              await registrarEnvio('whatsapp', gen);
              await copiarTexto(gen.texto);
              aviso('Abriendo el chat en WhatsApp Web…');
              let imagen = null;
              if (llevaFicha(carrera, est.tipo)) {
                aviso('Preparando la ficha de la carrera…');
                const blob = await componerFicha({ carrera, valor: est.tipo === 'propuesta' ? elegirValor(valores, {}) : null, condiciones: est.cond, base: PLATAFORMA, estilo: db.perfil?.estilo_ficha ?? 'B', genero: generoPostulante(p) }).catch(() => null);
                if (blob) imagen = { datos: await blobABase64(blob), tipo: 'image/png', nombre: `${carrera.nombre}.png` };
              }
              chrome.runtime.sendMessage({ tipo: 'st-whatsapp', telefono: p.telefono, texto: gen.texto, imagen }, (r) => aviso(r?.motivo ?? 'Mensaje copiado'));
            } }, 'Enviar por WhatsApp'),
            h('button', { disabled: falta.length > 0, onclick: async () => { if (await copiarTexto(gen.texto)) { await registrarEnvio('whatsapp', gen); aviso('Mensaje copiado'); verPostulante(p.id); } } }, 'Copiar mensaje'),
          ]
          : [
            h('button', { class: 'pri', disabled: falta.length > 0, onclick: async () => { if (await copiarHtml(gen.html, gen.texto)) { await registrarEnvio('outlook', gen); aviso('Correo copiado. En Outlook: Nuevo correo y Ctrl+V'); seguimiento(); } } }, 'Copiar correo para Outlook'),
            gen.asunto && h('button', { onclick: async () => aviso((await copiarTexto(gen.asunto)) ? 'Asunto copiado' : 'No se pudo copiar') }, 'Copiar asunto'),
          ],
        est.tipo === 'propuesta' && carrera && h('button', { onclick: () => ir(`atender?p=${encodeURIComponent(p.id)}&c=${encodeURIComponent(carrera.id)}&tipo=propuesta&canal=${est.canal}`) }, 'Propuesta en PDF')),
      !tel && est.canal === 'whatsapp' && h('p', { class: 'nota' }, 'Para enviar por WhatsApp, agrega su teléfono en la plataforma.'),
    );
  }

  function seguimiento() {
    const caja = h('div', { class: 'hecho' }, h('p', {}, 'Guardado en su historial. ¿Cuándo lo vuelves a contactar?'),
      h('div', { class: 'botones' }, [['Mañana', 1], ['En 3 días', 3], ['En una semana', 7]].map(([t, d]) => h('button', { onclick: async () => {
        const f = new Date(); f.setDate(f.getDate() + d); f.setHours(10, 0, 0, 0);
        await encolar({ op: 'postulante', id: p.id, cambios: { proximo_seguimiento: f.toISOString() } });
        aviso(`Te lo recordaré el ${f.toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' })}`);
        verPostulante(p.id);
      } }, t))));
    zona.append(caja);
  }

  async function gestion(canal) {
    if (!nota.value.trim()) return aviso('Escribe qué pasó en la gestión');
    await encolar({ op: 'interaccion', fila: { id: uid(), postulante_id: p.id, canal, tipo: 'gestion', contenido: nota.value.trim() } });
    aviso('Gestión registrada');
    verPostulante(p.id);
  }

  const hist = historial(p.id).slice(0, 4);
  poner(vista, volver(),
    h('section', { class: 'tarjeta cab-p' },
      h('h1', {}, p.nombre),
      h('p', {}, [carrera?.nombre, ESTADOS_POSTULANTE[p.estado ?? 'nuevo']].filter(Boolean).join(' · ')),
      h('p', { class: 'contacto' }, [p.telefono, p.email].filter(Boolean).join(' · ') || 'Sin teléfono ni correo'),
      h('button', { class: 'link', onclick: () => ir(`postulantes/${encodeURIComponent(p.id)}`) }, 'Abrir su ficha completa')),
    h('section', { class: 'tarjeta' }, h('h2', {}, 'Enviar información'), zona),
    h('section', { class: 'tarjeta' }, h('h2', {}, 'Registrar gestión'), nota,
      h('div', { class: 'botones' }, h('button', { onclick: () => gestion('llamada') }, 'Fue una llamada'), h('button', { onclick: () => gestion('nota') }, 'Guardar como nota'))),
    hist.length > 0 && h('section', { class: 'tarjeta' }, h('h2', {}, 'Últimos movimientos'), h('ul', { class: 'lista' }, hist.map((m) => movimiento(m, false)))),
  );
  pintar();
}

// ---------- arranque ----------
$('abrir').onclick = () => ir('');
let tBus;
$('q').oninput = () => { clearTimeout(tBus); tBus = setTimeout(() => buscar($('q').value.trim()), 120); };
$('q').onkeydown = (e) => { if (e.key === 'Escape' && $('q').value) { e.preventDefault(); inicio(); } };

await cargar();
$('hola').textContent = [db?.perfil?.nombre && `Hola, ${db.perfil.nombre.split(' ')[0]}`, `Versión ${chrome.runtime.getManifest().version}`].filter(Boolean).join(' · ');
$('q').disabled = !db;
inicio();
$('q').focus();

// Versión nueva publicada: solo un aviso. La instala Windows en segundo plano y la extensión la activa
// cuando el ejecutivo no está atendiendo: nunca abre pestañas ni recarga WhatsApp o la plataforma.
const mayor = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0); return false; };
chrome.runtime.sendMessage({ tipo: 'st-revisar-version' }).catch(() => {});
const gestionada = await fetch(chrome.runtime.getURL('actualizador.json')).then((r) => r.ok).catch(() => false);
const { version_web: vweb } = await chrome.storage.local.get('version_web');
async function enDisco() {
  try { const m = await fetch(`${chrome.runtime.getURL('manifest.json')}?v=${Date.now()}`, { cache: 'no-store' }).then((r) => r.json()); return mayor(m.version, chrome.runtime.getManifest().version); } catch { return false; }
}
if (!gestionada) {
  // Copia cargada desde otra carpeta (por ejemplo, un .zip antiguo): no se puede actualizar sola.
  $('nueva').hidden = false;
  $('nueva-t').textContent = 'Esta copia no se actualiza sola. Instálala una vez con el instalador (2 minutos).';
  $('nueva-b').hidden = false;
  $('nueva-b').textContent = 'Ver cómo';
  $('nueva-b').onclick = async () => {
    const [t] = await chrome.tabs.query({ url: `${PLATAFORMA}ext/*` });
    if (t) { await chrome.tabs.update(t.id, { active: true }); await chrome.windows.update(t.windowId, { focused: true }); } else await chrome.tabs.create({ url: `${PLATAFORMA}ext/` });
    window.close();
  };
} else if ((vweb && mayor(vweb, chrome.runtime.getManifest().version)) || await enDisco()) {
  $('nueva').hidden = false;
  $('nueva-t').textContent = `Versión ${vweb ?? 'nueva'} disponible. Se activa sola cuando no estés atendiendo.`;
  $('nueva-b').hidden = false;
  $('nueva-b').textContent = 'Actualizar ahora';
  $('nueva-b').onclick = actualizarAhora;
}

// "Actualizar ahora": si la versión nueva ya está en la carpeta, se activa al instante; si no, se pide a
// Windows que la baje (en segundo plano, sin ventanas) y se activa apenas llega. No abre pestañas ni
// recarga WhatsApp ni la plataforma.
async function actualizarAhora() {
  const b = $('nueva-b');
  b.disabled = true;
  if (await enDisco()) {
    $('nueva-t').textContent = 'Activando la versión nueva…';
    try {
      const r = await chrome.runtime.sendMessage({ tipo: 'st-activar' });
      if (!r?.ok) throw new Error('La extensión no confirmó la activación');
    } catch {
      b.disabled = false;
      $('nueva-t').textContent = 'No se pudo activar. Cierra y vuelve a abrir Edge; luego prueba de nuevo.';
    }
    return;
  }
  $('nueva-t').textContent = 'Descargando… si Edge pregunta por "Admision ST", presiona Abrir.';
  // Chrome no permite que una extensiÃ³n cargada desde ZIP o sin empaquetar
  // reemplace sus propios archivos. Abrimos el instalador oficial.
  await chrome.tabs.create({ url: `${PLATAFORMA}ext/` });
  b.disabled = false;
  return;
  for (let i = 0; i < 60; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    if (await enDisco()) { $('nueva-t').textContent = 'Activando la versión nueva…'; chrome.runtime.sendMessage({ tipo: 'st-activar' }); return; }
  }
  b.disabled = false;
  $('nueva-t').textContent = 'No llegó todavía. Haz doble clic en "Actualizar Admision ST" del escritorio; luego se activa sola.';
}

const [wa] = await chrome.tabs.query({ url: 'https://web.whatsapp.com/*' });
$('wsp').textContent = wa ? 'WhatsApp Web abierto: los mensajes se escriben en esa pestaña.' : 'Abre WhatsApp Web para enviar mensajes sin pestañas nuevas.';
$('wsp').classList.toggle('ok', Boolean(wa));
// Acceso rápido de la extensión: postulantes, carreras, mensajes y gestiones sin abrir la plataforma.
// Los datos vienen de la plataforma (la copia la deja el content script); lo que se registra aquí
// se guarda como "pendiente" y la plataforma lo incorpora apenas está abierta.
import { abrirPlataforma } from './lib/plataforma.js';
import { portapapeles } from './lib/conectores.js';
import { normalizarRut, validarRut } from './lib/rut.js';
import { TIPOS, generar, llevaFicha } from './lib/mensajes.js';
import { componerFicha, blobABase64 } from './lib/ficha.js';
import { PLATAFORMA } from './lib/plataforma.js';
import { DESC } from './lib/descuentos.js';
import { calcular } from './lib/propuesta.js';
import { elegirValor, duracionTexto } from './lib/plantillas.js';
import { normalizarTexto, pesos, telefonoWhatsApp, fechaHora, ESTADOS_POSTULANTE, ESTADOS_DATO, INSTITUCIONES } from './lib/formato.js';
import { generoPostulante } from './lib/nombres.js';

const $ = (id) => document.getElementById(id);
const vista = $('vista');
const CANAL = { whatsapp: 'WhatsApp', outlook: 'Correo', llamada: 'Llamada', nota: 'Nota', sistema: 'Registro' };
const TIPOS_RAPIDOS = ['propuesta', 'seguimiento', 'primer_contacto', 'presentacion_carrera', 'matricula', 'beneficios', 'consultas', 'objeciones', 'reactivacion', 'recordatorio', 'cierre'];

// ---------- utilidades ----------
function h(tag, attrs = {}, ...hijos) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs ?? {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of hijos.flat(Infinity)) if (c !== null && c !== undefined && c !== false) el.append(c.nodeType ? c : String(c));
  return el;
}
// replaceChildren sin "false" ni listas anidadas.
const poner = (el, ...hijos) => el.replaceChildren(...hijos.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false));
let tMsg;
const aviso = (t) => { $('msg').textContent = t; $('msg').classList.add('ver'); clearTimeout(tMsg); tMsg = setTimeout(() => $('msg').classList.remove('ver'), 3200); };
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const vistaWsp = (t) => esc(t).replace(/\*([^*\n]+)\*/g, '<b>$1</b>').replace(/(^|\s)_([^_\n]+)_/g, '$1<i>$2</i>').replace(/~([^~\n]+)~/g, '<s>$1</s>');
const limpio = (t) => String(t ?? '').replace(/\*([^*\n]+)\*/g, '$1').replace(/(^|\s)_([^_\n]+)_/g, '$1$2').replace(/~([^~\n]+)~/g, '$1');
const uid = () => crypto.randomUUID();
const ir = (ruta) => abrirPlataforma(ruta).then(() => window.close());

async function copiarTexto(t) { try { await navigator.clipboard.writeText(t); return true; } catch { return false; } }
async function copiarHtml(html, texto) {
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([texto], { type: 'text/plain' }) })]);
    return true;
  } catch { return copiarTexto(texto); }
}

// ---------- datos ----------
let db = null;
function aplicar(d, op) {
  if (op.op === 'interaccion') { if (!d.interacciones.some((i) => i.id === op.fila.id)) d.interacciones.push({ created_at: op.fecha, ...op.fila }); }
  else if (op.op === 'postulante') { const p = d.postulantes.find((x) => x.id === op.id); if (p) Object.assign(p, op.cambios, { updated_at: op.fecha }); }
}
async function cargar() {
  const { datos, pendientes = [] } = await chrome.storage.local.get(['datos', 'pendientes']);
  try { db = datos ? JSON.parse(datos) : null; } catch { db = null; }
  if (db) for (const op of pendientes) aplicar(db, op);
}
async function encolar(op) {
  const o = { uid: uid(), fecha: new Date().toISOString(), ...op };
  const { pendientes = [] } = await chrome.storage.local.get('pendientes');
  await chrome.storage.local.set({ pendientes: [...pendientes, o] });
  aplicar(db, o);
}
const carreraDe = (id) => db.carreras.find((c) => c.id === id) ?? null;
const valoresDe = (id) => (db.valores ?? []).filter((v) => v.carrera_id === id);
const historial = (pid) => db.interacciones.filter((i) => !pid || i.postulante_id === pid).sort((a, b) => String(b.created_at).localeCompare(a.created_at));
const nombreDe = (pid) => db.postulantes.find((p) => p.id === pid)?.nombre ?? '';

// ---------- pantallas ----------
function movimiento(m, conNombre) {
  return h('li', { class: 'mov', onclick: conNombre ? () => verPostulante(m.postulante_id) : null },
    h('span', { class: `canal ${m.canal}` }, CANAL[m.canal] ?? m.canal),
    h('div', {}, conNombre && h('b', {}, nombreDe(m.postulante_id)), h('p', {}, limpio(m.asunto || m.contenido).slice(0, 90)), h('small', {}, fechaHora(m.created_at))));
}

function inicio() {
  $('q').value = '';
  const fin = new Date(); fin.setHours(23, 59, 59, 999);
  const hoy = db ? db.postulantes.filter((p) => p.proximo_seguimiento && new Date(p.proximo_seguimiento) <= fin && !['matriculado', 'descartado'].includes(p.estado))
    .sort((a, b) => a.proximo_seguimiento.localeCompare(b.proximo_seguimiento)) : [];
  const ult = db ? historial().slice(0, 5) : [];
  poner(vista, 
    !db && h('section', { class: 'tarjeta' }, h('h2', {}, 'Conecta tus datos'), h('p', {}, 'Abre la plataforma una vez y aquí verás tus postulantes, carreras y mensajes.'), h('button', { class: 'pri', onclick: () => ir('') }, 'Abrir la plataforma')),
    db && h('div', { class: 'accesos' },
      h('button', { onclick: () => ir('atender') }, h('b', {}, 'Enviar información'), h('span', {}, 'Propuesta, WhatsApp o correo')),
      h('button', { onclick: () => listaPostulantes() }, h('b', {}, 'Mis postulantes'), h('span', {}, `${db.postulantes.length} registrados`))),
    hoy.length > 0 && h('section', { class: 'tarjeta' }, h('h2', {}, `Para contactar hoy (${hoy.length})`), h('ul', { class: 'lista' }, hoy.slice(0, 5).map(filaPostulante))),
    ult.length > 0 && h('section', { class: 'tarjeta' }, h('h2', {}, 'Últimos movimientos'), h('ul', { class: 'lista' }, ult.map((m) => movimiento(m, true)))),
    pegarDatos(),
  );
}

function pegarDatos() {
  let datos = {};
  const chips = h('div', { class: 'chips' });
  const ta = h('textarea', { rows: 3, placeholder: 'Pega aquí los datos que copiaste del correo, CRM o WhatsApp', oninput: () => {
    datos = portapapeles.extraerDeTexto(ta.value);
    const et = { nombre: 'Nombre', rut: 'RUT', telefono: 'Teléfono', email: 'Correo' };
    chips.replaceChildren(...Object.entries(et).filter(([k]) => datos[k]).map(([k, t]) => h('span', {}, `${t}: ${datos[k]}`)));
  } });
  return h('section', { class: 'tarjeta' }, h('h2', {}, '¿Tienes los datos de un cliente copiados?'), ta, chips,
    h('button', { class: 'pri', onclick: () => {
      if (!ta.value.trim()) return aviso('Pega primero los datos del cliente');
      if (datos.rut && !validarRut(datos.rut)) return aviso('El RUT copiado no es válido');
      const q = new URLSearchParams(Object.entries({ ...datos, rut: datos.rut ? normalizarRut(datos.rut) : '' }).filter(([, v]) => v));
      ir(`atender?${q}`);
    } }, 'Preparar propuesta con estos datos'));
}

function filaPostulante(p) {
  const c = carreraDe(p.carrera_id);
  return h('li', { class: 'item', onclick: () => verPostulante(p.id) },
    h('div', {}, h('b', {}, p.nombre), h('span', {}, [c?.nombre, p.telefono].filter(Boolean).join(' · ') || 'Sin carrera elegida')),
    h('em', { class: `etapa e-${p.estado ?? 'nuevo'}` }, ESTADOS_POSTULANTE[p.estado ?? 'nuevo'] ?? p.estado));
}

function filaCarrera(c) {
  return h('li', { class: 'item', onclick: () => verCarrera(c.id) },
    h('div', {}, h('b', {}, c.nombre), h('span', {}, [INSTITUCIONES[c.institucion] ?? c.institucion, duracionTexto(c)].filter(Boolean).join(' · '))),
    h('em', { class: 'inst' }, c.institucion));
}

function listaPostulantes() {
  const l = [...db.postulantes].sort((a, b) => String(b.updated_at).localeCompare(a.updated_at));
  poner(vista, volver(), h('section', { class: 'tarjeta' }, h('h2', {}, 'Mis postulantes'),
    l.length ? h('ul', { class: 'lista' }, l.slice(0, 40).map(filaPostulante)) : h('p', {}, 'Aún no registras postulantes. Se guardan solos al enviarles información.'),
    h('button', { onclick: () => ir('postulantes') }, 'Ver todos en la plataforma')));
}

function buscar(texto) {
  const n = normalizarTexto(texto);
  if (!n) return inicio();
  if (!db) return;
  const ps = db.postulantes.filter((p) => normalizarTexto(`${p.nombre} ${p.rut ?? ''} ${p.telefono ?? ''} ${p.email ?? ''}`).includes(n)).slice(0, 6);
  const cs = db.carreras.filter((c) => c.activo !== false && normalizarTexto(`${c.nombre} ${c.titulo ?? ''} ${c.institucion}`).includes(n)).slice(0, 8);
  poner(vista, 
    ps.length > 0 && h('section', { class: 'tarjeta' }, h('h2', {}, 'Postulantes'), h('ul', { class: 'lista' }, ps.map(filaPostulante))),
    cs.length > 0 && h('section', { class: 'tarjeta' }, h('h2', {}, 'Carreras'), h('ul', { class: 'lista' }, cs.map(filaCarrera))),
    !ps.length && !cs.length && h('section', { class: 'tarjeta' }, h('p', {}, `No encontré “${texto}”.`),
      h('button', { class: 'pri', onclick: () => ir(`atender?nombre=${encodeURIComponent(texto)}`) }, `Registrar a “${texto}” y enviarle información`)),
  );
}

const volver = () => h('button', { class: 'volver', onclick: () => inicio() }, '‹ Volver');

function verCarrera(id) {
  const c = carreraDe(id);
  const v = elegirValor(valoresDe(id), {});
  const k = calcular(v, {});
  const datos = [['Institución', INSTITUCIONES[c.institucion] ?? c.institucion], ['Título', c.titulo], ['Duración', duracionTexto(c)], ['Modalidad', c.modalidades?.join(', ')], ['Jornada', c.jornadas?.join(', ')]].filter(([, x]) => x);
  const resumen = [c.nombre, ...datos.map(([a, b]) => `${a}: ${b}`), v && k && `Matrícula: ${pesos(v.matricula)}`, v && k && `Arancel anual: ${pesos(v.arancel_anual)}`, k?.cuota && `Mensualidad: ${pesos(k.cuota)} x ${k.cuotas}`].filter(Boolean).join('\n');
  poner(vista, volver(), h('section', { class: 'tarjeta' },
    h('h1', {}, c.nombre),
    h('dl', { class: 'datos' }, datos.map(([a, b]) => [h('dt', {}, a), h('dd', {}, b)])),
    v ? h('div', { class: 'valores' },
      h('div', {}, h('span', {}, 'Matrícula'), h('b', {}, pesos(v.matricula) ?? 'Por confirmar')),
      h('div', {}, h('span', {}, 'Arancel anual'), h('b', {}, pesos(v.arancel_anual) ?? 'Por confirmar')),
      k?.cuota && h('div', { class: 'dest' }, h('span', {}, 'Mensualidad'), h('b', {}, `${pesos(k.cuota)} x ${k.cuotas}`)),
      h('small', {}, [ESTADOS_DATO[v.estado]?.etiqueta, v.anio && `Año ${v.anio}`].filter(Boolean).join(' · ')))
      : h('p', { class: 'nota' }, 'Los valores de esta carrera no son públicos. Confírmalos antes de enviar una propuesta.'),
    h('div', { class: 'botones' },
      h('button', { class: 'pri', onclick: () => ir(`atender?c=${encodeURIComponent(id)}`) }, 'Enviar a un postulante'),
      h('button', { onclick: async () => aviso((await copiarTexto(resumen)) ? 'Resumen copiado' : 'No se pudo copiar') }, 'Copiar resumen'),
      c.ficha_url && h('button', { onclick: () => chrome.tabs.create({ url: c.ficha_url }) }, 'Ficha oficial'))));
}

function verPostulante(id) {
  const p = db.postulantes.find((x) => x.id === id);
  if (!p) return inicio();
  const carrera = carreraDe(p.carrera_id);
  const valores = carrera ? valoresDe(carrera.id) : [];
  const est = { canal: telefonoWhatsApp(p.telefono) ? 'whatsapp' : 'outlook', tipo: carrera ? 'propuesta' : 'seguimiento', cond: { descArancel: '', descMatricula: '' }, extra: {} };
  const zona = h('div');
  const nota = h('textarea', { rows: 2, placeholder: 'Ej.: Llamé, pide la malla. Volver a llamar el viernes' });

  async function registrarEnvio(medio, gen) {
    const avanza = est.tipo === 'propuesta' ? 'cotizado' : 'contactado';
    await encolar({ op: 'interaccion', fila: { id: uid(), postulante_id: p.id, canal: medio, tipo: est.tipo, asunto: gen.asunto || TIPOS.find((t) => t.id === est.tipo)?.nombre, contenido: gen.texto } });
    if (!p.estado || ['nuevo', 'contactado'].includes(p.estado)) await encolar({ op: 'postulante', id: p.id, cambios: { estado: avanza } });
  }

  function pintar() {
    const tiposVisibles = TIPOS.filter((t) => TIPOS_RAPIDOS.includes(t.id) && (!t.necesitaCarrera || carrera));
    if (!tiposVisibles.some((t) => t.id === est.tipo)) est.tipo = tiposVisibles[0].id;
    const gen = generar({ tipo: est.tipo, canal: est.canal, postulante: p, carrera, valores, perfil: db.perfil ?? {}, plantillas: db.plantillas ?? [], condiciones: est.cond, extra: est.extra });
    const vacio = (v) => (Array.isArray(v) ? !v.length : !String(v ?? '').trim());
    const falta = (gen.pide ?? []).filter((x) => !x.opcional && vacio(x.valor));
    const tel = telefonoWhatsApp(p.telefono);
    const valor = est.tipo === 'propuesta' ? elegirValor(valores, {}) : null;

    poner(zona, 
      h('div', { class: 'canales' }, [['whatsapp', 'WhatsApp'], ['outlook', 'Correo Outlook']].map(([c, t]) => h('button', { class: est.canal === c ? 'on' : '', onclick: () => { est.canal = c; pintar(); } }, t))),
      h('label', { class: 'campo' }, '¿Qué le envías?',
        h('select', { onchange: (e) => { est.tipo = e.target.value; pintar(); } }, tiposVisibles.map((t) => h('option', { value: t.id, selected: t.id === est.tipo }, t.nombre)))),
      valor && h('div', { class: 'dos' },
        ...(DESC.aplica(valor)
          ? [h('label', { class: 'campo' }, 'Campaña de arancel', h('select', { onchange: (e) => { est.cond.descArancel = e.target.value; pintar(); } }, DESC.campana_arancel.map((n) => h('option', { value: n ? String(n) : '', ...(Number(est.cond.descArancel || 0) === n ? { selected: true } : {}) }, n ? `${n}%` : 'Sin descuento')))),
            h('label', { class: 'campo' }, h('input', { type: 'checkbox', ...(Number(est.cond.descMatricula) === DESC.matricula_contado.porcentaje ? { checked: true } : {}), onchange: (e) => { est.cond.descMatricula = e.target.checked ? String(DESC.matricula_contado.porcentaje) : ''; pintar(); } }), ` ${DESC.matricula_contado.nombre}`)]
          : [h('label', { class: 'campo' }, 'Descuento arancel %', h('input', { type: 'number', min: 0, max: 100, value: est.cond.descArancel, placeholder: '0', onchange: (e) => { est.cond.descArancel = e.target.value; pintar(); } })),
            h('label', { class: 'campo' }, 'Descuento matrícula %', h('input', { type: 'number', min: 0, max: 100, value: est.cond.descMatricula, placeholder: '0', onchange: (e) => { est.cond.descMatricula = e.target.value; pintar(); } }))])),
      (gen.pide ?? []).map((x) => h('label', { class: 'campo' }, x.label,
        x.opciones
          ? h('div', { class: 'opciones' }, x.opciones.map((o) => {
            const sel = Array.isArray(x.valor) ? x.valor : [];
            return h('label', { class: 'opcion' }, h('input', { type: 'checkbox', checked: sel.includes(o), onchange: (e) => { est.extra[x.id] = e.target.checked ? [...sel, o] : sel.filter((d) => d !== o); pintar(); } }), o);
          }))
          : h(x.largo ? 'textarea' : 'input', { rows: x.largo ? 3 : null, placeholder: x.ejemplo, onchange: (e) => { est.extra[x.id] = e.target.value; pintar(); } }, ...(x.largo ? [String(x.valor ?? '')] : [])))),
      est.canal === 'outlook' && gen.asunto && h('p', { class: 'asunto' }, h('span', {}, 'Asunto: '), gen.asunto),
      est.canal === 'whatsapp'
        ? h('div', { class: 'wsp-fondo' }, h('div', { class: 'burbuja', html: vistaWsp(gen.texto) }))
        : h('div', { class: 'correo', html: gen.html }),
      falta.length > 0 && h('p', { class: 'nota' }, `Completa: ${falta.map((x) => x.label.toLowerCase()).join(', ')}.`),
      h('div', { class: 'botones' },
        est.canal === 'whatsapp'
          ? [
            h('button', { class: 'wsp', disabled: !tel || falta.length > 0, title: tel ? '' : 'Este postulante no tiene teléfono', onclick: async () => {
              await registrarEnvio('whatsapp', gen);
              await copiarTexto(gen.texto);
              aviso('Abriendo el chat en WhatsApp Web…');
              let imagen = null;
              if (llevaFicha(carrera, est.tipo)) {
                aviso('Preparando la ficha de la carrera…');
                const blob = await componerFicha({ carrera, valor: est.tipo === 'propuesta' ? elegirValor(valores, {}) : null, condiciones: est.cond, base: PLATAFORMA, estilo: db.perfil?.estilo_ficha ?? 'B', genero: generoPostulante(p) }).catch(() => null);
                if (blob) imagen = { datos: await blobABase64(blob), tipo: 'image/png', nombre: `${carrera.nombre}.png` };
              }
              chrome.runtime.sendMessage({ tipo: 'st-whatsapp', telefono: p.telefono, texto: gen.texto, imagen }, (r) => aviso(r?.motivo ?? 'Mensaje copiado'));
            } }, 'Enviar por WhatsApp'),
            h('button', { disabled: falta.length > 0, onclick: async () => { if (await copiarTexto(gen.texto)) { await registrarEnvio('whatsapp', gen); aviso('Mensaje copiado'); verPostulante(p.id); } } }, 'Copiar mensaje'),
          ]
          : [
            h('button', { class: 'pri', disabled: falta.length > 0, onclick: async () => { if (await copiarHtml(gen.html, gen.texto)) { await registrarEnvio('outlook', gen); aviso('Correo copiado. En Outlook: Nuevo correo y Ctrl+V'); seguimiento(); } } }, 'Copiar correo para Outlook'),
            gen.asunto && h('button', { onclick: async () => aviso((await copiarTexto(gen.asunto)) ? 'Asunto copiado' : 'No se pudo copiar') }, 'Copiar asunto'),
          ],
        est.tipo === 'propuesta' && carrera && h('button', { onclick: () => ir(`atender?p=${encodeURIComponent(p.id)}&c=${encodeURIComponent(carrera.id)}&tipo=propuesta&canal=${est.canal}`) }, 'Propuesta en PDF')),
      !tel && est.canal === 'whatsapp' && h('p', { class: 'nota' }, 'Para enviar por WhatsApp, agrega su teléfono en la plataforma.'),
    );
  }

  function seguimiento() {
    const caja = h('div', { class: 'hecho' }, h('p', {}, 'Guardado en su historial. ¿Cuándo lo vuelves a contactar?'),
      h('div', { class: 'botones' }, [['Mañana', 1], ['En 3 días', 3], ['En una semana', 7]].map(([t, d]) => h('button', { onclick: async () => {
        const f = new Date(); f.setDate(f.getDate() + d); f.setHours(10, 0, 0, 0);
        await encolar({ op: 'postulante', id: p.id, cambios: { proximo_seguimiento: f.toISOString() } });
        aviso(`Te lo recordaré el ${f.toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' })}`);
        verPostulante(p.id);
      } }, t))));
    zona.append(caja);
  }

  async function gestion(canal) {
    if (!nota.value.trim()) return aviso('Escribe qué pasó en la gestión');
    await encolar({ op: 'interaccion', fila: { id: uid(), postulante_id: p.id, canal, tipo: 'gestion', contenido: nota.value.trim() } });
    aviso('Gestión registrada');
    verPostulante(p.id);
  }

  const hist = historial(p.id).slice(0, 4);
  poner(vista, volver(),
    h('section', { class: 'tarjeta cab-p' },
      h('h1', {}, p.nombre),
      h('p', {}, [carrera?.nombre, ESTADOS_POSTULANTE[p.estado ?? 'nuevo']].filter(Boolean).join(' · ')),
      h('p', { class: 'contacto' }, [p.telefono, p.email].filter(Boolean).join(' · ') || 'Sin teléfono ni correo'),
      h('button', { class: 'link', onclick: () => ir(`postulantes/${encodeURIComponent(p.id)}`) }, 'Abrir su ficha completa')),
    h('section', { class: 'tarjeta' }, h('h2', {}, 'Enviar información'), zona),
    h('section', { class: 'tarjeta' }, h('h2', {}, 'Registrar gestión'), nota,
      h('div', { class: 'botones' }, h('button', { onclick: () => gestion('llamada') }, 'Fue una llamada'), h('button', { onclick: () => gestion('nota') }, 'Guardar como nota'))),
    hist.length > 0 && h('section', { class: 'tarjeta' }, h('h2', {}, 'Últimos movimientos'), h('ul', { class: 'lista' }, hist.map((m) => movimiento(m, false)))),
  );
  pintar();
}

// ---------- arranque ----------
$('abrir').onclick = () => ir('');
let tBus;
$('q').oninput = () => { clearTimeout(tBus); tBus = setTimeout(() => buscar($('q').value.trim()), 120); };
$('q').onkeydown = (e) => { if (e.key === 'Escape' && $('q').value) { e.preventDefault(); inicio(); } };

await cargar();
$('hola').textContent = [db?.perfil?.nombre && `Hola, ${db.perfil.nombre.split(' ')[0]}`, `Versión ${chrome.runtime.getManifest().version}`].filter(Boolean).join(' · ');
$('q').disabled = !db;
inicio();
$('q').focus();

// Versión nueva publicada: solo un aviso. La instala Windows en segundo plano y la extensión la activa
// cuando el ejecutivo no está atendiendo: nunca abre pestañas ni recarga WhatsApp o la plataforma.
const mayor = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0); return false; };
chrome.runtime.sendMessage({ tipo: 'st-revisar-version' }).catch(() => {});
const gestionada = await fetch(chrome.runtime.getURL('actualizador.json')).then((r) => r.ok).catch(() => false);
const { version_web: vweb } = await chrome.storage.local.get('version_web');
async function enDisco() {
  try { const m = await fetch(`${chrome.runtime.getURL('manifest.json')}?v=${Date.now()}`, { cache: 'no-store' }).then((r) => r.json()); return mayor(m.version, chrome.runtime.getManifest().version); } catch { return false; }
}
if (!gestionada) {
  // Copia cargada desde otra carpeta (por ejemplo, un .zip antiguo): no se puede actualizar sola.
  $('nueva').hidden = false;
  $('nueva-t').textContent = 'Esta copia no se actualiza sola. Instálala una vez con el instalador (2 minutos).';
  $('nueva-b').hidden = false;
  $('nueva-b').textContent = 'Ver cómo';
  $('nueva-b').onclick = async () => {
    const [t] = await chrome.tabs.query({ url: `${PLATAFORMA}ext/*` });
    if (t) { await chrome.tabs.update(t.id, { active: true }); await chrome.windows.update(t.windowId, { focused: true }); } else await chrome.tabs.create({ url: `${PLATAFORMA}ext/` });
    window.close();
  };
} else if ((vweb && mayor(vweb, chrome.runtime.getManifest().version)) || await enDisco()) {
  $('nueva').hidden = false;
  $('nueva-t').textContent = `Versión ${vweb ?? 'nueva'} disponible. Se activa sola cuando no estés atendiendo.`;
  $('nueva-b').hidden = false;
  $('nueva-b').textContent = 'Actualizar ahora';
  $('nueva-b').onclick = actualizarAhora;
}

// "Actualizar ahora": si la versión nueva ya está en la carpeta, se activa al instante; si no, se pide a
// Windows que la baje (en segundo plano, sin ventanas) y se activa apenas llega. No abre pestañas ni
// recarga WhatsApp ni la plataforma.
async function actualizarAhora() {
  const b = $('nueva-b');
  b.disabled = true;
  if (await enDisco()) { $('nueva-t').textContent = 'Activando la versión nueva…'; chrome.runtime.sendMessage({ tipo: 'st-activar' }); return; }
  $('nueva-t').textContent = 'Descargando… si Edge pregunta por "Admision ST", presiona Abrir.';
  // Chrome no permite que una extensiÃ³n cargada desde ZIP o sin empaquetar
  // reemplace sus propios archivos. Abrimos el instalador oficial.
  await chrome.tabs.create({ url: `${PLATAFORMA}ext/` });
  b.disabled = false;
  return;
  for (let i = 0; i < 60; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    if (await enDisco()) { $('nueva-t').textContent = 'Activando la versión nueva…'; chrome.runtime.sendMessage({ tipo: 'st-activar' }); return; }
  }
  b.disabled = false;
  $('nueva-t').textContent = 'No llegó todavía. Haz doble clic en "Actualizar Admision ST" del escritorio; luego se activa sola.';
}

const [wa] = await chrome.tabs.query({ url: 'https://web.whatsapp.com/*' });
$('wsp').textContent = wa ? 'WhatsApp Web abierto: los mensajes se escriben en esa pestaña.' : 'Abre WhatsApp Web para enviar mensajes sin pestañas nuevas.';
$('wsp').classList.toggle('ok', Boolean(wa));
