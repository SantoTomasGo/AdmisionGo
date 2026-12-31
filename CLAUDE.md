# AdmisionGo — traspaso total para Claude Code

Documento de continuidad preparado el 21-12-2026 para retomar el proyecto desde otro computador. Trabajar con Eduardo en español de Chile, directo y con pasos simples.

## 0. Instrucción inicial

Retoma SantoTomasGo/AdmisionGo leyendo este documento completo antes de modificar código.

- No inventes datos institucionales, precios, beneficios ni fechas.
- No pidas ni publiques contraseñas, tokens, códigos o datos de postulantes.
- Revisa git status antes de cambiar archivos.
- Valida antes de publicar y comprueba GitHub Actions/Pages.
- No afirmes que la web está actualizada sin comprobar la versión visible.
- No uses git reset --hard ni borres cambios sin autorización.
- WhatsApp debe quedar preparado para revisión; nunca enviar automáticamente.
- Excepción (decisión explícita de Eduardo, 22-12-2026): el recorrido automático de la bandeja del CRM sí presiona Enviar en WhatsApp Web y en la plantilla del WhatsApp del CRM, con ritmo humano, límite diario (sugerido 30), pausas largas y alto inmediato ante avisos. En «Enviar información» (uno a uno) el ejecutivo sigue presionando Enviar.
- Excepción (decisión de Eduardo, 31-12-2026: «Sí, actívalo»): la Atención inteligente WhatsApp tiene la opción «Enviar solo», apagada por defecto. Presiona Enviar solo a clientes que escribieron último, no contactados hoy, interesados, con respuesta completa y sin avisos; tope 30 al día sumado al masivo, pausa larga y alto ante avisos. Sin la opción, sigue dejando todo preparado.
- Uno a uno (decisión de Eduardo, 22-12-2026, actualizada): en «Flujo después de enviar» todo viene marcado por defecto, incluso «Enviar el WhatsApp solo» (la extensión presiona Enviar) y el correo por Outlook web. Tipificar es obligatorio siempre: después de cada envío (uno a uno o recorrido) la extensión vuelve al CRM, busca y abre el lead si no está a la vista, y lo tipifica.

## 1. Identidad y estado actual

- Repo: https://github.com/SantoTomasGo/AdmisionGo
- Rama: main
- Web: https://santotomasgo.github.io/AdmisionGo/
- Instalador: https://santotomasgo.github.io/AdmisionGo/ext/
- Web publicada comprobada: 2.13.53
- Extensión publicada/comunicada: 3.0.36
- Cuenta dueña: SantoTomasGo
- Cuenta colaboradora posible: cotizadora
- Carpeta local anterior: C:\Users\eperez26\Documents\Santo Tomás\AdmisionGo-src

La publicación final se hizo manualmente desde GitHub Web porque el Git local del PC corporativo no pudo autenticarse por problemas de red/certificado. La web mostró Web 2.13.53 y Pages terminó exitosamente para el último commit comprobado.

Commits remotos relevantes:
- 922176a — Actualizar AdmisionGo a 2.13.53
- f0227ff — Ajustar publicación de GitHub Pages
- 72ed5f4 — Agregar plantilla de primer contacto sin carrera
- 9adcfcd — Actualizar extensión WhatsApp 3.0.36
- fad2885 — Actualizar versión publicada de extensión
- 505041d — Actualizar rutas y plantillas de atención
- 5095b8b — Mejorar ficha y control de saludos
- 74f1441 — Completar flujo de atención y saludo inicial
- de29948 — Ajustar distribución visual de atención

## 2. Qué hace AdmisionGo

Plataforma para ejecutivos de admisión: buscar/registrar postulantes, elegir carreras, preparar propuestas, crear fichas, preparar WhatsApp/Outlook, adjuntar mallas PDF, registrar seguimiento y usar plantillas troncales/remarketing. La web está en GitHub Pages y los datos locales quedan en el navegador.

## 3. Arquitectura y archivos principales

