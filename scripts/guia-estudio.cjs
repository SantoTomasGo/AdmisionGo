// Genera la guía de estudio (MD + HTML con lectura en voz alta) solo desde fuentes descargadas.
const fs = require('fs');
const LECTURA = fs.readFileSync(require('path').join(__dirname, '../src/lib/lecturaGuiada.js'), 'utf8').replace(/^export /gm, '');
// Descuento de campaña (correo de Admisión) y script del menú «Descuento» de la guía de estudio.
const CAMPANA = JSON.parse(fs.readFileSync(require('path').join(__dirname, '../data/catalogo/descuentos-campana-dic-2026.json'), 'utf8'));
const DESCUENTO = fs.readFileSync(require('path').join(__dirname, 'guia-descuento.js'), 'utf8').replace('__CAMP__', JSON.stringify({ tramos: CAMPANA.tramos, carreras: CAMPANA.carreras }));
const [, , FICHAS, MIMIR, OUT_MD, OUT_HTML] = process.argv;
const fichas = require(FICHAS);
const mimir = require(MIMIR);
const peso = (n) => '$' + Number(n).toLocaleString('es-CL');

// MÍMIR · Mercado laboral (SIES Admisión 2026 vía Elige Tu Futuro), consultado 24-12-2026. Índice = número de carrera en MÍMIR.
const EMPLEO = { 1: ['67%', '$1.480.769'], 3: ['67%', '$1.152.381'], 4: ['82%', '$1.371.429'], 5: ['82%', '$1.371.429'], 6: ['73%', '$1.426.471'], 7: ['73%', '$1.426.471'], 8: ['77%', '$1.250.000'], 9: ['77%', '$1.250.000'], 11: ['79%', '$1.283.333'], 12: ['86%', ''], 13: ['76%', '$1.600.000'], 14: ['76%', '$1.600.000'], 15: ['79%', ''], 16: ['79%', ''], 18: ['77%', '$1.301.020'], 19: ['77%', '$1.301.020'], 20: ['53%', '$931.633'], 21: ['51%', '$1.044.737'], 22: ['51%', '$1.044.737'], 23: ['50%', '$1.029.310'], 24: ['67%', '$1.050.000'], 25: ['72%', '$1.150.000'], 27: ['71%', ''], 30: ['42%', '$840.385'], 32: ['61%', ''], 37: ['88%', ''], 38: ['89%', '$1.921.429'] };
// MÍMIR · Gestión Académica, matriz diciembre 2026: continuidad | convalidación | homologación | RAP.
const MATRIZ = `Sí|Sí|Sí|Sí`;
const MAT = ['No|Sí|Sí|Sí', 'No|Sí|Sí|Sí', 'No|Sí|Sí|Sí', MATRIZ, MATRIZ, MATRIZ, MATRIZ, MATRIZ, MATRIZ, 'No|Sí|Sí|Sí', 'No|Sí|Sí|Sí', 'Sí|No|No|No', MATRIZ, MATRIZ, MATRIZ, MATRIZ, 'No|Sí|Sí|Sí', MATRIZ, MATRIZ, 'No|Sí|Sí|Sí', MATRIZ, MATRIZ, 'No|Sí|Sí|Sí', 'No|Sí|Sí|Sí', 'No|Sí|Sí|Sí', 'No|Sí|Sí|Sí', 'No|Sí|Sí|Sí', 'Por confirmar', 'Por confirmar', 'No|Sí|Sí|Sí', 'No|No|No|No', 'No|Sí|Sí|Sí', 'Sí|No|No|No', 'No|No|No|No', 'Sí|No|No|No', 'Sí|No|No|No', 'No|Sí*|Sí*|Sí', 'No|No|No|No'];

const NO_CERT = /^(Atributos|Experiencia|Instituto Profesional|Centro de Formación|Formación|Acreditad|Continuidad de estudio|Alta empleabilidad|Aprendizaje|Acompañamiento|Docentes|teórico|práctica en terreno|con el emprendimiento|en el proceso|y ligados|Laboratorio|Desarrollo de prototipos|y vinculación|Innovación|Desarrollo ético|Impacto social|Desarrollo de la vocación|Ramos)/i;
const limpiar = (s) => String(s).replace(/\s+/g, ' ').replace(/\s+([.,;:])/g, '$1').trim();
const INST = { IP: 'Instituto Profesional Santo Tomás', CFT: 'Centro de Formación Técnica Santo Tomás' };

