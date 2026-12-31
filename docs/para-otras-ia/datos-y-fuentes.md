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
