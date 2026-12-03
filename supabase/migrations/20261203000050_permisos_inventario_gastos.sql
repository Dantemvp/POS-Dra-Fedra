-- A02: permisos efectivos. Aplicar solo junto con la versión revisada.
begin;
create or replace function public.current_rol() returns rol_usuario
language sql stable security definer set search_path=public,pg_temp as $$
 select rol from public.usuarios where auth_uid=auth.uid() and activo limit 1
$$;
-- El cliente puede consultar existencias; solo la doctora/administración escribe.
drop policy if exists farmacia_lotes on public.lotes;
drop policy if exists gerente_lotes on public.lotes;
create policy inventario_lectura_lotes on public.lotes for select to authenticated using (current_rol() is not null);
create policy doctora_gestiona_lotes on public.lotes for all to authenticated using (current_rol()::text='doctora') with check (current_rol()::text='doctora');
drop policy if exists farmacia_movimientos_inv on public.movimientos_inv;
drop policy if exists gerente_movimientos_inv on public.movimientos_inv;
create policy inventario_lectura_movimientos_inv on public.movimientos_inv for select to authenticated using (current_rol()::text in ('admin','doctora'));
create policy doctora_gestiona_movimientos_inv on public.movimientos_inv for all to authenticated using (current_rol()::text='doctora') with check (current_rol()::text='doctora');
drop policy if exists farmacia_inserta_productos on public.productos;
drop policy if exists farmacia_actualiza_productos on public.productos;
drop policy if exists gerente_inserta_productos on public.productos;
drop policy if exists gerente_actualiza_productos on public.productos;
create policy doctora_gestiona_productos on public.productos for all to authenticated using (current_rol()::text='doctora') with check (current_rol()::text='doctora');
create policy doctora_lee_audit on public.audit_log for select to authenticated using (current_rol()::text='doctora');
create or replace function public.registrar_venta(
  p_items jsonb,
  p_metodo metodo_pago,
  p_paciente uuid default null,
  p_pagos jsonb default null
)
returns table(venta_id uuid, folio bigint)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_usuario uuid;
  v_venta uuid;
  v_folio bigint;
  v_total numeric := 0;
  it jsonb;
  v_prod uuid;
  v_cant numeric;
  v_precio numeric;
  v_disp numeric;
  agg record;
  lote_rec record;
  restante numeric;
  deducir numeric;
  -- Pagos
  v_pago jsonb;
  v_suma_pagos numeric := 0;
  v_num_pagos int := 0;
  v_metodo_cabecera metodo_pago;
