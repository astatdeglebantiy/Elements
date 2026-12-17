import React, { useRef, useState } from 'react';
import { Download, Upload, Shuffle } from 'lucide-react';
import type { WorldMapData, WorldCityPin } from '../types/world';
import type { WorldProject } from '../engine/worldProject';
import { readProject } from '../engine/worldProject';
import type { WorldSettings } from '../engine/worldGenerator';
import { FINAL_YEAR, STEP_YEARS } from '../engine/simulation';
import { BIOMES } from '../data/elementals';
import { ERAS, POLITY_LABELS } from '../data/doctrines';
import { HeraldryEmblem } from './HeraldryEmblem';

const btn='min-h-10 px-3 border border-[#CBB68B] rounded-lg hover:bg-[#EFE4CB] text-sm';
const field='min-h-10 px-2 bg-[#FAF6EC] border border-[#CBB68B] rounded-lg text-sm';
export function WorldControls({project,world,year,onYear,onGenerate,onImport}:{project:WorldProject;world:WorldMapData;year:number;onYear:(n:number)=>void;onGenerate:(seed:number,settings:WorldSettings)=>void;onImport:(p:WorldProject)=>void}){
  const [settings,setSettings]=useState(project.settings);
  const [seed,setSeed]=useState(String(project.seed));
  const [error,setError]=useState('');
  const file=useRef<HTMLInputElement>(null);
  function generate(random=false){
    const n=random?Math.floor(Math.random()*2147483647):Number(seed);
    if(!Number.isSafeInteger(n)||n<0||n>2147483647){setError('Seed: целое число от 0 до 2147483647.');return;}
    setError('');onGenerate(n,settings);
  }
  function download(){
    const url=URL.createObjectURL(new Blob([JSON.stringify(project,null,2)],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download=`elements-${project.seed}.json`;a.click();URL.revokeObjectURL(url);
  }
  return <section className="max-w-[1440px] mx-auto p-3 sm:px-6 space-y-2">
    <div className="flex flex-wrap gap-2 items-center">
      <label className="text-xs flex items-center gap-2">Seed <input type="number" min="0" max="2147483647" value={seed} onChange={e=>setSeed(e.target.value)} className={field+' w-36'}/></label>
      <label className="text-xs flex items-center gap-2">Размер <select className={field} value={settings.size} onChange={e=>setSettings(s=>({...s,size:Number(e.target.value) as WorldSettings['size']}))}><option value={1}>1×</option><option value={2}>2× (обычный)</option><option value={4}>4×</option></select></label>
      <label className="text-xs flex items-center gap-2">Суша <select className={field} value={settings.landform} onChange={e=>setSettings(s=>({...s,landform:e.target.value as WorldSettings['landform']}))}><option value="terra">Терра</option><option value="pangaea">Пангея</option><option value="archipelago">Архипелаги</option><option value="remote">Отдалённые земли</option></select></label>
      <button className={btn} onClick={()=>generate()}>Создать</button>
      <button className={btn+' inline-flex items-center gap-1'} onClick={()=>generate(true)}><Shuffle size={15}/>Случайный</button>
      <button className={btn+' inline-flex items-center gap-1'} onClick={download}><Download size={15}/>Проект</button>
      <button className={btn+' inline-flex items-center gap-1'} onClick={()=>file.current?.click()}><Upload size={15}/>Открыть</button>
      <input ref={file} type="file" accept=".json,application/json" hidden onChange={async e=>{try{const f=e.target.files?.[0];if(f){if(f.size>2_000_000)throw new Error('Файл слишком большой.');onImport(readProject(await f.text()));setError('');}}catch(err){setError(String(err));}finally{e.target.value='';}}}/>
    </div>
    {error&&<p role="alert" className="text-sm text-red-700">{error}</p>}
    <div className="flex flex-wrap items-center gap-3 bg-[#FAF6EC] border border-[#CBB68B] rounded-lg px-3 py-2">
      <label htmlFor="world-year" className="text-sm font-semibold">Год {year}</label>
      <input id="world-year" aria-label="Исторический год" type="range" min={0} max={FINAL_YEAR} step={STEP_YEARS} value={year} onChange={e=>onYear(Number(e.target.value))} className="min-w-28 flex-1 accent-[#854D0E]"/>
      <button className={btn} onClick={()=>onYear(FINAL_YEAR)}>Современность</button>
      <span className="text-xs">{world.regions.length} государств · {world.cities.length} поселений · {world.cities.reduce((sum,c)=>sum+(c.population??0),0).toLocaleString('ru-RU')} жителей</span>
    </div>
  </section>;
}

export function SettlementList({world,onOpen,onRandom,sandbox,sandboxEnabled,onToggleSandbox,onDelete}:{world:WorldMapData;onOpen:(p:WorldCityPin)=>void;onRandom:()=>void;sandbox:boolean;sandboxEnabled:boolean;onToggleSandbox:()=>void;onDelete:(id:string)=>void}){
  const [query,setQuery]=useState('');
  const cities=world.cities.filter(c=>c.name.toLowerCase().includes(query.toLowerCase()));
  return <section className="max-w-[1440px] mx-auto px-3 sm:px-6 py-4 space-y-4">
    <div className="flex flex-wrap gap-3 items-center"><h1 className="font-display text-2xl font-bold">Поселения ({world.cities.length})</h1><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Поиск поселения" className={field}/><label className="inline-flex items-center gap-2 text-sm"><input type="checkbox" role="switch" checked={sandboxEnabled} onChange={onToggleSandbox}/>Песочница</label><button className={btn} onClick={onRandom}>{sandbox?'Создать случайное поселение':'Случайное поселение'}</button></div>
    <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">{cities.map(c=><article key={c.id} className="rounded-xl border border-[#CBB68B] bg-[#FAF6EC] p-3 min-w-0">
      <button onClick={()=>onOpen(c)} className="text-left w-full"><div className="flex items-center gap-3 mb-2"><HeraldryEmblem spec={c.heraldry} variant="shield" size={34}/><HeraldryEmblem spec={c.heraldry} variant="flag" size={42}/><span className="font-display font-bold text-lg break-words">{c.name}</span></div><div className="text-xs">{POLITY_LABELS[c.polityType].name} · {c.regionName??'Независимое поселение'} · {c.continentName}</div><div className="text-sm mt-2">{ERAS.find(e=>e.id===c.eraId)?.name} · {BIOMES[c.biome]?.name}</div><div className="text-sm mt-1">{c.population?.toLocaleString('ru-RU')??'—'} жителей · основано {c.foundedYear} г.</div></button>
      {c.economy&&<div className="grid grid-cols-2 text-xs mt-2 gap-1"><span>Специализация: {c.economy.specialization??"—"}</span><span>Запас пищи: {c.economy.resources?.food.stock??c.economy.food}</span><span>Знания: {c.economy.knowledge}</span><span>Казна: {c.economy.wealth}</span><span>Дефицит: {Math.round(c.economy.shortage*100)}%</span></div>}
      {sandbox&&<button className={btn+' mt-3 text-red-800'} onClick={()=>onDelete(c.id)}>Удалить</button>}
    </article>)}</div>
    {!cities.length&&<p>В этом году поселений пока нет.</p>}
  </section>;
}
