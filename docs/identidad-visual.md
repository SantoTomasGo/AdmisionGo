# Identidad visual

Estado al 16-12-2026: **colores y tipografías oficiales sin documentar**. La app usa una paleta neutra provisional definida solo en `src/theme/tokens.css` (`--marca-*`, `--fuente-*`).

## Logos oficiales (se enlazan, no se recrean)

- https://www.santotomas.cl/web/wp-content/themes/institucional/images/logos/logo-st.svg
- https://www.santotomas.cl/web/wp-content/themes/institucional/images/logos/logo-st-horizontal.svg (usado en la app)
- https://www.ust.cl/web/wp-content/themes/universidad/images/logos/logo-ust-horizontal.svg
- Sellos: ST-Institucionales-UST.svg, sellos-ip-blanco.svg, Sellos-ST-Institucionales-2026_CFT-Blanco-1.svg (en santotomas.cl/web/wp-content/uploads/)

## Pendiente

1. Leer los `fill` de los SVG oficiales y las variables del CSS del tema `institucional` → HEX/RGB.
2. Leer las reglas `@font-face` del CSS → familias y archivos. Si la fuente es comercial, no se redistribuye: se usa la alternativa libre más cercana y se documenta aquí.
3. CMYK solo con manual de marca oficial.

Al confirmar, actualizar `tokens.css` y esta página con la fuente de cada valor.
