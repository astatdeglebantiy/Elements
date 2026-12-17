import type { CityConfig } from '../types/city';
import type { HistoryEvent, SettlementEconomy, WorldChronicle, WorldCityPin, WorldMapData, WorldTradeRoute, WorldRegion, WorldAlliance, PoliticalRelation } from '../types/world';
import { ERAS, IDEOLOGIES, RELIGIONS } from '../data/doctrines';
import { computeCityCausality } from './causalityEngine';
import { computeScienceProfile } from './scienceEngine';
import { generateHeraldry } from './heraldry';
import { mulberry32 } from './nameGenerator';
import { Politics, territorialOwners } from './politics';

export const FINAL_YEAR = 1680;
export const STEP_YEARS = 20;
export interface SettlementState {
  pin: WorldCityPin;
  economy: SettlementEconomy;
  population: number;
  technology: number;
}
export interface SimulationFrame {
  year: number;
  settlements: SettlementState[];
  routes: WorldTradeRoute[];
  regions: WorldRegion[];
  relations: PoliticalRelation[];
  alliances: WorldAlliance[];
}
export interface Simulation {
  frames: SimulationFrame[];
  chronicle: WorldChronicle;
}
const distance = (a: WorldCityPin, b: WorldCityPin) => Math.hypot(a.pos.x - b.pos.x, a.pos.y - b.pos.y);
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const eras = [
  { index: 0, name: 'Расселение', span: '0–419 гг.', theme: 'Первые поселения' },
  { index: 1, name: 'Обмен', span: '420–839 гг.', theme: 'Ремёсла и торговля' },
  { index: 2, name: 'Развитие', span: '840–1259 гг.', theme: 'Технологии и перемены' },
  { index: 3, name: 'Современность', span: '1260–1680 гг.', theme: 'Зрелые цивилизации' },
];
export function refreshPin(pin: WorldCityPin): WorldCityPin {
  const cfg: CityConfig = { ...pin, populationOverride: pin.population };
  const causal = computeCityCausality(cfg);
  return { ...pin, science: computeScienceProfile(cfg), rebellionScore: causal.rebellionIndex,
    causalHighlights: causal.factors.slice(0, 3),
    heraldry: generateHeraldry(pin.seed, pin.elementalId, pin.ideology, pin.religion, pin.polityType) };
}

function routesFor(world: WorldMapData, states: SettlementState[]): WorldTradeRoute[] {
  const routes = new Map<string, WorldTradeRoute>();
  const city = states.filter(s => s.pin.polityType !== 'tribe');
  const canSail = (p: WorldCityPin) => p.terrain === 'coastal_bay' || p.terrain === 'island_delta';
  // Only connect nearby settlements. Over-water crossings require two ports or advanced infrastructure.
  function landConnection(a: WorldCityPin, b: WorldCityPin) {
    const steps = Math.max(2, Math.ceil(distance(a,b) / 25));
    for (let i = 1; i < steps; i++) {
      const x = a.pos.x + (b.pos.x-a.pos.x)*i/steps;
      const y = a.pos.y + (b.pos.y-a.pos.y)*i/steps;
      const col = clamp(Math.floor(x/world.width*world.cols),0,world.cols-1);
      const row = clamp(Math.floor(y/world.height*world.rows),0,world.rows-1);
      if (!world.cells[row*world.cols+col]?.isLand) return false;
    }
    return true;
  }
  for (const a of city) {
    const neighbors = city.filter(b => b !== a && distance(a.pin,b.pin) < 760)
      .sort((b,c) => distance(a.pin,b.pin)-distance(a.pin,c.pin));
    let count = 0;
    for (const b of neighbors) {
      if (count >= 2) break;
      const land = landConnection(a.pin,b.pin);
      if (!land && !(canSail(a.pin)&&canSail(b.pin))) continue;
      count++;
      const pair = [a.pin.id,b.pin.id].sort();
      const id = `trade_${pair.join('_')}`;
      routes.set(id,{id,name:`${a.pin.name} — ${b.pin.name}`,fromCityId:a.pin.id,toCityId:b.pin.id,
        isMaritime:!land,blockedByIsolation:false,goods:a.economy.food>b.economy.food?'продовольствие и ремесло':'руда и ремесло',color:land?'#B45309':'#0284C7'});
    }
  }
  return [...routes.values()];
}

