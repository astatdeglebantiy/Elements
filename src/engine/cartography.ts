import type { Point2D } from '../types/city';
import type {WorldMapData,WorldBiomeId} from '../types/world';
import { mulberry32 } from './nameGenerator';
import {landComponents} from './politics';
export type LabelCandidate={id:string;name:string;x:number;y:number;priority:number;radius?:number;fontSize?:number;style?:string};
export type LabelPlacement=LabelCandidate&{left:number;top:number;width:number;height:number};
export type MarkerCandidate={id:string;x:number;y:number;radius:number;priority:number};
type Rect={left:number;top:number;width:number;height:number};
const overlap=(a:Rect,b:Rect)=>a.left<b.left+b.width&&a.left+a.width>b.left&&a.top<b.top+b.height&&a.top+a.height>b.top;
const order=<T extends {priority:number;id:string}>(items:T[])=>[...items].sort((a,b)=>b.priority-a.priority||a.id.localeCompare(b.id));
// Preserve true geographic coordinates; only glyphs are offset, with leader lines.
export function placeMarkers(items:MarkerCandidate[],width:number,height:number){
  const placed:(MarkerCandidate&{originalX:number;originalY:number})[]=[];
  for(const item of order(items)){
    let best={x:item.x,y:item.y};
    outer:for(let ring=0;ring<12;ring++){
      const step=ring*(item.radius+5);
      for(let i=0;i<(ring?16:1);i++){
        const angle=i*Math.PI/8;
        const x=item.x+Math.cos(angle)*step,y=item.y+Math.sin(angle)*step;
        if(x<item.radius||x>width-item.radius||y<item.radius||y>height-item.radius)continue;
        if(placed.every(p=>Math.hypot(p.x-x,p.y-y)>=p.radius+item.radius+2)){best={x,y};break outer;}
      }
    }
    placed.push({...item,...best,originalX:item.x,originalY:item.y});
  }
  return placed;
}
// Candidates that do not fit are suppressed until the viewport is zoomed.
export function placeLabels(items:LabelCandidate[],width:number,height:number,obstacles:MarkerCandidate[]=[]):LabelPlacement[]{
  const occupied:Rect[]=obstacles.map(p=>({left:p.x-p.radius-2,top:p.y-p.radius-2,width:2*p.radius+4,height:2*p.radius+4}));
  const labels:LabelPlacement[]=[];
  for(const item of order(items)){
    const font=item.fontSize??12,w=Math.max(font*2,item.name.length*font*.64+8),h=font+7,r=(item.radius??0)+5;
    const offsets=[[r,-h/2],[-w-r,-h/2],[-w/2,r],[-w/2,-h-r],[r,r],[-w-r,r],[r,-h-r],[-w-r,-h-r]];
    for(const [dx,dy] of offsets){
      const rect={left:item.x+dx,top:item.y+dy,width:w,height:h};
      if(rect.left<2||rect.top<2||rect.left+w>width-2||rect.top+h>height-2||occupied.some(o=>overlap(o,rect)))continue;
      occupied.push(rect);labels.push({...item,...rect});break;
    }
  }
  return labels;
}
export interface NaturalFeature {id:string;name:string;kind:string;pos:Point2D;description:string;biome:WorldBiomeId;cellIds?:number[];path?:Point2D[]}
const roots=['Альмар','Вейр','Тарн','Селин','Дорвен','Лаэр','Элдор','Мирен','Халь','Остен','Рунар','Айр','Нарв','Вель','Илмар','Арден','Сорен','Лунор','Кель','Фарн','Гален','Эссар','Эрин','Варн','Тивер','Морвен','Лиор','Астор','Нимар','Сарн','Валир','Кадар'];
const types=[
 {kind:'Горный массив',test:(c:WorldMapData['cells'][number])=>c.isLand&&c.elevation>.58,desc:'Высокие гребни и каменистые склоны, сформированные рельефом суши.'},
 {kind:'Лесная область',test:(c:WorldMapData['cells'][number])=>c.isLand&&(/forest|taiga/.test(c.biome)),desc:'Обширная область лесов; климат определяет состав растительности.'},
 {kind:'Равнина',test:(c:WorldMapData['cells'][number])=>c.isLand&&/grassland|steppe|savanna/.test(c.biome),desc:'Открытый ландшафт с травянистой растительностью.'},
 {kind:'Пустыня',test:(c:WorldMapData['cells'][number])=>c.isLand&&/desert/.test(c.biome),desc:'Засушливая область, сформированная температурой и недостатком влаги.'},
 {kind:'Море',test:(c:WorldMapData['cells'][number])=>!c.isLand&&c.biome==='shallow_sea',desc:'Мелководная морская акватория у берегов.'},
 {kind:'Океаническая область',test:(c:WorldMapData['cells'][number])=>!c.isLand&&c.biome==='deep_ocean',desc:'Открытые глубокие воды, разделяющие земли.'},
 {kind:'Болотная область',test:(c:WorldMapData['cells'][number])=>c.isLand&&c.biome==='wetland',desc:'Переувлажнённая низменность.'},
 {kind:'Стихийная область',test:(c:WorldMapData['cells'][number])=>c.isLand&&c.biome.startsWith('elemental_'),desc:'Редкая природная область, изменённая проявлением местной стихии.'},
 {kind:'Ледниковая область',test:(c:WorldMapData['cells'][number])=>c.isLand&&/ice_sheet|ice_tundra/.test(c.biome),desc:'Холодная область с вечной мерзлотой или ледниками.'},
];
export function naturalFeatures(world:WorldMapData):NaturalFeature[]{
 const rng=mulberry32(world.seed^0x33291), result:NaturalFeature[]=[];
 const names=[...roots];
 for(let i=names.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[names[i],names[j]]=[names[j],names[i]];}
 const cellAt=(p:Point2D)=>world.cells[Math.max(0,Math.min(world.rows-1,Math.floor(p.y/world.height*world.rows)))*world.cols+Math.max(0,Math.min(world.cols-1,Math.floor(p.x/world.width*world.cols)))];
 const add=(kind:string,pos:Point2D,description:string,biome:WorldBiomeId,cellIds?:number[],path?:Point2D[])=>{
   const i=result.length;result.push({id:`nature_${i}`,name:`${kind} ${names[i%names.length]}${i>=names.length?` ${Math.floor(i/names.length)+1}`:''}`,kind,pos,description,biome,cellIds,path});
 };
 for(const r of world.rivers){
   if(r.length<2)continue;
   const pos=r[Math.floor(r.length/2)];add('Река',pos,'Речная долина и водоток, питающие окружающий ландшафт.',cellAt(pos).biome,undefined,r);
 }
 const components=landComponents(world);
 const islands=new Map<number,WorldMapData['cells']>();
 for(let i=0;i<components.length;i++)if(components[i]>=0){
   const group=islands.get(components[i])??[];group.push(world.cells[i]);islands.set(components[i],group);
 }
 const groups=[...islands.values()].filter(g=>g.length>=8&&g.length<world.cells.length*.035).sort((a,b)=>b.length-a.length).slice(0,7);
 for(const group of groups){
   const p=group.reduce((a,b)=>a.elevation>b.elevation?a:b);
   if(result.every(f=>Math.hypot(f.pos.x-p.x,f.pos.y-p.y)>world.width*.04))add('Остров',{x:p.x,y:p.y},'Обособленный участок суши, окружённый водой.',p.biome,group.map(c=>c.id));
 }
 for(const node of world.elementalNodes){const cells=world.cells.filter(c=>c.elementalSourceId===node.id);if(cells.length){const p=cells.reduce((a,b)=>Math.hypot(a.x-node.pos.x,a.y-node.pos.y)<Math.hypot(b.x-node.pos.x,b.y-node.pos.y)?a:b);add("Стихийная область",{x:p.x,y:p.y},"Земли, изменённые проявлением местной стихии.",p.biome,cells.map(c=>c.id));}}
 for(const type of types.filter(t=>t.kind!=="Стихийная область")){
   const pool=world.cells.filter(type.test);const count=Math.min(4,Math.ceil(pool.length/(world.cells.length*.065)));
   for(let i=0;i<count;i++){
     const sample=Array.from({length:Math.min(40,pool.length)},()=>pool[Math.floor(rng()*pool.length)]).filter(Boolean)
       .sort((a,b)=>Math.min(...result.map(f=>Math.hypot(f.pos.x-b.x,f.pos.y-b.y)),world.width)-Math.min(...result.map(f=>Math.hypot(f.pos.x-a.x,f.pos.y-a.y)),world.width));
     const p=sample.find(c=>result.every(f=>Math.hypot(f.pos.x-c.x,f.pos.y-c.y)>world.width*.065));
     if(p){const ids=connectedCells(world,p.id,c=>type.test(c)&&(type.kind!=='Стихийная область'||c.elementalSourceId===p.elementalSourceId),world.width*.17);add(type.kind,{x:p.x,y:p.y},type.desc,p.biome,ids);}
   }
 }
 return result;
}


