# HANDOFF-CODEX: traspaso completo de AdmisionGo (Santo Tomás)

> Documento para que Codex (u otro agente) **continúe el proyecto desde cero, sin asumir nada**.
> Escrito el 17-12-2026. Idioma de trabajo con el usuario: **español de Chile**, mensajes cortos y directos.
> No contiene datos de postulantes ni secretos.

---

## 1. Qué es y para quién

- **Usuario dueño:** eduardo, Ejecutivo de Admisión **Online** de Santo Tomás (Chile). Atiende postulantes todo el día por **WhatsApp Web** y **Outlook**. Sus compañeros ejecutivos (no técnicos) también usan la herramienta.
- **Objetivo:** que el ejecutivo, en segundos, tome un postulante, elija la carrera y le envíe una propuesta profesional (imagen/ficha de la carrera con valores vigentes + mensaje + malla PDF) por WhatsApp o correo, y lleve el seguimiento en una planilla. Todo gratis, sin servidores propios y sin depender de su PC.
- **Piezas:**
  1. **Plataforma web AdmisionGo**: React 19 + Vite 8, publicada en GitHub Pages.
  2. **Extensión de navegador** MV3 para Edge y Chrome: pega en WhatsApp Web, abre correos en Outlook y ofrece acceso rápido.
  3. **Instalador/actualizador para Windows** (.bat + tarea programada) que mantiene la extensión al día sin zip ni clics.