const md = [];
const p = (...l) => md.push(...l, '');
p('# Guía de estudio: Admisión Sede Online Santo Tomás 2027',
  'Para ejecutivos de remarketing. Solo carreras **online** del Instituto Profesional (IP) y del Centro de Formación Técnica (CFT) Santo Tomás.',
  '> **Cómo leer esta guía.** Cada dato dice de dónde sale. **Oficial** = tupuedes.cl (sitio de Admisión Santo Tomás) o un correo interno de Admisión. **MÍMIR** = herramienta interna no oficial; úsala como apoyo y confirma antes de prometer. Nada de esto se inventó: si una fuente no lo dice, aquí aparece como «sin dato» o «confirmar».');

p('## 1. Lo esencial en 10 frases',
  '1. Para entrar a una carrera online del IP o CFT **no se pide PAES ni puntaje mínimo** (oficial).',
  '2. Los documentos base son: cédula de identidad o pasaporte, licencia de enseñanza media y concentración de notas de enseñanza media; las dos últimas pueden ser originales o descargadas del sitio del Mineduc (oficial).',
  '3. Si el postulante es **menor de edad**, debe matricularse con un apoderado que también presente su cédula (oficial).',
  '4. Los **Planes de Continuidad (P/C)** son para quien ya tiene un **título técnico de nivel superior afín**; la admisión se hace directamente en Santo Tomás y requiere aprobación del jefe o director de carrera (oficial).',
  '5. En casi todos los P/C el título técnico debe tener **5 años o menos**; si es más antiguo, se piden **3 años de experiencia laboral acreditada** en el área (oficial, ficha de cada carrera).',
  '6. La **gratuidad no aplica a la modalidad online** (oficial).',
  '7. La **Beca Matrícula IPCFT no está disponible para la Sede Online** (oficial).',
  '8. Se estudia por **bimestres de 8 semanas**, en la plataforma **Canvas**, de forma **asincrónica**, con docente y tutor (oficial).',
  '9. Inicio de clases **15-03-2027**; primera mensualidad **25-04-2027**; **11 mensualidades** (MÍMIR, corroborado por un correo de Admisión Online).',
  '10. El título online tiene la misma validez que el presencial y el mismo perfil de egreso, según las guías de modalidad (MÍMIR).');

p('## 2. Cómo es estudiar en la Sede Online',
  '**Oficial (tupuedes.cl, Carreras Online):**',
  '- Estructura **bimestral**: cada periodo dura **8 semanas** y se dicta un máximo de **3 asignaturas**.',
  '- Modelo **100% asincrónico**: en cada asignatura hay un docente experto, un docente tutor y una plataforma con aulas virtuales, biblioteca y foros.',
  '- Material disponible **24/7 en Canvas**: apuntes, ejercicios, foros, evaluaciones y catálogo bibliográfico.',
  '- **Centro de Servicios Online**: plataforma de tutores (apoyo académico, administrativo, tecnológico y de orientación), biblioteca en línea, campus online y apoyo socioemocional.',
  '- Atención de tutores: **600 085 0404** · tutores.sedeonline@santotomas.cl.',
  '- Las carreras técnicas del CFT tienen **continuidad** hacia el programa profesional del IP; las profesionales tienen **salida intermedia** con título técnico, cumpliendo los requisitos.',
  '**MÍMIR (Modalidad Online, basado en las guías de modalidad 2026):**',
  '- El año académico tiene **5 bimestres**; normalmente se cursan **2 a 4 asignaturas** por bimestre.',
  '- Se recomienda planificar **10 a 15 horas semanales** por módulo en curso.',
  '- **2 sesiones en vivo** por asignatura por Microsoft Teams: optativas y grabadas.',
  '- Evaluaciones con nota en las **semanas 3 y 6** y un **examen final integrador** al cierre del bimestre (sin eximición).',
  '- Se necesita **computador con cámara** e internet estable (la guía indica **mínimo 10 Mbps**). El celular no reemplaza al computador para estudiar y rendir.',
  '- El docente responde en **24 a 48 horas hábiles**.',
  '- La **práctica profesional es presencial** cuando corresponde. Si ya trabaja en el área, se puede **solicitar** validarla por experiencia laboral; no es automática y depende de la aprobación académica.',
  '- Titulación: en el IP, proyecto de título defendido por videoconferencia; en el CFT, portafolio de práctica/título. Examen de título sincrónico por Teams, sin costo adicional según la guía 2026.');

