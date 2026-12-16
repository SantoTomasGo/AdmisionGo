# Puesta en marcha (solo GitHub)

La plataforma funciona solo con GitHub. No requiere Supabase ni Cloudflare.

| Pieza | Dónde vive |
|---|---|
| Aplicación web | GitHub Pages (`.github/workflows/pages.yml`, se publica con cada cambio en `main`) |
| Catálogo, fuentes, biblioteca y plantillas base | Archivos JSON en `data/` del repositorio |
| Actualización del catálogo | GitHub Actions, cada lunes (`sync.yml`). Deja propuestas en `data/sync/propuestas.json`; la app las muestra en **Revisión** |
| Postulantes, seguimientos, propuestas y firma | **Solo en el navegador del ejecutivo** (localStorage). Nunca se suben al repositorio |
| Extensión Chrome/Edge | GitHub Releases (`extension.yml`, al crear una etiqueta `ext-vX.Y.Z`) |

## 1. Activar GitHub Pages
1. Repositorio → **Settings → Pages** → *Source*: **GitHub Actions**.
2. Ejecuta **Actions → Publicar en GitHub Pages → Run workflow** (o haz un commit en `main`).
3. La dirección queda en Settings → Pages (por ejemplo `https://santotomasgo.github.io/AdmisionGo/`).

> En un repositorio **privado**, GitHub Pages requiere un plan pagado de la cuenta (GitHub Pro, Team o Enterprise). Con plan gratuito, el repositorio debe ser público.
> Si se hace público: no contiene datos de postulantes, pero sí los aranceles 2027 de Sede Online tomados de MÍMIR (fuente secundaria, de origen interno). Antes de publicar, decide si esos valores pueden quedar visibles; si no, borra `data/catalogo/sede-online-2027-mimir.json` del repositorio y cárgalos solo localmente.

## 2. Sincronización semanal
No requiere secretos. Se puede lanzar a mano en **Actions → Sincronizar catálogo → Run workflow** (con un límite de fichas para probar). Al terminar, Pages se vuelve a publicar.

## 3. Respaldo de los datos del ejecutivo
Los postulantes viven en el navegador. En la app: **Respaldo de mis datos → Descargar respaldo** al cierre de cada jornada, y guardar el archivo en OneDrive institucional. Para cambiar de equipo: **Restaurar** con ese archivo.

## 4. Extensión
1. Crea una etiqueta: `git tag ext-v1.0.0 && git push --tags` (o Actions → Publicar extensión → Run workflow).
2. Descarga `extension.zip` de la Release, descomprímelo y en `edge://extensions` activa *Modo de desarrollador* → *Cargar desempaquetada*.
3. En *Opciones* de la extensión escribe la dirección de GitHub Pages y deja vacíos los campos de Supabase.

## Opcional: varios ejecutivos compartiendo datos
Si más adelante varios ejecutivos necesitan ver los mismos postulantes, la app ya trae el modo Supabase (esquema, seguridad por fila, respaldos). Ver `docs/opcional-supabase/`.
