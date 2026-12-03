"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { randomBytes, createHash } from 'node:crypto';
import { BUCKET_IDENTIFICACIONES, MAX_IDENTIFICACION_BYTES, TIPOS_IDENTIFICACION, idPacienteValido, nombreIdentificacionValido, puedeGestionarIdentificacion, validarIdentificacion } from "@/lib/identificacion-paciente";

async function acceso(pacienteId: string) {
  if (!idPacienteValido(pacienteId)) throw new Error("No se encontró el paciente.");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Inicia sesión para consultar identificaciones.");
  const { data: perfil, error } = await supabase.from("usuarios").select("rol").eq("auth_uid", user.id).single();
  if (error || !puedeGestionarIdentificacion(perfil?.rol)) throw new Error("Tu usuario no tiene acceso a identificaciones de pacientes.");
  const { data: paciente, error: errorPaciente } = await supabase.from("pacientes").select("id").eq("id",pacienteId).single();
  if (errorPaciente || !paciente) throw new Error("No se encontró el paciente.");
  return supabase;
}

export async function listarIdentificaciones(pacienteId: string) {
  try {
    const supabase = await acceso(pacienteId);
    const { data, error } = await supabase.storage.from(BUCKET_IDENTIFICACIONES).list(`pacientes/${pacienteId}`, { limit: 100, sortBy: { column: "created_at", order: "desc" } });
    if (error) return { ok: false as const, error: "No se pudo consultar el espacio privado de identificaciones. Pide al administrador revisar su configuración." };
    // Consultar los UUID presentes en la lista, sin perder cargas antiguas por paginación.
    const ids=[...new Set((data??[]).map(d=>/^(?:frente|reverso)-([0-9a-f-]{36})\.jpg$/i.exec(d.name)?.[1]).filter((id):id is string=>!!id&&idPacienteValido(id)))];
    const {data:vinculos,error:errorVinculo}=ids.length?await supabase.from('identificacion_vinculos').select('id,completado_en').eq('paciente_id',pacienteId).in('id',ids):{data:[],error:null};
    if(errorVinculo)return {ok:false as const,error:'No se pudo verificar el estado de las capturas. Actualiza la lista.'};
    const pendientes=new Set((vinculos??[]).filter(v=>!v.completado_en).flatMap(v=>[`frente-${v.id}.jpg`,`reverso-${v.id}.jpg`]));
    return { ok: true as const, archivos: (data ?? []).filter(d => nombreIdentificacionValido(d.name)&&!pendientes.has(d.name)).map(d => ({ nombre: d.name, fecha: d.created_at })) };
  } catch (e) { return { ok: false as const, error: e instanceof Error ? e.message : "No se pudieron consultar las identificaciones." }; }
}

export async function crearVinculoIdentificacion(pacienteId:string) {
  try {
    const db=await acceso(pacienteId);
    const {data:{user}}=await db.auth.getUser();
    const {data:perfil}=await db.from('usuarios').select('id,activo').eq('auth_uid',user!.id).single();
    if(!perfil?.activo)throw new Error('Tu cuenta no tiene acceso.');
    const recientes=await db.from('identificacion_vinculos').select('id',{count:'exact',head:true}).eq('creado_por',perfil.id).gte('creado_en',new Date(Date.now()-60000).toISOString());
    if(recientes.error||Number(recientes.count)>4)throw new Error('Espera un momento antes de crear otro QR.');
    const codigo=randomBytes(32).toString('base64url');
    const {data,error}=await db.from('identificacion_vinculos').insert({paciente_id:pacienteId,creado_por:perfil.id,codigo_hash:createHash('sha256').update(codigo).digest('hex')}).select('id,vence_en').single();
    if(error||!data)throw new Error('No se pudo crear el QR. Intenta de nuevo.');
    return {ok:true as const,id:data.id,codigo,vence:data.vence_en};
  }catch(e){return {ok:false as const,error:e instanceof Error?e.message:'No se pudo vincular el celular.'};}
}
export async function estadoVinculoIdentificacion(pacienteId:string,id:string) {
  try {
    const db=await acceso(pacienteId);
    const {data,error}=await db.from('identificacion_vinculos').select('canjeado_en,completado_en,cancelado,vence_en').eq('id',id).eq('paciente_id',pacienteId).single();
    if(error||!data)throw new Error('No se pudo consultar el vínculo.');
    return {ok:true as const,estado:data};
  }catch(e){return {ok:false as const,error:e instanceof Error?e.message:'No disponible.'};}
}
export async function cancelarVinculoIdentificacion(pacienteId:string,id:string) {
  try {
    const db=await acceso(pacienteId);const r=await db.rpc('cancelar_vinculo_ine',{p_id:id});
    if(r.error)throw new Error('No se pudo cancelar el vínculo.');
    return {ok:true as const};
  }catch(e){return {ok:false as const,error:e instanceof Error?e.message:'No disponible.'};}
}