p('## 3. Vías de ingreso (IP y CFT)',
  'Fuente: tupuedes.cl · Sistemas de Admisión · IP y CFT (oficial).',
  '### 3.1 Admisión regular',
  '- Entra a 1er semestre, **sin convalidación**.',
  '- Documentos: fotocopia de cédula o pasaporte; licencia de enseñanza media; concentración de notas de enseñanza media (originales o del sitio Mineduc).',
  '### 3.2 Admisión regular · enseñanza media en el extranjero',
  '- Para chilenos o extranjeros que terminaron la enseñanza media fuera de Chile. Entra a 1er semestre sin convalidación.',
  '- Documentos: cédula o pasaporte y licencia de enseñanza media.',
  '- Países del **Convenio Andrés Bello**: la licencia debe validarla el **Ministerio de Educación**. Resto de los países: el **Ministerio de Relaciones Exteriores**.',
  '### 3.3 Curso superior (alumno de otra institución, con convalidación)',
  '- Para quien viene de otra institución de educación superior y quiere **convalidar asignaturas**.',
  '- Requisito: **pre-informe de aprobación** del jefe o director de carrera.',
  '- Documentos: cédula, licencia y concentración de notas de enseñanza media.',
  '### 3.4 Egresado o titulado Santo Tomás con continuidad',
  '- Requisito: título o certificado de egreso de Santo Tomás de una **carrera afín**.',
  '- Documentos: cédula y licencia de enseñanza media (en Planes de Continuidad se agrega la concentración de notas de enseñanza media).',
  '### 3.5 Titulado de otra institución con continuidad',
  '- Requisitos: ser **titulado** de otra institución de educación superior e ingresar a un **Plan de Continuidad**; requiere aprobación del jefe o director de carrera.',
  '- Documentos: cédula o pasaporte; licencia y concentración de notas de enseñanza media; **concentración de notas original de la institución de origen**; **fotocopia legalizada del título**.',
  '### 3.6 Articulación EMTP',
  '- Continuidad a una carrera técnica para estudiantes o egresados de **liceos técnico-profesionales**. El sitio la ofrece en la sección «Áreas y Carreras Articulación EMTP»: confirma si la carrera online del postulante está incluida.',
  '### 3.7 Requisitos especiales en carreras online',
  '- **Psicopedagogía, Técnico en Educación Inclusiva y Diversidad y Técnico en Educación Parvularia y Básica**: incluyen prácticas con menores de 18 años, adultos mayores o personas con discapacidad, por lo que **pueden pedir certificados vigentes de no inhabilidad** del Registro Civil (oficial, ficha de cada carrera).',
  '- Los requisitos especiales de salud (certificado médico y electrocardiograma) y la prueba de diagnóstico que menciona el sitio son de carreras **presenciales** (Preparador Físico, Técnico en Deportes, Turismo Aventura y Animación Digital): no aplican a la oferta online.');

