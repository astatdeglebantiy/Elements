import type {WorldMapData,WorldCityPin,WorldTradeRoute} from '../types/world';
import type {SettlementState} from './simulation';
import type {Point2D} from '../types/city';
type Entry={i:number;f:number};
const distance=(a:Point2D,b:Point2D)=>Math.hypot(a.x-b.x,a.y-b.y);
export class TradeNetwork{
  private cache=new Map<string,WorldTradeRoute|null>();
  constructor(private world:WorldMapData){}
  private index(p:Point2D){const w=this.world;return Math.max(0,Math.min(w.rows-1,Math.floor(p.y/w.height*w.rows)))*w.cols+Math.max(0,Math.min(w.cols-1,Math.floor(p.x/w.width*w.cols)));}
  private neighbors(i:number){const {cols,rows}=this.world,x=i%cols,y=Math.floor(i/cols);return [x>0?i-1:-1,x+1<cols?i+1:-1,y>0?i-cols:-1,y+1<rows?i+cols:-1].filter(n=>n>=0);}
  private search(start:number,goal:number,land:boolean,maxDistance:number):number[]|null{
    const w=this.world;if(w.cells[start].isLand!==land||w.cells[goal].isLand!==land)return null;
    const scores=new Float64Array(w.cells.length).fill(Infinity),prev=new Int32Array(w.cells.length).fill(-1),heap:Entry[]=[];
    const heuristic=(i:number)=>distance(w.cells[i],w.cells[goal]);
    const push=(e:Entry)=>{let j=heap.length;heap.push(e);while(j){const p=(j-1)>>1;if(heap[p].f<=e.f)break;heap[j]=heap[p];j=p;}heap[j]=e;};
    const pop=()=>{const e=heap[0],last=heap.pop()!;if(heap.length){let j=0;while(j*2+1<heap.length){let k=j*2+1;if(k+1<heap.length&&heap[k+1].f<heap[k].f)k++;if(last.f<=heap[k].f)break;heap[j]=heap[k];j=k;}heap[j]=last;}return e;};
    scores[start]=0;push({i:start,f:heuristic(start)});
    while(heap.length){const {i,f}=pop();if(f>scores[i]+heuristic(i)+1e-8)continue;if(f>maxDistance)break;
      if(i===goal){const path=[goal];while(path[path.length-1]!==start)path.push(prev[path[path.length-1]]);return path.reverse();}
      for(const n of this.neighbors(i)){const c=w.cells[n];if(c.isLand!==land)continue;
        const cost=distance(w.cells[i],c)*(land?1+Math.abs(c.elevation-w.cells[i].elevation)*2+Math.max(0,c.elevation-.55):1);
        const score=scores[i]+cost;if(score<scores[n]){scores[n]=score;prev[n]=i;push({i:n,f:score+heuristic(n)});}
      }
    }return null;
  }
  // Find a nearby navigable coast through land, then use a water-only network.
  private coast(start:number){
    const queue=[{i:start,path:[start]}],seen=new Set([start]);
    for(let j=0;j<queue.length;j++){const {i,path}=queue[j];if(path.length>5)continue;
      for(const n of this.neighbors(i)){if(seen.has(n))continue;seen.add(n);if(!this.world.cells[n].isLand)return [...path,n];queue.push({i:n,path:[...path,n]});}
    }return null;
  }
  private route(a:WorldCityPin,b:WorldCityPin):WorldTradeRoute|null{
    const id='trade_'+[a.id,b.id].sort().join('_');
    if(this.cache.has(id))return this.cache.get(id)!;
    const w=this.world,i=this.index(a.pos),j=this.index(b.pos);
    let cells=this.search(i,j,true,1300),maritime=false;
    if(!cells){
      const ac=this.coast(i),bc=this.coast(j);
      if(ac&&bc){const water=this.search(ac[ac.length-1],bc[bc.length-1],false,1600);
        if(water){cells=[...ac.slice(0,-1),...water,...bc.slice(0,-1).reverse()];maritime=true;}}
    }
    if(!cells){this.cache.set(id,null);return null;}
    const path=[a.pos,...cells.map(k=>({x:w.cells[k].x,y:w.cells[k].y})),b.pos].filter((p,k,arr)=>!k||distance(p,arr[k-1])>.01);
    const result:WorldTradeRoute={id,name:`${a.name} — ${b.name}`,fromCityId:a.id,toCityId:b.id,isMaritime:maritime,blockedByIsolation:false,goods:'Нет поставок',color:maritime?'#0284C7':'#B45309',path,distance:path.reduce((sum,p,k)=>sum+(k?distance(p,path[k-1]):0),0)};
    this.cache.set(id,result);return result;
  }
  routes(states:SettlementState[],canTrade:(a:string,b:string)=>boolean,multiplier:(a:string,b:string)=>number=()=>1){
    const routes=new Map<string,WorldTradeRoute>();
    for(const a of states){
      if(a.pin.polityType==='tribe')continue;
      const neighbors=states.filter(b=>a!==b&&b.pin.polityType!=='tribe'&&distance(a.pin.pos,b.pin.pos)<760&&canTrade(a.pin.id,b.pin.id)).sort((b,c)=>distance(a.pin.pos,b.pin.pos)-distance(a.pin.pos,c.pin.pos));
      let count=0;
      for(const b of neighbors){if(count>=2)break;const route=this.route(a.pin,b.pin);if(!route)continue;
        if(route.isMaritime&&Math.min(a.technology,b.technology)<.4)continue;
        count++;
        const laborFactor=(s:SettlementState)=>s.economy.labor?Math.max(.8,Math.min(1.2,.85+.15*s.economy.labor.logistics/Math.max(1,(s.economy.workforce??0)*.08))):1;
        const logistics=(laborFactor(a)+laborFactor(b))/2;
        routes.set(route.id,{...route,capacity:Math.max(10,Math.round(Math.min(a.population,b.population)*(.25+Math.min(a.technology,b.technology)*.08)*(route.isMaritime?1.6:1)*multiplier(a.pin.id,b.pin.id)*logistics/(1+(route.distance??0)/900))),shipments:[]});
      }
    }
    return [...routes.values()];
  }
}
