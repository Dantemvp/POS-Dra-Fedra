export * from './actualizacion-actions';
const id='00000000-0000-0000-0000-000000000001';
let archivos=[{nombre:`frente-${id}.jpg`,fecha:'2026-12-03T12:00:00Z'}];
const registrar=(tipo:string,datos:unknown)=>{
 const w=window as unknown as {__fedraPruebas:unknown[]};(w.__fedraPruebas??=[]).push({tipo,datos});
};
export const listarIdentificaciones=async()=>({ok:true as const,archivos:[...archivos,...(await fetch('/api/qa-archivos').then(r=>r.json())).archivos]});
export const crearVinculoIdentificacion=async(pacienteId:string)=>fetch('/api/qa-vinculo',{method:'POST',body:JSON.stringify({pacienteId})}).then(r=>r.json());
export const estadoVinculoIdentificacion=async(_paciente:string,id:string)=>fetch(`/api/qa-vinculo?id=${id}`).then(r=>r.json());
export const cancelarVinculoIdentificacion=async(_paciente:string,id:string)=>fetch(`/api/qa-vinculo?id=${id}`,{method:'DELETE'}).then(r=>r.json());
export const abrirOriginalInBody=async()=>({ok:false,error:'No hay documentos reales en el ensayo.'});
export const subirIdentificacion=async(f:FormData)=>{
 const nombre=`${f.get('tipo')}-${crypto.randomUUID()}.jpg`;
 archivos=archivos.filter(a=>a.nombre!==f.get('reemplazar'));archivos.push({nombre,fecha:new Date().toISOString()});
 registrar('identificacion',{tipo:f.get('tipo'),paciente:f.get('paciente_id')});return {ok:true as const,nombre,aviso:''};
};
export const eliminarIdentificacion=async(_paciente:string,nombre:string)=>{archivos=archivos.filter(a=>a.nombre!==nombre);return {ok:true as const};};
export const renombrarPlantilla=async(...datos:unknown[])=>{registrar('titulo',datos);return {ok:true};};
export const ultimoInBody=async(paciente:string)=>({ok:true,datos:paciente==='paciente-b'?{'Peso (kg)':70,IMC:25}:{'Altura (cm)':164,'Peso (kg)':80,IMC:29.7}});
export const crearPaciente=async(_prev:unknown,f:FormData)=>{registrar('paciente',Object.fromEntries(f));return {ok:true,id};};
export const editarPaciente=async(...datos:unknown[])=>{registrar('editar-paciente',datos);return {ok:true,id};};
export const registrarCorte=async(datos:{efectivoContado:number})=>{
 registrar('corte',datos);return {ok:true,corte:{id:'corte-ficticio',fecha:'03/12/2026',responsable:'Colaboradora ficticia',totalVentas:100,totalCobros:0,efectivoEsperado:100,efectivoContado:datos.efectivoContado,diferencia:datos.efectivoContado-100,productos:1,pacientes:0,desglose:{efectivo:100},numVentas:1,area:'farmacia' as const,farmaciaIncluida:true,consultorioIncluido:false}};
};

export const cargarReceta=async()=>({ok:true,productoIds:['p1','p2','p3'],sinLigar:['Texto ficticio sin producto']});
export const cobrar=async(...datos:unknown[])=>{registrar('venta',datos);return {ok:true,folio:1,ventaId:'venta-ficticia'};};
