"use client";
/* eslint-disable @next/next/no-img-element -- Las vistas previas usan blobs privados locales. */
import {useEffect,useRef,useState} from 'react';
import {PROPORCION_INE,recorteMarcoIne} from '@/lib/ine-camara';

type Foto={archivo:File;url:string};
type Paso='frente'|'revisar-frente'|'voltear'|'reverso'|'revisar-reverso'|'resumen'|'completo';
const blobCanvas=(c:HTMLCanvasElement,calidad:number)=>new Promise<Blob>((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(new Error('No se pudo preparar la foto.')),'image/jpeg',calidad));
async function prepararFoto(blob:Blob,lado:string):Promise<Foto> {
  if(blob.size>25000000)throw new Error('La imagen es demasiado grande. Toma otra foto.');
  let bitmap:ImageBitmap;
  try{bitmap=await createImageBitmap(blob);}catch{throw new Error('No se pudo abrir esta imagen. Usa una foto JPG o toma otra con la cámara.');}
  try {
    if(bitmap.width<400||bitmap.height<250)throw new Error('La foto es muy pequeña para leer la INE. Acércate y vuelve a tomarla.');
    const escala=Math.min(1,1800/Math.max(bitmap.width,bitmap.height));
    const canvas=document.createElement('canvas');canvas.width=Math.round(bitmap.width*escala);canvas.height=Math.round(bitmap.height*escala);
    const ctx=canvas.getContext('2d');if(!ctx)throw new Error('No se pudo preparar la foto.');
    ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
    let salida=await blobCanvas(canvas,.88);
    for(let calidad=.76;salida.size>1500000&&calidad>=.4;calidad-=.12)salida=await blobCanvas(canvas,calidad);
    if(salida.size>1500000)throw new Error('La foto sigue siendo demasiado grande. Tómala de nuevo con buena luz.');
    return {archivo:new File([salida],`${lado}.jpg`,{type:'image/jpeg'}),url:URL.createObjectURL(salida)};
  }finally{bitmap.close();}
}