p('## 4. Planes de Continuidad (P/C) en detalle',
  `Son ${mimir_programas().filter(x=>x.continuidad_estudios).length} programas online del IP. Requisitos tomados de la ficha oficial de cada uno (tupuedes.cl). Patrón común:`,
  '- Tener un **título técnico de nivel superior del área** al momento de postular.',
  '- En la mayoría: título con **antigüedad máxima de 5 años**; si es mayor, **3 años de experiencia laboral acreditada** en el área.',
  '- Documentos: licencia de enseñanza media (original Mineduc con número de registro); **certificado de título** (original o fotocopia legalizada, con nota de titulación); **concentración de notas del título técnico** (original o legalizada); cédula por ambos lados.',
  '- La admisión es **directa en Santo Tomás** y la aprueba el jefe o director de carrera.',
  'Lee los requisitos exactos de cada P/C en la sección 7: el área del título cambia según la carrera.',
  "### 4.1 Continuidad paso a paso (técnico titulado de otra institución)",
  "- **Quién puede:** quien tiene un **título técnico de nivel superior afín** a la carrera (por ejemplo, Técnico en Logística → Ingeniería en Logística P/C). Ingresa por el **Plan de Continuidad**: parte en **tercer año** y la carrera queda en **2 años (10 bimestres)**, 100% online.",
  "- **Título con 5 años o más:** debe acreditar **experiencia laboral en el área**. Admisión indicó (30-12-2026) que basta **1 año**, con **contrato de trabajo o liquidaciones de sueldo** donde se vean las funciones, más el **certificado de cotizaciones de AFP** del mismo período. **No se pide certificado de la jefatura.** La ficha de algunas carreras menciona experiencia en los últimos 3 años: si hay duda, confirma con Admisión antes de prometer.",
  "- **Documentos:** cédula por ambos lados; licencia de enseñanza media; concentración de notas de enseñanza media; certificado de título técnico; concentración de notas de la carrera técnica; y, si el título tiene 5 años o más, contrato o liquidaciones y certificado de AFP.",
  "- **Qué decirle al estudiante:** «Tengo una muy buena noticia: con tu título técnico puedes ingresar por Continuidad de Estudios, partes desde el tercer año y tu carrera queda en solo 2 años, 100% online. Para solicitar la aprobación necesito [documentos que faltan]. Con eso elevo tu solicitud y te confirmo apenas esté aprobada. ¿Comenzamos tu proceso de matrícula? Te guío paso a paso.»",
  "- **Paso 1 · Datos:** en AdmisionGo → Admisión → «Continuidad de estudios», pega el texto del certificado y los correos. Si viene desordenado, usa «Copiar con instrucciones para ChatGPT o Claude» y pega de vuelta la respuesta: se llenan nombre, RUT, carrera técnica, institución y fecha de titulación.",
  "- **Paso 2 · Documentos:** marca lo que ya envió. Si falta algo, manda el WhatsApp «lo que falta». Guarda los archivos en su carpeta (RUT - Nombre) con el botón de carpeta.",
  "- **Paso 3 · Solicitud:** con todo, copia la solicitud con formato o descarga el PDF y envíala al equipo de Admisión con los documentos adjuntos. Rectoría aprueba la continuidad.",
  "- **Paso 4 · CRM y cliente:** «Registrar en CRM» deja la nota y el lead «En Proceso» a tu nombre (así no te lo quitan). Envía el WhatsApp «ya comenzamos tu trámite».",
  "- **Paso 5 · Seguimiento:** en la ficha del postulante ves los documentos, la solicitud y el avance hasta la matrícula.");