- src/App.jsx: rutas y carga global.
- src/pages/Atender.jsx: flujo principal.
- src/pages/Postulantes.jsx: seguimiento.
- src/pages/Catalogo.jsx: carreras.
- src/pages/Plantillas.jsx: plantillas.
- src/pages/Propuesta.jsx: propuesta PDF.
- src/pages/MiCuenta.jsx: perfil/firma.
- src/lib/mensajes.js: generación y orden de plantillas.
- src/lib/saludos.js: saludo y ventana de 24 horas.
- src/lib/ficha.js: ficha canvas A/B/C.
- src/lib/whatsapp.js: puente web/extensión.
- src/lib/correo.js: correo HTML/EML.
- src/lib/malla.js: mallas PDF.
- src/lib/propuesta.js: textos de propuesta.
- src/lib/plantillas.js: valores/condiciones.
- src/lib/seguimiento.js: etapas/tipificaciones/CSV.
- src/theme/app.css y tokens.css: estilos.
- extension/manifest.json: MV3, versión 3.0.36.
- extension/fondo.js: service worker.
- extension/puente.js: web ↔ extensión.
- extension/whatsapp.js: content script WhatsApp.
- public/ext/: instalador, version.json y artefactos.
- public/mallas/: PDFs e índice.
- data/: catálogo, conocimiento y plantillas.
- scripts/: sincronización y build.
- tests/: Vitest.

Rutas: #/ inicio, #/atender atención, #/postulantes seguimiento, #/carreras catálogo, #/mensajes plantillas, #/propuesta/:id propuesta, #/mi-cuenta perfil, #/fuentes procedencia.

## 4. Reglas no negociables

Datos:
- No inventar información institucional, precios, beneficios, fechas o condiciones.
- Cada dato conserva procedencia: oficial, secundaria, pendiente o desactualizada.
- No mezclar UST, IP y CFT.
- MÍMIR es fuente secundaria/no oficial.
- CNED/INDICES es fuente oficial prevista para aranceles, aún no integrada automáticamente.
- No guardar nombres, teléfonos, correos o datos de postulantes en GitHub.
- No subir secretos, tokens, .env real ni credenciales.

Visual:
- Colores: #004F45, #00362F, #008272, #009C88, #F26549.
- Usar src/theme/tokens.css.
- Logo permitido: public/logos/logo-st-horizontal.svg.
- No recrear el logo.
- Fuentes permitidas: Oswald, Roboto Condensed y Roboto.
- No usar DIN Next/Gotham sin licencia.
- No hacer que AdmisionGo parezca MÍMIR.

WhatsApp:
- Nunca wa.me ni api.whatsapp.com.
- Excepción (decisión de Eduardo, 30-12-2026): el botón «Escríbeme por WhatsApp» de los correos es un enlace para que el cliente escriba al ejecutivo, con texto ya escrito; usa https://wa.me/. El envío de la extensión sigue sin wa.me.
- Usar la pestaña existente de https://web.whatsapp.com/.
- No abrir segunda pestaña si WhatsApp ya está abierto.
- Buscar número con Nuevo chat (+), no con el buscador principal.
- Si falla, usar la misma pestaña con web.whatsapp.com/send?phone=...
- Preparar ficha/texto; el ejecutivo presiona Enviar/Enter.
- Orden: ficha primero, texto como comentario; malla después de enviar.
- No añadir enlaces a tupuedes.cl automáticamente.

Extensión:
- No entregar ZIP directamente al usuario.
- Instalar desde /ext/instalar-admision.bat.
- Carpeta: Documentos\Santo Tomás\Extension Admision.
- Actualización silenciosa y sin interrumpir atención.
- Nunca recargar WhatsApp/plataforma durante un envío.

## 5. Cambios publicados en 2.13.53 / 3.0.36

- Plantilla primer_contacto_general para contacto sin carrera.
- Plantillas ordenadas por flujo.
- Columnas Troncal y Remarketing.
- Modo y plantilla conservados en memoria local.
- Prioridad a datos entrantes desde CRM.
- Filtrado a modalidad Online cuando corresponde.
- Eliminación de texto heredado duplicado.
- Vista previa central sin segunda caja.
- Ficha B blanco editorial con banda coral.
- Layout de atención más amplio y un único scroll.
- WhatsApp limpia mejor el editor Lexical y evita texto duplicado.
- Cápsula de WhatsApp recuerda su posición.
- Pages usa npm install --no-audit --no-fund para evitar el fallo de npm ci con dependencias nativas opcionales.

