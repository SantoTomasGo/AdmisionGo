# Puesta en marcha (una sola vez, ~20 minutos)

Nada de esto requiere tu computador encendido después. Las claves secretas se pegan **solo** en GitHub o Supabase, nunca en el chat ni en el código.

## 1. Supabase (base de datos y login)

1. Entra a https://supabase.com y crea una cuenta (puedes usar "Continue with GitHub").
2. **New project** → nombre `admision-st-prod`, región **South America (São Paulo)**, genera una contraseña de base de datos y guárdala.
3. En **SQL Editor → New query**, pega el contenido de `supabase/migrations/0001_esquema_inicial.sql` y presiona **Run**.
4. En **Authentication → Sign In / Providers → Email**: deja activado Email, y en **Authentication → URL Configuration** agrega la URL de Cloudflare Pages (paso 2) en *Site URL* y *Redirect URLs*.
5. En **Authentication → Email Templates → Magic Link**, agrega la línea `Código: {{ .Token }}` para poder entrar también con código (lo usa la extensión).
6. Regístrate tú primero desde la app: **el primer usuario queda como editor**. Luego, si no quieres más registros, desactiva *Allow new users to sign up* en Authentication → Sign In / Providers.
7. Copia de **Project Settings → API**: `Project URL`, la clave `anon` (pública) y la `service_role` (secreta). De **Connect → Session pooler** copia la cadena de conexión (URI) para respaldos.

> Desarrollo separado de producción: repite el paso 1 con un segundo proyecto `admision-st-dev` (el plan gratis permite 2).

## 2. Cloudflare Pages (la app en internet)

1. Entra a https://dash.cloudflare.com, crea cuenta gratis.
2. **Workers & Pages → Create → Pages → Connect to Git** → elige `santo-tomas-admision`.
3. Framework preset: **Vite** · Build command: `npm run build` · Output: `dist`.
4. **Environment variables** (Production): `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` (la clave *anon*, nunca la service_role). En *Preview* puedes poner las del proyecto de desarrollo.
5. Deploy. Tu URL será del tipo `https://santo-tomas-admision.pages.dev`. Cada rama distinta de `main` genera una URL de prueba.

## 3. Secretos de GitHub (para sincronización y respaldos)

En el repositorio: **Settings → Environments → New environment** `produccion`, y dentro agrega estos *secrets*:

| Secreto | Valor |
| --- | --- |
| `SUPABASE_URL` | Project URL |
| `SUPABASE_ANON_KEY` | clave anon |
| `SUPABASE_SERVICE_ROLE_KEY` | clave service_role (secreta) |
| `SUPABASE_DB_URL` | cadena de conexión del Session pooler, con tu contraseña |
| `BACKUP_PASSPHRASE` | una frase larga que inventes y guardes (sirve para descifrar respaldos) |

## 4. Carga inicial de datos

En **Actions → Carga inicial (manual) → Run workflow**. Carga fuentes, las 144 carreras del índice oficial (como *pendientes*), la biblioteca de admisión 2027 y las plantillas base. Luego **Actions → Sincronizar catálogo → Run workflow** para leer cada ficha; los resultados llegan a *Revisión* en la app.

## 5. Extensión Chrome / Edge

1. Descarga `extension.zip` desde la última release (o del artefacto del workflow *Publicar extensión*), descomprime.
2. `chrome://extensions` o `edge://extensions` → activa *Modo de desarrollador* → *Cargar descomprimida* → elige la carpeta.
3. En la configuración de la extensión pega la URL de la app, la URL de Supabase y la clave anon.

Para que se actualice sola en todos tus equipos, publícala como **no listada** en Chrome Web Store (pago único de US$5) y en Edge Add-ons (gratis).

## Restaurar un respaldo

Descarga el artefacto `respaldo-*` desde Actions → *Respaldo diario*, y:

```bash
gpg -d respaldo-AAAAMMDD-HHMM.sql.gz.gpg | gunzip > respaldo.sql
psql "$SUPABASE_DB_URL" -f respaldo.sql   # idealmente sobre un proyecto nuevo/vacío
```
