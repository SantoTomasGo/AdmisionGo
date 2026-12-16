# Arquitectura

```
Dispositivos (PC, notebook, móvil) ──► App web (Cloudflare Pages) ──► Supabase (Auth + Postgres RLS + Storage)
Extensión Chrome/Edge ───────────────────────────────────────────────► Supabase
Fuentes públicas (tupuedes.cl) ──► GitHub Actions (semanal) ──► cambios_propuestos (cola de revisión)
                                   GitHub Actions (diario) ──► respaldo cifrado (artefacto 30 días)
```

## Datos

- **Institucionales** (`carreras`, `valores`, `beneficios`, `conocimiento`, `fuentes`): lectura para usuarios autenticados, escritura solo rol `editor`. Toda modificación queda en `registro_cambios` por trigger.
- **De trabajo** (`postulantes`, `interacciones`, `propuestas`, `plantillas` propias): RLS por `owner = auth.uid()`.
- **Cola de revisión** (`cambios_propuestos`): la sincronización y los usuarios no editores proponen; `aprobar_cambio()` aplica y bloquea que un dato no verificado pise uno verificado salvo `p_forzar`.
- `valores` admite varias filas por carrera/sede/jornada/año desde fuentes distintas: las discrepancias se muestran, no se resuelven por suposición.
- Postulantes: unicidad por RUT normalizado por usuario; la app y la extensión buscan también por correo y teléfono antes de crear. `crm_externo_id` reserva el enlace con el CRM.

## Conectores (CRM futuro)

`extension/lib/conectores.js` define el contrato (`exportarPostulante`, `extraerDeTexto`, `disponible`). Hoy existe solo `portapapeles`. Un conector CRM se agrega allí cuando haya acceso autorizado; si requiere credenciales, se implementa como Supabase Edge Function o Cloudflare Worker (las claves nunca viajan en la extensión).

## Costos y límites (planes gratuitos, dic-2026)

- Supabase Free: 500 MB base, 1 GB archivos, 5 GB tráfico, 2 proyectos; se pausa tras 1 semana sin actividad (el respaldo diario lo mantiene activo); sin respaldos automáticos (los cubre el workflow). Pro: desde US$25/mes.
- Cloudflare Pages Free: 500 despliegues/mes.
- GitHub Actions en repo privado: 2.000 minutos/mes incluidos.
