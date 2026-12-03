"use client";
import { useMemo, useState, useTransition } from "react";
import { categoriasDe, etiquetaDiscrepa, type PlantillaReceta } from "./plantillas";
import { renombrarPlantilla } from "./actions";

export default function SelectorPlantillas({plantillas,onAplicar,categoriaSugerida,puedeRenombrar=false}:{
 plantillas:PlantillaReceta[];onAplicar:(plantilla:PlantillaReceta)=>void;categoriaSugerida?:string|null;puedeRenombrar?:boolean;
}) {
 const categorias=useMemo(()=>categoriasDe(plantillas),[plantillas]);
 const [abierto,setAbierto]=useState(false);
 const [categoria,setCategoria]=useState(categoriaSugerida && categorias.includes(categoriaSugerida)?categoriaSugerida:categorias[0]??'');
 const [elegida,setElegida]=useState<PlantillaReceta|null>(null);
 const [revisada,setRevisada]=useState(false);
 const [titulo,setTitulo]=useState('');
 const [nombres,setNombres]=useState<Record<string,string>>({});
 const [mensaje,setMensaje]=useState('');
 const [pending,iniciar]=useTransition();
 const boton='min-h-11 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-800 disabled:opacity-40';
 if(!plantillas.length)return null;
 return <div className="mb-4 rounded-xl border border-zinc-200 bg-stone-50 p-3 no-print">
 <button type="button" aria-expanded={abierto} onClick={()=>setAbierto(v=>!v)} className="flex min-h-12 w-full items-center justify-between rounded-lg bg-zinc-900 px-4 py-3 text-left text-sm font-semibold text-white"><span>Elegir fase o combinación</span><span>{abierto?'Cerrar':`${plantillas.length} opciones`}</span></button>
 {abierto && <div className="mt-3 space-y-3">
 <label className="block text-sm text-zinc-700">Grupo<select value={categoria} onChange={e=>{setCategoria(e.target.value);setElegida(null);}} className="mt-1 min-h-11 w-full rounded-lg border border-zinc-300 bg-white px-3">{categorias.map(c=><option key={c}>{c}</option>)}</select></label>
 <ul className="space-y-2">{plantillas.filter(p=>p.categoria===categoria).map(p=><li key={p.id}><button type="button" className={`${boton} w-full text-left`} onClick={()=>{setElegida({...p,nombre:nombres[p.id]??p.nombre});setRevisada(false);setTitulo(nombres[p.id]??p.nombre);setMensaje('');}}>{nombres[p.id]??p.nombre}<span className="block text-xs text-zinc-600">{p.fase_texto??'Sin fase impresa'} · {p.items.length} medicamentos</span>{etiquetaDiscrepa(p)&&<span className="block text-xs text-amber-800">La fase del grupo y la impresa son distintas. Requiere revisión.</span>}</button></li>)}</ul>
 {elegida && <section aria-label="Revisar combinación" className="space-y-3 rounded-lg border border-stone-400 bg-white p-4">
 <h3 className="font-semibold text-zinc-900">{elegida.nombre}</h3><p className="text-sm text-zinc-700">Grupo: {elegida.categoria}. Texto impreso: {elegida.fase_texto??'Sin definir'}.</p>
 {etiquetaDiscrepa(elegida)&&<p role="alert" className="text-sm text-amber-800">El grupo y la fase impresa no coinciden. Confirma con Fedra cuál corresponde antes de guardar la receta.</p>}
 <ol className="space-y-2 text-sm text-zinc-700">{elegida.items.map((it,i)=><li key={i}><p>{i+1}. {it.medicamento}</p><p>{it.dosis} · {it.duracion_dias?`${it.duracion_dias} días`:'Duración sin definir'}</p><p>{it.indicaciones}</p></li>)}</ol>
 <label className="flex min-h-11 items-center gap-3 text-sm text-zinc-800"><input type="checkbox" checked={revisada} onChange={e=>setRevisada(e.target.checked)} />Revisé esta combinación con las indicaciones de la doctora.</label>
 <button type="button" disabled={!revisada} className={boton} onClick={()=>{onAplicar(elegida);setAbierto(false);setElegida(null);}}>Aplicar combinación revisada</button>
 {puedeRenombrar && <div className="space-y-2 border-t border-zinc-200 pt-3"><label className="block text-sm text-zinc-700">Título de esta combinación<input value={titulo} maxLength={200} onChange={e=>setTitulo(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-zinc-300 px-3" /></label><button type="button" disabled={pending||!titulo.trim()} className={boton} onClick={()=>iniciar(async()=>{try{const r=await renombrarPlantilla(elegida.id,elegida.nombre,titulo);if(r.ok){setNombres(n=>({...n,[elegida.id]:titulo.trim()}));setElegida({...elegida,nombre:titulo.trim()});setMensaje('Título guardado. Los medicamentos permanecen iguales.');}else setMensaje(r.error??'No se pudo guardar.');}catch{setMensaje('No se pudo confirmar el cambio. Actualiza antes de reintentar.');}})}>Guardar título</button></div>}
 {mensaje&&<p role="status" className="text-sm text-zinc-700">{mensaje}</p>}
 </section>}
 <p className="text-xs text-zinc-600">Aplicar una combinación reemplaza los renglones capturados. La doctora valida su contenido clínico.</p>
 </div>}
 </div>;
}
