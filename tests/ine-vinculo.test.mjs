import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {leerMigracion} from './fixtures/nom004.mjs';
import {recorteMarcoIne,PROPORCION_INE} from '../src/lib/ine-camara.ts';
const uid='00000000-0000-0000-0000-000000000001',otro='00000000-0000-0000-0000-000000000002';
const paciente='00000000-0000-0000-0000-000000000003';
const codigo='a'.repeat(64),token='b'.repeat(64),frente='c'.repeat(64),reverso='d'.repeat(64);
async function base(t){
 const db=new PGlite();t.after(()=>db.close());
 await db.exec(`create role authenticated;create role anon;create role service_role bypassrls;create schema auth;
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.uid',true),'')::uuid$$;
 create table usuarios(id uuid primary key,auth_uid uuid,nombre text,rol text,activo boolean);
 create table pacientes(id uuid primary key,nombre text);
 insert into usuarios values('${uid}','${uid}','Persona ficticia','gerente',true),('${otro}','${otro}','Otra persona ficticia','admin',true);
 insert into pacientes values('${paciente}','Paciente ficticio');
 create function current_rol() returns text language sql stable security definer as $$select rol from usuarios where auth_uid=auth.uid() and activo$$;
 grant usage on schema public,auth to authenticated,service_role;
 grant select on usuarios,pacientes to authenticated,service_role;
 select set_config('request.uid','${uid}',false);`);
 await db.exec('alter default privileges grant all on tables to public,anon,authenticated');
 await db.exec(leerMigracion('20261203000054_identificacion_movil_vinculada.sql'));
 await db.exec('set role authenticated');
 const v=await db.query('insert into identificacion_vinculos(paciente_id,creado_por,codigo_hash) values($1,$2,$3) returning id,vence_en',[paciente,uid,codigo]);
 return {db,id:v.rows[0].id};
}
test('054: QR de un solo celular, canje repetible por la misma solicitud y carga ligada al paciente',async t=>{
 const {db,id}=await base(t);
 await assert.rejects(db.query('select canjear_vinculo_ine($1,$2)',[codigo,token]),/permission denied/);
 await db.exec('reset role;set role service_role');
 for(let i=0;i<2;i++)assert.equal((await db.query('select canjear_vinculo_ine($1,$2) id',[codigo,token])).rows[0].id,id);
 await assert.rejects(db.query('select canjear_vinculo_ine($1,$2)',[codigo,'f'.repeat(64)]),/otro celular/);
 const cargar=()=>db.query('select preparar_carga_ine($1,$2,$3) r',[token,frente,reverso]);
 assert.equal((await cargar()).rows[0].r.paciente_id,paciente);
 await assert.rejects(db.query('select preparar_carga_ine($1,$2,$3)',[token,'e'.repeat(64),reverso]),/mismas imágenes/);
 await db.query('select completar_carga_ine($1)',[token]);
 assert.equal((await cargar()).rows[0].r.completo,true);
});
test('054: vencimiento, cancelación y emisor desactivado impiden enviar',async t=>{
 const {db,id}=await base(t);await db.exec('reset role;set role service_role');
 await db.query('select canjear_vinculo_ine($1,$2)',[codigo,token]);
 await db.exec("reset role;update usuarios set activo=false where id='"+uid+"';set role service_role");
 await assert.rejects(db.query('select preparar_carga_ine($1,$2,$3)',[token,frente,reverso]),/vínculo venció/);
 await db.exec("reset role;update usuarios set activo=true where id='"+uid+"';set role authenticated");
 await db.query('select cancelar_vinculo_ine($1)',[id]);await db.exec('reset role;set role service_role');
 await assert.rejects(db.query('select completar_carga_ine($1)',[token]),/vínculo venció/);
 await db.exec("reset role;update identificacion_vinculos set cancelado=false,vence_en=now()-interval '1 second';set role service_role");
 await assert.rejects(db.query('select canjear_vinculo_ine($1,$2)',[codigo,token]),/QR venció/);
});
test('054: cliente no fija token, paciente ajeno al emisor ni expiración; otra cuenta no cancela',async t=>{
 const {db,id}=await base(t);
 await assert.rejects(db.query('insert into identificacion_vinculos(paciente_id,creado_por,codigo_hash,token_hash) values($1,$2,$3,$4)',[paciente,uid,'e'.repeat(64),token]),/permission denied/);
 await assert.rejects(db.query('insert into identificacion_vinculos(paciente_id,creado_por,codigo_hash) values($1,$2,$3)',[paciente,otro,'e'.repeat(64)]),/row-level/);
 await db.exec(`reset role;select set_config('request.uid','${otro}',false);set role authenticated`);
 await assert.rejects(db.query('select cancelar_vinculo_ine($1)',[id]),/esta sesión/);
});
test('marco INE recorta la misma región visible en video horizontal y vertical',()=>{
 for(const [w,h] of [[1920,1080],[1080,1920],[640,480]]){
  const r=recorteMarcoIne(w,h,358,268.5);
  assert.ok(r.x>=0&&r.y>=0&&r.x+r.ancho<=w+.01&&r.y+r.alto<=h+.01);
  assert.ok(Math.abs(r.ancho/r.alto-PROPORCION_INE)<1e-9);
 }
 assert.throws(()=>recorteMarcoIne(0,0,390,300));
});
