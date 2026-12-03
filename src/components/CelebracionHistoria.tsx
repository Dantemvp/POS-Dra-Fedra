import type {CSSProperties} from 'react';
export default function CelebracionHistoria(){
  return <div aria-hidden="true" className="fedra-confeti relative h-16 overflow-hidden">
    {Array.from({length:18},(_,i)=><span key={i} style={{left:`${4+i*5.2}%`,backgroundColor:['#47785e','#b58477','#d6b869'][i%3],'--caida':`${18+(i%4)*11}px`,'--giro':`${120+(i%5)*65}deg`,animationDelay:`${(i%6)*.07}s`} as CSSProperties} className="absolute top-1 h-3 w-2 rounded-sm"/>)}
  </div>;
}
