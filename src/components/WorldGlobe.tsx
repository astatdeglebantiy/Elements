import React,{useEffect,useRef,useState} from 'react';
import type { WorldMapData, WorldCityPin } from '../types/world';
import { BIOMES } from '../data/elementals';

export function WorldGlobe({world,onOpenCity}:{world:WorldMapData;onOpenCity:(p:WorldCityPin)=>void}){
  const canvas=useRef<HTMLCanvasElement>(null);
  const [angle,setAngle]=useState({lon:0,lat:0.15});
  const [zoom,setZoom]=useState(1);
  const drag=useRef<{x:number;y:number;moved:boolean}|null>(null);
  const markers=useRef<{x:number;y:number;pin:WorldCityPin}[]>([]);
  const [size,setSize]=useState({w:700,h:450});
  useEffect(()=>{
    const el=canvas.current;if(!el)return;
    const observer=new ResizeObserver(()=>{const r=el.getBoundingClientRect();setSize({w:r.width,h:r.height});});observer.observe(el);
    const wheel=(e:WheelEvent)=>{e.preventDefault();setZoom(z=>Math.max(0.7,Math.min(2.8,z*Math.exp(-e.deltaY*0.001))));};
    el.addEventListener('wheel',wheel,{passive:false});
    return()=>{observer.disconnect();el.removeEventListener('wheel',wheel);};
  },[]);
  useEffect(()=>{
    const el=canvas.current,ctx=el?.getContext('2d');if(!el||!ctx)return;
    const {w,h}=size,dpr=Math.min(2,window.devicePixelRatio||1);
    el.width=Math.max(1,Math.round(w*dpr));el.height=Math.max(1,Math.round(h*dpr));ctx.scale(dpr,dpr);
    const r=Math.min(w,h)*0.42*zoom,cx=w/2,cy=h/2;
    const project=(x:number,y:number,e=0)=>{
      const lon=(x/world.width-0.5)*2*Math.PI+angle.lon,lat=(0.5-y/world.height)*Math.PI;
      const v=Math.sin(lat),u=Math.cos(lat)*Math.cos(lon),xx=Math.cos(lat)*Math.sin(lon);
      const yy=v*Math.cos(angle.lat)-u*Math.sin(angle.lat),z=v*Math.sin(angle.lat)+u*Math.cos(angle.lat);
      const radius=r*(1+Math.max(0,e-0.41)*0.08);
      return {x:cx+radius*xx,y:cy-radius*yy,z};
    };
    ctx.fillStyle='#142A36';ctx.fillRect(0,0,w,h);
    ctx.beginPath();ctx.arc(cx,cy,r,0,2*Math.PI);ctx.fillStyle='#2B5B7C';ctx.fill();
    const visible=world.cells.flatMap(c=>{
      const center=project(c.x,c.y,c.isLand?c.elevation:0);
      if(center.z<=0)return [];
      const polygon=c.polygon.map(p=>project(p.x,p.y,c.isLand?c.elevation:0));
      return polygon.every(p=>p.z>=0)?[{center,polygon,cell:c}]:[];
    }).sort((a,b)=>a.center.z-b.center.z);
    for(const {polygon,cell,center} of visible){
      ctx.beginPath();polygon.forEach((p,i)=>i===0?ctx.moveTo(p.x,p.y):ctx.lineTo(p.x,p.y));ctx.closePath();
      ctx.fillStyle=BIOMES[cell.biome].color;ctx.fill();ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=0.7;ctx.stroke();
      ctx.fillStyle=`rgba(0,0,0,${(1-center.z)*0.34})`;ctx.fill();
    }
    markers.current=[];
    for(const pin of world.cities){
      const p=project(pin.pos.x,pin.pos.y,0.7);if(p.z<0.05)continue;
      ctx.beginPath();ctx.arc(p.x,p.y,pin.isCapital?4.5:3,0,2*Math.PI);ctx.fillStyle='#F7E5AD';ctx.fill();ctx.strokeStyle='#312516';ctx.stroke();
      if(pin.isCapital){ctx.font='11px sans-serif';ctx.fillStyle='#fff';ctx.fillText(pin.name,p.x+6,p.y-5);}
      markers.current.push({...p,pin});
    }
  },[world,angle,zoom,size]);
  return <div className="relative min-h-[430px] h-full rounded-xl overflow-hidden border border-[#CBB68B] bg-[#142A36]">
    <canvas ref={canvas} aria-label="Вращаемый трёхмерный глобус" tabIndex={0} className="block w-full h-[500px] max-h-[70vh] min-h-[320px] touch-none cursor-grab"
      onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);drag.current={x:e.clientX,y:e.clientY,moved:false};}}
      onPointerMove={e=>{const d=drag.current;if(!d)return;const dx=e.clientX-d.x,dy=e.clientY-d.y;setAngle(a=>({lon:a.lon+dx*0.008,lat:Math.max(-1.5,Math.min(1.5,a.lat+dy*0.008))}));drag.current={x:e.clientX,y:e.clientY,moved:d.moved||Math.hypot(dx,dy)>2};}}
      onPointerCancel={()=>{drag.current=null;}}
      onPointerUp={e=>{const d=drag.current;drag.current=null;if(!d||d.moved)return;const rect=e.currentTarget.getBoundingClientRect();const hit=markers.current.find(p=>Math.hypot(p.x-(e.clientX-rect.left),p.y-(e.clientY-rect.top))<10);if(hit)onOpenCity(hit.pin);}}
      onKeyDown={e=>{if(e.key.startsWith('Arrow')){e.preventDefault();setAngle(a=>({lon:a.lon+(e.key==='ArrowRight'?0.15:e.key==='ArrowLeft'?-0.15:0),lat:Math.max(-1.5,Math.min(1.5,a.lat+(e.key==='ArrowDown'?0.15:e.key==='ArrowUp'?-0.15:0)))}));}}}/>
    <div className="absolute bottom-2 right-2 flex gap-2 text-sm">
      <button className="bg-[#FAF6EC] rounded min-w-10 min-h-10" onClick={()=>setZoom(z=>Math.min(2.8,z*1.2))}>+</button>
      <button className="bg-[#FAF6EC] rounded min-w-10 min-h-10" onClick={()=>setZoom(z=>Math.max(0.7,z/1.2))}>−</button>
      <button className="bg-[#FAF6EC] rounded px-3" onClick={()=>{setAngle({lon:0,lat:0.15});setZoom(1);}}>Сбросить</button>
    </div>
  </div>;
}