p('## 5. Matrícula, valores y beneficios',
  '### 5.1 Matrícula',
  '- Matrícula en línea: **matriculaonline.santotomas.cl** (oficial).',
  '- Pago por **Webpay** (correo de Admisión Online, secundario).',
  '### 5.2 Lo que NO aplica a online (oficial)',
  '- **Gratuidad**: excluye la modalidad online y los programas Advance.',
  '- **Beca Matrícula IPCFT** (100% de la matrícula): no disponible para carreras de la Sede Online.',
  '- Las becas y descuentos internos no son compatibles con la rebaja de arancel por nivel socioeconómico de la ley de gratuidad y se rigen por el **Manual BECODE** del año.',
  '### 5.3 Financiamiento estatal',
  '- **CAE** (Crédito con Garantía Estatal): según la capacitación DAE recogida en MÍMIR, cubre **hasta el arancel de referencia y no la matrícula**; los descuentos de Admisión son **solo para el primer año**.',
  '- **FUAS**: formulario del Mineduc para postular a beneficios estatales; hay que completarlo dentro del plazo del Mineduc (oficial).',
  '- Beca Indígena: postulación **1-12-2026 al 29-01-2027**, según la DAE (MÍMIR). Beca Presidente de la República: solo continuidad o renovación.',
  '### 5.4 Descuentos de campaña',
  `- **MÍMIR (cotizador 2027)**: descuento de arancel de **${mimir.campana_arancel.filter(Boolean)[0]}% a ${mimir.campana_arancel.at(-1)}%** y **${mimir.matricula_contado.porcentaje}% de matrícula al contado**, solo los autorizados para la carrera y el periodo.`,
  '- **Correo interno de Admisión (22-12-2026, oficial)**: **15%** del 21 al 27 de diciembre de 2026 y **20%** del 28 de diciembre de 2026 al 3 de enero de 2027, **contra contrato enviado en sistema y con firma**, para las 38 carreras online.',
  '### 5.5 BECODE · beneficios internos de referencia (MÍMIR)',
  'Manual Online 2025 v1.0.25, entregado como vigente por Coordinación. **Confirmar aplicación 2027, requisitos y vigencia antes de ofrecer.**',
  '- Becas: Mejor egresado Colegio Santo Tomás 90% · Premio Sello Santo Tomás 100% · Beca Rectoría 10% a 100% · Fallecimiento del sostenedor 100% (progenitor no sostenedor 50%) · Rendimiento Escolar 20% · Deportista destacado en admisión: élite 100%, nacional 70%, destacado 50%.',
  '- Convenios: Carabineros (funcionarios 20%, familiares 10%) · MOP 10% · FACh 10% · Sindicato BancoEstado (funcionarios 20%, familiares 10%) · Ejército 10% · Armada (funcionarios 20%, Capredena y familiares 10%) · Arauco 15% · DGAC (contado 15%, cuotas 10%).',
  '- Descuentos: hermano estudiante Santo Tomás 10% · egresado colegio ST 3 años 10%, 4 o más 15% · segunda carrera para egresados o titulados 15% · pago contado al matricularse 3% · cupón de pago Admisión 5% a 25%.',
  '- Si dos descuentos son compatibles se aplican en cascada; si son incompatibles, se considera el mayor.',
  '### 5.6 Acreditación (oficial)',
  '- **IP Santo Tomás**: Nivel de Excelencia, 7 años, hasta septiembre de 2033.',
  '- **CFT Santo Tomás**: Nivel de Excelencia, 6 años, hasta diciembre de 2030.',
  '> Ojo: MÍMIR dice «nivel avanzado, 7 años» para IP y CFT. Esto **no coincide** con el sitio oficial. Usa siempre el dato oficial.');

p('## 6. Convalidación, homologación y RAP por carrera (MÍMIR)',
  'Matriz de Gestión Académica, diciembre 2026. «Sí» indica que el mecanismo figura en la matriz, **no que esté aprobado** para un postulante: siempre se confirma con la carrera. RAP = reconocimiento de aprendizajes previos.',
  '| Carrera | Continuidad | Convalidación | Homologación | RAP |',
  '|---|---|---|---|---|',
  ...mimir_programas().map((x, i) => { const m = MAT[i]; const c = m === 'Por confirmar' ? ['Por confirmar', '', '', ''] : m.split('|'); return `| ${x.nombre} | ${c.join(' | ')} |`; }));

function mimir_programas() { return require(process.argv[3].replace('descuentos-mimir-2027.json', 'sede-online-2027-mimir.json')).programas; }

p('## 7. Las 38 carreras online, una por una',
  'Valores **sin descuento** de MÍMIR (secundario, 2027). Requisitos, campo laboral y certificaciones: ficha oficial de tupuedes.cl. Empleabilidad e ingreso: MÍMIR, con datos nacionales SIES (Elige Tu Futuro) de la carrera en general, no exclusivos de Santo Tomás ni de la modalidad online.');
