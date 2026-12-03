export const CAMPOS_INBODY: [string,string,string][] = [
  ['peso_kg','Peso','kg'], ['masa_muscular_kg','Masa muscular (MME)','kg'],
  ['grasa_pct','% Grasa corporal','%'], ['grasa_corporal_kg','Masa grasa','kg'], ['imc','IMC',''],
  ['grasa_visceral','Grasa visceral',''], ['tmb_kcal','Tasa metabólica basal','kcal'],
  ['agua_total_l','Agua corporal total','L'], ['masa_libre_grasa_kg','Masa libre de grasa','kg'],
  ['relacion_cintura_cadera','Relación cintura-cadera',''], ['grado_obesidad_pct','Grado de obesidad','%'],
  ['altura_cm','Altura','cm'], ['puntuacion_inbody','Puntuación InBody',''], ['fecha_prueba','Fecha de la prueba',''],
];
export const CLAVE_ORIGINAL_INBODY = '_documento_inbody';
// La fecha dudosa se confirma en pantalla; nunca intercambiamos día y mes por intuición.
export function fechaInBodyParaRevision(valor:unknown):string {
  const texto=String(valor??'').trim();
  let iso=texto;
  const anioPrimero=/^(\d{4})[/.](\d{2})[/.](\d{2})$/.exec(texto);
  const diaPrimero=/^(\d{2})[/.](\d{2})[/.](\d{4})$/.exec(texto);
  if(anioPrimero)iso=`${anioPrimero[1]}-${anioPrimero[2]}-${anioPrimero[3]}`;
  else if(diaPrimero&&(Number(diaPrimero[1])>12||diaPrimero[1]===diaPrimero[2]))iso=`${diaPrimero[3]}-${diaPrimero[2]}-${diaPrimero[1]}`;
  return /^\d{4}-\d{2}-\d{2}$/.test(iso)&&Number.isFinite(Date.parse(iso))&&new Date(iso).toISOString().slice(0,10)===iso?iso:'';
}
export const etiquetaInBody = (label:string,unit:string) => unit ? `${label} (${unit})` : label;
export function rutaInBodyValida(path:unknown,pacienteId:string): path is string {
  return typeof path==='string' && path.startsWith(`inbody/${pacienteId}/`) && path.split('/').length===3
    && !path.includes('..') && !/[\\\x00-\x1f]/.test(path) && path.length<400;
}
export function validarDatosInBody(datos:Record<string,unknown>,pacienteId:string,previos:Record<string,unknown>={}) {
  const permitidas=new Set(CAMPOS_INBODY.map(([,label,unit])=>etiquetaInBody(label,unit)));
  const salida:Record<string,unknown>={};
  for(const [clave,valor] of Object.entries(datos)) {
    if(clave===CLAVE_ORIGINAL_INBODY) {
      if(!rutaInBodyValida(valor,pacienteId)) return {ok:false as const,error:'El original InBody no corresponde a este paciente.'};
      salida[clave]=valor;continue;
    }
    if(!permitidas.has(clave)) {
      if(Object.hasOwn(previos,clave)&&JSON.stringify(valor)===JSON.stringify(previos[clave])) {salida[clave]=valor;continue;}
      return {ok:false as const,error:`Revisa el campo InBody: ${clave}.`};
    }
    if(valor==null||valor==='')continue;
    if(typeof valor!=='number'&&typeof valor!=='string')return {ok:false as const,error:`Revisa ${clave}.`};
    const texto=String(valor).trim().replace(',','.');
    if(clave==='Fecha de la prueba') {
      if(Object.hasOwn(previos,clave)&&valor===previos[clave]){salida[clave]=valor;continue;}
      if(!/^\d{4}-\d{2}-\d{2}$/.test(texto)||!Number.isFinite(Date.parse(texto))||new Date(texto).toISOString().slice(0,10)!==texto)return {ok:false as const,error:'Revisa la fecha del estudio.'};
    } else if(!/^\d+(\.\d+)?$/.test(texto)||!Number.isFinite(Number(texto))||Number(texto)>1000000) return {ok:false as const,error:`Revisa ${clave}.`};
    salida[clave]=texto;
  }
  if(!Object.keys(salida).some(k=>k!==CLAVE_ORIGINAL_INBODY))return {ok:false as const,error:'Revisa y captura las mediciones antes de guardar el InBody.'};
  if(!Object.hasOwn(salida,CLAVE_ORIGINAL_INBODY)&&previos[CLAVE_ORIGINAL_INBODY])salida[CLAVE_ORIGINAL_INBODY]=previos[CLAVE_ORIGINAL_INBODY];
  return {ok:true as const,datos:salida};
}
