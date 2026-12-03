"use server";

import { CLAVE_ORIGINAL_INBODY, rutaInBodyValida, validarDatosInBody } from "@/lib/inbody-datos";
import { puedeGestionarIdentificacion } from "@/lib/identificacion-paciente";
import { fechaNacimientoValida } from "@/lib/fecha-nacimiento";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { prepararCamposHistoria, validarMultiplesHistoria } from "@/lib/historia-campos";
import { puedeEditarPaciente, validarEdicionPaciente } from "@/lib/paciente-edicion";

export type Result = { ok: boolean; error?: string; id?: string };

export async function editarPaciente(
  pacienteId: string,
  anterior: { nombre: string; apellidos: string | null; telefono_wpp: string | null; fecha_nac?: string | null; sexo?: string | null; email?: string | null; direccion?: string | null },
  entrada: Record<string, unknown>,
): Promise<Result> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Inicia sesión para editar." };
  const { data: perfil } = await supabase.from("usuarios").select("rol").eq("auth_uid", user.id).single();
  if (!puedeEditarPaciente(perfil?.rol)) return { ok: false, error: "No tienes permiso para editar pacientes." };
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(pacienteId)) {
    return { ok: false, error: "Paciente inválido." };
  }
  const validado = validarEdicionPaciente(entrada);
  if (!validado.ok) return validado;
  let consulta = supabase.from("pacientes").update(validado.datos).eq("id", pacienteId).eq("nombre", anterior.nombre);
  consulta = anterior.apellidos === null ? consulta.is("apellidos", null) : consulta.eq("apellidos", anterior.apellidos);
  consulta = anterior.telefono_wpp === null ? consulta.is("telefono_wpp", null) : consulta.eq("telefono_wpp", anterior.telefono_wpp);
  if (Object.hasOwn(anterior,"fecha_nac")) consulta = anterior.fecha_nac == null ? consulta.is("fecha_nac",null) : consulta.eq("fecha_nac",anterior.fecha_nac);
  for (const campo of ['sexo','email','direccion'] as const) {
    if (Object.hasOwn(anterior,campo)) consulta = anterior[campo] == null ? consulta.is(campo,null) : consulta.eq(campo,anterior[campo]);
  }
  const { data, error } = await consulta.select("id").maybeSingle();
  if (error) return { ok: false, error: "No se pudieron guardar los datos. Intenta de nuevo." };
  if (!data) return { ok: false, error: "Los datos cambiaron desde que abriste el expediente. Recarga y vuelve a revisar." };
  revalidatePath(`/pacientes/${pacienteId}`);
  revalidatePath("/pacientes");
  revalidatePath("/agenda");
  return { ok: true, id: data.id };
}

type CampoHistoria = {
  id: string;
  requerido: boolean;
  etiqueta: string;
  tipo_dato: string;
  opciones: string[] | null;
  seccion: string | null;
};

function estaVacio(valor: unknown): boolean {
  return (
    valor === undefined ||
    valor === null ||
    (typeof valor === "string" && valor.trim() === "") ||
    (Array.isArray(valor) && valor.length === 0)
  );
}

async function validarDatosHistoria(
  supabase: Awaited<ReturnType<typeof createClient>>,
  tipoHistoriaId: string,
  datos: Record<string, unknown>,
  pacienteId: string,
  previos: Record<string, unknown> = {},
): Promise<{ ok: true; datos: Record<string, unknown> } | { ok: false; error: string }> {
  const { data: tipo, error: tipoError } = await supabase.from('tipos_historia').select('nombre').eq('id',tipoHistoriaId).single();
  if(tipoError||!tipo)return {ok:false,error:'No se encontró el tipo de historia.'};
  if(tipo.nombre==='InBody') {
    const validado=validarDatosInBody(datos,pacienteId,previos);
    if(!validado.ok)return validado;
    const original=validado.datos[CLAVE_ORIGINAL_INBODY];
    if(typeof original==='string'&&original!==previos[CLAVE_ORIGINAL_INBODY]) {
      const nombre=original.split('/').at(-1)!;
      const archivos=await supabase.storage.from('archivos').list(`inbody/${pacienteId}`,{search:nombre,limit:100});
      if(archivos.error||!archivos.data?.some(a=>a.name===nombre))return {ok:false,error:'No se encontró el original InBody. Conserva el archivo y vuelve a cargarlo.'};
    }
    return validado;
  }
  const { data: campos, error } = await supabase
    .from("campos_historia")
    .select("id, requerido, etiqueta, tipo_dato, opciones, seccion")
    .eq("tipo_historia_id", tipoHistoriaId);
  if (error) return { ok: false, error: "No se pudo validar la plantilla de historia." };

  if (!campos?.length && Object.keys(datos).length) return {ok:false,error:"La plantilla no tiene campos configurados. No se guardaron respuestas vacías."};
  const definiciones = prepararCamposHistoria((campos ?? []) as CampoHistoria[]);
  const errorMultiples = validarMultiplesHistoria(definiciones, datos, previos);
  if (errorMultiples) return { ok: false, error: errorMultiples };
  const permitidos = new Set(definiciones.map((campo) => campo.id));
  const faltante = definiciones.find(
    (campo) => campo.requerido && estaVacio(datos[campo.id]),
  );
  if (faltante) return { ok: false, error: "Completa los campos obligatorios." };

  return {
    ok: true,
    datos: Object.fromEntries(
      Object.entries(datos).filter(([clave]) => permitidos.has(clave)),
    ),
  };
}

