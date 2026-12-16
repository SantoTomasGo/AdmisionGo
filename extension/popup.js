import { abrirPlataforma } from './lib/plataforma.js';
import { portapapeles } from './lib/conectores.js';
import { normalizarRut, validarRut } from './lib/rut.js';

const $ = (id) => document.getElementById(id);
const msg = (t) => { $('msg').textContent = t; setTimeout(() => { $('msg').textContent = ''; }, 3000); };
let datos = {};

$('abrir').onclick = () => abrirPlataforma().then(() => window.close());

$('pegar').oninput = () => {
  datos = portapapeles.extraerDeTexto($('pegar').value);
  const etiquetas = { nombre: 'Nombre', rut: 'RUT', telefono: 'Teléfono', email: 'Correo' };
  $('detectado').replaceChildren(...Object.entries(etiquetas).filter(([k]) => datos[k]).map(([k, et]) => {
    const s = document.createElement('span');
    s.textContent = `${et}: ${datos[k]}`;
    return s;
  }));
};
$('pegar').focus();

$('propuesta').onclick = async () => {
  if (datos.rut && !validarRut(datos.rut)) return msg('El RUT detectado no es válido');
  const q = new URLSearchParams(Object.entries({ ...datos, rut: datos.rut ? normalizarRut(datos.rut) : '' }).filter(([, v]) => v));
  await abrirPlataforma(`?${q}`);
  window.close();
};

$('q').onkeydown = async (e) => {
  if (e.key !== 'Enter' || !$('q').value.trim()) return;
  await abrirPlataforma(`?programa=${encodeURIComponent($('q').value.trim())}`);
  window.close();
};

const [wa] = await chrome.tabs.query({ url: 'https://web.whatsapp.com/*' });
$('wsp').textContent = wa ? 'WhatsApp Web conectado: los mensajes se abren en esa pestaña.' : 'Abre WhatsApp Web una vez para enviar mensajes sin abrir pestañas nuevas.';
$('wsp').classList.toggle('ok', Boolean(wa));
