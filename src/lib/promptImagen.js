// Prompt para ChatGPT que genera la IMAGEN BASE de una carrera: solo una fotografía, sin texto ni logos.
// La ficha final (logo oficial, textos y valores vigentes) se compone en la plataforma al enviar. Solo usa datos de la ficha (nombre, institución, título, duración,
// modalidad, jornada). Nunca incluye precios, becas ni descuentos, y no dibuja logotipos:
// deja un espacio vacío para insertar el logo oficial.
import { INSTITUCIONES } from './formato.js';

const NO_JORNADA = /^(online|a distancia|selecciona.*)$/i;

// Separa el nombre de la carrera de las etiquetas que tupuedes.cl agrega al nombre.
export function limpiarNombre(nombre = '') {
  let n = nombre;
  const nueva = /\bnueva\s*$/i.test(n);
  n = n.replace(/\s*\bnueva\s*$/i, '');
  const online = /[–-]\s*(carrera\s+)?online\s*$/i.test(n);
  n = n.replace(/\s*[–-]\s*(carrera\s+)?online\s*$/i, '');
  const continuidad = /[–-]\s*plan\s+(de\s+)?(continuidad|prosecución)(\s+de)?\s+estudios/i.test(n);
  n = n.replace(/\s*[–-]\s*plan\s+(de\s+)?(continuidad|prosecución)(\s+de)?\s+estudios\s*$/i, '');
  const advance = /\badvance\s*$/i.test(n);
  return { nombre: n.trim(), nueva, online, continuidad, advance };
}

const ESCENAS = [
  [/automatizaci|instrumentaci|electricidad|electr[oó]nica|mantenimiento/i, 'técnico trabajando en un tablero de control industrial con equipos de automatización'],
  [/gastron/i, 'chef profesional dirigiendo una cocina moderna y luminosa'],
  [/biotecnolog|qu[ií]mic/i, 'profesional en un laboratorio moderno trabajando con equipos científicos'],
  [/turism|hoteler|aerocomercial/i, 'profesional de turismo atendiendo a visitantes en un entorno turístico chileno'],
  [/educaci[oó]n f[ií]sica|deporte|preparador f[ií]sico|preparaci[oó]n f[ií]sica/i, 'entrenador guiando a deportistas en una pista o gimnasio moderno'],
  [/energ[ií]a solar/i, 'técnico instalando paneles solares en un día despejado'],
  [/inteligencia artificial/i, 'profesional joven trabajando con modelos de inteligencia artificial en pantallas con visualizaciones de datos y redes neuronales abstractas'],
  [/ciberseguridad/i, 'especialista en ciberseguridad frente a monitores con paneles de seguridad digital y candados abstractos, ambiente tecnológico en tonos verdes'],
  [/inform[aá]tic|programador|sistemas/i, 'persona programando en un notebook con código en pantalla, escritorio moderno y ordenado'],
  [/marketing|publicidad/i, 'profesional creando una campaña digital con métricas y redes sociales en pantalla'],
  [/finanzas|contad|contabilidad|auditor/i, 'profesional analizando reportes financieros y gráficos en un notebook, oficina luminosa'],
  [/recursos humanos/i, 'profesional de recursos humanos en una entrevista cordial con un postulante en una oficina moderna'],
  [/log[ií]stic/i, 'profesional con tablet supervisando un centro de distribución con estanterías y cajas ordenadas'],
  [/comercio exterior/i, 'profesional revisando operaciones de comercio internacional con contenedores y un puerto de fondo'],
  [/administraci[oó]n p[uú]blica|p[uú]blic[oa]/i, 'profesional atendiendo a la comunidad en un servicio público moderno y cercano'],
  [/administraci[oó]n|empresa|comercial|industrial$/i, 'equipo profesional en una reunión de gestión en una oficina moderna, con gráficos en una pantalla'],
  [/prevenci[oó]n de riesgos/i, 'profesional con casco y chaleco reflectante revisando una lista de seguridad en una faena'],
  [/miner|minas|metal/i, 'técnico con equipo de seguridad en una faena minera del norte de Chile'],
  [/geomensura|topograf/i, 'profesional usando una estación total topográfica en terreno abierto'],
  [/medio ambiente|ambiental/i, 'profesional tomando muestras ambientales en un entorno natural chileno'],
  [/trabajo social|servicio social|asistente social/i, 'profesional del área social conversando con una familia en un centro comunitario, ambiente cálido'],
  [/psicopedagog|educaci[oó]n|p[aá]rvul|pedagog/i, 'educadora acompañando a niños en una sala de clases luminosa y colorida'],
  [/psicolog/i, 'psicóloga en una sesión de conversación tranquila en una consulta luminosa'],
  [/enfermer|cl[ií]nic|salud|biom[eé]dic|farmacia|laborat|tecnolog[ií]a m[eé]dica|kinesio|fonoaudio|nutrici|terapia|podolog|odontolog|dental/i, 'profesional de la salud con uniforme clínico en un entorno de atención moderno y limpio'],
  [/veterinari|pecuari|ganader/i, 'profesional veterinario examinando a un animal con cuidado'],
  [/agr[ií]col|agronom|acu[ií]col/i, 'profesional en terreno agrícola revisando cultivos con una tablet'],
  [/derecho|jur[ií]dic/i, 'profesional del área jurídica revisando documentos en una oficina con libros'],
  [/construcci|civil/i, 'profesional con casco revisando planos en una obra en construcción'],
  [/audiovisual|sonido|animaci|dise[nñ]o|multimedia/i, 'creativo trabajando en un estudio con cámara, pantallas de edición y equipos de audio'],
  [/geolog/i, 'geólogo examinando rocas en un paisaje de cordillera'],
];

