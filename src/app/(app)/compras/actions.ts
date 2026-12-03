"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { puedeModificarInventario } from "@/lib/permisos-inventario";
import { getUsuarioActual } from "@/lib/auth";

export async function eliminarCompra(id: string): Promise<Result> {
  const u = await getUsuarioActual();
  if (u?.rol !== "admin")
    return { ok: false, error: "Solo el administrador puede eliminar compras." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("eliminar_compra", { p_compra: id });
  if (error) return { ok: false, error: error.message };
  revalidatePath("/compras");
  revalidatePath("/inventario");
  return { ok: true };
}

export type ItemCompra = {
  producto_id: string;
  cantidad: string;
  costo: string;
  lote: string;
  caducidad: string;
};

export type Result = { ok: boolean; error?: string };

export async function registrarCompra(
  proveedor: string,
  factura: string,
  fecha: string,
  items: ItemCompra[],
): Promise<Result> {
  const usuario = await getUsuarioActual();
  if (!puedeModificarInventario(usuario?.rol)) return { ok: false, error: "Solo Fedra puede recibir mercancía. Usa Registrar gasto para capturar la factura sin cambiar existencias." };
  const supabase = await createClient();

  const limpios = items.filter(
    (i) => i.producto_id && Number(i.cantidad) > 0,
  );
  if (limpios.length === 0)
    return { ok: false, error: "Agrega al menos un producto con cantidad." };

  const { error } = await supabase.rpc("registrar_compra", {
    p_proveedor: proveedor || "",
    p_factura: factura || "",
    p_fecha: fecha || null,
    p_items: limpios.map((i) => ({
      producto_id: i.producto_id,
      cantidad: i.cantidad,
      costo: i.costo,
      lote: i.lote,
      caducidad: i.caducidad,
    })),
  });

  if (error) return { ok: false, error: error.message };
  revalidatePath("/compras");
  revalidatePath("/inventario");
  return { ok: true };
}

export async function registrarGasto(_prev: Result, form: FormData): Promise<Result> {
 const usuario = await getUsuarioActual();
 if (!usuario) return {ok:false,error:'Inicia sesión para registrar gastos.'};
 const importe = Number(form.get('importe'));
 const proveedor = String(form.get('proveedor') ?? '').trim();
 const fecha = String(form.get('fecha') ?? '');
 if (!proveedor || proveedor.length>200 || !/^\d{4}-\d{2}-\d{2}$/.test(fecha) || !Number.isFinite(importe) || importe<=0 || importe>100000000 || Math.abs(importe*100-Math.round(importe*100))>0.00001) return {ok:false,error:'Revisa proveedor, fecha e importe del gasto.'};
 const db=await createClient();
 const {data:perfil}=await db.from('usuarios').select('id,activo').eq('auth_uid',usuario.authUid).single();
 if (!perfil?.activo) return {ok:false,error:'Cuenta sin acceso.'};
 const {error}=await db.from('gastos_farmacia').insert({proveedor,fecha,importe,factura:String(form.get('factura')??'').trim().slice(0,200)||null,usuario_id:perfil.id});
 if(error) return {ok:false,error:'No se pudo guardar el gasto. Revisa si ya aparece antes de reintentar.'};
 revalidatePath('/compras'); return {ok:true};
}
