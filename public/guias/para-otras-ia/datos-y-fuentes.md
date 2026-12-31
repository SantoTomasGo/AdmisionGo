# Qué archivo trae cada dato

| Dato | Archivo | Confianza |
|---|---|---|
| Catálogo de carreras e índice | `data/catalogo/indice-carreras-tupuedes.json` | Oficial (tupuedes.cl) |
| Carreras Sede Online 2027, valores | `data/catalogo/sede-online-2027-mimir.json` | Secundaria (MÍMIR): confirmar antes de cotizar |
| Fichas comerciales por carrera | `data/catalogo/fichas-comerciales-mimir-2027.json`, `fichas-revisadas.json` | Secundaria; las revisadas tienen prioridad |
| Becas y descuentos de campaña | `data/catalogo/descuentos-campana-dic-2026.json`, `descuentos-mimir-2027.json` | Secundaria; respetar fechas de vigencia |
| Convenios BECODE | `data/catalogo/becode-mimir-2027.json` | Secundaria; no compatible con la promoción: se aplica el mayor |
| Fechas y reglas de Admisión 2027 | `data/conocimiento/admision-2027.json` | Ver procedencia en `data/fuentes.json` |
| Escuelas | `data/conocimiento/escuelas.json` | Ver procedencia en `data/fuentes.json` |
| Plantillas de mensajes | `data/plantillas.json` | Aprobadas por el equipo |
| Procedencia de cada fuente | `data/fuentes.json`, `docs/fuentes.md` | Referencia |

Reglas de uso:
- Si dos archivos no coinciden, gana el oficial; si ninguno es oficial, decir que se confirma.
- Un dato fuera de vigencia (fecha pasada) no se ofrece.
- El arancel oficial de CNED todavía no está integrado: cualquier valor es referencial hasta confirmarlo.

## Homologación, convalidación y continuidad (equipo de Admisión, 31-12-2026)

- Homologación: cambio de carrera dentro de la misma institución.
- Convalidación: cambio de carrera de una institución a otra.
- Continuidad: continuar estudios según las carreras del perfil de egreso.
- Titulado de Santo Tomás: se trata como continuidad, pero depende del año en que sacó el título y de que la carrera esté aprobada para esa continuidad.
- Se piden certificado de título, concentración de notas y cédula de identidad; Admisión los envía al área para su revisión. No prometer la continuidad antes de esa revisión.
