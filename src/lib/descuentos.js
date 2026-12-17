// Descuentos que ofrece el cotizador MÍMIR (fuente secundaria) para Sede Online 2027.
// Solo se ofrecen como opciones cuando el valor de la carrera viene de esa misma fuente;
// en el resto el ejecutivo escribe el descuento autorizado.
import d from '../../data/catalogo/descuentos-mimir-2027.json';

export const DESC = {
  ...d,
  aplica: (valor) => Boolean(valor && valor.sede === d.aplica_a.sede && valor.anio === d.aplica_a.anio && String(valor.id ?? '').endsWith(':mimir')),
};