// Marca/desmarca si el paciente ya dejó reseña en Google Maps.
export async function marcarReviewGoogle(
  pacienteId: string,
  valor: boolean,
): Promise<Result> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("pacientes")
    .update({ review_google: valor })
    .eq("id", pacienteId);
  if (error) return { ok: false, error: error.message };
  revalidatePath(`/pacientes/${pacienteId}`);
  return { ok: true };
}

async function usuarioId(supabase: Awaited<ReturnType<typeof createClient>>) {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase
    .from("usuarios")
    .select("id")
    .eq("auth_uid", user.id)
    .single();
  return data?.id ?? null;
}

export async function crearPaciente(
  _prev: Result,
  formData: FormData,
): Promise<Result> {
  const supabase = await createClient();
  const uid = await usuarioId(supabase);

  const nombre = String(formData.get("nombre") ?? "").trim();
  if (!nombre) return { ok: false, error: "El nombre es obligatorio." };

  const nacimiento = String(formData.get("fecha_nac") ?? "");
  if (nacimiento && !fechaNacimientoValida(nacimiento)) return { ok: false, error: "Revisa el día, mes y año de nacimiento." };

  // COFEPRIS exige domicilio para vender medicamento controlado.
  const direccion = String(formData.get("direccion") ?? "").trim();
  if (!direccion) return { ok: false, error: "La dirección es obligatoria." };

  const { data, error } = await supabase
    .from("pacientes")
    .insert({
      nombre,
      apellidos: String(formData.get("apellidos") ?? "").trim() || null,
      fecha_nac: String(formData.get("fecha_nac") ?? "") || null,
      sexo: String(formData.get("sexo") ?? "") || null,
      telefono_wpp: String(formData.get("telefono_wpp") ?? "").trim() || null,
      email: String(formData.get("email") ?? "").trim() || null,
      direccion,
      creado_por: uid,
    })
    .select("id")
    .single();

  if (error) return { ok: false, error: error.message };
  revalidatePath("/pacientes");
  return { ok: true, id: data.id };
}

export async function crearHistoria(
  pacienteId: string,
  tipoHistoriaId: string,
  datos: Record<string, unknown>,
): Promise<Result> {
  const supabase = await createClient();
  const uid = await usuarioId(supabase);
  if (!uid) return {ok:false,error:"Inicia sesión para guardar la historia."};

  const validacion = await validarDatosHistoria(supabase, tipoHistoriaId, datos, pacienteId);
  if (!validacion.ok) return validacion;

  if (validacion.datos[CLAVE_ORIGINAL_INBODY]) {
    const {data:id,error}=await supabase.rpc('guardar_inbody_original',{p_paciente:pacienteId,p_tipo:tipoHistoriaId,p_datos:validacion.datos});
    if(error)return {ok:false,error:error.message};
    revalidatePath(`/pacientes/${pacienteId}`);return {ok:true,id};
  }
  const { error } = await supabase.from("historias_clinicas").insert({
    paciente_id: pacienteId,
    tipo_historia_id: tipoHistoriaId,
    datos: validacion.datos,
    doctora_id: uid,
  });

  if (error) return { ok: false, error: error.message };
  revalidatePath(`/pacientes/${pacienteId}`);
  return { ok: true };
}

