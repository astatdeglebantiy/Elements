import type { WorldAlliance, WorldCityPin, WorldMapData, WorldRegion, WorldTradeRoute, PoliticalRelation, HistoryEventCategory, StateBudget, SettlementIntegration } from '../types/world';
import type { SettlementState } from './simulation';
import { generateHeraldry } from './heraldry';
import {allocateBudget,initialBudget} from './publicFinance';
import {hasTreaty,nextTreaties,TREATY_NAMES} from './treaties';
import {civicInstitution} from './civicInstitutions';
import { mulberry32, generateCountryName } from './nameGenerator';

type Country = { id:number; name:string; capitalId:string; foundedYear:number; color:string; stability:number; budget:StateBudget };
type RecordEvent = (year:number,pin:WorldCityPin|undefined,category:HistoryEventCategory,title:string,summary:string)=>void;
const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,v));
const distance=(a:WorldCityPin,b:WorldCityPin)=>Math.hypot(a.pos.x-b.pos.x,a.pos.y-b.pos.y);
const key=(a:number,b:number)=>a<b?`${a}:${b}`:`${b}:${a}`;
const palette=['#9a3412','#1d4ed8','#047857','#7e22ce','#a16207','#be185d','#0e7490','#4d7c0f','#4338ca','#92400e','#be123c','#0369a1'];

// Connected land, not cultural continent labels. Four-neighbour flood fill prevents
// influence crossing an ocean or a gap between islands.
export function landComponents(world:WorldMapData):Int32Array {
  const labels=new Int32Array(world.cells.length).fill(-1);
  let component=0;
  for(let i=0;i<labels.length;i++){
    if(!world.cells[i].isLand||labels[i]!==-1)continue;
    const queue=[i]; labels[i]=component++;
    for(let h=0;h<queue.length;h++){
      const j=queue[h],x=j%world.cols,y=Math.floor(j/world.cols);
      for(const n of [x>0?j-1:-1,x+1<world.cols?j+1:-1,y>0?j-world.cols:-1,y+1<world.rows?j+world.cols:-1]){
        if(n>=0&&labels[n]===-1&&world.cells[n].isLand){labels[n]=labels[j];queue.push(n);}
      }
    }
  }
  return labels;
}
function cellIndex(world:WorldMapData,p:WorldCityPin){
  return clamp(Math.floor(p.pos.y/world.height*world.rows),0,world.rows-1)*world.cols+
    clamp(Math.floor(p.pos.x/world.width*world.cols),0,world.cols-1);
}

