begin;
create table public.identificacion_vinculos (
 id uuid primary key default gen_random_uuid(), paciente_id uuid not null references public.pacientes(id),
 creado_por uuid not null references public.usuarios(id), codigo_hash text not null unique,
 creado_en timestamptz not null default now(), vence_en timestamptz not null default now()+interval '10 minutes',
 token_hash text, canjeado_en timestamptz, cancelado boolean not null default false,
 hash_frente text, hash_reverso text, completado_en timestamptz,
 constraint hashes_ine_validos check (codigo_hash ~ '^[a-f0-9]{64}$' and (token_hash is null or token_hash ~ '^[a-f0-9]{64}$'))
);
alter table public.identificacion_vinculos enable row level security;
revoke all on public.identificacion_vinculos from public,anon,authenticated;
grant all on public.identificacion_vinculos to service_role;
grant select on public.identificacion_vinculos to authenticated;
grant insert(paciente_id,creado_por,codigo_hash) on public.identificacion_vinculos to authenticated;
create policy vinculo_clinica_consulta on public.identificacion_vinculos for select to authenticated
using (current_rol()::text in ('admin','doctora','asistente','gerente'));
create policy vinculo_clinica_crea on public.identificacion_vinculos for insert to authenticated
with check (current_rol()::text in ('admin','doctora','asistente','gerente') and creado_por in(select id from public.usuarios where auth_uid=auth.uid() and activo));

create function public.cancelar_vinculo_ine(p_id uuid) returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if coalesce(current_rol()::text,'') not in ('admin','doctora','asistente','gerente') then raise exception 'Sin permiso.' using errcode='42501'; end if;
 update identificacion_vinculos set cancelado=true where id=p_id and creado_por in(select id from usuarios where auth_uid=auth.uid() and activo);
 if not found then raise exception 'No se encontró el vínculo de esta sesión.'; end if;
end $$;
revoke all on function public.cancelar_vinculo_ine(uuid) from public,anon;
grant execute on function public.cancelar_vinculo_ine(uuid) to authenticated;

-- El código se canjea una sola vez. Repetir la misma solicitud recupera su respuesta.
create function public.canjear_vinculo_ine(p_codigo text,p_token text) returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare vinculo identificacion_vinculos;
begin
 if coalesce(p_token,'') !~ '^[a-f0-9]{64}$' then raise exception 'Vínculo inválido.'; end if;
 select v.* into vinculo from identificacion_vinculos v join usuarios u on u.id=v.creado_por
 where v.codigo_hash=p_codigo and not v.cancelado and v.vence_en>now() and u.activo and u.rol::text in('admin','doctora','asistente','gerente') for update of v;
 if not found or (vinculo.token_hash is not null and vinculo.token_hash<>p_token) then raise exception 'El QR venció o ya se vinculó a otro celular.' using errcode='42501'; end if;
 update identificacion_vinculos set token_hash=p_token,canjeado_en=coalesce(canjeado_en,now()) where id=vinculo.id;
 return vinculo.id;
end $$;

create function public.preparar_carga_ine(p_token text,p_frente text,p_reverso text) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare vinculo identificacion_vinculos;
begin
 if coalesce(p_frente,'') !~ '^[a-f0-9]{64}$' or coalesce(p_reverso,'') !~ '^[a-f0-9]{64}$' then raise exception 'Fotos inválidas.'; end if;
 select v.* into vinculo from identificacion_vinculos v join usuarios u on u.id=v.creado_por
 where v.token_hash=p_token and not v.cancelado and v.vence_en>now() and u.activo and u.rol::text in('admin','doctora','asistente','gerente') for update of v;
 if not found then raise exception 'El vínculo venció o se canceló. Solicita otro QR.' using errcode='42501'; end if;
 if vinculo.hash_frente is not null and (vinculo.hash_frente<>p_frente or vinculo.hash_reverso<>p_reverso) then raise exception 'Ya hay un envío de estas fotos. Reintenta con las mismas imágenes o crea otro QR.'; end if;
 update identificacion_vinculos set hash_frente=p_frente,hash_reverso=p_reverso where id=vinculo.id;
 return jsonb_build_object('id',vinculo.id,'paciente_id',vinculo.paciente_id,'completo',vinculo.completado_en is not null);
end $$;

create function public.completar_carga_ine(p_token text) returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 update identificacion_vinculos v set completado_en=coalesce(completado_en,now())
 where v.token_hash=p_token and not v.cancelado and v.vence_en>now() and v.hash_frente is not null and v.hash_reverso is not null
 and exists(select 1 from usuarios u where u.id=v.creado_por and u.activo and u.rol::text in('admin','doctora','asistente','gerente'));
 if not found then raise exception 'El vínculo venció o se canceló. No se confirmó la carga.' using errcode='42501'; end if;
end $$;
revoke all on function public.canjear_vinculo_ine(text,text),public.preparar_carga_ine(text,text,text),public.completar_carga_ine(text) from public,anon,authenticated;
grant execute on function public.canjear_vinculo_ine(text,text),public.preparar_carga_ine(text,text,text),public.completar_carga_ine(text) to service_role;
create unique index identificacion_token_unico on public.identificacion_vinculos(token_hash) where token_hash is not null;
create index identificacion_paciente on public.identificacion_vinculos(paciente_id);
commit;
