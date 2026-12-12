import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { baseConPlantilla, camposDeLaPlantilla, leerMigracion } from './fixtures/nom004.mjs';
import { crearCamposRemotos, importarRespuestasRemotas, validarArchivoRemoto, textoRespuestasRemotas } from '../src/lib/historia-remota.ts';
import { cargarTS } from './helpers/modulo-ts.mjs';

const migracion=leerMigracion('20261210193928_direccion_opcional_historia.sql');
async function base(t) {
 const db=await baseConPlantilla();t.after(()=>db.close());
 await db.exec(leerMigracion('20260915000044_hc_captura_rapida.sql'));
 await db.exec("create table pacientes(id int primary key,direccion text); insert into pacientes values(1,'Dirección previa ficticia'); create table historias_clinicas(id int primary key,datos jsonb); insert into historias_clinicas values(1,'{\"respuesta-anterior\":\"Texto previo ficticio\"}')");
 return db;
}
const sobre=respuestas=>JSON.stringify({formato:'fedra-historia-paciente',version:1,nombre:'PRUEBA Persona',fecha_nac:null,sexo:null,respuestas});

test('FED-046: dirección opcional sin cambiar preguntas, pacientes ni historias previas; idempotente',async t=>{
 const db=await base(t);const antes=await camposDeLaPlantilla(db);
 const pacientes=(await db.query('select * from pacientes')).rows;const historias=(await db.query('select * from historias_clinicas')).rows;
 await db.exec(migracion);const despues=await camposDeLaPlantilla(db);const direccion=despues.find(c=>c.etiqueta==='Dirección');
 assert.equal(despues.length,antes.length+1);assert.deepEqual(despues.filter(c=>c.id!==direccion.id),antes);
 assert.deepEqual({tipo:direccion.tipo_dato,seccion:direccion.seccion,requerido:direccion.requerido,oculto:direccion.oculto,defecto:direccion.valor_default,depende:direccion.depende_de,valor:direccion.depende_valor,sexo:direccion.solo_sexo,rol:direccion.rol},{tipo:'texto',seccion:'I. Identificación',requerido:false,oculto:false,defecto:null,depende:null,valor:null,sexo:null,rol:null});
 assert.deepEqual((await db.query('select * from pacientes')).rows,pacientes);assert.deepEqual((await db.query('select * from historias_clinicas')).rows,historias);
 await db.exec(migracion);assert.deepEqual(await camposDeLaPlantilla(db),despues);
});

test('FED-046: formulario interno/remoto y archivo conservan dirección opcional y archivos previos',async t=>{
 const db=await base(t);const anterior=crearCamposRemotos(await camposDeLaPlantilla(db));const previo=sobre({});
 await db.exec(migracion);const destino=await camposDeLaPlantilla(db);const publicos=crearCamposRemotos(destino);const direccion=publicos.find(c=>c.etiqueta==='Dirección');
 assert.deepEqual(publicos.filter(c=>c.id!==direccion.id),anterior);
 assert.deepEqual(validarArchivoRemoto(previo,publicos).respuestas,{});
 const archivo=validarArchivoRemoto(sobre({[direccion.id]:'Calle ficticia 123, colonia de prueba'}),publicos);
 const importado=importarRespuestasRemotas(archivo,publicos,destino);
 assert.equal(importado[destino.find(c=>c.etiqueta==='Dirección').id],'Calle ficticia 123, colonia de prueba');
 assert.match(textoRespuestasRemotas(archivo,publicos),/Dirección: Calle ficticia 123/);
 assert.throws(()=>validarArchivoRemoto(sobre({[direccion.id]:'x'.repeat(1001)}),publicos),/Revisa la respuesta/);
 const modulo=await cargarTS(new URL('../src/components/CamposHistoria.tsx',import.meta.url));t.after(modulo.limpiar);
 for(const campos of [[destino.find(c=>c.etiqueta==='Dirección')],[direccion]]) {
  const html=renderToStaticMarkup(React.createElement(modulo.modulo.default,{campos,valores:{},sexo:null,onChange(){}}));
  assert.match(html,/>Dirección<\/label>/);assert.match(html,/type="text"/);assert.match(html,/maxLength="1000"/i);assert.doesNotMatch(html,/required|value="[^\"]+"/);
 }
});

for(const caso of ['duplicada','configuración incompatible','plantilla ambigua'])test(`FED-046: aborta ante ${caso} sin sobrescribir`,async t=>{
 const db=await base(t);await db.exec(migracion);
 if(caso==='duplicada')await db.exec("insert into campos_historia(tipo_historia_id,etiqueta,tipo_dato,seccion) select tipo_historia_id,' Direccion ','texto',seccion from campos_historia where etiqueta='Dirección'");
 else if(caso==='configuración incompatible')await db.exec("update campos_historia set requerido=true where etiqueta='Dirección'");
 else await db.exec("insert into tipos_historia(nombre) values('Historia Clínica (NOM-004)')");
 const antes=(await db.query('select * from campos_historia order by id')).rows;
 await assert.rejects(db.exec(migracion),/duplicadas|configuración distinta|ambigua/);await db.exec('rollback');
 assert.deepEqual((await db.query('select * from campos_historia order by id')).rows,antes);
});

test('FED-046: reutiliza alias compatible sin duplicar ni renombrar IDs',async t=>{
 const db=await base(t);await db.exec(migracion);
 await db.exec("update campos_historia set etiqueta=' Direccion ' where etiqueta='Dirección'");
 const antes=(await db.query('select * from campos_historia order by id')).rows;
 await db.exec(migracion);assert.deepEqual((await db.query('select * from campos_historia order by id')).rows,antes);
 assert.doesNotThrow(()=>crearCamposRemotos(antes));
});
