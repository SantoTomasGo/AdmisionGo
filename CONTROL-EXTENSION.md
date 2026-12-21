# Control de AdmisionGo y extensión WhatsApp

Documento operativo para la instalación inicial, actualización y verificación del flujo AdmisionGo → WhatsApp Web.

## Rutas oficiales

- Plataforma: <https://santotomasgo.github.io/AdmisionGo/>
- Página de instalación de la extensión: <https://santotomasgo.github.io/AdmisionGo/ext/>
- Instalador inicial para Windows: <https://santotomasgo.github.io/AdmisionGo/ext/instalar-admision.bat>
- Repositorio: <https://github.com/SantoTomasGo/AdmisionGo>

La página `/ext/` es la ruta recomendada para los compañeros. No deben descargar archivos desde carpetas internas del repositorio ni usar un ZIP antiguo.

## Primera instalación en Edge o Chrome

1. Abrir la página oficial de instalación: <https://santotomasgo.github.io/AdmisionGo/ext/>.
2. Descargar y ejecutar `instalar-admision.bat`.
3. Abrir `edge://extensions` en Microsoft Edge o `chrome://extensions` en Google Chrome.
4. Activar **Modo de desarrollador**.
5. Presionar **Cargar desempaquetada**.
6. Elegir la carpeta:

   `Documentos\Santo Tomás\Extension Admision`

7. Abrir WhatsApp Web y comprobar que la extensión quede conectada.

La carpeta debe cargarse como carpeta desempaquetada; no se debe seleccionar `manifest.json` individualmente.

## Verificación obligatoria

Antes de enviar a un postulante, comprobar:

- AdmisionGo muestra el indicador de la extensión activa.
- WhatsApp Web muestra la cápsula de vigilancia.
- La cápsula indica la versión instalada y queda en estado `Conectada`.
- En la ficha aparece la imagen generada.
- Existe el botón **Copiar ficha PNG**.
- Al presionar **Enviar por WhatsApp**, el flujo abre el chat sin usar el buscador general.
- El resultado exacto del número es pulsado.
- El texto y la ficha quedan preparados en un solo mensaje.
- El ejecutivo revisa y presiona **Enviar** manualmente.

## Versiones controladas

- Web local controlada: `2.13.28`.
- Extensión local controlada: `3.0.22`.
- Identificador visible esperado en WhatsApp: `AdmisionGo WhatsApp 3.0.22 · extensión detectada`.
- La cápsula inicia minimizada, se expande con `+` y se puede mover arrastrando su encabezado.
- El correo usa una plantilla corporativa limpia: la ficha gráfica queda para WhatsApp y la malla se entrega como PDF adjunto.
- La firma pegada desde Outlook se conserva en el correo, incluyendo imágenes incrustadas.
- La ficha de carrera se adapta a un banner horizontal para correo, reutilizando la imagen de WhatsApp sin insertar la lámina vertical completa.
- “Mi cuenta” permite importar una firma PNG desde el explorador de archivos.

Si el navegador muestra una versión distinta, recargar la extensión desde la página de extensiones. Si la versión pública también es distinta, publicar nuevamente el repositorio y esperar la reconstrucción de GitHub Pages.

## Actualización de equipos ya instalados

Los equipos que ya tienen la extensión instalada deben ejecutar nuevamente el instalador desde la página `/ext/` si no reciben la versión nueva. Después:

1. Ir a `edge://extensions` o `chrome://extensions`.
2. Presionar **Recargar** en AdmisionGo WhatsApp.
3. Recargar AdmisionGo y WhatsApp Web.
4. Confirmar la versión en la cápsula.

## Diagnóstico rápido

### No aparece la imagen ni “Copiar ficha PNG”

Verificar que la web pública haya sido actualizada. La ficha usa una foto de carrera cuando existe y `og.jpg` como respaldo institucional cuando la carrera aún no tiene foto base propia.

### Se escribe el número en el buscador general

La extensión correcta debe indicar en la cápsula que busca el botón **Nuevo chat (+)**. Si no ocurre, la versión cargada es antigua: recargar o reinstalar la extensión.

### El texto se pega, pero la ficha queda como segundo mensaje

La versión controlada debe mostrar `texto y ficha preparados en un solo mensaje; presiona Enviar`. En la 3.0.22 la cápsula muestra la versión en el encabezado, aumenta su altura para conservar todo el log, selecciona explícitamente el editor de WhatsApp al limpiar borradores y la imagen se pega primero con el texto en el caption de la vista previa.

### Necesitamos enviar evidencia

Usar **Copiar log de diagnóstico** en la cápsula y enviar ese texto junto con una captura. El log permite identificar en qué etapa falló el flujo.

## Regla de publicación

Toda modificación debe actualizar el código local, publicar el repositorio y verificar las versiones en la web pública y en la cápsula de WhatsApp. No se debe anunciar una versión como disponible hasta comprobar ambas.

### Foto de usuario

En `Mi cuenta` se puede subir una foto PNG, JPG o WEBP de hasta 6 MB. AdmisionGo la recorta al centro, la comprime a una miniatura cuadrada y la muestra en el avatar del encabezado. La foto se guarda en el perfil como `foto_data`; en Supabase requiere aplicar `supabase/migrations/0002_foto_perfil.sql`.
