// Genera docs/laminas-fotos-chatgpt.md: un prompt por carrera online que todavía no tiene su par de fotos.
// Cada prompt pide UNA imagen horizontal con dos fotos (hombre a la izquierda, mujer a la derecha, misma escena).
// Después: node scripts/recortar-laminas.py <carpeta con las imágenes descargadas>
// Uso: node scripts/laminas-fotos.mjs
import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';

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
  [/psicolog/i, 'psicóloga o psicólogo en una conversación tranquila en una consulta luminosa'],
  [/enfermer|cl[ií]nic|salud|biom[eé]dic|farmacia|laborat|tecnolog[ií]a m[eé]dica|kinesio|fonoaudio|nutrici|terapia|podolog|odontolog|dental/i, 'profesional de la salud con uniforme clínico en un entorno de atención moderno y limpio'],
  [/veterinari|pecuari|ganader/i, 'profesional veterinario examinando a un animal con cuidado'],
  [/agr[ií]col|agronom|acu[ií]col/i, 'profesional en terreno agrícola revisando cultivos con una tablet'],
  [/derecho|jur[ií]dic/i, 'profesional del área jurídica revisando documentos en una oficina con libros'],
  [/construcci|civil/i, 'profesional con casco revisando planos en una obra en construcción'],
  [/audiovisual|sonido|animaci|dise[nñ]o|multimedia/i, 'creativo trabajando en un estudio con cámara, pantallas de edición y equipos de audio'],
  [/geolog/i, 'geólogo examinando rocas en un paisaje de cordillera'],
];

const escena = (p) => ESCENAS.find(([re]) => re.test(`${p.nombre} ${p.titulo ?? ''}`))?.[1] ?? 'profesional concentrado estudiando en un entorno moderno y luminoso';
const INST = { IP: 'Instituto Profesional Santo Tomás', CFT: 'Centro de Formación Técnica Santo Tomás', UST: 'Universidad Santo Tomás' };
const { programas } = JSON.parse(await readFile('data/catalogo/sede-online-2027-mimir.json', 'utf8'));
const faltan = programas.filter((p) => {
  const base = `public/imagenes/base/${p.institucion}/${p.slug_tupuedes}`;
  return !existsSync(`${base}.jpg`) || !existsSync(`${base}-mujer.jpg`);
});

const prompt = (p) => `Crea UNA imagen HORIZONTAL (proporción 3:2, 1536×1024) en la máxima calidad posible, formada por DOS fotografías verticales del mismo tamaño puestas lado a lado y separadas por una franja blanca vertical delgada justo al centro.

FOTO IZQUIERDA: un hombre chileno de entre 35 y 50 años. FOTO DERECHA: una mujer chilena de entre 35 y 50 años. Ambos con aspecto natural, como profesionales y trabajadores de Santiago, ropa actual de trabajo u oficina, expresión segura y cercana.

ESCENA (la misma en las dos fotos): ${escena(p)}; transmite que estudia ${p.nombre} online, a su ritmo, desde un notebook en casa o en el trabajo.

ESTILO: fotografía realista de campaña de admisión, luz natural cálida, profundidad de campo suave, colores sobrios con toques verde azulado.

COMPOSICIÓN DE CADA FOTO: rostro en el TERCIO SUPERIOR, centrado; la mitad inferior con fondo limpio y desenfocado, sin objetos llamativos (ahí irá texto).

PROHIBIDO: texto, letras, números, logotipos, escudos, emblemas, marcas, insignias en la ropa, carteles o marcas de agua. Solo fotografía. Personas inventadas, no famosas.`;

const lineas = [
  '# Láminas de fotos para ChatGPT (hombre y mujer por carrera)',
  '',
  `Carreras online sin su par de fotos: **${faltan.length}**. Una imagen de ChatGPT por carrera: trae las dos fotos juntas (hombre a la izquierda, mujer a la derecha).`,
  '',
  '## Cómo usarlo',
  '1. Copia un prompt en ChatGPT y genera la imagen.',
  '2. Descárgala con el nombre que indica cada carrera (por ejemplo `IP__servicio-social-carrera-online.png`) en una sola carpeta.',
  '3. Avísale a Claude o ejecuta `python scripts/recortar-laminas.py "<carpeta>"`: corta cada imagen al medio y deja las fotos en `public/imagenes/base/`.',
  '4. Revisa que no tengan texto ni logos antes de publicar.',
  '',
  ...faltan.flatMap((p, i) => [
    `## ${i + 1}. ${p.nombre} – ${INST[p.institucion] ?? p.institucion}`,
    '',
    `Guardar como: \`${p.institucion}__${p.slug_tupuedes}.png\``,
    '',
    '```text',
    prompt(p),
    '```',
    '',
  ]),
];
await writeFile('docs/laminas-fotos-chatgpt.md', lineas.join('\n'));
console.log(`docs/laminas-fotos-chatgpt.md: ${faltan.length} prompts`);
