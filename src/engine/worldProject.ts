import { territorialOwners } from './politics';
import type { CityConfig } from '../types/city';
import type { WorldCityPin, WorldMapData } from '../types/world';
import { ERAS, IDEOLOGIES, RACES, RELIGIONS, TRADITIONS, POLITY_LABELS, SCALES, TERRAINS } from '../data/doctrines';
import { ELEMENTALS } from '../data/elementals';
import { refreshPin } from './simulation';
import { DEFAULT_WORLD_SETTINGS, type WorldSettings } from './worldGenerator';

export interface WorldProject {
  version: 1;
  seed: number;
  settings: WorldSettings;
  edits: Record<string, CityConfig | null>;
}
export const newProject = (seed = 3084, settings = DEFAULT_WORLD_SETTINGS): WorldProject => ({version:1,seed,settings,edits:{}});
export function readProject(raw: string): WorldProject {
  const p = JSON.parse(raw);
  if (p?.version!==1 || !Number.isSafeInteger(p.seed) || p.seed<0 || p.seed>2147483647 ||
      ![1,2,4].includes(p.settings?.size) || !['terra','pangaea','archipelago','remote'].includes(p.settings?.landform) ||
      !p.edits || typeof p.edits!=='object' || Array.isArray(p.edits)) throw new Error('Неверный формат проекта.');
  for (const [id,c] of Object.entries(p.edits) as [string, CityConfig|null][]) {
    if(!/^[a-zA-Z0-9_-]{1,100}$/.test(id) || ['__proto__','constructor','prototype'].includes(id)) throw new Error('Некорректный ID.');
    if(c===null) continue;
    if(!c || c.id!==id || typeof c.name!=='string' || !c.name.trim() || c.name.length>160 || !Number.isSafeInteger(c.seed) ||
      !Object.hasOwn(POLITY_LABELS,c.polityType) || !ERAS.some(e=>e.id===c.eraId) || !RACES.some(r=>r.id===c.raceId) ||
      (c.secondaryRaceId!==undefined&&!RACES.some(r=>r.id===c.secondaryRaceId)) ||
      !IDEOLOGIES.some(i=>i.id===c.ideology) || !RELIGIONS.some(r=>r.id===c.religion) ||
      !ELEMENTALS.some(e=>e.id===c.elementalId) || !SCALES.some(e=>e.id===c.scale) || !TERRAINS.some(e=>e.id===c.terrain) ||
      !Array.isArray(c.traditions) || c.traditions.some(t=>!TRADITIONS.some(e=>e.id===t))) throw new Error('Некорректное поселение.');
  }
  // Rebuild whitelisted fields instead of trusting arbitrary keys in user-supplied JSON.
  const edits:WorldProject['edits']={};
  for(const [id,c] of Object.entries(p.edits) as [string, CityConfig|null][]) {
    if(c===null){edits[id]=null;continue;}
    if(c.populationOverride!==undefined&&(!Number.isFinite(c.populationOverride)||c.populationOverride<0||c.populationOverride>1e9))throw new Error('Некорректное население.');
    edits[id]={id,name:c.name.trim(),seed:c.seed,polityType:c.polityType,eraId:c.eraId,raceId:c.raceId,secondaryRaceId:c.secondaryRaceId,
      ideology:c.ideology,religion:c.religion,traditions:c.traditions,terrain:c.terrain,scale:c.scale,elementalId:c.elementalId,
      populationOverride:c.populationOverride,rebellionBoost:typeof c.rebellionBoost==='number'&&Number.isFinite(c.rebellionBoost)?Math.max(0,Math.min(60,c.rebellionBoost)):undefined};
  }
  return {version:1,seed:p.seed,settings:{size:p.settings.size,landform:p.settings.landform},edits};
}
export function applyWorldEdits(world: WorldMapData, edits: WorldProject['edits']): WorldMapData {
  if(!Object.keys(edits).length)return world;
  let cities: WorldCityPin[] = world.cities.flatMap(pin => {
    const edit=edits[pin.id];
    if(edit===null) return [];
    if(!edit) return [pin];
    return [refreshPin({...pin,...edit,regionId:pin.regionId,regionName:pin.regionName,continentId:pin.continentId,
      continentName:pin.continentName,isolationLevel:pin.isolationLevel,population:edit.populationOverride??pin.population})];
  });
  for(const [id,edit] of Object.entries(edits)){
    if(!edit||world.cities.some(c=>c.id===id)) continue;
    const land=world.cells.filter(c=>c.isLand&&(!c.elementalSourceId||c.biome===`elemental_${edit.elementalId}`));
    if(!land.length) continue;
    const candidates=land.filter(c=>cities.every(p=>Math.hypot(p.pos.x-c.x,p.pos.y-c.y)>85));
    const pool=candidates.length?candidates:land;
    const cell=pool[Math.abs(edit.seed)%pool.length];
    const continent=world.continents.find(c=>c.id===cell.continentId)??world.continents[0];
    const pin={...edit,id,regionId:null,regionName:undefined,continentId:continent.id,continentName:continent.name,
      isolationLevel:continent.isolationLevel,pos:{x:cell.x,y:cell.y},biome:cell.biome,foundedYear:1680,isCapital:false,
      population:edit.populationOverride??350} as WorldCityPin;
    cities.push(refreshPin(pin));
  }
  const ids=new Set(cities.map(c=>c.id));
  const regions=world.regions.flatMap(r=>{
    const members=cities.filter(c=>c.regionId===r.id);
    const capital=members.find(c=>c.id===r.capitalCityId)??members.find(c=>c.isCapital||c.polityType==='city_state')??members.sort((a,b)=>(b.population??0)-(a.population??0))[0];
    return capital?[{...r,capitalCityId:capital.id,center:capital.pos,eraId:capital.eraId,ideology:capital.ideology,religion:capital.religion,heraldry:capital.heraldry}]:[];
  });
  const regionIds=new Set(regions.map(r=>r.id));
  cities=cities.map(c=>{
    const r=regions.find(r=>r.id===c.regionId);
    return r?{...c,isCapital:r.capitalCityId===c.id}:c.regionId!==null?{...c,regionId:null,regionName:undefined,isCapital:false,integration:undefined}:c;
  });
  const ownership=territorialOwners(world,cities);
  // Remove the complete delivery if any of its intermediate or terminal
  // settlements was removed in the sandbox, rather than leave orphan legs.
  const invalidDeliveries=new Set((world.completedTrade??world.tradeRoutes).flatMap(r=>r.shipments??[]).filter(s=>![s.fromCityId,s.toCityId,s.originCityId??s.fromCityId,s.destinationCityId??s.toCityId].every(id=>ids.has(id))).map(s=>s.deliveryId).filter(Boolean));
  const filterRoutes=(routes:WorldMapData['tradeRoutes'])=>routes.filter(r=>ids.has(r.fromCityId)&&ids.has(r.toCityId)).map(r=>({...r,shipments:r.shipments?.filter(s=>!invalidDeliveries.has(s.deliveryId))}));
  return {...world,cities,
    regions,relations:world.relations?.filter(r=>regionIds.has(r.fromRegionId)&&regionIds.has(r.toRegionId)),
    cells:world.cells.map((c,i)=>({...c,regionId:ownership[i]<0?null:ownership[i]})),
    tradeRoutes:filterRoutes(world.tradeRoutes),
    completedTrade:world.completedTrade&&filterRoutes(world.completedTrade),
    alliances:world.alliances.map(a=>{
      const pair=world.relations?.find(r=>a.id===`diplomacy_${Math.min(r.fromRegionId,r.toRegionId)}:${Math.max(r.fromRegionId,r.toRegionId)}`);
      const memberCityIds=pair?regions.filter(r=>r.id===pair.fromRegionId||r.id===pair.toRegionId).flatMap(r=>r.capitalCityId?[r.capitalCityId]:[]):a.memberCityIds.filter(id=>ids.has(id));
      return {...a,memberCityIds};
    }).filter(a=>a.memberCityIds.length>=2),
    manifested:{...world.manifested,
      eraIds:[...new Set([...world.manifested.eraIds,...cities.map(c=>c.eraId)])],
      ideologyIds:[...new Set([...world.manifested.ideologyIds,...cities.map(c=>c.ideology)])],
      religionIds:[...new Set([...world.manifested.religionIds,...cities.map(c=>c.religion)])],
      raceIds:[...new Set([...world.manifested.raceIds,...cities.flatMap(c=>[c.raceId,...(c.secondaryRaceId?[c.secondaryRaceId]:[])])])],
      traditionIds:[...new Set([...world.manifested.traditionIds,...cities.flatMap(c=>c.traditions)])],
      elementalIds:[...new Set([...world.manifested.elementalIds,...cities.map(c=>c.elementalId)])],
    }};
}
