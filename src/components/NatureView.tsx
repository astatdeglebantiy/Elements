import React,{useMemo,useState} from 'react';
import {MapPin,Search} from 'lucide-react';
import type {WorldMapData} from '../types/world';
import {naturalFeatures,type NaturalFeature} from '../engine/cartography';
import {BIOMES} from '../data/elementals';
import {mapName,tr} from '../i18n';
export function NatureView({world,onMap}:{world:WorldMapData;onMap:(id:string)=>void}){
 const features=useMemo(()=>naturalFeatures(world),[world]),[query,setQuery]=useState(''),[kind,setKind]=useState('all'),[selected,setSelected]=useState<string>();
 const filtered=features.filter(f=>(kind==='all'||f.kind===kind)&&[f.name,mapName(f.name),f.kind,BIOMES[f.biome]?.name].some(t=>t?.toLowerCase().includes(query.toLowerCase())));
 const feature=filtered.find(f=>f.id===selected)??filtered[0];
 return <section className="max-w-[1440px] mx-auto px-3 sm:px-6 py-4 space-y-4">
  <div className="flex flex-wrap items-center gap-3"><h1 className="font-display text-2xl font-bold">{tr('Природные объекты')} ({features.length})</h1>
   <label className="flex items-center gap-2 bg-[#FAF6EC] border border-[#CBB68B] rounded-lg px-3"><Search size={15}/><input className="py-2 min-w-0 bg-transparent outline-none text-sm" placeholder={tr('Поиск природных объектов')} value={query} onChange={e=>setQuery(e.target.value)}/></label>
   <select className="border border-[#CBB68B] bg-[#FAF6EC] rounded-lg p-2 text-sm" value={kind} onChange={e=>setKind(e.target.value)}><option value="all">{tr('Все')}</option>{[...new Set(features.map(f=>f.kind))].map(k=><option key={k}>{tr(k)}</option>)}</select>
  </div>
  <div className="grid lg:grid-cols-[minmax(260px,1fr)_2fr] gap-4 items-start">
   <div className="grid gap-2 lg:max-h-[70vh] overflow-y-auto atelier-scroll">{filtered.map(f=><button type="button" key={f.id} onClick={()=>setSelected(f.id)} aria-pressed={f.id===feature?.id} className={`text-left p-3 rounded-lg border bg-[#FAF6EC] ${f.id===feature?.id?'border-[#854D0E]':'border-[#CBB68B]'}`}><span className="font-semibold">{mapName(f.name)}</span><small className="block text-[#6B5A42]">{tr(BIOMES[f.biome]?.name)}</small></button>)}{!filtered.length&&<p className="text-sm text-[#6B5A42]">{tr('Нет подходящих объектов')}</p>}</div>
   {feature&&<article className="rounded-xl border border-[#CBB68B] bg-[#FAF6EC] p-4 sm:p-6 space-y-4"><div className="flex flex-wrap justify-between gap-3"><div><p className="text-xs text-[#6B5A42]">{tr(feature.kind)}</p><h2 className="font-display text-2xl font-bold">{mapName(feature.name)}</h2></div><button type="button" className="min-h-10 px-3 rounded-lg border border-[#CBB68B] hover:bg-[#EFE4CB] flex items-center gap-2 text-sm" onClick={()=>onMap(feature.id)}><MapPin size={16}/>{tr('На карте')}</button></div><p className="text-sm leading-relaxed">{feature.description}</p><div className="flex items-center gap-2 text-sm"><span className="w-3 h-3 rounded-sm" style={{background:BIOMES[feature.biome]?.color}}/>{tr(BIOMES[feature.biome]?.name)}</div></article>}
  </div>
 </section>;
}
