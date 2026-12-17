import {tr as translate} from "../i18n";
import {RESOURCE_IDS,RESOURCE_NAMES} from '../engine/economy';
import React, {useState} from 'react';
import type {WorldMapData,WorldCityPin,WorldRegion} from '../types/world';
import {StateBudgetPanel} from './StateBudgetPanel';
import {TREATY_NAMES} from '../engine/treaties';
import {civicInstitution} from '../engine/civicInstitutions';
import {HeraldryEmblem} from './HeraldryEmblem';
import {ERAS,IDEOLOGIES,RELIGIONS} from '../data/doctrines';

export function StatesView({world,focusRegionId,onMap,onCity}:{world:WorldMapData;focusRegionId?:number;onMap:(id:number)=>void;onCity:(pin:WorldCityPin)=>void}){
  const [selected,setSelected]=useState<number|undefined>(focusRegionId);
  const [query,setQuery]=useState('');
  const [filter,setFilter]=useState<'all'|'state'|'city_state'|'war'>('all');
  const relations=world.relations??[];
  const members=(id:number)=>world.cities.filter(c=>c.regionId===id);
  const population=(id:number)=>members(id).reduce((sum,c)=>sum+(c.population??0),0);
  const states=world.regions.filter(r=>r.name.toLowerCase().includes(query.toLowerCase())&&(filter==='all'||r.polityType===filter||filter==='war'&&relations.some(rel=>rel.status==='war'&&[rel.fromRegionId,rel.toRegionId].includes(r.id))));
  const region=states.find(r=>r.id===selected)??states[0];
  const institution=region?civicInstitution(region.ideology):null;
  const capital=world.cities.find(c=>c.id===region?.capitalCityId);
  const links=relations.filter(r=>r.fromRegionId===region?.id||r.toRegionId===region?.id).sort((a,b)=>a.score-b.score);
  const name=(r:WorldRegion)=>r.polityType==='state'?'Государство':'Город-государство';
  const button='min-h-10 rounded-lg border border-[#CBB68B] px-3 py-2 text-sm hover:bg-[#EFE4CB]';
  return <section className="max-w-[1440px] mx-auto px-3 sm:px-6 py-4">
    <div className="flex flex-wrap items-center gap-3 mb-4">
      <h1 className="font-display text-2xl font-bold">Государства ({world.regions.length})</h1>
      <input aria-label="Поиск государства" placeholder="Поиск государства" value={query} onChange={e=>setQuery(e.target.value)} className="min-h-10 px-3 rounded-lg border border-[#CBB68B] bg-[#FAF6EC] text-sm"/>
      <select aria-label="Тип государства" value={filter} onChange={e=>setFilter(e.target.value as typeof filter)} className="min-h-10 px-3 rounded-lg border border-[#CBB68B] bg-[#FAF6EC] text-sm">
        <option value="all">{translate("Все")}</option><option value="state">{translate("Государства")}</option><option value="city_state">{translate("Полисы")}</option><option value="war">{translate("В состоянии войны")}</option>
      </select>
      <span className="text-sm text-[#6B5A42]">{relations.filter(r=>r.status==='war').length} конфликтов · {world.alliances.length} союзов</span>
    </div>
    <div className="grid lg:grid-cols-[minmax(270px,1fr)_2fr] gap-4 items-start">
      <div className="space-y-2 lg:max-h-[70vh] overflow-auto">
        {states.map(r=><button key={r.id} onClick={()=>setSelected(r.id)} aria-pressed={region?.id===r.id} className={`w-full text-left flex items-center gap-3 p-3 rounded-lg border bg-[#FAF6EC] ${region?.id===r.id?'border-[#854D0E]':'border-[#CBB68B]'}`}>
          <HeraldryEmblem spec={r.heraldry} variant="shield" size={36}/><span className="min-w-0"><span className="block font-semibold break-words">{translate(r.name)}</span><span className="block text-xs text-[#6B5A42]">{name(r)} · {members(r.id).length} посел. · {population(r.id).toLocaleString('ru-RU')} жит.</span></span><span className="ml-auto w-3 h-3 rounded-sm shrink-0" style={{background:r.color}}/>
        </button>)}
        {!states.length&&<p className="text-sm text-[#6B5A42]">{translate("Нет государств по выбранным условиям.")}</p>}
      </div>
      {region&&<article className="bg-[#FAF6EC] border border-[#CBB68B] rounded-xl p-4 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center gap-3">
          <HeraldryEmblem spec={region.heraldry} variant="shield" size={56}/><HeraldryEmblem spec={region.heraldry} variant="flag" size={58}/>
          <div className="min-w-0"><h2 className="font-display text-2xl font-bold break-words">{translate(region.name)}</h2><p className="text-sm text-[#6B5A42]">{name(region)}{region.foundedYear!==undefined?` · основано в ${region.foundedYear} г.`:''}</p></div>
          {<button className={button+' ml-auto'} onClick={()=>onMap(region.id)}>{translate("На карте")}</button>}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 border-y border-[#DFCEAA] py-3 text-sm">
          <div><div className="text-xs text-[#6B5A42]">{translate("Жители")}</div><strong>{population(region.id).toLocaleString('ru-RU')}</strong></div>
          <div><div className="text-xs text-[#6B5A42]">{translate("Столица")}</div><strong>{capital?.name??'—'}</strong></div>
          <div><div className="text-xs text-[#6B5A42]">{translate("Стабильность")}</div><strong>{region.stability!==undefined?`${Math.round(region.stability*100)}%`:'—'}</strong></div>
          <div><div className="text-xs text-[#6B5A42]">{translate("Эпоха")}</div>{ERAS.find(e=>e.id===region.eraId)?.name}</div>
          <div><div className="text-xs text-[#6B5A42]">{translate("Идеология")}</div>{IDEOLOGIES.find(e=>e.id===region.ideology)?.name}</div>
          <div><div className="text-xs text-[#6B5A42]">{translate("Религия")}</div>{RELIGIONS.find(e=>e.id===region.religion)?.name}</div>
        </div>
        {institution&&<section className="space-y-2"><h3 className="font-semibold">{translate("Институты власти")}</h3><p className="text-sm">{institution.name}</p><div className="grid sm:grid-cols-3 gap-3">{([['Местная автономия',institution.autonomy],['Открытость',institution.openness],['Мобилизация',institution.mobilization]] as const).map(([name,value])=><div key={name} className="text-xs"><div className="flex justify-between"><span>{translate(name)}</span><span>{Math.round(value*100)}%</span></div><div className="w-full h-1.5 mt-1 rounded bg-[#E4D5B7]"><div className="h-full rounded bg-[#854D0E]" style={{width:value*100+'%'}}/></div></div>)}</div></section>}
        {region.budget&&<StateBudgetPanel budget={region.budget} integration={region.integration}/>}
        <details className="border border-[#DCCB9E] rounded-lg p-3"><summary className="font-semibold cursor-pointer">{translate("Хозяйство страны")}</summary><p className="text-xs text-[#6B5A42] mt-2">{translate("Суммарные местные запасы и казна поселений, без государственного резерва.")}</p><div className="grid grid-cols-2 gap-2 mt-2 text-xs"><span>{translate("Казна поселений")}</span><strong>{members(region.id).reduce((sum,c)=>sum+(c.economy?.wealth??0),0).toLocaleString('ru-RU')} м.</strong>{RESOURCE_IDS.map(r=><React.Fragment key={r}><span>{RESOURCE_NAMES[r]}</span><span>{members(region.id).reduce((sum,c)=>sum+(c.economy?.resources?.[r].stock??0),0).toLocaleString('ru-RU')} ед.</span></React.Fragment>)}</div></details>
        <div><h3 className="font-semibold mb-2">{translate("Поселения")}</h3><div className="grid sm:grid-cols-2 gap-2">
          {members(region.id).sort((a,b)=>(b.population??0)-(a.population??0)).map(c=><button key={c.id} className={button+' text-left flex gap-2 items-center'} onClick={()=>onCity(c)}><HeraldryEmblem spec={c.heraldry} variant="shield" size={24}/><span>{translate(c.name)}{c.isCapital?' ★':''}<small className="block text-[#6B5A42]">{c.population?.toLocaleString('ru-RU')} жит.{c.integration&&' · '+translate("Интеграция")+' '+Math.round(c.integration.level*100)+'%'}</small></span></button>)}
        </div></div>
        <div><h3 className="font-semibold mb-2">{translate("Дипломатия")}</h3><div className="space-y-2">
          {links.map(r=>{const other=world.regions.find(s=>s.id===(r.fromRegionId===region.id?r.toRegionId:r.fromRegionId));return other&&<button key={other.id} onClick={()=>{setFilter('all');setQuery('');setSelected(other.id);}} className={button+' w-full text-left flex flex-wrap justify-between items-center gap-2'}><span>{translate(other.name)}</span><span className={r.status==='war'?'text-red-800':r.status==='allied'?'text-emerald-800':'text-[#6B5A42]'}>{r.status==='war'?'Война':r.status==='allied'?'Союз':'Нейтралитет'} · {r.score>0?'+':''}{r.score} · с {r.since} г.</span>{!!r.treaties?.length&&<div className="w-full flex flex-wrap gap-1.5">{r.treaties.map(t=><span key={t.kind} className="text-[11px] rounded border border-[#DCCB9E] bg-[#F5ECD7] px-2 py-1">{translate(TREATY_NAMES[t.kind])} · {t.since}–{t.until}</span>)}</div>}</button>})}
          {!links.length&&<p className="text-sm text-[#6B5A42]">{translate("Нет установленных дипломатических отношений.")}</p>}
        </div></div>
      </article>}
    </div>
  </section>;
}
