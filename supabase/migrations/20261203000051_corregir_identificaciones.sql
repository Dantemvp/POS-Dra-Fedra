begin;
create policy identificaciones_clinica_elimina on storage.objects for delete to authenticated
using (
 bucket_id='identificaciones-pacientes'
 and public.current_rol()::text in ('admin','doctora','asistente','gerente')
 and name ~ '^pacientes/[0-9a-f-]{36}/(frente|reverso|tutor|otra)-[0-9a-f-]{36}\.(jpg|png|webp|pdf)$'
 and exists (select 1 from public.pacientes p where p.id::text=split_part(name,'/',2))
);
commit;
