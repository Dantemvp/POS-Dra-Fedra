"use client";
/* eslint-disable @next/next/no-img-element -- Las vistas previas usan blobs privados locales. */
import {useEffect,useRef,useState,useTransition} from 'react';
import {QRCodeSVG} from 'qrcode.react';
import {listarIdentificaciones,subirIdentificacion,abrirIdentificacion,eliminarIdentificacion,crearVinculoIdentificacion,estadoVinculoIdentificacion,cancelarVinculoIdentificacion} from '../identificaciones-actions';
import {MAX_IDENTIFICACION_BYTES,TIPOS_IDENTIFICACION,type TipoIdentificacion} from '@/lib/identificacion-paciente';
type Archivo={nombre:string;fecha:string|null};
type Seleccion={file:File;tipo:TipoIdentificacion;reemplazar:string;url?:string};
export default function IdentificacionesPaciente({pacienteId,captura=false}:{pacienteId:string;captura?:boolean}) {
 const [archivos,setArchivos]=useState<Archivo[]|null>(null);const [tipo,setTipo]=useState<TipoIdentificacion>('frente');
 const [reemplazar,setReemplazar]=useState('');const [seleccion,setSeleccion]=useState<Seleccion|null>(null);
 const [mensaje,setMensaje]=useState('');const [qr,setQr]=useState('');
 const [vinculo,setVinculo]=useState<{id:string;vence:string}|null>(null);const [estado,setEstado]=useState('');
 const [pending,iniciar]=useTransition();const archivo=useRef<HTMLInputElement>(null);const camara=useRef<HTMLInputElement>(null);
 const consultar=archivos!==null;
 async function listar(){const r=await listarIdentificaciones(pacienteId);if(r.ok)setArchivos(r.archivos);else setMensaje(r.error);}
 useEffect(()=>{
  if(!consultar)return;
  const timer=setInterval(async()=>{try{const r=await listarIdentificaciones(pacienteId);if(r.ok)setArchivos(r.archivos);}catch{/* Actualizar lista permite reintentar. */}},10000);
  return()=>clearInterval(timer);
 },[pacienteId,consultar]);
 useEffect(()=>{
  if(!vinculo)return;let activo=true;
  const timer=setInterval(async()=>{try{
   const r=await estadoVinculoIdentificacion(pacienteId,vinculo.id);if(!activo||!r.ok)return;
   if(r.estado.completado_en){setEstado('Frente y reverso recibidos y vinculados a este paciente.');const lista=await listarIdentificaciones(pacienteId);if(activo&&lista.ok)setArchivos(lista.archivos);clearInterval(timer);}
   else if(r.estado.cancelado||Date.parse(r.estado.vence_en)<Date.now()){setEstado('El vínculo terminó. Genera otro QR para continuar.');clearInterval(timer);}
   else setEstado(r.estado.canjeado_en?'Celular vinculado. Esperando frente y reverso…':'Esperando que escanees el QR…');
  }catch{/* Conserva el vínculo y permite consultar manualmente. */}},3000);
  return()=>{activo=false;clearInterval(timer);};
 },[pacienteId,vinculo]);
 useEffect(()=>()=>{if(seleccion?.url)URL.revokeObjectURL(seleccion.url);},[seleccion]);
 function elegir(file?:File){
  if(!file)return;setMensaje('');
  if(file.size>MAX_IDENTIFICACION_BYTES){setMensaje('El archivo supera 4 MB. Elige una foto más pequeña o un PDF.');return;}
  setSeleccion({file,tipo,reemplazar,url:file.type.startsWith('image/')?URL.createObjectURL(file):undefined});
 }
 function guardar(){
  if(!seleccion||pending)return;const datos=seleccion;
  iniciar(async()=>{const form=new FormData();form.set('paciente_id',pacienteId);form.set('tipo',datos.tipo);form.set('reemplazar',datos.reemplazar);form.set('archivo',datos.file);
   try{const r=await subirIdentificacion(form);if(r.ok){setSeleccion(null);setReemplazar('');setMensaje(r.aviso||'Identificación guardada en el espacio privado de este paciente.');await listar();}else setMensaje(r.error);}
   catch{setMensaje('No se pudo confirmar la carga. Actualiza la lista antes de reintentar.');}
  });
 }
 function generarQr(){iniciar(async()=>{try{
  if(vinculo){const fin=await cancelarVinculoIdentificacion(pacienteId,vinculo.id);if(!fin.ok){setMensaje(fin.error);return;}}
  const r=await crearVinculoIdentificacion(pacienteId);if(!r.ok){setMensaje(r.error);return;}
  setVinculo({id:r.id,vence:r.vence});setQr(`${window.location.origin}/capturar-ine#vinculo=${r.codigo}`);setEstado('Esperando que escanees el QR…');setMensaje('');
 }catch{setMensaje('No se pudo generar el QR. Intenta de nuevo.');}});}
 const boton='min-h-11 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-700 disabled:opacity-40';
 async function abrir(a:Archivo,descargar:boolean){const ventana=window.open('about:blank','_blank');if(ventana)ventana.opener=null;try{const r=await abrirIdentificacion(pacienteId,a.nombre,descargar);if(r.ok&&ventana)ventana.location.replace(r.url);else{ventana?.close();setMensaje(r.ok?'Permite abrir ventanas para consultar el archivo.':r.error);}}catch{ventana?.close();setMensaje('No se pudo abrir la identificación.');}}
 return <details open={captura||undefined} className="mb-6 rounded-xl bg-white p-4 ring-1 ring-zinc-200" onToggle={e=>{if(e.currentTarget.open&&archivos===null&&!pending)iniciar(async()=>{try{await listar();}catch{setMensaje('No se pudo consultar la lista.');}});}}>
 <summary className="cursor-pointer text-sm font-medium text-zinc-900">Identificación del paciente</summary>
 <div className="mt-4 space-y-4">
 {!captura&&<div className="space-y-3 rounded-xl bg-zinc-50 p-4"><p className="text-sm text-zinc-700">Escanea el QR con tu celular. La cámara te guiará para tomar frente y reverso y enviarlos juntos a este expediente.</p><button type="button" disabled={pending} onClick={generarQr} className="min-h-12 rounded-xl bg-zinc-900 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50">{qr?'Generar otro QR':'Cargar desde celular con QR'}</button>
 {qr&&<div className="space-y-3"><div className="inline-block rounded-lg bg-white p-2"><QRCodeSVG value={qr} size={210} marginSize={2}/></div><p className="text-sm text-zinc-600">El QR vence a las {new Date(vinculo!.vence).toLocaleTimeString('es-MX',{hour:'2-digit',minute:'2-digit'})} y vincula un solo celular.</p><a href={qr} target="_blank" rel="noopener noreferrer" className="block text-sm underline">Abrir captura</a><p role="status" className="text-sm font-semibold text-zinc-700">{estado}</p><button type="button" disabled={pending} className={boton} onClick={()=>iniciar(async()=>{const r=await cancelarVinculoIdentificacion(pacienteId,vinculo!.id);if(!r.ok){setMensaje(r.error);return;}setVinculo(null);setQr('');setEstado('');setMensaje('Vínculo cancelado. Las identificaciones ya guardadas permanecen en el expediente.');})}>Cancelar vínculo</button></div>}
 </div>}
 <p className="text-sm text-zinc-600">También puedes elegir un archivo. JPG, PNG, WebP o PDF, hasta 4 MB; revisa el lado antes de guardarlo.</p>
 <label className="block text-sm text-zinc-700">Documento<select disabled={pending||!!seleccion} value={tipo} onChange={e=>{setTipo(e.target.value as TipoIdentificacion);setReemplazar('');}} className="mt-1 min-h-11 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2">{Object.entries(TIPOS_IDENTIFICACION).map(([v,etiqueta])=><option key={v} value={v}>{etiqueta}</option>)}</select></label>
 <div className="flex flex-wrap gap-2"><button type="button" className={boton} disabled={pending||!!seleccion} onClick={()=>camara.current?.click()}>Tomar foto</button><button type="button" className={boton} disabled={pending||!!seleccion} onClick={()=>archivo.current?.click()}>Elegir archivo</button><button type="button" className={boton} disabled={pending} onClick={()=>iniciar(async()=>{try{await listar();}catch{setMensaje('No se pudo consultar la lista.');}})}>Actualizar lista</button></div>
 <input ref={camara} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" className="hidden" onChange={e=>{elegir(e.target.files?.[0]);e.target.value='';}}/>
 <input ref={archivo} type="file" accept="image/jpeg,image/png,image/webp,application/pdf,.pdf" className="hidden" onChange={e=>{elegir(e.target.files?.[0]);e.target.value='';}}/>
 {seleccion&&<section className="space-y-3 rounded-xl border border-zinc-300 p-4" aria-label="Revisar archivo antes de guardar"><p className="text-sm font-semibold text-zinc-900">{TIPOS_IDENTIFICACION[seleccion.tipo]}: {seleccion.file.name}</p>{seleccion.url&&<img src={seleccion.url} alt="Archivo pendiente de guardar" className="max-h-72 w-full rounded-lg object-contain"/>}<p className="text-sm text-zinc-600">{seleccion.reemplazar?'La identificación anterior se conserva hasta confirmar la nueva carga.':'Este archivo todavía no se ha guardado en el expediente.'}</p><div className="flex flex-wrap gap-2"><button type="button" disabled={pending} className={boton} onClick={guardar}>{seleccion.reemplazar?'Guardar y sustituir':'Guardar archivo'}</button><button type="button" disabled={pending} className={boton} onClick={()=>{setSeleccion(null);setReemplazar('');setMensaje('Selección cancelada; no se cargó el archivo.');}}>Cancelar selección</button></div></section>}
 {reemplazar&&!seleccion&&<p role="status" className="text-sm text-zinc-700">Elige el archivo correcto para sustituir esta identificación. <button type="button" className="underline" onClick={()=>setReemplazar('')}>Cancelar sustitución</button></p>}
 <ul className="space-y-3">{archivos?.map(a=><li key={a.nombre} className="space-y-2 rounded-xl bg-zinc-50 p-3 text-sm text-zinc-700"><p>{TIPOS_IDENTIFICACION[a.nombre.split('-')[0] as TipoIdentificacion]} · {a.fecha?new Date(a.fecha).toLocaleDateString('es-MX'):'Sin fecha'}</p><div className="flex flex-wrap gap-2"><button type="button" className={boton} disabled={pending} onClick={()=>iniciar(()=>abrir(a,false))}>Ver</button><button type="button" className={boton} disabled={pending} onClick={()=>iniciar(()=>abrir(a,true))}>Descargar</button><button type="button" className={boton} disabled={pending||!!seleccion} onClick={()=>{setTipo(a.nombre.split('-')[0] as TipoIdentificacion);setReemplazar(a.nombre);archivo.current?.click();}}>Sustituir</button><button type="button" className={boton} disabled={pending} onClick={()=>{if(!window.confirm('¿Eliminar esta identificación del expediente? Comprueba el lado y la fecha antes de continuar.'))return;iniciar(async()=>{try{const r=await eliminarIdentificacion(pacienteId,a.nombre);if(r.ok){setMensaje('Identificación eliminada.');await listar();}else setMensaje(r.error);}catch{setMensaje('No se pudo confirmar la eliminación. Actualiza la lista.');}});}}>Eliminar</button></div></li>)}</ul>
 {archivos?.length===0&&<p className="text-sm text-zinc-500">Sin identificaciones adjuntas.</p>}{pending&&<p role="status" className="text-sm text-zinc-600">Procesando…</p>}{mensaje&&<p role="status" className="text-sm text-zinc-700">{mensaje}</p>}
 </div></details>;
}
