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

**Descargar (siempre la última versión):** https://github.com/SantoTomasGo/AdmisionGo/releases/latest/download/extension.zip

1. Descarga el ZIP y descomprímelo en una carpeta fija (por ejemplo `Documentos/admision-st`). `manifest.json` debe quedar en la raíz de esa carpeta.
2. Abre `edge://extensions` (o `chrome://extensions`).
3. Activa **Modo de desarrollador** (Edge: interruptor abajo a la izquierda).
4. Clic en **Cargar desempaquetada** y elige la carpeta.

No requiere configuración. Qué hace:
- **Crear propuesta con datos pegados:** pega lo copiado del CRM, correo o WhatsApp; detecta nombre, RUT, teléfono y correo y abre la Propuesta rápida ya llenada.
- **WhatsApp Web sin pestañas nuevas:** el botón *Enviar a WhatsApp Web* busca el número en el buscador de tu pestaña de WhatsApp Web ya abierta, abre el chat sin recargar y deja el mensaje escrito. Tú revisas y presionas Enter.
- Clic derecho sobre texto seleccionado: *Crear propuesta con lo seleccionado* o *Buscar programa*.

**Actualizar:** descarga de nuevo el mismo enlace, reemplaza los archivos de la carpeta y presiona *Recargar* en la extensión.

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
