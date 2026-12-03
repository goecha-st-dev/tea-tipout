import { CheckCircle2, Sparkles } from 'lucide-react';
import { useEffect, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import './save-celebration.css';

const shades = ['#f5d48b','#c99a43','#fff2cc','#b98239','#ffffff','#dca7b7'];
const particles = Array.from({length:84},(_,index)=>{
  const burst=index<42?0:1;
  const i=index%42;
  const angle=(i*137.508+burst*19)*Math.PI/180;
  const radius=32+(i*17%50);
  return {star:i%4===0,style:{
    '--spark-x':`${Math.cos(angle)*radius}vmin`,
    '--spark-mid-x':`${Math.cos(angle)*radius*.72}vmin`,
    '--spark-mid-y':`${Math.sin(angle)*radius*.72}vmin`,
    '--spark-y':`${Math.sin(angle)*radius}vmin`,
    '--spark-fall':`${8+i%10}vh`,
    '--spark-size':`${i%4===0?14+i%9:3+i%5}px`,
    '--spark-delay':`${burst*460+i%7*35}ms`,
    '--spark-color':shades[i%shades.length],
    '--spark-turn':`${i*29}deg`,
    '--burst-x':burst?'75%':'25%',
    '--burst-y':burst?'33%':'45%',
  } as CSSProperties};
});

/** Decorative animation is portaled outside cards, never intercepts taps,
 * and is removed after playback. The accessible saved status remains. */
export function SaveCelebration() {
  const [playing,setPlaying]=useState(()=>!window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(()=>{
    if(!playing) return;
    const timer=window.setTimeout(()=>setPlaying(false),2900);
    return ()=>window.clearTimeout(timer);
  },[playing]);
  return <div className="save-celebration no-print" role="status">
    {playing&&createPortal(<div className="save-glitter no-print" aria-hidden="true">
      <div className="save-glitter-halo"/>
      {particles.map((piece,i)=><span className={piece.star?'glitter-star':'glitter-dust'} key={i} style={piece.style}/>)}
    </div>,document.body)}
    <div className="save-medallion"><CheckCircle2 size={30} aria-hidden="true"/><Sparkles size={16} className="save-medallion-star" aria-hidden="true"/></div>
    <div className="save-celebration-copy"><strong>Service saved!</strong><small>Saved to this device. Export a backup for a portable copy.</small></div>
  </div>;
}
