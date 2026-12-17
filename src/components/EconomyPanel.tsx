import React from 'react';
import type {SettlementEconomy,WorldTradeRoute,WorldCityPin} from '../types/world';
import {tr as t} from '../i18n';
import {LABOR_SECTORS,LABOR_NAMES} from '../engine/workforce';
import {RESOURCE_IDS,RESOURCE_NAMES} from '../engine/economy';
const fmt=(n:number)=>n.toLocaleString('ru-RU');
export function EconomyPanel({economy,routes,cityId,cities}:{economy?:SettlementEconomy;routes:WorldTradeRoute[];cityId:string;cities:WorldCityPin[]}){
  if(!economy?.resources)return <p className="text-sm text-[#6B5A42]">Для этого поселения нет рассчитанного исторического хозяйства.</p>;
  const shipments=routes.flatMap(r=>r.shipments??[]).filter(s=>s.fromCityId===cityId||s.toCityId===cityId);
  const transit=shipments.filter(s=>s.fromCityId===cityId&&s.originCityId&&s.originCityId!==cityId);
  const name=(id:string)=>cities.find(c=>c.id===id)?.name??id;
  return <div className="space-y-4">
    <div className="grid grid-cols-2 gap-2">
      <div><div className="text-xs text-[#6B5A42]">Специализация</div><strong>{economy.specialization}</strong></div>
      <div><div className="text-xs text-[#6B5A42]">Казна (монеты)</div><strong>{fmt(economy.wealth)}</strong></div>
      <div><div className="text-xs text-[#6B5A42]">Продажи / покупки</div><strong>+{fmt(economy.tradeRevenue??0)} / −{fmt(economy.tradeExpense??0)}</strong></div>
      <div><div className="text-xs text-[#6B5A42]">Нехватка пищи</div><strong className={economy.shortage>0?'text-red-800':'text-emerald-800'}>{Math.round(economy.shortage*100)}%</strong></div>
    </div>
    {economy.taxPaid!==undefined&&<div className="grid grid-cols-2 gap-2 text-sm border-y border-[#DFCEAA] py-2">
      <div><div className="text-xs text-[#6B5A42]">{t("Налоги в бюджет")}</div><strong>−{fmt(economy.taxPaid)} {t("м.")}</strong></div>
      <div><div className="text-xs text-[#6B5A42]">{t("Государственные выплаты")}</div><strong>+{fmt(economy.publicPayments??0)} {t("м.")}</strong></div>
      {!!economy.treasuryRelief&&<div><div className="text-xs text-[#6B5A42]">{t("Возврат государственной казны")}</div><strong>+{fmt(economy.treasuryRelief)} {t("м.")}</strong></div>}
    </div>}
    {economy.labor&&<section className="space-y-2"><div className="flex justify-between text-sm"><h3 className="font-semibold">{t("Рабочая сила")}</h3><strong>{fmt(economy.workforce??0)}</strong></div>
      {LABOR_SECTORS.map(id=><div key={id} className="text-xs"><div className="flex justify-between gap-2"><span>{t(LABOR_NAMES[id])}</span><strong>{fmt(economy.labor![id])}</strong></div><div className="h-1 mt-1 rounded bg-[#E4D5B7]"><div className="h-full rounded bg-[#854D0E]" style={{width:economy.labor![id]/Math.max(1,economy.workforce??1)*100+'%'}}/></div></div>)}
    </section>}
    {economy.storage&&<section className="space-y-2 border rounded-lg border-[#DCCB9E] p-3">
      <h3 className="font-semibold">{t("Складское хозяйство")}</h3>
      <div className="grid grid-cols-2 gap-2 text-sm">
        <div><span className="block text-xs text-[#6B5A42]">{t("Зернохранилища")}</span><strong>{economy.storage.granaries}</strong>{!!economy.storage.builtGranaries&&<span className="text-xs text-emerald-800"> +{economy.storage.builtGranaries}</span>}</div>
        <div><span className="block text-xs text-[#6B5A42]">{t("Товарные склады")}</span><strong>{economy.storage.warehouses}</strong>{!!economy.storage.builtWarehouses&&<span className="text-xs text-emerald-800"> +{economy.storage.builtWarehouses}</span>}</div>
      </div>
      <p className="text-xs text-[#6B5A42]">{t("Зернохранилища увеличивают запас пищи и сокращают порчу; товарные склады увеличивают вместимость остальных ресурсов.")}</p>
    </section>}
    <div className="space-y-2"><div><h3 className="font-semibold">Ресурсы</h3><p className="text-[11px] text-[#6B5A42]">Условные единицы за последний исторический шаг (20 лет).</p></div>
      {RESOURCE_IDS.map(id=>{const a=economy.resources![id],missing=a.demand-a.consumed;return <details key={id} className="rounded-lg border border-[#DCCB9E] bg-[#F5ECD7] p-2">
        <summary className="cursor-pointer text-sm font-medium"><span>{RESOURCE_NAMES[id]}</span><span className="float-right font-mono-tabular">{fmt(a.stock)}{a.capacity!==undefined?'/'+fmt(a.capacity):''} ед. · {a.price} м.</span></summary>
        <div className="grid grid-cols-2 gap-y-1 text-xs mt-2"><span>Начальный запас: {fmt(a.opening)}</span><span>Производство: {fmt(a.produced)}</span><span>Ввоз: +{fmt(a.imported)}</span><span>Вывоз: −{fmt(a.exported)}</span><span>Потреблено: {fmt(a.consumed)}/{fmt(a.demand)}</span><span>Для ремёсел: {fmt(a.input)}</span><span>Потери: {fmt(a.lost)}</span>{a.construction!==undefined&&<span>{t("Строительство")}: {fmt(a.construction)}</span>}{a.publicUse!==undefined&&<span>{t("Госзакупки")}: {fmt(a.publicUse)}</span>}{a.overflow!==undefined&&<span>{t("Переполнение")}: {fmt(a.overflow)}</span>}{a.spoilage!==undefined&&<span>{t("Порча")}: {fmt(a.spoilage)}</span>}<span className={missing?'text-red-800':'text-emerald-800'}>Дефицит: {fmt(missing)}</span></div>
      </details>})}
    </div>
    <div className="space-y-2"><h3 className="font-semibold">Поставки за период ({shipments.length})</h3>{transit.length>0&&<p className="text-xs text-[#6B5A42]">{t("Транзитные отправления")}: {transit.length}</p>}
      {shipments.map((s,i)=><div key={i} className="text-xs border-b border-[#DFCEAA] pb-2"><strong>{s.toCityId===cityId?'Ввоз':'Вывоз'} · {RESOURCE_NAMES[s.resource]}</strong><div>{name(s.fromCityId)} → {name(s.toCityId)}</div><div>{fmt(s.quantity)} ед. × {s.unitPrice} м.</div>{(s.legs??0)>1&&<div className="text-[#6B5A42]">{t("Транзит")} · {s.leg}/{s.legs} · {name(s.originCityId!)} → {name(s.destinationCityId!)}</div>}</div>)}
      {!shipments.length&&<p className="text-xs text-[#6B5A42]">Нет поставок за выбранный период.</p>}
    </div>
  </div>;
}
