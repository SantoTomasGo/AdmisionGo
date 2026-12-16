import { leerConfig } from './lib/config.js';
import { enviarCodigo, verificarCodigo, usuario, rest, cerrarSesion } from './lib/api.js';
import { portapapeles } from './lib/conectores.js';
import { renderizar, construirContexto, paraWhatsApp } from './lib/plantillas.js';
import { normalizarRut, validarRut } from './lib/rut.js';

const $ = (id) => document.getElementById(id);
const msg = (t) => { $('msg').textContent = t; setTimeout(() => { $('msg').textContent = ''; }, 2500); };
const cfg = await leerConfig();

$('abrir').onclick = (e) => { e.preventDefault(); if (cfg.plataformaUrl) chrome.tabs.create({ url: cfg.plataformaUrl }); else chrome.runtime.openOptionsPage(); };
$('ir-opciones').onclick = () => chrome.runtime.openOptionsPage();
$('salir').onclick = async (e) => { e.preventDefault(); await cerrarSesion(); location.reload(); };

if (!cfg.plataformaUrl) { $('sinconfig').hidden = false; }
else if (!cfg.supabaseUrl || !cfg.supabaseAnon) { $('local').hidden = false; $('salir').hidden = true; iniciarLocal(); }
else if (!(await usuario())) { $('login').hidden = false; }
else { $('usuario').textContent = await usuario(); $('app').hidden = false; iniciar(); }

$('enviar').onclick = async () => {
  try { await enviarCodigo($('email').value.trim()); $('codigo').hidden = false; $('verificar').hidden = false; msg('Revisa tu correo'); } catch (e) { msg(e.message); }
};
$('verificar').onclick = async () => {
  try { await verificarCodigo($('email').value.trim(), $('codigo').value.trim()); location.reload(); } catch (e) { msg(e.message); }
};

function iniciar() {
  document.querySelectorAll('nav button').forEach((b) => b.onclick = () => {
    document.querySelectorAll('nav button').forEach((x) => x.classList.toggle('on', x === b));
    for (const t of ['carreras', 'plantillas', 'registrar']) $(`tab-${t}`).hidden = t !== b.dataset.tab;
    if (b.dataset.tab === 'plantillas') cargarPlantillas();
  });

  let timer;
  $('q').oninput = () => { clearTimeout(timer); timer = setTimeout(buscar, 250); };
  $('q').focus();
  $('canal').onchange = cargarPlantillas;
  $('pegar').oninput = () => {
    const d = portapapeles.extraerDeTexto($('pegar').value);
    if (d.nombre) $('r-nombre').value = d.nombre;
    if (d.rut) $('r-rut').value = d.rut;
    if (d.telefono) $('r-tel').value = d.telefono;
    if (d.email) $('r-email').value = d.email;
  };
  $('r-abrir').onclick = () => {
    const q = new URLSearchParams({ nombre: $('r-nombre').value, rut: $('r-rut').value, telefono: $('r-tel').value, email: $('r-email').value, origen: 'Extensión' });
    chrome.tabs.create({ url: `${cfg.plataformaUrl}/#/postulantes/nuevo?${q}` });
  };
  $('r-guardar').onclick = guardarPostulante;
}

async function buscar() {
  const t = $('q').value.trim();
  if (t.length < 2) { $('res').innerHTML = ''; return; }
  try {
    const cs = await rest(`carreras?select=id,institucion,nombre,titulo,duracion_semestres,modalidades,jornadas,sedes,malla_url,estado&activo=eq.true&nombre=ilike.*${encodeURIComponent(t)}*&order=institucion,nombre&limit=15`);
    $('res').innerHTML = '';
    for (const c of cs) {
      const li = document.createElement('li');
      li.innerHTML = `<span class="badge">${c.institucion}</span> <b></b><div class="suave"></div>`;
      li.querySelector('b').textContent = c.nombre;
      li.querySelector('.suave').textContent = [c.duracion_semestres && `${c.duracion_semestres} sem.`, ...(c.modalidades ?? []), ...(c.jornadas ?? [])].filter(Boolean).join(' · ') + (c.estado !== 'verificado' ? ' · datos por verificar' : '');
      const ctx = construirContexto({ carrera: c });
      li.title = 'Clic: copiar resumen · Doble clic: abrir ficha';
      li.onclick = async () => { await navigator.clipboard.writeText(`${c.nombre}\n${ctx.ficha_carrera}${c.malla_url ? `\nMalla: ${c.malla_url}` : ''}`); msg('Resumen copiado'); };
      li.ondblclick = () => chrome.tabs.create({ url: `${cfg.plataformaUrl}/#/catalogo/${c.id}` });
      $('res').appendChild(li);
    }
    if (!cs.length) $('res').innerHTML = '<li class="suave">Sin resultados</li>';
  } catch (e) { msg(e.message); }
}

