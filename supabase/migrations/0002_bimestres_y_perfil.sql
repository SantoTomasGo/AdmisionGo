-- Programas online se miden en bimestres; perfil de egreso tiene PDF propio.
alter table carreras add column if not exists duracion_bimestres int;
alter table carreras add column if not exists perfil_egreso_url text;
alter table carreras add column if not exists continuidad_estudios boolean not null default false;
alter table valores add column if not exists cuotas int;
