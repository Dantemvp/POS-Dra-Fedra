-- FED-045: reversa manual, solo con autorización. Registrar como migración nueva.
-- Definición productiva capturada antes del cambio, sin datos de pacientes.
begin;
CREATE OR REPLACE FUNCTION public.validar_fase_receta()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
end $function$;
commit;