begin
  if coalesce(current_rol()::text,'') not in ('admin','farmacia','gerente') then
    raise exception 'No tienes permiso para vender.' using errcode='42501';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 100 then
    raise exception 'Detalle de venta inválido.';
  end if;
  if exists (select 1 from jsonb_array_elements(p_items) e where
    e->>'producto_id' is null or e->>'cantidad' is null or
    (e->>'cantidad')::numeric <= 0 or (e->>'cantidad')::numeric > 100000 or
    (e->>'cantidad')::numeric <> round((e->>'cantidad')::numeric,2)) then
    raise exception 'Cantidad inválida.';
  end if;
  -- Orden estable para evitar que dos ventas reserven el mismo stock.
  perform id from public.productos where id in (select (e->>'producto_id')::uuid from jsonb_array_elements(p_items) e) order by id for update;
  select id into v_usuario from usuarios where auth_uid = auth.uid();
  if v_usuario is null then
    raise exception 'No se encontró el usuario de la sesión.';
  end if;

  if p_items is null or jsonb_array_length(p_items) = 0 then
    raise exception 'La venta no tiene productos.';
  end if;

  -- Validar stock AGREGANDO la cantidad por producto (renglones repetidos suman).
  for agg in
    select (e->>'producto_id')::uuid as pid,
           sum((e->>'cantidad')::numeric) as cant
    from jsonb_array_elements(p_items) e
    group by 1
  loop
    if agg.cant <= 0 then raise exception 'Cantidad inválida.'; end if;
    select coalesce(sum(cantidad_actual), 0) into v_disp
      from lotes where producto_id = agg.pid;
    if v_disp < agg.cant then
      raise exception 'Stock insuficiente para "%": disponible %, requerido %',
        (select nombre from productos where id = agg.pid), v_disp, agg.cant;
    end if;
  end loop;

  -- Total con precio del catálogo (no del cliente).
  for it in select * from jsonb_array_elements(p_items) loop
    v_prod := (it->>'producto_id')::uuid;
    v_cant := (it->>'cantidad')::numeric;
    select precio_venta into v_precio from productos where id = v_prod and activo = true;
    if v_precio is null then
      raise exception 'Producto no encontrado o inactivo.';
    end if;
    v_total := v_total + v_cant * v_precio;
  end loop;

  -- Resolver método de cabecera y validar pagos mixtos (si vienen).
  if p_pagos is not null and jsonb_array_length(p_pagos) > 0 then
    v_num_pagos := jsonb_array_length(p_pagos);
    for v_pago in select * from jsonb_array_elements(p_pagos) loop
      if (v_pago->>'monto')::numeric <= 0 then
        raise exception 'Cada pago debe tener un monto mayor a cero.';
      end if;
      v_suma_pagos := v_suma_pagos + (v_pago->>'monto')::numeric;
    end loop;
    if abs(v_suma_pagos - v_total) > 0.01 then
      raise exception 'Los pagos suman %, pero el total es %.', v_suma_pagos, v_total;
    end if;
    -- Un solo método → ese método en la cabecera; varios → NULL (mixto).
    if v_num_pagos = 1 then
      v_metodo_cabecera := (p_pagos->0->>'metodo')::metodo_pago;
    else
      v_metodo_cabecera := null;
    end if;
  else
    v_metodo_cabecera := p_metodo;
  end if;

  -- Cabecera de venta
  insert into ventas (paciente_id, usuario_id, subtotal, total, metodo_pago, estado)
  values (p_paciente, v_usuario, v_total, v_total, v_metodo_cabecera, 'pagada')
  returning id, ventas.folio into v_venta, v_folio;

  -- Detalle + descuento de inventario (FIFO) + movimientos
  for it in select * from jsonb_array_elements(p_items) loop
    v_prod := (it->>'producto_id')::uuid;
    v_cant := (it->>'cantidad')::numeric;
    select precio_venta into v_precio from productos where id = v_prod;

    insert into venta_items (venta_id, producto_id, cantidad, precio_unit)
    values (v_venta, v_prod, v_cant, v_precio);

    restante := v_cant;
    for lote_rec in
      select id, cantidad_actual from lotes
      where producto_id = v_prod and cantidad_actual > 0
      order by caducidad asc nulls last, creado_en asc for update
    loop
      exit when restante <= 0;
      deducir := least(restante, lote_rec.cantidad_actual);
      update lotes set cantidad_actual = cantidad_actual - deducir where id = lote_rec.id;
      insert into movimientos_inv (producto_id, lote_id, tipo, cantidad, motivo, referencia_id, usuario_id)
      values (v_prod, lote_rec.id, 'salida', deducir, 'Venta', v_venta::text, v_usuario);
      restante := restante - deducir;
    end loop;
  end loop;

  -- Pagos: uno por método si es mixto; si no, un solo pago con el total.
  if p_pagos is not null and jsonb_array_length(p_pagos) > 0 then
    for v_pago in select * from jsonb_array_elements(p_pagos) loop
      insert into pagos (venta_id, monto, metodo)
      values (v_venta, (v_pago->>'monto')::numeric, (v_pago->>'metodo')::metodo_pago);
    end loop;
  else
    insert into pagos (venta_id, monto, metodo) values (v_venta, v_total, p_metodo);
  end if;

  return query select v_venta, v_folio;
end;
$$;

