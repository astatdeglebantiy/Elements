import type {StateBudget,SettlementEconomy,WorldCityPin,ResourceId} from '../types/world';
import type {SettlementState} from './simulation';
import {civicInstitution} from './civicInstitutions';
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
export const initialBudget=():StateBudget=>({opening:0,taxes:0,administration:0,infrastructureSpending:0,militarySpending:0,closing:0,taxRate:0,infrastructure:0,readiness:0,serviceCoverage:0});

// Exact integer apportionment. The final units are assigned by the largest
// fractional remainder with deterministic index ordering.
export function apportion(total:number,weights:number[]):number[]{
  if(!weights.length)return [];
  const sum=weights.reduce((a,b)=>a+b,0),parts=weights.map(w=>total*(sum?w/sum:1/weights.length));
  const result=parts.map(Math.floor),remaining=total-result.reduce((a,b)=>a+b,0);
  const order=parts.map((v,i)=>({i,remainder:v-result[i]})).sort((a,b)=>b.remainder-a.remainder||a.i-b.i);
  for(let i=0;i<remaining;i++)result[order[i%order.length].i]++;
  return result;
}

// Taxes are actual transfers from local balances. Expenditure is paid back
// to local households/workshops as public procurement, not minted currency.
// All values are per historical turn, not annual real-world tax rates.
export function allocateBudget(previous:StateBudget,group:readonly SettlementState[],capital:WorldCityPin,atWar:boolean,stability:number){
  const institution=civicInstitution(capital.ideology);
  const population=group.reduce((n,s)=>n+s.population,0);
  const taxRate=clamp(.018+(1-institution.autonomy)*.020+(atWar?.020:0),.012,.065);
  const taxesByCity=group.map(s=>Math.min(s.economy.wealth,Math.round(s.economy.wealth*taxRate*(1-.65*s.economy.shortage))));
  const taxes=taxesByCity.reduce((a,b)=>a+b,0),available=previous.closing+taxes;
  const spend=Math.min(available,Math.round(available*(atWar?.88:.67+(1-stability)*.12)));
  const militaryShare=clamp(.12+institution.mobilization*.30+(atWar?.24:0),.12,.68);
  const [administration,infrastructureSpending,militarySpending]=apportion(spend,[.35+institution.autonomy*.18,Math.max(.1,1-militaryShare-.35),militaryShare]);
  const adminTarget=Math.max(1,population*.016),militaryTarget=Math.max(1,population*.025);
  const admin=apportion(administration,group.map(s=>s.population));
  const works=apportion(infrastructureSpending,group.map(s=>s.population*(1+s.economy.shortage)*(.7+(s.pin.id===capital.id?0:.3))));
  const defense=apportion(militarySpending,group.map(s=>s.population*(s.pin.id===capital.id?1.5:1)));
  const economies=new Map<string,SettlementEconomy>();
  const publicResources:Partial<Record<ResourceId,number>>={};
  let procurementCost=0,materialsTarget=0,worksCost=0,worksTarget=0,defenseCost=0,defenseTarget=0;
  group.forEach((s,i)=>{
    const publicPayments=admin[i]+works[i]+defense[i],taxPaid=taxesByCity[i];
    const resources=s.economy.resources?Object.fromEntries(Object.entries(s.economy.resources).map(([r,a])=>[r,{...a}])) as NonNullable<SettlementEconomy['resources']>:undefined;
    // A portion of each budget category buys actual goods locally. Remaining
    // payments represent labor and services, including unfilled material orders.
    const buy=(payment:number,goods:ResourceId[])=>{
      const target=Math.floor(payment*.65);materialsTarget+=target;
      let cost=0;
      if(resources)for(const r of goods){
        const a=resources[r],share=Math.floor(target/goods.length),qty=Math.min(a.stock,Math.floor(share/Math.max(1,a.price)));
        if(!qty)continue;
        a.stock-=qty;a.publicUse=(a.publicUse??0)+qty;cost+=qty*a.price;
        publicResources[r]=(publicResources[r]??0)+qty;
      }
      procurementCost+=cost;return {cost,target};
    };
    buy(admin[i],['cloth','tools']);
    const work=buy(works[i],['timber','stone','tools']);worksCost+=work.cost;worksTarget+=work.target;
    const military=buy(defense[i],['food','metal','cloth']);defenseCost+=military.cost;defenseTarget+=military.target;
    economies.set(s.pin.id,{...s.economy,resources,wealth:s.economy.wealth-taxPaid+publicPayments,taxPaid,publicPayments});
  });
  const supplyCoverage=materialsTarget?procurementCost/materialsTarget:0;
  const worksCoverage=worksTarget?worksCost/worksTarget:0,defenseCoverage=defenseTarget?defenseCost/defenseTarget:0;
  const serviceCoverage=clamp(administration/adminTarget*(.7+.3*supplyCoverage),0,1);
  const infrastructure=clamp(previous.infrastructure*.975+Math.min(.035,infrastructureSpending/Math.max(1,population)*.9)*(.35+.65*worksCoverage),0,1);
  const readiness=clamp(previous.readiness*.72+Math.min(.28,militarySpending/militaryTarget*.28)*(.4+.6*defenseCoverage),0,1);
  const budget:StateBudget={opening:previous.closing,taxes,administration,infrastructureSpending,militarySpending,
    closing:available-spend,taxRate,infrastructure,readiness,serviceCoverage,procurementCost,publicResources,supplyCoverage};
  return {budget,economies};
}
