begin;
create function public.validar_fase_receta() returns trigger language plpgsql set search_path=public,pg_temp as $$
declare etiqueta text; numero text;
begin
 if tg_op='UPDATE' then
   if old.es_historico and new.es_historico then return new; end if;
   if new.es_historico is distinct from old.es_historico and current_user not in ('postgres','service_role') then
     raise exception 'El origen histórico solo lo define el importador autorizado.' using errcode='42501';
   end if;
 end if;
 if new.es_historico then
   if current_user in ('postgres','service_role') then return new; end if;
   raise exception 'No se puede crear una receta histórica desde la captura.' using errcode='42501';
 end if;
 etiqueta := coalesce(new.ajustes_impresion->>'fase_texto','');
 numero := substring(etiqueta from '(?i)^\s*FASE\s+(\d+)\M');
 if new.fase is null or new.fase<1 or numero is null or numero::int<>new.fase
   or etiqueta !~* '\m[1-9][0-9]*\s+d(i|í)as?\M' then
   raise exception 'Revisa la fase y su duración. La selección y el texto impreso deben coincidir.' using errcode='22023';
 end if;
 return new;
end $$;
create trigger receta_fase_requerida before insert or update of fase,ajustes_impresion,es_historico on public.recetas for each row execute function public.validar_fase_receta();

create function public.crear_receta_revisada(p_paciente uuid,p_fase int,p_items jsonb,p_metricas jsonb,p_etiqueta text)
returns uuid language plpgsql security invoker set search_path=public,pg_temp as $$
declare nueva uuid; it jsonb; posicion int:=0;
begin
 if coalesce(current_rol()::text,'') not in ('admin','doctora','gerente') then raise exception 'Sin permiso para crear recetas.' using errcode='42501'; end if;
 if p_fase is null or p_fase not between 1 and 5 then raise exception 'Selecciona una fase de 1 a 5.'; end if;
 if p_items is null or jsonb_typeof(p_items)<>'array' or jsonb_array_length(p_items) not between 1 and 50 then raise exception 'La receta debe tener de 1 a 50 medicamentos.'; end if;
 insert into public.recetas(paciente_id,fase,estado,metricas,ajustes_impresion)
 values(p_paciente,p_fase,'emitida',p_metricas,jsonb_build_object('fase_texto',p_etiqueta)) returning id into nueva;
 for it in select * from jsonb_array_elements(p_items) loop
   if coalesce(trim(it->>'medicamento'),'')='' then raise exception 'Medicamento vacío.'; end if;
   insert into public.receta_items(receta_id,producto_id,medicamento,dosis,duracion_dias,indicaciones,orden)
   values(nueva,nullif(it->>'producto_id','')::uuid,trim(it->>'medicamento'),nullif(trim(it->>'dosis'),''),nullif(it->>'duracion_dias','')::int,nullif(trim(it->>'indicaciones'),''),posicion);
   posicion:=posicion+1;
 end loop;
 return nueva;
end $$;
revoke all on function public.crear_receta_revisada(uuid,int,jsonb,jsonb,text) from public,anon;
grant execute on function public.crear_receta_revisada(uuid,int,jsonb,jsonb,text) to authenticated;

-- Cambiar el nombre del medicamento invalida el producto anterior. No se infiere otro.
create function public.desligar_medicamento_editado() returns trigger language plpgsql set search_path=public,pg_temp as $$
begin
 if new.medicamento is distinct from old.medicamento then new.producto_id:=null; end if;
 return new;
end $$;
create trigger receta_producto_editado before update of medicamento on public.receta_items for each row execute function public.desligar_medicamento_editado();

-- V02: lectura de receta solo para cuentas de farmacia activas; sin expediente.
create or replace function public.productos_de_receta(p_folio bigint)
returns table(producto_id uuid,medicamento text) language sql security definer set search_path=public,pg_temp as $$
 select ri.producto_id,ri.medicamento from public.recetas r join public.receta_items ri on ri.receta_id=r.id
 where r.folio=p_folio and current_rol()::text in ('admin','farmacia','gerente') order by ri.orden,ri.id
$$;
revoke all on function public.productos_de_receta(bigint) from public,anon;
grant execute on function public.productos_de_receta(bigint) to authenticated;

-- R04: el título se cambia sin recibir ni sobrescribir los medicamentos.
create function public.renombrar_plantilla_receta(p_id uuid,p_anterior text,p_nombre text)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if coalesce(current_rol()::text,'') not in ('admin','doctora') then raise exception 'Solo Fedra puede cambiar títulos de combinaciones.' using errcode='42501'; end if;
 if length(trim(p_nombre)) not between 1 and 200 then raise exception 'Revisa el título.'; end if;
 update public.plantillas_receta set nombre=trim(p_nombre) where id=p_id and nombre=p_anterior;
 if not found then raise exception 'El título cambió desde que abriste esta pantalla. Actualiza antes de editar.'; end if;
end $$;
revoke all on function public.renombrar_plantilla_receta(uuid,text,text) from public,anon;
grant execute on function public.renombrar_plantilla_receta(uuid,text,text) to authenticated;
commit;
