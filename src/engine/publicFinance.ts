import type {StateBudget,SettlementEconomy,WorldCityPin} from '../types/world';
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
  const serviceCoverage=clamp(administration/adminTarget,0,1);
  const infrastructure=clamp(previous.infrastructure*.975+Math.min(.035,infrastructureSpending/Math.max(1,population)*.9),0,1);
  const readiness=clamp(previous.readiness*.72+Math.min(.28,militarySpending/militaryTarget*.28),0,1);
  const admin=apportion(administration,group.map(s=>s.population));
  const works=apportion(infrastructureSpending,group.map(s=>s.population*(1+s.economy.shortage)*(.7+(s.pin.id===capital.id?0:.3))));
  const defense=apportion(militarySpending,group.map(s=>s.population*(s.pin.id===capital.id?1.5:1)));
  const budget:StateBudget={opening:previous.closing,taxes,administration,infrastructureSpending,militarySpending,
    closing:available-spend,taxRate,infrastructure,readiness,serviceCoverage};
  const economies=new Map<string,SettlementEconomy>();
  group.forEach((s,i)=>{
    const publicPayments=admin[i]+works[i]+defense[i],taxPaid=taxesByCity[i];
    economies.set(s.pin.id,{...s.economy,wealth:s.economy.wealth-taxPaid+publicPayments,taxPaid,publicPayments});
  });
  return {budget,economies};
}
