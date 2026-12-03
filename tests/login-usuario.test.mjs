import test from 'node:test';
import assert from 'node:assert/strict';
import {cargarTS} from './helpers/modulo-ts.mjs';

async function accion(t,{activo=true,existe=true}={}) {
 const llamadas=[];
 const consulta={select(){return this;},eq(){return this;},async maybeSingle(){return {data:existe?{email:'cuenta@example.invalid'}:null};},async single(){return {data:{activo}};}};
 const db={from:()=>consulta,auth:{signInWithPassword:async datos=>{llamadas.push(datos);return {data:{user:{id:'ficticio'}},error:existe?null:{message:'Inválido'}};},signOut:async()=>{llamadas.push('salir');}}};
 const {modulo,limpiar}=await cargarTS(new URL('../src/app/login/actions.ts',import.meta.url),{'@/lib/supabase/server':{createClient:async()=>db},'@/lib/supabase/admin':{createAdminClient:()=>db}});t.after(limpiar);
 return {iniciar:modulo.iniciarSesion,llamadas};
}
test('A01: alias normalizado usa Auth y no expone el correo interno',async t=>{
 const a=await accion(t);assert.deepEqual(await a.iniciar(' Alexa ','secreto-ficticio'),{ok:true});
 assert.deepEqual(a.llamadas,[{email:'cuenta@example.invalid',password:'secreto-ficticio'}]);
});
test('A01: acceso anterior con correo permanece; desactivada cierra sesión',async t=>{
 const a=await accion(t,{activo:false});assert.equal((await a.iniciar('persona@example.invalid','secreto-ficticio')).ok,false);assert.equal(a.llamadas.at(-1),'salir');
});
test('A01: alias desconocido y formato inválido no abren sesión',async t=>{
 const a=await accion(t,{existe:false});assert.equal((await a.iniciar('nadie','secreto-ficticio')).ok,false);
 const b=await accion(t);assert.equal((await b.iniciar('../alexa','secreto-ficticio')).ok,false);assert.equal(b.llamadas.length,0);
});