revoke all on function public.registrar_venta(jsonb,metodo_pago,uuid,jsonb) from public,anon;
grant execute on function public.registrar_venta(jsonb,metodo_pago,uuid,jsonb) to authenticated;
create or replace function public.registrar_entrada_inventario(
  p_producto_id uuid,
  p_cantidad numeric,
  p_lote text default null,
  p_caducidad date default null,
  p_costo numeric default null
)
returns uuid
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_usuario_id uuid;
  v_lote_id uuid;
begin
  if coalesce(current_rol()::text,'') not in ('admin', 'doctora') then
    raise exception 'No tienes permiso para registrar entradas de inventario.' using errcode = '42501';
  end if;

  if p_producto_id is null then
    raise exception 'Falta el producto.' using errcode = '22023';
  end if;

  if p_cantidad is null or p_cantidad <= 0 then
    raise exception 'La cantidad debe ser mayor a 0.' using errcode = '22023';
  end if;

  if p_costo is not null and p_costo < 0 then
    raise exception 'El costo no puede ser negativo.' using errcode = '22023';
  end if;

  perform 1
  from public.productos
  where id = p_producto_id and activo
  for update;

  if not found then
    raise exception 'No se encontró un producto activo.' using errcode = 'P0002';
  end if;

  select id into v_usuario_id
  from public.usuarios
  where auth_uid = auth.uid();

  if v_usuario_id is null then
    raise exception 'No se encontró el usuario.' using errcode = '42501';
  end if;

  insert into public.lotes (
    producto_id,
    lote,
    caducidad,
    cantidad_actual,
    costo
  ) values (
    p_producto_id,
    nullif(trim(coalesce(p_lote, '')), ''),
    p_caducidad,
    p_cantidad,
    p_costo
  )
  returning id into v_lote_id;

  insert into public.movimientos_inv (
    producto_id,
    lote_id,
    tipo,
    cantidad,
    motivo,
    usuario_id
  ) values (
    p_producto_id,
    v_lote_id,
    'entrada',
    p_cantidad,
    'Entrada de inventario',
    v_usuario_id
  );

  return v_lote_id;
end;
$$;

revoke all on function public.registrar_entrada_inventario(uuid, numeric, text, date, numeric)
  from public, anon;
grant execute on function public.registrar_entrada_inventario(uuid, numeric, text, date, numeric)
  to authenticated;
create or replace function public.registrar_compra(
  p_proveedor text,
  p_factura text,
  p_fecha date,
  p_items jsonb   -- [{"producto_id":uuid,"cantidad":n,"costo":n,"lote":"","caducidad":""}]
)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_usuario uuid;
  v_prov uuid;
  v_compra uuid;
  v_total numeric := 0;
  it jsonb;
  v_lote uuid;
  v_prod uuid;
  v_cant numeric;
  v_costo numeric;
begin
  if coalesce(current_rol()::text,'') not in ('admin','doctora') then raise exception 'Esta compra recibe mercancía. Solo Fedra puede aumentar existencias.' using errcode='42501'; end if;
  select id into v_usuario from usuarios where auth_uid = auth.uid();
  if v_usuario is null then raise exception 'No se encontró el usuario.'; end if;
  if p_items is null or jsonb_array_length(p_items) = 0 then
    raise exception 'La compra no tiene productos.';
  end if;

  if coalesce(trim(p_proveedor), '') <> '' then
    select id into v_prov from proveedores where nombre = trim(p_proveedor) limit 1;
    if v_prov is null then
      insert into proveedores (nombre) values (trim(p_proveedor)) returning id into v_prov;
    end if;
  end if;

  for it in select * from jsonb_array_elements(p_items) loop
    v_total := v_total
      + coalesce((it->>'cantidad')::numeric, 0) * coalesce(nullif(it->>'costo','')::numeric, 0);
  end loop;

  insert into compras (proveedor_id, factura, fecha, total, usuario_id)
  values (v_prov, nullif(trim(coalesce(p_factura, '')), ''), coalesce(p_fecha, current_date), v_total, v_usuario)
  returning id into v_compra;

  for it in select * from jsonb_array_elements(p_items) loop
    v_prod := (it->>'producto_id')::uuid;
    v_cant := nullif(it->>'cantidad','')::numeric;
    v_costo := nullif(it->>'costo','')::numeric;
    if v_prod is null or v_cant is null or v_cant <= 0 then continue; end if;

    insert into lotes (producto_id, lote, caducidad, cantidad_actual, costo)
    values (v_prod, nullif(it->>'lote',''), nullif(it->>'caducidad','')::date, v_cant, v_costo)
    returning id into v_lote;

    insert into compra_items (compra_id, producto_id, lote_id, cantidad, costo_unit)
    values (v_compra, v_prod, v_lote, v_cant, v_costo);

    insert into movimientos_inv (producto_id, lote_id, tipo, cantidad, motivo, referencia_id, usuario_id)
    values (v_prod, v_lote, 'entrada', v_cant, 'Compra', v_compra::text, v_usuario);
  end loop;

  return v_compra;
