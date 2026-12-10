-- FED-045: el grupo de archivo y la etiqueta impresa son independientes.
-- No cambia filas existentes, políticas ni la protección del origen histórico.
begin;
create or replace function public.validar_fase_receta() returns trigger language plpgsql set search_path=public,pg_temp as $$
declare etiqueta text;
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
 if new.fase is null or new.fase<1
   or etiqueta !~* '\m[1-9][0-9]*\s+d(i|í)as?\M' then
   raise exception 'Selecciona la fase y escribe su duración.' using errcode='22023';
 end if;
 return new;
end $$;
commit;
