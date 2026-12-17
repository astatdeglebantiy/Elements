import type {PoliticalTreaty,TreatyKind,PoliticalRelation} from '../types/world';
export const TREATY_NAMES:Record<TreatyKind,string>={commerce:'Торговое соглашение',nonaggression:'Пакт о ненападении',defense:'Оборонительный договор',truce:'Перемирие'};
export const hasTreaty=(r:PoliticalRelation|undefined,kind:TreatyKind,year:number)=>!!r?.treaties?.some(t=>t.kind===kind&&t.until>year);
export function nextTreaties(previous:PoliticalRelation|undefined,status:PoliticalRelation['status'],score:number,year:number,trade:boolean):PoliticalTreaty[]{
 if(status==='war')return [];
 const treaties=(previous?.treaties??[]).filter(t=>t.until>year&&(t.kind!=='defense'||status==='allied')&&(t.kind!=='commerce'||score>-35)&&(t.kind!=='nonaggression'||score>-25));
 const add=(kind:TreatyKind,duration:number)=>{if(!treaties.some(t=>t.kind===kind))treaties.push({kind,since:year,until:year+duration});};
 if(previous?.status==='war')add('truce',120);
 if(trade&&score>=20)add('commerce',160);
 if(score>=35)add('nonaggression',140);
 if(status==='allied')add('defense',180);
 return treaties;
}
