import React from 'react';
import type {StateBudget} from '../types/world';
import {RESOURCE_IDS,RESOURCE_NAMES} from '../engine/economy';
import {tr as t} from '../i18n';
const fmt=(n:number)=>n.toLocaleString();
export function StateBudgetPanel({budget,integration}:{budget:StateBudget;integration?:number}){
  const spent=budget.administration+budget.infrastructureSpending+budget.militarySpending;
  const expenses=[{label:'Управление и услуги',n:budget.administration,color:'#9C7944'},{label:'Инфраструктура',n:budget.infrastructureSpending,color:'#52765A'},{label:'Оборона',n:budget.militarySpending,color:'#964E3D'}];
  const metrics=[{label:'Общественные услуги',value:budget.serviceCoverage},{label:'Инфраструктура',value:budget.infrastructure},{label:'Военная готовность',value:budget.readiness},{label:'Интеграция поселений',value:integration??0}];
  return <section className="space-y-3 rounded-lg bg-[#F5ECD7] border border-[#DECBA1] p-3 sm:p-4">
    <h3 className="font-semibold">{t('Государственный бюджет')}</h3>
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
      {[['Начальный резерв',budget.opening],['Налоговые поступления',budget.taxes],['Государственная казна',budget.closing]].map(([label,n])=><div key={label}><div className="text-xs text-[#6B5A42]">{t(String(label))}</div><strong className="font-mono-tabular">{fmt(Number(n))} {t('м.')}</strong></div>)}
    </div>
    <div className="flex flex-wrap justify-between gap-2 text-xs"><span>{t('Расходы за период')}: <strong>{fmt(spent)} {t('м.')}</strong></span><span>{t('Базовая ставка налога')}: <strong>{(budget.taxRate*100).toFixed(1)}%</strong></span></div>
    {spent>0&&<div className="flex h-2 rounded overflow-hidden bg-[#E4D5B7]" aria-label={t('Распределение расходов')}>{expenses.map(e=><div key={e.label} style={{width:e.n/spent*100+'%',background:e.color}}/>)}</div>}
    <div className="space-y-1 text-xs">{expenses.map(e=><div key={e.label} className="flex items-center justify-between gap-3"><span className="flex items-center gap-2"><span className="w-2 h-2 rounded-sm" style={{background:e.color}}/>{t(e.label)}</span><strong>{fmt(e.n)} {t('м.')}</strong></div>)}</div>
    <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#DFCEAA]">{metrics.map(m=><div key={m.label} className="text-xs"><div className="flex justify-between gap-2"><span>{t(m.label)}</span><strong>{Math.round(m.value*100)}%</strong></div><div className="h-1.5 mt-1 rounded bg-[#E4D5B7]"><div className="h-full rounded bg-[#854D0E]" style={{width:m.value*100+'%'}}/></div></div>)}</div>
    {budget.procurementCost!==undefined&&<details className="border-t border-[#DFCEAA] pt-2 text-xs"><summary className="cursor-pointer font-semibold">{t("Государственные закупки")} · {fmt(budget.procurementCost)} {t("м.")}</summary>
      <p className="text-[#6B5A42] py-1">{t("Обеспеченность заказов")}: {Math.round((budget.supplyCoverage??0)*100)}%</p>
      {RESOURCE_IDS.filter(r=>budget.publicResources?.[r]).map(r=><div key={r} className="flex justify-between gap-2"><span>{t(RESOURCE_NAMES[r])}</span><strong>{fmt(budget.publicResources![r]!)} {t("ед.")}</strong></div>)}
    </details>}
    <p className="text-[11px] text-[#6B5A42]">{t('За исторический шаг (20 лет). Налоги поступают из местных казначейств; расходы возвращаются в хозяйство как оплата государственных работ.')}</p>
  </section>;
}