- **Inspiración y estándar de calidad:** su otro proyecto **Claro Go** (repo público `cotizadora/clarogo`, web https://cotizadora.github.io/clarogo/, extensión "GoExt"). eduardo compara todo con Claro Go: "allí funciona fluido".

## 2. Enlaces y cuentas

| Qué | Dónde |
|---|---|
| Repo (público) | https://github.com/SantoTomasGo/AdmisionGo, rama `main` |
| App en producción | https://santotomasgo.github.io/AdmisionGo/ (HashRouter: `#/atender`, `#/postulantes`…) |
| Página del instalador de la extensión | https://santotomasgo.github.io/AdmisionGo/ext/ |
| Instalador | https://santotomasgo.github.io/AdmisionGo/ext/instalar-admision.bat |
| Zip de la extensión (lo usa el instalador; **nunca** se entrega al usuario) | https://santotomasgo.github.io/AdmisionGo/ext/extension.zip y releases/latest/download/extension.zip |
| Versión publicada de la extensión | https://santotomasgo.github.io/AdmisionGo/ext/version.json |
| Selectores remotos de WhatsApp | https://santotomasgo.github.io/AdmisionGo/ext/whatsapp.json |
| Referencia Claro Go | https://github.com/cotizadora/clarogo, archivo `extension/fondo.js` (funciones `chatRapido`, `soloLamina`, `laminaAlCargar`, `abrirWhatsApp`) |

- **Cuentas GitHub de eduardo:** `cotizadora` (personal, colaborador de AdmisionGo) y `SantoTomasGo` (dueña del repo). En el navegador alterna entre ambas.
- Repo **público por decisión de eduardo** ("no quiero pagar nada", Pages en repo privado exige plan pagado). Acepta que los aranceles tomados de MÍMIR queden visibles. **No debe haber secretos ni datos de postulantes en el repo.**

## 3. Reglas NO negociables (textuales del usuario + decisiones)

### Condiciones originales (textuales)
"No inventar información institucional. No inventar precios ni beneficios. No copiar indiscriminadamente la herramienta MÍMIR. No depender de este computador para mantener el servicio activo. No implementar funcionalidades ficticias. No utilizar logotipos recreados. No utilizar tipografías institucionales sin verificar su disponibilidad y condiciones de uso. No almacenar información sensible de postulantes sin medidas adecuadas de seguridad. No exponer claves, tokens ni credenciales en el frontend o repositorios públicos. No depender de una integración CRM que todavía no está disponible. No eliminar ni modificar funcionalidades existentes sin justificación. No limitarse a entregar recomendaciones: implementar efectivamente lo que sea viable."

"No intentes vulnerar sistemas, acceder a información privada, utilizar credenciales ajenas ni extraer datos de servicios protegidos."

### Identidad visual
- Colores verificados en el CSS de santotomas.cl: `#004F45` (primario), `#00362F` (oscuro), `#008272` (acento), `#009C88`, `#F26549` (cálido/coral). Tokens en `src/theme/tokens.css`.
- Fuentes (Google Fonts, libres): **Oswald** (títulos), **Roboto Condensed**, **Roboto**. DIN Next y Gotham (usadas en tupuedes) son comerciales: **no usar**.
- Logo: **solo** el SVG oficial `public/logos/logo-st-horizontal.svg` (blanco, va sobre banda verde `#004F45`). **Jamás** dibujar, recrear ni generar logos con IA.
- **No debe parecerse a MÍMIR** (herramienta interna no oficial de otros ejecutivos).

### Datos
- Nunca inventar precios, beneficios ni fechas. Dato faltante = se omite o queda "pendiente".
- Cada dato lleva su procedencia: `oficial` / `secundaria` / `pendiente` / `desactualizada`.
- No mezclar instituciones: **UST** (Universidad), **IP** (Instituto Profesional) y **CFT** (Centro de Formación Técnica).
- Nunca sobrescribir datos verificados.
- MÍMIR y los correos .msg que comparte eduardo son **fuente secundaria**. No guardar nombres de asesores ni datos personales que vengan en ellos.

### WhatsApp (lo más sensible: ver sección 7)
- **Nunca** `wa.me`, `api.whatsapp.com` ni **pestañas nuevas** si ya hay una de WhatsApp Web abierta (WhatsApp muestra "abierto en otra ventana / Usar aquí").
- Usar la pestaña de WhatsApp Web **ya cargada**. Solo si no existe ninguna, abrir una.
- El número se escribe en el buscador que aparece al presionar **"+" (Nuevo chat)**, **nunca** en el buscador principal "Buscar un chat o iniciar uno nuevo". Palabras de eduardo: "no lo tienes que pegar en búsqueda el número, sino en el símbolo +, ahí lo obliga a abrir la ventana".
- Respaldo aceptado (igual que Claro Go): si el + no abre el chat, la **misma pestaña** navega a `https://web.whatsapp.com/send?phone=569XXXXXXXX`.
- Orden: **imagen (ficha) primero, luego el texto** (como comentario de la imagen o en la caja); **la malla PDF va después** de que el ejecutivo envía.
- **Nunca enviar automáticamente**: el ejecutivo revisa y presiona Enter/Enviar.
- Mensajes **sin enlace a tupuedes.cl**: la idea es que el postulante siga conversando con el ejecutivo.
- Formato nativo de WhatsApp (`*negrita*`, `_cursiva_`).
- Debe funcionar en **Edge y Chrome** y con **WhatsApp normal y WhatsApp Business**: misma web, web.whatsapp.com.

### Extensión e instalación
- **Nunca distribuirla como zip** al usuario. Se instala con el `.bat` de `/ext/` y queda en `Documentos\Santo Tomás\Extension Admision`, siempre esa subcarpeta.
- Actualización **automática, centralizada y en segundo plano**. Nunca abrir pestañas, recargar la plataforma ni interrumpir mientras el ejecutivo atiende a un cliente.
- **Versión visible** en la web y en la extensión.
- eduardo **odia** el sistema de actualización ("es un desastre, en Claro Go era más fácil"). Hay que minimizar los cambios en la extensión y preferir arreglos en la web o en `ext/whatsapp.json`, que se lee en cada envío.

### Personas, ficha y adjuntos
- Nombres siempre con mayúscula inicial ("RODRIGO GONZÁLEZ de la fuente" → "Rodrigo González de la Fuente"), en `src/lib/nombres.js`.
- Trato por género con diccionario de nombres (neutro si hay duda). El ejecutivo puede cambiarlo.
- Fotos base de la ficha: adultos chilenos de **35-50 años**, profesionales. Versión **hombre** `<slug>.jpg` y **mujer** `<slug>-mujer.jpg`. Se usa la de mujer si el trato es femenino; si falta, la normal.
- Ficha: diseño **B "Blanco editorial"** por defecto; el ejecutivo puede elegir A (Panel verde) o C (Foto completa).
- **La malla oficial (PDF) de la carrera se adjunta siempre**, por WhatsApp, Outlook y celular.

## 4. Fuentes de datos

| Fuente | Qué se toma | Cómo |
|---|---|---|
| **tupuedes.cl** (portal de admisión, WordPress) | Catálogo de carreras, fichas, PDFs de malla | Sitemap https://www.tupuedes.cl/carrera-sitemap.xml (144 carreras: UST 30, IP 74, CFT 40). `scripts/sync/sync-tupuedes.mjs` (semanal) y `scripts/sync/mallas.mjs` (copia 141 PDFs a `public/mallas/<INST>/<slug>.pdf` + `indice.json`, ~145 MB). **Aranceles 2027 NO son públicos ahí.** |
| **santotomas.cl** | CSS (colores, fuentes) y SVG oficial del logo | Verificado manualmente. Desde el entorno cloud de Claude estaba bloqueado. |
| **CNED, base INDICES** | Fuente oficial de aranceles | Bloquea descarga automática; solo manual. Aún no integrada. |
| **MÍMIR** (interna, "uso interno, no oficial") | Aranceles y matrícula 2027 de **38 programas Sede Online**, descuentos de campaña | Cargados como **secundaria** en `data/catalogo/sede-online-2027-mimir.json` y `data/catalogo/descuentos-mimir-2027.json` (campaña arancel 0-40 %, matrícula contado 50 %, válido si el id del valor termina en `:mimir` y es Sede Online 2027). MÍMIR a su vez viene de Excel internos ("Aranceles 2027.xlsx", "Cotizador_Resumido_Santo_Tomas_2027.xlsx", tabla campaña diciembre periodo 202732). |
| **Correo .msg** de Admisión que compartió eduardo | Corroboró valores de IA Aplicada PCE = MÍMIR; campaña 25 %/50 % hasta 18-12-2026; secciones del correo tipo | En `corroboraciones` de descuentos. **Sin datos personales.** |
| `data/conocimiento/admision-2027.json` | Fechas clave Sede Online 2027 (inicio 15-mar-2027, cierre 25-abr-2027), Webpay, CAE, documentos | Usado en `src/lib/propuesta.js` → `seccionesCorreo` |

Documentación interna: `docs/fuentes.md`, `docs/identidad-visual.md`, `docs/arquitectura.md`, `docs/puesta-en-marcha.md`. La guía de fuentes también está en la app (`#/fuentes`).

## 5. Arquitectura y rutas exactas del repo

```
.github/workflows/
  ci.yml          tests + lint en cada push
  pages.yml       build web + build-extension --pages → GitHub Pages (en push a main,
                  workflow_dispatch y al terminar sync.yml / mallas.yml)
  extension.yml   workflow_dispatch(version) → build zip → crea release ext-vX.Y.Z
  sync.yml        lunes 07:00 Chile: sincroniza catálogo tupuedes
  mallas.yml      lunes 08:00 Chile: copia mallas PDF
src/
  App.jsx         rutas (HashRouter): / Inicio, /atender, /postulantes, /postulantes/:id,
                  /carreras, /mensajes, /propuesta/:id, /mi-cuenta, /fuentes
  pages/Inicio.jsx (+ theme/inicio.css, prefijo .ini-)  diseño "B · Banda verde" elegido por eduardo
  pages/Atender.jsx   FLUJO PRINCIPAL (ver §6)
  pages/Postulantes.jsx  planilla de seguimiento
  pages/Catalogo.jsx, Plantillas.jsx, Propuesta.jsx, MiCuenta.jsx (nombre/firma del ejecutivo), Bienvenida.jsx (primer uso)
  components/Version.jsx  muestra "Web X · Extensión Y"
  lib/ficha.js        compone la ficha en <canvas> (ESTILOS_FICHA A/B/C, rutaBase(carrera, genero))
  lib/correo.js       htmlCorreo (600px corporativo), armarEml (.eml X-Unsent), abrirEnOutlook
  lib/whatsapp.js     enviarWhatsApp(tel, texto, imagen, documento) vía postMessage a la extensión;
                      puedeCompartir/compartirEnCelular (navigator.share en móvil)
  lib/malla.js        cargarMalla (lee mallas/indice.json)
  lib/propuesta.js    textos de propuesta + seccionesCorreo
  lib/mensajes.js, plantillas.js  plantillas de mensajes (+ firma)
  lib/descuentos.js   descuentos MÍMIR (secundaria)
  lib/seguimiento.js  ETAPAS (colores), 13 TIPIFICACIONES, urgencia(), planillaCSV()
  lib/nombres.js      capitalización y género
  lib/datos-local.js  datos en localStorage, clave 'st-admision-local-v1' (los postulantes NUNCA salen del navegador)
  lib/datos-supabase.js / supabase.js  modo opcional NO activo (docs/opcional-supabase)
extension/            fuente de la extensión MV3
  manifest.json       versión actual 1.16.1; permisos contextMenus, scripting, storage,
                      clipboardWrite, alarms, idle, downloads, downloads.open
  fondo.js            service worker (module): abrirEnWhatsApp, abrirCorreo, activación de versiones
  whatsapp.js         content script en web.whatsapp.com: busca el chat, pega imagen/texto/malla
  puente.js           content script en la plataforma: postMessage web ↔ extensión, copia de datos
  popup.html/js       ventanita (acceso rápido, versión, "Actualizar ahora")
  lib/plataforma.js   PLATAFORMA = 'https://santotomasgo.github.io/AdmisionGo/'
public/
  ext/index.html            página del instalador
  ext/instalar-admision.bat instalador/actualizador Windows
  ext/whatsapp.json         selectores remotos de WhatsApp (leídos en cada envío)
  (en build) ext/version.json y ext/extension.zip  generados por scripts/build-extension.mjs --pages
  imagenes/base/<INST>/<slug>.jpg y <slug>-mujer.jpg  fotos base de fichas
  mallas/<INST>/<slug>.pdf + indice.json
  logos/logo-st-horizontal.svg  logo oficial
  og.jpg, ext/og-ext.jpg    miniaturas de enlace (1200×630)
scripts/
  build-extension.mjs  arma dist-ext/extension.zip + version.json (con --pages los copia a dist/ext/)
  sync/sync-tupuedes.mjs, sync/parse-ficha.mjs, sync/mallas.mjs
data/catalogo/*.json, data/conocimiento/admision-2027.json, data/sync/*.json
tests/  vitest: instalador (lint del .bat), seguimiento, propuesta, plantillas, rut, parse-ficha
docs/   arquitectura, fuentes, identidad-visual, puesta-en-marcha, opcional-supabase/
```

**Archivos que están en una rama y no en main:** la rama `origin/claude/project-thread-4bdor4` (PR #1, hilo de imágenes) tiene `src/lib/promptImagen.js` (prompts de ChatGPT por carrera, botón "Copiar prompt de imagen" en Catálogo, `npm run prompts` → `docs/prompts-imagenes-carreras.md`), `tests/promptImagen.test.js` y `scripts/disenos-ficha.py` (referencia del diseño B). Revisar ese PR antes de mezclarlo.

**Versiones actuales:** web **2.12.1** (`package.json`), extensión **1.16.2** (`extension/manifest.json`, release `ext-v1.16.2`).

## 6. Flujo de punta a punta (lo que hace el ejecutivo)

1. **Primer uso** (`Bienvenida.jsx`): el ejecutivo escribe su nombre (y firma en `#/mi-cuenta`). Texto para compañeros: `/mnt/project-files/santo-tomas-admision/mensaje-primer-uso.txt` (copia fuera del repo).
2. **Atender** (`#/atender`):
   - Postulante: nombre (se capitaliza y detecta el trato) y teléfono.
   - Carrera: buscador → elige el programa (institución + modalidad).
   - Descuentos: chips de campaña MÍMIR (solo Sede Online 2027, marcados como secundarios), si corresponde.
   - Qué enviar: propuesta, respuesta o documentos pendientes; solo pide lo que el ejecutivo sabe.
   - Se **compone la ficha** (canvas, estilo B por defecto) con la foto hombre/mujer según el trato y los valores vigentes. Si falta un dato, se omite.
   - Se carga la **malla PDF**.
3. **Enviar:**
   - **WhatsApp**: la web hace `postMessage` → `puente.js` → `fondo.js` → pestaña de WhatsApp → `whatsapp.js`. Pega la ficha y el texto como comentario. El ejecutivo presiona Enter y luego se pega la malla PDF, que vuelve a enviar él.
   - **Outlook**: genera un `.eml` con `X-Unsent: 1`. Lleva Para, Asunto, HTML corporativo de 600 px, logo PNG rasterizado del SVG oficial y ficha JPEG (ambos CID), firma y la malla adjunta. Con la extensión, `chrome.downloads` lo guarda en `Descargas\Admision ST\` y lo abre (Outlook clásico muestra el correo listo para revisar y enviar). Sin extensión, se descarga normal.
   - **Celular** (sin extensión): `navigator.share` con ficha PNG + malla PDF + texto. En pantallas de menos de 760 px, la planilla se muestra en tarjetas.
4. **Seguimiento** (`#/postulantes`): planilla con KPI, búsqueda, filtros por institución, chips de agenda y de etapa (con colores), selector de etapa, **tipificación** (13, cada una con etapa y días hábiles para el próximo contacto), fecha y descarga a Excel (CSV `;` con BOM). Etapas: nuevo, contactado, interesado, cotizado, postulando, documentación, matriculado, "No contesta", "Desiste".
5. **Inicio** (`#/`): métricas (atrasados, hoy, próximos 7 días, en proceso), agenda de hoy, accesos rápidos y actividad reciente.

## 7. WhatsApp: cómo funciona HOY (1.16.1) y por qué

### Método actual (replica Claro Go)
`extension/fondo.js` → `abrirEnWhatsApp`:
1. Busca pestañas `https://web.whatsapp.com/*`. Usa la activa o la primera. Si no hay ninguna, crea **una** y espera `complete` y un `st-ping` del content script (hasta 20 s).
2. Lee `ext/whatsapp.json` (selectores) y manda `st-abrir-chat` a `whatsapp.js`.
3. `whatsapp.js` → `abrirChat`:
   - Si el chat abierto ya es ese número (`esElChat`), lo usa.
   - Si no, **`porMetodoClaro`**, copiado de `chatRapido` de GoExt:
     - clic en + (Nuevo chat);
     - el buscador es el campo visible que **aparece** después del clic (comparación antes/después);
     - escribe el número y busca resultados en el panel;
     - abre el chat solo si hay **exactamente 1** resultado real (se descartan "Nuevo grupo", "Nueva comunidad", "Contactos en WhatsApp"…).
   - Si eso falla, `porNuevoChat`: variante propia que también usa el +, reutiliza el panel si ya estaba abierto y cierra tooltips.
   - **Nunca** usa el buscador principal. Si todo falla, responde `{porEnlace: true}`.
4. Con `porEnlace`, `fondo.js` navega **la misma pestaña** a `https://web.whatsapp.com/send?phone=<número>`. Luego espera la carga y el content script, y reenvía con `yaAbierto: true`: espera hasta 45 s a que el chat y su caja estén listos.
5. **Pegado:**
   - `pegarImagen`: ClipboardEvent paste con un File en la caja → aparece la vista previa con su campo de comentario.
   - El texto se escribe en el comentario (si es corto) o queda en la caja después de enviar la imagen.
   - `prepararDocumento`: cuando el ejecutivo envía, pega la malla PDF solo si sigue en el mismo chat.
   - La caja de WhatsApp es un editor **Lexical**: para vaciarla se usa un Range más `beforeinput deleteContentBackward` (execCommand('delete') no basta).

### DOM real de WhatsApp Web (diciembre 2026, verificado en su PC)
- Buscador principal: `<input role="textbox" aria-label="Buscar un chat o iniciar uno nuevo">`, **sin atributo type**.
- Botón Nuevo chat: `aria-label="Nuevo chat"` (íconos posibles `data-icon="new-chat-outline"`).
- El buscador de Nuevo chat también dice "Buscar…" (por ejemplo "Buscar un nombre o número"): **no confundirlo con el principal**.
- Caja de mensaje: `#main [data-testid="conversation-compose-box-input"]` (Lexical). Cabecera: `#main header`. Lista: `#pane-side`, filas `role=row` / `role=listitem`.
- El título del chat trae marcas invisibles U+202A/U+202C y "(Tú)" en el chat propio: normalizar antes de comparar (`limpio()`).
- Aparecen tooltips nuevos ("Visualiza llamadas recientes…", con X) y banners ("Llega a más clientes más rápido" en Business) que tapan el panel: `cerrarAvisos()`.

### Diferencia pendiente con Claro Go
GoExt **no usa content script persistente**: inyecta la función con `chrome.scripting.executeScript({func})` en cada uso, así el código siempre está fresco y no queda "huérfano" tras actualizar. AdmisionGo usa el content script `whatsapp.js` y lo inyecta con `files:` si no responde al ping. Si sigue fallando en el WhatsApp real (1.16.2 aún usa el content script para pegar), **el siguiente paso recomendado** es pasar `porMetodoClaro` + pegado a `executeScript({func})` exactamente como `chatRapido`/`soloLamina` de GoExt.

## 8. Instalación y actualización de la extensión (Windows)

- El ejecutivo abre https://santotomasgo.github.io/AdmisionGo/ext/ y ejecuta `instalar-admision.bat`. Este:
  1. descarga `ext/extension.zip` con `curl.exe -fsSL --ssl-no-revoke` (con PowerShell de respaldo) y la descomprime en `%USERPROFILE%\Documents\Santo Tomás\Extension Admision` (robocopy /MIR /XF actualizador.json);
  2. escribe el marcador `actualizador.json` (`{"gestionada":true}`) en esa carpeta;
  3. crea `%LOCALAPPDATA%\AdmisionST\actualizar-admision.bat` (vuelve a bajar el instalador en modo `/silencioso`) y el lanzador `admision-silencioso.vbs` (sin ventana);
  4. crea la tarea programada **"Admision ST actualizar"** cada 30 min (`schtasks /sc minute /mo 30`);
  5. registra el protocolo `admisionst://` (HKCU), que ejecuta el VBS; lo usa el botón "Actualizar ahora" del popup.
- **Una sola vez**, el ejecutivo carga la carpeta en `edge://extensions` o `chrome://extensions`: Modo desarrollador → "Cargar descomprimida".
- **Activación de versiones nuevas** (`fondo.js`): la tarea deja los archivos nuevos en la carpeta y la extensión hace `chrome.runtime.reload()` solo al iniciar el navegador, o cuando el equipo lleva **3 min inactivo** (`chrome.idle`), sin el popup abierto y sin un envío en curso (`ocupado_hasta` en storage.session). Nunca recarga la plataforma ni WhatsApp.
- Si una carpeta no es "gestionada", el popup avisa "Esta copia no se actualiza sola…" con "Ver cómo".
- Red corporativa: curl falla con `CRYPT_E_NO_REVOCATION_CHECK` si no se usa `--ssl-no-revoke`.

## 9. Cómo publicar

- **Web:** cualquier push a `main` dispara `pages.yml`.
  - Si `deploy-pages` falla con "No artifacts named github-pages", re-ejecutar los jobs fallidos.
  - Si falla por "artifact metadata", **no** re-ejecutar (duplica artefactos): lanzar `pages.yml` por `workflow_dispatch`.
- **Extensión:**
  1. Subir `"version"` en `extension/manifest.json`.
  2. Hacer push.
  3. **Esperar ~30 s** y luego:
     ```
     gh api -X POST repos/SantoTomasGo/AdmisionGo/actions/workflows/extension.yml/dispatches -f ref=main -f "inputs[version]=X.Y.Z"
     ```
  - Si se despacha justo después del push puede tomar el commit anterior: eso pasó con **ext-v1.15.3, que quedó con el código de 1.15.2 y no sirve**.
  - Las sesiones de Claude no pueden crear ni borrar releases por API; solo vía este workflow.
  - El instalador baja el zip desde Pages (`ext/extension.zip`), que se publica en el mismo `pages.yml`.
- **Selectores de WhatsApp:** editar `public/ext/whatsapp.json` y hacer push. Llega sin actualizar la extensión; las claves desconocidas se ignoran.
- Commits en español, descriptivos.

## 10. Cómo probar

- `npm ci` · `npm test` (vitest, 32 tests) · `npm run lint` · `npm run build` · `npx vite preview --port 4173`.
- **Mocks de WhatsApp** (estaban en el entorno cloud de Claude, en `/home/user/pruebas-wsp`, **no están en el repo**):
  - `mock-real.html` reproduce el DOM real: buscador sin type, botón Nuevo chat con panel propio, tooltip "Visualiza llamadas recientes" con X, caja Lexical simulada, ruta `/send?phone=`.
  - Los scripts Playwright (`real2..real7.mjs`) cargan la extensión con `chromium.launchPersistentContext(..., {args:['--headless=new','--load-extension=dist-ext/extension']})`, interceptan `https://web.whatsapp.com/**` con el mock y prueban: número nuevo, panel ya abierto, contacto guardado, sin pestaña y respaldo por enlace.
  - Conviene recrearlos dentro del repo (`tests/e2e/`).
- **La prueba que importa es en el WhatsApp real** de eduardo: número de prueba **927690949** (el suyo). Dejar el mensaje escrito **sin enviar**.

## 11. Entorno de eduardo

- Windows corporativo (usuario `eperez26`). Red que bloquea la consulta de revocación de certificados.
- **Microsoft Edge** (principal) y **Google Chrome**, este último con **WhatsApp Business**. La extensión se carga desde la misma carpeta en ambos.
- Outlook clásico de escritorio con el complemento "Oracle Sales for Outlook": el CRM probable es Oracle Sales, **sin acceso**; no depender de él.
- Imágenes generadas con ChatGPT: `C:\Users\eperez26\Documents\Santo Tomás\imagenes` (nombres "NN Nombre carrera").
- Las sesiones de Claude en la nube **no** pueden abrir santotomasgo.github.io, santotomas.cl, tupuedes.cl ni web.whatsapp.com (proxy), ni acceder a su PC.

## 12. Historial de errores de hoy (17-12) y sus causas

| Síntoma | Causa | Arreglo |
|---|---|---|
| El instalador no descargaba en la oficina | curl con `CRYPT_E_NO_REVOCATION_CHECK` | `--ssl-no-revoke` y respaldo con PowerShell |
| El actualizador de Windows quedaba corrupto (13 líneas malas) | En el .bat, `echo … 1>>archivo` / `2>>` al final de la línea se comía "1" y "2>&1" | Redirección al principio: `>>"%ACT%" echo …`; VBS devuelve el código real; test `tests/instalador.test.js`. **Los compañeros con instalación vieja deben re-ejecutar el instalador una vez.** |
| "Actualizar ahora" abría pestañas y quedaba pegado en "Bajando la versión nueva…" | Página actualizar.html | Eliminada; todo en segundo plano |
| Aviso de versión nueva pegado | Flag `version_lista` nunca se limpiaba | 1.15.1: se limpia al instalar/actualizar, al iniciar y antes de activar |
| No encontraba el buscador | Selector `input[type="text"]`; el real no tiene type | CAMPO incluye `input[role="textbox"]`, `input:not([type])` |
| "WhatsApp está abierto en otra ventana" | Se navegaba con api.whatsapp.com / se abría otra pestaña | Usar la pestaña existente; respaldo solo en la misma pestaña con web.whatsapp.com/send |
| En pestaña nueva no pegaba | El content script aún no estaba listo | Esperar `st-ping` |
| No reconocía el chat abierto | Título con U+202A/U+202C y "(Tú)" | `limpio()` (1.15.2) |
| Texto duplicado o no se borraba | Editor Lexical ignora execCommand('delete') | `vaciar()` con Range + beforeinput (1.15.2) |
| "Ese número no aparece en WhatsApp" | Tooltip "Visualiza llamadas recientes" con X confundía el panel; el panel Nuevo chat quedaba abierto de un intento anterior; el buscador de Nuevo chat se excluía por decir "Buscar…" | `cerrarAvisos`, `cajaNuevoChat`, `buscadorPrincipal` (1.15.4) |
| 1.15.3 rota | Dispatch inmediato tomó el commit anterior | Publicada 1.15.4; luego 1.16.0 (método Claro Go) y 1.16.1 (nunca el buscador principal) |
| 1.16.1 en Edge real (927690949): el + falló, el respaldo cambió la pestaña a /send?phone=, WhatsApp abrió el chat en ~10 s **sin recargar** (diálogo "Iniciando chat"), pero quedó vacío | `tabs.onUpdated` 'complete' nunca llega (WhatsApp no recarga); fondo.js esperaba 60 s. Además la web no mostraba el resultado real | **1.16.2**: texto en la URL (`/send?phone=…&text=…`, como Claro Go); en vez de 'complete', `executeScript` cada 300 ms (máx 20 s) hasta ver caja + número en cabecera o el texto en la caja; luego ficha y malla. Orden del modo rápido: `porNuevoChat` (código probado en su WhatsApp a las 13:32) y luego `porMetodoClaro`. La web muestra en Atender (`.envio-wsp`) lo que respondió la extensión. |

## 13. Estado exacto y pendientes

**Probado en el WhatsApp real de eduardo:** hasta la 1.15.2: el pegado de imagen y texto funcionó en chats ya abiertos; la búsqueda de números nuevos falló (motivo de 1.15.3 en adelante). La 1.15.2 estaba instalada en su Edge. La sesión en su PC reparó a mano su actualizador.

**Probado en real (17-12, 14:40):** 1.16.1 abrió el chat por el respaldo pero no pegó nada (ver tabla §12). **Probado solo con mocks:** 1.16.2 (respaldo sin esperar 'complete') y 1.16.1 completa (método +, panel abierto, tooltip, contacto guardado, respaldo `/send` en la misma pestaña, malla después de enviar). Outlook .eml validado por parseo (X-Unsent, To, Subject, logo, ficha ~216 KB, malla). Móvil validado con capturas en Pixel 7.

**Pendiente inmediato:**
1. Probar **1.16.2** en su **Edge y Chrome (WhatsApp Business)** con el número **927690949**, **sin enviar**.
2. Si falla, aplicar el siguiente paso de §7: `executeScript({func})` como GoExt. Si es solo un selector, editar `ext/whatsapp.json`.
3. Confirmar que el actualizador lleva la 1.16.1 a su carpeta sin intervención (tarea cada 30 min + activación en inactividad). Si su Edge quedó en una versión vieja, una vez: re-ejecutar el instalador y Recargar en edge://extensions.

**Después:**
- Imágenes base **hombre y mujer** de las otras **37 carreras Online** y luego de las **presenciales**: `public/imagenes/base/<INST>/<slug>.jpg` y `<slug>-mujer.jpg`, fotos verticales 2:3 sin texto ni logos, adultos chilenos de 35-50 años. Hoy solo existe Administración Pública (IP).
- Revisar y mezclar el PR #1 (promptImagen.js / disenos-ficha.py).
- Aranceles oficiales (CNED) cuando eduardo consiga la base o los Excel internos, para pasar de "secundaria" a "oficial".
- Mantener la regla: cada cambio se publica, se verifica y se le informa con la versión.

## 14. Cómo trabajar con eduardo

- Quiere resultados terminados, no recomendaciones. Le molesta repetir instrucciones: **relee la sección 3 antes de tocar WhatsApp**.
- Prefiere elegir entre 2 propuestas con capturas antes de cambios visuales grandes.
- Su tiempo y su cuota semanal importan: cambios pequeños, probados y publicados, con un mensaje corto de qué cambió y en qué versión.
-

## 15. Estado de continuidad — 21-12-2026

### Identificación del proyecto

- Carpeta local: `C:\Users\eperez26\Documents\Santo Tomás\AdmisionGo-src`
- Repositorio: `https://github.com/SantoTomasGo/AdmisionGo`, rama `main`.
- Web publicada: `https://santotomasgo.github.io/AdmisionGo/`
- Versión de esta entrega: `2.13.45`.
- Publicación: ejecutar `2_SUBIR_A_GITHUB.bat` desde la carpeta local.

### Cambios recientes

- Los mensajes categorizados ya no mezclan texto heredado de otra plantilla.
- Remarketing usa exclusivamente su plantilla seleccionada.
- Se eliminó la segunda caja de texto del paso 3; la vista previa principal queda al centro.
- Los mensajes del paso 3 se separan en columnas Troncal y Remarketing.
- La carrera se filtra a modalidad online; nunca seleccionar presencial cuando existan duplicados.
- La plantilla y el modo de trabajo se conservan en memoria local para campañas repetidas.
- La plantilla de correo conserva logo, ficha, banners y firma del perfil.
- Se corrigió el BOM UTF-8 que invalidaba `package.json` para `JSON.parse` en Vite; la reparación queda en la versión `2.13.44`.
- La pantalla Atender usa un único scroll de página; los paneles ya no atrapan el scroll en columnas internas.
- WhatsApp acepta la solicitud actual aunque la extensión haya perdido el vínculo temporal con CRM al recargarse.

### Publicación en Windows

1. Abrir `C:\Users\eperez26\Documents\Santo Tomás\AdmisionGo-src\2_SUBIR_A_GITHUB.bat`.
2. El archivo crea el commit y ejecuta `git push origin main`.
3. La validación local de npm está omitida porque este equipo no instala el binario nativo de Rolldown.
4. GitHub Actions debe ejecutar las pruebas y la compilación. Revisar `https://github.com/SantoTomasGo/AdmisionGo/actions`.
5. Después de un push exitoso, esperar Pages y recargar con `Ctrl+F5`.

### Reglas para continuar

- No afirmar que la web está actualizada hasta comprobar la versión visible en la página publicada.
- Si la web muestra una versión antigua, revisar primero el commit y GitHub Actions.
- Usar la pestaña existente de AdmisionGo y WhatsApp; no abrir ventanas nuevas si hay una utilizable.
- Cuando un cliente llega desde CRM, sus datos y carrera son la fuente prioritaria.
- Para cambios visuales, inspeccionar el resultado en navegador y mantener la vista previa central como referencia única.
- Antes de cambiar mensajes, revisar `src/lib/mensajes.js`, `src/lib/plantillas.js`, `data/plantillas.json` y `src/pages/Atender.jsx`.
- No guardar nombres, teléfonos, correos ni datos de postulantes en este documento ni en el repositorio.

### Próximo paso

Confirmar en GitHub Actions que la versión `2.13.45` compila y probar el flujo CRM → AdmisionGo → WhatsApp, comprobando que la ficha y el texto queden preparados sin descartar la solicitud.
