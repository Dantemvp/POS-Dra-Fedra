import { vincularCelularIne, guardarParejaIne, ErrorIne } from '@/lib/identificacion-movil-servidor';
export const maxDuration=60;
export async function POST(request:Request) {
  const headers={'Cache-Control':'no-store','Referrer-Policy':'no-referrer'};
  if(request.headers.get('origin')!==new URL(request.url).origin)return Response.json({error:'Solicitud no válida.'},{status:403,headers});
  if(Number(request.headers.get('content-length')??0)>3500000)return Response.json({error:'Las fotos son demasiado grandes.'},{status:413,headers});
  try {
    if(request.headers.get('content-type')?.startsWith('application/json')) {
      const datos=await request.json();
      const r=await vincularCelularIne(datos.codigo,datos.token);
      return Response.json({ok:true,...r},{headers});
    }
    const form=await request.formData();
    const r=await guardarParejaIne(String(form.get('token')??''),form.get('frente') as File,form.get('reverso') as File);
    return Response.json(r,{headers});
  } catch(e) {return Response.json({ok:false,error:e instanceof Error?e.message:'No se pudo confirmar el envío. Reintenta con las mismas fotos.',permiteCorregir:e instanceof ErrorIne&&e.tipo==='fotos',requiereNuevoVinculo:e instanceof ErrorIne&&e.tipo==='vinculo'},{status:400,headers});}
}
