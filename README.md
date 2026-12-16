# Plataforma de Admisión Santo Tomás

Centro de gestión comercial para el Ejecutivo de Admisión: postulantes e historial, catálogo de carreras con procedencia de datos, comunicaciones para Outlook y WhatsApp, propuestas en PDF, biblioteca institucional y extensión para Chrome/Edge.

> Herramienta de trabajo personal. No es un sitio oficial de Santo Tomás.

## Arquitectura

| Pieza | Servicio | Para qué |
| --- | --- | --- |
| Código y datos institucionales versionados | GitHub (repo privado) | Historial, recuperación de versiones, Actions |
| App web | Cloudflare Pages | `main` = producción, otras ramas = vistas de prueba |
| Base de datos, login, archivos | Supabase | Postgres con RLS, acceso por código al correo, bucket privado `documentos` |
| Tareas programadas | GitHub Actions | Sincronización semanal, respaldo diario cifrado, CI |
| Extensión | Chrome / Edge (MV3) | Consulta rápida, plantillas, registro y traspaso de datos |

Detalle en [docs/arquitectura.md](docs/arquitectura.md). Puesta en marcha paso a paso: [docs/puesta-en-marcha.md](docs/puesta-en-marcha.md).

## Reglas de datos

- Cada dato institucional tiene **fuente, fecha de consulta y estado**: verificado oficial, fuente secundaria, pendiente o desactualizado.
- UST, IP y CFT se registran por separado; nunca se asume que comparten condiciones.
- La sincronización automática **solo propone** cambios (cola de *Revisión*). Un dato verificado no se reemplaza por uno de menor calidad sin confirmación explícita.
- Todo cambio queda en `registro_cambios` (qué, cuándo, antes/después, quién).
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
cp .env.example .env.local   # URL y clave anon de Supabase (desarrollo)
npm run dev
npm test
```
