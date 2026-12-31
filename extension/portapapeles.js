chrome.runtime.onMessage.addListener((m, _s, responder) => {
  if (m?.tipo !== 'st-portapapeles-off') return false;
  const t = document.getElementById('t');
  t.value = ''; t.focus();
  document.execCommand('paste');
  responder({ ok: true, texto: t.value });
  return false;
});
