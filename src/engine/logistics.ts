import type { ResourceAccount,ResourceId,WorldTradeRoute } from '../types/world';
export interface TradingMarket {accounts:Record<ResourceId,ResourceAccount>;wealth:number;revenue:number;expense:number}
type Link={to:string;route:WorldTradeRoute};
type Path={city:string;links:Link[]};
const excess=(a:ResourceAccount,r:ResourceId)=>Math.max(0,a.stock-Math.ceil(a.demand*(r==='food'?1.12:1.25)));
const need=(a:ResourceAccount,r:ResourceId)=>Math.max(0,Math.ceil(a.demand*(r==='food'?1.08:1.15))-a.stock);

// Deliveries are settled atomically across an existing connected route graph.
// Each leg occupies capacity, transfers goods, and has a separate payment.
// Transit merchants receive one coin per unit from the final buyer.
export function clearTrade(markets:Map<string,TradingMarket>,routes:WorldTradeRoute[],resources:readonly ResourceId[],
 price:(r:ResourceId,stock:number,demand:number)=>number,canTrade:(a:string,b:string)=>boolean=()=>true){
 const graph=new Map<string,Link[]>(),remaining=new Map<string,number>();
 for(const route of routes){
  if(!markets.has(route.fromCityId)||!markets.has(route.toCityId))continue;
  remaining.set(route.id,route.capacity??0);route.shipments=[];
  for(const [from,to] of [[route.fromCityId,route.toCityId],[route.toCityId,route.fromCityId]]){
   const list=graph.get(from)??[];list.push({to,route});graph.set(from,list);
  }
 }
 for(const list of graph.values())list.sort((a,b)=>(a.route.distance??0)-(b.route.distance??0)||a.to.localeCompare(b.to));
 let delivery=0;
 for(const resource of resources){
  // Most deprived settlements are served first, independently of route ordering.
  const buyers=[...markets].sort((a,b)=>need(b[1].accounts[resource],resource)/Math.max(1,b[1].accounts[resource].demand)-need(a[1].accounts[resource],resource)/Math.max(1,a[1].accounts[resource].demand)||a[0].localeCompare(b[0]));
  for(const [destination,buyer] of buyers){
   let attempts=0;
   while(need(buyer.accounts[resource],resource)>0&&buyer.wealth>0&&attempts++<8){
    const queue:Path[]=[{city:destination,links:[]}],seen=new Set([destination]);
    let selected:Path|undefined,base=0,quantity=0;
    for(let head=0;head<queue.length;head++){
     const p=queue[head],seller=markets.get(p.city)!;
     if(p.links.length&&excess(seller.accounts[resource],resource)>0&&canTrade(p.city,destination)){
      const a=seller.accounts[resource],b=buyer.accounts[resource];
      const unit=Math.max(1,Math.round((price(resource,a.stock,a.demand)+price(resource,b.stock,b.demand))/2));
      const qty=Math.min(excess(a,resource),need(b,resource),Math.floor(buyer.wealth/(unit+p.links.length-1)),...p.links.map(l=>remaining.get(l.route.id)??0));
      if(qty>0){selected=p;base=unit;quantity=qty;break;}
     }
     if(p.links.length>=4)continue;
     for(const edge of graph.get(p.city)??[]){
      if(seen.has(edge.to)||!(remaining.get(edge.route.id)!>0))continue;
      seen.add(edge.to);queue.push({city:edge.to,links:[...p.links,{to:p.city,route:edge.route}]});
     }
    }
    if(!selected)break;
    let from=selected.city;
    const legs=[...selected.links].reverse(),id='delivery_'+delivery++;
    for(let i=0;i<legs.length;i++){
     const {to,route}=legs[i],a=markets.get(from)!,b=markets.get(to)!;
     const unitPrice=base+i,payment=quantity*unitPrice;
     a.accounts[resource].stock-=quantity;a.accounts[resource].exported+=quantity;
     b.accounts[resource].stock+=quantity;b.accounts[resource].imported+=quantity;
     a.wealth+=payment;a.revenue+=payment;b.wealth-=payment;b.expense+=payment;
     remaining.set(route.id,remaining.get(route.id)!-quantity);
     route.shipments!.push({resource,fromCityId:from,toCityId:to,quantity,unitPrice,deliveryId:id,originCityId:selected.city,destinationCityId:destination,leg:i+1,legs:legs.length});
     from=to;
    }
   }
  }
 }
}