export function simulateWorld(world: WorldMapData): Simulation {
  const rng = mulberry32(world.seed + 8131);
  const active = new Map<string, SettlementState>();
  const politics=new Politics(world);
  const frames: SimulationFrame[] = [];
  const events: HistoryEvent[] = [];
  function record(year: number, pin: WorldCityPin | undefined, category: HistoryEvent['category'], title: string, summary: string) {
    const eraIndex = Math.min(eras.length-1, Math.floor(year/420));
    events.push({id:`sim_${events.length}`,year,eraIndex,eraName:eras[eraIndex].name,category,title,summary,
      elementalId:pin?.elementalId || world.dominantElementalIds[0],relatedCityId:pin?.id,relatedCityName:pin?.name,
      linkedIdeologyId:pin?.ideology,linkedReligionId:pin?.religion,linkedRaceId:pin?.raceId,linkedContinentId:pin?.continentId});
  }
  record(0,undefined,'cosmogony',`Начало истории мира ${world.worldName}`,world.sunderingNote);
  const origins = world.cities.slice().sort((a,b)=>a.foundedYear-b.foundedYear);
  const originById=new Map(origins.map(p=>[p.id,p]));
  const availableEras=ERAS.filter(e=>e.id==='tribal_dawn'||world.manifested.eraIds.includes(e.id));
  const ecology = new Map(origins.map(pin => {
    const col=clamp(Math.floor(pin.pos.x/world.width*world.cols),0,world.cols-1);
    const row=clamp(Math.floor(pin.pos.y/world.height*world.rows),0,world.rows-1);
    return [pin.id,world.cells[row*world.cols+col]];
  }));
  for (let year=0;year<=FINAL_YEAR;year+=STEP_YEARS) {
    for (const original of origins) {
      if (original.foundedYear>year || active.has(original.id)) continue;
      const initial = original.polityType==='tribe' ? 120 : 350 + Math.round(rng()*500);
      const pin = refreshPin({...original,eraId:'tribal_dawn',polityType:original.polityType==='tribe'?'tribe':'village',isCapital:false,regionId:null,regionName:undefined,scale:'town',population:initial});
      active.set(pin.id,{pin,population:initial,technology:0,economy:{food:initial,ore:0,knowledge:0,wealth:0,shortage:0}});
      record(original.foundedYear,pin,'empire',`Основание: ${pin.name}`,`Возникло поселение с населением ${initial} жителей.`);
    }
    const current = [...active.values()];
    const routes = routesFor(world,current).filter(r=>politics.canTrade(r.fromCityId,r.toCityId));
    const output = new Map<string,number>();
    for (const s of current) {
      const cell=ecology.get(s.pin.id);
      const fertility=clamp(0.90+(cell?.moisture??0.5)*0.75-(cell?.elevation??0.5)*0.25,0.5,1.6);
      output.set(s.pin.id,Math.round(s.population*fertility*(1+s.technology*0.12)));
    }
    const balances = new Map(current.map(s=>[s.pin.id,(output.get(s.pin.id)??0)-s.population]));
    // Each unit of food is transferred at most once; imports and exports conserve food.
    for (const route of routes) {
      const a=route.fromCityId,b=route.toCityId;
      const av=balances.get(a)??0,bv=balances.get(b)??0;
      if (av*bv>=0) continue;
      const amount=Math.floor(Math.min(Math.abs(av),Math.abs(bv))*0.65);
      balances.set(a,av-Math.sign(av)*amount);balances.set(b,bv+Math.sign(av)*amount);
    }
    for (const old of current) {
      const {pin}=old;
      const shortage=clamp(-(balances.get(pin.id)??0)/old.population,0,1);
      const links=routes.filter(r=>r.fromCityId===pin.id||r.toCityId===pin.id).length;
      const cell=ecology.get(pin.id);
      const tech=clamp(old.technology+0.025+links*0.01+rng()*0.07-shortage*0.03,0,availableEras.length-1);
      const tier=Math.floor(tech);
      const era=availableEras[tier].id;
      const origin=originById.get(pin.id)!;
      const capacity=origin.polityType==='tribe'?2500:origin.polityType==='village'?9000:origin.isCapital?160000:65000;
      const population=Math.max(30,Math.round(old.population*(1+0.075*(1-old.population/capacity)+links*0.008-shortage*0.18)));
      let next:WorldCityPin={...pin,eraId:era,population};
      if(origin.polityType!=='tribe'){
        const mature=population>=(origin.polityType==='village'?2400:1200)&&year-origin.foundedYear>=100;
        next={...next,polityType:mature?(pin.isCapital?pin.polityType:'city'):'village',scale:mature?origin.scale:'town'};
        if((next.polityType==='village')!==(pin.polityType==='village'))record(year,next,'empire',`Новый статус: ${pin.name}`,mature?'Рост населения позволил сформировать городские институты.':'Убыль населения привела к утрате городского статуса.');
      }
      if (year>0 && era!==pin.eraId) record(year,next,'science',`Новая эпоха: ${pin.name}`,`Освоена технология эпохи «${availableEras[tier].shortName}».`);
      if (year>0 && shortage>0.08 && old.economy.shortage<=0.08) record(year,next,'rebellion',`Нехватка продовольствия в ${pin.name}`,`Дефицит ${Math.round(shortage*100)}% потребностей замедлил рост населения.`);
      if (year>0 && shortage>0.12 && rng()<0.09) {
        const candidates=IDEOLOGIES.filter(i=>i.id!==pin.ideology&&world.manifested.ideologyIds.includes(i.id));
        const doctrine=candidates[Math.floor(rng()*candidates.length)];
        if(doctrine){next={...next,ideology:doctrine.id};record(year,next,'rebellion',`Смена уклада: ${pin.name}`,`После кризиса принят уклад «${doctrine.name}».`);}
      } else if (year>0 && links>0 && rng()<0.008) {
        const candidates=current.filter(s=>s.pin.religion!==pin.religion&&routes.some(r=>[r.fromCityId,r.toCityId].includes(pin.id)&&[r.fromCityId,r.toCityId].includes(s.pin.id)));
        if(candidates.length){const neighbor=candidates[Math.floor(rng()*candidates.length)];next={...next,religion:neighbor.pin.religion};record(year,next,'schism',`Новая вера: ${pin.name}`,`Торговые контакты распространили веру «${RELIGIONS.find(r=>r.id===next.religion)?.name}».`);}
      }
      const economy={food:output.get(pin.id)??0,ore:Math.round(population*(cell?.elevation??0.4)*0.18),
        knowledge:Math.round(tech*population/20),wealth:Math.round(old.economy.wealth*0.96+links*population*0.05),shortage};
      active.set(pin.id,{pin:{...refreshPin(next),economy},population,technology:tech,economy});
    }
    // Migration transfers people, rather than creating population. Each source
    // may move people along only one route in a historical step.
    const moved=new Set<string>();
    for(const route of routes){
      const a=active.get(route.fromCityId)!,b=active.get(route.toCityId)!;
      const [from,to]=a.economy.shortage>=b.economy.shortage?[a,b]:[b,a];
      if(moved.has(from.pin.id)||from.economy.shortage-to.economy.shortage<0.08||from.population<100)continue;
      const count=Math.min(from.population-30,Math.floor(from.population*Math.min(0.06,from.economy.shortage*0.20)));
      if(count<5)continue;
      moved.add(from.pin.id);
      for(const [s,delta] of [[from,-count],[to,count]] as const){
        const population=s.population+delta;
        active.set(s.pin.id,{...s,population,pin:{...s.pin,population}});
      }
      if(count>=40)record(year,from.pin,'empire',`Переселение из ${from.pin.name}`,`${count} жителей переселились в ${to.pin.name} из-за нехватки пищи.`);
    }
    const political=politics.advance(year,[...active.values()],routes,record);
    for(const s of political.settlements)active.set(s.pin.id,s);
    frames.push({year,...political,routes:routes.filter(r=>politics.canTrade(r.fromCityId,r.toCityId))});
  }
  for(const place of world.greatPlaces){
    const add=(year:number,title:string,summary:string)=>{
      record(year,undefined,'great_place',title,summary);
      events[events.length-1]={...events[events.length-1],linkedGreatPlaceId:place.id,linkedContinentId:place.continentId,elementalId:place.elementalId};
    };
    add(place.builtYear,`Возведено: ${place.name}`,place.description);
    if(place.lostYear) add(place.lostYear,`Утрачено: ${place.name}`,'Место исчезло из современного мира.');
  }
  events.sort((a,b)=>a.year-b.year);
  return {frames,chronicle:{worldName:world.worldName,currentYear:FINAL_YEAR,eras,events}};
}

export function worldAtYear(base: WorldMapData, simulation: Simulation, year: number): WorldMapData {
  const frame=simulation.frames[Math.min(simulation.frames.length-1,Math.max(0,Math.floor(year/STEP_YEARS)))];
  const cities=frame.settlements.map(s=>s.pin);
  const owners=territorialOwners(base,cities);
  return {...base,cities,regions:frame.regions,relations:frame.relations,
    cells:base.cells.map((c,i)=>{
      const owner=owners[i]<0?null:owners[i];
      return c.regionId===owner?c:{...c,regionId:owner};
    }),
    tradeRoutes:frame.routes,alliances:frame.alliances,
    greatPlaces:base.greatPlaces.filter(p=>p.builtYear<=year).map(p=>p.lostYear&&p.lostYear>year?{...p,status:'intact',statusLabel:'Сохранилось'}:p)};
}
