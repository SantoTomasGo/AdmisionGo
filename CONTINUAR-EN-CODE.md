# Continuar en Code: arreglos del flujo CRM → AdmisionGo → WhatsApp

Preparado el 21-12-2026. Complementa a CLAUDE.md, que sigue mandando.

## Estado

- Rama: `arreglos-flujo-crm` (sale de `main`, commit b029bf7).
- Versiones preparadas: web 2.13.54 y extensión 3.0.37.
- NO está publicado. La web sigue en 2.13.53 y la extensión en 3.0.36.
- Pages solo publica desde `main`: no unir la rama sin el visto bueno de Eduardo.
- Pruebas del repositorio: 45 de 45. Compilación correcta.
- También se probó la extensión real en Chrome con un CRM y un WhatsApp simulados. Falta la prueba con el CRM y el WhatsApp reales. Esa simulación no está en el repositorio.

## Qué estaba fallando y qué se corrigió

### Extensión
1. `fondo.js` tenía dos receptores iguales: cada orden se ejecutaba dos veces (pestañas dobles y dos escrituras a la vez en WhatsApp). Queda uno.
2. El botón "Enviar a AdmisionGo" del CRM quedaba apagado y con los datos del cliente anterior. Ahora lee el panel al hacer clic.
3. `platform.js` leía el flujo una sola vez al abrir la página. Ahora lo lee con cada cliente y limpia los botones flotantes del anterior.
4. `whatsapp.js` podía dar por abierto el chat anterior. Ahora confirma que sea el chat del cliente antes de escribir.
5. Si Nuevo chat no muestra el número (contactos guardados), usa la misma pestaña con `web.whatsapp.com/send?phone=`.
6. Al actualizarse la extensión, las pestañas abiertas se conectan de nuevo sin recargar. Si no se puede, el aviso pide F5.
7. El mes de interés del CRM ahora sí llega al mensaje.
8. La lectura del CRM está en `extension/lead.js`. Funciona con el botón, con Ctrl+Shift+A y al copiar el panel completo con Ctrl+C.
9. La malla PDF busca la opción Documento y no Fotos y videos.
10. Se repararon las tildes dañadas del popup.

### Web (`src/pages/Atender.jsx` y `src/lib`)
1. Pantalla en blanco al llegar un cliente nuevo con la ficha del anterior todavía cargada.
2. Los tres botones de Remarketing no cambiaban el texto si se estaba editando.
3. Remarketing en Outlook no tenía botones. Usa los mismos textos, con firma y el asunto de Recuperación de prospecto.
4. El botón marcado es siempre el de la plantilla en uso.
5. "Cambiar" carrera volvía a elegir la misma.
6. La carrera del CRM se elegía por una sola palabra parecida. Ahora exige coincidencia clara (`src/lib/carreras.js`); si no la hay, el ejecutivo elige.
7. Los descuentos y la carrera del cliente anterior ya no pasan al siguiente.
8. Si WhatsApp falla, no se registra como contacto enviado.
9. Quitar el saludo dejaba vacío el mensaje de Seguimiento.
10. No se puede enviar un mensaje que diga "[carrera]".
11. "Envío de cotización" abre la propuesta con valores, descuentos y PDF.
12. Los enlaces eliminados dejaban restos como "matriculaonline.".
13. El mismo teléfono con o sin +56 se reconoce como el mismo postulante.

## Decisiones que Eduardo debe confirmar

- Ctrl+C del panel completo abre el cliente en AdmisionGo automáticamente.
- "Envío de cotización" usa la propuesta con valores en vez del texto corto de la plantilla.
- Los correos de Administración Pública vuelven a incluir los cuatro banners de campaña: no aparecían por una tilde dañada en el código.

## Pendiente

1. Probar con el CRM real y WhatsApp Business, con 927690949 y sin presionar Enviar. Cargar dos clientes seguidos.
2. Si falla, pedir el texto del botón "Copiar log de diagnóstico" de la cápsula, sin datos de postulantes.
3. El popup no muestra postulantes: ya nada le envía los datos de la plataforma. No se tocó.
4. Los dos `extension.zip` guardados en el repositorio son 3.0.33. Pages genera el correcto al publicar.
5. En pantallas angostas el menú superior se corta y no se ve la versión.

## Para publicar, solo con autorización de Eduardo

1. Mostrarle el resumen de cambios.
2. Correr `npm install --no-audit --no-fund`, `npm test`, `npm run build` y `node scripts/build-extension.mjs --pages`.
3. No subir cambios de `package-lock.json` que provoque la instalación. El cambio de versión a 2.13.54 ya está incluido.
4. Unir la rama a `main` y esperar CI y Pages.
5. Comprobar en la web "Web 2.13.54" y en `/ext/version.json` la 3.0.37.
6. Actualizar las versiones en CLAUDE.md.

## 22-12-2026: extensión 3.0.38 (sobre esta rama)

- `whatsapp.js` ya no toca el DOM del editor de WhatsApp a mano (`replaceChildren` y eventos `input` inventados). Eso dejaba vivo el texto viejo dentro del editor Lexical y el siguiente pegado salía duplicado y sin saltos de línea. Ahora borra con selección + `beforeinput deleteContentBackward` (y `execCommand('delete')` de respaldo) y escribe con un solo pegado de texto, como GoExt de Claro Go.
- Siempre manda la última orden: el borrador anterior se borra siempre; si había una ficha anterior sin enviar, se cierra; si llega una orden nueva mientras otra está en curso, la anterior se detiene.
- Prueba con WhatsApp simulado (editor tipo Lexical): `scripts/prueba-whatsapp/prueba.mjs`.

## 22-12-2026: rama de trabajo `trabajo/flujo-y-atender`