const progs = mimir_programas();
progs.forEach((pr, i) => {
  const f = fichas[i];
  const cert = []; for (const c of f.cert) { if (NO_CERT.test(c)) break; cert.push(limpiar(c).replace(/\.$/, '')); }
  const campo = f.campo.map((c) => limpiar(c).replace(/\.$/, ''));
  let req = f.req.map(limpiar).filter((r) => !/^(Requisitos para matricularte|Requisitos Generales:?|Observación:?)$/i.test(r));
  // La ficha repite los documentos de la «Vía de Admisión Regular»: se dejan solo si no hay requisitos propios antes.
  const via = req.findIndex((r) => /^Vía de Admisión Regular/i.test(r));
  if (via > 0) req = req.slice(0, via);
  else if (via === 0) req = req.slice(1).filter((r) => !/no exige que el postulante/.test(r));
  req = req.filter((r) => !/^Vía de Admisión para Continuidad/i.test(r)).map((r) => (/prácticas y\/o actividades obligatorias/.test(r) ? 'Ojo: ' + r.replace('para para', 'para') : r.replace(/\.$/, '')));
  const emp = EMPLEO[i + 1];
  const pc = pr.continuidad_estudios;
  p(`### ${i + 1}. ${pr.nombre}`,
    `- **Institución:** ${INST[pr.institucion]} · **Tipo:** ${pc ? 'Plan de Continuidad' : pr.duracion_bimestres <= 12 ? 'Técnica' : 'Profesional regular'} · **Duración:** ${pr.duracion_bimestres} bimestres`,
    `- **Título:** ${pr.titulo || ({35:'Director/a y Gestor/a de Empresas Gastronómicas (ficha oficial)',36:'Ingeniero/a en Finanzas (ficha oficial)',37:'Ingeniero/a Industrial (ficha oficial)'})[i] || 'ver ficha oficial'}${f.salida[0] && /^(Técnico|Título)/.test(f.salida[0]) ? ` · **Salida intermedia:** ${limpiar(f.salida[0])}` : ''}`,
    `- **Valores 2027 sin descuento (MÍMIR):** matrícula ${peso(pr.valor_2027.matricula)} · arancel anual ${peso(pr.valor_2027.arancel_anual)} · ${pr.valor_2027.cuotas} cuotas`,
    `- **Empleabilidad al 1er año:** ${emp?.[0] || 'sin dato'} · **Ingreso promedio al 4º año:** ${emp?.[1] || 'sin dato'}`,
    `- **Requisitos:** ${req.length ? req.join(' · ') : 'Admisión regular: cédula o pasaporte, licencia y concentración de notas de enseñanza media.'}`,
    `- **Campo laboral:** ${campo.length ? campo.join('; ') : 'ver ficha oficial'}`,
    `- **Certificaciones:** ${cert.length ? cert.join('; ') : 'ver ficha oficial'}`,
    `- Ficha oficial: ${pr.ficha_url}`);
});

p('## 8. Respuestas cortas para remarketing',
  'Basadas en la sección Modalidad Online de MÍMIR. Acompañan la decisión **sin prometer plazos, cupos ni validaciones**.',
  '- **«Trabajo y no tengo tiempo»**: las clases son asincrónicas y las 2 sesiones en vivo por asignatura son optativas y quedan grabadas. Lo importante es reservar tiempo y cumplir las fechas. Pregunta de cierre: ¿revisamos juntos la carga de tu carrera?',
  '- **«Me da miedo estudiar solo»**: tendrá docente por asignatura, tutor académico, Centro de Aprendizaje y DAE. Pregunta: ¿te cuento cómo funciona el acompañamiento?',
  '- **«¿Y la práctica?»**: la formación es online y la práctica es presencial cuando corresponde; si ya trabaja en el área puede solicitar validarla. Pregunta: ¿ya trabajas en algo relacionado?',
  '- **«¿Tengo gratuidad?»**: no; la gratuidad excluye la modalidad online (oficial). Ofrece los descuentos de campaña vigentes y revisa CAE y BECODE.',
  '- **«¿Necesito PAES?»**: no; el IP y el CFT no exigen PAES ni puntaje (oficial).',
  '- **«Tengo un título técnico»**: revisa si hay un Plan de Continuidad del área y la antigüedad del título (5 años, o 3 años de experiencia).');

p('## 9. Autoevaluación',
  '1. ¿Qué documentos pide la admisión regular? → Cédula o pasaporte, licencia y concentración de notas de enseñanza media.',
  '2. ¿Qué pasa si el título técnico tiene 7 años en un P/C? → Debe acreditar 3 años de experiencia laboral en el área.',
  '3. ¿Quién valida la licencia de un país del Convenio Andrés Bello? → El Ministerio de Educación.',
  '4. ¿Aplica gratuidad o Beca Matrícula a online? → No, ninguna de las dos.',
  '5. ¿Cuánto dura un bimestre? → 8 semanas.',
  '6. ¿Cuándo empiezan las clases y cuándo se paga la primera cuota? → 15-03-2027 y 25-04-2027.',
  '7. ¿Qué carreras online pueden pedir certificado de no inhabilidad? → Psicopedagogía, Técnico en Educación Inclusiva y Diversidad y Técnico en Educación Parvularia y Básica.',
  '8. ¿El CAE cubre la matrícula? → No, cubre hasta el arancel de referencia (DAE, vía MÍMIR).');