end;
$$;

create or replace function public.cancelar_venta(p_venta uuid)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_usuario uuid;
  v_estado estado_venta;
  mov record;
begin
  if coalesce(current_rol()::text,'') not in ('admin','doctora') then raise exception 'Solo Fedra puede autorizar devoluciones.' using errcode='42501'; end if;
  select id into v_usuario from usuarios where auth_uid = auth.uid();
  if v_usuario is null then raise exception 'No se encontró el usuario.'; end if;

  select estado into v_estado from ventas where id = p_venta for update;
  if v_estado is null then raise exception 'Venta no encontrada.'; end if;
  if v_estado <> 'pagada' then raise exception 'La venta no está activa.'; end if;

  -- Revertir cada salida de inventario de esta venta
  for mov in
    select lote_id, cantidad, producto_id
    from movimientos_inv
    where referencia_id = p_venta::text and tipo = 'salida'
  loop
    if mov.lote_id is not null then
      update lotes set cantidad_actual = cantidad_actual + mov.cantidad
      where id = mov.lote_id;
    end if;
    insert into movimientos_inv (producto_id, lote_id, tipo, cantidad, motivo, referencia_id, usuario_id)
    values (mov.producto_id, mov.lote_id, 'entrada', mov.cantidad, 'Cancelación de venta', p_venta::text, v_usuario);
  end loop;

  update ventas set estado = 'cancelada' where id = p_venta;
end;
$$;

-- Registra una compra a proveedor: crea proveedor (si nuevo), compra, items,
-- lotes y movimientos de entrada. Todo en una transacción.

drop policy if exists farmacia_ventas on public.ventas;
drop policy if exists gerente_ventas on public.ventas;
create policy ventas_consulta_ventas on public.ventas for select to authenticated using(current_rol()::text in ('admin','doctora','farmacia','gerente'));
drop policy if exists farmacia_venta_items on public.venta_items;
drop policy if exists gerente_venta_items on public.venta_items;
create policy ventas_consulta_venta_items on public.venta_items for select to authenticated using(current_rol()::text in ('admin','doctora','farmacia','gerente'));
drop policy if exists farmacia_pagos on public.pagos;
drop policy if exists gerente_pagos on public.pagos;
create policy ventas_consulta_pagos on public.pagos for select to authenticated using(current_rol()::text in ('admin','doctora','farmacia','gerente'));

-- D01 queda abierto: capturar un gasto no recibe mercancía ni altera lotes.
create table public.gastos_farmacia (
 id uuid primary key default gen_random_uuid(), proveedor text not null,
 factura text, fecha date not null, importe numeric(12,2) not null check(importe>0),
 usuario_id uuid not null references public.usuarios(id), creado_en timestamptz not null default now()
);
alter table public.gastos_farmacia enable row level security;
create policy gastos_lectura on public.gastos_farmacia for select to authenticated using(current_rol()::text in ('admin','doctora','farmacia','gerente','asistente'));
create policy gastos_captura on public.gastos_farmacia for insert to authenticated with check(current_rol()::text in ('admin','doctora','farmacia','gerente','asistente') and usuario_id in (select id from public.usuarios where auth_uid=auth.uid() and activo));
grant select,insert on public.gastos_farmacia to authenticated;
commit;
