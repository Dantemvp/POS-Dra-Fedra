begin;
alter table public.usuarios add column usuario text;
alter table public.usuarios add constraint usuario_acceso_formato check(usuario is null or usuario ~ '^[a-z][a-z0-9._-]{2,31}$');
create unique index usuarios_acceso_unico on public.usuarios(usuario) where usuario is not null;
commit;