async function cargarPlantillas() {
  try {
    const canal = $('canal').value;
    const [ts, [perfil]] = await Promise.all([
      rest(`plantillas?select=*&canal=eq.${canal}&order=favorita.desc,categoria,nombre`),
      rest('perfiles?select=*'),
    ]);
    $('tpls').innerHTML = '';
    for (const t of ts) {
      const li = document.createElement('li');
      li.textContent = `${t.favorita ? '★ ' : ''}${t.nombre}`;
      li.onclick = async () => {
        const ctx = construirContexto({ postulante: { nombre: $('nombreP').value }, perfil: perfil ?? {} });
        let texto = renderizar(t.cuerpo, ctx);
        if (canal === 'whatsapp') texto = paraWhatsApp(texto);
        else if (t.asunto) texto = `Asunto: ${renderizar(t.asunto, ctx)}\n\n${texto}`;
        await navigator.clipboard.writeText(texto);
        msg('Plantilla copiada (completa los [campos] faltantes)');
      };
      $('tpls').appendChild(li);
    }
  } catch (e) { msg(e.message); }
}

async function guardarPostulante() {
  const p = { nombre: $('r-nombre').value.trim(), rut: $('r-rut').value.trim(), telefono: $('r-tel').value.trim() || null, email: $('r-email').value.trim() || null, origen: 'Extensión' };
  if (!p.nombre) return msg('Falta el nombre');
  if (p.rut && !validarRut(p.rut)) return msg('RUT no válido');
  p.rut = p.rut ? normalizarRut(p.rut) : null;
  try {
    // Evita duplicados: busca por RUT, correo o teléfono antes de crear.
    const ors = [p.rut && `rut.eq.${p.rut}`, p.email && `email.ilike.${p.email}`, p.telefono && `telefono.eq.${p.telefono}`].filter(Boolean);
    if (ors.length) {
      const dup = await rest(`postulantes?select=id,nombre&or=(${ors.map(encodeURIComponent).join(',')})&limit=1`);
      if (dup.length) { msg(`Ya existe: ${dup[0].nombre}. Abriendo ficha…`); chrome.tabs.create({ url: `${cfg.plataformaUrl}/#/postulantes/${dup[0].id}` }); return; }
    }
    const [nuevo] = await rest('postulantes', { method: 'POST', body: p, prefer: 'return=representation' });
    await rest('interacciones', { method: 'POST', body: { postulante_id: nuevo.id, canal: 'sistema', tipo: 'registro', contenido: 'Registrado desde la extensión' } });
    msg('Postulante guardado');
    for (const id of ['pegar', 'r-nombre', 'r-rut', 'r-tel', 'r-email']) $(id).value = '';
  } catch (e) { msg(e.message); }
}

// Modo local (solo GitHub Pages): la extensión abre la plataforma con los datos precargados.
function iniciarLocal() {
  $('l-q').focus();
  $('l-q').onkeydown = (e) => { if (e.key === 'Enter') chrome.tabs.create({ url: `${cfg.plataformaUrl}/#/catalogo?q=${encodeURIComponent($('l-q').value)}` }); };
  $('l-pegar').oninput = () => {
    const d = portapapeles.extraerDeTexto($('l-pegar').value);
    if (d.nombre) $('l-nombre').value = d.nombre;
    if (d.rut) $('l-rut').value = d.rut;
    if (d.telefono) $('l-tel').value = d.telefono;
    if (d.email) $('l-email').value = d.email;
  };
  $('l-registrar').onclick = () => {
    const rut = $('l-rut').value.trim();
    if (rut && !validarRut(rut)) return msg('RUT no válido');
    const q = new URLSearchParams(Object.entries({ nombre: $('l-nombre').value.trim(), rut: rut ? normalizarRut(rut) : '', telefono: $('l-tel').value.trim(), email: $('l-email').value.trim(), origen: 'Extensión' }).filter(([, v]) => v));
    chrome.tabs.create({ url: `${cfg.plataformaUrl}/#/postulantes/nuevo?${q}` });
  };
}
