"use client";
import {useEffect,useState} from 'react';
import CapturaIneGuiada from '@/components/CapturaIneGuiada';
type Vinculo={codigo:string;token:string;paciente?:string;vence?:string;completo?:boolean};
const llave='fedra-ine-vinculada';
function nuevoToken(){return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');}
export default function CapturaVinculada() {
 const [vinculo,setVinculo]=useState<Vinculo|null>(null);const [error,setError]=useState('');const [intento,setIntento]=useState(0);
 const [requiereQr,setRequiereQr]=useState(false);
 useEffect(()=>{const cambiar=()=>{setVinculo(null);setIntento(v=>v+1);};window.addEventListener('hashchange',cambiar);return()=>window.removeEventListener('hashchange',cambiar);},[]);
 useEffect(()=>{
  let activo=true;
  (async()=>{
   try {
    const codigo=new URLSearchParams(window.location.hash.slice(1)).get('vinculo');
    let previo:Vinculo|null=null;try{previo=JSON.parse(sessionStorage.getItem(llave)??'null');}catch{/* Código nuevo puede recuperar el flujo. */}
    const datos=codigo ? (previo?.codigo===codigo?previo:{codigo,token:nuevoToken()}) : previo;
    if(!datos?.codigo||!datos.token)throw new Error('Abre el expediente en la computadora y escanea su QR para comenzar.');
    sessionStorage.setItem(llave,JSON.stringify(datos));history.replaceState(null,'',window.location.pathname);
    const respuesta=await fetch('/api/identificacion-movil',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({codigo:datos.codigo,token:datos.token})});
    const r=await respuesta.json();if(!respuesta.ok||!r.ok){if(activo)setRequiereQr(!!r.requiereNuevoVinculo);throw new Error(r.error??'No se pudo vincular. Reintenta.');}
    if(activo){const actual={...datos,paciente:r.paciente,vence:r.vence,completo:r.completo};sessionStorage.setItem(llave,JSON.stringify(actual));setVinculo(actual);setError('');}
   }catch(e){if(activo)setError(e instanceof Error?e.message:'No se pudo vincular el celular.');}
  })();return()=>{activo=false;};
 },[intento]);
 if(!vinculo)return <div className="space-y-4"><p role="status" className="text-zinc-700">{error||'Vinculando con el expediente…'}</p>{requiereQr&&<p className="text-sm text-zinc-600">Genera otro QR en la computadora y escanéalo.</p>}{error&&!requiereQr&&<button type="button" onClick={()=>setIntento(v=>v+1)} className="min-h-12 rounded-xl border border-zinc-300 px-4 py-3">Reintentar vínculo</button>}</div>;
 if(vinculo.completo)return <p role="status" className="rounded-xl bg-green-50 p-5 text-green-900">Esta INE ya se envió a {vinculo.paciente}. Revisa el expediente en la computadora.</p>;
 return <CapturaIneGuiada key={vinculo.token} paciente={vinculo.paciente??''} onReiniciarVinculo={()=>{sessionStorage.removeItem(llave);setVinculo(null);setRequiereQr(true);setError('Cierra esta captura y escanea un QR nuevo del expediente.');}} onCompleto={()=>sessionStorage.removeItem(llave)} onEnviar={async(frente,reverso)=>{
   const form=new FormData();form.set('token',vinculo.token);form.set('frente',frente);form.set('reverso',reverso);
   try{const res=await fetch('/api/identificacion-movil',{method:'POST',body:form});const r=await res.json();return {ok:res.ok&&r.ok,error:r.error,permiteCorregir:r.permiteCorregir,requiereNuevoVinculo:r.requiereNuevoVinculo};}
   catch{return {ok:false,error:'No se pudo confirmar el envío. Conserva esta pantalla y reintenta con las mismas fotos.'};}
 }}/>;
}
