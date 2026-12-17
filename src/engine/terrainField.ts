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
type Lobe={x:number;y:number;rx:number;ry:number;angle:number;zone:'cont_west'|'cont_east'|'cont_south'};
const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,v));
export function createTerrainField(seed:number,landform:Landform){
  const rng=mulberry32(seed^0x63a97b1), lobes:Lobe[]=[];
  const add=(x:number,y:number,rx:number,ry:number,zone:Lobe['zone'],jitter=0.025)=>{
    lobes.push({x:x+(rng()-0.5)*jitter,y:y+(rng()-0.5)*jitter,rx:rx*(0.9+rng()*0.2),ry:ry*(0.9+rng()*0.2),angle:(rng()-0.5)*0.65,zone});
  };
  if(landform==='pangaea'){
    add(0.50,0.51,0.36,0.29,'cont_west');
    add(0.31,0.42,0.22,0.25,'cont_west');
    add(0.68,0.43,0.22,0.25,'cont_east');
    add(0.53,0.69,0.20,0.20,'cont_south');
    add(0.75,0.64,0.12,0.15,'cont_east');
  }else if(landform==='terra'){
    add(0.24,0.36,0.19,0.25,'cont_west',0.06);
    add(0.19,0.52,0.12,0.24,'cont_west',0.04);
    add(0.75,0.37,0.19,0.24,'cont_east',0.06);
    add(0.80,0.48,0.13,0.16,'cont_east');
    add(0.52,0.83,0.14,0.105,'cont_south');

  }else if(landform==='remote'){
    add(0.25,0.48,0.22,0.34,'cont_west');
    add(0.31,0.38,0.16,0.22,'cont_west');
    add(0.86,0.27,0.11,0.16,'cont_east');
    add(0.89,0.55,0.09,0.14,'cont_east');
    add(0.67,0.85,0.10,0.085,'cont_south');
  }else{
    // Dispersed island chains with open water between clusters.
    for(let row=0;row<4;row++)for(let col=0;col<6;col++){
      const x=0.09+col*0.164,y=0.16+row*0.226;
      const zone=row===3?'cont_south':col<3?'cont_west':'cont_east';
      add(x,y,0.032+rng()*0.031,0.047+rng()*0.036,zone,0.055);
    }
  }
  return (x:number,y:number)=>{
    // Smooth domain warping and coast perturbations add bays, capes and peninsulas.
    const warp=landform==='archipelago'?0.032:0.074;
    const px=x+(fractal(x*4,y*4,seed+170,4)-0.5)*warp;
    const py=y+(fractal(x*4,y*4,seed+340,4)-0.5)*warp;
    let best=-Infinity, zone:Lobe['zone']='cont_west';
    for(const l of lobes){
      const dx=px-l.x,dy=py-l.y,c=Math.cos(l.angle),s=Math.sin(l.angle);
      const d=Math.hypot((dx*c-dy*s)/l.rx,(dx*s+dy*c)/l.ry);
      const v=1-d;
      if(v>best){best=v;zone=l.zone;}
    }
    const detail=(fractal(x*17,y*13,seed+701,5)-0.5)*0.16;
    const relief=(fractal(x*7,y*7,seed+903,5)-0.42)*0.17;
    const edge=clamp(Math.min(x,1-x,y,1-y)/0.037,0,1);
    let elevation=clamp((SEA_LEVEL+best*0.31+detail+relief*Math.max(0,best))*edge,0,1);
    if(landform==='terra'){
      // Preserve three separated land masses; only their coastlines vary.
      if(y<.70&&Math.abs(x-.5)<.055) elevation=Math.min(elevation,SEA_LEVEL-.025+Math.abs(x-.5)*.35);
      if(Math.abs(y-.70)<.035) elevation=Math.min(elevation,SEA_LEVEL-.023+Math.abs(y-.70)*.5);
    }
    return {elevation,zone};
  };
}