// Actualiza los datos de una historia clínica ya guardada (edición).
export async function actualizarHistoria(
  historiaId: string,
  datos: Record<string, unknown>,
  pacienteId: string,
): Promise<Result> {
  const supabase = await createClient();
  const { data: historia, error: historiaError } = await supabase
    .from("historias_clinicas")
    .select("tipo_historia_id, paciente_id, datos")
    .eq("id", historiaId)
    .single();
  if (historiaError || !historia)
    return { ok: false, error: "No se encontró la historia clínica." };

  if (Object.hasOwn(datos,CLAVE_ORIGINAL_INBODY) && datos[CLAVE_ORIGINAL_INBODY] !== historia.datos?.[CLAVE_ORIGINAL_INBODY])
    return {ok:false,error:'El original del estudio se conserva. Puedes corregir sus mediciones.'};

  const validacion = await validarDatosHistoria(
    supabase,
    historia.tipo_historia_id,
    datos,
    historia.paciente_id,
    historia.datos ?? {},
  );
  if (!validacion.ok) return validacion;

  const { error } = await supabase
    .from("historias_clinicas")
    .update({ datos: validacion.datos })
    .eq("id", historiaId);
  if (error) return { ok: false, error: error.message };
  revalidatePath(`/pacientes/${historia.paciente_id ?? pacienteId}`);
  return { ok: true };
}

// Elimina una historia clínica. SOLO admin (acción destructiva).
export async function eliminarHistoria(
  historiaId: string,
  pacienteId: string,
): Promise<Result> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Sin sesión." };

  const { data: u } = await supabase
    .from("usuarios")
    .select("rol")
    .eq("auth_uid", user.id)
    .single();
  if (u?.rol !== "admin")
    return { ok: false, error: "Solo el administrador puede eliminar." };

  const { error } = await supabase
    .from("historias_clinicas")
    .delete()
    .eq("id", historiaId);
  if (error) return { ok: false, error: error.message };

  revalidatePath(`/pacientes/${pacienteId}`);
  return { ok: true };
}

// URL firmada para ver un documento guardado (ej. foto del InBody).
export async function urlDocumento(
  path: string,
): Promise<{ ok: boolean; url?: string; error?: string }> {
  const supabase = await createClient();
  const acceso=await accesoOriginalInBody(supabase,path);
  if(!acceso.ok)return acceso;
  const { data, error } = await supabase.storage
    .from("archivos")
    .createSignedUrl(path, 3600);
  if (error || !data?.signedUrl)
    return { ok: false, error: error?.message ?? "No disponible." };
  return { ok: true, url: data.signedUrl };
}

export type InBodyDatos = Record<string, number | string | null>;

// Lee una foto de reporte InBody (ya subida al Storage) con OpenAI visión
// y devuelve las métricas extraídas. El usuario confirma antes de guardar.
export async function extraerInBody(
  path: string,
): Promise<{ ok: boolean; error?: string; datos?: InBodyDatos }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Sin sesión." };

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return { ok: false, error: "Falta configurar OPENAI_API_KEY." };

  // Descargar la imagen y enviarla en base64 (más robusto que una URL)
  const { data: blob, error: dlErr } = await supabase.storage
    .from("archivos")
    .download(path);
  if (dlErr || !blob)
    return { ok: false, error: "No se pudo leer la imagen." };
  const buffer = Buffer.from(await blob.arrayBuffer());
  const mime = blob.type || "image/jpeg";
  const dataUrl = `data:${mime};base64,${buffer.toString("base64")}`;

  const claves = `{"grasa_visceral_linea":null,"peso_kg":null,"masa_muscular_kg":null,"grasa_corporal_kg":null,"grasa_pct":null,"imc":null,"grasa_visceral":null,"tmb_kcal":null,"agua_total_l":null,"proteinas_kg":null,"minerales_kg":null,"masa_libre_grasa_kg":null,"relacion_cintura_cadera":null,"grado_obesidad_pct":null,"altura_cm":null,"edad":null,"puntuacion_inbody":null,"fecha_prueba":null}`;

  const reglas = `Reglas estrictas:
- REGLA CLAVE DE RANGOS: muchos valores aparecen con formato "VALOR ( min~max )", por ejemplo "7 ( 1~9 )". El dato correcto es SIEMPRE el número que está a la IZQUIERDA del paréntesis (el 7), NUNCA el mínimo ni el máximo de adentro del paréntesis (1 ni 9). Esto aplica a TODAS las métricas.
- "grasa_visceral_linea": transcribe textualmente la línea completa del "Nivel de Grasa Visceral" tal como se ve (incluyendo el paréntesis). Ejemplo: "7 ( 1~9 )".
- "grasa_visceral": el número a la IZQUIERDA del paréntesis en esa línea (en el ejemplo, 7). NUNCA pongas el máximo del rango.
- masa_muscular_kg = "Masa de Músculo Esquelético (MME)".
- grasa_pct = "PGC / Porcentaje de Grasa Corporal".
- Usa punto decimal. fecha_prueba en YYYY-MM-DD solo cuando el documento indique inequívocamente día, mes y año; si la fecha es ambigua devuelve su texto original para confirmación manual. Si un dato no aparece, usa null. No inventes valores.`;

  const img = {
    type: "image_url",
    image_url: { url: dataUrl, detail: "high" },
  };

  async function llamar(
    messages: unknown[],
  ): Promise<{ ok: boolean; content?: string; error?: string }> {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4o",
        messages,
        response_format: { type: "json_object" },
        max_tokens: 800,
        temperature: 0,
      }),
    });
    const j = await res.json();
    if (!res.ok)
      return { ok: false, error: j?.error?.message ?? "Error de OpenAI." };
    const content = j?.choices?.[0]?.message?.content;
    if (!content) return { ok: false, error: "Respuesta vacía de la IA." };
    return { ok: true, content };
  }

  try {
    // Pasada 1: extracción
    const p1 = await llamar([
      {
        role: "user",
        content: [
          {
            type: "text",
            text: `Extrae los datos de este reporte InBody. Devuelve SOLO JSON con estas claves:\n${claves}\n${reglas}`,
          },
          img,
        ],
      },
    ]);
    if (!p1.ok) return { ok: false, error: p1.error };

    // Pasada 2: corroboración — vuelve a mirar la imagen y corrige errores
    const p2 = await llamar([
      {
        role: "user",
        content: [
          {
            type: "text",
            text: `Se extrajeron estos datos de la imagen del InBody:\n${p1.content}\nVuelve a revisar la imagen con cuidado, número por número, y CORRIGE cualquier valor equivocado (especialmente si se confundió un valor medido con su rango de referencia).\n${reglas}\nDevuelve SOLO el JSON final ya corregido.`,
          },
          img,
        ],
      },
    ]);

    const final = p2.ok && p2.content ? p2.content : p1.content!;
    return { ok: true, datos: JSON.parse(final) as InBodyDatos };
  } catch (e) {
    return { ok: false, error: String(e).slice(0, 160) };
  }
}

