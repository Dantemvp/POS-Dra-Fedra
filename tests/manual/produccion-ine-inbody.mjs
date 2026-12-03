// Ensayo explícito con un único paciente e imágenes ficticios. Retira sus datos al terminar.
// --privado apunta al directorio local de credenciales; nunca imprimir su contenido.
import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {createRequire} from 'node:module';
import {createClient} from '@supabase/supabase-js';
const require=createRequire(import.meta.url);const {chromium}=require('C:/Users/Alex/.codex/worktrees/roup-t70-entrega1-20261111/backend/node_modules/playwright-core');
const privado=process.argv[process.argv.indexOf('--privado')+1];
const keys=JSON.parse(fs.readFileSync(path.join(privado,'.tmp-keys-v39.json'),'utf8'));
const cuentas=JSON.parse(fs.readFileSync(path.join(privado,'accesos.json'),'utf8'));const cuenta=cuentas.find(c=>c.usuario==='alexa');
const opciones={auth:{persistSession:false,autoRefreshToken:false}};
const url='https://kxtznwgdpvbtlsedmjap.supabase.co';const db=createClient(url,keys.find(k=>k.name==='service_role').api_key,opciones),anon=createClient(url,keys.find(k=>k.name==='anon').api_key,opciones);
const ok=r=>{if(r.error)throw new Error(r.error.message);return r.data;};
let paciente,inbodyPath;const browser=await chromium.launch({headless:true});
try{
 paciente=ok(await db.from('pacientes').insert({nombre:'PRUEBA TÉCNICA FICTICIA TEMPORAL',direccion:'Datos sintéticos para verificar carga; retirar al terminar'}).select('id').single()).id;
 const ctx=await browser.newContext({viewport:{width:1280,height:900}});const pc=await ctx.newPage();
 await pc.goto('https://sistema-fedra.vercel.app/login');await pc.locator('input[autocomplete=username]').fill(cuenta.usuario);await pc.locator('input[type=password]').fill(cuenta.password);await pc.getByRole('button',{name:'Iniciar sesión',exact:true}).click();await pc.waitForURL('**/dashboard');
 await pc.goto(`https://sistema-fedra.vercel.app/pacientes/${paciente}`);await pc.getByText('Identificación del paciente',{exact:true}).click();await pc.getByRole('button',{name:'Cargar desde celular con QR',exact:true}).click();
 const enlace=await pc.getByRole('link',{name:'Abrir captura'}).getAttribute('href');assert.ok(enlace.includes('/capturar-ine#vinculo='));assert.ok(!enlace.includes(paciente));
 const mc=await browser.newContext({viewport:{width:390,height:844}});const movil=await mc.newPage();await movil.goto(enlace);await movil.getByText('Expediente vinculado',{exact:true}).waitFor();
 const foto=async lado=>({name:`ficticia-${lado}.jpg`,mimeType:'image/jpeg',buffer:Buffer.from(await movil.evaluate(lado=>{const c=document.createElement('canvas');c.width=900;c.height=570;const x=c.getContext('2d');x.fillStyle=lado==='frente'?'#e5e8dc':'#e9dace';x.fillRect(0,0,900,570);x.fillStyle='#222';x.font='40px Arial';x.fillText('SIN DATOS REALES: '+lado,40,250);return c.toDataURL('image/jpeg').split(',')[1];},lado),'base64')});
 const frente=await foto('frente'),reverso=await foto('reverso');
 await movil.getByLabel('Archivo del frente').setInputFiles(frente);await movil.getByRole('button',{name:'Usar foto del frente',exact:true}).click();await movil.getByRole('button',{name:'Continuar con el reverso',exact:true}).click();await movil.getByLabel('Archivo del reverso').setInputFiles(reverso);await movil.getByRole('button',{name:'Usar foto del reverso',exact:true}).click();await movil.getByRole('button',{name:'Enviar frente y reverso al expediente',exact:true}).click();await movil.getByRole('heading',{name:'INE enviada'}).waitFor();
 await pc.getByText('Frente y reverso recibidos y vinculados a este paciente.').waitFor();const lista=pc.locator('details').filter({has:pc.getByText('Identificación del paciente',{exact:true})}).locator('li');await lista.nth(1).waitFor();assert.equal(await lista.count(),2);
 let archivos=ok(await db.storage.from('identificaciones-pacientes').list(`pacientes/${paciente}`));assert.equal(archivos.length,2);assert.ok(ok(await db.from('identificacion_vinculos').select('completado_en').eq('paciente_id',paciente).single()).completado_en);
 const publico=await anon.storage.from('identificaciones-pacientes').list(`pacientes/${paciente}`);assert.ok(publico.error||!publico.data?.length);
 // Sustitución real por cuenta de empleada: carga nueva y retira la anterior tras confirmación.
 const bloque=pc.locator('details').filter({has:pc.getByText('Identificación del paciente',{exact:true})});
 const chooser=pc.waitForEvent('filechooser');await bloque.getByRole('button',{name:'Sustituir',exact:true}).first().click();await (await chooser).setFiles(frente);await bloque.getByRole('button',{name:'Guardar y sustituir',exact:true}).click();await pc.getByText('Identificación guardada en el espacio privado de este paciente.').waitFor();
 archivos=ok(await db.storage.from('identificaciones-pacientes').list(`pacientes/${paciente}`));assert.equal(archivos.length,2);
 console.log('Producción: QR temporal público vincula un celular, ambas imágenes sintéticas llegan al expediente correcto, bucket niega lectura anónima y empleada sustituye una carga.');
 // InBody sin IA: prueba el protocolo real con mediciones ficticias y original sintético.
 const perfil=ok(await db.from('usuarios').select('auth_uid').eq('usuario','alexa').single());const usuario=ok(await db.auth.admin.getUserById(perfil.auth_uid)).user;
 const clinica=createClient(url,keys.find(k=>k.name==='anon').api_key,opciones);ok(await clinica.auth.signInWithPassword({email:usuario.email,password:cuenta.password}));
 const tipo=ok(await db.from('tipos_historia').select('id').eq('nombre','InBody').single());
 inbodyPath=`inbody/${paciente}/${crypto.randomUUID()}.jpg`;ok(await clinica.storage.from('archivos').upload(inbodyPath,frente.buffer,{contentType:'image/jpeg',upsert:false}));
 ok(await clinica.rpc('registrar_original_inbody',{p_paciente:paciente,p_path:inbodyPath}));
 const datos={'Peso (kg)':'70','Altura (cm)':'164','Grasa visceral':'0',_documento_inbody:inbodyPath};
 const hid=ok(await clinica.rpc('guardar_inbody_original',{p_paciente:paciente,p_tipo:tipo.id,p_datos:datos}));
 assert.equal(ok(await clinica.rpc('guardar_inbody_original',{p_paciente:paciente,p_tipo:tipo.id,p_datos:datos})),hid);
 assert.ok((await clinica.rpc('descartar_original_inbody',{p_path:inbodyPath})).error);
 ok(await clinica.from('historias_clinicas').update({datos:{...datos,'Peso (kg)':'69.5'}}).eq('id',hid));
 const reabierto=ok(await clinica.from('historias_clinicas').select('datos').eq('id',hid).single());assert.equal(reabierto.datos['Peso (kg)'],'69.5');assert.equal(reabierto.datos['Grasa visceral'],'0');
 assert.ok((await clinica.from('historias_clinicas').update({datos:{...datos,_documento_inbody:inbodyPath+'otro'}}).eq('id',hid)).error);
 console.log('Producción: InBody sintético guarda/reabre mediciones y cero, reintento no duplica, edición mantiene original y BD rechaza sustituirlo/cancelarlo después de guardar.');
}finally{
 await browser.close();
 if(paciente){
  ok(await db.from('historias_clinicas').delete().eq('paciente_id',paciente));
  if(inbodyPath){ok(await db.storage.from('archivos').remove([inbodyPath]));}
  ok(await db.from('inbody_originales').delete().eq('paciente_id',paciente));
  const archivos=ok(await db.storage.from('identificaciones-pacientes').list(`pacientes/${paciente}`));if(archivos.length)ok(await db.storage.from('identificaciones-pacientes').remove(archivos.map(a=>`pacientes/${paciente}/${a.name}`)));
  ok(await db.from('identificacion_vinculos').delete().eq('paciente_id',paciente));ok(await db.from('pacientes').delete().eq('id',paciente));
  assert.equal(ok(await db.from('pacientes').select('id').eq('id',paciente)).length,0);
  console.log('Retirados paciente, historia, vínculos y archivos ficticios. Sin ventas, caja, inventario ni documentos de pacientes reales modificados.');
 }
}
