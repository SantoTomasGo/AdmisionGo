-- =====================================================================
-- Plataforma de Admisión Santo Tomás · Esquema inicial
-- Separa:
--   A) Datos institucionales (catálogo, valores, beneficios) con procedencia
--      y estado de verificación. Solo cambian vía aprobación (cola de revisión).
--   B) Datos de trabajo del ejecutivo (postulantes, interacciones, propuestas,
--      plantillas). Protegidos con RLS: cada usuario ve solo lo suyo.
-- =====================================================================

create extension if not exists pgcrypto;
create extension if not exists unaccent;

-- ---------- Tipos ----------
do $$ begin
  create type institucion_t as enum ('UST', 'IP', 'CFT');
exception when duplicate_object then null; end $$;

do $$ begin
  -- verificado: tomado de fuente oficial de Santo Tomás o del regulador, revisado.
  -- secundario: fuente no oficial (ej. herramientas internas no publicadas).
  -- pendiente: aún sin confirmar.
  -- desactualizado: fue válido, ya no rige (otro año, reemplazado).
  create type estado_dato_t as enum ('verificado', 'secundario', 'pendiente', 'desactualizado');
exception when duplicate_object then null; end $$;

-- ---------- Fuentes ----------
create table if not exists fuentes (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  url text,
  tipo text not null check (tipo in ('sitio_oficial','documento_oficial','regulador','secundaria','carga_manual')),
  oficial boolean not null default false,
  notas text,
  created_at timestamptz not null default now()
);

-- ---------- Catálogo académico (A) ----------
create table if not exists carreras (
  id uuid primary key default gen_random_uuid(),
  institucion institucion_t not null,
  slug text not null,
  nombre text not null,
  area text,
  titulo text,
  grado text,
  duracion_semestres int,
  modalidades text[] not null default '{}',
  jornadas text[] not null default '{}',
  sedes text[] not null default '{}',
  requisitos text,
  vias_admision text,
  malla_url text,
  ficha_url text,
  notas text,
  fuente_id uuid references fuentes(id),
  fuente_url text,
  fecha_consulta date,
  estado estado_dato_t not null default 'pendiente',
  activo boolean not null default true,
  updated_at timestamptz not null default now(),
  unique (institucion, slug)
);

-- Valores: una fila por carrera + sede + jornada + año + fuente.
-- Varias fuentes pueden coexistir: así las discrepancias quedan visibles.
create table if not exists valores (
  id uuid primary key default gen_random_uuid(),
  carrera_id uuid not null references carreras(id) on delete cascade,
  sede text,
  jornada text,
  anio int not null,
  matricula numeric(12,0),
  arancel_anual numeric(12,0),
  moneda text not null default 'CLP',
  fuente_id uuid references fuentes(id),
  fuente_url text,
  fecha_consulta date,
  estado estado_dato_t not null default 'pendiente',
  notas text,
  updated_at timestamptz not null default now()
);
create index if not exists valores_carrera_idx on valores (carrera_id, anio);

create table if not exists beneficios (
  id uuid primary key default gen_random_uuid(),
  institucion institucion_t,          -- null = aplica según fuente a varias; nunca se asume
  nombre text not null,
  tipo text not null check (tipo in ('beca_interna','beca_estatal','descuento','convenio','gratuidad','credito','otro')),
  descripcion text,
  condiciones text,
  porcentaje numeric(5,2),
  monto numeric(12,0),
  vigencia text,
  fuente_id uuid references fuentes(id),
  fuente_url text,
  fecha_consulta date,
  estado estado_dato_t not null default 'pendiente',
  updated_at timestamptz not null default now()
);

-- Artículos de la biblioteca: FAQ, procesos, requisitos generales, documentos.
create table if not exists conocimiento (
  id uuid primary key default gen_random_uuid(),
  institucion institucion_t,
  categoria text not null,
  titulo text not null,
  contenido text not null,
  archivo_path text,                 -- ruta en Supabase Storage (bucket documentos)
  fuente_url text,
  fecha_consulta date,
  estado estado_dato_t not null default 'pendiente',
  updated_at timestamptz not null default now()
);

-- ---------- Cola de revisión y registro de cambios ----------
create table if not exists cambios_propuestos (
  id uuid primary key default gen_random_uuid(),
  entidad text not null check (entidad in ('carreras','valores','beneficios','conocimiento')),
  entidad_id uuid,                   -- null = registro nuevo
  clave text,                        -- identificador natural (ej. 'UST/ingenieria-civil-industrial')
  datos_propuestos jsonb not null,
  datos_actuales jsonb,
  origen text not null,              -- 'sync:tupuedes', 'import:cned', 'carga_manual', ...
  fuente_url text,
  detectado_at timestamptz not null default now(),
  estado text not null default 'pendiente' check (estado in ('pendiente','aprobado','rechazado')),
  revisado_por uuid references auth.users(id),
  revisado_at timestamptz,
  comentario text
);
create index if not exists cambios_pend_idx on cambios_propuestos (estado, detectado_at desc);

