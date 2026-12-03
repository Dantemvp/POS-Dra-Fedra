import test from 'node:test';
import assert from 'node:assert/strict';
import {cargarTS} from './helpers/modulo-ts.mjs';
const paciente='00000000-0000-0000-0000-000000000003',vinculo='00000000-0000-0000-0000-000000000004';
const foto=valor=>new File([new Uint8Array([255,216,255,...Array(40).fill(valor),255,217])],'ine.jpg',{type:'image/jpeg'});
test('INE: fallo del reverso permite repetir mismo envío sin duplicar frente ni mostrar pareja parcial',async t=>{
 const objetos=new Map();let falla=true,completo=false,reservas=0;
 const db={rpc:async nombre=>{
  if(nombre==='preparar_carga_ine'){reservas++;return {data:{id:vinculo,paciente_id:paciente,completo},error:null};}
  assert.equal(nombre,'completar_carga_ine');completo=true;return {error:null};
 },from:()=>({select(){return this;},eq(){return this;},single:async()=>({data:{completado_en:completo?'ahora':null}})}),storage:{from:()=>({
  upload:async(path,bytes)=>{if(path.includes('reverso')&&falla){falla=false;return {error:{message:'red'}};}if(objetos.has(path))return {error:{message:'duplicado'}};objetos.set(path,bytes);return {error:null};},
  download:async path=>({data:objetos.has(path)?new Blob([objetos.get(path)]):null,error:objetos.has(path)?null:{message:'sin archivo'}}),
 })}};
 const {modulo:m,limpiar}=await cargarTS(new URL('../src/lib/identificacion-movil-servidor.ts',import.meta.url),{'@/lib/supabase/admin':{createAdminClient:()=>db}});t.after(limpiar);
 const a=foto(1),b=foto(2);
 await assert.rejects(m.guardarParejaIne('a'.repeat(43),a,b),/Conserva las fotos/);assert.equal(objetos.size,1);assert.equal(completo,false);
 assert.equal((await m.guardarParejaIne('a'.repeat(43),a,b)).ok,true);assert.equal(objetos.size,2);assert.equal(completo,true);
 assert.equal((await m.guardarParejaIne('a'.repeat(43),a,b)).ok,true);assert.equal(objetos.size,2);
 await assert.rejects(m.guardarParejaIne('a'.repeat(43),a,a),e=>e.tipo==='fotos');assert.equal(reservas,3);
});
test('INE: listado consulta UUID de archivos, oculta parcial viejo y acepta tutor/PDF sin UUID inválido',async t=>{
 let consultados;
 const nombres=[`frente-${vinculo}.jpg`,`tutor-${paciente}.pdf`,`otra-${paciente}.jpg`];
 const db={auth:{getUser:async()=>({data:{user:{id:'auth'}}})},storage:{from:()=>({list:async()=>({data:nombres.map(name=>({name,created_at:null})),error:null})})},from(tabla){return {select(){return this;},eq(){return this;},single:async()=>({data:tabla==='usuarios'?{rol:'gerente'}:{id:paciente},error:null}),in:async(_col,ids)=>{consultados=ids;return {data:[{id:vinculo,completado_en:null}],error:null};}};}};
 const {modulo:m,limpiar}=await cargarTS(new URL('../src/app/(app)/pacientes/identificaciones-actions.ts',import.meta.url),{'@/lib/supabase/server':{createClient:async()=>db},'next/cache':{revalidatePath(){}}});t.after(limpiar);
 const r=await m.listarIdentificaciones(paciente);assert.equal(r.ok,true);assert.deepEqual(consultados,[vinculo]);assert.deepEqual(r.archivos.map(a=>a.nombre),nombres.slice(1));
});
