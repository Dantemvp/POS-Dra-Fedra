import { createHash } from 'node:crypto';
import { createAdminClient } from '@/lib/supabase/admin';
import { BUCKET_IDENTIFICACIONES, validarIdentificacion } from '@/lib/identificacion-paciente';

export const huellaIne = (texto: string | Uint8Array) => createHash('sha256').update(texto).digest('hex');
export const tokenIneValido = (v: unknown): v is string => typeof v==='string' && /^[A-Za-z0-9_-]{43}$/.test(v);
export class ErrorIne extends Error {
  constructor(message:string,public tipo:'fotos'|'vinculo'|'envio'){super(message);}
}
export async function vincularCelularIne(codigo:string,token:string) {
  if(!tokenIneValido(codigo)||!tokenIneValido(token))throw new ErrorIne('Escanea un QR válido desde el expediente.','vinculo');
  const db=createAdminClient();
  const r=await db.rpc('canjear_vinculo_ine',{p_codigo:huellaIne(codigo),p_token:huellaIne(token)});
  if(r.error||!r.data)throw new ErrorIne('El QR venció o ya se vinculó a otro celular. Genera uno nuevo.','vinculo');
  const {data:v,error}=await db.from('identificacion_vinculos').select('vence_en,paciente_id,completado_en').eq('id',r.data).single();
  if(error||!v)throw new Error('No se pudo consultar el vínculo. Reintenta.');
  const {data:p}=await db.from('pacientes').select('nombre,apellidos').eq('id',v.paciente_id).single();
  if(!p)throw new Error('No se encontró el paciente vinculado.');
  return {paciente:`${p.nombre} ${p.apellidos??''}`.trim(),vence:v.vence_en,completo:!!v.completado_en};
}

export async function guardarParejaIne(token:string,frente:File,reverso:File) {
  if(!tokenIneValido(token))throw new ErrorIne('El vínculo no es válido. Escanea otro QR.','vinculo');
  const fotos:Record<string,Uint8Array>={};
  for(const [lado,archivo] of [['frente',frente],['reverso',reverso]] as const) {
    if(!(archivo instanceof File)||archivo.size===0||archivo.size>1500000)throw new ErrorIne('Cada foto debe pesar menos de 1.5 MB. Vuelve a tomarla.','fotos');
    const bytes=new Uint8Array(await archivo.arrayBuffer());
    let formato;
    try{formato=validarIdentificacion(archivo.name,archivo.type,bytes);}catch(e){throw new ErrorIne(e instanceof Error?e.message:'Foto inválida.','fotos');}
    if(formato.mime!=='image/jpeg')throw new ErrorIne('La captura guiada envía fotos JPG. Vuelve a tomar la foto.','fotos');
    fotos[lado]=bytes;
  }
  if(huellaIne(fotos.frente)===huellaIne(fotos.reverso))throw new ErrorIne('Las dos fotos son iguales. Toma el frente y después el reverso.','fotos');
  const db=createAdminClient();const hashToken=huellaIne(token);
  const reserva=await db.rpc('preparar_carga_ine',{p_token:hashToken,p_frente:huellaIne(fotos.frente),p_reverso:huellaIne(fotos.reverso)});
  if(reserva.error||!reserva.data)throw new ErrorIne(reserva.error?.message??'No se pudo confirmar el vínculo.',reserva.error?.code==='42501'||/Ya hay un envío/.test(reserva.error?.message??'')?'vinculo':'envio');
  const v=reserva.data as {id:string;paciente_id:string;completo:boolean};
  if(v.completo)return {ok:true as const};
  const bucket=db.storage.from(BUCKET_IDENTIFICACIONES);
  const paths=['frente','reverso'].map(lado=>`pacientes/${v.paciente_id}/${lado}-${v.id}.jpg`);
  try {
    for(const [i,lado] of ['frente','reverso'].entries()) {
      const r=await bucket.upload(paths[i],fotos[lado],{contentType:'image/jpeg',upsert:false});
      if(r.error) {
        // Un reintento solo acepta el mismo archivo, nunca sobrescribe otra toma.
        const previo=await bucket.download(paths[i]);
        if(previo.error||!previo.data||huellaIne(new Uint8Array(await previo.data.arrayBuffer()))!==huellaIne(fotos[lado]))throw new Error('No se pudo confirmar la carga. Conserva las fotos y reintenta.');
      }
    }
    const fin=await db.rpc('completar_carga_ine',{p_token:hashToken});
    if(fin.error)throw new ErrorIne(fin.error.message,'vinculo');
    return {ok:true as const};
  } catch(e) {
    // Una respuesta perdida después de confirmar conserva ambas fotos.
    const {data:estado}=await db.from('identificacion_vinculos').select('completado_en').eq('id',v.id).single();
    if(estado?.completado_en)return {ok:true as const};
    // Conserva las partes recibidas para repetir el mismo envío. No las publica
    // en el listado hasta completar ambas, ni borra las de otro reintento activo.
    throw e;
  }
}