// Connected natural patches and a longest interior chord for cartographic lettering.
export function connectedCells(world:WorldMapData,start:number,accept:(cell:WorldMapData['cells'][number])=>boolean,maxDistance=Infinity):number[]{
 const origin=world.cells[start];if(!origin||!accept(origin))return [];
 const seen=new Set<number>([start]),queue=[start];
 for(let i=0;i<queue.length;i++){const id=queue[i],x=id%world.cols,y=Math.floor(id/world.cols);
 for(const next of [x>0?id-1:-1,x<world.cols-1?id+1:-1,y>0?id-world.cols:-1,y<world.rows-1?id+world.cols:-1]){
 const c=world.cells[next];if(!c||seen.has(next)||!accept(c)||Math.hypot(c.x-origin.x,c.y-origin.y)>maxDistance)continue;
 seen.add(next);queue.push(next);
 }}
 return queue;
}
export function areaLabelPath(world:WorldMapData,ids:number[]):Point2D[]{
 const cells=ids.map(id=>world.cells[id]).filter(Boolean);if(!cells.length)return [];
 const set=new Set(ids),dx=world.width/world.cols,dy=world.height/world.rows,step=Math.min(dx,dy)/2;
 const cx=cells.reduce((n,c)=>n+c.x,0)/cells.length,cy=cells.reduce((n,c)=>n+c.y,0)/cells.length;
 let xx=0,yy=0,xy=0;for(const c of cells){const x=c.x-cx,y=c.y-cy;xx+=x*x;yy+=y*y;xy+=x*y;}
 const angle=.5*Math.atan2(2*xy,xx-yy),ux=Math.cos(angle),uy=Math.sin(angle);
 const along=cells.map(c=>(c.x-cx)*ux+(c.y-cy)*uy),across=cells.map(c=>-(c.x-cx)*uy+(c.y-cy)*ux);
 const low=Math.min(...along)-step,high=Math.max(...along)+step;let best:Point2D[]=[];
 for(const offset of [0,...[.25,.5,.75].flatMap(f=>[Math.min(...across)*f,Math.max(...across)*f])]){
 let run:Point2D[]=[];
 for(let t=low;t<=high;t+=step){const x=cx+t*ux-offset*uy,y=cy+t*uy+offset*ux;const col=Math.floor(x/dx),row=Math.floor(y/dy);
 if(col>=0&&row>=0&&col<world.cols&&row<world.rows&&set.has(row*world.cols+col)){run.push({x,y});if(run.length>best.length)best=[...run];}else run=[];
 }}
 return best.length>1?best:[{x:cells[0].x-dx*.3,y:cells[0].y},{x:cells[0].x+dx*.3,y:cells[0].y}];
}
export function cellAtPoint(world:WorldMapData,p:Point2D){
 if(p.x<0||p.y<0||p.x>=world.width||p.y>=world.height)return undefined;
 return world.cells[Math.floor(p.y/world.height*world.rows)*world.cols+Math.floor(p.x/world.width*world.cols)];
}
