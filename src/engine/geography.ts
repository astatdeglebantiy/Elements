import type {WorldCell,WorldContinent} from '../types/world';
import {mulberry32} from './nameGenerator';

export function landGroups(cells:WorldCell[],cols:number,rows:number):WorldCell[][]{
 const seen=new Uint8Array(cells.length), groups:WorldCell[][]=[];
 for(const cell of cells){
  if(!cell.isLand||seen[cell.id])continue;
  const queue=[cell.id];seen[cell.id]=1;
  for(let i=0;i<queue.length;i++){
   const id=queue[i],x=id%cols,y=Math.floor(id/cols);
   for(const n of [x? id-1:-1,x+1<cols?id+1:-1,y?id-cols:-1,y+1<rows?id+cols:-1]){
    if(n>=0&&!seen[n]&&cells[n].isLand){seen[n]=1;queue.push(n);}
   }
  }
  groups.push(queue.map(id=>cells[id]));
 }
 return groups.sort((a,b)=>b.length-a.length||a[0].id-b[0].id);
}
const names=['Астэрра','Вальмир','Кейран','Орисса','Таласса','Нивар','Соларин','Эйдель','Морава','Арден','Иллион','Веспера','Намар','Сильван','Каледон','Искар','Рован','Эридан','Люмен','Теронис','Альвера','Дракен','Остен','Элар','Нордаль','Сарвель','Миравен','Фалор','Эстия','Альмор','Селар','Велант'];
const colors=['#B45309','#0369A1','#15803D','#7C3AED','#BE123C','#0F766E','#475569'];
export function identifyLandmasses(cells:WorldCell[],cols:number,rows:number,seed:number,elementals:string[]):WorldContinent[]{
 const groups=landGroups(cells,cols,rows),rng=mulberry32(seed^0x7c4ea1);
 const shuffled=[...names];for(let i=shuffled.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];}
 const land=groups.reduce((n,g)=>n+g.length,0);
 const major=groups.filter(g=>g.length>=land*.075&&g.length>=cells.length*.025);
 return groups.map((group,i)=>{
  const id='land_'+i,kind=major.includes(group)?'continent':'island';
  const cx=group.reduce((n,c)=>n+c.x,0)/group.length,cy=group.reduce((n,c)=>n+c.y,0)/group.length;
  // An actual land position (not the bounding box center, potentially in the ocean).
  const center=group.reduce((a,b)=>Math.hypot(a.x-cx,a.y-cy)<Math.hypot(b.x-cx,b.y-cy)?a:b);
  const name=shuffled[i%shuffled.length]+(i>=shuffled.length?' '+(1+Math.floor(i/shuffled.length)):'');
  const nearest=groups.filter(g=>g!==group).reduce((d,g)=>Math.min(d,...g.map(c=>Math.hypot(c.x-center.x,c.y-center.y))),Infinity);
  const isolationLevel=groups.length===1||kind==='continent'&&group.length>land*.85?'connected':nearest<Math.sqrt(cells.length)*3?'strait':'isolated_ocean';
  const pool=Array.from({length:Math.min(elementals.length,kind==='continent'?7:4)},(_,j)=>elementals[(i*5+j)%elementals.length]);
  group.forEach(c=>{c.continentId=id;});
  return {id,name,label:name,kind,center:{x:center.x,y:center.y},color:colors[i%colors.length],isolationLevel,
   separationEra:'Изначальная география',separationCause:isolationLevel==='connected'?'Непрерывный массив суши.':isolationLevel==='strait'?'Морские проливы отделяют эту землю от соседей.':'Океан отделяет эту землю от других массивов.',
   culturalDivergence:kind==='island'?'Местные культуры развиваются под влиянием моря и островной изоляции.':'Местные стихии, климат и сухопутные связи определяют развитие культур.',
   dominantElementalIds:pool};
 });
}
