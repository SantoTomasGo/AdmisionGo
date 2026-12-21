(() => {
  'use strict';
  if (window.__ADMISIONGO_CRM_STOL__) return;
  window.__ADMISIONGO_CRM_STOL__ = true;

  const ADMISIONGO = 'https://santotomasgo.github.io/AdmisionGo/atender';
  const phoneRe = /(?:\+?56\s?)?9[\s-]?\d{4}[\s-]?\d{4}/;
  const emailRe = /[\w.+-]+@[\w-]+\.[\w.-]+/;
  const clean = (value) => String(value ?? '').replace(/\s+/g, ' ').trim();
  const firstMatch = (value, re) => clean(value.match(re)?.[0] ?? '');
  const capsule = document.createElement('aside');
  capsule.id = 'admisiongo-crm-status';
  capsule.textContent = 'AdmisionGo · CRM listo';
  Object.assign(capsule.style, { position: 'fixed', right: '18px', bottom: '68px', zIndex: '2147483647', width: '300px', padding: '10px 12px', borderRadius: '10px', background: '#004f45', color: '#fff', font: '13px Arial,sans-serif', boxShadow: '0 4px 18px #0004' });
  document.documentElement.appendChild(capsule);
  const setCapsule = (stage, detail = '') => { capsule.textContent = detail ? `${stage}: ${detail}` : stage; capsule.style.background = stage === 'error' ? '#8b1e2d' : '#004f45'; };
  chrome.runtime.onMessage.addListener((message) => {
    if (message?.tipo === 'st-stage') setCapsule(message.stage, message.detail);
  });

  function nextValue(lines, label) {
    const index = lines.findIndex((line) => line.toLowerCase() === label.toLowerCase());
    return index >= 0 ? lines.slice(index + 1).find(Boolean) ?? '' : '';
  }

  function leadFromText(raw, nameHint = '') {
    const lines = String(raw || '').split(/\r?\n/).map(clean).filter(Boolean);
    const name = clean(nameHint || lines[0]);
    const text = lines.join('\n');
    const email = firstMatch(text, emailRe);
    const telefono = firstMatch(text, phoneRe).replace(/[\s-]/g, '');
    const fuente = clean(text.match(/Fuente:\s*([^\n]+)/i)?.[1]);
    const carrera = nextValue(lines, 'Carrera de Interés');
    const fechaOriginal = text.match(/Fecha de creación original:\s*(\d{1,2})[-/](\d{1,2})[-/](\d{4})/i);
    const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
    const mes_interes = fechaOriginal ? meses[Number(fechaOriginal[2]) - 1] : '';
    const estado = lines.find((line) => /^(Nuevo|Contactado|En Proceso|Reasignación Histórica|No interesado|Matriculado|Finalizado)$/i.test(line)) ?? '';
    if (!name || !telefono) return null;
    return { nombre: name, telefono, email, carrera, mes_interes, estado, fuente, detalleVisible: text.slice(0, 30000) };
  }

  function leadFromDialog(dialog) {
    return leadFromText(dialog.innerText || '', dialog.querySelector('h2')?.textContent);
  }

  function mensajeRemarketing(lead) {
    const carrera = lead.carrera ? ` la carrera de *${lead.carrera}*` : '';
    return `Te contacto para retomar tu interés en Santo Tomás${carrera}. Quiero ayudarte con información actualizada, resolver tus dudas y orientarte con los próximos pasos. ¿Te gustaría que te envíe la propuesta y los requisitos?`;
  }

  function mapearEnSegundoPlano(lead) {
    setCapsule('CRM detectado', `${lead.nombre} · guardando ficha`);
    chrome.runtime.sendMessage({ tipo: 'st-crm-lead', lead, origen: location.href }).catch(() => {});
  }

  function abrirAdmisionGo(lead) {
    setCapsule('CRM mapeado', 'enviando a AdmisionGo');
    chrome.runtime.sendMessage({ tipo: 'st-open-admisiongo', lead, origen: location.href }).catch(() => {});
  }

  function mapearActual() {
    const dialog = document.querySelector('[role="dialog"], [aria-modal="true"]');
    const seleccion = window.getSelection()?.toString().trim();
    const lead = dialog ? leadFromDialog(dialog) : leadFromText(seleccion);
    if (!lead) {
      alert('Selecciona el panel completo del lead y vuelve a presionar Ctrl+Shift+A.');
      return;
    }
    mapearEnSegundoPlano(lead);
    abrirAdmisionGo(lead);
  }

  function instalarBotonRespaldo() {
    if (document.querySelector('[data-admisiongo-crm-fallback]')) return;
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.dataset.admisiongoCrmFallback = 'true';
    boton.textContent = 'Mapear CRM → AdmisionGo';
    boton.title = 'También puedes seleccionar el panel y usar Ctrl+Shift+A';
    Object.assign(boton.style, { position: 'fixed', right: '18px', bottom: '18px', zIndex: '2147483647', padding: '10px 13px', border: 0, borderRadius: '9px', background: '#004f45', color: '#fff', font: '600 13px Arial,sans-serif', cursor: 'pointer', boxShadow: '0 3px 14px #0004' });
    boton.addEventListener('click', mapearActual);
    document.documentElement.appendChild(boton);
  }

  function instalarBoton() {
    const dialog = document.querySelector('[role="dialog"]');
    if (!dialog || dialog.querySelector('[data-admisiongo-crm]')) return;
    const lead = leadFromDialog(dialog);
    if (!lead) return;
    const key = `${lead.telefono}|${lead.email}|${lead.carrera}`;
    if (dialog.dataset.admisiongoLeadKey !== key) {
      dialog.dataset.admisiongoLeadKey = key;
      mapearEnSegundoPlano(lead);
    }
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.dataset.admisiongoCrm = 'true';
    boton.textContent = 'Enviar a AdmisionGo';
    Object.assign(boton.style, { margin: '10px 0', padding: '9px 12px', border: 0, borderRadius: '8px', background: '#004f45', color: '#fff', fontWeight: '600', cursor: 'pointer' });
    boton.title = 'Prepara un mensaje de remarketing con los datos de este lead';
    boton.addEventListener('click', () => { boton.disabled = true; boton.textContent = 'Abriendo AdmisionGo…'; abrirAdmisionGo(lead); });
    const heading = dialog.querySelector('h2');
    (heading?.parentElement ?? dialog).appendChild(boton);
  }

  new MutationObserver(instalarBoton).observe(document.body, { childList: true, subtree: true });
  document.addEventListener('keydown', (event) => {
    if (event.ctrlKey && event.shiftKey && event.key.toLowerCase() === 'a') { event.preventDefault(); mapearActual(); }
  });
  instalarBotonRespaldo();
  instalarBoton();
})();