export class Politics {
  private readonly rng:()=>number;
  private readonly components:Int32Array;
  private readonly originRegions:Map<string,WorldRegion>;
  private integration=new Map<string,SettlementIntegration>();
  private year=0;
  private countries=new Map<number,Country>();
  private owners=new Map<string,number>();
  private relations=new Map<string,PoliticalRelation>();
  private nextId:number;
  private founded=new Map<string,number>();
  private usedIds=new Set<number>();
  constructor(private world:WorldMapData){
    this.rng=mulberry32(world.seed^0x6b9d12);
    this.components=landComponents(world);
    this.originRegions=new Map(world.cities.filter(c=>c.isCapital||c.polityType==='city_state').flatMap(c=>{
      const r=world.regions.find(r=>r.id===c.regionId);return r?[[c.id,r] as const]:[];
    }));
    this.nextId=Math.max(-1,...world.regions.map(r=>r.id))+1;
  }
  private sameLand(a:WorldCityPin,b:WorldCityPin){
    const x=this.components[cellIndex(this.world,a)],y=this.components[cellIndex(this.world,b)];
    return x>=0&&x===y;
  }
  private culture(a:WorldCityPin,b:WorldCityPin){
    return (Number(a.raceId===b.raceId)+Number(a.religion===b.religion)+Number(a.ideology===b.ideology))/3;
  }
  canTrade(a:string,b:string){
    const x=this.owners.get(a),y=this.owners.get(b);
    return x===undefined||y===undefined||x===y||this.relations.get(key(x,y))?.status!=='war';
  }
  tradeMultiplier(a:string,b:string){
    const x=this.owners.get(a),y=this.owners.get(b);
    const infrastructure=((this.countries.get(x??-1)?.budget.infrastructure??0)+(this.countries.get(y??-1)?.budget.infrastructure??0))/2;
    return 1+infrastructure*.30+(x!==undefined&&y!==undefined&&x!==y&&hasTreaty(this.relations.get(key(x,y)),'commerce',this.year)? .25:0);
  }
  advance(year:number,states:SettlementState[],routes:WorldTradeRoute[],record:RecordEvent){
    this.year=year;
    const byId=new Map(states.map(s=>[s.pin.id,s]));
    const members=(id:number)=>states.filter(s=>this.owners.get(s.pin.id)===id);
    const capital=(c:Country)=>byId.get(c.capitalId)!;
    const found=(s:SettlementState,reason:string)=>{
      const original=this.originRegions.get(s.pin.id);
      const id=original&&!this.usedIds.has(original.id)?original.id:this.nextId++;
      const country:Country={id,name:original?.name??generateCountryName(s.pin.seed+year,s.pin.name,s.pin.ideology,s.pin.polityType==='city_state'),capitalId:s.pin.id,foundedYear:year,color:original?.color??palette[id%palette.length],stability:0.72,budget:initialBudget()};
      this.usedIds.add(id);this.founded.set(s.pin.id,year);this.countries.set(id,country);this.owners.set(s.pin.id,id);
      record(year,s.pin,'empire',`Образование: ${country.name}`,reason);
    };
    // Sovereignty arises from institutional growth, not a pre-painted region map.
    for(const s of states){
      if(this.owners.has(s.pin.id)||s.pin.polityType==='tribe'||year-(this.founded.get(s.pin.id)??-1000)<100)continue;
      const origin=this.originRegions.has(s.pin.id);
      if(s.population>=(origin?1200:2400)&&year-s.pin.foundedYear>=100){
        const candidate=[...this.countries.values()].map(c=>({c,s:capital(c)}))
          .filter(v=>this.sameLand(s.pin,v.s.pin)&&distance(s.pin,v.s.pin)<240)
          .sort((a,b)=>distance(s.pin,a.s.pin)-distance(s.pin,b.s.pin))[0];
        if(!candidate||origin||(s.population>=4500&&this.culture(s.pin,candidate.s.pin)<0.34)){
          found(s,'Рост поселения и собственные институты привели к независимости.');
        }
      }
    }
    // Association of free settlements with nearby culturally compatible states.
    for(const s of states){
      if(this.owners.has(s.pin.id)||year-s.pin.foundedYear<60)continue;
      const near=[...this.countries.values()].map(c=>({c,s:capital(c)}))
        .filter(v=>this.sameLand(s.pin,v.s.pin)&&distance(s.pin,v.s.pin)<310&&this.culture(s.pin,v.s.pin)>=0.34)
        .sort((a,b)=>distance(s.pin,a.s.pin)-distance(s.pin,b.s.pin))[0];
      if(near&&(s.economy.shortage>0.05||this.rng()<0.12)){
        this.owners.set(s.pin.id,near.c.id);
        record(year,s.pin,'empire',`${s.pin.name} присоединяется к ${near.c.name}`,'Поселение вошло в состав государства в обмен на защиту и доступ к рынкам.');
      }
    }
    // Integration is tracked per continuous membership, not by replacing a
    // population's race or religion. Annexation begins a new relationship.
    const membership=(s:SettlementState,c:Country,progress:boolean):SettlementIntegration=>{
      const prev=this.integration.get(s.pin.id),cap=capital(c).pin;
      if(s.pin.id===c.capitalId)return {regionId:c.id,since:prev?.regionId===c.id?prev.since:year,level:1};
      if(!prev||prev.regionId!==c.id)return {regionId:c.id,since:year,level:.12+.30*this.culture(s.pin,cap)};
      if(!progress)return prev;
      const inst=civicInstitution(cap.ideology);
      const delta=.018+inst.autonomy*.018+inst.openness*.012+this.culture(s.pin,cap)*.025+c.budget.serviceCoverage*.022-s.economy.shortage*.15-(1-c.stability)*.02;
      return {...prev,level:clamp(prev.level+delta,0,1)};
    };
    for(const c of this.countries.values())for(const s of members(c.id))this.integration.set(s.pin.id,membership(s,c,true));
    // A dissolved treasury is returned to its last capital; it cannot vanish
    // from the world's monetary accounts.
    const liquidate=(c:Country,s:SettlementState)=>{
      const returned=c.budget.closing;
      s.economy={...s.economy,wealth:s.economy.wealth+returned,treasuryRelief:(s.economy.treasuryRelief??0)+returned};
      this.countries.delete(c.id);
    };
    // Stability changes gradually with internal cohesion, shortages and distance.
    for(const c of [...this.countries.values()]){
      const cap=capital(c), group=members(c.id),institution=civicInstitution(cap.pin.ideology);
      const stress=group.reduce((sum,s)=>sum+s.economy.shortage*1.4+(1-this.culture(s.pin,cap.pin))*(.28-.12*institution.autonomy)*(1-.45*(this.integration.get(s.pin.id)?.level??0))+(1-(this.integration.get(s.pin.id)?.level??0))*.06+Math.min(.22,distance(s.pin,cap.pin)/2600)*(1.15-.3*institution.autonomy),0)/group.length;
      c.stability=clamp(c.stability+0.026+c.budget.serviceCoverage*.012-stress*0.25+(this.rng()-0.5)*0.035,0,1);
      if(c.stability<0.40){
        const dissident=group.filter(s=>s.pin.id!==c.capitalId&&s.population>=1000&&this.culture(s.pin,cap.pin)<0.67&&(this.integration.get(s.pin.id)?.level??0)<.65)
          .sort((a,b)=>distance(b.pin,cap.pin)-distance(a.pin,cap.pin))[0];
        if(dissident&&this.rng()<0.2){
          this.owners.delete(dissident.pin.id);
          if(dissident.population>=2400)found(dissident,'В результате кризиса поселение отделилось от прежнего государства.');
          record(year,dissident.pin,'rebellion',`Независимость ${dissident.pin.name}`,`Внутренний кризис ослабил власть ${c.name}.`);
          c.stability=clamp(c.stability+0.12,0,1);
        }else if(c.stability<0.12&&this.rng()<0.10){
          for(const s of group)this.owners.delete(s.pin.id);
          liquidate(c,cap);
          record(year,cap.pin,'rebellion',`Распад: ${c.name}`,'Центральные институты прекратили существование; поселения стали независимыми.');
        }
      }
    }
    const ordered=[...this.countries.values()];
    const activePairs=new Set<string>();
    for(let i=0;i<ordered.length;i++)for(let j=i+1;j<ordered.length;j++){
      const a=ordered[i],b=ordered[j];
      if(!this.countries.has(a.id)||!this.countries.has(b.id))continue;
      const ac=capital(a),bc=capital(b);
      const land=this.sameLand(ac.pin,bc.pin),d=distance(ac.pin,bc.pin);
      const connectedRoutes=routes.filter(r=>key(this.owners.get(r.fromCityId)??-1,this.owners.get(r.toCityId)??-1)===key(a.id,b.id));
      const trade=connectedRoutes.length>0;
      const volume=connectedRoutes.reduce((n,r)=>n+(r.shipments??[]).reduce((sum,s)=>sum+s.quantity,0),0);
      const tradeBenefit=trade?2+Math.min(3,volume/100):0;
      const k=key(a.id,b.id),prev=this.relations.get(k);
      if(!prev&&!trade&&(!land||d>580))continue;
      activePairs.add(k);
      const affinity=this.culture(ac.pin,bc.pin),openness=(civicInstitution(ac.pin.ideology).openness+civicInstitution(bc.pin.ideology).openness)/2;
      let score=clamp((prev?.score??(affinity*70-35))+(affinity-0.5)*7+(openness-.5)*2+tradeBenefit+(this.rng()-0.5)*14,-100,100);
      let status:PoliticalRelation['status']=prev?.status??'neutral';
      let since=prev?.since??year;
      if(status==='war'&&year-since>=60){
        const strength=(c:Country)=>{
          const defensePartners=[...this.relations.values()].filter(r=>[r.fromRegionId,r.toRegionId].includes(c.id)&&hasTreaty(r,'defense',year)&&this.countries.has(r.fromRegionId)&&this.countries.has(r.toRegionId)).length;
          return members(c.id).reduce((sum,s)=>sum+s.population*(1+s.technology*.28)*(.65+.35*(this.integration.get(s.pin.id)?.level??0)),0)
            *(.5+c.stability*.5)*(.8+.4*civicInstitution(capital(c).pin.ideology).mobilization)*(.80+.40*c.budget.readiness)*(1+Math.min(.20,defensePartners*.06));
        };
        const av=strength(a),bv=strength(b),winner=av>=bv?a:b,loser=winner===a?b:a;
        if(Math.max(av,bv)>Math.min(av,bv)*1.25&&this.rng()<0.65){
          const group=members(loser.id),winCap=capital(winner);
          const target=group.filter(s=>this.sameLand(s.pin,winCap.pin)).sort((x,y)=>distance(x.pin,winCap.pin)-distance(y.pin,winCap.pin))[0];
          if(target){
            this.owners.set(target.pin.id,winner.id);
            record(year,target.pin,'war',`Переход ${target.pin.name}`,`По итогам конфликта поселение перешло от ${loser.name} к ${winner.name}.`);
            if(target.pin.id===loser.capitalId){
              const remaining=members(loser.id).sort((x,y)=>y.population-x.population);
              if(remaining.length){loser.capitalId=remaining[0].pin.id;record(year,remaining[0].pin,'empire',`Новая столица: ${remaining[0].pin.name}`,`${loser.name} перенесло центр власти.`);}
              else {liquidate(loser,target);record(year,target.pin,'empire',`Прекращение существования: ${loser.name}`,'Последнее поселение вошло в состав соседнего государства.');}
            }
          }
        }
        status='neutral';score=-25;since=year;
        record(year,ac.pin,'war',`Мир: ${a.name} и ${b.name}`,'Стороны прекратили конфликт и заключили мир.');
      }else if(status!=='war'){
        if(score<-56&&land&&d<520&&year-since>=40&&!hasTreaty(prev,'truce',year)&&!hasTreaty(prev,'nonaggression',year)&&this.rng()<0.30){
          status='war';since=year;a.stability=clamp(a.stability-0.08,0,1);b.stability=clamp(b.stability-0.08,0,1);
          record(year,ac.pin,'war',`Конфликт: ${a.name} и ${b.name}`,'Напряжённость между соседними государствами переросла в войну; торговля приостановлена.');
        }else if(score>55&&status!=='allied'&&this.rng()<0.35){
          status='allied';since=year;record(year,ac.pin,'alliance',`Союз: ${a.name} и ${b.name}`,'Государства заключили договор о сотрудничестве.');
        }else if(status==='allied'&&score<15){
          status='neutral';since=year;record(year,ac.pin,'alliance',`Расторжение союза: ${a.name} и ${b.name}`,'Стороны отказались от прежних обязательств.');
        }
      }
      const treaties=nextTreaties(prev,status,score,year,trade);
      for(const treaty of treaties)if(treaty.since===year)record(year,ac.pin,'alliance',`${TREATY_NAMES[treaty.kind]}: ${a.name} и ${b.name}`,`Соглашение действует до ${treaty.until} г.`);
      this.relations.set(k,{fromRegionId:a.id,toRegionId:b.id,score:Math.round(score),status,since,treaties});
    }
    for(const [k,r] of this.relations)if(!activePairs.has(k)||!this.countries.has(r.fromRegionId)||!this.countries.has(r.toRegionId))this.relations.delete(k);
    // Settle the state budget after all territorial changes. The owners in
    // this snapshot are exactly the governments receiving these taxes.
    for(const c of this.countries.values()){
      const group=members(c.id),atWar=[...this.relations.values()].some(r=>r.status==='war'&&[r.fromRegionId,r.toRegionId].includes(c.id));
      const result=allocateBudget(c.budget,group,capital(c).pin,atWar,c.stability);
      c.budget=result.budget;
      for(const s of group){s.economy=result.economies.get(s.pin.id)!;this.integration.set(s.pin.id,membership(s,c,false));}
    }
    for(const s of states)if(!this.owners.has(s.pin.id))this.integration.delete(s.pin.id);
    const regions:WorldRegion[]=[...this.countries.values()].map(c=>{
      const p=capital(c).pin,group=members(c.id),polityType=group.length>1?'state':'city_state';
      return {id:c.id,name:c.name,capitalCityId:c.capitalId,foundedYear:c.foundedYear,stability:c.stability,budget:{...c.budget},integration:group.reduce((n,s)=>n+(this.integration.get(s.pin.id)?.level??0)*s.population,0)/Math.max(1,group.reduce((n,s)=>n+s.population,0)),polityType,
        eraId:p.eraId,raceId:p.raceId,ideology:p.ideology,religion:p.religion,elementalId:p.elementalId,continentId:p.continentId,color:c.color,center:p.pos,
        heraldry:generateHeraldry(p.seed,p.elementalId,p.ideology,p.religion,polityType)};
    });
    const regionById=new Map(regions.map(r=>[r.id,r]));
    const settlements=states.map(s=>{
      const r=regionById.get(this.owners.get(s.pin.id)??-1);
      const isCapital=r?.capitalCityId===s.pin.id;
      const polityType=isCapital?r!.polityType:s.pin.polityType==='state'||s.pin.polityType==='city_state'?'city':s.pin.polityType;
      return {...s,pin:{...s.pin,economy:s.economy,integration:this.integration.get(s.pin.id),regionId:r?.id??null,regionName:r?.name,isCapital,polityType,
        heraldry:polityType===s.pin.polityType?s.pin.heraldry:generateHeraldry(s.pin.seed,s.pin.elementalId,s.pin.ideology,s.pin.religion,polityType)}};
    });
    const relations=[...this.relations.values()].map(r=>({...r}));
    const alliances:WorldAlliance[]=relations.filter(r=>r.status==='allied').map(r=>{
      const a=regionById.get(r.fromRegionId)!,b=regionById.get(r.toRegionId)!;
      return {id:`diplomacy_${key(a.id,b.id)}`,name:`Союз ${a.name} и ${b.name}`,kind:'defense',kindLabel:'Межгосударственный союз',color:'#047857',memberCityIds:[a.capitalCityId!,b.capitalCityId!],reason:'Устойчивые дипломатические отношения',treatyText:`Договор о сотрудничестве заключён в ${r.since} г.`};
    });
    return {settlements,regions,relations,alliances};
  }
}

