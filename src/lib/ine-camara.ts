export const PROPORCION_INE = 85.6 / 53.98;
// Coordenadas del marco dentro de un video mostrado con object-fit: cover.
export function recorteMarcoIne(videoW:number,videoH:number,visorW:number,visorH:number) {
  if([videoW,videoH,visorW,visorH].some(n=>!Number.isFinite(n)||n<=0))throw new Error('Espera a que la cámara esté lista.');
  const escala=Math.max(visorW/videoW,visorH/videoH);
  const ancho=visorW*.84,alto=ancho/PROPORCION_INE;
  const x=(visorW-ancho)/2,y=(visorH-alto)/2;
  return {x:(x+(videoW*escala-visorW)/2)/escala,y:(y+(videoH*escala-visorH)/2)/escala,ancho:ancho/escala,alto:alto/escala};
}
