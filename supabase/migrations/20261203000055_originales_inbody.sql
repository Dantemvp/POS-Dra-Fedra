begin;
create table public.inbody_originales (
 path text primary key,paciente_id uuid not null references pacientes(id),usuario_id uuid not null references usuarios(id),
 estado text not null default 'pendiente' check(estado in('pendiente','vinculado','descartado')),
 historia_id uuid references historias_clinicas(id) on delete set null,creado_en timestamptz not null default now()
);
alter table public.inbody_originales enable row level security;
revoke all on public.inbody_originales from public,anon,authenticated;
grant select on public.inbody_originales to authenticated;
grant all on public.inbody_originales to service_role;
create policy inbody_originales_consulta on public.inbody_originales for select to authenticated using(current_rol()::text in('admin','doctora','asistente','gerente'));

create function public.registrar_original_inbody(p_paciente uuid,p_path text) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare u uuid;
begin
 select id into u from usuarios where auth_uid=auth.uid() and activo and rol::text in('admin','doctora','asistente','gerente');
 if u is null then raise exception 'Sin permiso para cargar estudios.' using errcode='42501'; end if;
 if p_path not like 'inbody/'||p_paciente::text||'/%' or array_length(string_to_array(p_path,'/'),1)<>3 or p_path like '%..%' then raise exception 'Original de otro paciente.'; end if;
 if not exists(select 1 from storage.objects where bucket_id='archivos' and name=p_path) then raise exception 'No se encontró el archivo del estudio.'; end if;
 insert into inbody_originales(path,paciente_id,usuario_id) values(p_path,p_paciente,u) on conflict(path) do nothing;
 if not exists(select 1 from inbody_originales where path=p_path and paciente_id=p_paciente and usuario_id=u and estado in('pendiente','vinculado')) then raise exception 'Esta carga ya no está disponible.'; end if;
end $$;

create function public.guardar_inbody_original(p_paciente uuid,p_tipo uuid,p_datos jsonb) returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare u uuid; original inbody_originales; nueva uuid; ruta text:=p_datos->>'_documento_inbody';
begin
 select id into u from usuarios where auth_uid=auth.uid() and activo and rol::text in('admin','doctora','asistente','gerente');
 if u is null then raise exception 'Sin permiso para guardar estudios.' using errcode='42501'; end if;
 if not exists(select 1 from tipos_historia where id=p_tipo and nombre='InBody') then raise exception 'Tipo InBody inválido.'; end if;
 select * into original from inbody_originales where path=ruta and paciente_id=p_paciente and usuario_id=u for update;
 if not found or original.estado='descartado' then raise exception 'La carga se canceló. Vuelve a subir el original antes de guardar.'; end if;
 if original.estado='vinculado' then
   if exists(select 1 from historias_clinicas where id=original.historia_id and datos=p_datos) then return original.historia_id; end if;
   raise exception 'El estudio ya está guardado. Ábrelo para corregirlo.';
 end if;
 if not exists(select 1 from storage.objects where bucket_id='archivos' and name=ruta) then raise exception 'El archivo original no está disponible.'; end if;
 insert into historias_clinicas(paciente_id,tipo_historia_id,datos,doctora_id) values(p_paciente,p_tipo,p_datos,u) returning id into nueva;
 update inbody_originales set estado='vinculado',historia_id=nueva where path=ruta;
 return nueva;
end $$;

create function public.descartar_original_inbody(p_path text) returns boolean language plpgsql security definer set search_path=public,pg_temp as $$
declare u uuid; original inbody_originales;
begin
 select id into u from usuarios where auth_uid=auth.uid() and activo and rol::text in('admin','doctora','asistente','gerente');
 if u is null then raise exception 'Sin permiso.' using errcode='42501'; end if;
 select * into original from inbody_originales where path=p_path and usuario_id=u for update;
 if not found then raise exception 'No se encontró esta carga pendiente.'; end if;
 if original.estado='vinculado' then raise exception 'El estudio ya está guardado; su original se conserva.'; end if;
 update inbody_originales set estado='descartado' where path=p_path;
 return true;
end $$;
-- La cancelación gana antes del guardado, o el original queda protegido por su vínculo.
-- El SDK directo conserva la misma integridad que las acciones del servidor.
create function public.proteger_original_historia_inbody() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare original inbody_originales; u uuid; ruta text:=new.datos->>'_documento_inbody';
begin
 if tg_op='UPDATE' then
   if (new.datos->'_documento_inbody') is distinct from (old.datos->'_documento_inbody') or
      (old.datos ? '_documento_inbody' and (new.paciente_id is distinct from old.paciente_id or new.tipo_historia_id is distinct from old.tipo_historia_id)) then
     raise exception 'El original del estudio se conserva. Puedes corregir sus mediciones.';
   end if;
 elsif new.datos ? '_documento_inbody' then
   select id into u from usuarios where auth_uid=auth.uid() and activo and rol::text in('admin','doctora','asistente','gerente');
   if u is null then raise exception 'Sin permiso para vincular el original.' using errcode='42501'; end if;
   select * into original from inbody_originales where path=ruta for update;
   if not found or original.estado<>'pendiente' or original.usuario_id<>u or original.paciente_id<>new.paciente_id then raise exception 'Original no disponible para este estudio.'; end if;
   if not exists(select 1 from tipos_historia where id=new.tipo_historia_id and nombre='InBody') or not exists(select 1 from storage.objects where bucket_id='archivos' and name=ruta) then raise exception 'Original o tipo InBody inválido.'; end if;
   update inbody_originales set estado='vinculado',historia_id=new.id where path=ruta;
 end if;
 return new;
end $$;
revoke all on function public.proteger_original_historia_inbody() from public,anon,authenticated;
create trigger proteger_original_historia_inbody after insert or update on public.historias_clinicas for each row execute function public.proteger_original_historia_inbody();
create policy inbody_original_protegido on storage.objects as restrictive for delete to authenticated
using(bucket_id<>'archivos' or name not like 'inbody/%' or (current_rol()::text in('admin','doctora','asistente','gerente') and exists(select 1 from inbody_originales i where i.path=name and i.estado='descartado')));
create policy inbody_clinica_lee on storage.objects as restrictive for select to authenticated
using(bucket_id<>'archivos' or name not like 'inbody/%' or current_rol()::text in('admin','doctora','asistente','gerente'));
create policy inbody_clinica_agrega on storage.objects as restrictive for insert to authenticated
with check(bucket_id<>'archivos' or name not like 'inbody/%' or current_rol()::text in('admin','doctora','asistente','gerente'));
create policy inbody_original_inmutable on storage.objects as restrictive for update to authenticated
using(bucket_id<>'archivos' or name not like 'inbody/%') with check(bucket_id<>'archivos' or name not like 'inbody/%');
revoke all on function public.registrar_original_inbody(uuid,text),public.guardar_inbody_original(uuid,uuid,jsonb),public.descartar_original_inbody(text) from public,anon;
grant execute on function public.registrar_original_inbody(uuid,text),public.guardar_inbody_original(uuid,uuid,jsonb),public.descartar_original_inbody(text) to authenticated;
commit;