## 6. Saludo inicial

Archivos: src/lib/saludos.js y src/pages/Atender.jsx.

- Detecta encabezados que comienzan por Hola, Buenos días, Buenas tardes, Buenas noches o Saludos.
- Si hubo interacción con saludo durante las últimas 24 horas, se quita automáticamente de la vista previa.
- Aparece el check Quitar saludo inicial.
- El ejecutivo puede desmarcarlo para volver a saludar.
- También puede marcarlo aunque no exista historial.
- Al cambiar de postulante se reinicia la decisión manual.
- Después de 24 horas el saludo vuelve a estar disponible.
- No se envía nada automáticamente.

No anteponer texto heredado a mensajes categorizados ni crear una segunda caja de mensaje.

## 7. Fuentes de datos

- tupuedes.cl: catálogo y mallas. Sitemap: https://www.tupuedes.cl/carrera-sitemap.xml.
- scripts/sync/sync-tupuedes.mjs: catálogo.
- scripts/sync/mallas.mjs: PDFs.
- santotomas.cl: identidad visual/logo.
- data/catalogo/sede-online-2027-mimir.json y descuentos-mimir-2027.json: secundaria.
- data/conocimiento/admision-2027.json: fechas/reglas Sede Online.
- CNED/INDICES: arancel oficial previsto.

## 8. WhatsApp técnico

Flujo: Atender.jsx → src/lib/whatsapp.js → postMessage → extension/puente.js → extension/fondo.js → web.whatsapp.com → extension/whatsapp.js.

DOM conocido:
- Nuevo chat: aria-label="Nuevo chat".
- Buscador principal: input[role="textbox"][aria-label="Buscar un chat o iniciar uno nuevo"]; no usarlo para el número.
- Caja: #main [data-testid="conversation-compose-box-input"] o contenteditable del footer.
- WhatsApp Business muestra banners/tooltips que pueden tapar el panel.
- Normalizar títulos por marcas invisibles y "(Tú)".
- Lexical puede ignorar execCommand('delete'); usar Range y beforeinput.

Si falla WhatsApp real, revisar primero public/ext/whatsapp.json, luego extension/whatsapp.js, y después fondo.js/puente.js.

## 9. Nuevo computador

Instalar Git for Windows, Node.js 22 LTS, Edge/Chrome y Claude Code.

Comandos:
- git clone https://github.com/SantoTomasGo/AdmisionGo.git
- cd AdmisionGo
- git checkout main
- npm install --no-audit --no-fund
- npm test
- npm run lint
- npm run build
- node scripts/build-extension.mjs --pages

Si aparece Cannot find native binding de Rolldown/Oxlint, es problema nativo del entorno. Registrar el error exacto y revisar Actions; no asumir automáticamente que el código está malo.

## 10. Publicación normal

1. Revisar git status y git diff.
2. Cambiar versiones en package.json/package-lock.json y, si corresponde, extension/manifest.json.
3. Ejecutar tests/lint/build disponibles.
   Si el cambio se ve (correo, WhatsApp, plantilla, botón, pantalla) o cambia un valor por defecto, usar antes la skill revisar-antes-de-publicar (.claude/skills/): arma el mensaje real con scripts/vista-correo.mjs y se revisa con captura en el navegador.
4. Ejecutar git diff --check.
5. Crear commit descriptivo en español.
6. Push a main.
7. Esperar CI y Pages.
8. Abrir la web y comprobar Web X.Y.Z.

Si Git falla con SEC_E_NO_CREDENTIALS o certificado corporativo, no desactivar verificación ni pegar tokens en chat. Usar otra red/PC, GitHub Desktop o GitHub Web manualmente.

## 11. Instalación de extensión para usuarios

1. Abrir https://santotomasgo.github.io/AdmisionGo/ext/.
2. Ejecutar instalar-admision.bat.
3. Revisar Documentos\Santo Tomás\Extension Admision.
4. Abrir edge://extensions o chrome://extensions.
5. Activar Modo desarrollador.
6. Cargar descomprimida y elegir esa carpeta.

