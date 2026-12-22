// Contexto (área) de una carrera, para la foto de respaldo de la ficha y el banner del correo.
// Cuatro áreas con su foto en public/banners/contexto/<area>.jpg (solo personas, sin logos).
// El orden importa: la primera que coincide gana; lo que no calza va a "general".
// La foto de salud muestra ropa clínica: solo para carreras de salud (las sociales van a "general").
export const CONTEXTOS = [
  ['salud-ciencias-sociales', /enfermer|salud|kinesi|nutrici|odonto|fonoaudi|terapia|farmac|laboratorio|radiolog|param[eé]dic|podolog|obstetr|medic/i],
  ['tecnologia-ingenieria', /inform[aá]tic|program|ingenier|automatiz|electr[oó]n|el[eé]ctric|mec[aá]nic|miner|redes|ciberseg|datos|inteligencia artificial|construcci|industrial|telecom|computaci|software|log[ií]stic|prevenci[oó]n de riesgos/i],
  ['administracion-educacion', /administra|contab|contador|auditor|gesti[oó]n|negocio|comercial|marketing|recursos humanos|finanz|secretar|educaci|p[aá]rvul|pedagog/i],
  ['general', /./],
];
export const contextoCarrera = (nombre = '') => CONTEXTOS.find(([, re]) => re.test(nombre))?.[0] ?? 'general';
export const rutaContexto = (contexto) => `banners/contexto/${contexto}.jpg`;
