import type {ResourceId,ResourceAccount,SettlementEconomy,WorldCell,WorldTradeRoute} from '../types/world';
import type {SettlementState} from './simulation';
import {allocateWorkforce} from './workforce';
export const RESOURCE_IDS:ResourceId[]=['food','timber','stone','ore','metal','cloth','tools'];
export const RESOURCE_NAMES:Record<ResourceId,string>={food:'Продовольствие',timber:'Древесина',stone:'Камень',ore:'Руда',metal:'Металл',cloth:'Ткани',tools:'Инструменты'};
const BASE_PRICE:Record<ResourceId,number>={food:1,timber:2,stone:2,ore:4,metal:7,cloth:5,tools:10};
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(n,b));
const round=(n:number)=>Math.max(0,Math.round(n));
const unitPrice=(r:ResourceId,stock:number,demand:number)=>Math.max(1,Math.round(BASE_PRICE[r]*clamp((demand+1)/(stock+.33*demand+1),.55,3)));
type Market={accounts:Record<ResourceId,ResourceAccount>;wealth:number;opening:number;revenue:number;expense:number;specialization:string;workforce:number;labor:NonNullable<SettlementEconomy['labor']>};
export function runEconomy(states:SettlementState[],routes:WorldTradeRoute[],ecology:Map<string,WorldCell|undefined>,year:number){
  const markets=new Map<string,Market>();
  for(const s of states){
    const pop=s.population,t=s.technology,cell=ecology.get(s.pin.id),e=cell?.elevation??.45,m=cell?.moisture??.5,biome=cell?.biome??'temperate_grassland';
    const forest=/forest|taiga/.test(biome),dry=/desert|steppe|savanna/.test(biome),cold=/ice_|alpine|cold_desert/.test(biome);
    const {workforce,labor,multiplier}=allocateWorkforce(s,cell);
    const productivity=1+t*.10+Math.min(.15,(s.economy.resources?.tools.stock??0)/Math.max(1,pop)*.5);
    const fertility=clamp(.83+m*.83-e*.24-(dry?.18:0)-(cold?.20:0),.42,1.45);
    const season=1+Math.sin(year*.039+s.pin.seed%997)*.105;
    const mineral=clamp((e-.35)*2+.13,.07,.8);
    const yields:Record<ResourceId,number>={food:pop*fertility*productivity*season*multiplier('farming'),timber:pop*(forest?.36:.045+m*.09)*productivity*multiplier('forestry'),stone:pop*(.06+e*.19)*productivity*multiplier('mining'),ore:pop*mineral*.32*productivity*multiplier('mining'),metal:0,cloth:pop*(dry?.09:.16)*productivity*multiplier('crafts'),tools:0};
    const demand:Record<ResourceId,number>={food:pop,timber:pop*.14,stone:pop*.095,ore:pop*.025,metal:pop*.045,cloth:pop*.12,tools:pop*.045};
    const accounts=Object.fromEntries(RESOURCE_IDS.map(r=>{
      const opening=s.economy.resources?.[r].stock??(r==='food'?round(pop*.15):0);
      const produced=round(yields[r]),needed=round(demand[r]);
      return [r,{opening,produced,demand:needed,consumed:0,input:0,imported:0,exported:0,lost:0,stock:opening+produced,price:0}];
    })) as Market['accounts'];
    // Smelting and toolmaking consume physical inputs. Imported raw materials
    // remain available next period; no resource can be spent twice.
    const make=(out:ResourceId,cap:number,inputs:[ResourceId,number][])=>{
      const qty=Math.max(0,Math.floor(Math.min(cap,...inputs.map(([r,n])=>accounts[r].stock/n))));
      for(const [r,n] of inputs){accounts[r].stock-=qty*n;accounts[r].input+=qty*n;}
      accounts[out].produced+=qty;accounts[out].stock+=qty;
    };
    make('metal',pop*(.035+t*.024)*multiplier('crafts'),[['ore',2],['timber',1]]);
    make('tools',pop*(.015+t*.018)*multiplier('crafts'),[['metal',1],['timber',1]]);
    const specialization=RESOURCE_IDS.reduce((a,b)=>accounts[b].produced/Math.max(1,accounts[b].demand)>accounts[a].produced/Math.max(1,accounts[a].demand)?b:a,'food');
    const wealth=s.economy.treasuryOpening===undefined?round(pop*4):s.economy.wealth;
    markets.set(s.pin.id,{accounts,wealth,opening:wealth,revenue:0,expense:0,specialization:RESOURCE_NAMES[specialization],workforce,labor});
  }
  // Scarcity drives prices and directional trade. Food needs come first; the
  // route capacity is shared by all goods. Currency and goods are transferred.
  for(const route of routes){
    const a=markets.get(route.fromCityId)!,b=markets.get(route.toCityId)!;
    let capacity=route.capacity??0;
    for(const resource of RESOURCE_IDS){
      const aa=a.accounts[resource],bb=b.accounts[resource];
      const excess=(x:ResourceAccount)=>x.stock-Math.ceil(x.demand*(resource==='food'?1.12:1.25));
      const need=(x:ResourceAccount)=>Math.max(0,Math.ceil(x.demand*(resource==='food'?1.08:1.15))-x.stock);
      const forward=excess(aa)>0&&need(bb)>0;
      const reverse=excess(bb)>0&&need(aa)>0;
      if(!forward&&!reverse)continue;
      const [seller,buyer,from,to,src,dst]=forward?[a,b,aa,bb,route.fromCityId,route.toCityId] as const:[b,a,bb,aa,route.toCityId,route.fromCityId] as const;
      const price=Math.max(1,Math.round((unitPrice(resource,from.stock,from.demand)+unitPrice(resource,to.stock,to.demand))/2));
      const quantity=Math.min(capacity,excess(from),need(to),Math.floor(buyer.wealth/price));
      if(quantity<=0)continue;
      const payment=quantity*price;
      from.stock-=quantity;from.exported+=quantity;to.stock+=quantity;to.imported+=quantity;
      seller.wealth+=payment;seller.revenue+=payment;buyer.wealth-=payment;buyer.expense+=payment;
      route.shipments!.push({resource,fromCityId:src,toCityId:dst,quantity,unitPrice:price});
      capacity-=quantity;
    }
    route.goods=route.shipments?.length?[...new Set(route.shipments.map(s=>RESOURCE_NAMES[s.resource]))].join(', '):'Нет поставок';
  }
  const economies=new Map<string,SettlementEconomy>();
  for(const s of states){
    const m=markets.get(s.pin.id)!;
    for(const r of RESOURCE_IDS){
      const a=m.accounts[r];a.price=unitPrice(r,a.stock,a.demand);
      a.consumed=Math.min(a.demand,a.stock);a.stock-=a.consumed;
      // Finite storage, food spoilage and resource decay.
      const granaries=s.pin.traditions.includes('seed_banks')||s.pin.traditions.includes('winter_stores');
      a.lost=Math.min(a.stock,round(a.stock*(r==='food'?(granaries?.16:.28):.025))+Math.max(0,a.stock-Math.max(1,a.demand)*(r==='food'?(granaries?3:2):5)));
      a.stock-=a.lost;
    }
    const food=m.accounts.food;
    economies.set(s.pin.id,{food:food.produced,ore:m.accounts.ore.produced,knowledge:round(s.technology*s.population/20),wealth:m.wealth,shortage:food.demand?(food.demand-food.consumed)/food.demand:0,
      resources:m.accounts,specialization:m.specialization,labor:m.labor,workforce:m.workforce,treasuryOpening:m.opening,tradeRevenue:m.revenue,tradeExpense:m.expense});
  }
  return economies;
}
