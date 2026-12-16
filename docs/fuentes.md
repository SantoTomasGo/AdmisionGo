# Fuentes de información

| Fuente | Tipo | Uso | Sincronización |
| --- | --- | --- | --- |
| tupuedes.cl (sitemap `carrera-sitemap.xml`, 144 fichas al 16-12-2026) | Oficial | Catálogo, requisitos, mallas | Semanal, con propuesta a revisión |
| tupuedes.cl/preguntas-frecuentes | Oficial | Biblioteca (requisitos, documentos, fechas 2027, acreditación) | Manual |
| Formulario de cotización tupuedes.cl | Oficial | No usable (requiere datos personales) | No |
| CNED – INDICES Oferta | Regulador | Matrícula y arancel por programa (año 2026) | Importación anual, etiquetada con su año |
| Listas oficiales 2027 (PDF/Excel internos) | Oficial | Valores 2027 verificados | Carga manual con fuente |
| MÍMIR | Secundaria, uso interno declarado | Solo contraste puntual | No automatizada |

`robots.txt` de tupuedes.cl permite el rastreo de fichas; la sincronización usa pausas de 1,5 s y un agente identificado.

## Ubicación de la base INDICES (CNED)

- Página de bases de datos: https://cned.cl/institucional/bases-de-datos/
- INDICES Educación Superior: https://cned.cl/institucional/indices-educacion-superior/
- Sistema INDICES (consultas pregrado): https://cned.cl/indices_New_~/pregrado.php
- Esquema de la base Oferta 2026 (campos, incluye valor de matrícula y arancel): https://cned.cl/wp-content/uploads/2026/01/Esquema_Registro_Oferta2026_INDICES.pdf

El sitio del CNED rechaza lectores automáticos (16-12-2026), así que la descarga del Excel se hace manualmente desde el navegador. Luego se sube en Biblioteca → Documentos y sus valores se registran con estado del año correspondiente (2026 = año anterior al proceso 2027).

## MÍMIR: de dónde saca sus datos (inspección del 16-12-2026)

- Cubre **38 programas de Sede Online** (IP y CFT), corte de datos 01-12-2026.
- Títulos, duración en bimestres y mallas: cita las **mallas PDF oficiales de tupuedes.cl** (mismos nombres de archivo, ej. `IP_Analista-Programador_online_st.pdf`). La plataforma enlaza directamente esos PDF desde cada ficha (Guía de fuentes).
- Aranceles: el cotizador declara como origen **archivos internos**: `Aranceles 2027.xlsx`, `Cotizador_Resumido_Santo_Tomas_2027.xlsx`, tabla de campañas de diciembre, periodo 202732. No son públicos: hay que pedirlos a la coordinación de admisión y subirlos a Biblioteca → Documentos.
- Condiciones que muestra: 11 mensualidades; inicio de clases 15/03/2027; primera mensualidad 25/04/2027; descuentos de arancel 5–40% y 50% de matrícula al contado "solo los autorizados para la carrera y el periodo".
- Los 38 valores (sin descuento) se cargaron en `data/catalogo/sede-online-2027-mimir.json` como **fuente secundaria**, enlazados a su ficha oficial de tupuedes.cl. No se copiaron nombres de asesores ni otros datos personales que MÍMIR muestra.
