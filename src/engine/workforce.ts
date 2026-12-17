import type {LaborSector,WorldCell} from '../types/world';
import type {SettlementState} from './simulation';
import {apportion} from './publicFinance';
export const LABOR_SECTORS:LaborSector[]=['farming','forestry','mining','crafts','logistics','services'];
export const LABOR_NAMES:Record<LaborSector,string>={farming:'Земледелие и промыслы',forestry:'Лесное хозяйство',mining:'Горное дело',crafts:'Ремесло',logistics:'Транспорт и торговля',services:'Управление и услуги'};
const baseline=[.45,.10,.12,.15,.08,.10];
export function allocateWorkforce(s:SettlementState,cell:WorldCell|undefined){
  const t=s.technology,biome=cell?.biome??'',forest=/forest|taiga/.test(biome),coastal=/coast|lowland|marsh/.test(biome);
  const shortage=s.economy.shortage,tools=s.economy.resources?.tools;
  const workforce=Math.max(0,Math.min(s.population,Math.round(s.population*(.43+Math.min(.08,t*.014)))));
  const weights=[.45+shortage*.42+(/grassland|plains|lowland/.test(biome)?.06:0)-Math.min(.10,t*.018),
    forest?.17:.07,.08+Math.max(0,(cell?.elevation??.45)-.40)*.42,
    .12+t*.022+(tools&&tools.demand>tools.consumed?.04:0),.08+(coastal?.06:0)+t*.008,.10+t*.009];
  const counts=apportion(workforce,weights);
  const labor=Object.fromEntries(LABOR_SECTORS.map((id,i)=>[id,counts[i]])) as Record<LaborSector,number>;
  const multiplier=(sector:LaborSector)=>Math.max(.7,Math.min(1.4,.75+.25*labor[sector]/Math.max(1,workforce*baseline[LABOR_SECTORS.indexOf(sector)])));
  return {workforce,labor,multiplier};
}
