"use server";

import { errorFaseReceta } from "@/lib/fase-receta";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { limpiarAjustes, MAX_TEXTO_FASE, type AjustesImpresionReceta } from "./ajustes-impresion";

export type ItemReceta = {
  medicamento: string;
  dosis: string;
  duracion_dias: number | null;
  indicaciones: string;
  // Si el medicamento coincide con un producto del inventario, se liga su id
  // para que la farmacia lo cargue al escanear el folio de la receta.
  producto_id?: string | null;
};

export type Result = { ok: boolean; error?: string; id?: string };

export type ItemRecetaEditable = Omit<ItemReceta, "producto_id"> & { id: string | null };

export async function guardarReceta(
  recetaId: string,
  fase: number | null,
  items: ItemRecetaEditable[],
  ajustes: AjustesImpresionReceta,
): Promise<Result> {
  const faseError = errorFaseReceta(fase, ajustes.fase_texto);
  if (faseError) return {ok:false,error:faseError};
  const supabase = await createClient();
  const limpios = items
    .map((item) => ({
      id: item.id,
      medicamento: item.medicamento.trim(),
      dosis: item.dosis.trim(),
      duracion_dias: item.duracion_dias,
      indicaciones: item.indicaciones.trim(),
    }))
    .filter((item) => item.medicamento !== "");

  if (!recetaId) return { ok: false, error: "No se encontró la receta." };
  if (limpios.length === 0) return { ok: false, error: "La receta debe conservar al menos un medicamento." };
  if (limpios.length > 50) return { ok: false, error: "La receta supera el máximo de 50 medicamentos." };

  const { error } = await supabase.rpc("editar_receta", {
    p_receta_id: recetaId,
    p_fase: fase,
    p_items: limpios,
    p_ajustes: limpiarAjustes(ajustes),
  });

  if (error) return { ok: false, error: error.message };
  revalidatePath(`/recetas/${recetaId}`);
  revalidatePath("/recetas");
  return { ok: true, id: recetaId };
}

// Devuelve los datos del último InBody guardado del paciente (para pre-cargar receta).
export async function ultimoInBody(
  pacienteId: string,
): Promise<{ ok: boolean; datos?: Record<string, unknown>; fecha?: string; error?: string }> {
  const supabase = await createClient();
  const { data: tipo } = await supabase
    .from("tipos_historia")
    .select("id")
    .eq("nombre", "InBody")
    .maybeSingle();
  if (!tipo) return { ok: false, error: "No existe el tipo InBody." };

  const { data } = await supabase
    .from("historias_clinicas")
    .select("datos, fecha")
    .eq("paciente_id", pacienteId)
    .eq("tipo_historia_id", tipo.id)
    .order("fecha", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!data)
    return { ok: false, error: "Este paciente no tiene un InBody guardado." };
  return {
    ok: true,
    datos: data.datos as Record<string, unknown>,
    fecha: data.fecha as string,
  };
}

export async function crearReceta(
  pacienteId: string,
  fase: number | null,
  items: ItemReceta[],
  metricas: Record<string, string> = {},
  // Etiqueta que trae la plantilla ("FASE 1: 30 días"). Se guarda para que la
  // receta imprima el texto de la doctora y no uno armado con el número.
  faseTexto: string | null = null,
): Promise<Result> {
  const faseError = errorFaseReceta(fase,faseTexto);
  if (faseError) return {ok:false,error:faseError};
  const supabase = await createClient();

  const limpios = items.filter((i) => i.medicamento.trim() !== "");
  if (!pacienteId) return { ok: false, error: "Selecciona un paciente." };
  if (limpios.length === 0)
    return { ok: false, error: "Agrega al menos un medicamento." };

  const metricasLimpias = Object.fromEntries(
    Object.entries(metricas).filter(([, v]) => v !== "" && v != null),
  );

  const {data:id,error} = await supabase.rpc('crear_receta_revisada',{
    p_paciente:pacienteId,p_fase:fase,p_etiqueta:faseTexto?.trim().slice(0,MAX_TEXTO_FASE),
    p_metricas:Object.keys(metricasLimpias).length ? metricasLimpias : null,
    p_items:limpios.map(i=>({...i,medicamento:i.medicamento.trim(),dosis:i.dosis.trim(),indicaciones:i.indicaciones.trim()})),
  });
  if(error) return {ok:false,error:error.message};
  revalidatePath("/recetas");
  return { ok: true, id };
}

export async function renombrarPlantilla(id:string,anterior:string,nombre:string):Promise<Result> {
 const db=await createClient();
 const {error}=await db.rpc('renombrar_plantilla_receta',{p_id:id,p_anterior:anterior,p_nombre:nombre.trim()});
 if(error)return {ok:false,error:error.message};
 revalidatePath('/recetas');return {ok:true};
}