export default function CapturaIneGuiada({paciente,onEnviar,onCompleto,onReiniciarVinculo}: {
  paciente:string;onEnviar:(frente:File,reverso:File)=>Promise<{ok:boolean;error?:string;permiteCorregir?:boolean;requiereNuevoVinculo?:boolean}>;onCompleto?:()=>void;onReiniciarVinculo?:()=>void;
}) {
  const [paso,setPaso]=useState<Paso>('frente');
  const [fotos,setFotos]=useState<{frente?:Foto;reverso?:Foto}>({});
  const [camara,setCamara]=useState(false);const [lista,setLista]=useState(false);
  const [ocupado,setOcupado]=useState(false);const [enviado,setEnviado]=useState(false);const [error,setError]=useState('');
  const [vencido,setVencido]=useState(false);
  const video=useRef<HTMLVideoElement>(null);const visor=useRef<HTMLDivElement>(null);const archivo=useRef<HTMLInputElement>(null);
  const originales=useRef<{frente?:Foto;reverso?:Foto}>({});const intento=useRef(0);const enviando=useRef(false);
  const capturando=paso==='frente'||paso==='reverso';const lado=paso.includes('reverso')?'reverso':'frente';
  useEffect(()=>{
    if(!camara||!capturando)return;
    let cancelado=false;let stream:MediaStream|undefined;
    (async()=>{
      try {
        if(!navigator.mediaDevices?.getUserMedia)throw new Error('La cámara no está disponible aquí. Abre el enlace en Safari o Chrome, o elige una foto.');
        stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}}});
        if(cancelado){stream.getTracks().forEach(t=>t.stop());return;}
        if(video.current){video.current.srcObject=stream;await video.current.play();if(!cancelado)setLista(true);}
      }catch(e){if(!cancelado){setCamara(false);setLista(false);setError(e instanceof Error?e.message:'Permite la cámara o elige una foto guardada.');}}
    })();
    return ()=>{cancelado=true;stream?.getTracks().forEach(t=>t.stop());};
  },[camara,capturando,paso]);
  useEffect(()=>()=>{intento.current++;Object.values(originales.current).forEach(f=>f&&URL.revokeObjectURL(f.url));},[]);
  const hayFotos=!!fotos.frente||!!fotos.reverso;
  useEffect(()=>{
    if(!hayFotos||paso==='completo')return;
    const avisar=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue='';};
    window.addEventListener('beforeunload',avisar);return()=>window.removeEventListener('beforeunload',avisar);
  },[hayFotos,paso]);
  function actualizar(l:string,foto?:Foto) {
    const lado=l as 'frente'|'reverso';const anterior=originales.current[lado];if(anterior)URL.revokeObjectURL(anterior.url);
    originales.current={...originales.current,[lado]:foto};setFotos({...originales.current});
  }
  async function leer(blob:Blob) {
    const turno=++intento.current;setOcupado(true);setError('');
    try{const foto=await prepararFoto(blob,lado);if(turno!==intento.current){URL.revokeObjectURL(foto.url);return;}actualizar(lado,foto);setCamara(false);setLista(false);setPaso(lado==='frente'?'revisar-frente':'revisar-reverso');}
    catch(e){setError(e instanceof Error?e.message:'No se pudo leer la foto.');}
    finally{if(turno===intento.current)setOcupado(false);}
  }
  async function tomar() {
    if(!video.current||!visor.current||!lista||ocupado)return;
    try {
      const rect=visor.current.getBoundingClientRect();const r=recorteMarcoIne(video.current.videoWidth,video.current.videoHeight,rect.width,rect.height);
      const c=document.createElement('canvas');c.width=Math.min(1800,Math.round(r.ancho));c.height=Math.round(c.width/PROPORCION_INE);
      const ctx=c.getContext('2d');if(!ctx)throw new Error('No se pudo tomar la foto.');
      ctx.drawImage(video.current,r.x,r.y,r.ancho,r.alto,0,0,c.width,c.height);await leer(await blobCanvas(c,.92));
    }catch(e){setError(e instanceof Error?e.message:'No se pudo tomar la foto.');}
  }
  function cancelar() {
    if(enviando.current)return;
    if(hayFotos&&!window.confirm('¿Descartar las fotos de esta captura? Todavía no se han enviado al expediente.'))return;
    intento.current++;actualizar('frente');actualizar('reverso');setCamara(false);setLista(false);setPaso('frente');setOcupado(false);setError('Captura cancelada. Puedes comenzar de nuevo.');
  }
  async function enviar() {
    if(enviando.current||!fotos.frente||!fotos.reverso)return;
    enviando.current=true;setOcupado(true);setEnviado(true);setError('');
    try {
      const r=await onEnviar(fotos.frente.archivo,fotos.reverso.archivo);
      if(!r.ok){if(r.permiteCorregir)setEnviado(false);if(r.requiereNuevoVinculo)setVencido(true);throw new Error(r.error??'No se confirmó el envío. Reintenta con las mismas fotos.');}
      setPaso('completo');actualizar('frente');actualizar('reverso');onCompleto?.();
    }catch(e){setError(e instanceof Error?e.message:'No se confirmó el envío. Conserva estas fotos y reintenta.');}
    finally{enviando.current=false;setOcupado(false);}
  }
  const boton='min-h-12 rounded-xl border border-zinc-300 bg-white px-4 py-3 text-sm font-semibold text-zinc-800 disabled:opacity-40';
  return <section className="ine-captura space-y-4" aria-label="Captura guiada de INE">
    <div className="rounded-xl bg-zinc-50 p-4"><p className="text-xs text-zinc-600">Expediente vinculado</p><p className="break-words font-semibold text-zinc-900">{paciente}</p></div>
    {paso!=='completo'&&<p className="text-sm text-zinc-600">Mantén esta pantalla abierta hasta ver «INE enviada». Si la cierras o recargas antes, tendrás que tomar las fotos de nuevo.</p>}
    {paso==='completo'?<div role="status" className="rounded-xl bg-green-50 p-5 text-green-900"><h2 className="text-xl font-semibold">INE enviada</h2><p className="mt-2">El frente y el reverso quedaron vinculados a este expediente. Ya puedes volver a la computadora.</p></div>:<>
      <p className="text-sm font-semibold text-zinc-700">{paso==='resumen'?'3. Revisa y envía':lado==='frente'&&paso!=='voltear'?'1. Frente de la INE':'2. Reverso de la INE'}</p>
      {capturando&&<>
        <h2 className="text-xl font-semibold text-zinc-900">{lado==='frente'?'Coloca el frente dentro del marco':'Coloca el reverso dentro del marco'}</h2>
        <p className="text-sm text-zinc-600">Incluye las cuatro esquinas. Busca buena luz y evita reflejos; revisa que el texto se lea antes de continuar.</p>
        <div ref={visor} data-ine-visor className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-zinc-900">
          {camara&&<video ref={video} autoPlay playsInline muted className="absolute inset-0 h-full w-full object-cover"/>}
          <div data-ine-marco className="pointer-events-none absolute left-[8%] top-1/2 w-[84%] -translate-y-1/2 rounded-xl border-[3px] border-white shadow-[0_0_0_999px_rgba(0,0,0,0.45)]" style={{aspectRatio:String(PROPORCION_INE)}}/>
          {!camara&&<p className="absolute inset-x-0 bottom-3 px-4 text-center text-sm text-white">La cámara se activa cuando tú lo indiques.</p>}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">{!camara?<button type="button" disabled={ocupado} onClick={()=>{setError('');setLista(false);setCamara(true);}} className="min-h-12 rounded-xl bg-zinc-900 px-4 py-3 font-semibold text-white">Activar cámara</button>:<button type="button" disabled={!lista||ocupado} onClick={()=>void tomar()} className="min-h-12 rounded-xl bg-zinc-900 px-4 py-3 font-semibold text-white">Tomar foto del {lado}</button>}
          <button type="button" disabled={ocupado} onClick={()=>archivo.current?.click()} className={boton}>Elegir foto del {lado}</button>
        </div>
        <input ref={archivo} type="file" accept="image/*" className="hidden" aria-label={`Archivo del ${lado}`} onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void leer(f);}}/>
      </>}
      {(paso==='revisar-frente'||paso==='revisar-reverso')&&<>
        <h2 className="text-xl font-semibold text-zinc-900">¿Se ve completo y se lee bien?</h2>
        
        <img src={fotos[lado]?.url} alt={`Revisar ${lado} de la INE`} className="w-full rounded-xl border border-zinc-300"/>
        <div className="grid gap-3 sm:grid-cols-2"><button type="button" onClick={()=>setPaso(lado==='frente'?'voltear':'resumen')} className="min-h-12 rounded-xl bg-zinc-900 px-4 py-3 font-semibold text-white">Usar foto del {lado}</button><button type="button" onClick={()=>{actualizar(lado);setCamara(false);setPaso(lado);}} className={boton}>Volver a tomar el {lado}</button></div>
      </>}
      {paso==='voltear'&&<div className="space-y-4 rounded-2xl border border-zinc-300 p-5"><h2 className="text-2xl font-semibold text-zinc-900">Voltea la INE</h2><p className="text-zinc-700">El frente ya está listo. Ahora toma la parte de atrás.</p><button type="button" className={boton} onClick={()=>{setCamara(false);setPaso('reverso');}}>Continuar con el reverso</button></div>}
      {paso==='resumen'&&<>
        <h2 className="text-xl font-semibold text-zinc-900">Confirma las dos caras</h2>
        {(['frente','reverso'] as const).map(l=><div key={l} className="space-y-2"><p className="text-sm font-semibold text-zinc-700">{l==='frente'?'Frente':'Reverso'}</p><img src={fotos[l]?.url} alt={`${l} de la INE listo para enviar`} className="w-full rounded-xl border border-zinc-300"/>{!enviado&&<button type="button" className={boton} onClick={()=>{setCamara(false);setPaso(l);}}>Cambiar foto del {l}</button>}</div>)}
        {!vencido&&<button type="button" disabled={ocupado} onClick={()=>void enviar()} className="min-h-12 w-full rounded-xl bg-zinc-900 px-4 py-3 font-semibold text-white disabled:opacity-50">{ocupado?'Enviando las dos fotos…':enviado?'Reintentar envío de las mismas fotos':'Enviar frente y reverso al expediente'}</button>}
        {vencido&&<div className="space-y-3 rounded-xl border border-zinc-300 p-4"><p className="text-sm text-zinc-700">Genera otro QR desde el expediente de la computadora y escanéalo para continuar. Revisa allí si este envío ya aparece.</p><button type="button" onClick={onReiniciarVinculo} className={boton}>Cerrar captura y escanear otro QR</button></div>}
      </>}
      {!enviado&&<button type="button" disabled={ocupado} onClick={cancelar} className={boton}>Cancelar captura</button>}
    </>}
    {error&&<p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800">{error}</p>}
  </section>;
}
