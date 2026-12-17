import React from 'react';
import type {SettlementEconomy,WorldTradeRoute,WorldCityPin} from '../types/world';
import {RESOURCE_IDS,RESOURCE_NAMES} from '../engine/economy';
const fmt=(n:number)=>n.toLocaleString('ru-RU');
export function EconomyPanel({economy,routes,cityId,cities}:{economy?:SettlementEconomy;routes:WorldTradeRoute[];cityId:string;cities:WorldCityPin[]}){
  if(!economy?.resources)return <p className="text-sm text-[#6B5A42]">Для этого поселения нет рассчитанного исторического хозяйства.</p>;
  const shipments=routes.flatMap(r=>r.shipments??[]).filter(s=>s.fromCityId===cityId||s.toCityId===cityId);
  const name=(id:string)=>cities.find(c=>c.id===id)?.name??id;
  return <div className="space-y-4">
    <div className="grid grid-cols-2 gap-2">
      <div><div className="text-xs text-[#6B5A42]">Специализация</div><strong>{economy.specialization}</strong></div>
      <div><div className="text-xs text-[#6B5A42]">Казна (монеты)</div><strong>{fmt(economy.wealth)}</strong></div>
      <div><div className="text-xs text-[#6B5A42]">Продажи / покупки</div><strong>+{fmt(economy.tradeRevenue??0)} / −{fmt(economy.tradeExpense??0)}</strong></div>
      <div><div className="text-xs text-[#6B5A42]">Нехватка пищи</div><strong className={economy.shortage>0?'text-red-800':'text-emerald-800'}>{Math.round(economy.shortage*100)}%</strong></div>
    </div>
    <div className="space-y-2"><div><h3 className="font-semibold">Ресурсы</h3><p className="text-[11px] text-[#6B5A42]">Условные единицы за последний исторический шаг (20 лет).</p></div>
      {RESOURCE_IDS.map(id=>{const a=economy.resources![id],missing=a.demand-a.consumed;return <details key={id} className="rounded-lg border border-[#DCCB9E] bg-[#F5ECD7] p-2">
        <summary className="cursor-pointer text-sm font-medium"><span>{RESOURCE_NAMES[id]}</span><span className="float-right font-mono-tabular">{fmt(a.stock)} ед. · {a.price} м.</span></summary>
        <div className="grid grid-cols-2 gap-y-1 text-xs mt-2"><span>Начальный запас: {fmt(a.opening)}</span><span>Производство: {fmt(a.produced)}</span><span>Ввоз: +{fmt(a.imported)}</span><span>Вывоз: −{fmt(a.exported)}</span><span>Потреблено: {fmt(a.consumed)}/{fmt(a.demand)}</span><span>Для ремёсел: {fmt(a.input)}</span><span>Потери: {fmt(a.lost)}</span><span className={missing?'text-red-800':'text-emerald-800'}>Дефицит: {fmt(missing)}</span></div>
      </details>})}
    </div>
    <div className="space-y-2"><h3 className="font-semibold">Поставки за период ({shipments.length})</h3>
      {shipments.map((s,i)=><div key={i} className="text-xs border-b border-[#DFCEAA] pb-2"><strong>{s.toCityId===cityId?'Ввоз':'Вывоз'} · {RESOURCE_NAMES[s.resource]}</strong><div>{name(s.fromCityId)} → {name(s.toCityId)}</div><div>{fmt(s.quantity)} ед. × {s.unitPrice} м.</div></div>)}
      {!shipments.length&&<p className="text-xs text-[#6B5A42]">Нет поставок за выбранный период.</p>}
    </div>
  </div>;
}
