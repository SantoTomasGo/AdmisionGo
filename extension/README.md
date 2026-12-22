# AdmisionGo · WhatsApp 3.0.21

Extensión MV3 independiente para preparar fichas, mensajes y mallas de AdmisionGo en WhatsApp Web.

## Flujo

1. AdmisionGo mantiene su botón **Enviar por WhatsApp**.
2. La extensión usa la pestaña existente de WhatsApp Web o abre una si no existe.
3. Busca el teléfono y prepara la ficha como imagen; el ejecutivo revisa y envía manualmente.
4. Tras el envío manual, prepara el texto y espera otro envío manual.
5. Si se entregó una malla, muestra un botón para preparar el PDF; el ejecutivo vuelve a revisar y enviar.

## Instalación

1. Abrir `chrome://extensions` o `edge://extensions`.
2. Activar Modo desarrollador.
3. Elegir **Cargar descomprimida**.
4. Seleccionar exactamente `C:\Users\eperez26\Documents\Santo Tomás\Extension Admision Nueva`.
5. Comprobar que la tarjeta muestre la versión `3.0.21`.

## Validación estática

- `manifest.json` es JSON válido y todos sus archivos declarados existen.
- La única ruta activa es `platform.js` → `fondo.js` → `wa-goex.js` (desde 3.1.0, copiado de GoExt de Claro Go: no hay content script en WhatsApp; `fondo.js` inyecta `prepararChat` con `chrome.scripting.executeScript({ func })` en cada envío).
- Los tres scripts usan el mismo protocolo `st-*`.
- Orden: ficha + texto (comentario) como una sola publicación → el ejecutivo envía → recién entonces se pega la malla PDF → el ejecutivo envía. Si el + no abre el chat, la misma pestaña navega a `web.whatsapp.com/send?phone=`.
- No se envían mensajes automáticamente: cada etapa requiere la acción del ejecutivo.

La prueba con una cuenta real y el DOM real de WhatsApp Web aún requiere validación manual en Chrome/Edge.