export async function abrirOriginalInBody(historiaId:string) {
 const db=await createClient();
 const {data:h,error}=await db.from('historias_clinicas').select('paciente_id,datos').eq('id',historiaId).single();
 if(error||!h)return {ok:false,error:'No se encontró el estudio.'};
 const path=h.datos?.[CLAVE_ORIGINAL_INBODY];
 if(!rutaInBodyValida(path,h.paciente_id))return {ok:false,error:'Este estudio no tiene un original vinculado.'};
 return urlDocumento(path);
}
export async function descartarOriginalInBody(path:string) {
 const db=await createClient();
 const acceso=await accesoOriginalInBody(db,path);
 if(!acceso.ok)return acceso;
 const descartado=await db.rpc('descartar_original_inbody',{p_path:path});
 if(descartado.error||!descartado.data)return {ok:false,error:descartado.error?.message??'No se pudo cancelar la carga.'};
 const r=await db.storage.from('archivos').remove([path]);
 return r.error?{ok:false,error:'No se pudo retirar el archivo. Intenta de nuevo.'}:{ok:true};
}
async function accesoOriginalInBody(db:Awaited<ReturnType<typeof createClient>>,path:string) {
 const pacienteId=path.split('/')[1]??'';
 if(!/^[0-9a-f-]{36}$/.test(pacienteId)||!rutaInBodyValida(path,pacienteId))return {ok:false,error:'Archivo InBody inválido.'};
 const {data:{user}}=await db.auth.getUser();if(!user)return {ok:false,error:'Inicia sesión para consultar el estudio.'};
 const {data:perfil}=await db.from('usuarios').select('rol,activo').eq('auth_uid',user.id).single();
 if(!perfil?.activo||!puedeGestionarIdentificacion(perfil.rol))return {ok:false,error:'Sin permiso para consultar estudios.'};
 const {data:p}=await db.from('pacientes').select('id').eq('id',pacienteId).single();
 return p?{ok:true}:{ok:false,error:'No se encontró el paciente del estudio.'};
}

export async function registrarOriginalInBody(pacienteId:string,path:string) {
 const db=await createClient();const acceso=await accesoOriginalInBody(db,path);
 if(!acceso.ok||!rutaInBodyValida(path,pacienteId))return {ok:false,error:'El original no corresponde a este paciente.'};
 const r=await db.rpc('registrar_original_inbody',{p_paciente:pacienteId,p_path:path});
 return r.error?{ok:false,error:r.error.message}:{ok:true};
}