- Sale de `arreglos-flujo-crm` (9db4455) y une `claude/project-thread-omoi7h` (extensión 3.0.38) y `claude/project-thread-3bqaql` (rediseño A/B de #/atender). Sin conflictos.
- Pruebas y compilación: CI de GitHub en verde para esta rama. En el PC de Eduardo no se puede compilar: la red corporativa corta la descarga de los binarios de Rolldown y Oxlint (npm y jsDelivr, ECONNRESET o 0 bytes). Pages y CI sí compilan.
- La extensión sí se empaqueta en local (`node scripts/build-extension.mjs`). Copia para probar: `Documentos\Santo Tomás\Extension Admision PRUEBA 3.0.38`.
- Nuevo `PUBLICAR_ADMISIONGO.bat`: muestra versiones locales y publicadas, ofrece guardar cambios, une `origin/main`, ofrece subir versión de web/extensión (`scripts/subir-version.mjs`), pide escribir PUBLICAR, sube la rama y `HEAD:main`, y espera a que Pages muestre la versión nueva (`/version-web.json`, lo genera `build-extension.mjs --pages`).
- `2_SUBIR_A_GITHUB.bat` (antiguo) es riesgoso: hace `checkout -B main`, `add -A` y borra rebases detenidos. Preferir el nuevo.
- Pendiente: prueba real de 3.0.38 con CRM y WhatsApp reales (927690949, sin Enviar), elegir diseño A o B y pulir. Nada publicado en main todavía.

## 22-12-2026 (tarde): fichas, correo, memoria y publicación

Hecho y comprobado en la vista previa (localhost con la rama `vista-previa`, 1366x650):
- Ficha de WhatsApp: ya no usa `og.jpg` (era el aviso de la app). Orden de foto: base de la carrera según género → base de la carrera → foto del área (`public/banners/contexto/<area>.jpg`) → degradado verde. Los estilos Blanco, Panel y Foto calculan el alto del texto y la foto llena el resto: sin huecos.
- Áreas (`src/lib/contexto.js`): salud-ciencias-sociales (solo salud: la foto tiene ropa clínica), tecnologia-ingenieria, administracion-educacion, general (Trabajo Social, Servicio Social, Psicología y el resto).
- Las 4 fotos de área salen de los banners de Codex, recortadas sin el logo generado por IA.
- Fotos base propias: Administración Pública (hombre y mujer) y Analista Programador (hombre).
- Correo: banner superior generado por contexto (`src/lib/bannerCorreo.js`), tabla de 640 px, malla como tarjeta adjunta.
- Memoria: al entrar desde el CRM sin canal/tipo ya no se resetea a WhatsApp/Propuesta/Troncal; se usa la última configuración del ejecutivo. Checks de Ficha/Malla guardados; "Sin saludo" por contacto durante 24 h; cápsulas de la extensión movibles y con posición guardada.

Fotos pendientes: `docs/laminas-fotos-chatgpt.md` trae 37 prompts (una imagen por carrera con hombre | mujer). Guardar cada imagen como `<INST>__<slug>.png` y ejecutar `python scripts/recortar-laminas.py "<carpeta>"`. Para regenerar la lista: `node scripts/laminas-fotos.mjs`.

Pendiente: prueba real en WhatsApp con 927690949 (sin enviar) y limpieza de carpetas (esperando OK de Eduardo).

## 22-12-2026: web 2.13.56 / extensión 3.0.40 (publicadas y comprobadas en Pages)
- Tipificación en CRM tras enviar por WhatsApp: whatsapp.js detecta un mensaje saliente nuevo (`.message-out` / `data-id^="true_"`) → fondo.js guarda `admisiongoUltimoEnvio` y avisa a la pestaña del CRM → la cápsula ofrece "Tipificar: Contactado". Intenta cambiar el estado; si no encuentra el selector, pide hacerlo a mano y completa el popup "Agendar próxima llamada": Tipo WhatsApp, mañana 09:00, Notas = mensaje enviado. El botón final lo confirma el ejecutivo (en el CRM o con "Confirmar en CRM" en la cápsula). Log copiable. NO probado aún en el CRM real: revisar el log de la cápsula en la primera prueba.
- El botón flotante "Mapear CRM → AdmisionGo" pasó a la cápsula (movible y con memoria).
- Plantillas: orden del proceso (campo `orden`), 6 remarketing nuevos sin datos inventados, reordenables arrastrando (memoria `st-admision-orden-plantillas`, ↺ vuelve al orden del proceso).
- Foto: con fotos de área horizontales, la foto queda en la franja superior sin zoom exagerado.
- PUBLICAR_ADMISIONGO.bat: si se ejecuta con la entrada redirigida a veces cancela; desde doble clic funciona. Alternativa usada: `git push origin HEAD:main` tras comprobar avance limpio.
- Propuesta Canva de ficha (pendiente de aprobación): https://canva.link/m0g4b4gp2hw7f08

## 22-12-2026 · extensión 3.0.41 → 3.0.48 (web 2.13.57)

Hecho:
- Cápsula única (extension/capsula.js) en plataforma, CRM y WhatsApp: misma posición, mismo log compartido (botones "log" y "Copiar log").
- Tipificar: se ofrece apenas se prepara el envío (WhatsApp o correo). Botón compartido "Tipificar en CRM" en todas las cápsulas; lleva a la pestaña del CRM.
- Tipificación paso a paso y visible (marca cada campo en coral y pausa): estado → Contactado, Tipo WhatsApp/Correo, mañana 09:00, nota = mensaje enviado. El botón "Agendar y cambiar estado" lo presiona el ejecutivo.
- CRM (Radix, revisado con los HTML guardados en Documentos\Santo Tomás\WEBS): la cápsula detiene pointerdown/mousedown/focusin para no cerrar el panel; selectores con eventos de mouse reales; opciones [role=option] primero.
- Botón "Reintentar tipificación" si falla.
- Copiar nota funciona con el cuadro de agendar abierto y pega la nota directo en Notas.
- Popup: sin "¿Tienes los datos de un cliente copiados?"; bloque de versión siempre visible, parpadea con versión nueva, botón Actualizar usa admisionst:// (registrado por el instalador) y activa la versión al llegar; punto en el ícono.
- Detección de envío en WhatsApp con varias señales (message-out, data-id true_, íconos msg-check/dblcheck).
- Correo: descarga inmediata (se quitó la espera de 20 s a la extensión).
- Retomar contacto: menciona mes y año en que el postulante dejó sus datos.

Probado de verdad: CI y vista previa verdes en cada commit; enlace admisionst:// lanza el actualizador en este PC.
No probado: tipificación completa en el CRM real con la versión 3.0.48.

Ojo: el Edge de este PC carga la extensión desde la carpeta del proyecto (AdmisionGo-src\extension), no desde Extension Admision: tras cada cambio hay que presionar Recargar en edge://extensions.

Pendiente:
- Publicar 3.0.47/3.0.48 en main (3.0.46 ya publicada).
- Planilla personal tipo Excel (filtros, orden, agendamiento con alertas, historial de contacto por teléfono/RUT con aviso de duplicados). Mostrar diseño antes de publicar.
- Advertencia de Edge al descargar .eml.

## 22-12-2026 · Recorrido de la base (extensión 3.0.51, web 2.13.61)

- extension/recorrido.js (CRM): botones en la cápsula "Recorrido de la base ⚙", "▶ Iniciar recorrido", "Siguiente ⏭", "⏹ Detener".
- Medios: WhatsApp Web, WhatsApp del CRM (marca "Iniciar WhatsApp con Plantilla"; lo presiona el ejecutivo), Correo, Web+correo, CRM+correo. Se puede cambiar durante el recorrido.
- Plantilla: la última elegida en AdmisionGo (memoria). Atender acepta auto=1: PREPARA el envío solo, nunca envía.
- Cuidado de WhatsApp Web: espera variable (45–90 s por defecto), pausa larga cada 15, límite diario (60 por defecto), alto inmediato si whatsapp.js ve un aviso de restricción (admisiongoAlertaWsp).
- Tras cada envío vuelve al CRM (st-enfocar) y tipifica; el ejecutivo confirma "Agendar y cambiar estado".
- Probado: simulación con la bandeja guardada (abre lead, pide preparar, detecta envío, cuenta, tipifica). No probado en el CRM real.

## 3.0.52–3.0.54 / web 2.13.62–2.13.65 (22-12-2026)

Hecho:
- Envíos por WhatsApp del CRM ("Enviada plantilla N de WSP") pasan al registro personal de AdmisionGo (canal whatsapp_crm).
- El recorrido salta los leads del CRM con límite de plantillas o en espera.
- La carrera «Sin especificar» del CRM ya no se usa como carrera. Las 9 plantillas de remarketing salen completas con y sin carrera (prueba: tests/remarketing-sin-carrera.test.js).
- Las fichas sin foto propia de su carrera salen con fondo verde, sin personas; ya no usan una foto "de área" ajena.
- Tipificar: Tipo y Estado se eligen primero con teclado, luego con clic y luego como toque. Si Tipo no se logra, igual se completan fecha y nota, y Tipo queda marcado en coral para elegirlo a mano.
- Siempre tipificado:
  - el recorrido no pasa al siguiente lead hasta que el panel muestre Contactado (o se presione Siguiente);
  - la tipificación confirmada en el CRM queda en AdmisionGo con su próximo contacto;
  - todo envío desde AdmisionGo agenda el próximo contacto para el día hábil siguiente si no había una fecha futura.

Probado de verdad:
- CI verde en 3.0.53.
- Plantillas con y sin carrera revisadas en node.

Pendiente:
- Probar en el CRM real que Tipo = WhatsApp ya no se queda pegado.
- Fotos de las demás carreras: Canva se quedó sin créditos. Las de Prevención de Riesgos (mujer y hombre) y Contador/a quedaron generadas en Canva (MAHednu9tgc, MAHedtL32XI, MAHednsC840), pero falta exportarlas en tamaño completo.
- Planilla personal tipo Excel.

## 3.0.55 / web 2.13.66 (22-12-2026)
- El botón "Actualizar aplicación" fuerza ambas actualizaciones:
  1. Le pide a la extensión bajar la última versión publicada y activarla (si ya está en la carpeta, la activa al tiro). Si está al día, lo dice.
  2. Borra las cachés técnicas y recarga la web pidiendo la página nueva al servidor (?v=…).
- Los datos no se tocan.
- La espera máxima por la extensión es de 4 minutos. Si no llega, la web se recarga igual y la cápsula indica usar "Actualizar Admision ST" del escritorio.

## 3.0.56 / web 2.13.67 (22-12-2026)
- Correo con extensión:
  - la extensión guarda el .eml en Descargas\Admision (chrome.downloads) y lo abre en Outlook (downloads.open);
  - si Edge no deja abrirlo solo, queda guardado para abrirlo desde la barra de descargas;
  - sin extensión, se descarga como antes.
  - Pendiente probar que no aparezca el aviso "¿es seguro?".
- Planilla de Postulantes:
  - marca "Duplicado" por teléfono (9 dígitos), RUT o correo, con un filtro "Duplicados";
  - aviso de los contactos para hoy y atrasados;
  - aviso opcional de Windows a la hora agendada, revisado cada 5 minutos con la web abierta.
- Fotos:
  - Canva sin créditos; Figma probado, pero las imágenes se ven dibujadas: no usar.
  - Se sugirieron los conectores Unsplash (fotos reales) y Adobe (Firefly).

## 3.0.57 / web 2.13.68 (22-12-2026)
- Recorrido de la base desde AdmisionGo (#/recorrido, botón en Postulantes):
  - configura medio, límite, espera y qué saltar;
  - "Ver qué va a recorrer" lista los leads de la bandeja del CRM con Irá/Salta y el motivo, más el tiempo estimado;
  - se puede iniciar, pausar y detener;
  - la configuración se comparte con la cápsula del CRM.
- Bandeja del CRM: cada lead se marca "✓ trabajado dd/mm" o "● pendiente", según el registro de AdmisionGo (que se sincroniza cada 5 minutos), los envíos y las tipificaciones. El recorrido salta los trabajados en los últimos N días (7 por defecto).
- Ficha sin foto propia: composición gráfica institucional (degradado, círculos, trama e iniciales de la carrera).
- Fotos:
  - prompts listos en docs/prompts-chatgpt-laminas.md (35 carreras, 2 fotos por lámina);
  - el ejecutivo guarda las láminas en Documentos\Santo Tomás\Laminas;
  - se recortan con: python scripts/recortar-laminas.py "<carpeta>" (salen en 1080x1620 con enfoque).
- Pendiente: textos nuevos del remarketing sin carrera, a la espera de la aprobación de Eduardo.

## web 2.13.69 (22-12-2026)
- "Retomar contacto" sin carrera: texto nuevo, aprobado por Eduardo ("publícalo igual"). Pregunta si sigue con la idea de estudiar e invita a contar qué le gustaría estudiar o en qué área trabaja.
- Fotos con ChatGPT en láminas 2x2:
  - docs/prompts-chatgpt-laminas.md trae 12 láminas para 24 escenas;
  - docs/laminas-mapa.json indica a qué carreras va cada fila;
  - se recortan con: python scripts/recortar-laminas.py "C:\Users\eperez26\Documents\Santo Tomás\Laminas".

## 22-12-2026 — modo local, fotos y ficha sin carrera

- Red corporativa bloquea santotomasgo.github.io para Eduardo (TI autorizó uso local; responsable de vacaciones). Nota para TI: NOTA-PARA-TI.md.
- Modo local: workflow `sitio-compilado.yml` compila la web en la rama `sitio-compilado`; `Documentos\Santo Tomás\AdmisionGo.bat` (acceso directo con ícono en el escritorio) la baja y la sirve en http://localhost:5174 con `scripts/servir.mjs`. Probado: carga, extensión conectada, CRM → "Enviar a AdmisionGo" llena los datos en localhost.
- Extensión 3.0.59/3.0.60: popup "Ir a la plataforma" y enlaces del CRM prefieren la pestaña localhost si está abierta. Para quien no usa local, nada cambia.
- Fotos propias (ChatGPT, láminas 01–13 en `Documentos\Santo Tomás\Laminas`, mapa en docs/laminas-mapa.json, recorte con scripts/recortar-laminas.py): 24 carreras Online hombre/mujer + fotos generales.
- Ficha sin carrera: `fichaGeneral(modo)` en src/lib/ficha.js (foto general/estudiar-online o general/remarketing, sin valores ni duración). Pendiente probar envío real a 927690949 sin presionar Enviar.

## 22-12-2026 (tarde) — recorrido automático completo

- Decisión de Eduardo: el recorrido envía solo (WhatsApp Web y, opcional, plantilla del WhatsApp del CRM). Uno a uno sigue manual.
- Ciclo por lead: abrir ficha → enviar WSP Web (whatsapp.js presiona Enviar solo si `admisiongoEnvioAuto` autoriza ese número por 4 min y no hay aviso) → plantilla CRM si el medio incluye «crm» → tipificar Contactado y confirmar «Agendar y cambiar estado» (`AdmisionGoCrm.autoConfirmar`) → cerrar ficha → siguiente.
- Cuidado: 30/día sugerido, 60–120 s entre chats, pausa 6–10 min cada 10, alto ante avisos, salta contactados/trabajados.
- Fichas: estilos E/F/G/H en src/lib/fichaEstilos.js (F por defecto). Respaldo con configuración en Mi cuenta. Check «También WhatsApp CRM» en Enviar información.
- Pendiente: probar el recorrido real con pocos leads; evaluar Outlook web para envío de correos (Eduardo usa Outlook de escritorio).
- Outlook web: check «Outlook web» en Enviar información (canal Outlook). extension/owa.js redacta en outlook.cloud.microsoft (Para, Asunto, cuerpo HTML por pegado, malla por arrastre). Uno a uno: el ejecutivo envía; recorrido: envía solo si `admisiongoCorreoAuto` autoriza ese correo por 5 min. Selectores sin probar en el DOM real: probar primero con el correo propio.
- Recorrido: ventana previa en el CRM para elegir gestiones (gWeb, gCrm, gCorreo, tipificar, cerrar); cada paso pone su pestaña al frente (mostrarTab en fondo.js) y la cápsula muestra «lead N · nombre · paso». WhatsApp dic-2026: botón «Enviar 1 seleccionado»; envío detectado por filas conv-msg.
- Sin WhatsApp: whatsapp.js detecta «El número … no está en WhatsApp», pulsa OK y avisa (st-sin-whatsapp). fondo.js lo anota en el registro personal (observaciones «Sin WhatsApp»). El recorrido sigue de inmediato con el correo si hay email y la nota de la tipificación en el CRM empieza con «Sin WhatsApp».

- Recorrido: el correo va siempre por Outlook web (auto=1), nunca .eml/escritorio. Atender con auto=1 compara version-web.json y recarga la pestaña si quedó con una versión vieja antes de preparar.

- Firma institucional (src/lib/firma.js): plantilla de Eduardo con datos del perfil + banner public/firmas/acreditacion-st.jpg (incrustado). Mi cuenta muestra la vista previa y suma el campo Dirección.

- Recorrido: protecciones FIJAS (30/día WhatsApp Web, 60–120 s, pausa cada 10, saltar contactados y trabajados 7 días, alto ante aviso). Se quitaron los campos editables de la cápsula (tenían letra blanca sobre blanco) y de la página Recorrido.

- Recorrido/correo: fondo.js abre AdmisionGo con ?v=… cuando lead.auto (recarga real; con solo el # la pestaña seguía en 2.13.76 y bajaba .eml). owa.js: botón «Nuevo» (split button) del Outlook web dic-2026.

- Firma única: todos usan la firma institucional (mensajes.js ignora firma_html; Mi cuenta ya no permite pegar ni importar otra).

- Descuentos de campaña (correo de Admisión 22-12-2026): data/catalogo/descuentos-campana-dic-2026.json + src/lib/campana.js. 15% del 21-12 al 27-12 y 20% del 28-12 al 03-01, solo contra contrato enviado y firmado. Lámina cuadrada «Novedad» en Inicio; en la propuesta se propone solo. Geomensura: el correo dice sin P/C y el catálogo solo tiene P/C → no se aplica (confirmar).

- Outlook web: logo SVG → PNG (Outlook web no muestra SVG incrustado, salía blanco). owa.js espera Enviar activo y reintenta (clic / Ctrl+Enter) hasta que se cierre el correo; si no, el ejecutivo presiona y el recorrido sigue. Tras el correo el recorrido vuelve al CRM (st-enfocar) para tipificar.

- Importar respaldo: ya no reemplaza; une (unirDatos en datos-local.js) por RUT o últimos 9 dígitos del teléfono, completa datos faltantes, junta contactos sin repetir; ajustes y perfil de este PC se respetan.

- Atender: la Cotización pasa a ser protagonista (arriba de la columna derecha): mensualidad grande, matrícula/arancel con precio tachado, ahorro, campaña con botón Aplicar y descuentos. Sin propuesta activa muestra «Cotizar <carrera>» que abre la plantilla de cotización.

- Postulantes: botón «N gestiones ›» en Última gestión despliega un historial cronológico (agrupado por día, hora + canal + asunto/texto), animado con extensión y retracción, diseño plano sin degradados. interacciones.conteos() en local y supabase.

- Recorrido: parte siempre desde https://www.crmstol.com/remarketing (si no está ahí, navega y parte solo al cargar; bandera admisiongoIniciarEnRemarketing).
- Outlook web: destinatario sin «;» ni caracteres extra; se confirma con Enter y se limpia si queda texto suelto.
- Uno a uno semiautomático: checks «Enviar solo» (Outlook web) y «Tipificar solo» (WhatsApp y Outlook web) → mensaje auto-uno → storage admisiongoCorreoAuto / admisiongoTipificarAuto (10 min); crm.js tipifica solo al confirmarse el envío.

- Outlook web: siempre abre un correo NUEVO (no reutiliza borradores abiertos), todo se busca dentro de ese correo, elige «Usar esta dirección», borra el cuerpo antes de pegar y el logo va sobre fondo verde opaco (modo oscuro).
- Cotizador: vigencia 24/48 h (cond.validez, por defecto 24) que se agrega al texto, correo y WhatsApp de la propuesta; panel sobrio (tarjeta blanca, filas, sin degradados).

- Uno a uno: «Tipificar solo» marcado por defecto: al detectar Enviar (WhatsApp o Outlook web) el CRM se pone al frente y tipifica a la vista.

- Uno a uno: bloque «Flujo después de enviar» en Enviar información (plantilla WhatsApp CRM, correo Outlook web, tipificar, cerrar ficha; se recuerda). Mensaje flujo-uno → admisiongoFlujoUno; recorrido.js encadena los pasos al detectar el primer envío. Cotizador rehecho como calculadora: 1) condiciones, 2) resultado; acceso «Cotizador · Abrir cotizador».

- Recorrido: confirma «Sí, enviar plantilla» del CRM (se quedaba pegado); tras WhatsApp Web (enviado o sin WhatsApp) vuelve al CRM; crm.js pone el CRM al frente tras cada envío real. Outlook web espera a que la malla termine de subir antes de Enviar.

- Outlook web: espera el botón «Nuevo» hasta 25 s (atajo N si no); tras soltar la malla pulsa «Adjuntar como alternativa» (OneDrive la dejaba como enlace) y, al enviar, «Enviar de todos modos» si aparece el aviso.

- Atender: «Nuevo» limpia de verdad (también carrera del CRM y los datos del enlace) y enfoca el nombre. Botón «Enviar todo» (WhatsApp + correo por Outlook web con ficha y malla) para cualquier cliente con teléfono y correo, también uno nuevo sin CRM.

- Correo Outlook web: la banda superior (verde + logo + ADMISIÓN 2027) va como una sola imagen PNG; Outlook en modo oscuro aclaraba el fondo verde y el logo quedaba en un recuadro.

- Recorrido: no tipificaba porque daba por «Contactado» al ver esa palabra en el historial del panel («Contactado → Reasignación Histórica»); ahora mira solo el selector de estado actual.

- Tipificar es ley: después de cada envío (uno a uno y recorrido) siempre tipifica; si el lead no está en la lista, lo busca con el buscador del CRM y lo abre. Uno a uno: todo marcado por defecto (nuevas claves flujoUno2/outlookWeb2/correoSolo2), incluso «Enviar el WhatsApp solo» (admisiongoEnvioAuto desde platform.js).

- Requisitos de matrícula en una lista única (requisitosMatricula): mayor de 18 para todos, cédula/pasaporte, licencia EM, concentración de notas EM; continuidad suma certificado de título técnico y sus notas; PAES solo UST regular. Aplicado a Información de matrícula (WSP/correo), recordatorios, Remarketing · Requisitos (ahora lista los documentos) y propuesta (WSP, texto y correo).

- Extensión: opción «Plataforma que usan los flujos» en la ventana de la extensión: Publicada (por defecto) o Copia local (bloqueos temporales). Antes la extensión cambiaba sola a la última pestaña cargada (st-base) o a la local si había una abierta, y los flujos quedaban repartidos entre las dos.

- Después de cada envío real (WhatsApp o correo) fondo.js pone al frente la pestaña del CRM (ya no depende de crm.js); whatsapp.js también detecta el clic en Enviar/Enter. Cuenta regresiva visible (m:ss · sigo trabajando) en todas las esperas del recorrido y en la pausa antes del envío automático.

- CRM: después de tipificar, la misma nota se pega siempre también en el bloque «Notas» del panel del lead (textarea «Agregar una nota...» + «Agregar Nota»); no la repite si ya está.

- Ventana de la extensión: el selector de plataforma ahora es un interruptor animado «Usar copia local» (apagado = publicada).

- Recorrido: al terminar los leads de la página presiona «Siguiente» de la paginación del CRM y sigue (se detiene en la última página).

- Outlook web: el destinatario se confirma como contacto (Usar esta dirección / sugerencia / Enter / Tab / salir del campo, comprobando cada vez); quedaba como texto y Enviar seguía desactivado. Malla: si soltarla no funciona, usa el selector de archivos oculto.

- Outlook web: si queda un borrador abierto del mismo destinatario (intento anterior), se reutiliza; también acepta un Para vacío. Antes fallaba con «no abrió el correo nuevo».

- Recorrido/CRM: el vigilante del popup ya no tipifica en paralelo con el recorrido (pasos y nota salían dos veces y quedaba «presiona Agregar Nota»); la nota se compara sin * ni espacios. Si AdmisionGo no puede preparar el mensaje en 15 s (falta carrera o dato), avisa (auto-falla) y el recorrido sigue con el siguiente en vez de esperar 4 min.

- Recorrido: ritmo variable por día (factor 0,85–1,4, tope 24–30, pausa larga 6–12 min cada 7–13 mensajes, pausas extra al azar); tarjeta grande en pantalla con reloj y barra de avance durante las esperas.

- Outlook web: ignora la misma solicitud repetida en 3 min y reconoce el borrador abierto por la burbuja del destinatario (no solo el texto del campo); antes daba «no abrió el correo nuevo» con el correo ya armado.

- Cápsula: lugar fijo por página (CRM abajo-izquierda, WhatsApp arriba-derecha, AdmisionGo izquierda sobre la mitad baja), sin arrastre; botón «A» para tamaño compacto. Reloj de espera: botón para pasar a píldora compacta (se recuerda).

- Atender: la vista previa del correo conserva su scroll al cambiar valores del cotizador; columna del cotizador más ancha (360/430 px) y resultado destacado.

- Reloj de espera compartido: recorrido.js publica cada espera una vez en admisiongoVivo y la cápsula de cada página (CRM, WhatsApp, AdmisionGo) dibuja el reloj grande y la cuenta regresiva. Ahora también en las esperas del envío de WhatsApp, del correo y de la tipificación. El log ya no guarda una línea por segundo (borraba el historial en 3 min).

- Vuelve el reloj aparte (como 3.0.86/3.0.88, en la pestaña del CRM), más chico por defecto (300 px) y con la píldora compacta. Se quita el reloj dentro de la cápsula (3.0.89). Recorrido: el lead pasa a AdmisionGo de inmediato; la espera al azar es solo antes de enviar el WhatsApp.

- Recorrido: alto programado (sin alto / después de X horas / a una hora fija / tras N leads). Se elige en la ventana de inicio y se cambia durante la ejecución con «⏱ Alto» en la cápsula (incluye «Detener al terminar este lead»). Nunca corta un lead a medias.

- Outlook web: avisa cada paso en pantalla (abriendo, destinatario, asunto y mensaje, adjunto, subida, envío); toma al tiro el Para vacío del correo nuevo (antes esperaba 12 s); envía con 1–2 s de pausa (sin espera larga).

- Detener mata todo: recorrido, flujo uno a uno (ahora también tiene Detener), espera en curso, envío autorizado en WhatsApp Web (corta la cuenta regresiva), correos en cola y en curso en Outlook, y tipificación. Señal compartida admisiongoDetenerTodo; botón «⏹ Detener todo» también en WhatsApp y AdmisionGo mientras corre.

- 23-12-2026 · extensión 3.0.95: botón «Abrir CRM» en la ventanita de la extensión (trae al frente la pestaña del CRM si existe; si no, abre https://www.crmstol.com/remarketing). Revisado visualmente; no probado en el Edge real.
- 23-12-2026 · extensión 3.0.96: «WhatsApp Web en cola». En Iniciar recorrido hay un check para dejar el WhatsApp Web pendiente (de día hace correo/CRM/tipificación); la cola queda en chrome.storage (admisiongoColaWsp, solo en el PC). Botón de cápsula «📨 WhatsApp pendientes (N)»: busca cada lead en el buscador del CRM, envía con el mismo ritmo/tope diario y tipifica; si el lead ya estaba Contactado y el CRM no abre «Agendar», deja la nota del WhatsApp en «Notas» (crm.js: bandera sinEsperar, exporta agregarNotaPanel). Alto sugerido 21:00. Un lead que falla 2 veces sale de la cola. Simulador de carga OK; NO probado en el CRM real (falta confirmar que el buscador del CRM encuentre leads ya tipificados).
- 23-12-2026 · web 2.13.102 / extensión 3.0.97:
  - Fichas WhatsApp: se quitó «Arco» (H; si estaba elegido vuelve al defecto F). Nuevos: I Polaroid, J Duotono verde, K Mosaico (src/lib/fichaEstilos.js). Revisados en vista previa con foto real.
  - Correo: diseños propios e independientes de la ficha (perfil.estilo_correo): Clásico, Destacado, Carta personal, Minimal (src/lib/correo.js ESTILOS_CORREO). Botones en Enviar información cuando el canal es correo. Revisados en vista previa.
  - Página «Actividad» (#/actividad, en el menú): todas las gestiones por día, con filtros período/origen/canal/búsqueda, indicadores y línea de tiempo. Las gestiones nuevas guardan origen «uno a uno» o «masivo» (auto=1 del recorrido; tipificaciones y WhatsApp CRM según admisiongoRecorriendo). Lo anterior al 23-12 sale como «sin dato».
  - Cápsula: vuelve a ser arrastrable desde cualquier zona sin botones y recuerda el lugar por página (admisiongoCapsulaLugar); doble clic en el título vuelve al lugar fijo. Probado con una página de prueba (arrastre y memoria tras recargar).
  - Canva sin créditos de IA: no se usa (Eduardo no tiene premium).
  - Investigación guardada en docs/investigacion/ (bloqueos de WhatsApp y mensajes con llamado a la acción).
  - Pendiente: lector de la bandeja de WhatsApp Web (propuesto a Eduardo, esperando decisión), bajar el tope diario de WhatsApp Web.
- 23-12-2026 · web 2.13.104 / extensión 3.0.98: antes de cada masivo, el CRM muestra el mensaje que les llegará a los clientes (por canal: WhatsApp Web y/o correo), en marco neón azul, con «Mantener y comenzar» o «Cambiar». Cambiar abre AdmisionGo (#/atender?resaltar=whatsapp|outlook) con la plantilla recordada en neón; al elegir otra hay cuenta regresiva de 10 s y vuelve al CRM y el masivo sigue. AdmisionGo ahora recuerda la plantilla por canal (st-admision-config-atender-<canal>) y deja la vista del mensaje en st-admision-vista-<canal>; platform.js la copia a chrome.storage (admisiongoVistaMensajes). Simulador de carga OK; no probado en el CRM real.

## 23-12-2026 — Web 2.13.105 / extensión 3.0.99
- Hecho:
  - Barra superior idéntica en todas las secciones: se reserva siempre el espacio de la barra de desplazamiento, los nombres son cortos (Enviar, Carreras, Mensajes) con el nombre completo al pasar el mouse, y la sección activa solo cambia de color.
  - Chrome: el instalador se bajaba vacío (0 bytes → «No se puede ejecutar esta aplicación») porque el filtro corporativo bloquea las descargas desde santotomasgo.github.io. El mismo bloqueo impedía que el actualizador funcionara (por eso Chrome no se actualizaba).
    - Instalador y actualizador bajan ahora desde raw.githubusercontent.com/…/sitio-compilado/ext, con github.io de respaldo.
    - Botón «Instalador oficial» en la cabecera de AdmisionGo y en /ext/: baja el texto, lo revisa (@echo off) y lo guarda desde la página.
    - Instrucciones para Edge y Chrome (misma carpeta).
  - Ícono oficial de AdmisionGo (la «A» del logo actual) en la extensión (iconos/admisiongo-*.png) y admisiongo.ico. El instalador crea el acceso «AdmisionGo» en el escritorio con ese ícono. Eduardo hará un logo nuevo en ChatGPT; cuando llegue, reemplazar estos archivos.
  - Registro compartido entre navegadores (nunca borra):
    - Conector local registro-host.ps1, registrado para Edge y Chrome por configurar-admision.ps1. Ese script corre con el instalador y con cada actualización.
    - Archivo común: Documentos\Santo Tomás\AdmisionGo Datos\registro-compartido.json, con copia diaria en «respaldos».
    - La web, cada 20 s, une el archivo con lo del navegador (importarRespaldo/unirDatos) y escribe la unión con control de versión (rev).
    - El estado se ve en la cabecera: «Registro compartido ✓» o «Registro solo en este navegador».
  - «Enviar información» siempre muestra un «Cliente de Ejemplo» con el número de prueba +56927690949 (autorizado por Eduardo) cuando no hay un cliente real. Al escribir un nombre o teléfono, se reemplaza por completo.
- Probado de verdad:
  - Conector con un script que imita a Chrome: lectura por partes de ~1 MB igual al original, escritura, conflicto de versión rechazado y copia diaria.
  - El ID de la extensión calculado desde la carpeta coincide con el que usa Edge.
  - Los .ps1 no tienen errores de sintaxis.
  - raw.githubusercontent.com sí descarga desde esta red (github.io no).
- Pendiente:
  - Probar el instalador completo en Chrome y Edge.
  - Comprobar en real el registro compartido entre los dos navegadores.
  - Comprobar la barra en Chrome.
  - Integrar el logo nuevo cuando Eduardo lo entregue.

## 23-12-2026 — Web 2.13.106 (estilos de ficha)
- Hecho:
  - Se quitó Polaroid; si alguien lo tenía elegido, pasa a Flotante.
  - Nueva «Diagonal curva» (L): la misma Diagonal, con el corte en onda.
  - Revista: el degradado es corto y neutro, sin teñir las caras de verde.
  - Duotono suave: el texto va en el panel blanco de abajo (ya no tapa la cara) y el tono es atenuado.
  - Menos verde en general: sombras neutras, la base de la Diagonal en coral y el bloque del Mosaico en verde oscuro.
- Probado: vista previa local con una foto real (Revista, Flotante, Diagonal, Diagonal curva, Duotono, Mosaico).

## 23-12-2026 — Web 2.13.107 / extensión 3.0.100 (logo nuevo y correo)
- Hecho:
  - Logo nuevo de Eduardo, hecho con ChatGPT: «A» verde con trazo menta y el texto «Herramienta de gestión no oficial».
    - Web: src/assets/logo-admisiongo.png, en la cabecera (un poco más ancha) y en public/favicon.png.
    - Extensión: iconos/admisiongo-*.png.
    - Acceso directo del escritorio: public/ext/admisiongo.ico.
    - Variantes guardadas en public/logos/admisiongo-verde.png y admisiongo-icono.png.
  - Correo:
    - Cuatro diseños nuevos: Elegante, Tarjeta, Boletín y Académico (8 en total).
    - Banner: el degradado verde quedó corto y ya no tapa las caras.
    - Sin carrera elegida, el banner usa la foto general de estudiar online, con su versión mujer, igual que la ficha de WhatsApp. Así el selector Ella / Él / Neutro sí cambia el banner.
    - Con una carrera elegida, el banner cambia solo si esa carrera tiene foto «-mujer». Varias carreras aún no la tienen: falta material.
- Probado: vista previa local de los 8 diseños de correo.

## 23-12-2026 — Extensión 3.0.101 (menú de la extensión en Chrome)
- Causa real: el paquete de la extensión no traía lib/fichaEstilos.js ni lib/firma.js. Por eso el menú (popup.js) no cargaba y ningún botón funcionaba, incluido «Abrir CRM». Le pasaba a toda copia instalada con el instalador.
- Arreglo:
  - build-extension.mjs copia esos dos archivos.
  - Si un import relativo apunta a un archivo que no viene en el paquete, el build se detiene.
  - extension/lib quedó al día con src/lib.
- Menú: nueva fila fija con «Ir a AdmisiónGo!» y «Abrir CRM». La cabecera lleva el ícono y el nombre AdmisiónGo!.
- Probado: el build arma el paquete con todos los archivos y el control encuentra los imports.

## 23-12-2026 — Web 2.13.108 / extensión 3.0.102 (cambio de plantilla antes del masivo)
- Hecho:
  - En AdmisionGo («Cambiar» desde el CRM) ya no hay cuenta regresiva: el ejecutivo ajusta todo con calma y presiona «Continuar →» para volver al CRM.
  - En el CRM aparece en medio de la pantalla una cuenta 3, 2, 1, «¡Parte!», con botón «Cancelar». Al llegar a cero parte el masivo.
- Pendiente de prueba real: el flujo completo CRM → Cambiar → AdmisionGo → Continuar → 3-2-1.

## 23-12-2026 — Extensión 3.0.103 (menú: Historial y Flujos)
- Hecho:
  - En el menú se quitó el acceso repetido «Ir a AdmisiónGo!» de la tarjeta «Conecta tus datos».
  - Segunda fila: «🕘 Historial», que abre AdmisiónGo → Actividad, y «Flujos N».
  - «Flujos N» abre un panel con lo que está en curso y lo programado:
    - Masivo, uno a uno o WhatsApp pendientes, con un ícono girando, el cliente en curso, el paso y el alto programado.
    - La cola de WhatsApp Web.
    - El uno a uno que está esperando.
    - El WhatsApp o correo autorizados.
  - Botones ▶ (iniciar o seguir), ⏸ (pausar) y ⏹ (detener todo).
  - recorrido.js publica admisiongoEstadoFlujo y acepta la acción «seguir».
- Probado: maqueta del menú en una vista previa local; el build pasó el control de imports.
- Pendiente de prueba real: los botones contra un masivo en marcha.

## 23-12-2026 — Web 2.13.109 (barra superior en «Enviar»)
- Causa: atender.css tenía una regla antigua (body:has(.at)) que achicaba la barra a 58 px y le quitaba la caja del menú, solo en «Enviar». La prueba anterior no la detectó porque se hizo sin perfil (todas las secciones mostraban la bienvenida).
- Arreglo: se quitó esa regla; la sección «Enviar» calcula su alto con la barra normal (88 px).

## 23-12-2026 — Web 2.13.110 / extensión 3.0.104
- Hecho:
  - Cápsula en AdmisiónGo!: un lugar de partida por sección.
    - Actividad: abajo a la derecha.
    - Mensajes: arriba a la derecha.
    - Carreras y Postulantes: a la derecha.
    - Enviar: arriba a la derecha y minimizada.
    - Igual se arrastra y se recuerda por sección (clave plataforma:<sección>).
    - En Enviar, abrirla o minimizarla no cambia la preferencia de las otras secciones.
  - Ficha «Duotono» pasa a «Blanco y negro»: escala de grises pura, sin tinte verde.
  - Masivo: el botón es «Cambiar parámetros» y lleva a AdmisiónGo!. Allá se usa «Listo, volver al CRM →» y nada parte desde ahí.
  - De vuelta en el CRM aparece la tercera confirmación, «¿Ya configuraste todo?», con el mensaje actualizado. Al confirmar «✓ Ya configuré todo · Comenzar» viene la cuenta 3-2-1 con Cancelar.
  - Sin cambios, el botón es solo «▶ Comenzar».
- Probado: vista previa del Blanco y negro con una foto real; el build pasó el control de imports.
- Pendiente de prueba real: la cápsula en cada sección y el flujo de confirmación del masivo en el CRM.

## 23-12-2026 — Web 2.13.111: banner del correo sin degradados
- Eduardo encontró feos los cortes en degradé. Se diseñaron 3 cortes limpios en Figma (archivo «AdmisiónGo! · Banner de correo», borrador de su cuenta Figma) y se replicaron en src/lib/bannerCorreo.js.
  - Ventana: foto en tarjeta redondeada sobre el verde. Estilos de correo Clásico y Tarjeta.
  - Diagonal: corte recto con filo coral. Estilos Destacado y Boletín.
  - Partido: panel blanco, borde recto y barra coral. Estilos Carta, Minimal, Elegante y Académico.
- El banner cambia al elegir el diseño del correo (estiloCorreo en las dependencias).
- Probado en vista previa con fotos reales (hombre, mujer y nombre largo de carrera). Falta verlo en un correo real de Outlook.

## 23-12-2026 — Web 2.13.112 / extensión 3.0.105: fichas y banner
- Fichas, sin cortar cabezas: cubrir() ahora parte desde el borde superior de la foto (foco 0) en Diagonal, Curva, Grises y Portada. Probado con la foto general.
- Curva: una sola curva amplia y un filo coral fino; la onda en S parecía de PowerPoint.
- Mosaico se reemplazó por «Portada»: foto a sangre, bloque verde montado sobre la foto, acento coral y título grande en blanco. Eduardo lo encontró «feo y fome».
- Nombres en la barra sin repetir: Curva y Grises.
- Banner del correo:
  - Se quitó «Ventana» (foto en recuadro), que a Eduardo no le gustó. Clásico y Tarjeta usan «Mitad verde»: foto a ras en la mitad derecha, sin marco.
  - Encuadre 0.12 para no cortar la frente.
  - Existen también «mitad-blanca» y «tipografico».
- Pendiente: que Eduardo elija el banner definitivo entre Mitad verde, Mitad blanca, Diagonal y Solo letras.
- Web 2.13.113 / ext 3.0.106: los estilos antiguos de ficha (Tarjetas, Blanco, Panel, Foto; src/lib/ficha.js foto_) también parten desde el borde superior de la foto (y0Base 0). Antes, con 150, cortaban la frente.
- Web 2.13.114 / ext 3.0.107: se sacó el estilo de ficha «Curva» (L). Eduardo lo encontró de PowerPoint, nada premium; quien lo tenga elegido vuelve al estilo por defecto.
- Plan: Eduardo genera en ChatGPT una lámina de efectos premium con fondo transparente (prompt entregado en el chat). Claude los recorta e integra como capas PNG, y muestra el resultado antes de publicar.
- Web 2.13.115 / ext 3.0.108: los títulos profesionales van siempre en masculino genérico, aunque el trato sea femenino (decisión de Eduardo).
  - tituloMasculino() en formato.js quita «(a)».
  - Se aplica al cargar las carreras (datos.js) y en ficha, plantillas y propuesta.
  - La fuente oficial en data/ no se modifica.
- Web 2.13.116 / ext 3.0.109: masculino genérico en todos lados.
  - masculino() en formato.js quita (a), /a, /as, el/la y los/las pegados a una palabra.
  - Se aplica a todas las plantillas (renderizar), a las propuestas de texto y WhatsApp, y al título y grado de las carreras.
  - Textos fijos corregidos: «Ejecutivo de Admisión», «Bienvenido» y «seleccionado».
  - Ejemplo: «Administrador/a Público/a» pasa a «Administrador Público».
- Web 2.13.117: en Enviar → Outlook, la casilla «Outlook web» pasa a ser un interruptor «Outlook app ↔ Outlook web» (.at-interruptor), para que se vea cuál está activo.
  - «Enviar solo» queda siempre en su lugar; con la app se ve apagado.

## 2.13.118 / ext 3.0.110 — Fichas rehechas según la gráfica oficial de Santo Tomás (23-12-2026)
- Investigado: santotomas.cl (hero B/N con círculos y grilla), tupuedes.cl (Sede Online) y la campaña Admisión 2027 en la biblioteca pública de anuncios de Meta (fondo greige, Oswald en tinta con remate verde intenso, persona B/N en forma angular verde, franjas de color por institución, sello ADMISIÓN27).
- Fichas nuevas en src/lib/fichaEstilos.js: R «Región» (por defecto), X «Experiencia» (franja celeste IP / morado CFT / burdeo UST, como sus anuncios), N «Etiquetas» (cada línea del título en su barra). Se mantienen E «Revista» y B «Blanco editorial». Se sacan del selector Flotante, Diagonal, Grises, Portada, Tarjetas, Panel verde y Foto completa (si alguien las tenía guardadas, cae en Región).
- Logo oficial sin modificar su forma, solo teñido a color plano en fondos claros (logoColor).
- Extensión: se quita del popup la tarjeta «Conecta tus datos» (pedido de Eduardo).
- Probado: vista previa con foto real en las 4 fichas nuevas (sin cortes de cara); build de extensión OK. Pendiente: que Eduardo las revise en Enviar información con 927690949.

## 2.13.119 / ext 3.0.111 — Ajustes a las fichas nuevas (23-12-2026)
- Región rehecha: la forma con picos recortaba la cara y dejaba huecos. Ahora es foto B/N rectangular con un solo corte diagonal y un borde turquesa desplazado detrás; datos en dos columnas; sello ADMISIÓN27 a la derecha.
- Experiencia: siempre en la paleta Santo Tomás (franja #004F45, acentos #009C88, botón coral). Ya no usa colores por institución; sin línea «EN EL SANTO TOMÁS» en la ficha general.
- Revista: el oscurecido ahora es largo y suave (curva), con más peso abajo a la izquierda; ya no se ve una línea horizontal.
- Logo más grande en Región, Experiencia, Etiquetas y Revista (≈80–86 px de alto).
- El verde intenso de la campaña se reemplazó por el turquesa oficial #009C88 (paleta del proyecto).
- Probado: vista previa con la ficha general «Estudia online» y con una carrera.

## 2.13.120 — Banners de correo nuevos, jerarquía WhatsApp / Correo y ejemplo completo (23-12-2026)
- Banners de correo (src/lib/bannerCorreo.js) con la gráfica de las fichas: Región (greige, foto B/N con corte diagonal y borde turquesa, ADMISIÓN27), Experiencia (franja verde con título blanco, foto a color), Etiquetas (título en barras oscuras sobre greige y foto). Sin foto pasan a «Solo letras». Sin carrera no repiten «Santo Tomás».
- Nuevo selector «Banner» en las opciones del correo (perfil.estilo_banner; «Según diseño» usa el mapa por diseño: Clásico→Región, Tarjeta→Experiencia, Boletín→Etiquetas, Destacado→Diagonal, Carta/Elegante→Partido, Minimal→Mitad blanca, Académico→Mitad).
- Enviar información: nivel 1 = pestañas grandes «WhatsApp» y «Correo» (antes «Outlook»); nivel 2 = panel «Opciones de WhatsApp / Opciones del correo» con borde turquesa; dentro de Correo sigue el interruptor Outlook app ↔ Outlook web.
- Cliente de ejemplo completo: nombre, +56927690949, correo cliente.ejemplo@example.com (dominio reservado, no llega a nadie), RUT de prueba 11.111.111-1, género masculino, interés marzo 2027, y se elige sola una carrera Online (Administración de Empresas si existe) una vez por ejemplo.
- Probado: banners en vista previa con carrera y sin foto. Pendiente: revisión de Eduardo en la web.

## 2.13.121 — Respaldo de estilo y preferencias + configuración recomendada (23-12-2026)
- src/lib/preferencias.js: exporta/carga SOLO configuración de WhatsApp y correo (localStorage: adjuntos, modo, config-atender, orden de plantillas, canal de Mensajes, última config; perfil: estilo_ficha, estilo_correo, estilo_banner). Nunca postulantes, saludos por contacto, vistas con texto ni firma.
- public/preferencias-recomendadas.json: configuración por defecto para ejecutivos nuevos. Hoy tiene los valores por defecto acordados (ficha Región, correo Clásico, banner según diseño, Outlook web, Enviar solo, flujo completo). PENDIENTE: reemplazarla por el archivo que exporte Eduardo desde su Edge (Mi cuenta → Respaldar mis preferencias).
- Primera vez en un navegador sin preferencias: se carga sola la recomendada (App.jsx, recarga una vez salvo auto=1). Quien ya usaba AdmisionGo queda con «propia».
- Mi cuenta: «Usar configuración recomendada», «Mantener la mía», «Respaldar mis preferencias», «Cargar preferencias». En Enviar información, botón chico «Configuración recomendada» en el panel de opciones.
- Las preferencias de la extensión (posición de la cápsula, recorrido) no entran: viven en la extensión.

## 2.13.122 / ext 3.0.112 — Configuración recomendada = la de Eduardo (23-12-2026)
- public/preferencias-recomendadas.json con lo de sus capturas: ficha Etiquetas (N, también nuevo valor por defecto), Ficha y Malla PDF marcadas, Outlook web + Enviar solo, correo Clásico con banner «Según diseño», flujo después de enviar todo marcado.
- El respaldo ya NO toca troncal/remarketing, plantilla ni orden de plantillas: solo st-admision-adjuntos y perfil.estilo_ficha/estilo_correo/estilo_banner.
- Cápsula (extension/capsula.js): lugares recomendados por sección según sus capturas (Inicio abierta al centro; Enviar, Postulantes, Actividad, Carreras y Mensajes minimizada a la derecha). «Configuración recomendada» envía capsula-recomendada y platform.js borra lo recordado (admisiongoCapsula, admisiongoCapsulaLugar).
- Botón disponible en Enviar información (panel de opciones) y en Mi cuenta (ficha de usuario).
- Nota: el navegador integrado de Claude Code tiene bloqueado github-pages por política corporativa; la verificación visual la hace Eduardo en su Edge.

## ext 3.0.113 — Terminar el flujo del último cliente si el masivo se detiene (23-12-2026)
- extension/recorrido.js: el masivo anota por cliente qué pasos ya quedaron hechos (WhatsApp Web, WhatsApp CRM, correo, tipificar). Si se detiene en medio de un cliente, la cápsula del CRM muestra «⏯ Terminar flujo de <nombre>» y «Dejar así».
- Terminar flujo: revisa si algo alcanzó a salir justo antes de detener (admisiongoUltimoEnvio) para no repetirlo, busca y abre al cliente en el CRM si no está a la vista, hace solo los pasos que faltaron, tipifica (es ley) y cierra la ficha si estaba marcado. No sigue con la base: el masivo queda detenido hasta ▶.
- El pendiente se guarda en chrome.storage (admisiongoFlujoPendiente): sobrevive a recargar el CRM. Un masivo nuevo lo reemplaza.
- No probado en el CRM real (requiere un masivo detenido a mitad); pendiente prueba de Eduardo.

## ext 3.0.114 — Cuadro de resumen al terminar un masivo (23-12-2026)
- extension/recorrido.js: al terminar el masivo (se acaba la base, alto programado, Detener o error) aparece en el CRM un cuadro con: clientes trabajados, WhatsApp Web enviados / en cola, WhatsApp del CRM, correos, tipificados, fichas cerradas, sin WhatsApp, sin envío; hora de inicio y término, duración, gestiones elegidas y motivo. Si un cliente quedó a medias, lo avisa y remite a «⏯ Terminar flujo». Se guarda en admisiongoUltimoResumen y queda en el log.
- No probado en el CRM real; pendiente prueba de Eduardo con un masivo corto.

## 2.13.123 — Columna del cotizador con ancho fijo y «Cerrar cotizador» (23-12-2026)
- src/theme/atender.css: la columna del medio (Cotizador + Remarketing) tiene siempre el ancho del cotizador (360 px; 430 px desde 1500 px). Ya no se ensancha al abrirlo.
- src/pages/Atender.jsx: «Cerrar cotizador» bajo el nombre de la carrera, en el mismo lugar donde está «Abrir cotizador». Vuelve al mensaje que estaba elegido antes de abrirlo (o al primero troncal si no había).

## 2.13.124 / ext 3.0.115 — WhatsApp pendientes visibles en Actividad (23-12-2026)
- Actividad muestra «WhatsApp pendientes (N)» (la cola admisiongoColaWsp del masivo) con «Enviar» por cliente y «Enviar todos».
- Puente: platform.js publica la cola a la página (cola-wsp) al cargar y en cada cambio; la página pide envío con cola-wsp-enviar → fondo.js (st-recorrido, accion repaso-cola, telefono) → recorrido.js repasoCola(soloTel). Con un teléfono envía solo ese cliente, sin preguntar alto; «Enviar todos» abre el cuadro de repaso habitual en el CRM. Si hay un masivo o flujo en curso, lo avisa y no parte.
- Eduardo usa la copia local (localhost:5174) porque github.io está bloqueado en la red corporativa: después de publicar se refresca «AdmisionGo Local» desde la rama sitio-compilado.

## ext 3.0.116 — Outlook limpio, «Entendido» que cierra y cápsula siempre en pantalla (23-12-2026)
- fondo.js (st-owa): en el masivo se recarga (F5) la pestaña de Outlook antes de cada correo; uno a uno solo si el script de Outlook no responde (tras actualizar la extensión el script viejo queda muerto: causa probable del correo que esperaba 5 min). Si Outlook no abre el correo nuevo, recarga y reintenta una vez.
- recorrido.js: el cuadro de resumen va fuera del body (el panel lateral del CRM bloqueaba los clics) y se cierra con «Entendido», Esc o clic fuera.
- capsula.js: al expandirse/crecer se corre lo justo para verse completa (translate, sin cambiar el lugar guardado) y con scroll si es más alta que la ventana.
- No probado en vivo; pendiente prueba de Eduardo.

## 2.13.125 / ext 3.0.117 — Avance «n de total», hora estimada de término y AdmisionGo Local para todos (23-12-2026)
- recorrido.js: antes de partir el masivo o «WhatsApp pendientes» calcula cuántos clientes se trabajarán (alto por cantidad; por hora = los que caben; sin alto = los de la página; recortado por el tope diario de WhatsApp) y a qué hora terminaría, con las mismas pausas que aplica turnoWhatsApp (ritmo del día, pausa larga cada 7–13, distracciones) más ~30 s por cliente de CRM y ~45 s por correo. Lo deja en el log; si termina después de las 21:00 pide confirmar (recomienda poner un alto antes).
- Durante el flujo: «lead 3 de 20 · … · término estimado HH:MM» (usa el promedio real desde el 2.º cliente). El menú de la extensión muestra «(3 de 20)» y el término estimado.
- public/ext/admisiongo-local.ps1 (nuevo): AdmisionGo Local sin Git ni Node. Baja la rama sitio-compilado desde codeload.github.com (~170 MB, solo si cambió el commit: marca .version-local), la deja en Documentos\Santo Tomás\AdmisionGo Local y la sirve en http://localhost:5174 con HttpListener (sin administrador). Probado en este PC: primera vez 28 s, después 4 s; sirve index, ext/version.json, 404 y tipos correctos.
- instalar-admision.bat: baja admisiongo-local.ps1 a %LOCALAPPDATA%\AdmisionST y crea el acceso «AdmisionGo Local» en el escritorio. Los datos de la copia local quedan en su propio origen (localhost); el registro compartido de la extensión los une con la web.
- Pendiente: prueba de Eduardo del aviso de proyección y del acceso directo en un PC nuevo.
- 2.13.126: el acceso «AdmisionGo Local» se crea también en la actualización silenciosa (cada 30 min) si falta, así los ejecutivos que ya tenían la extensión lo reciben sin reinstalar. Probado en este PC con el instalador en modo silencioso: icono creado y apunta a %LOCALAPPDATA%\AdmisionST\admisiongo-local.ps1.

## 2.13.127 / ext 3.0.118 — Bandejas del CRM (Outbound + Meta) y Guía de uso diario (23-12-2026)
Pedido de Eduardo: control propio en AdmisionGo de sus bandejas «Flujo Outbound · Mis Leads» (/flujo-outbound-sales-managers) y «Mis Leads Meta» (/flujo-meta-sales-managers), para saber a quién responder y cómo sin gastar tokens. Leads atendidos meses atrás por otros asesores.
- Cómo es el CRM (estudiado en vivo, solo lectura):
  - Tablero Kanban. Outbound: Plantilla enviada, Respondió, Ventana cerrada, En proceso, En espera de documentos, Matriculado, No contesta, Perdido (la etapa la mueve la IA del CRM). Meta: Listo para ejecutivo, En conversación, En proceso de matrícula, Matriculado, Perdido.
  - Cada columna es una lista virtualizada (react-virtuoso, `[data-index]`): hay que desplazarla para que aparezcan todas las tarjetas.
  - Al hacer clic en una tarjeta se abre `[role=dialog]` con datos (Teléfono, Email, RUT, Carrera, Etapa, Plantilla inicial), avisos de ventana 24 h y regla anti-spam 48 h, y el historial.
  - Historial: globos `.max-w-[85%]` dentro de `.overflow-y-auto`; `ml-auto` = salió de Santo Tomás, sin `ml-auto` = lo escribió el lead. Meta tiene dos historiales (WhatsApp y Messenger/Instagram). «Completé el formulario» = formulario de Meta (no es una respuesta real).
- extension/bandejas.js (nuevo, en crmstol.com): lee cada tarjeta y su conversación sin cambiar nada y guarda `admisiongoBandejas` {outbound, meta: {fecha, conteos, leads[]}}. Botón en la cápsula «📥 Llevar bandeja a AdmisionGo» en esas dos páginas. Pedido desde la web: fondo.js `st-bandejas-pedir` abre una pestaña aparte (no si hay masivo), lee la cola en orden y con `st-bandejas-listo` cierra la pestaña y vuelve a AdmisionGo. platform.js publica `bandejas`.
- Probado en vivo con el CRM de Eduardo (navegador de Claude): Meta 15 de 15 tarjetas leídas, con historial y dirección de los mensajes correctos. Outbound no se probó completo (≈94 tarjetas, ~3–4 min).
- src/lib/bandejas.js + tests/bandejas.test.js (6/6, ejecutados con Node porque vitest no corre en este PC): prioridad (Responder ahora, Volvió a pedir información, Cerrar matrícula, Retomar, Reactivar, Esperar <48 h, Cerrados), intención del último mensaje del lead → plantilla sugerida (cotizacion, matricula, objeciones, consultas, presentacion_carrera), ventana 24 h, asesores anteriores y ofertas antiguas con % (para confirmar vigencia).
- src/pages/Bandejas.jsx (#/bandejas, en el menú): resumen por prioridad, filtros, «Atender en Enviar» (abre Enviar con cliente y plantilla, flujo=bandeja), ver conversación, copiar teléfono y «Hecho hoy». Los datos quedan en localStorage `st-admision-bandejas`; nada va a GitHub.
- src/pages/Guia.jsx (#/guia): guía de uso diario para trabajar sin Claude (inicio del día, bandejas, qué responder, masivo, problemas frecuentes y reglas).
- Pendiente: prueba de Eduardo de «Actualizar Outbound y Meta» con la extensión 3.0.118 y de Outbound completo.

## 2.13.128 / ext 3.0.119 — Bandejas: No contactar (baja), plan de acción, lectura con Pausar/Detener, contexto para IA con MÍMIR (23-12-2026)
- Hallazgo real (Outbound, 94 leads): 189 plantillas (seguimiento_admision 113, confirmacion_de_matricula 75); solo 17 respondieron alguna vez; 5 respondieron «Darme de baja» (parece botón de seguimiento_admision) y la IA del CRM dejó 4 en «En proceso». A uno le llegó de nuevo la plantilla tras la baja hace ~3 meses (antes de la extensión → CRM). El CRM no dice quién envió cada plantilla.
- «No contactar»: lista `admisiongoNoContactar` (fondo.js `st-no-contactar`). La llenan bandejas.js (mensaje entrante con baja), whatsapp.js (`.message-in` del chat antes de preparar/enviar) y el masivo (frases en primera persona en la ficha del CRM). Bloquea: `st-whatsapp` en fondo, masivo (plan/selección), repaso de pendientes (lo saca de la cola) y envío auto. Queda en el historial del cliente (registroExterno `baja:true` → etapa «Desiste», sin próximo seguimiento, observación NO CONTACTAR).
- `admisiongoEnviosExt`: registro de lo que envía la extensión (WhatsApp Web enviado y plantilla CRM del masivo) para mostrar «Tu extensión» vs «CRM automático» vs «Asesor X» en cada plantilla (src/lib/bandejas.js `plantillasDe`).
- Lectura de bandejas: estado en vivo `admisiongoBandejaEstado` y control `admisiongoBandejaControl` (pausa/detener); botones en la cápsula y en AdmisionGo; detener guarda lo leído.
- MÍMIR: fondo.js `st-mimir` lee `<script id="catalog">` de mimir-stol.victoracosta83.workers.dev (38 programas: speech, objeciones, fortalezas, perfiles, mercado laboral…), caché 24 h `admisiongoMimir`. Host permission agregado. Fuente secundaria.
- src/lib/contextoIA.js: prompt fijo con reglas + cliente (anónimo por defecto) + conversación ordenada + plantillas + ficha MÍMIR + valores (sede-online-2027-mimir.json) + reglas de admisión. Botón «Preguntarle a {Claude|ChatGPT|NotebookLM|Gemini} qué responder»: copia al portapapeles y abre el sitio (sin datos en la URL).
- Bandejas.jsx: Plan de acción de hoy (pasos matrícula → responder → contactar Meta sin ejecutivo → retomar; «No tocar» el resto), modo uno por uno con «Listo, siguiente cliente» (anota en historial) y «Saltar»; tarjeta roja «⛔ No trabajar» para bajas; informe (plantillas por quién, más enviadas, 3+ seguidas sin respuesta); historial de AdmisionGo por cliente; botones con nombres claros.
- Regla nueva: Meta sin ningún mensaje de ejecutivo ni plantilla → «Volvió a pedir información» (contactar).
- Probado: tests de reglas 7/7 con Node (vitest no corre en este PC), sintaxis JSX con @babel/parser, lectura real de Meta 15/15 y Outbound 94/94 desde el navegador de Claude. No probado en vivo: pantalla nueva, bloqueo en WhatsApp real, lectura MÍMIR desde la extensión.

## 2.13.129 / ext 3.0.120 — Bandejas: «Actualizar rápido» (solo lo que cambió) y «Leer todo» (23-12-2026)
- extension/bandejas.js `leerBandeja(origen, modo)`: cada tarjeta guarda `firma` = columna + todas sus líneas (nombre, teléfono, «Pendiente de respuesta», plantilla, «hace …»). Comprobado en vivo: el «hace …» de la tarjeta coincide con el último mensaje.
- Modo rápido: reutiliza lo leído si la firma es igual, salvo movimiento en las últimas 48 h o «Pendiente»; tarjetas nuevas o cambiadas se abren. La primera lectura del día (`completa` = fecha) siempre es completa. Si se detiene, conserva los clientes no revisados del día anterior (no se pierde nada). Resumen `{abiertas, reutilizadas, completa}`.
- Pedido desde la web con `modo` (fondo `st-bandejas-pedir` → `admisiongoBandejaPedido.modo`). Botones: «Actualizar rápido (solo lo que cambió)», «Leer todo (completo)», «Solo Outbound», «Solo Meta».
- Riesgo conocido: dos mensajes dentro de la misma hora redondeada no cambian la firma → cubierto por la regla de 48 h y la completa diaria. No es tiempo real: lee al presionar.
- No probado en vivo todavía.

## 2.13.130 — Contexto para IA con listado completo de carreras y marco por escuela (23-12-2026)
- src/lib/contextoIA.js: `catalogoOnline` (MÍMIR + sede-online-2027-mimir.json, agrupado por escuela/área: `area_consulta` de MÍMIR o aproximación por palabras), `detectarCarrera` (exacta o la más parecida a lo que el cliente/plantilla nombra, con sinónimos: especial→inclusiva, rrhh→recursos humanos…; si empatan, entrega 2–3 para confirmar). El prompt trae ahora: reglas 8–10 (solo carreras del listado, corregir nombre y confirmar, usar marco de escuela, responder la última pregunta), carrera probable, MARCO DE LA ESCUELA y LISTADO DE CARRERAS ONLINE completo.
- data/conocimiento/escuelas.json (nuevo, estado «pendiente»): Educación → certificado de inhabilidades para trabajar con menores y de antecedentes; sin requisito de salud especial. Fuente: Eduardo, consultado con la institución. Agregar otras escuelas solo con datos confirmados.
- Caso real que lo originó: lead decía «Técnico en Educación Especial» (no existe en 2027) → Técnico en Educación Inclusiva y Diversidad (CFT); preguntaba por impedimentos de salud.
- tests/contextoIA.test.js (probado con Node fuera de vitest).

## 2.13.131 — Bandejas: respuestas automáticas de WhatsApp Business no cuentan como «Responder» (23-12-2026)
- Caso real: el lead «respondió» con el saludo automático de otra empresa («Gracias por comunicarte con …»). src/lib/bandejas.js: `AUTO` (gracias por comunicarte/contactarte/escribirnos, mensaje automático, horario de atención, te responderemos…) → prioridad nueva `auto` «Respuesta automática», fuera del plan; esos mensajes no cuentan como respuesta real.
- `noTrabajar` (baja o auto): tarjeta con fondo rojo claro y borde rojo de 2 px, botones de acción en gris y desactivados (Escribirle, Preguntarle a la IA, Ya lo atendí); siguen activos Ver conversación, Ver historial y bloquear/permitir. Orden: Esperar → Respuesta automática → No contactar → Cerrados.
- tests/bandejas.test.js 8/8 (Node).

## 2.13.132 — Más motores de IA para consultar (23-12-2026)
- src/lib/contextoIA.js `DESTINOS`: Claude (por defecto), ChatGPT, NotebookLM, Gemini, Microsoft Copilot y Perplexity. La elección queda guardada en el navegador.

## 2.13.133 — Prompt IA: negritas simples y formato en bloques (23-12-2026)
- Regla 11: carrera, nombre del ejecutivo e institución entre asteriscos simples (*así*), jamás dobles.
- Regla 12: mensaje en 3–4 bloques cortos (saludo y presentación / contenido / ayuda / pregunta final sola), separados por una línea en blanco. Regla 6 ya no dice «máximo 5 líneas».

## 2.13.134 / ext 3.0.121 — «Abrir en el CRM ↗» en cada tarjeta de Bandejas (23-12-2026)
- El CRM no tiene URL por lead («Ver en CRM» navega a /remarketing con estado interno). Solución: enlace real a la bandeja (flujo-outbound / flujo-meta) en pestaña nueva + mensaje `crm-buscar` → platform.js guarda `admisiongoCrmBuscar {telefono, nombre, origen, hasta:+2min}` → bandejas.js al cargar escribe el teléfono (9 dígitos) en «Buscar por nombre, teléfono o email…», y si no aparece, el nombre; abre la ficha. Solo lectura.
- Probado en vivo: escribir en el buscador por teléfono filtra y abre la ficha correcta. El flujo completo desde el botón queda por probar tras actualizar la extensión.
- El botón aparece en todas las tarjetas, incluidas las rojas (no trabajar).
- Revisado: el «hace 2 horas» de un lead con bot era correcto (el bot responde cada vez que llega una plantilla).

## 2.13.135 / ext 3.0.122 — IA por tarjeta y registro de cambios en el aviso de actualización (23-12-2026)
- Bandejas: cada tarjeta tiene su desplegable de IA (Claude por defecto, ChatGPT, NotebookLM, Gemini, Microsoft Copilot, Perplexity) pegado al botón «Preguntarle a X qué responder». El selector de arriba fija la IA por defecto de todas.
- Extensión, popup: cuando hay versión nueva (publicada o ya descargada) muestra bajo el aviso «Qué cambia al actualizar» con las entradas de public/ext/cambios.json más nuevas que la instalada.
- **REGLA DE PUBLICACIÓN:** cada vez que se sube la versión de la extensión, agregar arriba su entrada en public/ext/cambios.json (versión, fecha, cambios en lenguaje simple, sin datos de postulantes).

## 2.13.136 — Sin selector grande de IA arriba (23-12-2026)
- Bandejas: se quitó «Consultar a la IA» de arriba; Claude por defecto y cada tarjeta tiene su desplegable. Arriba queda solo una línea chica con «Sin datos personales» y el estado de MÍMIR.

## 2.13.137 — Bandejas: «⚡ Actualización rápida (~1 min)» y «🔎 Actualización profunda (~5 min)» (23-12-2026)
- Solo nombres y explicación: rápida = modo 'rapido' (nuevos/cambiados/48 h); profunda = modo 'todo' (abre todos, como antes). Guía actualizada.
- 2.13.136: el paso deploy-pages falló una vez (transitorio); se reintentó con un commit vacío y quedó publicado.

## 2.13.138 / ext 3.0.123 — Corrección: Bandejas quedó vacía tras una lectura rápida (23-12-2026)
- Causa probable: «Abrir en el CRM» (3.0.121) deja `admisiongoCrmBuscar` 2 min; si no lo consume su pestaña, la pestaña que abre la lectura de bandeja lo tomaba y escribía el teléfono en el buscador del CRM → la bandeja se veía filtrada → se guardó una lectura con 0 clientes encima de la buena.
- Arreglo en extension/bandejas.js: limpia el buscador antes de leer; el buscar no actúa si hay pedido de lectura activo o se está leyendo; no guarda lecturas sospechosas (0 tarjetas, buscador con texto o < 50 % de la anterior) y conserva la anterior; respaldo `admisiongoBandejasRespaldo[origen]` antes de reemplazar.
- La lectura buena anterior se perdió (no existía respaldo): hay que repetir una «Actualización profunda».

## 2.13.139 / ext 3.0.124 — Responder desde cada tarjeta, Meta cerrada por WhatsApp Web, cápsula agrupada (23-12-2026)
- Bandejas, cada tarjeta (incluidas las rojas): «Responder desde AdmisionGo» → «Enviar información» con sus datos (flujo=bandeja). En Atender aparece «← Volver a Bandejas»; al volver, la tarjeta queda con borde neón y centrada (sessionStorage `st-bandeja-foco`, 6 h).
- «✍ Responder por WhatsApp Web» (tarjetas trabajables): cuadro para pegar la respuesta de la IA («📋 Pegar lo copiado» corrige ** → * y separa bloques) → «Preparar en WhatsApp Web» (enviarWhatsApp; el ejecutivo presiona Enviar). Anota «Respuesta preparada en WhatsApp Web» con el texto en su historial.
- src/lib/bandejas.js `metaCerrada` (aviso «Ventana de mensajería de Meta cerrada…»): aviso amarillo en la tarjeta y «Qué hacer» indica WhatsApp Web; el botón queda destacado.
- Extensión: capsula.js `boton(..., { grupo })` agrupa botones con título (grupo vacío se oculta). Grupos: Bandeja y respuestas, Recorrido y masivo, Ficha del lead, Tipificar, Responder con IA. whatsapp.js «📋 Pegar respuesta de la IA» (lee portapapeles, formato WhatsApp, escribe en el chat abierto, revisa baja, registro `ia|…` en admisiongoRegistroExterno).
- public/ext/cambios.json actualizado. tests/bandejas.test.js 9/9 (Node).

## 2.13.140 — El traspaso a «Enviar información» lleva la carrera detectada (23-12-2026)
- Caso real: lead con carrera «Sin especificar» en el CRM llegaba sin carrera. Bandejas.jsx `irA(l)` usa `detectarCarrera` (contextoIA) con el catálogo online: la del CRM si existe tal cual; si no, la más parecida a lo que escribió el cliente (ej. «Técnico en Educación Especial» → Técnico en Educación Inclusiva y Diversidad). Atender la selecciona con `programa`.

## 2.13.141 — «← Bandejas» dentro de la fila del cliente en «Enviar información» (23-12-2026)
- La barra suelta rompía la grilla de `.at` (fila extra arriba a la izquierda). Ahora es un botón al final de `.at-cliente` (clase `con-volver` con una columna más).

## 2.13.142 — «Enviar información»: editar sobre la vista previa y pegar la respuesta de la IA (23-12-2026)
- Atender.jsx: clic en la burbuja de vista previa abre el editor. Botones: «Editar», «👁 Ver cómo queda» / «Seguir editando» (alternan sin perder el texto), «📋 Pegar respuesta de la IA» (portapapeles → formato WhatsApp: ** → *, sin #, bloques), «Descartar cambios» (confirma). Antes «Volver al original» borraba lo editado.
- `textoPropio` (ref): el texto propio no se borra al cambiar cliente/carrera/canal; solo al elegir otra plantilla o descartar. Con texto propio no se exige carrera para la vista previa. En «Falta elegir la carrera» también aparece «Pegar respuesta de la IA».

## 2.13.143 — Pegar respuesta de la IA directo en la vista previa (23-12-2026)
- «📋 Pegar respuesta de la IA» reemplaza el texto y se ve al instante en la vista previa (no abre el editor; solo si no había nada copiado). Editar sigue con clic en la vista previa o «Editar».
- «Responder desde AdmisionGo» (Bandejas) ya no abre el cotizador: va con tipo «consultas» (Responder consulta) y `ia=1`, que muestra arriba de la vista previa la invitación «¿Ya tienes la respuesta de la IA?…» con su botón. «Escribirle con la plantilla sugerida» sigue con la categoría sugerida.

## 2.13.144 — «Enviar todo» arriba, común a WhatsApp y Correo (23-12-2026)
- Antes estaba solo en la barra de envío de la pestaña WhatsApp. Ahora es un botón coral «Enviar todo · WhatsApp + Correo» al lado de las pestañas (visible con cualquiera abierta; requiere teléfono y correo). Desde Correo cambia a WhatsApp y parte solo (`todoPendiente`). «Enviar por WhatsApp» y «Abrir en Outlook» quedan en su pestaña.

## 3.0.125 — Tipificar un envío que vino de las bandejas (23-12-2026)
- Problema: en `/flujo-outbound-sales-managers` (y Meta) la ficha del lead no tiene combobox «Estado», así que «Tipificar» quedaba en «cambia tú el estado a Contactado». Tampoco abría la ficha si estaba cerrada.
- crm.js `tipificar()`: si está en `/flujo-*`, o no hay ficha, o es de otro teléfono → va a `/remarketing` (enlace del menú), busca con `AdmisionGoRecorrido.buscarEnCrm` (nuevo export en recorrido.js), abre con `abrirLead` y sigue el flujo normal (Contactado + popup).
- Probado de verdad (solo lectura): desde el flujo Outbound se llega a Remarketing, se encuentra a la clienta por teléfono y su ficha abre con el combobox de estado. El cambio de estado real queda para la prueba de Eduardo.

## 2.13.145 / 3.0.126 — Bandeja completa y al día (23-12-2026)
- Falla encontrada navegando el CRM (solo lectura): la lista de cada columna es virtual (react-virtuoso) y solo dibuja lo visible. Cambiando `scrollTop` sin evento `scroll` no dibujaba más: se leían 7 de 37 (Plantilla enviada), 7 de 51 (En proceso). Con `dispatchEvent(new Event('scroll'))` se leyó completo: 37/53/8/1 Outbound y 13/2 Meta.
- bandejas.js: `mover()` hace scroll + evento; espera a que la página sea la bandeja pedida (contadores y tarjetas); compara con el contador de cada columna y da una segunda vuelta; si aún faltan (`resumen.incompletas`), conserva los clientes de la lectura anterior y no marca la lectura como completa.
- src/lib/bandejas.js: la columna «Respondió / En conversación» ya no fuerza «Responder ahora» si lo último fue nuestro; el sello «Pendiente de respuesta» de la tarjeta sí lo fuerza. Test nuevo (10/10 en shim).
- Bandejas.jsx: franja «✓ Bandeja al día» / «⚠ tiene X min sin actualizar» con «Actualizar ahora» y check «Actualizar sola cada 30 min» (lun–sáb 8–21 h, mientras la pestaña está abierta; recordado en localStorage `st-bandejas-auto`).
- No probado aún en el navegador de Eduardo: la lectura completa con la extensión nueva (debe decir N de N por columna).

## 3.0.127 — Masivo: bajas recientes, tipificación trabada y actualización a mitad de recorrido (23-12-2026)
- Log real de Eduardo: el masivo le envió plantilla CRM + correo y tipificó a una clienta que había respondido «Darme de baja» 13 min antes. Causa: `BAJA_FICHA` se revisaba apenas `abrirLead` devolvía, pero la conversación del panel de Remarketing carga ~0,8 s después (medido). Nuevo `bajaEnPanel()` espera el bloque de conversación («Todos (n)», «Abrir chat en Flujo…») y busca también la respuesta rápida sola en su línea (`BAJA_LINEA`). Se usa en el masivo y en el repaso de WhatsApp pendientes (saca de la cola y anota en No contactar). Probado sin falsos positivos en 3 leads con la misma plantilla.
- Tipificación trabada: el popup «Agendar próxima llamada» no se cerró tras el clic (en el bundle del CRM, `onError` muestra un toast «Error» y deja el popup abierto; las notas largas del correo son la sospecha). crm.js: en autoConfirmar reintenta con nota de 450 caracteres y luego sin nota (la nota completa igual va a «Notas»); espera de cierre 45 s en vez de 10 min.
- recorrido.js: si sigue sin tipificar, espera 3 min a Eduardo, guarda en `admisiongoPorTipificar` (con el envío) y sigue; botón «📋 Por tipificar (N)» (grupo Tipificar) los retoma.
- fondo.js: la activación automática de versión no ocurre si `admisiongoRecorriendo` y hay pestaña del CRM (antes cortó el masivo parado).
- Pendiente de ver en vivo: cuál era el error exacto del CRM (ahora queda escrito en la cápsula).

## 2.13.146 — Bandejas: contacto copiable arriba de cada ficha (23-12-2026)
- Bandejas.jsx: fila `bj-contacto` con Nombre, Teléfono (+569…, sin espacios), Correo (minúsculas) y RUT (si el CRM lo trae); cada uno copia limpio en un clic y muestra «✓ copiado».

## 2.13.147 — Carrera del CRM «Técnico en Educación Parvularia 1° y 2° Básico» (23-12-2026)
- El catálogo sí la tiene: «Técnico en Educación Parvularia y Básica – Carrera Online» (CFT). No calzaba por «Básico» vs «Básica» y los números «1° y 2°».
- carreras.js `palabrasCarrera`: ignora números/ordinales y une variantes (basico→basica, parvulos→parvularia). contextoIA.js: mismo sinónimo y `detectarCarrera` también usa el nombre del CRM tal cual (antes solo frases tipo «sobre …»), así el traspaso desde Bandejas la trae. Test nuevo tests/carreras-crm.test.js.

## 3.0.128 — App AdmisionGo Celular (23-12-2026, autorizado por Eduardo)
- Extensión: extension/celular.js (importado en fondo.js). Botón «📱 Celular» en el popup → OAuth Google (launchWebAuthFlow, scope drive.appdata) → cada 10 min sube `admisiongo-celular.json` a appDataFolder (carpeta privada de la app en el Drive del ejecutivo). Permisos nuevos: identity y https://www.googleapis.com/*.
- App: public/celular/ (index.html PWA instalable, manifest, sw.js que solo guarda la app, config.json). Lee el mismo archivo con Google Identity Services.
- HECHO 23-12 por Claude con autorización: proyecto admisiongo-celular, Drive API, cliente web con redirecciones Edge y Chrome, usuario de prueba Eduardo. Antes: crear en Google Cloud un ID de cliente OAuth tipo «Aplicación web» con origen https://santotomasgo.github.io y URI de redirección https://kcgiifcmaeeiabefhnjjmcojccgpndee.chromiumapp.org/ (Edge); pantalla de consentimiento en prueba con su correo como usuario de prueba; activar Google Drive API. Luego poner el clientId en public/celular/config.json (no es secreto). Sin eso la app muestra «Falta un paso en el PC». No probado aún de punta a punta.

## 23-12 noche — Extensión 3.0.129
- Celular: la extensión intenta conectarse en silencio (prompt=none) una vez por hora si aún no está conectada; el permiso ya dado desde el celular sirve. Se corrigió además el usuario de prueba en Google (no había quedado guardado). Probado: el celular conecta con Google y muestra «Aún no hay resumen». Pendiente: confirmar que el PC sube el primer resumen.
- 3.0.130: el intento silencioso de 3.0.129 respondió interaction_required (Edge con varias cuentas de Google). Ahora la web puede pasar la cuenta (login_hint) con el mensaje celular-conectar; se guarda solo en el PC.
- Probado 23-12 ~23:00: conexión silenciosa con la cuenta OK y primer resumen subido a Drive (ok:true). Falta que Eduardo confirme que el celular lo muestra.

## 24-12-2026 · Guía de estudio Sede Online 2027
- docs/guia-admision-sede-online-2027.md y .html (con botón «Escuchar» por sección, voz del navegador). Solo carreras online IP/CFT.
- Fuentes: tupuedes.cl (oficial: admisión regular, extranjeros, curso superior, continuidad, fichas de las 38 carreras), correo interno de descuentos 22-12, MÍMIR (secundario: modalidad, BECODE, DAE, matriz de convalidación/RAP, empleabilidad SIES). Sin nombres de personas ni de postulantes.
- Copia privada como artefacto de Claude: https://claude.ai/artifact/Kg47aJW7GVp6iY2ffy4tAj
- Generador: scripts/guia-estudio.cjs (necesita las fichas descargadas; uso puntual).
- Ojo: MÍMIR dice acreditación «avanzado 7 años»; lo oficial es Excelencia (IP 7 años, CFT 6 años). La guía usa lo oficial.

## 24-12-2026 · Web 2.13.148: guía de Admisión dentro de AdmisionGo
- Nueva página #/admision (menú «Admisión»): elegir carrera, buscar por tema, Copiar y ▶ Escuchar por bloque.
- Atender: columna derecha «Guía de Admisión» (src/components/PanelGuia.jsx) con pestañas Carrera / Requisitos / Beneficios / Modalidad / Respuestas, scroll propio, cálculo de cuota (sin descuento y con campaña vigente), matriz de convalidación/RAP. ✕ la oculta (queda pestaña «📘 Guía» al borde); se recuerda. Bajo 1300 px se abre como cajón y parte cerrada.
- Buscador tolerante (src/components/GuiaAdmision.jsx → buscar): comodines * y ?, faltas de ortografía, sin tildes, sinónimos por tema.
- Contenido: docs/guia-admision-sede-online-2027.md (se importa con ?raw). Para actualizarlo: regenerar con scripts/guia-estudio.cjs y publicar. Aún no se actualiza solo desde tupuedes.cl (pendiente: sumarlo al sync).
- No probado local (Rolldown sin binario nativo en este PC): revisar en la web publicada.

## 24-12-2026 · Web 2.13.149 / Extensión 3.0.131: día y hora en todos los registros
- fechaHora (src/lib/formato.js) ahora es «mié 24 dic 2026, 16:05»: historial del postulante, planilla, Bandejas (historial y último registro) e Inicio (actividad reciente muestra hace cuánto + fecha y hora).
- App Celular: horas con día y mes; en cada lead de la bandeja se ve cuándo fue el último mensaje según el CRM.
- Pedido de Eduardo pendiente (tarea grande, aparte): versión móvil completa de AdmisionGo sin tocar escritorio, y monitor de la actividad de WhatsApp Web entre varios números con historial cronológico.
- 2.13.150: la columna Guía encuentra la carrera por el slug de su ficha oficial (y por nombre, con «Plan de Continuidad de Estudios» = P/C). Probado en copia local 2.13.149: la columna aparece (4.ª columna 380 px en pantalla ancha); faltaba la coincidencia de P/C.
- 2.13.151: títulos de la guía sin el número de sección (3.2…). Probado en local 2.13.150: ficha Contador Auditor P/C con valores, cuota, campaña 15% y matriz; buscador encuentra «extrangero».

## 24-12-2026 · AdmisionGo Móvil (Web 2.13.152 / Extensión 3.0.132)
- App aparte para el celular: https://santotomasgo.github.io/AdmisionGo/movil/ (movil/index.html + src/movil/). Instalable (manifest + sw con alcance /movil/). La plataforma de escritorio no cambia (solo se agregó la segunda entrada en vite.config.js).
- Pestañas: Hoy (monitoreo del masivo, bandejas, cola, por tipificar), Clientes (buscar con faltas, «Contactar hoy», ficha con historial cronológico con día y hora, Llamar, Registrar gestión con tipificación), Atender (plantillas de WhatsApp + datos de la carrera; «Compartir por WhatsApp» con la función del teléfono, nunca envía solo), Guía (la misma de #/admision).
- Datos centralizados en el Drive privado (appDataFolder, misma cuenta y client ID que /celular/):
  - AdmisionGo (App.jsx, cada 5 min) → postMessage respaldo-movil → platform.js → admisiongoRespaldoMovil → celular.js sube admisiongo-clientes.json (clientes + últimas 25 gestiones c/u + perfil).
  - Celular → admisiongo-movil-registros.json → celular.js (cada 10 min) → admisiongoRegistroExterno → AdmisionGo lo anota (registroExterno.js acepta etapa y proximo).
- Extensión: permiso unlimitedStorage para la copia de clientes.
- Límite real: en el celular no hay extensión, así que no hay envío automático, masivo ni lectura del CRM; eso sigue en el PC y se ve en «Hoy».
- 2.13.153: lectura guiada (src/lib/lecturaGuiada.js): lee frase por frase, resalta la frase en amarillo suave (::highlight(lectura)), marca el párrafo y desplaza el texto (también dentro de la columna de Atender). Usada en #/admision, columna Guía, AdmisionGo Móvil y la guía de estudio HTML (scripts/guia-estudio.cjs la incrusta). Probado en la guía HTML: resaltado y desplazamiento OK. CI de AdmisionGo Móvil (2.13.152) OK.

## 25-12-2026 · Web 2.13.154 / Extensión 3.0.133 — descuento en la guía, barra de audio fija y control del PC desde el celular
- Guía (#/admision, columna Guía de Atender, AdmisionGo Móvil): `CalculoDescuento` (GuiaAdmision.jsx) aplica un % al arancel (no a la matrícula). Sugerido = campaña vigente del correo de Admisión (data/catalogo/descuentos-campana-dic-2026.json) si la carrera está en la lista; menú para cambiarlo (0–40%), vale para toda la pantalla (sessionStorage st-desc-guia). Lee en voz alta la frase con el valor con descuento.
- Guía de estudio HTML: menú «Descuento» en la barra superior (scripts/guia-descuento.js, incrustado por guia-estudio.cjs).
- Lectura guiada: pausa real (corta y repite la frase; pause() falla en Android), frase anterior/siguiente, velocidad. `ControlLectura` = barra fija abajo mientras se escucha (escritorio y móvil). No lee texto tachado ni .no-leer.
- Control desde el celular: src/movil/ordenes.js escribe admisiongo-movil-ordenes.json; extension/celular.js (alarma st-ordenes cada 1 min) ejecuta: masivo-iniciar/pausar/seguir/detener (st-recorrido al CRM), cola-enviar (repaso-cola, todo o un teléfono), encolar (agrega a admisiongoColaWsp con plantilla y lo envía: busca en CRM → WhatsApp Web → tipifica), bandejas-leer, resumen. Solo órdenes < 30 min, una vez cada una; resultado en admisiongoOrdenesHechas → resumen.ordenes → pestaña Hoy. recorrido.js repasoCola usa item.plantilla.
- Pendiente real: leer automáticamente el correo mensual de descuentos (hoy se actualiza el JSON cuando Eduardo lo reenvía). Probar órdenes de punta a punta con el PC de la oficina.
- 2.13.155: la barra fija de audio no aparecía (se montaba solo en la rama con sesión de Supabase; la plataforma usa modo local). Arreglado, y el botón del bloque ya muestra «Detener» mientras lee.

## 25-12-2026 · Web 2.13.156 / Extensión 3.0.134 — réplica de la configuración del masivo en el celular
- src/movil/ConfigMasivo.jsx: mismas opciones que la cápsula (WhatsApp Web, en cola, WhatsApp CRM, correo, cerrar ficha; tipificar fijo), alto programado (leads/horas/hora), plantilla de WhatsApp y de correo (o la recordada en AdmisionGo, con el texto que llegará). Muestra lo guardado en el PC, avisa cambios sin guardar, proyección (total, hora de término, tope diario) y la lista de a quiénes va / quiénes se saltan y por qué. Botones: Guardar en el PC, Descartar, Iniciar con esta configuración.
- extension/celular.js: resumen.masivo = vista del CRM (config, leads con va/motivo, wspHoy, quedanHoy, segWeb, mensajes recordados, enRemarketing). Órdenes masivo-config y masivo-iniciar {config}.
- extension/recorrido.js: acciones 'config' e 'iniciar-remoto' (limpiarRemota: solo opciones elegibles; FIJO siempre). iniciar(remoto) salta los diálogos; no parte si termina después de las 21:00. config.plantillaWsp/plantillaCorreo → parámetro plantilla al abrir AdmisionGo en el masivo.
- Pendiente: réplica del resto de ajustes de AdmisionGo (perfil, flujo después de enviar, plantillas recordadas) en el celular; probar de punta a punta con el PC.

## 25-12-2026 · Web 2.13.157 / Extensión 3.0.135 — masivo desde el celular sin esperar al PC y bitácora
- Captura de Eduardo: «El PC no mandó la configuración: el CRM no respondió». Causa probable: la pestaña del CRM quedó con el script anterior tras actualizar la extensión. celular.js `alCrm`: plazo 15 s; si no responde y no hay envío en curso (admisiongoRecorriendo/EnvioAuto/CorreoAuto/FlujoUno), recarga la pestaña del CRM (máx. 1 vez cada 10 min) y reintenta.
- ConfigMasivo: ya no depende de que llegue la configuración del PC; se elige todo y «Iniciar» manda la orden con todos los parámetros. Al abrir pide un resumen nuevo sola. La lista y la proyección aparecen cuando el PC responde.
- App móvil: bitácora «Registro de sincronización y órdenes» (inicio, término, duración, resumen recibido, error del CRM, resultado de cada orden con hora). Cabecera: «Sincronizando…» / «PC al día hace X (hh:mm)». Tras una orden revisa cada 30 s por 4 min.
- 3.0.136 / 2.13.158: caso real: el masivo desde el celular no enviaba nada; el buscador del CRM había quedado con el número del último WhatsApp pendiente (bandeja con 1 lead, ya Contactado). recorrido.js `limpiarBuscador()`: en iniciar (remoto: cualquier texto; local: solo si es un teléfono) y al terminar repasoCola. La vista informa `buscador` y el celular lo avisa. El listener st-recorrido ahora responde el error (try/catch) en vez de quedar sin respuesta (todas las órdenes del celular daban «sin respuesta»).
- 3.0.137: aun con el CRM recargado en 3.0.136 la vista seguía «no responde». Hipótesis: hay otra pestaña crmstol (dormida/otra ventana) y fondo/celular tomaban `tabs[0]`. celular.js `pestanasCrm()` (ordena: no dormida, cargada, /remarketing, activa, más reciente) y `hablarCrm()` (prueba cada pestaña); fondo.js los usa en st-recorrido y st-tipificar-ir. El error ahora lista el estado de cada pestaña del CRM.
- 3.0.138: el listener st-recorrido se registra al inicio de recorrido.js (antes de la cápsula) y captura errores de carga; fondo.js incluye e.message en «El CRM no responde».
- Probado de verdad 25-12 con 3.0.138: la vista del CRM ya responde (antes nunca). Confirmado lo que dijo Eduardo: buscador con 965872946, 1 lead en pantalla, 0 elegibles. Al iniciar, limpiarBuscador() lo borra. Pendiente: que Eduardo vuelva a iniciar desde el celular y ver que envía.
- 3.0.139 / 2.13.159: causa real de «Receiving end does not exist»: tras cada activación de versión (chrome.runtime.reload), onInstalled reinyectaba los scripts en el CRM, pero quedaban los de la versión anterior en el mismo mundo aislado y no se registraba el listener. Ahora onInstalled RECARGA las pestañas del CRM si no hay masivo (admisiongoRecorriendo); el resto se reinyecta. celular.js: con «Receiving end» recarga el CRM aunque haya recargado hace <10 min (nunca durante un envío). Móvil: botón «📋 Copiar registro» (texto, repetidos agrupados ×n).
- 2.13.160: Pausar/Seguir/Detener siempre visibles en «Hoy» y en la pantalla del masivo del celular (el estado «corriendo» del resumen puede venir atrasado).
- 3.0.140 / 2.13.161: probado 13:30: el masivo desde el celular SÍ partió y limpió el buscador, pero leyó la lista vieja (1 lead) → «0 clientes trabajados». limpiarBuscador ahora espera que la bandeja cambie y quede quieta 2 s (máx 45 s); iniciar quita el resumen anterior. Móvil: «masivo-config» con nombre (antes «undefined»). Tras el masivo la vista dio 24 leads, 3 elegibles.
- 2.13.162 / 3.0.141: AdmisionGo Móvil muestra arriba «Web X · Ext PC Y» (regla: versión siempre visible). celular.js manda ext en el resumen.

## 25-12-2026 · Web 2.13.163 / Ext 3.0.142 — avisos de clientes que escribieron, revisión completa y responder desde el celular
- recorrido.js `revisionCompleta(desde)` (acción 'revision'): recorre admisiongoTrabajados (tel9 → ISO) ≥ desde; por cada uno busca/abre el lead en Remarketing, lee globos del panel (padre `justify-start` = cliente, `justify-end` = nosotros, «hace …» → días), guarda admisiongoRespuestasCrm {leads:[{telefono,nombre,texto,hace,dias,mensajes,respondido}]} y admisiongoRevision (avance). Solo lectura; al final limpia el buscador. Probado el lector de globos en fichas reales (36 globos, 15 del cliente).
- bandejas.js 'st-responder': en /flujo-outbound-sales-managers?wa=56XXXXXXXXX&open=1 busca la caja del chat, escribe y envía; sin caja (ventana 24 h cerrada) responde el aviso del CRM sin enviar. celular.js orden 'responder-crm' (no durante envíos, respeta bajas) y vuelve a /remarketing. NO probado con una conversación de ventana abierta (no había ninguna a mano).
- Móvil: barra 🔔 arriba en todas las pestañas (WhatsApp interno + bandejas, «Visto», «Responder» → confirmación → PC), aviso del teléfono si se da permiso; tarjeta «🔎 Revisión completa» con fecha (por defecto 17-12-2026, jueves).
- 2.13.164 / 3.0.143 (caso real: el masivo envió a las 15:42 y la clienta respondió a las 15:48 por WhatsApp Web): whatsapp.js «vigía» cada 60 s lee #pane-side (filas con título = número sin guardar y sin ícono ✓/✓✓ en la vista previa = el cliente escribió último) → admisiongoRespuestasWsp; celular.js sube el resumen al cambiar (máx. cada 90 s) y lo incluye como respuestasWsp. Orden 'responder-wsp': admisiongoEnvioAuto para ese número + globalThis.ejecutarWhatsApp (execute de fondo.js), misma pestaña, nunca wa.me. Móvil: 🔔 incluye «WhatsApp Web» y responde por la vía que corresponde. Selectores de la lista de chats NO probados en vivo (no se abre una segunda pestaña de WhatsApp).
- 2.13.165 / 3.0.144: cotización desde el celular, espejo del escritorio. Móvil: con plantilla de categoría cotizacion/propuesta genera como 'propuesta' con condiciones {descArancel: % elegido en CalculoDescuento o campaña}; la orden 'encolar' lleva tipo:'propuesta' y desc. celular.js guarda tipo/desc en admisiongoColaWsp → recorrido.js repasoCola los pasa al lead → fondo.js urlAdmisionGo pone tipo=propuesta (sin remarketing=1) y desc= → Atender.jsx aplica desc= sobre la campaña. 🔔: botón «🧾 Enviar cotización» abre Atender con nombre/teléfono/carrera (completados por teléfono con clientes, revisión y bandejas). No probado de punta a punta con un cliente real.
- 3.0.145 (caso real 25-12 ~18:33–20:55: el PC dejó de sincronizar con el celular y no ejecutó la orden de cotización): error «Falta la clave de Google (config.json)» = el service worker no logró bajar /celular/config.json al renovar el token (dura 1 h). Ahora clientId() guarda el último en admisiongoClientId y tiene respaldo fijo (ID público). Además cuentaValida(): una cuenta sin formato de correo se ignora (en una prueba quedó guardada una cuenta inválida «x»).
- 2.13.166: Móvil Atender no cargaba la carrera al llegar desde 🔔/Clientes: el efecto que busca la carrera leía cli.carrera (aún viejo en ese render). Ahora usa inicial.carrera, con comparación normalizada de respaldo, y limpia la carrera al cambiar de cliente. Comprobado el 25-12 ~21:09: el PC sincroniza (token OK, cola vacía: no había llegado ninguna orden nueva).
  (El despliegue de Pages de 882a1a4 falló en actions/deploy-pages; se republicó con el commit siguiente.)
- 2.13.167 / 3.0.146 (caso real: Eduardo editó en el celular «48 horas hábiles» y el PC mandó la plantilla por defecto):
  - Texto editado en el móvil viaja tal cual: orden 'encolar' lleva texto → cola textoFinal → fondo urlAdmisionGo textofinal= → Atender lo pone como «editado» (textoPropio) y eso se envía.
  - Vigencia en HORAS HÁBILES: propuesta.js sumarHorasHabiles + FERIADOS_CL (lunes a viernes, 2026–2027; revisar cada año). Texto: «válida por 48 horas hábiles (hasta el martes 29 de diciembre a las 23:59)». El móvil elige 24/48 (validez=) y el escritorio lo aplica.
  - Inicio de la cotización: «Te dejo el detalle de la carrera para que lo revises con calma:» (WhatsApp) y equivalente en correo/texto.
  - Masculino genérico: la guía (docs/guia-admision…md) se muestra pasada por masculino(); las carreras ya salían con tituloMasculino.
- 3.0.147 (caso real 25-12 21:51: cotización a una clienta pedida desde el móvil; en el CRM no quedó nota ni cambio después de las 15:43, aunque el contador de WhatsApp Web subió de 9 a 11): repasoCola llama asegurarNotaCrm() tras tipificarLead: si el texto de admisiongoUltimoEnvio no está en el panel, agrega la nota «WhatsApp Web enviado desde AdmisionGo Móvil (fecha hora)». Causa exacta no confirmada (sin acceso al registro de la extensión desde la página); sospecha: el atajo «if (e?.hecho) return» de tipificarLead con forzar.
- 2.13.168 / 3.0.148:
  - Cotización en PDF: src/lib/cotizacionPdf.js dibuja una hoja A4 (canvas 1240×1754, logo oficial sin modificar, Oswald/Roboto, paleta) y la envuelve en un PDF mínimo (JPEG DCTDecode, armado a mano; probado que abre). En Atender, tipo 'propuesta' con carrera → sin ficha; documento {conTexto:true}. whatsapp.js: con documento.conTexto adjunta el PDF y escribe el mensaje en el campo de texto de la vista previa (un solo envío; el masivo/celular presiona Enviar con admisiongoEnvioAuto). NO probado en WhatsApp Web real.
  - Historial completo: crm.js agregarNotaPanel → registro externo «Nota registrada en el CRM» (canal sistema); celular.js alHistorial (en fila) para respuestas desde el móvil (WhatsApp Web y CRM) y mensajes entrantes de clientes trabajados (admisiongoRespuestasWsp/Crm). Todo entra por incorporarExternos → historial de AdmisionGo → copia del celular.
- 2.13.169 / 3.0.149:
  - Celular: pestañas Hoy · Mensajes · Clientes · Atender · Guía. Avisos dejó de ser popup: es la pestaña Mensajes (Sin revisar / Todos, Ver ficha, Responder, Cotizar) con contador en la barra. Cifras de Hoy son botones que llevan al filtro (Clientes: Contactar hoy, Contactados hoy, Te escribieron, Recientes, Bajas). La ficha se abre sobre cualquier pestaña y «←» vuelve a la de origen.
  - Barrido WhatsApp Web (whatsapp.js `barrido`): recorre #pane-side, abre cada chat, lee data-pre-plain-text (últimos 40), clasifica (src/lib/etiquetas.js = mismos ids) y guarda admisiongoConversaciones. Auto cada 45 min (máx 60, salta no leídos y chats sin cambios, no corre si hubo uso humano <5 min ni con envío/masivo). Orden del celular 'barrido' (celular.js pedirBarrido → tabs.sendMessage st-barrido) desde 2026-12-14. Bajas detectadas → st-no-contactar. Etiquetas en WhatsApp Business: menú contextual «Etiquetar chat», solo si la etiqueta existe con el mismo nombre. NADA de esto probado en WhatsApp Web real: selectores supuestos.
  - Historial: cada conversación leída (no «otro») → registro externo con los últimos mensajes y etiquetas; incorporarExternos guarda p.etiquetas; Postulantes muestra chips; copia del celular incluye etiquetas.
- 2.13.170 / 3.0.150: regla de Eduardo (25-12-2026): TODO en 24 horas, nunca AM/PM. Se agregó hourCycle: 'h23' a cada toLocaleString/toLocaleTimeString/Intl.DateTimeFormat con hora (src, extension, public/celular). Los input type="time" (ConfigMasivo y recorrido.js «Detener a las») pasaron a texto HH:MM con pattern 24 h, porque el control nativo sigue el reloj 12 h del equipo. whatsapp.js `a24()` convierte «9:15 p. m.» en las horas leídas; celular.js normaliza el resumen antes de subirlo. Al agregar horas nuevas: usar siempre hourCycle: 'h23'.
- 2.13.171 / 3.0.151:
  - src/components/Conversacion.jsx (+ conversacion.css): historial como chat. Clases: 'wsp' (WhatsApp Web, #EFEAE2/#D9FDD3/#fff, cabecera #008069), 'wspcrm' (canal whatsapp_crm o asunto con «CRM», gris #E4E7EA/#DDE3E8, cabecera #54656F), 'crm' (tipo tipificacion, canal sistema o asunto de tipificación/nota/baja; paleta CRM leída del CRM real: #1B294B, #65758B, #E1E7EF, #F9FAFB), 'otro'. Las conversaciones del barrido («Tú (..): / Cliente (..):») se parten en burbujas. Usado en celular (ficha) y Postulantes (Historial). Copia del celular ahora conserva saltos de línea, tipo (k) y hasta 60 registros de 1500 caracteres.
  - Registrar del celular: notaTipificacion() (src/lib/seguimiento.js) arma la nota; orden 'tipificar-crm' → celular.js → recorrido.js 'tipificar-movil' → tipificarMovil (tipificarLead forzar + agregarNotaPanel si no está). No probado en vivo.
- 2.13.172 / 3.0.152 — Registro único (regla de Eduardo: «sincronía total, sin inconsistencias»):
  - Drive appDataFolder `admisiongo-registro.json` {fecha, pc, items:[{id,f,c,k,a,t,tel,em,n,o}]} = unión por id de: AdmisionGo PC (App.jsx registroTotal → postMessage 'registro-pc' → platform.js → admisiongoRegistroPc; id = ext_id o `pc|id`), admisiongoRegistroExterno (lo que detecta/hace la extensión, aunque AdmisionGo no lo haya incorporado) y admisiongo-movil-registros.json. Nunca se borra (copia en admisiongoRegistroNube). Solo el PC escribe; sube si cambia la firma (n|última fecha|largo).
  - incorporarExternos guarda ext_id (= id del registro externo) para que el mismo hecho tenga un solo id en todas partes.
  - datos-local.js dispara 'st-datos-cambio' en cada gestión/postulante → AdmisionGo reenvía a los 4 s; la extensión sube a los 10 s (mín. 20 s entre subidas) y además cada minuto (alarma st-ordenes → sincroniaTotal) trae lo del celular.
  - Celular: drive.js leer() pregunta version y solo descarga si cambió; sondeo cada 60 s visible + al volver; combinar() arma el historial por teléfono/correo desde el registro + pendientes locales. Cabecera: «☁ N gestiones en la nube · nube HH:MM · revisado HH:MM · ✓ al día».
  - No probado en vivo todavía (primera subida del registro ocurre al instalar 3.0.152 con AdmisionGo abierto).
- 2.13.173 / 3.0.153: el vigía tomaba la vista previa del chat (último mensaje, a veces tuyo: la cotización PDF no muestra ✓) como «El cliente escribió». Ahora: whatsapp.js salta filas con cualquier icono check/status/msg-time o vista «Tú:»; celular.js esPropio() descarta textos que coinciden con lo enviado (admisiongoUltimoEnvio y registro en la nube); Conversacion.jsx y avisosDe ocultan entrantes que repiten un mensaje propio (no se borran del registro).
- 2.13.174 / 3.0.154:
  - Tramos (regla de Eduardo 26-12-2026: tipificar siempre, pero no a cada mensaje): celular.js registrarTramo/cerrarTramos, estado admisiongoTramosCrm por teléfono y tramo (mañana <13, tarde <19, noche). Primera acción del tramo → alCrm('tipificar-movil'); siguientes (responder-wsp, responder-crm, mensajes entrantes si hay tramo abierto) se juntan y a los 15 min sin actividad o al cambiar de tramo → alCrm('nota-movil') (recorrido.js notaMovil: abre lead y agrega nota). encolar y tipificar-crm marcan el tramo como tipificado. Reintento cada minuto (aviso a los 30).
  - Barrido general automático: admisiongoBarridoAuto {activo, cadaMin≥30, ultimo, bandejasEn}; alarma st-ordenes; 8:00–22:00; pedirBarrido(solo nuevo) + alCrm('revision', 1 día) y 8 min después bandejas-leer. Órdenes del celular 'barrido-auto'/'barrido-general'; AdmisionGo Inicio → postMessage 'barrido-auto' → platform.js → st-barrido-auto. Ojo: la revisión del CRM activa la pestaña del CRM en el PC.
- 2.13.175 / 3.0.155 (28-12-2026, prompt por etapas; no probado en vivo):
  - [object Object]: fondo.js textoCarrera() en urlAdmisionGo; Atender programaCrm descarta «[object…»; plantillas.renderizar convierte objetos a su nombre o vacío (usa la rama {{#no carrera}}).
  - Cola WSP pendientes: src/components/ColaWsp.jsx (Actividad y Bandejas) con checks, seleccionar todo y ✕; platform.js 'cola-wsp-quitar', 'cola-wsp-agregar', 'cola-wsp-enviar' con telefonos[]; recorrido.js repasoCola(soloTel, telefonos) y cuadro del CRM con checks/✕; lead.flujo='pendientes' → Atender no quita el saludo. Masivos (auto=1) con saludo por defecto; propuesta/cotización/becas sin saludo.
  - Bandejas: barra de filtro (#bj-filtro) con «Poner en WhatsApp pendientes»; «Ver conversación en WhatsApp Web» = verConversacionWsp (soloAbrir: whatsapp.js abre el chat y no limpia el borrador).
  - Etapa 1: cotizaEnPdf=false; flujoUno tipifica con forzar+nota (lead ya Contactado); ficha se cierra siempre (checkbox eliminado); .at-herr hace wrap y bajo 1500px Enviar va en su propia fila; Inicio: barrido debajo de los KPIs.
  - Pendiente: etapas 2 a 6.
- 2.13.176 / 3.0.156 (28-12-2026, etapa 2; no probado en vivo):
  - 2.3 validez 0 = sin caducidad (Atender, celular, fondo.js/recorrido.js/celular.js aceptan 0).
  - 2.1 adjuntos por canal (claves ficha/malla y fichaCorreo/mallaCorreo en st-admision-adjuntos), lineaAdjunto «📎 Te adjunto…» si no editaste, check «Solo adjuntos»; correo adjunta la ficha PNG; correo.js muestra el recuadro de malla solo con PDF.
  - 2.5 Deshacer/Rehacer: histTexto (useRef) sobre `editado`, se reinicia al cambiar de cliente.
  - 2.6 una sola firma: generar devuelve firmaTexto; si el texto cambió, el cuerpo del correo se arma desde `texto` sin firma + gen.firma; owa.js espera y borra #Signature de Outlook antes y después de pegar.
  - 2.2 vista previa del masivo: el PC ya tenía confirmarMensajes; el celular (ConfigMasivo) ahora la muestra siempre abierta con generar.
  - 2.7 lámina única: componerFicha estilo 'B' con valores, copiar/descargar.

## Web 2.13.177 / Ext 3.0.157 (29-12-2026)
- Campaña 35% en arancel (comunicado interno 29-12-2026): tramo nuevo en data/catalogo/descuentos-campana-dic-2026.json (29-12 al 04-01, con campos interno y mensaje_cliente). El tramo 20% se cortó al 28-12.
- Cotizador (PC y celular) y Guía: con este tramo el descuento sugerido es 0% (así se pasa en sistema); aviso interno visible en cotizador, Guía e Inicio.
- propuesta.js ofertaCampana(): línea con el 35% y el arancel resultante en propuesta WhatsApp/texto/HTML; variable {{oferta_campana}}; plantillas nuevas «Oferta de campaña» (whatsapp y outlook).
- Enviar: paso 1 «¿Por dónde envías?» (WhatsApp Web, WhatsApp del CRM, Correo; se guarda en flujoUno2). Solo se ven las pestañas elegidas; el correo se encadena tras WhatsApp solo si ambos están elegidos.
- Correo: «Copiar para responder» (HTML + texto plano, cuerpo + firma) para pegar en Responder de Outlook/Outlook web; registra y avisa a la extensión para tipificar.
- Supuesto: el 35% aplica a las mismas 38 carreras de la lista de campaña (el comunicado no nombra carreras).
- No probado en vivo.

## Web 2.13.178 (29-12-2026)
- Nuevo src/components/RespuestasCliente.jsx: respuestas listas para WhatsApp (Becas, CAE, Gratuidad, Descuento vigente, Cómo matricularse, PAES, Trabajo/poco tiempo, Acreditación), solo con datos de la guía y del comunicado de campaña; botón «Copiar para WhatsApp»; la fuente se muestra solo al ejecutivo (MÍMIR nunca va al cliente).
- Va arriba en la Guía de Admisión (#/admision, también en la pestaña Guía del celular) y como primera pestaña «Para el cliente» del panel Guía en Enviar.
- No probado en vivo.

## Web 2.13.179 (29-12-2026)
- Atender: se quitó el cuadro «Flujo después de enviar»; «Enviar WhatsApp solo» quedó como check en la fila del paso 1; tipificar sigue siempre, sin mostrarse.
- Menú principal: ya no se corta (safe center); bajo 1420 px quedan íconos y solo la sección abierta con nombre.
- No probado en vivo.

## Web 2.13.180 (29-12-2026)
- Guía de Admisión escrita para el cliente: lib/guiaCliente.js quita MÍMIR, fuentes (oficial/secundaria), notas internas, BECODE y las secciones internas (respuestas de remarketing, autoevaluación, fuentes) al mostrar y al copiar. El .md conserva la procedencia.
- 5.4 muestra la oferta vigente en palabras del cliente. Respuestas para el cliente ya no muestran la fuente. Panel Guía: pestaña «Respuestas» reemplazada por «Para el cliente».
- No probado en vivo.
- Web 2.13.181: corrige la prueba de la guía; «Ojo:» de requisitos oficiales pasa a «Importante:».

## Web 2.13.182 (29-12-2026)
- Enviar compacto (maqueta en Figma «AdmisionGo · Enviar compacto»): fila 1 = medios + «Ver WhatsApp/Correo» + Enviar todo (las pestañas grandes quedan solo en celular/auto); fila 2 = opciones sin título, Diseño/Estilo como desplegables, «Enviar solo» de WhatsApp en la fila, configuración recomendada como ícono.
- Barra de abajo en una fila: herramientas chicas a la izquierda y envío a la derecha («Pegar IA»).
- No probado en vivo.
- Web 2.13.183: pestañas de medio con su check (WhatsApp Web, WhatsApp del CRM, Correo) en una sola fila; tocar la pestaña muestra sus opciones; se quitó el selector «Ver».
- Web 2.13.184: pestañas de medio cortas en pantallas angostas (WSP Web / WSP CRM / Correo) y Banner/Diseño en línea.
- Web 2.13.185: WhatsApp del CRM sale de las pestañas; queda como check «+ WhatsApp del CRM» junto a los botones de envío.

## Web 2.13.186 / Ext 3.0.158 (29-12-2026)
- Proyecto de Claude: lib/proyectoClaude.js arma instrucciones (estilo de Eduardo, reglas online, sin MÍMIR al cliente, campaña vigente) y 5-6 archivos de conocimiento (guía para el cliente, campaña y beneficios, ejemplos de respuestas y plantillas, requisitos por escuela, fichas detalladas si la extensión trae MÍMIR). Sección «🤖 Proyecto de Claude» en la Guía de Admisión: copiar instrucciones, descargar archivos, guardar enlace del proyecto (localStorage st-proyecto-claude).
- Enviar: «🤖 Preguntar a Claude» lee el chat del cliente en WhatsApp Web (extensión: soloAbrir+leerChat, últimos 80 mensajes), arma la consulta sin teléfonos/correos/RUT y la muestra para copiar y abrir el proyecto. La respuesta vuelve con «Pegar IA».
- Bandejas: «Mi Proyecto Claude» como primer destino de IA si está configurado.
- Buscadores (Bandejas, Actividad, Postulantes, celular) y campo Teléfono de Enviar: un número pegado en cualquier formato se compara por los últimos 9 dígitos.
- No probado en vivo.
- Web 2.13.187: «🤖 Preguntar a Claude» también en Bandejas (usa el chat del CRM si WhatsApp Web no trae mensajes), Actividad y la ficha del postulante (components/BotonClaude.jsx).
- Web 2.13.188: campaña 35% con contexto completo en todo mensaje (WSP web, correo, PDF, propuesta, móvil): qué es, fecha límite firmado y pagado, días que quedan y arancel resultante. Con campaña vigente no se menciona la vigencia de 24/48 h (textoVigencia vacío, selector oculto). Instrucciones del Proyecto de Claude con la misma regla. No probado en vivo.
- Web 2.13.189: el 35% aplica a todas las carreras online (Eduardo, 29-12: solo vendemos online). Tramo con todas_online; guía y Proyecto de Claude actualizados.
- Web 2.13.190: correo en Enviar con tres copias: «Copiar con formato» (igual a la vista previa, imágenes en línea), «🖼 Imagen» (PNG de la vista previa vía SVG foreignObject) y «📝 Texto» (sin asteriscos, con banner/ficha como imágenes si el programa acepta HTML). El cuerpo ya no se rearma desde texto plano cuando cambia el saludo o la línea de adjuntos (se ajusta el HTML de la plantilla); el texto editado pasa por textoAHtmlRico (negritas, listas y filas «Dato: valor» como tabla). No probado en Outlook clásico todavía.
- Web 2.13.191: Enviar tiene buscador ultra sensible (components/BuscadorEnviar.jsx): nombre con faltas/sin tildes, teléfono en cualquier formato, correo, RUT o carrera; cada resultado muestra historial (propuestas guardadas y envíos con fecha y canal) y botón Cargar.
- Web 2.13.192: tarjeta «🎯 Promoción 35%» destacada arriba de la columna izquierda de Enviar (activa por defecto; clic la quita/agrega): contexto, plazo firmado y pagado, días que quedan, nota interna y fuente. El mensaje al cliente (WSP, correo, PDF) dice «Promoción especial: 35% de descuento en el arancel… Es una promoción por tiempo limitado: solo aplica si tu contrato queda firmado y pagado a más tardar el…». cond.promo controla si va la campaña.
- Web 2.13.193: selector de Vigencia con «🎯 Promoción · hasta 04-01» marcado por defecto y su condición a la vista (firmado y pagado); 24 h / 48 h / sin caducidad quitan la promoción. Visible en el cotizador y en la tarjeta de promoción con cualquier plantilla.
- Web 2.13.194: corrige el diseño de Enviar (el buscador ocupa su propia fila de ancho completo; antes desplazaba la cabecera del cliente) y compacta la tarjeta de promoción (plazo en una línea, condiciones en «Condiciones y contexto», vigencia en cuadrícula). Verificado en la copia local con estilos inyectados.
- Web 2.13.195: aviso con check «🎯 Incluir promoción» sobre la vista previa de cada mensaje (dice si la lleva y la quita/agrega). Editor de promoción en «Mensajes listos» (components/PromoEditor.jsx, localStorage st-promo-propia): nombre, %, fechas, condición, nota interna, texto al cliente con {porcentaje} {fecha} {dias} {arancel} {cuotas} {cuota} {arancel_normal}; tramoVigente la usa si está entre fechas. Tras la fecha límite todo vuelve solo a la normalidad (test). Dónde se agrega: todos los mensajes con carrera salvo primer contacto sin carrera y cierre.
- Web 2.13.196: elegir otro % en el cotizador desmarca la promoción (y activarla deja la cotización en 0%); el buscador de clientes de Enviar pasa a la barra superior (portal a #barra-slot en App.jsx), sin usar una fila.
- Web 2.13.197: arregla diseño: vigencia en cuadrícula (promoción en fila completa, debajo 24/48/sin caducidad); barra superior con 4.ª columna para el buscador sin bajar versión/cuenta; check del aviso de promoción al lado del texto. Verificado en la copia local con estilos inyectados.
- Web 2.13.198: «Copiar con formato»: el logo se copia dibujado sobre el verde de la banda (Outlook instalado pintaba de blanco la transparencia) y los colores/letras de las celdas se pasan a <span> (paraOutlook) para que Word los respete.
- Web 2.13.199: (1) promoción integrada en el texto: párrafo conversacional («Además, te tengo una buena noticia: hasta el lunes 4 de enero tenemos una promoción especial…» / en cotización «Y lo mejor:»), va después de la frase de contexto y antes de la pregunta final (separa «Vi que te interesa X. ¿…?»), sin repetir la carrera. (2) Fila «Compartidos · Troncal y Remarketing» del ancho de ambas columnas (cotización, beneficios, objeción, consulta, matrícula, recordatorio, cierre). (3) Checks separados «Saludo» y «Presentación» (saludos.js: quitarSaludo, tienePresentacion, quitarPresentacion, ponerPresentacion); la presentación va por defecto con el saludo y se recuerda 24 h por cliente.
- Web 2.13.200: cliente de ejemplo «Camila Rojas» (número de prueba). Copia local: admisiongo-local.ps1 reintenta la descarga (4 intentos curl/Invoke-WebRequest) y valida el ZIP con tar -tf; antes, una descarga cortada por la red dejaba la copia local pegada en 2.13.196.
- Web 2.13.201: barra con buscador usa hasta 1900px y oculta textos del menú (salvo la pestaña abierta) bajo 1560px, para que no se encimen. La foto de la cuenta «flotando» era la copia local vieja (2.13.196), donde las acciones caían a una segunda fila.
- Web 2.13.202: checks «Saludo» y «Presentación» juntos en una cápsula verde suave (.at-saludo-par).
- Web 2.13.203: copiar el correo (formato/imagen/texto) ya no avisa «correo-enviado» a la extensión (eso saltaba al CRM y sacaba al ejecutivo de AdmisionGo). Aparece «✓ Ya lo envié · tipificar», que registra y tipifica.
- Web 2.13.204: promoción marcada = la cotización lleva el 35% en los números (ponerPromo, carga inicial y botón 35% del cotizador mantienen la promo). La oferta explica plazo/condición sin repetir el monto cuando ya está aplicado (solo cotización). Antes quedaba 0% en la cotización (regla «interno»), Eduardo lo pidió distinto el 29-12.
- Web 2.13.205: descuento protagonista. WhatsApp: línea «🔥 *35% DE DESCUENTO EN TU ARANCEL* 🔥» antes de los valores. Correo: porcentaje grande en coral a la derecha del recuadro «Tu mensualidad» (también con promo sin aplicar). Ficha: sello coral circular «35% de descuento en tu arancel» arriba a la derecha en todos los estilos.
- Web 2.13.206: WhatsApp: el 35% en su propia fila, antes de «Valores». Aviso interno «0% en sistema» movido del cotizador a la zona izquierda (.at-interno-izq), redactado como solo para el ejecutivo.
- Web 2.13.207: Proyecto de claude.ai «AdmisionGo · Consultas de clientes» creado (instrucciones + 4 archivos de conocimiento) y su URL queda por defecto en urlProyecto(); «Preguntar a Claude» ya no abre un chat suelto. Cada ejecutivo puede poner el suyo en Guía → Proyecto de Claude.
- Web 2.13.208: copiar con formato: paraOutlook ahora da a cada texto el color/letra heredados de sus contenedores (antes, texto en <span> sin color salía negro sobre verde en Outlook: encabezado «ADMISIÓN 2027», «Propuesta personalizada», nombre de carrera).
- Web 2.13.209: Mi cuenta → «Cuentas de Claude»: proyecto principal + cuentas alternativas (nombre + URL; claude.ai/new para Claude gratis, que recibe instrucciones y datos clave pegados con la consulta). «Preguntar a Claude» muestra un botón por cuenta (PieClaude). Guía docs/configurar-proyecto-claude.md, descargable desde Mi cuenta.
- Web 2.13.210: barra inferior de Enviar en una fila: Deshacer/Rehacer e Imagen/Texto solo con ícono (nombre en title/aria-label); PDF ya no baja a otra línea.
- Web 2.13.211: guía de Claude publicada en https://santotomasgo.github.io/AdmisionGo/guias/configurar-claude.md (copia en public/guias de docs/configurar-proyecto-claude.md; mantener ambas iguales). Botón «Copiar enlace de la guía para compañeros» en Mi cuenta y enlace en Admisión → Proyecto de Claude.
- Web 2.13.212 / extensión 3.0.158: botón ✉ en la cabecera de la cápsula (todas las páginas) → mensaje st-ir-owa en fondo.js: enfoca la pestaña de Outlook web o abre una si no hay. No redacta ni envía.
- Web 2.13.213: proyecto de Claude con catálogo y valores 2027 (35% calculado) y plantillas (07); urlProyecto ignora direcciones que no son de proyecto; asunto sin «[carrera]» pendiente; texto blanco reforzado con <font color> al copiar a Outlook.
- Web 2.13.214 / extensión 3.0.159: sube de verdad la versión del botón ✉ (Outlook web), que salió con 3.0.158 repetido (subir-version.mjs acepta un solo argumento: web o ext). admisiongo-local.ps1: $urlZip (antes pisaba $url del servidor local) y curl por cmd para que el reintento no se corte.
- Web 2.13.215: tono serio en plantillas, Guía y proyecto de Claude: sin ofrecer llamadas ni caritas; cierre «¿Comenzamos tu proceso de matrícula? Te guío paso a paso.» (decisión de Eduardo 29-12-2026). Pendiente: qué hacer con la plantilla «Remarketing · ¿Te llamo?».
- Web 2.13.216: cierre de venta pidiendo documentos (Eduardo 29-12-2026): variable {{pedir_documentos}} (plantillas.js → pedirDocumentos: cédula, licencia y concentración de notas EM; continuidad agrega certificado de título técnico con su concentración) en cotización, matrícula, requisitos, beneficios, remarketing; correos sin llamadas. «Remarketing · ¿Te llamo?» pasa a «Remarketing · Comenzar matrícula». Atender bloquea enviar/copiar si el asunto o el texto final (aunque esté editado) trae un «[campo]» sin completar (mensajes.js → datosSinCompletar). Proyecto de Claude: cierre con documentos y el ejemplo «Hola Ana» pasa a «Hola {nombre del cliente}» (causa probable de la nota «Hola Ana…» en un lead). Atención real 29-12: Jhonatan (correo), Ximena y Fernando (WhatsApp) enviados y tipificados; Natalia y Manuel cerrados con motivo.
- Web 2.13.217: formato interno de Admisión para solicitar convalidación/homologación (informado el 29-12-2026): Guía → Respuestas → «🔒 Solicitud interna (homologación)» (Nombre Postulante, RUT, Carrera postulación, Carrera técnica titulado(a), Bimestre de ingreso, Tipo de Postulante, Documentos Entregados, Ejecutivo Asignado = perfil), marcada interno y nunca para el cliente; respuesta al cliente «Convalidación / homologación» que pide RUT, título + concentración de notas y documentos EM. Guía para compañeros (docs/configurar-proyecto-claude.md = public/guias/configurar-claude.md) con el formato y las reglas de cierre de venta. Becas: «te indico cuál aplica» en vez de «cuál te corresponde».
- Web 2.13.218: beneficios internos (BECODE de MÍMIR, 29 códigos, secundario) en data/catalogo/becode-mimir-2027.json + src/lib/becode.js (buscar, compararConPromo: no compatible → el mayor; compatible → cascada; respuestaBeneficio para WhatsApp sin códigos ni MÍMIR; becodeParaProyecto). Cotizador → «Beneficio del cliente» (components/BeneficioCliente.jsx): selector por tipo, requisitos/documentos/Banner internos, comparación con la promo, copiar respuesta y aplicar % si conviene. Guía → Respuestas → «Convenios». Proyecto de Claude con archivo 09-beneficios-internos.md. Guía de compañeros con sección de beneficios. Caso real: Ximena (pensionada Armada/Capredena) → BECODE C182 = 10% (C178 = 20% es solo funcionario activo); se le dijo 20% por indicación de Eduardo, conclusión igual: conviene la promo 35%.
- Web 2.13.219: instrucciones del proyecto de Claude, regla 5: becas/convenios con el archivo «beneficios internos» (preguntar caso exacto, % de referencia, si no es compatible se aplica el mayor → con la promo vigente conviene la promoción; nunca códigos). Proyecto de claude.ai actualizado el 29-12: instrucciones (cierre con documentos, «Hola {nombre del cliente}», regla 5) y archivos nuevos 04b, 07b y 09. Los 04 y 07 viejos siguen ahí: no se borraron (regla «jamás borrar») hasta que Eduardo autorice.
- Web 2.13.220 / extensión 3.0.160: tono serio sin emojis (Eduardo 29-12-2026: «se ve poco serio y chabacano»). formato.js → sinEmojis() aplicado en renderizar (todas las plantillas), propuestaTexto/propuestaWhatsApp y el texto final de Atender (si el ejecutivo edita a mano, se respeta). Propuesta WhatsApp: sin 🎓📜⏱️🔥💳✅🎯⏳📄🙌, «Valores 2027 con 35% de descuento en el arancel» (sin mayúsculas), «Ahorro en el primer año», cierre «¿Comenzamos tu proceso de matrícula? Envíame por aquí estos documentos y yo gestiono tu matrícula.». plantillas.json y Guía → Respuestas sin emojis; proyecto de Claude: «Sin emojis ni emoticones». Preferencias de plantillas del archivo de Eduardo (ficha+malla, Outlook web, correo solo, flujo uno a uno todo marcado, ficha N, correo clásico, banner auto) ya eran las de fábrica: sin cambios.
- Web 2.13.221 / extensión 3.0.161: «Preguntar a la IA» de un clic: fondo.js findOrOpenWhatsApp no activa WhatsApp cuando w.leerChat (lee en segundo plano); con el chat leído AdmisionGo copia la consulta y pide a la extensión abrir Claude (nuevo mensaje abrir-claude → st-abrir-claude, solo URLs claude.ai); el cuadro queda de respaldo si no hay mensajes o falla la copia. Todas las consultas e instrucciones del proyecto: «Responde SOLO con el mensaje dentro de UN bloque de código, sin texto antes ni después» (Eduardo 29-12-2026). Guía de compañeros actualizada.
- Web 2.13.222: proyecto de Claude con orientación comercial (Eduardo 29-12-2026: «les falta contexto y orientación comercial… hazlo profesional»). Nuevo docs/guia-de-venta-claude.md → archivo 10-guia-de-venta.md (etapas, objeciones, cierre con documentos, urgencia honesta, ejemplos con marcadores). proyectoClaude.js: contextoComercial() en cada consulta (valores de la carrera con promo y cuota, días que quedan, etapa detectada por el chat, siguiente paso); instrucciones con sección «Venta (lo más importante)». Test tests/contexto-comercial.test.js. Subido 10-guia-de-venta.md al proyecto de claude.ai e instrucciones actualizadas.
- Web 2.13.223: proyecto de Claude «lleno de datos y con límites» (Eduardo 29-12-2026). data/catalogo/fichas-comerciales-mimir-2027.json (secundario, MÍMIR, 38 fichas + 79 objeciones «pendiente de validación»; sin benchmark de competidores ni PDFs). Archivos nuevos 08b-fichas-comerciales-por-carrera.md y 11-biblioteca-de-objeciones.md. Instrucciones: «Límites obligatorios» (8) y «Revisión antes de responder». Subidos 08b/10/11 al proyecto de claude.ai e instrucciones reemplazadas por las generadas.
- Web 2.13.224 / extensión 3.0.162: «Tipificar en CRM» en la ficha del postulante (Postulante.jsx). src/lib/resultadosCrm.js: 13 resultados → estado + motivo exactos del CRM (motivos de «Cerrado» leídos en el CRM el 29-12: Problemas Económicos, No interesado, Carrera no impartida en Sede Online, Gratuidad, Espera de Resultados Fuas, Extranjero sin Documentos, Matriculado en otra institución, Interesado en Carrera Presencial, Lead sin Respuesta, No tiene datos de contacto). «Ya estudia en Santo Tomás (presencial)» → Cerrado · Interesado en Carrera Presencial (el más cercano; no hay motivo exacto). Flujo: platform.js crm-finalizar → fondo st-crm-finalizar → recorrido finalizar-lead (abre lead, nota, crm.js cambiarEstadoCrm con diálogo «Motivo de», o «Cambiar» si ya tenía el estado; finalizarConversacionCrm si queda el botón) → admisiongoFinalizarResultado → aviso en AdmisionGo. Pendiente probar de verdad con un lead (Karen ya estaba Cerrado · Carrera no impartida: con el resultado nuevo se cambiaría el motivo).
- Web 2.13.225 / extensión 3.0.163: (1) src/lib/historialClaude.js: «Preguntar a la IA» parte del registro de AdmisionGo (todas las fichas con ese teléfono o correo; WhatsApp de todos los números, WhatsApp CRM, correos sin HTML con asunto, llamadas, notas/tipificaciones como REGISTRO), suma lo leído de WhatsApp Web sin duplicar (dir + texto plano sin tildes) y guarda lo nuevo en la ficha; consultaParaClaude lo muestra por canal y en orden. Usado en Atender, Postulante, Actividad y Bandejas. Test tests/historial-claude.test.js. (2) Cápsula: avance en caja fija de 2 líneas (line-clamp + title), cabecera «Aa / Registro / −», botones en grilla 2 columnas (principal y textos largos a lo ancho), grupo «Ir a» al final (st-ir en fondo.js reutiliza pestañas).
- Web 2.13.226 / extensión 3.0.164: botones de la cápsula renombrados «⚙ Configurar masivo» (antes «Recorrido de la base ⚙») y «▶ Iniciar masivo» (antes «▶ Iniciar recorrido»), con explicación al pasar el mouse; Guía y Recorrido actualizados.
- Web 2.13.227: instalar-admision.bat escribe actualizar-admision.bat en un archivo .nuevo y lo mueve solo si quedó completo (>300 bytes). Causa: en el PC de Eduardo actualizar-admision.bat quedó con 11 bytes («@echo off») y la extensión no pasaba de 3.0.163; reparado ejecutando el instalador, quedó en 3.0.164.
- Web 2.13.228: Bandejas, caja de respuesta de IA: «Preparar en WhatsApp Web» envía flujo-uno (tipificar+cerrar, sin auto-envío) antes de preparar, así recorrido.js tipifica al detectar el envío; nuevo botón «Ya lo envié: tipificar en CRM» (crm-finalizar, Contactado, nota con el mensaje).
- Web 2.13.229: Actividad: botón «Tipificar en CRM» en cada gestión de mensaje enviado/preparado (crm-finalizar Contactado + nota con el mensaje; registra «Tipificado en el CRM»).
- Web 2.13.230 / extensión 3.0.165: recorrido.js: al detener, parar() pone al tiro el cliente en curso (enCurso) como flujo pendiente y avisa «Masivo detenido»; controles usan enMarcha = corriendo && !detener (oculta Pausar/Siguiente/Alto); terminarPendiente espera hasta 90 s a que se corte el paso en curso.
- Web 2.13.231 / extensión 3.0.166: preguntarGestiones() rediseñado (cabecera verde con conteos, 6 presets, pasos con interruptores, alto en botones segmentados, resumen); devuelve el mismo objeto {gWeb,wspCola,gCrm,gCorreo,tipificar,cerrar,alto,medio}. Probado en una página de prueba (render + clic + resultado).
- Web 2.13.232: src/lib/llevarAEnviar.js (enlaceEnviar → /atender?...&textofinal=); BotonClaude queda esperando la respuesta con «📋 Pegar respuesta y llevar a Enviar»; Bandejas: «Llevar a Enviar» principal. BuscadorGlobal en #barra-slot de App.jsx en todas las secciones salvo /atender (allí Atender pone el suyo); «Abrir ficha» → /postulantes/:id.
- Web 2.13.233: src/components/InstalarExtension.jsx en Mi cuenta (descarga de ext/instalar-admision.bat + video HTML de 10 pasos con play/pausa, anterior/siguiente, barra por paso, velocidad y zoom por paso). Revisado en página de prueba.
- Web 2.13.234 / extensión 3.0.167: src/lib/masivoSeguimiento.js (CONTEXTOS por filtro, mensajeSeguimiento con resumenValores de proyectoClaude.js, candidatos con saltados y registro st-seguimiento-enviados 3 días, planSeguimiento); MasivoSeguimiento.jsx en Postulantes (?masivo=1 lo abre); PlanSeguimiento.jsx en Inicio. Extensión: cola-wsp-agregar con reemplazar; repasoCola(…, {directo, titulo}) sin diálogo, medio web/correo/web+correo, proceso «Masivo de seguimiento · X». Test tests/masivo-seguimiento.test.js. Pendiente: probar con leads reales.
- Web 2.13.235 / extensión 3.0.168: actualizarConWindows abre public/ext/actualizar.html (https) que lanza admisionst://, para que Chrome/Edge ofrezcan «Permitir siempre» (antes abría admisionst:// en pestaña vacía y preguntaba cada vez). Pendiente: Eduardo confirma que la casilla aparece.
- Web 2.13.236: Mi cuenta en dos columnas (.mc-dos): datos a la izquierda, InstalarExtension a la derecha.
- Web 2.13.237 / extensión 3.0.169: App.jsx guarda st-admision-plantillas (id, nombre, canal); platform.js la copia a admisiongoListaPlantillas; preguntarGestiones tiene paso «Plantilla del mensaje» (selects data-pl wsp/correo) y devuelve plantillaWsp/plantillaCorreo/nombrePl*; confirmarMensajes muestra la elegida y «Cambiar parámetros» la limpia. Probado en arnés (selección sobrevive al cambiar interruptores). Falta probar en el CRM real.
- Web 2.13.238 / extensión 3.0.170: 💾 plantilla fija de masivos: mensaje web 'plantilla-fija' {canal,id} → platform.js mezcla plantillaWsp/plantillaCorreo en admisiongoRecorridoConfig; botón en aviso «Masivo en pausa» de Atender; botón data-fija junto a cada select en preguntarGestiones. Probado en arnés.
- Web 2.13.239 / extensión 3.0.171: Mi cuenta arriba «Pasar AdmisionGo a otro navegador o PC» (Exportar todo / Importar todo); el respaldo lleva campo extension (CLAVES_RESPALDO en platform.js: ext-respaldo-pedir / ext-respaldo-cargar; carga solo claves ausentes, bajas siempre se suman). Instructivo menciona opera://extensions. Firefox descartado (exige firma de Mozilla). Falta probar Opera real.
- Web 2.13.240: Bandejas, Plan de acción de hoy en láminas (.bj-laminas, 3 columnas, solo pasos con clientes, numeración seguida; listos y No tocar en .bj-plan-nota).
- Web 2.13.241: clic en lámina del plan baja hasta la lista filtrada (#bj-filtro).
- Web 2.13.242 / extensión 3.0.172: whatsapp.js mallaAutomatica(p): tras enviarSiRecorrido, si p.documento (malla, sin conTexto) se encola en 'cola' adjuntar malla y presionar Enviar (pausa humana, alto con detenido/AVISO). Antes la malla nunca salía en envío automático. Falta probar en WhatsApp real.
- Web 2.13.243: nombres.js arreglarCarrera (mayúscula tras tilde / todo mayúsculas / minúscula inicial → estilo catálogo); usada en construirContexto (carrera_texto) y masivoSeguimiento. mensajes.js: línea de promoción sin 🎯. Test en masivo-seguimiento.test.js.
- Web 2.13.244 / extensión 3.0.173: MallaPendiente.jsx en Inicio (mallaPendiente en masivoSeguimiento.js: WhatsApp con «Te adjunto la malla» en 3 días sin «Te dejo la malla» posterior) → cola-wsp-agregar con adjunto:'malla' → repasoCola pasa lead.adjunto → fondo urlAdmisionGo adjunto=malla → Atender pone soloAdjuntos+malla sin ficha; whatsapp.js mallaAutomatica envía la malla. Falta probar en real.
- Web 2.13.245: MallaPendiente con lista de casillas (Todos/Ninguno) para elegir a quién mandar la malla.
- Web 2.13.246 / extensión 3.0.174: cola-wsp-agregar con reemplazar ya no hereda campos del pedido anterior (textoFinal); Atender ignora textofinal si adjunto=malla; recorrido no aplica plantillaWsp con adjunto; promoción recordada en localStorage st-admision-promo-en-mensajes (campana.js promoGuardada/guardarPromo) y respetada en mensajeSeguimiento.
- Web 2.13.247: Atender, soloAdjuntos sin ficha → documento.conTexto=true (malla PDF con caption en un envío).
- Web 2.13.248 / extensión 3.0.175: App.jsx guarda ejemplo renderizado (ejemploPlantilla con Camila y perfil) en st-admision-plantillas; recorrido preguntarGestiones vistaMsg muestra la vista previa bajo cada plantilla.
- Web 2.13.249: correo.js Destacado, franja TU CARRERA #E3F1EE con título #004F45 en mayúsculas escritas (Outlook ignoraba text-transform y recoloreaba el verde oscuro).
- Web 2.13.250: plantillas.js pedirDocumentos({directo}) + avanzado(estado) + invitar_avanzar; «Remarketing · Comenzar matrícula» usa {{invitar_avanzar}}; masivoSeguimiento pide documentos solo en etapas avanzadas; proyectoClaude: no pedir documentos en primer contacto; correo.js pie claro (#F5F8F7).
- Web 2.13.251: AvisoColaWsp.jsx en Inicio (cola-wsp de la extensión: cantidad, antigüedad, >1 h, Enviar todos / Ver lista).
- Web 2.13.252: plantilla Remarketing · Retomar contacto sin becas ni mes_interes; cierre invita a escribir para orientar matrícula e inicio de clases.
- Web 2.13.253 (30-12-2026): plantillas «Masivo Jeannette» (WhatsApp, categoría remarketing, orden 0; correo, categoría cotizacion para no cambiar el correo de remarketing por defecto). Idea tomada de un correo de otra institución (beca aprobada, 75%, 100 cupos, pagar en junio): esos datos NO son nuestros y no se usan; se reemplazan por {{oferta_campana}} (35% arancel, firmado y pagado al 4-01). Sin carrera pide que responda con la carrera. Probado: render con y sin carrera, sin datos faltantes. Pendiente: prueba real de Eduardo en un masivo.
- Web 2.13.254 (30-12-2026): Inicio ya no muestra la lámina «Malla pendiente» (pedido de Eduardo). El componente MallaPendiente.jsx y los datos siguen; solo se sacó de Inicio.jsx.
- Web 2.13.255 / extensión 3.0.176 (30-12-2026): (1) Atender: el cotizador pasa de tarjeta a botón rectangular «Cotizador» en la barra de pestañas (.at-cotizar-btn, margin-left:auto, antes de «Enviar todo»). (2) Sincronización de la extensión entre navegadores: extension/sincronizar.js (función pura unir() + vuelta cada 30 s con chrome.alarms 'st-sincronizar' y connectNative). Archivo común: Documentos\Santo Tomás\AdmisionGo Datos\extension-compartido.json; registro-host.ps1 acepta archivo:'extension' (otro mutex, respaldos diarios 'extension-AAAA-MM-DD.json'). Si el conector es antiguo (info.archivo no termina en extension-compartido.json) NO sincroniza, para nunca pisar el archivo de la web. Reglas: colas por teléfono con «hechos» (lo que sale de la cola en un navegador sale en el otro; vuelve si entra con fecha más nueva); la cola de WhatsApp también saca a quien tenga un envío medio 'whatsapp' en EnviosExt posterior a su entrada; mapas (bajas, trabajados, conversaciones, bandejas) gana el más nuevo; historiales (EnviosExt, RegistroExterno, OrdenesHechas) se suman completos en el archivo; WspDiario suma los dos navegadores (diario por navegador en el archivo); ajustes: gana el último cambio, la primera vez manda el archivo completando campos vacíos; log de cada navegador queda en archivo.logs[nav] (no se mezcla en el local). NO se sincroniza el estado en curso (masivo corriendo, flujo pendiente, pestañas). Memo local: admisiongoSyncMemo; estado: admisiongoSyncEstado. Probado: tests/sincronizar.test.js (8 casos) y simulación con copias reales de Chrome (cola 27) y Edge (cola 11) → ambos 38, bajas 14, envíos 519. Pendiente: confirmar en vivo que Chrome y Edge muestran la misma cantidad tras actualizar (el conector nuevo llega con el actualizador).
- Web 2.13.256 / extensión 3.0.177 (30-12-2026): (1) El correo del masivo con «Masivo Jeannette» salía con el texto de WhatsApp (la de correo estaba en categoría cotizacion y el masivo pide remarketing) y sin la promoción (casilla «Incluir promoción» apagada en ese navegador). Ahora: ambas en remarketing con noPorDefecto (no pasan a ser la plantilla por defecto ni ocultan las del otro canal: plantillaPara y mensajesRemarketing las suman a las del otro canal) y promo:true (siempre llevan {{oferta_campana}} si hay campaña). (2) Botón «Escríbeme por WhatsApp» en todos los correos (correo.js botonWhatsapp, después del texto): https://wa.me/<WhatsApp de Mi cuenta>?text=<mensaje del cliente>; el texto sale de tpl.wsp_cliente o uno general (generar devuelve wspCliente). CLAUDE.md registra la excepción a «nunca wa.me». (3) Beca: NO se incluye «beca aprobada»: no existe una beca nuestra con ese nombre ni datos oficiales; se usa el 35% real. Si Eduardo entrega una beca oficial con su fuente, se agrega. (4) sincronizar.js: huella sin orden de campos (Chrome y Edge se reescribían «por tipificar» cada vuelta). Probado en vivo: extension-compartido.json creado; Chrome y Edge con cola 38 y estado ok.
- Web 2.13.257 / extensión 3.0.178 (30-12-2026): Eduardo pidió simplificar la elección de plantilla antes del masivo («muy tonto y reiterativo») y que el guardar quede en AdmisionGo. (1) Se quitó la segunda ventana confirmarMensajes («Esto les llegará», «Cambiar parámetros», ida y vuelta a AdmisionGo, cuenta 3-2-1): «Iniciar masivo» es la única ventana, con vista previa por plantilla. (2) Las plantillas del selector se agrupan en Troncal/Remarketing (App.jsx manda categoria en st-admision-plantillas) y el correo ofrece también los textos de remarketing de WhatsApp sin versión de correo. (3) Se quitaron los 💾 del CRM; en Atender, junto a Enviar, está «💾 Guardar para masivos»: guarda plantillaWsp/plantillaCorreo del canal y los medios marcados (gWeb/gCrm/gCorreo) en admisiongoRecorridoConfig; muestra «✓ Guardado para masivos» si ya coincide. (4) Elegir otra plantilla en «Iniciar masivo» vale solo ese masivo (variable plMasivo en recorrido.js) y no pisa la guardada; el CRM la marca «✓ Guardada» o «Solo hoy». Probado: sintaxis (esbuild). Pendiente: prueba real de Eduardo.
- Extensión 3.0.179 (30-12-2026): Eduardo notó AdmisionGo y la navegación lentas. Causa: sincronizar.js abría connectNative (PowerShell) cada 30 s en cada navegador y, como admisiongoLog cambia siempre, en cada vuelta leía/escribía el archivo de ~860 KB. Arreglo: el log ya no cuenta en la huella local; sin cambios locales solo se consulta el archivo cada 3 min (memo.revisado); alarma cada 1 min; un cambio real en una clave sincronizada dispara la unión a los 8 s. La unión en sí con datos reales toma 30-85 ms y es idempotente (simulado: poner vacío en 3 vueltas). Tests de sincronizar ok con el shim. Su captura de «Masivo de seguimiento · Cotizados» con el botón gris no es falla: 0 de 14 van (13 contactados en los últimos 3 días, 1 sin teléfono).
- Web 2.13.258 (30-12-2026): dos fallas de «Masivo Jeannette» que reclamó Eduardo. (1) Desmarcar «Incluir promoción» no quitaba el 35%: la marca promo:true de la plantilla lo forzaba siempre. Ahora, al elegir una plantilla con promo, se marca el check (solo en esa atención, sin tocar la preferencia guardada) y desmarcarlo la quita; en el masivo automático (auto=1) siempre va. (2) El botón «Escríbeme por WhatsApp» no salía: htmlCorreo buscaba el texto del cuerpo dentro del HTML para insertarlo y no lo encontraba. Ahora cada estilo deja la marca <!--st-wsp--> tras el texto y se reemplaza por el botón (probado en los 8 estilos). Si Mi cuenta no tiene WhatsApp, Atender avisa que hay que escribirlo.
- Web 2.13.259 / extensión 3.0.180 (30-12-2026): pedido de Eduardo: un segmento de masivo pendiente, al darle play, debe salir con la configuración con que partió. encolarWsp guarda plantilla (plMasivo o la guardada) y promo (admisiongoPromoMensajes, que platform.js copia desde el localStorage st-admision-promo-en-mensajes) en cada item de admisiongoColaWsp; repasoCola los pasa al lead; fondo.js agrega ?promo=1/0 a la URL y Atender lo respeta (promoUrl). terminarPendiente usa cfg (que ahora incluye plantillaWsp/plantillaCorreo/promo) y repone plMasivo al terminar. Los items encolados antes de esta versión no traen plantilla: salen con la guardada.
- Web 2.13.260 (30-12-2026): (1) Botón «Escríbeme por WhatsApp» del correo centrado, verde oficial #25D366 en píldora, con el ícono de WhatsApp como PNG publicado en public/iconos/whatsapp-blanco.png (los correos no muestran SVG; si bloquean imágenes queda el texto). Pedido explícito de Eduardo: usa el verde de WhatsApp, no la paleta ST. (2) La ventana Bienvenida (primera vez) tiene «⬆ Importar configuración»: usa el mismo respaldo de Mi cuenta («Exportar todo»), ahora en src/lib/respaldoCompleto.js compartido por MiCuenta y Bienvenida; une sin borrar y recarga.
- Web 2.13.261 / extensión 3.0.181 (30-12-2026): (1) Lentitud: Eduardo dijo que AdmisionGo quedó «inavegable». Además de la sync de la extensión, registroCompartido.js corría cada 20 s en cada pestaña (exportarCompartido arma >1 MB en el hilo de la página y llama al conector PowerShell). Por decisión de Eduardo, las dos sincronizaciones ya no corren solas: «Actualizar aplicación» (App.jsx) primero sincroniza (sincronizarRegistro + mensaje sincronizar-ext → platform.js → st-sincronizar con forzar), luego actualiza extensión y web. iniciarSincronizacion de la extensión borra la alarma y no registra oyentes. La insignia de Version.jsx dice «Sincronizado HH:MM ✓» o «Sincroniza con «Actualizar aplicación»». (2) Tildes: arreglarCarrera (src/lib/nombres.js) se aplica en ColaWsp y Bandejas, y una copia en fondo.js textoCarrera corrige lo que llega a AdmisionGo. (3) Botón de WhatsApp del correo como el oficial: rectángulo #25D366 con radio 8 px, Helvetica bold 17 px, ícono PNG 96 px mostrado a 26 px. Comprobado visualmente en el navegador.
- Web 2.13.262 (30-12-2026): el botón de WhatsApp del correo dibujado en HTML no le gustó a Eduardo («horrible y deforme»). Ahora es una imagen hecha desde el modelo que él mandó (píldora verde con logo, «Escríbeme por WhatsApp» y flecha): public/iconos/boton-whatsapp.png (640x166, se muestra a 300 px), con alt «Escríbeme por WhatsApp». Se editó con Pillow solo el texto «Contáctanos por» → «Escríbeme por» (Segoe UI Semibold).
- Web 2.13.263 / extensión 3.0.182 (30-12-2026): (1) el correo ya no dice «Te adjunto la ficha de la carrera (imagen)» (Eduardo: error grave); solo se nombra la malla si va. (2) Todos los correos traen Saludo y Presentación activos por defecto (se pueden desmarcar). (3) La promoción (35%) parte desactivada siempre (promoGuardada lee === "1"); en «Iniciar masivo» hay un check «Incluir promoción vigente» (sel.promo → plMasivo.promo). (4) «Masivo Jeannette» reescrito como el modelo de Eduardo: «Estimado(a)», «Cuentas con una BECA APROBADA, indícame tu carrera», «¡Deja reservada hoy tu matrícula!», texto centrado (campo centrado de la plantilla) y el mensaje del botón de WhatsApp nombra el correo y la beca (wsp_cliente). Decisión de Eduardo: la beca la explica él con la beca vigente de esa semana cuando el cliente pregunte. (5) La copia local se reinicia oculta (-WindowStyle Hidden): no debe quedar la ventana azul de PowerShell.
- Web 2.13.264 (30-12-2026): Eduardo: «muchos wsp enviados y poco contacto». Postulantes tiene el filtro «Me escribieron» (agenda=escribio): clientes con alguna interacción entrante (asunto «El cliente escribió…» o entrante), vía interacciones.escribieron() en datos-local y datos-supabase. Su masivo usa el contexto escribio («hace un tiempo me escribiste consultando por X y quiero retomar tu consulta»). El panel del masivo permite «Usar el mensaje sugerido» o «Escribir mi propio mensaje» con {nombre} y {carrera}. Botones renombrados: «Escribir a estos N clientes», «▶ Enviar y tipificar a N clientes», «Ver el de otro cliente». Regla de nombres: verbo + a quién + cuántos.
- Web 2.13.265 (30-12-2026): (1) El 35% seguía marcado: SIN_CONDICIONES en Atender.jsx tenía promo: true (ya no). (2) Botón de WhatsApp: el PNG perdió la transparencia y salían esquinas negras; ahora es 600x155 sobre fondo blanco, mostrado a 300 px. (3) Correos: un bloque cuyas líneas empiezan con «> » sale como recuadro verde centrado (textoAHtml y textoAHtmlRico). (4) «Masivo Jeannette» (correo): recuadro «CUENTAS CON UNA BECA APROBADA», «¡Deja reservada hoy tu matrícula!» y al final «presiona el botón de WhatsApp»; la línea de la malla va antes del párrafo del botón. Revisado en el navegador.
- Skill del proyecto (30-12-2026): .claude/skills/revisar-antes-de-publicar/SKILL.md (también /revisar-antes-de-publicar). Antes de publicar algo visible: revisar todos los valores por defecto, armar el mensaje real con node scripts/vista-correo.mjs --plantilla "…" [--canal] [--sin-carrera] [--promo] [--malla] (deja la vista en %TEMP%\admisiongo-vista con las imágenes de public/), servirla con scripts/servir.mjs en 8765, mirarla con captura y recién ahí publicar en todos lados. Probada con «Masivo Jeannette» con y sin promoción.
- Extensión 3.0.183 (30-12-2026): la cápsula (capsula.js, bloque [data-prog] fuera de [data-cuerpo], visible minimizada) pinta admisiongoEstadoFlujo: título del proceso en mayúsculas, «N de total», barra coral, cliente y hora de término; al terminar «Terminado · …» por 60 s. recorrido.js: tituloMasivo = «Masivo · <plantilla elegida>», repasoCola «Masivo · WhatsApp pendientes» o «Masivo · <filtro>», y parte en «0 de total». Probado con una página de prueba de la cápsula (en curso, título largo, terminado).
- Web 2.13.266 (30-12-2026): el botón de WhatsApp no se veía en el Outlook de escritorio de una compañera (las otras imágenes sí): era la única imagen enlazada desde internet y Outlook la bloquea. Ahora va incrustada como el logo: imagenBotonWhatsapp() (correo.js) la lee como data URL desde la misma web/copia local y armarEml la pasa a cid; abrirEnOutlookWeb la manda como imagen en línea. Pendiente comprobar en el Outlook de escritorio con un correo nuevo.
- Web 2.13.267 (30-12-2026): (1) Correos: ya no dicen «Te adjunto la malla curricular en PDF de …» (Eduardo: si le doy toda la info no me escriben); en su lugar invitaCorreo(carrera) en mensajes.js: «¿Quieres saber más sobre X? Escríbeme y te cuento todo sobre la malla, el arancel, las becas, los plazos y el inicio de clases.». ponerLineaAdjunto() la pone antes del párrafo del botón de WhatsApp o de la firma. WhatsApp sigue con «Te adjunto la malla» (lo usa Malla pendiente). La malla PDF se sigue adjuntando. (2) Celular: paraCelular() en correo.js agrega un <style> con media query (≤620 px): tablas de 640 a 100%, márgenes de 40 a 16 px, imágenes achicadas. Antes el correo quedaba más ancho que la pantalla. Revisado con vista-correo.mjs a 375 px y en escritorio. vista-correo.mjs aplica la misma invitación con --malla.
- Web 2.13.268 (30-12-2026): Masivo de Postulantes («Masivo · Cotizados» quedaba en «0 de 14 clientes van» porque 13 ya habían sido contactados en los últimos 3 días). Nuevo check «Incluir también a los ya contactados en los últimos 3 días (N)», desmarcado por defecto; candidatos() acepta incluirRecientes. Probado: lógica con node (1 → 2 candidatos). Pantalla revisada después en la copia local.
- Web 2.13.269 (30-12-2026): si el masivo queda en 0 clientes, junto al botón aparece «No hay clientes para enviar. Se saltan: …» y el botón «Incluir a los N ya contactados» (o pide completar teléfonos). Regla: la interfaz siempre explica por qué un botón está apagado y ofrece la salida.
- Web 2.13.270 (30-12-2026): masivo de seguimiento (masivoSeguimiento.js) ya NO pide cédula/licencia/notas a Interesados, Cotizados ni Postulando (Eduardo: «muy agresivo», ya acordado). Cierre: «Si tienes dudas sobre la malla, los plazos o el inicio de clases, respóndeme por aquí y te ayudo.» + «¿Comenzamos tu proceso de matrícula? Te guío paso a paso.». Solo etapa Documentación recuerda los documentos en tono suave. Probado con node (Joselyn, Técnico en Trabajo Social).
- Web 2.13.271 (30-12-2026): Regla nueva (Eduardo: «pides datos sensibles sin incentivar»): ningún mensaje automático pide cédula/licencia/notas. Primero incentivo (asegurar hoy el cupo, matrícula 100% en línea, te acompaño; promo con plazo si está activa) y cierre «¿Comenzamos tu proceso de matrícula? Te guío paso a paso.». Los documentos se piden solo cuando el cliente dice que sí. Cambiado en: masivoSeguimiento.js (Documentación: «Estás a un paso de asegurar tu cupo…»), plantillas.js pedirDocumentos(), RespuestasCliente.jsx (FUAS, descuento, cómo matricularse), becode.js y la instrucción del Proyecto de Claude (proyectoClaude.js). Probado con node.
- Web 2.13.272 (30-12-2026): CI de 2.13.271 falló (tests esperaban «Envíame por aquí»). Tests actualizados a la regla nueva y guía de Claude (proyectoClaude.js: etapas precio/tiempo, checklist) ya no manda pedir documentos sino incentivar y cerrar; documentos solo si el cliente dijo que sí. Tests corridos aquí con un sustituto liviano de vitest (vitest local falla por binario nativo): todos ok.
- Web 2.13.273 (30-12-2026): integradas las técnicas de los plugins instalados (Sales Objection Handling de Salesgear y sales:handle-objection). (1) Proyecto de Claude: «11-biblioteca-de-objeciones.md» parte con el «Método para cualquier objeción» (qué hay detrás, una pregunta, respuesta ≤60 palabras con dato real y paso pequeño, respetar un no real; nunca discutir, culpa, escasez falsa, inventar datos) y ya no dice «cierre con documentos»; instrucciones del proyecto apuntan a ese método. (2) Respuestas para el cliente (WhatsApp): nuevas «Está caro», «Lo voy a pensar», «Mándame información», «Tengo que consultarlo», «Ya me matriculé en otra parte»; la promo sale de tramoVigente (nada inventado). Pendiente: «Web Express Atención a Clientes» y «Customer Support» no quedaron activos; si Eduardo los activa, revisar e integrar. Hay que volver a cargar los archivos del Proyecto de Claude (Mi cuenta → Proyecto de Claude) para que tome la biblioteca nueva.
- Web 2.13.274 (30-12-2026): nueva sección «Continuidad de estudios (técnico titulado)» en Admisión (src/components/ContinuidadEstudios.jsx, src/lib/continuidad.js, src/lib/continuidadPdf.js). Regla informada por Admisión/Rectoría: técnico titulado afín entra al plan P/C, parte en tercer año y la carrera queda en 2 años; si se tituló hace 5 años o más acredita 1 año de experiencia en el área con contrato o liquidaciones + certificado de AFP (sin certificado de jefatura). Se pega el texto del certificado y se llenan nombre, RUT, carrera técnica, institución y fecha; se marcan documentos recibidos; sale la respuesta al cliente (correo con formato o WhatsApp) y la solicitud interna con el formato del correo tipo de Jorge Pablo Pérez (correo con formato y PDF A4 con logo oficial). Probado en vista previa con el certificado de un caso real (sin guardar datos en el repo): datos leídos bien, PDF y correo revisados con captura. Tests: tests/continuidad.test.js. Pendiente: confirmar con Admisión si el plazo es «más de 5 años» exacto (hoy se pide desde 5 años cumplidos).
- Web 2.13.275 (30-12-2026): el panel de continuidad pasa a ser «Trámite de matrícula» (vía regular o continuidad) y también aparece en la ficha del postulante (src/lib/tramite.js, src/lib/carpetas.js). Botón «Copiar con instrucciones para ChatGPT o Claude» (prompt con el formato Etiqueta: valor que AdmisionGo lee de vuelta). Guarda en la ficha (la crea o usa la existente por RUT/correo/teléfono; etapa Documentación) los datos, documentos recibidos, solicitud elevada, aprobación y registro CRM; avance visible por pasos. Carpeta del cliente «RUT - Nombre» en una carpeta base elegida una vez (File System Access, Edge/Chrome), guarda ahí el PDF de la solicitud. WhatsApp con lo que falta y WhatsApp «ya comenzamos tu trámite» cuando está todo (se preparan, el ejecutivo envía). «Registrar en CRM» = crm-finalizar con estado En Proceso + nota del trámite. Guía lateral: nueva sección 4.1 «Continuidad paso a paso» (docs/guia… y scripts/guia-estudio.cjs); ojo: la ficha oficial de algunas P/C dice 3 años de experiencia, Admisión indicó 1 año (30-12-2026), la guía lo advierte. Probado en vista previa con cliente de prueba (Camila Rojas): llenado por respuesta de IA, guardado en ficha, mensajes. No probado aún: carpeta (el navegador integrado no tiene showDirectoryPicker) y CRM real. Tests: tests/tramite.test.js.
- Web 2.13.276 / extensión 3.0.184 (30-12-2026): «Solo adjuntos» nunca por defecto. Causa: tras un lead de «malla pendiente» (adjunto=malla) la casilla quedaba marcada para los leads siguientes, porque solo se reiniciaba al cambiar tipo/canal/carrera. Ahora se reinicia con cada cliente y plantilla; malla pendiente usa su propia marca (mallaPendiente) y la extensión solo pasa adjunto=malla si el ítem viene de origen «malla». Ficha y malla marcadas por defecto y cada plantilla recuerda su configuración (src/lib/configPlantilla.js): al cambiar ficha o malla se guarda sola («Preferencia guardada») y pregunta «¿Desea guardar esta configuración para esta plantilla de mensaje en todos los navegadores?»; la confirmada viaja en el registro compartido (une por fecha). Se usa la de este navegador si es más nueva que la confirmada. Ya no se usan las preferencias globales viejas de ficha/malla. Tests: tests/config-plantilla.test.js (el primer push falló en CI porque Vitest corre en Node sin localStorage: el test trae su propio localStorage en memoria). Pendiente: revisar en la web publicada.
- Web 2.13.277 (30-12-2026): la nota del CRM del trámite de continuidad dice «en trámite (reuniendo documentos)» hasta que se marca la solicitud como elevada (antes decía «elevada» siempre).
- Web 2.13.278 (30-12-2026): en el catálogo real las P/C se llaman «… – Plan Continuidad de Estudios»: los mensajes al cliente ahora dicen solo «Ingeniería en Logística» (sinPlan en lib/continuidad.js), y la promo detecta la carrera igual. Visto al preparar el caso real de continuidad en la web publicada.
- Extensión 3.0.185 (30-12-2026): visto en el caso real de continuidad: el WhatsApp salía en un solo bloque. Causa: WhatsApp convierte «> » en cita y quita el «>», la comparación del pegado fallaba, caía al respaldo con insertLineBreak y ese perdía los saltos. Ahora comparableText ignora «>» al inicio de línea y el respaldo vuelve a pegar con todo seleccionado antes de usar insertLineBreak. El mensaje de ese caso se dejó preparado a mano con los saltos correctos (sin enviar).
- Extensión 3.0.186 (30-12-2026): (1) Eduardo: «WhatsApp pendientes» enviaba cotizaciones y plantillas que no eligió. Causa: cada cliente de la cola guarda la plantilla/tipo (cotización)/texto con que se encoló y el repaso los usaba sin preguntar. Ahora el diálogo de la cápsula exige elegir la plantilla (sin opción por defecto, promoción desmarcada) y esa elección reemplaza todo lo que traía el cliente. También pregunta con «Enviar» de un solo cliente en Actividad. No pregunta: masivo de seguimiento y malla pendiente de AdmisionGo (ya traen plantilla elegida) y el texto editado en el celular. Ojo: «Enviar pendientes» desde el celular ahora deja el diálogo abierto en el PC esperando la elección. (2) cambiarEstadoCrm: si «En Proceso» abre «Agendar próxima llamada», espera hasta 5 min a que el ejecutivo confirme (antes devolvía error y AdmisionGo no marcaba el paso CRM). Caso real Daniela (continuidad): registrada En Proceso con nota del trámite y seguimiento por WhatsApp el 31-12 14:00; correo y WhatsApp los envió Eduardo.
  - Probado de verdad en el CRM (Edge, 3.0.186 activa): el diálogo muestra «Plantilla del mensaje · obligatorio», 23 plantillas WhatsApp (Troncal/Remarketing), promoción desmarcada, «Comenzar» apagado hasta elegir; al elegir muestra el ejemplo. Se cerró con Cancelar: la cola sigue con 30, nada enviado. No probado: un envío real con la plantilla elegida.
- Web 2.13.279 / Extensión 3.0.187 (30-12-2026): Eduardo pidió lectura ultra profunda de bandejas a las 07:00 y 21:00 todos los días. fondo.js: alarma 'st-bandejas-programada' cada minuto; ventanas 07–11:59 y 21–23:59; una vez por turno (admisiongoBandejaProgramada.hecha = 'AAAA-MM-DD manana|noche'); espera sin masivo, sin envío auto y 3 min sin actividad en el log; con Edge y Chrome, la hace el que tiene el CRM abierto (si ninguno, Edge). Pide admisiongoBandejaPedido modo 'todo' y abre la bandeja Outbound (bandejas.js hace el resto y cierra la pestaña). Bandejas.jsx lo explica. Requiere PC y navegador abiertos. No probado aún: la primera corrida real (21:00 de hoy).
- Web 2.13.280 / Extensión 3.0.188 (30-12-2026): (1) Eduardo: «no se ve el botón de WhatsApp» en la vista previa del correo. Causa: la vista cargaba la imagen desde la web publicada y su Chrome no la mostró; ahora va incrustada (imagenBotonWhatsapp), igual que en el correo real. (2) App móvil, pestaña Hoy rehecha: tarjeta «Masivos» arriba con Masivo del CRM, WhatsApp pendientes y Seguimiento por etapa (src/movil/Masivos.jsx). En todos la plantilla es obligatoria (sin «la recordada»), con vista previa y promoción desmarcada; pausar/seguir/detener en la misma tarjeta. Extensión: celular.js pasa plantilla/promo/teléfonos/alto en «cola-enviar» (sin plantilla devuelve error) y nueva orden «masivo-seguimiento»; recorrido.js repasoCola usa la plantilla del celular sin diálogo; limpiarRemota acepta promo.
  - Probado de verdad: la app móvil compilada con esbuild y datos ficticios (375 px): plantilla obligatoria (23 WhatsApp), botón bloqueado hasta elegir, vista previa, alto 21:00 y la orden sale con plantilla, promo:false y alto. Seguimiento por etapa cuenta bien y el mensaje cierra con matrícula. Masivo del CRM: «Elige la plantilla para iniciar» bloqueado. Pendiente: probar un envío real desde el celular y ver la vista previa del correo en el Chrome de Eduardo.
- Web 2.13.281 (30-12-2026): Eduardo: «la app debe tener la versión a la vista, para saber si está al día». App móvil: cabecera con «App X ✓ al día» o, si hay una más nueva publicada (../version-web.json), botón coral «llegó la Y: tocar para actualizar» (borra la caché del service worker y recarga). También «Extensión PC X ✓» o «llega la Y» contra ext/version.json. Revisa cada 10 min.
  - Probado de verdad: vista celular compilada con esbuild y versiones simuladas: muestra el aviso coral con una versión nueva y «✓ al día» cuando coincide.
- Extensión 3.0.189 (30-12-2026): Eduardo: «la app del celular solo debe darle la orden al navegador del trabajo; como no dejé la pestaña abierta no funciona». celular.js: asegurarCrm() abre https://www.crmstol.com/remarketing (pestaña en segundo plano, o ventana nueva si no hay ninguna) o recarga la pestaña dormida, espera la carga + 6 s; lo usan alCrm (todas las órdenes al CRM) y «responder». El barrido de WhatsApp abre WhatsApp Web si falta y espera st-ping + 15 s. Los envíos de WhatsApp ya abrían su pestaña (fondo.js). Límite real: si el navegador del PC está cerrado, nada puede cumplir la orden.
  - Probado: compila (esbuild bundle de fondo.js). Pendiente: probar de verdad con el CRM cerrado y una orden desde el celular.
- Web 2.13.282 / Extensión 3.0.190 (30-12-2026): Eduardo: «se cambian los mensajes que selecciono; se cambia solo a Comenzar matrícula», «toda selección será manual para los masivos y se acaban las sugeridas», «solo habrá un botón para guardar configuraciones», «la exportación de preferencias entre navegadores es un fiasco y pone lentos los navegadores» y «las actualizaciones se pusieron tontas». (1) Atender: la plantilla elegida a mano se recuerda por pestaña y tipo (st-admision-plantilla-elegida); plantillaPara(…, elegida) la usa antes que la propia/favorita/primera. (2) Un solo botón «💾 Guardar configuración» (ficha y malla de la plantilla + medios del masivo); marcar ficha/malla ya no guarda solo y se quitó «¿guardar en todos los navegadores?». (3) recorrido.js «Iniciar masivo»: plantillas parten vacías («Elige una plantilla…»), sin «la última que usaste» ni «guardada»; Comenzar avisa si falta. (4) «Actualizar aplicación» sin el paso «Sincronizando navegadores…» y sin la etiqueta de sincronía en la cabecera. (5) fondo.js: el botón ya no abre la pestaña actualizar.html (preguntaba por Windows Script Host y se abría dos veces): activa si ya está en disco o responde «llega sola»; el ayudante manual no se abre dos veces en 3 min.
  - Probado de verdad (compilación local con esbuild, cliente de prueba): Dudas pendientes se mantiene al ir WhatsApp→Correo→WhatsApp y con un cliente nuevo llegado del CRM en remarketing; marcar Malla no guarda, el botón sí; tests flujo-mensajes 7/7.
- Web 2.13.283 / Extensión 3.0.191 (30-12-2026): Eduardo: «si en Enviar ya guardé una configuración, aquí no debería pedir nada, solo decir cuál se va a considerar» y «en AdmisionGo debería haber un botón Lanzar un masivo con esta configuración». (1) «💾 Guardar configuración» ahora guarda también la plantilla de esa pestaña (plantillaWsp/plantillaCorreo) y la promoción en admisiongoRecorridoConfig. (2) recorrido.js confirmarGuardada(): «Iniciar masivo» muestra un resumen de solo lectura (envíos, plantillas, promoción, tipificar) y solo el alto; bloquea con aviso si falta plantilla. preguntarGestiones queda sin uso. (3) «▶ Lanzar masivo» en Atender: guarda, confirma y manda st-recorrido accion lanzar → fondo.js → ejecutarOrden masivo-iniciar (abre el CRM si falta).
  - Probado: compilación local muestra los dos botones; sintaxis de extensión ok. Pendiente probar en el CRM real.
- Web 2.13.284 / Extensión 3.0.192 (30-12-2026): Eduardo: «¿por qué dejó de avisar cuando hace pausas para evitar bloqueos?». Causa real (log de Chrome 16:56): la configuración guardada traía wspCola (preset «Oficina» del diálogo antiguo): el masivo deja el WhatsApp Web en cola, no lo envía y por eso no hay pausas ni reloj. Ahora en Atender hay un check «Masivo: WhatsApp Web en cola» (se guarda con Guardar configuración) y el resumen del CRM lo dice claro. Visto también en el log: WhatsApp del CRM «Ya no se pueden enviar más plantillas» y tipificar no logró cambiar el estado a Contactado (popup «Agendar próxima llamada» no apareció).
- Extensión 3.0.193 (30-12-2026): Eduardo: «quiero unificar la cápsula, que se mantenga consistente siempre independiente de que cambie de pestaña; en un masivo debe ser la misma». capsula.js: un solo lugar guardado (clave «todas») y lugar fijo único (abajo a la izquierda); sin minimizado por sección. Bloque común de masivo (data-masivo) leído de admisiongoEstadoFlujo + admisiongoEspera: reloj de la pausa, Pausar/Seguir (admisiongoPausaPedida), Siguiente (admisiongoSiguientePedido), Detener (admisiongoDetenerTodo); con data-enmasivo se ocultan los botones de página salvo Tipificar, Ir a y data-siempre (Confirmar en CRM). recorrido.js: pantallaEspera ya no dibuja el reloj flotante del CRM, publica admisiongoEspera una vez por espera; escucha Pausa/Siguiente pedidos. Outlook carga capsula.js y owa.js avisa por la cápsula.
  - Probado: página de prueba con chrome simulado (CRM, WhatsApp, AdmisionGo): mismo lugar y mismo bloque, reloj 5:48 de la pausa larga, Pausar → pide pausa y cambia a Seguir. Pendiente: verlo en un masivo real y en Outlook real.
- Web 2.13.285 (30-12-2026): Eduardo: ficha estilo «Región» con la modelo muy tapada (Ingeniería en Administración de Empresas, título en 3 líneas). fichaEstilos.js R: título máx. 100 px (antes 120), parte en y=176, foto a 44 px del título, alto mínimo de foto 520 y corte diagonal 96 (antes 150). Probado en compilación local: cara completa y centrada.
- Web 2.13.286 (30-12-2026): Eduardo: «¿cómo dejo desde ese lanzador el WSP pendiente o deselecciono WSP Web?» (pantalla del flujo, auto=1, donde se ocultan checks y Guardar a propósito). Nuevo botón «⚙ Configuración del masivo» en esa pantalla: abre #/atender normal con los checks de medios, «Masivo: WhatsApp Web en cola», Guardar y Lanzar. Probado en compilación local: con auto=1 aparece y al tocarlo quedan los 5 controles.
- Extensión 3.0.194 (30-12-2026): Eduardo: «ese botón de configuración es inútil, no deja configurar nada, solo muestra un texto tremendo». «⚙ Configurar masivo» (recorrido.js) ahora manda st-ir destino admisiongo con ruta /atender; fondo.js cambia solo el # de la pestaña de AdmisionGo (sin recargar) o la abre. Con un masivo corriendo avisa que primero se detenga. Pendiente: probar en el CRM real.
- Web 2.13.287 (30-12-2026): Eduardo compartió el chat de una compañera que vende mucho («analiza e incorpora todo eso, en la guía y en los botones»). Guía 8.1 (secundaria): orden de la conversación (saludo con Admisión 2027 y beneficios por tiempo limitado → confirma carrera → modalidad con «¿Te acomoda?» → organización bimestral y clases en vivo semanas 2 y 5 grabadas → aula y acompañamiento con SOFIA 24/7 y Mesa de Ayuda → permiso para valores → urgencia → documentos → datos para el perfil → credenciales → paso a paso firma y pago en el Autoservicio → bienvenida), lo que le resultó y la objeción «matrícula gratis en redes» (era presencial/Universidad). Respuestas para el cliente: nuevos «Cómo es estudiar online», «Matrícula gratis en redes», «Datos para matricular», «Paso a paso firma y pago» (ID/NIP en blanco) y «Matrícula lista (bienvenida)»; «Cómo matricularse» explica el proceso real. Sin emojis, sin valores ni porcentajes del chat y sin datos del cliente (la copia extraída del chat se borró de la scratchpad). Probado: compilación local muestra los 5 botones; test guiaCliente 2/2.
- Extensión 3.0.195 (30-12-2026): Eduardo: «siempre sale Reconectar el celular, aunque le pongo reconectar nunca sale conectado». Causa real (storage de Chrome): admisiongoCelular tenía conectado: true, error vacío y última sincronización 17:47 de hoy, pero reconectar: true desde un fallo silencioso del 29-12 11:35 que nunca se apagaba. celular.js apaga reconectar en cada sincronización exitosa; popup.js muestra «Celular ✓ HH:MM» si sincronizó en los últimos 30 min, si no «Reconectar» con el motivo en el título.
- Web 2.13.288 (30-12-2026): Eduardo: «¿por qué quitaste el check de WhatsApp Web y Correo para el masivo? antes esos tenían un check». En la pantalla que abre el CRM / el flujo del masivo (auto=1) las pestañas WhatsApp Web y Correo eran solo pestañas. Ahora cada una tiene su check que mete o saca ese medio de la configuración del masivo (gWeb/gCorreo, guardada al tiro en la extensión; vale para el próximo «Iniciar masivo»). No deja quitar el último medio. La pantalla normal de Enviar ya tenía su check. Probado en copia local con extensión simulada: desmarcar Correo guarda gCorreo:false, volver a marcar lo repone, aviso al intentar dejar ninguno.
- Web 2.13.289 / Extensión 3.0.196 (30-12-2026): Eduardo: «la app de celular no sirve para nada… la idea es que sea solo un controlador de la extensión para lanzar masivos, conectado solo al Chrome; si selecciono el mensaje Jeannette debería ofrecerme y mostrarme su configuración» y «así puedo hacer partir los WhatsApp pendientes desde casa». Causa real (registros de Chrome y Edge): los dos navegadores estaban conectados al celular, ejecutaban las mismas órdenes (detener/seguir/barrido dos veces) y se pisaban el resumen. Extensión: dueño único en admisiongo-movil-pc.json (Drive privado); sin dueño, Chrome lo toma solo; Edge espera y su botón dice «📱 Celular en Chrome» (presionarlo lo cambia); al cambiar de dueño las órdenes viejas no se repiten; error al leer órdenes queda en el registro (antes se escondía). Web: «💾 Guardar configuración» deja además la configuración de ese mensaje (presets por nombre: medios, en cola, promoción, plantillas WhatsApp/correo, ficha y malla). Celular: «Masivo del CRM» muestra «Mensajes guardados en el PC»; al elegir uno muestra su configuración y el botón «▶ Lanzar «X» tal cual»; «WhatsApp pendientes» también ofrece los mensajes guardados (plantilla + promoción). Probado: vista local del celular con un preset de ejemplo (Masivo Jeannette) muestra la configuración y el botón; compilación OK. Pendiente probar de verdad: que Chrome quede como dueño y Edge diga «Celular en Chrome»; Eduardo debe presionar una vez «💾 Guardar configuración» en cada mensaje para que aparezca en el celular.
- Web 2.13.290 / Extensión 3.0.197 (30-12-2026): Eduardo: «la interfaz de la app móvil sigue siendo la misma, incluso tiene activos botones como pausar siendo que no hay nada activo». Celular: Pausar/Seguir/Detener solo aparecen con un masivo o pendientes trabajando (Pausar si corre, Seguir si está pausado); si no, «Pausar y detener aparecen cuando parte un masivo». Hoy › Masivos muestra arriba «Lanzar un mensaje guardado» (un botón por mensaje con sus medios y promoción) que abre su configuración ya elegida con «▶ Lanzar «X» tal cual». Texto actualizado: lo envía el Chrome de la oficina. Extensión: el resumen trae activo (masivo, pendientes o flujo en curso). Probado en vista local del celular: sin masivo no aparece Pausar; el botón del mensaje abre su configuración y el botón de lanzar.
- Web 2.13.291 (30-12-2026): Eduardo: «hay botones ocultos» (captura: la fila de + WhatsApp del CRM, Masivo en cola, Guardar configuración y Lanzar masivo dejaba cortado «Enviar por WhatsApp» a la derecha). Causa: .at-envio .at-acciones tenía flex: 0 0 auto y no se achicaba. Ahora ocupa el ancho y baja a otra línea. Probado en copia local a 1366 px: ningún botón queda fuera de su recuadro.
- Web 2.13.292 (30-12-2026): Eduardo: «horrible… agranda esos 2 botones chicos que no se entienden y ponles nombres intuitivos» y «usa las herramientas de diseño web». Barra inferior de Enviar en dos filas: arriba una banda clara con lo del masivo (+ WhatsApp del CRM, Masivo: WhatsApp Web en cola, Guardar configuración, Lanzar masivo); abajo lo de este cliente: «Copiar:» Con formato · Como imagen · Texto simple (antes 🖼 y 📝 sin nombre) y el envío grande a la derecha (Abrir en Outlook / Enviar por WhatsApp). Probado en copia local a 1366 px en Correo y WhatsApp: cada fila cabe en una línea.
- Web 2.13.293 / Extensión 3.0.198 (30-12-2026): Eduardo: «luego de que se elige la plantilla ese cuadro de diálogo no se sale y molesta; no quiero que jamás la plantilla se escoja desde ahí, sino que derive directamente a la pestaña Enviar con el botón de volver». El cuadro «WhatsApp pendientes» del CRM ya no tiene selector: muestra la plantilla de WhatsApp y la promoción guardadas (admisiongoRecorridoConfig.plantillaWsp/promo) con su ejemplo, y «Cambiar en AdmisionGo › Enviar» cierra el cuadro y abre /atender?desde=crm. Sin plantilla guardada, Comenzar queda desactivado y lo explica. Enviar con desde=crm muestra «← Volver al CRM» (mensaje ir-crm → st-ir crm). También «⚙ Configurar masivo» e «Ir a AdmisionGo» del resumen usan desde=crm. Barra inferior: los 🖼/📝 que Eduardo vio eran de la versión anterior; desde 2.13.292 son «Como imagen» y «Texto simple». Probado: compilación de recorrido.js/platform.js; en copia local el botón Volver al CRM aparece y manda ir-crm. No probado en el CRM real: el cuadro de pendientes.
- Web 2.13.294 / Extensión 3.0.199 (30-12-2026): Eduardo: «mandé varios sin saludo; jamás debías quitar la presentación o el saludo de manera predeterminada» y «aparecen varios WhatsApp pendientes y sí les había enviado» y «el botón de cotizador debería estar bajo la lista». (1) Saludo y presentación parten SIEMPRE marcados: se eliminaron las tres reglas que los quitaban (contacto < 24 h, plantillas de cotización/beca, y lo desmarcado guardado 24 h por cliente en localStorage). El check vale solo para ese envío. (2) saludos.js reconoce «Estimada/Estimado/Querida/Querido» como saludo: antes «Estimada Camila:» no tenía check Saludo y la presentación quedaba arriba del saludo. (3) Cola WhatsApp: anotarEnvioExt (fondo.js) saca al cliente de admisiongoColaWsp en cada WhatsApp enviado; repasoCola limpia los que tienen envío posterior a su entrada; encolarWsp no encola a quien tuvo WhatsApp en 24 h. (4) Cotizador: botón ancho bajo la lista de Remarketing (sale de la barra de pestañas). Probado en copia local a 1366 px: Saludo y Presentación marcados en WhatsApp y Correo, Estimada → presentación debajo, Cotizador abajo. Log real: la cola estaba vacía en Edge y Chrome al revisar, no pude ver los casos.
- Web 2.13.295 (30-12-2026): una clienta respondió el correo «Masivo Jeannette» preguntando «¿cuál es la beca que usted me dice?» (le llegó sin el 35%: promoción desmarcada). Eduardo pidió dejar listo el botón para responder ese tipo de clientes por WhatsApp y correo, sin que Claude responda. (1) Plantillas «Respuesta: ¿cuál es la beca?» (WhatsApp y correo, remarketing, orden 0.5, noPorDefecto) con {{oferta_campana_beca}}: detalleBeca() en propuesta.js arma el % en arancel, el arancel final si hay valor y el plazo firmado y pagado, desde la campaña vigente aunque la casilla de promoción esté desmarcada. Sin campaña dice que se confirma el porcentaje. (2) Guía › Respuestas: chip «¿Cuál es la beca?» y botón nuevo «Copiar para correo» (sin asteriscos) en todas las respuestas. (3) El correo decía «Estimado Cinthia»: el nombre no estaba en la lista y «Estimado(a)» quedaba «Estimado» al pasar a masculino. Ahora sin género conocido saluda «Hola»; se agregaron cinthia/cynthia/cintia/cyntia/synthia como femeninos. Probado: vista-correo (WhatsApp con y sin carrera, correo con captura) y en Enviar con «Cinthia Prueba» (Estimada, plantilla en la lista, Guía con el chip). No se respondió a la clienta (lo hace Eduardo).
- Web 2.13.296 (30-12-2026): Eduardo: «luego de copiar el correo con formato y responderle, ¿puedo presionar un botón para que tipifique en CRM y pegue la gestión?». Ya existía («✓ Ya lo envié · tipificar», aparece tras Copiar Con formato / Como imagen / Texto simple: manda correo-enviado → st-enviado correo → el CRM pasa al frente y st-ofrecer-tipificar con el texto como nota). Se renombró a «✓ Ya lo respondí · tipificar en CRM», en coral y grande junto al envío, y el aviso de copiado lo nombra. No probado en el CRM real.
- Web 2.13.297 (30-12-2026): 2.13.295 y 2.13.296 no llegaron a Pages: build-extension --pages falló («dist-ext/extension/lib/mensajes.js -> ./campana.js»; la extensión copia mensajes.js sin campana.js). mensajes.js ya no importa campana.js: Enviar y vista-correo pasan condiciones.campanaBeca. Probado: build-extension --pages local OK y vista-correo OK. Regla: no importar en src/lib/mensajes.js archivos que la extensión no copia.
- Web 2.13.298 (31-12-2026): Eduardo: «esos botones de wsp deberían abrirme la ventana de wsp en el navegador, así puedo ver la plática». En la ficha del postulante (Historial), la etiqueta WhatsApp ahora es el botón «Ver chat»: llama a verConversacionWsp (soloAbrir), abre la conversación en la pestaña existente de WhatsApp Web y no escribe nada. Sin teléfono válido queda la etiqueta normal. Probado: vista previa compilada con cliente de prueba (Camila Rojas): el botón aparece en las gestiones de WhatsApp y el correo sigue igual. No probado: el clic real con la extensión. También: el cuadro flotante «+ … ↑» que vio Eduardo en la ficha no es de AdmisionGo (no hay elementos flotantes en la página): es de Chrome u otra extensión. El buscador de clientes de Enviar existe en la barra de arriba (probado con «camla ayala»).
- Web 2.13.299 / Extensión 3.0.200 (31-12-2026): Eduardo: «en el historial de Postulantes, en el espacio vacío de la derecha, debería ofrecer ver en los medios originales la conversación o registro». Panel «Ver en el medio original» junto al historial de gestiones (MediosOriginales en Postulantes.jsx): «Ver chat en WhatsApp Web» (verConversacionWsp, solo abrir), «Ver ficha en el CRM» (crm-buscar con origen remarketing → platform.js trae el CRM al frente; recorrido.js verLeadPedido busca por teléfono/correo con buscarEnCrm y abre el lead; no actúa con masivo corriendo) y «Ver correos en Outlook web» (outlook-buscar → fondo st-owa-buscar → owa.js escribe el correo en #topSearchInput y busca). Cada botón dice por qué está desactivado (sin extensión, sin teléfono o sin correo). Probado: compilación; vista previa con cliente de prueba (panel a la derecha, botones con teléfono y correo); la búsqueda en Outlook web con el mismo método funcionó en el navegador integrado. No probado: el clic real con la extensión en el CRM y en Outlook.
- Web 2.13.300 / Extensión 3.0.201 (31-12-2026): Eduardo: «¿cómo priorizo responder a los que me respondieron?» → lista «Por responder» arriba en Inicio (src/components/PorResponder.jsx). Junta: (1) admisiongoRespuestasWsp (vigía de whatsapp.js: chats de números sin guardar con último mensaje del cliente); (2) admisiongoRespuestasCrm (revisión del CRM: escribió y respondido=false); (3) admisiongoCrmNuevos (nuevo: recorrido.js anota cada 90 s los leads de la tabla Remarketing con «💬 Nuevo mensaje», sin masivo corriendo); (4) admisiongoCorreosPorResponder (nuevo: owa.js lee cada 60 s la bandeja de entrada: remitentes externos sin «Respondido»; se muestran solo «Re:» o correos de postulantes registrados). platform.js publica todo con «por-responder» (pedir con por-responder-pedir). Agrupa por cliente (teléfono/correo de Postulantes), excluye No contactar, sale si AdmisionGo registró un envío posterior o si se marca «Listo» (vuelve si escribe de nuevo; localStorage admisiongoPrListo). Orden: el que espera más primero; más de 4 h en coral. Botones: chip de canal abre el medio (WhatsApp Web / CRM / Outlook), Responder abre Enviar con el cliente. Probado: lectura de Outlook con el mismo código en el navegador integrado (7 respuestas, 2 sin «Respondido»: del 29-12); vista previa de Inicio con datos de prueba (orden, agrupación, correo ya respondido excluido). No probado: con la extensión real en el PC. Se actualiza mientras Chrome tenga abiertos WhatsApp Web, el CRM y Outlook web.
- Web 2.13.301 / Extensión 3.0.202 (31-12-2026): Eduardo vio en «Por responder» 24 chats, varios con el último mensaje SUYO (presentación «Soy Eduardo Pérez, de Santo Tomás», «Malla ….pdf»). Causa: leerChatsPendientes (whatsapp.js) solo miraba data-icon de checks; ahora también aria-label Leído/Entregado/Enviado. En la web (PorResponder.jsx) se descartan además textos con la presentación o malla/ficha .pdf, y chats con envío registrado en admisiongoEnviosExt después de verlos (platform.js publica envios). Reporte «la página se recarga a cada rato»: vigilado 8 min en Inicio (localhost:5174) sin recarga; no hay recarga automática en Inicio; las recargas conocidas: botón Actualizar aplicación, Atender si version-web.json cambia, y la pestaña del CRM cuando se activa una versión nueva de la extensión. Pendiente: que Eduardo diga en qué página pasa.
- Web 2.13.302 (31-12-2026): Eduardo: «quita de todos lados esa cápsula en los correos que dice Responde este correo y te asesoro». Quitada de src/lib/correo.js en los tres estilos (clásico coral, tarjeta verde y el recuadro del boletín «Responde este correo y te ayudo a avanzar…»). Revisado con scripts/vista-correo.mjs (Seguimiento, Outlook): queda texto, botón Escríbeme por WhatsApp y firma.
- Web 2.13.303 / Extensión 3.0.203 (31-12-2026): «Responder con IA», parte 1 del plan de Eduardo (atención inteligente de WhatsApp Web, gratis para el equipo y Claude pagado como alternativa). src/lib/respuestaIA.js: detecta la intención del último mensaje del cliente (baja, no interesa, beca, valores, financiamiento, requisitos, matrícula, modalidad, malla, consulta, sin respuesta) y elige una plantilla EXISTENTE de WhatsApp (nunca inventa; sin valores oficiales responde con la beca; pregunta no cubierta deja [respuesta] y lo avisa); quita saludo y presentación si hubo mensaje nuestro en las últimas 24 h; una sola pregunta de cierre. Con clave de la API en Mi cuenta (ClaudeAPI.jsx, localStorage st-claude-api, Haiku por defecto, solo 16 mensajes para cuidar tokens) Claude redacta con las reglas y la respuesta de plantilla como fuente de datos; si falla vuelve a la plantilla. Flujo: whatsapp.js botón flotante (encima de la caja del chat, con selector de tipo) → fondo st-ia-pedir → platform st-ia-pedido → página PuenteIA.jsx (historialParaClaude + armarRespuesta) → texto escrito en la caja; NO envía; st-enviado preparado + vigilarEnvio para tipificar al enviar; baja → st-no-contactar. Probado: motor con conversaciones de prueba (node) y PuenteIA en la vista previa con Camila Rojas de prueba (beca y requisitos). No probado: botón en WhatsApp Web real. Pendiente del plan: recorrido programado de respuestas, app del celular nueva, tarjeta PNG + historial de flujos, carpeta .md para otras IA.
- Extensión 3.0.204 (31-12-2026): Eduardo (captura de Fernanda Yáñez, lead ya Contactado): la tipificación quedaba en «cambia tú el estado a Contactado; yo completo el popup» esperando 5 min. crm.js tipificar(): si el CRM no abre «Agendar próxima llamada», deja la gestión en «Notas» del lead (agregarNotaPanel), marca admisiongoUltimoEnvio.hecho, anota en AdmisionGo y termina. Sin agendamiento de próximo contacto en ese caso (el CRM solo lo pide al cambiar de estado). No probado aún en el CRM real.
- Web 2.13.304 / Extensión 3.0.205 (31-12-2026): parte 2 del plan, «Atención inteligente WhatsApp». whatsapp.js recorridoRespuestas(): recorre chats de números sin guardar (hasta 30 días), abre cada uno, salta los que tienen texto escrito; si el último mensaje es del cliente → responderConIA (automática); si es nuestro y pasaron N días (sinRespuestaDias, 2 por defecto) → seguimiento (respondió alguna vez) o «Retomar contacto» (nunca). NUNCA envía: el texto queda como borrador del chat. Ritmo 4–9 s, máximo configurable, se detiene si hay envío/masivo o uso humano en el último minuto. Guarda admisiongoRecorridoResp (estado, conteos, items con clasificación) y suma a admisiongoHistorialFlujos. celular.js: admisiongoRespAuto {activo, desde, hasta, cadaMin≥60, max, sinRespuestaDias} con la alarma st-ordenes; órdenes del celular respuestas / respuestas-detener / respuestas-auto; el estado viaja al celular (respAuto, recorridoResp, historialFlujos). platform.js relay «respuestas». Inicio: AtencionInteligente.jsx (Recorrer ahora / Detener / programación / detalle). Botón flotante rediseñado (colores WhatsApp, 14 px blanco, arriba bajo el encabezado del chat, arrastrable con posición en admisiongoPosIA). Probado: panel de Inicio en vista previa con datos simulados; diseño del botón en una página de prueba. No probado: recorrido real en WhatsApp Web. Pendiente: app del celular nueva, tarjeta PNG + historial de flujos en la web, carpeta .md.
- Web 2.13.305 (31-12-2026): «se recarga sola y me hace perder lo que estoy haciendo» (Postulantes). Causa real: App.jsx tenía <main key={rev}> y cada aviso st-datos-externos (registros que llegan de la extensión, p. ej. «16 WhatsApp del CRM anotados») rearmaba la página entera en Inicio y Postulantes. Ahora se emite st-refrescar y Postulantes/Inicio vuelven a leer sus datos sin perder filtros, selecciones ni lo abierto. El CI de main 2.13.304 falló solo en «Initialize containers» (job db, infraestructura de GitHub); test pasó.
- Web 2.13.306 / Ext 3.0.206 (31-12-2026): whatsapp.js vigía de respuestas (cada 1,5 s compara la firma del último mensaje saliente del chat abierto; solo chats de números; no cuenta masivos ni el recorrido; ignora cambios de chat) → st-wsp-respondido. fondo.js: anotarEnvioExt + admisiongoRegistroExterno (historial al tiro), admisiongoTipifHora agrupa por cliente y la alarma st-tipif-hora tipifica una vez pasada 1 h desde el primer mensaje (ejecutarOrden tipificar-crm, nota con todos los mensajes de esa hora; reintenta si hay masivo), admisiongoAtendidos (hoy) → «Atendidos hoy» en Por responder con el último en neón; AdmisionGo pasa al frente en Inicio salvo que esté en #/atender. Se quitó el vigilarEnvio del botón IA (se cortaba al tiro porque ordenActual no era su id). Pizarra blanca editable en la cápsula IA (responderConIA soloTexto). Probado: pizarra y neón en vista previa. No probado: detección real en WhatsApp Web ni la tipificación horaria real.
- Ext 3.0.207 (31-12-2026): el vigía de respuestas usaba enEnvio(), que da verdadero mientras hay un ordenActual abierto (abrir el chat desde AdmisionGo usa el mismo flujo y queda «en curso»), así que ignoró el envío real de Eduardo a +56927138861 (log: sin «respuesta enviada»). Ahora solo ignora masivos (admisiongoRecorriendo/EnvioAuto) y el texto preparado por «Enviar información» (solicitudTexto del ordenActual). No probado aún en WhatsApp real.
- Web 2.13.307 (31-12-2026): Enviar → «+ Otro número» junto a Teléfono abre la fila «Otro número» (telefono2) con «Usar como principal» (intercambia) y «Quitar»; botón «Guardar datos» guarda nombre, teléfonos, correo, RUT, trato y carrera en el registro local sin enviar (postulante nuevo queda en etapa nuevo). telefono2 se guarda también al registrar un envío; buscarDuplicado, el buscador de Enviar y Postulantes buscan también por telefono2; en Supabase se omite la columna si está vacía. Probado: diseño en vista previa. No probado: guardar con un cliente real.
- Web 2.13.308 / Ext 3.0.208 (31-12-2026): log 11:45 «No pude escribir el texto en la ficha» ×3 con Fernanda (+56934061985): captionBox() tomaba la textarea de la pizarra IA (#admisiongo-ia-flotante). Ahora captionBox la excluye y la cápsula se oculta mientras hay ordenActual en curso. Enviar: con telefono2 válido y el envío listo aparece «Preparar también para <otro número>» (enviarWsp(turno, numero)). La recarga de Atender por versión solo ocurre con auto=1 (masivo), no en atención manual.
- Web 2.13.309 (31-12-2026): número alternativo en la misma columna de Teléfono (borde verde, «+ Agregar otro número», «Hacer principal», «Quitar»); se limpia a +569XXXXXXXX al escribir o pegar (telLimpio, también al cargar y guardar). Correo distinto al guardado → «Antes: …» + botón «Confirmar correo nuevo». Todo cambio de nombre/teléfono/alternativo/correo/RUT queda en el historial (interacción canal sistema «Datos del cliente actualizados», con antes → ahora), tanto con «Guardar datos» como al registrar un envío. Columna de Teléfono más ancha (min 150 px). Probado en vista previa: guardar, historial con antes→ahora, limpieza del número, botón confirmar.
- Web 2.13.310 (31-12-2026): el número alternativo queda alineado a la izquierda con el principal (la marca verde pasa a ser un borde interior del rectángulo).
- Ext 3.0.209 (31-12-2026): whatsapp.js marca las filas de #pane-side (solo números): coral «Por responder» si el último mensaje no tiene estado nuestro (ni Borrador), verde «✓ Trabajado hh:mm» si el teléfono está hoy en admisiongoAtendidos o admisiongoEnviosExt; franja izquierda del mismo color; se recalcula cada 2 s (la lista es virtual). Botón «Tipificar en CRM» en la cápsula IA → st-tipificar-ahora (fondo.js): nota con los mensajes salientes de hoy del chat, ejecutarOrden tipificar-crm y borra la espera de admisiongoTipifHora. Probado: marcas en página de prueba. No probado en WhatsApp real.
- Web 2.13.311 (31-12-2026): ERROR GRAVE corregido. Responder con IA dejó «Hola [primer nombre]: … Indícame qué carrera te interesa» a +56934061985, porque ese número había quedado como alternativo (telefono2) y PuenteIA solo buscaba por telefono. Ahora: busca también por telefono2; si no hay carrera guardada la toma del chat (carreraDelChat, nombre más largo del catálogo, prefiere online); sin nombre saluda «Hola:»; cualquier [dato] sin completar o preguntar la carrera cuando ya se habló de una → NO se prepara y avisa qué falta. Claude recibe todo cruzado (cliente, estado, trato, carrera, institución, valores 2027, beca vigente con plazo y condición) y responde FALTA si le falta algo. Probado con node (plantilla beca con y sin carrera).
- Ext 3.0.210 (31-12-2026): en WhatsApp real TODAS las filas salían «Por responder» (los ✓✓ no se reconocían por data-icon). Ahora: no leídos > 0 → coral; trabajado hoy → verde (nunca coral); coral por «último mensaje del cliente» solo si en pantalla se reconoce al menos un ✓ (detector calibrado; también svg title/aria/data-testid); se excluye el chat «(Tú)». Pendiente: revisar si la lista «Por responder» de Inicio (leerChatsPendientes) tiene el mismo problema.
- Web 2.13.312 / Ext 3.0.211 (31-12-2026): app del celular rehecha como «AdmisionGo Control» (src/movil/ControlRemoto.jsx + control.css; main.jsx la usa; App.jsx y demás quedan sin uso, sin borrar). Una pantalla: estado del PC (rojo si no reporta hace >15 min, con cómo reconectar «📱 Celular»), Órdenes al PC (enviada → PC recibió → listo, mirando admisiongo-movil-acuse.json cada 5 s), Masivo de flujo CRM (cifras, configuración, paso actual, Lanzar/Pausar/Seguir/Detener, último masivo), Atención inteligente WhatsApp (cifras, Recorrer/Detener, programa) e Historial de flujos (celular/PC). Extensión: acuse inmediato, alarma st-ordenes-rapido cada 30 s con candado, admisiongoOrigenMasivo y el fin de masivo (admisiongoUltimoResumen) se suma a admisiongoHistorialFlujos; resumen incluye ultimoResumen. CAUSA de la app atrasada: desde 30-12 19:30 el PC tenía «interaction_required» con Google (no subía nada); Eduardo debe presionar «📱 Celular» en la extensión. Probado: vista de celular con datos de prueba y flujo de orden simulado. Pendiente: tarjeta PNG de fin de flujo; carpeta .md para otras IA.
- Web 2.13.313 / Ext 3.0.212 (31-12-2026): marcas de la lista de chats cruzadas con el historial de AdmisionGo. PuenteIA publica cada minuto (postMessage tipo «trabajados») las gestiones por WhatsApp de 30 días por teléfono y telefono2 {f, x[textos]}; platform.js lo guarda en admisiongoTrabajadosWeb; whatsapp.js lo junta con admisiongoEnviosExt y admisiongoAtendidos. Si no se leen los ✓, la vista previa se compara con los textos enviados (vistaNuestra). Etiqueta: hora si es hoy, fecha dd-mm si es antes. Probado: página de prueba. No probado en WhatsApp real.
- Web 2.13.314 / Ext 3.0.213 (31-12-2026): «Recorrer ahora» desde el celular llegó (acuse OK a las 12:53) pero terminó con 0 porque usoHumano < 60 s cortaba al partir. Ahora solo corta si hay uso DESPUÉS del inicio (usoHumano > inicio + 1,5 s y < 20 s) y el motivo dice la hora. La app del celular muestra «Por qué terminó». Confirmado en el log: el PC ya reconectó Google a las 12:51 (Chrome quedó como controlador).
- Ext 3.0.214 (31-12-2026): masivo-iniciar desde el celular sin config llamaba alCrm("iniciar") → abría confirmarGuardada() y quedaba esperando «Comenzar masivo» en el PC. Ahora usa admisiongoRecorridoConfig como config remota (iniciar-remoto, sin diálogo). No probado en el CRM real.
- Ext 3.0.215 (31-12-2026): «Actualizar aplicación» forzado ya no solo decía «llega sola» (esperaba la tarea de 30 min). registro-host.ps1 tiene op «actualizar» (Start-Process cmd oculto con actualizar-admision.bat /silencioso, ruta = carpeta padre del host); fondo.js la pide por sendNativeMessage y espera hasta 3 min versionEnDisco → activar. Probado: el host con un mensaje real lanzó el .bat (marca escrita). El host nuevo llega al PC con la próxima pasada del instalador.
- Ext 3.0.216 (31-12-2026): marcas con 3 niveles (coral «Responder», verde hoy, gris «Último envío dd-mm» sin franja). Diagnóstico admisiongoDiagLista (atributos de íconos de 8 filas, sin textos) para reconocer los ✓✓ del WhatsApp de Eduardo: leerlo del registro y ajustar ultimoEsNuestro.
- Web 2.13.315 / Ext 3.0.217 (31-12-2026): clasificación a mano de chats (admisiongoClasifChats, mapa sincronizado al archivo común extension-compartido.json + admisiongoRegistroExterno). IA: el bloqueo «ya le hablaste de una carrera» solo si un mensaje nuestro NOMBRA una carrera (NOMBRA_CARRERA), no si pide «indícame tu carrera». «Cambiaste de chat» falso: mismoChat() compara por número. Probado: marcas en maqueta (6 estados), regex con 3 casos. Falta probar en WhatsApp real.
- Ext 3.0.218 (31-12-2026): mismoChat busca los 9 dígitos en todo el texto de #main header (el span[title] a veces es otro). Pendiente: confirmar en WhatsApp real.
- Web 2.13.316 / Ext 3.0.219 (31-12-2026): tituloChat salta textos de ≤2 letras (inicial del avatar «E»); leerMensajes: dirección por clase, data-id true_/false_, tics o lado derecho; PuenteIA toma el nombre del saludo saliente si no hay ficha; no_interesa incluye «no estudiará» y marca No trabajar; sin carrera se cambia a primer_contacto_general/consultas. Probado con node: Betzabeth (sin respuesta, sin carrera) y Agustín (no interesado). Falta en WhatsApp real.
- Ext 3.0.220 (31-12-2026): permisos clipboardRead + offscreen; portapapeles.html/js lee con execCommand(paste); fondo.js st-leer-portapapeles. Causa: Permissions policy de web.whatsapp.com bloquea navigator.clipboard.readText en el content script.
- Ext 3.0.221 (31-12-2026): st-ia-pedir cae a cualquier pestaña de AdmisionGo si platformTab() (filtrada por sitio web/local) no encuentra. Causa vista en el registro 13:28:48.
- Web 2.13.317 (31-12-2026): corregirDireccion() en armarRespuesta: un mensaje «del cliente» con «soy X, de Santo Tomás» o el nombre del ejecutivo pasa a nuestro. Caso Nailyn (Edge): «Gracias por responder» sin respuesta del cliente. Probado con node: queda «No ha respondido».
- Ext 3.0.222 (31-12-2026): leerChatsPendientes usa ultimoEsNuestro + vistaNuestra (marcas) y descarta vistas con «soy X, de Santo Tomás». Caso: Por responder con Yei1987, Victoria Toro, Ximena, Deavymar (mensajes nuestros).
