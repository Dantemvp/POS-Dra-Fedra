import React from 'react';
import {createRoot} from 'react-dom/client';
import POS from '../../src/app/(app)/ventas/pos';
import NuevoPaciente from '../../src/app/(app)/pacientes/NuevoPaciente';
import EditarPaciente from '../../src/app/(app)/pacientes/[id]/EditarPaciente';
import IdentificacionesPaciente from '../../src/app/(app)/pacientes/[id]/IdentificacionesPaciente';
import CierreCiego from '../../src/app/(app)/caja/CierreCiego';
import NuevaReceta from '../../src/app/(app)/recetas/NuevaReceta';
import AjustadorReceta from '../../src/app/(app)/recetas/[id]/AjustadorReceta';
import CuestionarioHistoria from '../../src/app/formulario/historia/CuestionarioHistoria';
import CapturaVinculada from '../../src/app/capturar-ine/CapturaVinculada';
import CamposHistoria from '../../src/components/CamposHistoria';
import {prepararCamposHistoria,type CampoHistoria} from '../../src/lib/historia-campos';
import {crearCamposRemotos} from '../../src/lib/historia-remota';
import originales from './actualizacion-campos.json';
const id='00000000-0000-0000-0000-000000000001';
const plantilla={id:'p',categoria:'FASE 1',nombre:'Combinación ficticia',fases:[1],fase_texto:'Fase 1: 21 días',items:[{medicamento:'Ejemplo A',dosis:'Texto ficticio',indicaciones:'Para pruebas',duracion_dias:21}]};
const vista=location.pathname==='/capturar-ine'?'captura':new URLSearchParams(location.search).get('vista');
function Habitus(){const [valores,setValores]=React.useState<Record<string,unknown>>({});return <CamposHistoria sexo={null} campos={[{id:'habitus',etiqueta:'Habitus externo',seccion:'Exploración',tipo_dato:'textarea',opciones:null,orden:1,requerido:false}]} valores={valores} onChange={(id,valor)=>setValores(p=>({...p,[id]:valor}))}/>;}
createRoot(document.getElementById('root')!).render(vista==='captura'?<main className="mx-auto max-w-xl p-4"><CapturaVinculada/></main>:vista==='habitus'?<Habitus/>:<main className="mx-auto max-w-4xl space-y-5 p-4">
<h1 className="text-xl text-zinc-900">Ensayo local con datos ficticios</h1>
{vista==='ventas'?<POS vendedor="Colaboradora ficticia" productos={[{id:'p1',nombre:'Producto uno',precio:100,stock:5,requiere_receta:false,codigo_barras:'750001'},{id:'p2',nombre:'Producto dos',precio:200,stock:5,requiere_receta:false,codigo_barras:'750002'},{id:'p3',nombre:'Agotado',precio:300,stock:0,requiere_receta:false,codigo_barras:'750003'}]}/>:vista==='corte'?<CierreCiego area="farmacia"/>:vista==='identificacion'?<IdentificacionesPaciente pacienteId={id}/>:vista==='paciente'?<><NuevoPaciente/><EditarPaciente paciente={{id,nombre:'Persona ficticia',apellidos:null,telefono_wpp:null,fecha_nac:'1994-06-27',sexo:'Masculino',email:null,direccion:null}}/></>:vista==='receta'?<><NuevaReceta pacientes={[{id,nombre:'Persona ficticia'},{id:'paciente-b',nombre:'Otra persona'}]} productos={[{id:'producto',nombre:'Ejemplo A'}]} plantillas={[plantilla]} puedeRenombrar/><AjustadorReceta recetaId="receta-ficticia" nombre="Persona ficticia" edad="32" fecha="03/12/2026" folio={1} fase={1} items={[{id:'item',medicamento:'Ejemplo A',dosis:'Texto ficticio',duracion_dias:21,indicaciones:'Para pruebas'}]} ajustes={{fase_texto:'Fase 1: 21 días'}} metricasReceta={null} plantillas={[]} puedeAjustar/></>:<CuestionarioHistoria campos={crearCamposRemotos(prepararCamposHistoria(originales as CampoHistoria[]))}/>}
</main>);
