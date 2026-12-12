-- FED-046: pregunta opcional para captura clínica y formulario del paciente.
-- No copia datos de pacientes ni cambia respuestas/historias existentes.
begin;
do $$
declare
  tipo uuid;
  cantidad integer;
  existente public.campos_historia%rowtype;
  siguiente integer;
begin
  select count(*) into cantidad from public.tipos_historia
    where nombre = 'Historia Clínica (NOM-004)' and activo;
  if cantidad <> 1 then
    raise exception 'La plantilla clínica activa es inexistente o ambigua.';
  end if;
  select id into tipo from public.tipos_historia
    where nombre = 'Historia Clínica (NOM-004)' and activo;

  select count(*) into cantidad from public.campos_historia
    where tipo_historia_id = tipo
      and translate(lower(btrim(etiqueta)), 'ó', 'o') in ('direccion', 'domicilio');
  if cantidad > 1 then
    raise exception 'La dirección ya tiene preguntas duplicadas. Revisar sin sobrescribir.';
  end if;
  if cantidad = 1 then
    select * into existente from public.campos_historia
      where tipo_historia_id = tipo
        and translate(lower(btrim(etiqueta)), 'ó', 'o') in ('direccion', 'domicilio');
    if translate(lower(btrim(existente.etiqueta)), 'ó', 'o') <> 'direccion'
      or existente.seccion is distinct from 'I. Identificación'
      or existente.tipo_dato is distinct from 'texto'
      or existente.requerido is distinct from false
      or existente.oculto is distinct from false
      or existente.opciones is not null
      or existente.valor_default is not null
      or existente.depende_de is not null
      or existente.depende_valor is not null
      or existente.solo_sexo is not null
      or existente.rol is not null then
      raise exception 'La dirección existente tiene una configuración distinta. No se modificó.';
    end if;
  else
    select coalesce(max(orden), 0) + 10 into siguiente from public.campos_historia
      where tipo_historia_id = tipo and seccion = 'I. Identificación';
    insert into public.campos_historia
      (tipo_historia_id, etiqueta, tipo_dato, opciones, orden, requerido,
       seccion, oculto, valor_default, depende_de, depende_valor, solo_sexo, rol)
      values (tipo, 'Dirección', 'texto', null, siguiente, false,
        'I. Identificación', false, null, null, null, null, null);
  end if;
end $$;
comment on column public.pacientes.direccion is
  'Domicilio opcional en el alta y la ficha del paciente. No se completa automáticamente desde la historia clínica.';
commit;
