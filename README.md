# Plataforma de Admisión Santo Tomás

Centro de gestión comercial para el Ejecutivo de Admisión: postulantes e historial, catálogo de carreras con procedencia de datos, comunicaciones para Outlook y WhatsApp, propuestas en PDF y extensión de acceso rápido para Edge/Chrome.

> Herramienta de trabajo personal. No es un sitio oficial de Santo Tomás.

## Arquitectura

Funciona **solo con GitHub**:

| Pieza | Servicio | Para qué |
| --- | --- | --- |
| Código y datos institucionales versionados | GitHub | Historial y recuperación de versiones |
| App web | GitHub Pages | Se publica sola con cada cambio en `main` |
| Tareas programadas | GitHub Actions | Sincronización semanal del catálogo, pruebas, publicación |
| Datos de postulantes | Navegador del ejecutivo | Nunca salen del equipo; respaldo descargable en JSON |
| Extensión | Chrome / Edge (MV3), por GitHub Releases | Buscar postulantes y carreras, enviar por WhatsApp Web, copiar correos para Outlook y registrar gestiones |

Supabase queda como opción futura si varios ejecutivos deben compartir postulantes (`docs/opcional-supabase/`).

Detalle en [docs/arquitectura.md](docs/arquitectura.md). Puesta en marcha paso a paso: [docs/puesta-en-marcha.md](docs/puesta-en-marcha.md).

## Extensión para Edge y Chrome

Se instala y se actualiza como Claro Go, desde **https://santotomasgo.github.io/AdmisionGo/ext/**:

1. Descarga el instalador y ábrelo con doble clic. No necesita administrador ni claves. Deja la extensión en `Documentos\Santo Tomás\Extension Admision`, crea el acceso **Actualizar Admision ST** en el escritorio y programa una tarea de Windows que cada 30 minutos baja la versión nueva en segundo plano; la extensión la activa cuando el ejecutivo no está atendiendo.
2. Solo la primera vez: en `edge://extensions`, con **Modo de desarrollador**, presiona **Cargar desempaquetada** y pega la ruta (el instalador ya la dejó copiada).

Después no hay que hacer nada: la extensión detecta la versión nueva en su carpeta y se activa sola. Si en internet hay una más nueva, la ventanita muestra **Actualizar ahora**. La versión se ve siempre en la ventanita y en la barra de la plataforma.

Qué hace:
- Busca postulantes y carreras, muestra los últimos movimientos y a quién contactar hoy, y registra llamadas y notas.
- **WhatsApp Web sin pestañas nuevas:** abre el chat en tu pestaña de WhatsApp Web, pega la **ficha de la carrera** (imagen con logo oficial y valores vigentes, compuesta al momento) y escribe el mensaje como comentario. Tú revisas y presionas Enter.
- Copia correos listos para Outlook.

## Reglas de datos

- Cada dato institucional tiene **fuente, fecha de consulta y estado**: verificado oficial, fuente secundaria, pendiente o desactualizado.
- UST, IP y CFT se registran por separado; nunca se asume que comparten condiciones.
- La sincronización automática **solo propone** cambios (cola de *Revisión*). Un dato verificado no se reemplaza por uno de menor calidad sin confirmación explícita.
- Todo cambio queda en el registro de cambios (qué, cuándo, operación).
- Las plantillas no contienen precios: los valores salen del catálogo con su advertencia de estado, o como "por confirmar".

## Estructura

```
src/                 App React (Vite)
  lib/               Lógica compartida (plantillas, RUT, formato, acceso a datos)
  pages/             Pantallas
supabase/migrations  Esquema SQL (RLS, cola de revisión, auditoría)
supabase/tests       Pruebas de seguridad y aprobación (corren en CI)
data/                Datos institucionales con procedencia (semilla) y huellas de sincronización
scripts/             Sincronización, carga inicial, empaquetado de la extensión
extension/           Extensión Chrome/Edge
docs/                Arquitectura, puesta en marcha, identidad visual, fuentes
```

## Desarrollo

```bash
npm ci
npm run dev
npm test
```
