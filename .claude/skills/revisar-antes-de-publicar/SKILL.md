---
name: revisar-antes-de-publicar
description: Úsala SIEMPRE antes de commit/push/publicar en AdmisionGo cuando el cambio se ve (correo, WhatsApp, plantilla, botón, imagen, pantalla, texto al cliente) o cambia un valor por defecto (promoción, saludo, presentación, checks). Arma el mensaje real con un cliente de prueba, lo mira en el navegador con captura, revisa todos los valores por defecto y solo después publica en todos lados. También cuando el usuario escribe /revisar-antes-de-publicar.
---

# Revisar antes de publicar (AdmisionGo)

Regla de Eduardo (30-12-2026): nada visible se publica sin mirar el **resultado final completo**, tal como lo ve el cliente. Mirar piezas sueltas (una imagen sola, un texto en consola) no cuenta. Errores que motivaron esta skill: botón de WhatsApp con esquinas negras (el PNG perdió la transparencia) y la promoción 35% marcada por un valor inicial olvidado (`SIN_CONDICIONES` con `promo: true`).

## 1. Qué cambió

- `git status` y `git diff --stat`. Si hay cambios locales que no son tuyos, muéstralos; no los borres. `NOTA-PARA-TI.md` nunca se sube ni se borra.
- Anota qué ve el cliente con este cambio: qué plantilla, qué canal (outlook / whatsapp), con o sin carrera, con o sin promoción, con o sin malla.

## 2. Valores por defecto (si el cambio toca una opción)

Busca **todos** los lugares que deciden el valor, no solo el obvio:

```bash
grep -rn "promo" src/pages/Atender.jsx src/lib/campana.js extension/recorrido.js extension/platform.js extension/fondo.js
```

Revisa: estado inicial (`useState(...)`, constantes como `SIN_CONDICIONES`), lo guardado en localStorage / chrome.storage, parámetros de URL (`?promo=`, `?auto=`), efectos `useEffect` que marcan solos, y la ventana «Iniciar masivo» de la extensión. Reglas vigentes: promoción desmarcada por defecto; correos con saludo y presentación marcados.

## 3. Armar el mensaje real y mirarlo

```bash
node scripts/vista-correo.mjs --plantilla "Nombre de la plantilla" [--canal outlook|whatsapp] [--sin-carrera] [--promo] [--malla]
node scripts/servir.mjs "%TEMP%\admisiongo-vista" 8765     # en segundo plano
```

- Usa el mismo código de la plataforma (`generar` + `htmlCorreo`) y un cliente de prueba (Camila Rojas, +56927690949, autorizado por Eduardo). Nunca datos reales de postulantes.
- Las imágenes publicadas se reemplazan por las de `public/`, así se ve lo nuevo antes de publicar.
- Abre `http://127.0.0.1:8765/` en el navegador integrado y saca **una captura completa** (`computer` → screenshot). Arma al menos las variantes que el cambio afecta (por ejemplo con y sin carrera, con y sin `--promo`).
- Para una pantalla de la plataforma (no un correo), revisa la copia local `http://localhost:5174/` o la vista de `scripts/servir.mjs` sobre una compilación.

Lista de revisión en la captura:
- Sin texto repetido, sin frases prohibidas («Te adjunto la ficha de la carrera (imagen)»), sin emojis en lo que lee el cliente, sin menciones a MÍMIR, sin llamadas, sin «24/48 h» si hay campaña.
- Saludo con el género correcto («Estimada Camila»), títulos de carrera bien escritos (tildes y mayúsculas).
- Imágenes sin bordes negros ni recortes, botón centrado, nada estirado.
- Promoción solo si se pidió (`Promoción incluida: sí/no` en la salida del script).
- El mensaje del botón de WhatsApp tiene relación con el correo enviado.

Si algo se ve mal, corrígelo y vuelve al paso 3. Cuando el cambio sea visual, **muéstrale la captura a Eduardo** (SendUserFile o en el mensaje) antes o junto con publicar.

Al terminar, detén el servidor de vista previa (solo el que iniciaste).

## 4. Publicar en todos lados

1. `node scripts/subir-version.mjs web` (y `ext` si cambió `extension/`; entonces agrega la entrada en `public/ext/cambios.json` y corre `node scripts/build-extension.mjs`).
2. Agrega lo hecho, lo probado de verdad y lo pendiente en `CONTINUAR-EN-CODE.md`; la misma línea corta en `docs/configurar-proyecto-claude.md` y `public/guias/configurar-claude.md` (deben quedar idénticos: `cmp`).
3. `git add -A -- . ':!NOTA-PARA-TI.md'`, commit en español, push a la rama de trabajo y a `main`.
4. Espera Pages y CI (versión visible en el `main-*.js` publicado con `curl --ssl-no-revoke`; Actions por la API). No digas «publicado» sin comprobarlo.
5. Actualiza la extensión del PC (`%LOCALAPPDATA%\AdmisionST\actualizar-admision.bat /silencioso`) y la copia local en 5174, **oculta** (`-WindowStyle Hidden`).

## 5. Informar a Eduardo

Corto y en español de Chile: qué cambió, versión, si está publicado, la captura revisada y los pasos de prueba.