// Multi-source expansion over traversable land. All inhabited sites seed their
// own country's influence, so frontiers evolve with population and annexation.
export function territorialOwners(world:WorldMapData,cities:WorldCityPin[]):Int32Array {
  type Node={i:number;id:number;cost:number;range:number};
  const owners=new Int32Array(world.cells.length).fill(-1);
  const best=new Float64Array(world.cells.length).fill(Infinity);
  const heap:Node[]=[];
  function push(n:Node){
    let i=heap.length;heap.push(n);
    while(i>0){const p=(i-1)>>1;if(heap[p].cost<=n.cost)break;heap[i]=heap[p];i=p;}
    heap[i]=n;
  }
  function pop(){
    const n=heap[0],last=heap.pop()!;
    if(heap.length){let i=0;while(i*2+1<heap.length){let c=i*2+1;if(c+1<heap.length&&heap[c+1].cost<heap[c].cost)c++;if(heap[c].cost>=last.cost)break;heap[i]=heap[c];i=c;}heap[i]=last;}
    return n;
  }
  for(const c of cities){
    if(c.regionId===null)continue;
    const i=cellIndex(world,c);
    if(!world.cells[i]?.isLand)continue;
    best[i]=0;owners[i]=c.regionId;
    push({i,id:c.regionId,cost:0,range:clamp(55+Math.sqrt(c.population??0)*2.5,70,c.isCapital?380:240)});
  }
  while(heap.length){
    const {i,id,cost,range}=pop();
    if(cost!==best[i]||owners[i]!==id)continue;
    const x=i%world.cols,y=Math.floor(i/world.cols),from=world.cells[i];
    for(const n of [x>0?i-1:-1,x+1<world.cols?i+1:-1,y>0?i-world.cols:-1,y+1<world.rows?i+world.cols:-1]){
      if(n<0||!world.cells[n].isLand)continue;
      if(world.cells[n].elementalSourceId&&!cities.some(c=>c.regionId===id&&world.cells[n].biome===`elemental_${c.elementalId}`))continue;
      const to=world.cells[n],step=Math.hypot(from.x-to.x,from.y-to.y)*(1+Math.max(0,to.elevation-0.55)*2)/range;
      const next=cost+step;
      if(next>=1||next>=best[n])continue;
      best[n]=next;owners[n]=id;push({i:n,id,cost:next,range});
    }
  }
  return owners;
}
