\set ON_ERROR_STOP 1
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
revoke update on perfiles from authenticated;
grant update (nombre, cargo, institucion_firma, sede, telefono, whatsapp, correo, firma_html) on perfiles to authenticated;
insert into auth.users values ('00000000-0000-0000-0000-000000000001','a@x.cl'),('00000000-0000-0000-0000-000000000002','b@x.cl');
select id, rol from perfiles order by correo;
-- usuario A (editor)
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
insert into postulantes (nombre, rut) values ('Ana', '12345678-5');
insert into cambios_propuestos (entidad, clave, datos_propuestos, origen) values ('carreras','UST/x', '{"institucion":"UST","slug":"x","nombre":"Carrera X","estado":"verificado","duracion_semestres":8}', 'test');
select aprobar_cambio(id) from cambios_propuestos where clave='UST/x';
select nombre, estado, modalidades from carreras;
insert into cambios_propuestos (entidad, entidad_id, clave, datos_propuestos, origen) select 'carreras', id, 'UST/x', '{"nombre":"Carrera X2","estado":"secundario"}', 'test' from carreras;
do $$ begin perform aprobar_cambio(id) from cambios_propuestos where estado='pendiente'; raise exception 'no debió pasar'; exception when others then raise notice 'bloqueado OK: %', sqlerrm; end $$;
select aprobar_cambio(id, true) from cambios_propuestos where estado='pendiente';
select nombre, estado from carreras;
select tabla, operacion, usuario is not null as con_usuario from registro_cambios order by id;
-- usuario B (ejecutivo)
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';
select count(*) as postulantes_visibles_para_B from postulantes;
do $$ begin insert into carreras (institucion, slug, nombre) values ('IP','y','Y'); raise exception 'no debió pasar'; exception when others then raise notice 'B no edita catálogo OK: %', sqlerrm; end $$;
do $$ begin update perfiles set rol='editor'; raise exception 'no debió pasar'; exception when others then raise notice 'B no cambia rol OK: %', sqlerrm; end $$;
update perfiles set nombre='Bea';
select count(*) as carreras_visibles_B from carreras;
