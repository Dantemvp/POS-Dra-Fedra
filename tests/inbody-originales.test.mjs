import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {leerMigracion} from './fixtures/nom004.mjs';
const uid='00000000-0000-0000-0000-000000000001',paciente='00000000-0000-0000-0000-000000000003',tipo='00000000-0000-0000-0000-000000000004';
const path=`inbody/${paciente}/1740-estudio.jpg`;
const datos={'Peso (kg)':'70','Altura (cm)':'164',_documento_inbody:path};
async function base(t){
 const db=new PGlite();t.after(()=>db.close());
 await db.exec(`create role authenticated;create role anon;create role service_role;create schema auth;create schema storage;
 create function auth.uid() returns uuid language sql stable as $$select '${uid}'::uuid$$;
 create table usuarios(id uuid primary key,auth_uid uuid,rol text,activo boolean);
 create table pacientes(id uuid primary key);create table tipos_historia(id uuid primary key,nombre text);
 create table historias_clinicas(id uuid primary key default gen_random_uuid(),paciente_id uuid,tipo_historia_id uuid,datos jsonb,doctora_id uuid);
 create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text);
 alter table storage.objects enable row level security;
 insert into usuarios values('${uid}','${uid}','gerente',true);insert into pacientes values('${paciente}');insert into tipos_historia values('${tipo}','InBody');
 insert into storage.objects(bucket_id,name) values('archivos','${path}'),('archivos','productos/prueba.jpg');
 create function current_rol() returns text language sql stable security definer as $$select rol from usuarios where auth_uid=auth.uid() and activo$$;
 grant usage on schema public,storage,auth to authenticated;grant select on usuarios,pacientes,tipos_historia to authenticated;grant select,insert,update on historias_clinicas to authenticated;
 grant all on storage.objects to authenticated;alter default privileges grant all on tables to public,anon,authenticated;`);
 await db.exec(leerMigracion('20260529000010_storage_policies.sql'));
 await db.exec(leerMigracion('20261203000055_originales_inbody.sql'));
 await db.exec('set role authenticated');
 await db.query('select registrar_original_inbody($1,$2)',[paciente,path]);
 return db;
}
const guardar=db=>db.query('select guardar_inbody_original($1,$2,$3) id',[paciente,tipo,JSON.stringify(datos)]);
test('055: SDK directo reclama original al insertar y no puede sustituirlo ni borrarlo después',async t=>{
 const db=await base(t);
 const id=(await db.query('insert into historias_clinicas(paciente_id,tipo_historia_id,datos) values($1,$2,$3) returning id',[paciente,tipo,JSON.stringify(datos)])).rows[0].id;
 assert.equal((await db.query('select estado,historia_id from inbody_originales')).rows[0].historia_id,id);
 await assert.rejects(db.query('select descartar_original_inbody($1)',[path]),/se conserva/);
 await assert.rejects(db.query("update historias_clinicas set datos=datos-'_documento_inbody' where id=$1",[id]),/se conserva/);
 await assert.rejects(db.query("update historias_clinicas set datos=jsonb_set(datos,'{_documento_inbody}',to_jsonb($1::text)) where id=$2",[path+'2',id]),/se conserva/);
 await db.query("update historias_clinicas set datos=jsonb_set(datos,'{Peso (kg)}','\"69\"') where id=$1",[id]);
 assert.equal((await db.query('select datos from historias_clinicas')).rows[0].datos['Peso (kg)'],'69');
});
test('055: guardar gana a cancelar, conserva original y reintento no duplica historia',async t=>{
 const db=await base(t);const id=(await guardar(db)).rows[0].id;assert.equal((await guardar(db)).rows[0].id,id);
 await assert.rejects(db.query('select descartar_original_inbody($1)',[path]),/ya está guardado/);
 assert.equal((await db.query('delete from storage.objects where name=$1 returning id',[path])).rows.length,0);
 assert.equal((await db.query('select count(*)::int n from historias_clinicas')).rows[0].n,1);
 await db.exec('reset role');await db.query('delete from historias_clinicas where id=$1',[id]);
 assert.equal((await db.query('select historia_id from inbody_originales')).rows[0].historia_id,null);
 assert.equal((await db.query('select count(*)::int n from storage.objects where name=$1',[path])).rows[0].n,1);
});
test('055: cancelar gana a guardar, permite retirar solo carga descartada y no crea referencia rota',async t=>{
 const db=await base(t);await db.query('select descartar_original_inbody($1)',[path]);
 assert.equal((await db.query('delete from storage.objects where name=$1 returning id',[path])).rows.length,1);
 await assert.rejects(guardar(db),/se canceló/);
 assert.equal((await db.query('select count(*)::int n from historias_clinicas')).rows[0].n,0);
});
test('055 con políticas010 reales: no sobrescribe original, farmacia no lo lee ni agrega; producto mantiene permisos',async t=>{
 const db=await base(t);
 assert.equal((await db.query("update storage.objects set name='otra-ruta' where name=$1 returning id",[path])).rows.length,0);
 await assert.rejects(db.query("update storage.objects set name=$1 where name='productos/prueba.jpg'",[path+'2']),/row-level/);
 await db.exec("reset role;update usuarios set rol='farmacia';set role authenticated");
 assert.equal((await db.query("select name from storage.objects where name like 'inbody/%'")).rows.length,0);
 assert.equal((await db.query("select name from storage.objects where name='productos/prueba.jpg'")).rows.length,1);
 await assert.rejects(db.query("insert into storage.objects(bucket_id,name) values('archivos',$1)",[path+'2']),/row-level/);
 await assert.rejects(db.query("update inbody_originales set estado='descartado'"),/permission denied/);
});