export async function subirIdentificacion(form: FormData) {
  try {
    const pacienteId = String(form.get("paciente_id") ?? "");
    const supabase = await acceso(pacienteId);
    const tipo = String(form.get("tipo") ?? "");
    if (!Object.hasOwn(TIPOS_IDENTIFICACION, tipo)) throw new Error("Selecciona el tipo de identificación.");
    const file = form.get("archivo");
    if (!(file instanceof File) || !file.size || file.size > MAX_IDENTIFICACION_BYTES) throw new Error("Elige una identificación de hasta 4 MB.");
    const bytes = new Uint8Array(await file.arrayBuffer());
    const formato = validarIdentificacion(file.name, file.type, bytes);
    const nombre = `${tipo}-${crypto.randomUUID()}.${formato.extension}`;
    const { error } = await supabase.storage.from(BUCKET_IDENTIFICACIONES).upload(`pacientes/${pacienteId}/${nombre}`, bytes, { contentType: formato.mime, upsert: false });
    if (error) return { ok: false as const, error: "No se pudo guardar la identificación. Conserva el archivo e intenta de nuevo; si continúa, pide revisar el espacio privado." };
    const anterior = String(form.get('reemplazar') ?? '');
    let aviso = '';
    if (anterior) {
      if (!nombreIdentificacionValido(anterior) || anterior.split('-')[0] !== tipo) aviso = 'La nueva carga se guardó; revisa el archivo anterior antes de eliminarlo.';
      else {
        const borrado = await supabase.storage.from(BUCKET_IDENTIFICACIONES).remove([`pacientes/${pacienteId}/${anterior}`]);
        if (borrado.error || !borrado.data?.length) aviso = 'La nueva carga se guardó, pero no se pudo borrar la anterior. Conservamos ambas para que las revises.';
      }
    }
    revalidatePath(`/pacientes/${pacienteId}`);
    return { ok: true as const, nombre, aviso };
  } catch (e) { return { ok: false as const, error: e instanceof Error ? e.message : "No se pudo cargar la identificación." }; }
}

export async function eliminarIdentificacion(pacienteId: string, nombre: string) {
  try {
    if (!nombreIdentificacionValido(nombre)) throw new Error('Archivo no válido.');
    const supabase = await acceso(pacienteId);
    const { data, error } = await supabase.storage.from(BUCKET_IDENTIFICACIONES).remove([`pacientes/${pacienteId}/${nombre}`]);
    if (error || !data?.length) throw new Error('No se pudo confirmar la eliminación. Actualiza la lista antes de reintentar.');
    revalidatePath(`/pacientes/${pacienteId}`);
    return { ok: true as const };
  } catch (e) { return { ok: false as const, error: e instanceof Error ? e.message : 'No se pudo eliminar.' }; }
}

export async function abrirIdentificacion(pacienteId: string, nombre: string, descargar = true) {
  try {
    if (!nombreIdentificacionValido(nombre)) throw new Error("Archivo no válido.");
    const supabase = await acceso(pacienteId);
    const { data, error } = await supabase.storage.from(BUCKET_IDENTIFICACIONES).createSignedUrl(`pacientes/${pacienteId}/${nombre}`, 60, descargar ? { download: `identificacion.${nombre.split('.').at(-1)}` } : undefined);
    if (error || !data?.signedUrl) throw new Error("No se pudo abrir la identificación. Intenta de nuevo.");
    return { ok: true as const, url: data.signedUrl };
  } catch (e) { return { ok: false as const, error: e instanceof Error ? e.message : "No se pudo abrir la identificación." }; }
}
