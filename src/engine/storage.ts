import type { ResourceAccount,ResourceId,StoragePlan } from '../types/world';
import type {SettlementState} from './simulation';
export const GRANARY_CAPACITY=2500;
export const WAREHOUSE_CAPACITY=3500;
const NONFOOD=['timber','stone','ore','metal','cloth','tools'] as const;
const weights=[.25,.22,.18,.13,.13,.09];
const limits=(s:SettlementState)=>Math.min(24,Math.max(1,Math.ceil(s.population/2400)));
function materialCost(accounts:Record<ResourceId,ResourceAccount>,inputs:[ResourceId,number][]){
 if(!inputs.every(([r,n])=>accounts[r].stock>=n))return false;
 for(const [r,n] of inputs){accounts[r].stock-=n;accounts[r].construction=(accounts[r].construction??0)+n;}
 return true;
}
// Private household storage exists independently of public facilities.
// Facilities persist across historical steps and require physical construction.
export function manageStorage(s:SettlementState,accounts:Record<ResourceId,ResourceAccount>):StoragePlan{
 const prev=s.economy.storage??{granaries:0,warehouses:0};
 const plan:StoragePlan={granaries:prev.granaries,warehouses:prev.warehouses,builtGranaries:0,builtWarehouses:0};
 const traditional=s.pin.traditions.includes('seed_banks')||s.pin.traditions.includes('winter_stores');
 const available=limits(s);
 const needGranary=accounts.food.stock>Math.max(accounts.food.demand*.35,s.population*.6+plan.granaries*GRANARY_CAPACITY*.55)||traditional&&plan.granaries===0;
 if(needGranary&&plan.granaries<available&&materialCost(accounts,[['timber',55],['stone',35],['tools',3]])){plan.granaries++;plan.builtGranaries++;}
 const nonfood=NONFOOD.reduce((n,r)=>n+accounts[r].stock,0);
 if(nonfood>s.population*.25+plan.warehouses*WAREHOUSE_CAPACITY*.55&&plan.warehouses<available&&materialCost(accounts,[['timber',70],['stone',50],['tools',4]])){plan.warehouses++;plan.builtWarehouses++;}
 for(const [index,r] of (['food',...NONFOOD] as ResourceId[]).entries()){
  const a=accounts[r];
  const capacity=Math.max(1,Math.round(r==='food'?a.demand*.75+plan.granaries*GRANARY_CAPACITY:a.demand*1.5+plan.warehouses*WAREHOUSE_CAPACITY*weights[index-1]));
  const rate=r==='food'?Math.max(.07,.28-(traditional?.07:0)-Math.min(.13,plan.granaries*.035)):.025;
  a.capacity=capacity;
  a.overflow=Math.max(0,a.stock-capacity);
  a.spoilage=Math.min(a.stock-a.overflow,Math.round((a.stock-a.overflow)*rate));
  a.lost=a.overflow+a.spoilage;a.stock-=a.lost;
 }
 return plan;
}
