import type { CityConfig } from '../types/city';
import type { HistoryEvent, SettlementEconomy, WorldChronicle, WorldCityPin, WorldMapData, WorldTradeRoute, WorldRegion, WorldAlliance, PoliticalRelation } from '../types/world';
import { ERAS, IDEOLOGIES, RELIGIONS } from '../data/doctrines';
import { computeCityCausality } from './causalityEngine';
import { computeScienceProfile } from './scienceEngine';
import { generateHeraldry } from './heraldry';
import { mulberry32 } from './nameGenerator';
import { Politics, territorialOwners } from './politics';
import { TradeNetwork } from './tradeNetwork';
import { runEconomy } from './economy';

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
  completedTrade:WorldTradeRoute[];
  regions: WorldRegion[];
  relations: PoliticalRelation[];
  alliances: WorldAlliance[];
}
export interface Simulation {
  frames: SimulationFrame[];
  chronicle: WorldChronicle;
}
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

export function simulateWorld(world: WorldMapData): Simulation {
  const rng = mulberry32(world.seed + 8131);
  const active = new Map<string, SettlementState>();
  const politics=new Politics(world);
  const tradeNetwork=new TradeNetwork(world);
  const frames: SimulationFrame[] = [];
  const transitCenters=new Set<string>();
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
    const routes=tradeNetwork.routes(current,(a,b)=>politics.canTrade(a,b),(a,b)=>politics.tradeMultiplier(a,b));
    const economies=runEconomy(current,routes,ecology,year,(a,b)=>politics.canTrade(a,b));
    for(const route of routes)for(const shipment of route.shipments??[]){
      const id=shipment.fromCityId;
      if((shipment.leg??1)>1&&!transitCenters.has(id)){
        transitCenters.add(id);const center=active.get(id)?.pin;
        if(center)record(year,center,'alliance',`Транзитный узел: ${center.name}`,'Поселение впервые стало посредником в многоэтапной торговой поставке.');
      }
    }
    for (const old of current) {
      const {pin}=old;
      const economy=economies.get(pin.id)!;
      const shortage=economy.shortage;
      if(economy.storage?.builtGranaries&&!old.economy.storage?.granaries)record(year,pin,'empire',`Зернохранилище: ${pin.name}`,'Первое общественное зернохранилище увеличило ёмкость продовольственных запасов.');
      if(economy.storage?.builtWarehouses&&!old.economy.storage?.warehouses)record(year,pin,'empire',`Товарный склад: ${pin.name}`,'Построен первый склад для хранения промышленных и торговых ресурсов.');
      const links=routes.filter(r=>r.fromCityId===pin.id||r.toCityId===pin.id).length;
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
      economy.knowledge=Math.round(tech*population/20);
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
    frames.push({year,...political,completedTrade:routes,routes:routes.filter(r=>politics.canTrade(r.fromCityId,r.toCityId))});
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
    tradeRoutes:frame.routes,completedTrade:frame.completedTrade,alliances:frame.alliances,
    greatPlaces:base.greatPlaces.filter(p=>p.builtYear<=year).map(p=>p.lostYear&&p.lostYear>year?{...p,status:'intact',statusLabel:'Сохранилось'}:p)};
}
