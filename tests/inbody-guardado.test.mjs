import test from 'node:test';
import assert from 'node:assert/strict';
import {cargarTS} from './helpers/modulo-ts.mjs';
import {validarDatosInBody,CLAVE_ORIGINAL_INBODY,fechaInBodyParaRevision} from '../src/lib/inbody-datos.ts';
import {PGlite} from '@electric-sql/pglite';
const paciente='00000000-0000-0000-0000-000000000003';
test('InBody: acción real guarda y reabre mediciones/original y permite corregir sin vaciar',async t=>{
 const pg=new PGlite();t.after(()=>pg.close());
 await pg.exec('create table historias(id text primary key,paciente_id text,tipo_historia_id text,datos jsonb)');
 const path=`inbody/${paciente}/1740-estudio.jpg`;const firmadas=[];
 const cliente={rpc:async(nombre,params)=>{assert.equal(nombre,'guardar_inbody_original');await pg.query('insert into historias values($1,$2,$3,$4)',['historia',params.p_paciente,params.p_tipo,JSON.stringify(params.p_datos)]);return {data:'historia',error:null};},auth:{getUser:async()=>({data:{user:{id:'auth-ficticio'}}})},storage:{from:()=>({list:async()=>({data:[{name:'1740-estudio.jpg'}],error:null}),createSignedUrl:async p=>{firmadas.push(p);return {data:{signedUrl:'https://example.invalid/original'},error:null};}})},from(tabla){
  const consulta={select(){return this;},eq(){return this;},
   async single(){
    if(tabla==='usuarios')return {data:{id:'usuario',rol:'gerente',activo:true},error:null};
    if(tabla==='tipos_historia')return {data:{nombre:'InBody'},error:null};
    if(tabla==='pacientes')return {data:{id:paciente},error:null};
    return {data:(await pg.query('select * from historias')).rows[0],error:null};
   },async insert(datos){await pg.query('insert into historias values($1,$2,$3,$4)',['historia',datos.paciente_id,datos.tipo_historia_id,JSON.stringify(datos.datos)]);return {error:null};},
   update(datos){this.datos=datos;return this;},then(resolve,reject){return pg.query('update historias set datos=$1',[JSON.stringify(this.datos.datos)]).then(()=>resolve({error:null}),reject);}};
  return consulta;
 }};
 const {modulo:a,limpiar}=await cargarTS(new URL('../src/app/(app)/pacientes/actions.ts',import.meta.url),{'@/lib/supabase/server':{createClient:async()=>cliente},'next/cache':{revalidatePath(){}}});t.after(limpiar);
 const datos={'Peso (kg)':'70','Altura (cm)':'164','Grasa visceral':'0',[CLAVE_ORIGINAL_INBODY]:path};
 assert.equal((await a.crearHistoria(paciente,'tipo-inbody',datos)).ok,true);
 assert.deepEqual((await pg.query('select datos from historias')).rows[0].datos,datos);
 assert.equal((await a.actualizarHistoria('historia',{...datos,'Peso (kg)':'69.5'},paciente)).ok,true);
 assert.equal((await pg.query('select datos from historias')).rows[0].datos['Peso (kg)'],'69.5');
 assert.equal((await a.abrirOriginalInBody('historia')).ok,true);assert.deepEqual(firmadas,[path]);
 assert.equal((await a.actualizarHistoria('historia',{...datos,_documento_inbody:`inbody/${paciente}/otro.jpg`},paciente)).ok,false);
 const falla=await a.crearHistoria(paciente,'tipo-inbody',{'Peso (kg)':'texto'});assert.equal(falla.ok,false);
 assert.equal((await pg.query('select count(*)::int n from historias')).rows[0].n,1);
});
test('InBody: fecha inequívoca normalizada; fecha ambigua se confirma y legado intacto sigue editable',()=>{
 assert.equal(fechaInBodyParaRevision('2026.12.03'),'2026-12-03');
 assert.equal(fechaInBodyParaRevision('27/11/2026'),'2026-11-27');
 assert.equal(fechaInBodyParaRevision('03/12/2026'),'');
 assert.equal(fechaInBodyParaRevision('2026-02-30'),'');
 const previo={'Fecha de la prueba':'03/12/2026','Peso (kg)':'70'};
 assert.equal(validarDatosInBody({...previo,'Peso (kg)':'69'},paciente,previo).ok,true);
 assert.equal(validarDatosInBody({...previo,'Fecha de la prueba':'04/12/2026'},paciente,previo).ok,false);
});
test('InBody: rechaza vacíos, estructuras desconocidas y original de otro paciente; conserva legado sin inventarlo',()=>{
 for(const d of [{},{'Peso (kg)':NaN},{'Peso (kg)':{}},{'Peso (kg)':'70',_documento_inbody:'inbody/otro/archivo.jpg'}])assert.equal(validarDatosInBody(d,paciente).ok,false);
 const previo={'Peso anterior':'70 kg','Peso (kg)':'69'};assert.deepEqual(validarDatosInBody(previo,paciente,previo).datos,previo);
 assert.equal(validarDatosInBody({'Peso anterior':'999 kg'},paciente,previo).ok,false);
});
