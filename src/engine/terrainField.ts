// A seeded continuous elevation function; the simulation samples it, not vice versa.
import { mulberry32 } from './nameGenerator';
import type { Landform } from './worldGenerator';
export const SEA_LEVEL = 0.41;
export function hash2D(ix:number, iy:number, seed:number) {
  let n=(Math.imul(ix,374761393)+Math.imul(iy,668265263)+Math.imul(seed,1442695041))|0;
  n=Math.imul(n^(n>>>13),1274126177);
  return ((n^(n>>>16))>>>0)/4294967296;
}
function noise(x:number,y:number,seed:number){
  const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;
  const a=u*u*(3-2*u),b=v*v*(3-2*v);
  return (1-b)*((1-a)*hash2D(i,j,seed)+a*hash2D(i+1,j,seed))+b*((1-a)*hash2D(i,j+1,seed)+a*hash2D(i+1,j+1,seed));
}
export function fractal(x:number,y:number,seed:number,octaves=5){
  let value=0,weight=0,amplitude=1;
  for(let i=0;i<octaves;i++){value+=noise(x,y,seed+i*101)*amplitude;weight+=amplitude;x*=2.03;y*=2.03;amplitude*=0.5;}
  return value/weight;
}
type Lobe={x:number;y:number;rx:number;ry:number;angle:number};
const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,v));
export function createTerrainField(seed:number,landform:Landform){
  const rng=mulberry32(seed^0x63a97b1), lobes:Lobe[]=[];
  const between=(a:number,b:number)=>a+(b-a)*rng();
  const add=(x:number,y:number,rx:number,ry:number,angle=between(-Math.PI,Math.PI))=>{
    lobes.push({x,y,rx,ry,angle});
  };
  // Each plate has a seeded backbone, branching lobes and a variable orientation.
  const plate=(x:number,y:number,rx:number,ry:number,angle:number,count:number)=>{
    add(x,y,rx*.78,ry*.78,angle);
    for(let i=0;i<count;i++){
      const a=between(0,Math.PI*2),d=between(.25,.84);
      const dx=Math.cos(a)*rx*d,dy=Math.sin(a)*ry*d;
      add(x+dx*Math.cos(angle)-dy*Math.sin(angle),y+dx*Math.sin(angle)+dy*Math.cos(angle),
        rx*between(.34,.68),ry*between(.34,.68),angle+between(-.9,.9));
    }
  };
  if(landform==='pangaea'){
    plate(between(.44,.56),between(.43,.57),between(.34,.42),between(.23,.34),between(-.45,.45),12);
    // A substantial core guarantees one continuous supercontinent.
    add(.5,.5,.25,.22,0);
  }else if(landform==='terra'){
    // Three major plates, but independent shapes, orientations, positions and sizes.
    plate(between(.19,.28),between(.31,.43),between(.19,.24),between(.22,.30),between(-.36,.36),8);
    plate(between(.72,.82),between(.31,.43),between(.19,.24),between(.22,.30),between(-.36,.36),8);
    plate(between(.40,.60),between(.80,.86),between(.13,.19),between(.105,.15),between(-.45,.45),6);
  }else if(landform==='remote'){
    const flip=rng()<.5?1:-1;
    plate(.5+flip*between(.22,.27),between(.40,.53),between(.19,.24),between(.23,.30),between(-.35,.35),10);
    for(let i=0,n=3+Math.floor(rng()*3);i<n;i++)
      plate(.5-flip*between(.16,.39),.13+i*.74/(n-1),between(.10,.145),between(.085,.145),between(-.8,.8),3);
  }else{
    // Poisson-like scattered islands rather than a fixed grid.
    const count=20+Math.floor(rng()*13);
    for(let i=0;i<count;i++){
      let x=0,y=0;
      for(let t=0;t<100;t++){
        x=between(.055,.945);y=between(.075,.925);
        if(lobes.every(l=>Math.hypot(l.x-x,(l.y-y)*.8)>.105))break;
      }
      if(lobes.every(l=>Math.hypot(l.x-x,(l.y-y)*.8)>.085))
        add(x,y,between(.026,.053),between(.036,.075));
    }
  }
  const warp=landform==='archipelago'?.045:between(.16,.27);
  const rough=between(.19,.28);
  const divideX=between(.46,.54), divideY=between(.67,.73), phase=between(0,6.28);
  // Precompute rotations: the renderer evaluates this field many thousands of times.
  const rotated=lobes.map(l=>({...l,c:Math.cos(l.angle),s:Math.sin(l.angle)}));
  return (x:number,y:number)=>{
    const px=x+(fractal(x*3.2,y*3.2,seed+170,4)-.5)*warp;
    const py=y+(fractal(x*3.2,y*3.2,seed+340,4)-.5)*warp;
    let best=-Infinity;
    for(const l of rotated){
      const dx=px-l.x,dy=py-l.y;
      best=Math.max(best,1-Math.hypot((dx*l.c-dy*l.s)/l.rx,(dx*l.s+dy*l.c)/l.ry));
    }
    const detail=(fractal(x*11,y*11,seed+701,5)-.5)*rough;
    const relief=(fractal(x*7,y*7,seed+903,5)-.42)*.25;
    const edge=clamp(Math.min(x,1-x,y,1-y)/.037,0,1);
    let elevation=clamp((SEA_LEVEL+best*.36+detail+relief*Math.max(0,best))*edge,0,1);
    if(landform==='terra'){
      // Curved ocean corridors prevent the three variable plate masses from merging.
      const vertical=Math.abs(x-divideX-Math.sin(y*7+phase)*.034);
      const horizontal=Math.abs(y-divideY-Math.sin(x*8+phase)*.025);
      const gap=Math.min(horizontal,y<divideY?vertical:1);
      if(gap<.030)elevation=Math.min(elevation,SEA_LEVEL-.018-(.030-gap)*.8);
    }
    return {elevation};
  };
}