p('## 10. Fuentes',
  '- tupuedes.cl (oficial), consultado el 24-12-2026: Sistemas de Admisión IP y CFT (Admisión regular, Planes de Continuidad, Articulación EMTP), Carreras Online, Becas y Beneficios, Beca Matrícula IPCFT, Acreditación y Gratuidad, y las 38 fichas de carrera online.',
  '- Correo interno de Admisión a ejecutivos de Sede Online, 22-12-2026 (oficial): tramos de descuento de campaña.',
  '- Correo tipo de Admisión Online, 16-12-2026 (secundario): fechas de inicio y pago.',
  '- MÍMIR (no oficial, uso interno), consultado el 24-12-2026: cotizador, Modalidad Online, BECODE, Vida estudiantil DAE, Gestión Académica y Mercado laboral de cada carrera.',
  '- Pendiente: CNED/INDICES como fuente oficial de aranceles, aún no integrada.');

fs.writeFileSync(OUT_MD, md.join('\n'));

// ---------- HTML con lectura en voz alta ----------
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(https:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">ficha</a>');
let html = ''; let enLista = null; let tabla = []; let sec = 0;
const cerrar = () => { if (enLista) { html += `</${enLista}>`; enLista = null; } if (tabla.length) { const [h, , ...rows] = tabla; const cel = (r) => r.split('|').slice(1, -1).map((c) => c.trim()); html += `<div class="tabla"><table><thead><tr>${cel(h).map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${cel(r).map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`; tabla = []; } };
for (const l of md) {
  if (l.startsWith('|')) { if (enLista) { html += `</${enLista}>`; enLista = null; } tabla.push(l); continue; }
  if (tabla.length) cerrar();
  if (!l.trim()) { cerrar(); continue; }
  let m;
  if ((m = l.match(/^# (.*)/))) { cerrar(); html += `<h1>${inline(m[1])}</h1>`; }
  else if ((m = l.match(/^## (.*)/))) { cerrar(); if (sec) html += '</section>'; sec++; html += `<section id="s${sec}"><div class="cab"><h2>${inline(m[1])}</h2><button class="oir" data-s="s${sec}" aria-label="Escuchar esta sección">▶ Escuchar</button></div>`; }
  else if ((m = l.match(/^### (.*)/))) { cerrar(); html += `<h3>${inline(m[1])}</h3>`; }
  else if ((m = l.match(/^> (.*)/))) { cerrar(); html += `<blockquote>${inline(m[1])}</blockquote>`; }
  else if ((m = l.match(/^- (.*)/))) { if (enLista !== 'ul') { cerrar(); html += '<ul>'; enLista = 'ul'; } html += `<li>${inline(m[1])}</li>`; }
  else if ((m = l.match(/^\d+\. (.*)/))) { if (enLista !== 'ol') { cerrar(); html += '<ol>'; enLista = 'ol'; } html += `<li>${inline(m[1])}</li>`; }
  else { cerrar(); html += `<p>${inline(l)}</p>`; }
}
cerrar(); if (sec) html += '</section>';
const indice = md.filter((l) => l.startsWith('## ')).map((l, i) => `<a href="#s${i + 1}">${esc(l.slice(3))}</a>`).join('');
const pagina = `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Guía Admisión Sede Online 2027</title><meta name="claude:search" content="Guía de estudio sobre admisión a las carreras online de un instituto profesional y centro de formación técnica: vías de ingreso, requisitos, planes de continuidad, beneficios y fichas de 38 carreras. Cada sección tiene un botón para escucharla en voz alta. Página larga de lectura con índice, tarjetas blancas y encabezado verde.">
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Oswald:wght@500;600&family=Roboto:wght@400;500;700&display=swap" rel="stylesheet">
<style>
:root{--v:#004F45;--vo:#00362F;--vm:#008272;--vc:#009C88;--c:#F26549;--f:#F3F6F5;--t:#1F2A28}
*{box-sizing:border-box}body{margin:0;font:16px/1.6 Roboto,Arial,sans-serif;color:var(--t);background:var(--f)}
header{position:sticky;top:0;z-index:5;background:var(--v);color:#fff;padding:10px 16px;display:flex;gap:8px;flex-wrap:wrap;align-items:center;border-bottom:3px solid var(--c)}
header b{font-family:Oswald,sans-serif;font-weight:600;font-size:18px;letter-spacing:.3px;margin-right:auto}
header button,header select{font:500 14px Roboto,sans-serif;border:0;border-radius:8px;padding:8px 12px;cursor:pointer}
header .pri{background:var(--c);color:#fff}header .sec{background:#ffffff22;color:#fff}header select{background:#fff;color:var(--v)}
main{max-width:860px;margin:0 auto;padding:16px}
h1{font-family:Oswald,sans-serif;color:var(--v);font-size:30px;line-height:1.2;margin:18px 0 6px}
h2{font-family:Oswald,sans-serif;color:var(--v);font-size:22px;margin:0}h3{color:var(--vo);font-size:17px;margin:22px 0 6px}
section{background:#fff;border-radius:12px;padding:18px 20px;margin:16px 0;box-shadow:0 1px 3px #0001}
::highlight(lectura){background-color:#FFE7A3;color:inherit}.leyendo{background:#F1FAF7;border-radius:6px;box-shadow:0 0 0 4px #F1FAF7}
.cab{display:flex;justify-content:space-between;align-items:center;gap:10px;border-bottom:1px solid #E1EAE7;padding-bottom:8px;margin-bottom:8px}
.oir{background:var(--vm);color:#fff;border:0;border-radius:8px;padding:7px 12px;font:500 14px Roboto,sans-serif;cursor:pointer;white-space:nowrap}
blockquote{margin:12px 0;padding:10px 14px;background:#FFF3EF;border-left:4px solid var(--c);border-radius:6px}
nav.indice{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}nav.indice a{background:#fff;border:1px solid #D7E3DF;border-radius:999px;padding:4px 10px;font-size:13px;color:var(--v);text-decoration:none}
.tabla{overflow-x:auto}table{border-collapse:collapse;width:100%;font-size:14px}th,td{border-bottom:1px solid #E1EAE7;padding:6px 8px;text-align:left}th{background:#EEF4F2;color:var(--v)}
a{color:var(--vm)}li{margin:3px 0}
@media print{header,.oir{display:none}section{box-shadow:none}}
</style></head><body>
<header><b>Guía Sede Online 2027</b>
<button class="pri" id="todo">▶ Escuchar todo</button><button class="sec" id="pausa">⏸ Pausa</button><button class="sec" id="parar">⏹ Detener</button>
<select id="desc" aria-label="Descuento"><option value="auto">Descuento sugerido</option><option value="0">Sin descuento</option><option value="10">10%</option><option value="15">15%</option><option value="20">20%</option><option value="25">25%</option><option value="30">30%</option></select>
<select id="vel" aria-label="Velocidad"><option value="0.9">Lento</option><option value="1" selected>Normal</option><option value="1.2">Rápido</option><option value="1.4">Muy rápido</option></select></header>
<main>${html.replace('</h1>', `</h1><nav class="indice">${indice}</nav>`)}</main>
<script>
${LECTURA}
${DESCUENTO}
const vel=()=>+document.getElementById('vel').value;
const secs=()=>[...document.querySelectorAll('section')];
const bPausa=document.getElementById('pausa');
document.getElementById('todo').onclick=()=>{bPausa.textContent='⏸ Pausa';leerGuiado(secs(),{velocidad:vel()})};
document.getElementById('parar').onclick=()=>{detenerLectura();bPausa.textContent='⏸ Pausa'};
bPausa.onclick=()=>{if(enPausa()){seguirLectura();bPausa.textContent='⏸ Pausa'}else{pausarLectura();bPausa.textContent='▶ Seguir'}};
document.querySelectorAll('.oir').forEach(b=>b.onclick=()=>{const s=document.getElementById(b.dataset.s);leerGuiado(secs().slice(secs().indexOf(s)),{velocidad:vel()})});
if(!('speechSynthesis' in window))document.querySelectorAll('header button,.oir').forEach(b=>b.disabled=true);
</script></body></html>`;
fs.writeFileSync(OUT_HTML, pagina);
console.log('md', md.join('\n').length, 'html', pagina.length, 'secciones', sec);