export function escenaCarrera(c) {
  const t = `${c.nombre ?? ''} ${c.titulo ?? ''}`;
  const base = ESCENAS.find(([re]) => re.test(t))?.[1] ?? 'adulto que trabaja, concentrado estudiando en un entorno moderno y luminoso';
  return base;
}

function duracion(c) {
  if (c.duracion_bimestres) return `${c.duracion_bimestres} bimestres`;
  if (c.duracion_semestres) return `${c.duracion_semestres} semestres`;
  return null;
}

export function datosLamina(c) {
  const l = limpiarNombre(c.nombre);
  const mods = (c.modalidades ?? []).filter(Boolean);
  const jornadasRaw = (c.jornadas ?? []).filter(Boolean);
  const aDistancia = jornadasRaw.some((j) => /a distancia/i.test(j));
  const online = l.online || (mods.length > 0 && mods.every((m) => m === 'Online')) || jornadasRaw.some((j) => /^online$/i.test(j));
  const modalidad = online ? 'Online' : aDistancia ? 'A distancia' : mods.join(' y ') || null;
  const jornadas = jornadasRaw.filter((j) => !NO_JORNADA.test(j));
  const etiquetas = [l.nueva && 'NUEVA', online ? 'CARRERA ONLINE' : modalidad?.toUpperCase(), l.continuidad && 'PLAN CONTINUIDAD DE ESTUDIOS'].filter(Boolean);
  return {
    nombre: l.nombre,
    institucion: INSTITUCIONES[c.institucion] ?? c.institucion,
    titulo: c.titulo ?? null,
    duracion: duracion(c),
    modalidad,
    jornada: jornadas.length ? jornadas.join(' y ') : null,
    etiqueta: etiquetas.join(' · ') || 'ADMISIÓN 2027',
    online,
    continuidad: l.continuidad || !!c.continuidad_estudios,
  };
}

const q = (s) => `"${s}"`;

export function promptImagen(c, { mujer = false } = {}) {
  const d = datosLamina(c);
  const escena = `${escenaCarrera(c)}${d.online ? '; transmite que estudia online, a su ritmo, desde un notebook en casa o en el trabajo' : ''}`;
  return [
    `Crea UNA fotografía VERTICAL (proporción 2:3) en la máxima calidad y resolución posible. Fotografía realista y profesional, estilo campaña de admisión, luz natural cálida y profundidad de campo suave. Es la imagen base ${mujer ? '(versión mujer) ' : ''}de la carrera ${d.nombre} (${d.institucion}).`,
    ``,
    `ESCENA: ${escena}. ${mujer ? 'La protagonista es una mujer chilena de entre 35 y 50 años, como las profesionales y trabajadoras que se ven en Santiago' : 'El protagonista es un hombre chileno de entre 35 y 50 años, como los profesionales y trabajadores que se ven en Santiago'}: aspecto natural, ropa actual de trabajo u oficina, expresión segura y cercana.`,
    ``,
    `COMPOSICIÓN: la persona y su rostro en el TERCIO SUPERIOR del encuadre, un poco hacia la derecha; la mitad inferior es un fondo limpio y desenfocado, sin objetos llamativos, porque ahí se pondrá texto después.`,
    ``,
    `PROHIBIDO: ningún texto, letra, número, logotipo, escudo, emblema, marca, cartel ni marca de agua. Solo la fotografía.`,
  ].join('\n');
}

// Orden sugerido: primero las carreras online, luego UST, IP y CFT.
export function ordenarParaPrompts(carreras) {
  const orden = { UST: 0, IP: 1, CFT: 2 };
  return [...carreras].sort((a, b) => Number(datosLamina(b).online) - Number(datosLamina(a).online)
    || (orden[a.institucion] ?? 9) - (orden[b.institucion] ?? 9)
    || a.nombre.localeCompare(b.nombre, 'es'));
}