create table if not exists registro_cambios (
  id bigserial primary key,
  tabla text not null,
  registro_id uuid,
  operacion text not null,
  antes jsonb,
  despues jsonb,
  usuario uuid,
  ocurrido_at timestamptz not null default now()
);

create or replace function fn_registrar_cambio() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into registro_cambios (tabla, registro_id, operacion, antes, despues, usuario)
  values (
    tg_table_name,
    coalesce((case when tg_op = 'DELETE' then old.id else new.id end), null),
    tg_op,
    case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) end,
    auth.uid()
  );
  return coalesce(new, old);
end $$;

create or replace function fn_touch() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

do $$ declare t text; begin
  foreach t in array array['carreras','valores','beneficios','conocimiento'] loop
    execute format('drop trigger if exists trg_log_%1$s on %1$s', t);
    execute format('create trigger trg_log_%1$s after insert or update or delete on %1$s for each row execute function fn_registrar_cambio()', t);
    execute format('drop trigger if exists trg_touch_%1$s on %1$s', t);
    execute format('create trigger trg_touch_%1$s before update on %1$s for each row execute function fn_touch()', t);
  end loop;
end $$;

-- Aplica un cambio aprobado. No permite que un dato 'secundario' o 'pendiente'
-- reemplace uno 'verificado' salvo que se indique forzar = true explícitamente.
create or replace function aprobar_cambio(p_id uuid, p_forzar boolean default false, p_comentario text default null)
returns void language plpgsql security definer set search_path = public as $$
declare c cambios_propuestos; actual_estado estado_dato_t; nuevo_estado estado_dato_t; nuevo_id uuid; cols text;
begin
  if not es_editor() then raise exception 'Sin permiso para aprobar cambios'; end if;
  select * into c from cambios_propuestos where id = p_id for update;
  if c.id is null or c.estado <> 'pendiente' then raise exception 'Cambio inexistente o ya revisado'; end if;
  nuevo_estado := coalesce((c.datos_propuestos->>'estado')::estado_dato_t, 'pendiente');

  if c.entidad_id is not null then
    execute format('select estado from %I where id = $1', c.entidad) into actual_estado using c.entidad_id;
    if actual_estado = 'verificado' and nuevo_estado <> 'verificado' and not p_forzar then
      raise exception 'El registro actual está verificado; un dato % no lo reemplaza sin confirmación', nuevo_estado;
    end if;
    execute format(
      'update %1$I t set (%2$s) = (select %2$s from jsonb_populate_record(t, $1)) where id = $2',
      c.entidad,
      (select string_agg(quote_ident(k), ',') from jsonb_object_keys(c.datos_propuestos) k
        where k not in ('id','updated_at'))
    ) using c.datos_propuestos, c.entidad_id;
  else
    select string_agg(quote_ident(k), ',') into cols from jsonb_object_keys(c.datos_propuestos) k
      where k not in ('id','updated_at');
    execute format('insert into %1$I (%2$s) select %2$s from jsonb_populate_record(null::%1$I, $1) returning id',
      c.entidad, cols) into nuevo_id using c.datos_propuestos;
  end if;

  update cambios_propuestos
     set estado = 'aprobado', revisado_por = auth.uid(), revisado_at = now(), comentario = p_comentario
   where id = p_id;
end $$;

-- ---------- Perfiles y roles ----------
create table if not exists perfiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nombre text,
  cargo text default 'Ejecutivo de Admisión',
  institucion_firma text,
  sede text,
  telefono text,
  whatsapp text,
  correo text,
  firma_html text,
  rol text not null default 'ejecutivo' check (rol in ('ejecutivo','editor')),
  created_at timestamptz not null default now()
);

create or replace function es_editor() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from perfiles where id = auth.uid() and rol = 'editor');
$$;

-- El primer usuario que se registra queda como editor (dueño de la plataforma).
create or replace function fn_nuevo_usuario() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into perfiles (id, correo, rol)
  values (new.id, new.email, case when (select count(*) from perfiles) = 0 then 'editor' else 'ejecutivo' end)
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists trg_nuevo_usuario on auth.users;
create trigger trg_nuevo_usuario after insert on auth.users for each row execute function fn_nuevo_usuario();

