// Transporte ficticio compartido entre dos navegadores. No usa Supabase ni datos reales.
import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {Readable} from 'node:stream';
const vinculos=new Map();const archivos=[];
const json=async req=>{let s='';for await(const c of req)s+=c;return JSON.parse(s);};
export async function manejarIneFicticia(req,url,send){
 if(url.pathname==='/api/qa-archivos'){send('application/json',JSON.stringify({archivos}));return true;}
 if(url.pathname==='/api/qa-vinculo'){
  let r;
  if(req.method==='POST'){
   const {pacienteId}=await json(req);const codigo=randomBytes(32).toString('base64url');const id=randomUUID();const vence=new Date(Date.now()+600000).toISOString();
   vinculos.set(id,{id,codigo,pacienteId,vence,token:null,completo:false,cancelado:false});r={ok:true,id,codigo,vence};
  }else{
   const v=vinculos.get(url.searchParams.get('id'));
   if(req.method==='DELETE'&&v)v.cancelado=true;
   r={ok:!!v,estado:v?{canjeado_en:v.token?new Date().toISOString():null,completado_en:v.completo?new Date().toISOString():null,cancelado:v.cancelado,vence_en:v.vence}:null};
  }
  send('application/json',JSON.stringify(r));return true;
 }
 if(url.pathname!=='/api/identificacion-movil')return false;
 let r;
 if(req.headers['content-type']?.includes('application/json')){
  const {codigo,token}=await json(req);const v=[...vinculos.values()].find(v=>v.codigo===codigo);
  if(!v||v.cancelado||v.token&&v.token!==token)r={ok:false,error:'El QR venció o ya se vinculó a otro celular. Genera uno nuevo.',requiereNuevoVinculo:true};
  else{v.token=token;r={ok:true,paciente:'Persona ficticia',vence:v.vence,completo:v.completo};}
 }else{
  const f=await new Request('http://localhost/',{method:'POST',headers:req.headers,body:Readable.toWeb(req),duplex:'half'}).formData();
  const v=[...vinculos.values()].find(v=>v.token===f.get('token'));const a=f.get('frente'),b=f.get('reverso');
  if(!v||v.cancelado)r={ok:false,error:'Vínculo cancelado.',requiereNuevoVinculo:true};
  else if(createHash('sha256').update(Buffer.from(await a.arrayBuffer())).digest('hex')===createHash('sha256').update(Buffer.from(await b.arrayBuffer())).digest('hex'))r={ok:false,error:'Las dos fotos son iguales. Toma el frente y después el reverso.',permiteCorregir:true};
  else{if(!v.completo)for(const lado of ['frente','reverso'])archivos.push({nombre:`${lado}-${v.id}.jpg`,fecha:new Date().toISOString(),pacienteId:v.pacienteId});v.completo=true;r={ok:true};}
 }
 send('application/json',JSON.stringify(r));return true;
}
