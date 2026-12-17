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
export interface NaturalFeature {id:string;name:string;kind:string;pos:Point2D;description:string;biome:WorldBiomeId}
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
 const add=(kind:string,pos:Point2D,description:string,biome:WorldBiomeId)=>{
   const i=result.length;result.push({id:`nature_${i}`,name:`${kind} ${names[i%names.length]}${i>=names.length?` ${Math.floor(i/names.length)+1}`:''}`,kind,pos,description,biome});
 };
 for(const r of world.rivers){
   if(r.length<2)continue;
   const pos=r[Math.floor(r.length/2)];add('Река',pos,'Речная долина и водоток, питающие окружающий ландшафт.',cellAt(pos).biome);
 }
 const components=landComponents(world);
 const islands=new Map<number,WorldMapData['cells']>();
 for(let i=0;i<components.length;i++)if(components[i]>=0){
   const group=islands.get(components[i])??[];group.push(world.cells[i]);islands.set(components[i],group);
 }
 const groups=[...islands.values()].filter(g=>g.length>=8&&g.length<world.cells.length*.035).sort((a,b)=>b.length-a.length).slice(0,7);
 for(const group of groups){
   const p=group.reduce((a,b)=>a.elevation>b.elevation?a:b);
   if(result.every(f=>Math.hypot(f.pos.x-p.x,f.pos.y-p.y)>world.width*.04))add('Остров',{x:p.x,y:p.y},'Обособленный участок суши, окружённый водой.',p.biome);
 }
 for(const type of types){
   const pool=world.cells.filter(type.test);const count=Math.min(4,Math.ceil(pool.length/(world.cells.length*.065)));
   for(let i=0;i<count;i++){
     const sample=Array.from({length:Math.min(40,pool.length)},()=>pool[Math.floor(rng()*pool.length)]).filter(Boolean)
       .sort((a,b)=>Math.min(...result.map(f=>Math.hypot(f.pos.x-b.x,f.pos.y-b.y)),world.width)-Math.min(...result.map(f=>Math.hypot(f.pos.x-a.x,f.pos.y-a.y)),world.width));
     const p=sample.find(c=>result.every(f=>Math.hypot(f.pos.x-c.x,f.pos.y-c.y)>world.width*.065));
     if(p)add(type.kind,{x:p.x,y:p.y},type.desc,p.biome);
   }
 }
 return result;
}