El instalador crea el actualizador en %LOCALAPPDATA%\AdmisionST y una tarea cada 30 minutos. curl --ssl-no-revoke existe porque la red corporativa falla al consultar revocación; no trasladar ese workaround a GitHub ni desactivar la verificación general.

## 12. Prueba manual prioritaria

Usar Edge y Chrome/WhatsApp Business con el número 927690949.

1. Abrir la web publicada.
2. Ir a Enviar información.
3. Completar nombre/teléfono.
4. Elegir carrera Online.
5. Elegir plantilla.
6. Revisar que no haya texto duplicado.
7. Confirmar el check de saludo.
8. Presionar Enviar por WhatsApp.
9. Confirmar ficha/texto preparados en la pestaña existente.
10. No presionar Enter ni Enviar.

Prueba saludo:
- Primer contacto: saludo visible.
- Registrar interacción con saludo.
- Repetir dentro de 24 horas: check marcado y saludo quitado.
- Desmarcar check: saludo vuelve.
- Después de 24 horas: saludo disponible nuevamente.

## 13. Pendientes

Prioridad alta:
- Probar 3.0.36 en Edge y Chrome/WhatsApp Business con 927690949, sin enviar.
- Confirmar que la carpeta instalada sea gestionada y se actualice.
- Si falla WhatsApp real, revisar selectores remotos y DOM actual.

Prioridad media:
- Crear/recuperar tests E2E del DOM de WhatsApp.
- Revisar branch histórica origin/claude/project-thread-4bdor4 antes de mezclar: src/lib/promptImagen.js, tests/promptImagen.test.js, scripts/disenos-ficha.py.
- Integrar arancel oficial CNED cuando exista una base autorizada.

Contenido visual:
- Faltan imágenes base hombre/mujer para varias carreras Online/presenciales.
- Adultos chilenos profesionales de 35–50 años, verticales 2:3, sin textos/logos.
- Nunca recrear el logo.

## 14. Archivos para revisar ante problemas

Mensajes/saludo:
- src/lib/saludos.js
- src/lib/mensajes.js
- src/pages/Atender.jsx
- src/pages/Plantillas.jsx
- data/plantillas.json

WhatsApp:
- src/lib/whatsapp.js
- extension/puente.js
- extension/fondo.js
- extension/whatsapp.js
- public/ext/whatsapp.json

Versión/publicación:
- package.json
- package-lock.json
- extension/manifest.json
- public/ext/version.json
- .github/workflows/pages.yml
- .github/workflows/ci.yml
- scripts/build-extension.mjs

## 15. Cómo informar a Eduardo

Siempre responder:
1. Qué cambió.
2. En qué versión quedó.
3. Si está publicado o solo local.
4. Qué debe probar, con pasos cortos.
5. Causa real y alternativa si falló algo.

Ejemplo: Listo. Publiqué la versión 2.13.53. El saludo se quita automáticamente si hubo contacto durante las últimas 24 horas y ahora puedes cambiarlo con el check Quitar saludo inicial. Prueba con el número 927690949 y deja el mensaje preparado sin presionar Enviar.

## 16. Enlaces rápidos

- Repo: https://github.com/SantoTomasGo/AdmisionGo
- Commits: https://github.com/SantoTomasGo/AdmisionGo/commits/main
- Actions: https://github.com/SantoTomasGo/AdmisionGo/actions
- Web: https://santotomasgo.github.io/AdmisionGo/
- Instalador: https://santotomasgo.github.io/AdmisionGo/ext/
- Versión extensión: https://santotomasgo.github.io/AdmisionGo/ext/version.json
- Selectores WhatsApp: https://santotomasgo.github.io/AdmisionGo/ext/whatsapp.json

## 17. Estado de cierre

- Código publicado en main: sí.
- Web visible en 2.13.53: sí.
- Pages último commit comprobado: exitoso.
- Extensión fuente 3.0.36: sí.
- Check manual para quitar saludo: sí.
- Prueba real en WhatsApp del nuevo PC: pendiente.
- Primera acción de Claude Code: leer este documento y verificar main.