-- ---------- Datos de trabajo (B) ----------
create table if not exists postulantes (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nombre text not null,
  rut text,                           -- normalizado: 12345678-K
  telefono text,
  email text,
  carrera_id uuid references carreras(id) on delete set null,
  carrera_texto text,                 -- por si la carrera aún no está en el catálogo
  institucion institucion_t,
  sede text,
  modalidad text,
  jornada text,
  estado text not null default 'nuevo'
    check (estado in ('nuevo','contactado','interesado','cotizado','postulando','documentacion','matriculado','descartado','sin_respuesta')),
  situacion_academica text,
  experiencia_laboral text,
  disponibilidad text,
  necesidades_economicas text,
  objeciones text,
  observaciones text,
  proximo_seguimiento timestamptz,
  origen text,
  crm_externo_id text,               -- ID en el CRM institucional cuando exista integración
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists postulantes_rut_uq on postulantes (owner, rut) where rut is not null;
create index if not exists postulantes_seg_idx on postulantes (owner, proximo_seguimiento);
drop trigger if exists trg_touch_postulantes on postulantes;
create trigger trg_touch_postulantes before update on postulantes for each row execute function fn_touch();

create table if not exists interacciones (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  postulante_id uuid not null references postulantes(id) on delete cascade,
  canal text not null check (canal in ('whatsapp','outlook','llamada','presencial','nota','sistema')),
  tipo text,                          -- primer_contacto, seguimiento, cotizacion, ...
  plantilla_id uuid,
  asunto text,
  contenido text,
  created_at timestamptz not null default now()
);
create index if not exists interacciones_post_idx on interacciones (postulante_id, created_at desc);

create table if not exists propuestas (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  postulante_id uuid references postulantes(id) on delete set null,
  titulo text not null,
  datos jsonb not null,               -- carreras, valores usados (con su estado y fuente), beneficios
  created_at timestamptz not null default now()
);

create table if not exists plantillas (
  id uuid primary key default gen_random_uuid(),
  owner uuid default auth.uid() references auth.users(id) on delete cascade, -- null = plantilla base
  canal text not null check (canal in ('outlook','whatsapp')),
  categoria text not null,
  nombre text not null,
  asunto text,
  cuerpo text not null,
  favorita boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
drop trigger if exists trg_touch_plantillas on plantillas;
create trigger trg_touch_plantillas before update on plantillas for each row execute function fn_touch();

-- ---------- RLS ----------
alter table fuentes enable row level security;
alter table carreras enable row level security;
alter table valores enable row level security;
alter table beneficios enable row level security;
alter table conocimiento enable row level security;
alter table cambios_propuestos enable row level security;
alter table registro_cambios enable row level security;
alter table perfiles enable row level security;
alter table postulantes enable row level security;
alter table interacciones enable row level security;
alter table propuestas enable row level security;
alter table plantillas enable row level security;

-- Datos institucionales: lectura para usuarios autenticados; escritura solo editor.
do $$ declare t text; begin
  foreach t in array array['fuentes','carreras','valores','beneficios','conocimiento'] loop
    execute format('drop policy if exists %1$s_lectura on %1$s', t);
    execute format('create policy %1$s_lectura on %1$s for select to authenticated using (true)', t);
    execute format('drop policy if exists %1$s_editor on %1$s', t);
    execute format('create policy %1$s_editor on %1$s for all to authenticated using (es_editor()) with check (es_editor())', t);
  end loop;
end $$;

drop policy if exists cambios_lectura on cambios_propuestos;
create policy cambios_lectura on cambios_propuestos for select to authenticated using (true);
drop policy if exists cambios_editor on cambios_propuestos;
create policy cambios_editor on cambios_propuestos for all to authenticated using (es_editor()) with check (es_editor());

drop policy if exists registro_lectura on registro_cambios;
create policy registro_lectura on registro_cambios for select to authenticated using (true);

drop policy if exists perfil_propio on perfiles;
create policy perfil_propio on perfiles for all to authenticated using (id = auth.uid()) with check (id = auth.uid());
-- El rol no lo puede cambiar el propio usuario (solo desde el panel de Supabase).
revoke update on perfiles from authenticated;
grant update (nombre, cargo, institucion_firma, sede, telefono, whatsapp, correo, firma_html) on perfiles to authenticated;

do $$ declare t text; begin
  foreach t in array array['postulantes','interacciones','propuestas'] loop
    execute format('drop policy if exists %1$s_propios on %1$s', t);
    execute format('create policy %1$s_propios on %1$s for all to authenticated using (owner = auth.uid()) with check (owner = auth.uid())', t);
  end loop;
end $$;

drop policy if exists plantillas_lectura on plantillas;
create policy plantillas_lectura on plantillas for select to authenticated using (owner is null or owner = auth.uid());
drop policy if exists plantillas_propias on plantillas;
create policy plantillas_propias on plantillas for all to authenticated using (owner = auth.uid()) with check (owner = auth.uid());
drop policy if exists plantillas_base_editor on plantillas;
create policy plantillas_base_editor on plantillas for all to authenticated using (owner is null and es_editor()) with check (owner is null and es_editor());

-- ---------- Storage para documentos institucionales ----------
insert into storage.buckets (id, name, public) values ('documentos', 'documentos', false)
on conflict (id) do nothing;

drop policy if exists documentos_lectura on storage.objects;
create policy documentos_lectura on storage.objects for select to authenticated using (bucket_id = 'documentos');
drop policy if exists documentos_editor on storage.objects;
create policy documentos_editor on storage.objects for all to authenticated using (bucket_id = 'documentos' and es_editor()) with check (bucket_id = 'documentos' and es_editor());
