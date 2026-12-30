// Nombres de postulantes: mayúscula inicial siempre y género por defecto según un diccionario
// de nombres comunes en Chile. Si el nombre no está o es ambiguo, se usa una redacción neutra.
// El ejecutivo puede corregir el trato con un clic (postulante.genero = 'f' | 'm' | 'n').

const MINUSCULAS = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'e', 'van', 'von', 'da', 'di', 'do', 'dos']);

export function capitalizar(nombre) {
  const t = String(nombre ?? '').trim().replace(/\s+/g, ' ');
  if (!t) return t;
  return t.toLocaleLowerCase('es-CL').split(' ').map((p, i) => {
    if (i > 0 && MINUSCULAS.has(p)) return p;
    return p.split('-').map((s) => s.split("'").map((x) => (x ? x[0].toLocaleUpperCase('es-CL') + x.slice(1) : x)).join("'")).join('-');
  }).join(' ');
}

const sinTildes = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const FEMENINOS = `cinthia cynthia cintia cyntia synthia ada adela adriana agustina aida aileen ailen alejandra alexandra alicia alison allison alma amalia amanda amelia ana anahi analia andrea angela angelica anita antonella antonia araceli ariana astrid aurora barbara beatriz belen benjamina berta blanca brenda camila candela carla carmen carolina catalina cecilia celeste celia clara claudia constanza consuelo cristina damaris daniela debora delia denisse diana dominga dominique dora edith elena eliana elisa elizabeth eloisa elsa emilia emily erika esperanza estefania estela ester esther eugenia eva evelyn fabiola fernanda flor florencia francisca gabriela genesis georgina gisela gladys gloria graciela guadalupe heidi helena hilda ignacia ines ingrid irene iris isabel isabella isidora itziar ivonne jacqueline janet jaqueline javiera jazmin jenifer jennifer jessica jimena josefa josefina juana julia juliana julieta karen karina karla katherine katherinne kathy laura leonor leticia lidia liliana lisette lorena lourdes lucia luciana lucy luisa luz macarena magdalena maite manuela marcela margarita maria mariana maribel marisol marta martina matilde mayra melany melisa mercedes micaela michelle milagros mirta miriam monica monserrat montserrat nadia natalia natalie nataly nicole nidia noelia nora norma olga olivia pamela paola patricia paula paulina pia pilar priscila rafaela raquel rebeca regina rocio romina rosa rosario roxana ruth sandra sara sarai scarlett silvana silvia sofia sol solange soledad sonia stephanie susana tamara tania teresa trinidad valentina valeria vanessa veronica victoria viviana ximena yanara yasna yesenia yolanda yasmin zoe`;
const MASCULINOS = `abel abraham adolfo adrian agustin alan alberto aldo alejandro alexander alexis alfonso alfredo alonso alvaro amaro andres angel anibal antonio ariel armando arturo augusto axel baltazar bastian benjamin bernardo boris braulio bruno camilo carlos cesar christian claudio clemente cristian cristobal damian daniel dante dario david diego domingo eduardo elias emilio enrique esteban eugenio ezequiel facundo federico felipe fernando fidel francisco gabriel gaspar gerardo german gonzalo gregorio guillermo gustavo hector hernan horacio hugo ignacio isaac ismael ivan jaime javier jeremias jesus joaquin jonathan jorge jose josue juan julian julio leandro leonardo leonel lorenzo lucas luciano luis manuel marcelo marco marcos mario martin mateo matias mauricio maximiliano maximo miguel moises nelson nicolas octavio oliver omar orlando oscar pablo patricio pedro rafael ramiro ramon raul renato rene ricardo roberto rodolfo rodrigo rolando ruben salvador samuel santiago sebastian sergio simon tomas ulises vicente victor walter waldo william yerko`;
// Nombres que en Chile se usan para ambos géneros o que no conviene deducir.
const AMBIGUOS = new Set(['alex', 'cris', 'dani', 'gabi', 'guadalupe', 'ariel', 'noa', 'trinidad', 'sacha', 'yael', 'ali', 'maxi', 'fran', 'jose maria']);

const F = new Set(FEMENINOS.split(/\s+/));
const M = new Set(MASCULINOS.split(/\s+/));

// 'f' | 'm' | null (neutro)
export function generoDe(nombre) {
  const partes = sinTildes(nombre).split(/\s+/).filter(Boolean);
  if (!partes.length) return null;
  if (partes[0] === 'maria' && partes[1] === 'jose') return 'f';
  if (partes[0] === 'jose' && partes[1] === 'maria') return 'm';
  const p = partes[0];
  if (AMBIGUOS.has(p)) return null;
  if (F.has(p)) return 'f';
  if (M.has(p)) return 'm';
  return null;
}

// Género a usar: lo que eligió el ejecutivo ('f' | 'm' | 'n') o, si no eligió, lo del diccionario.
export function generoPostulante(p) {
  if (p?.genero === 'f' || p?.genero === 'm') return p.genero;
  if (p?.genero === 'n') return null;
  return generoDe(p?.nombre);
}

export const segun = (g, masc, fem, neutro) => (g === 'f' ? fem : g === 'm' ? masc : neutro);

// Nombres de carrera que llegan mal escritos desde el CRM (29-12-2026: «TéCnico En EducacióN Especial», mayúscula
// después de cada tilde) o todo en mayúsculas: se reescriben como en el catálogo («Técnico en Educación Especial»).
// Si el texto ya viene bien, no se toca.
const CONECTORES = new Set(['en', 'de', 'del', 'la', 'las', 'los', 'el', 'y', 'e', 'o', 'u', 'para', 'con', 'a', 'al', 'por']);
export function arreglarCarrera(texto) {
  const t = String(texto ?? '').trim().replace(/\s+/g, ' ');
  if (!t || !(/\p{Ll}\p{Lu}/u.test(t) || /^\p{Ll}/u.test(t) || (t === t.toLocaleUpperCase('es-CL') && /\p{L}{4}/u.test(t)) || /(^| )(En|De|Del|La|Las|Los|Y|Para|Con) /.test(t))) return t;
  return t.toLocaleLowerCase('es-CL').split(' ').map((p, i) => (i > 0 && CONECTORES.has(p) ? p : p.replace(/\p{L}/u, (c) => c.toLocaleUpperCase('es-CL')))).join(' ');
}
