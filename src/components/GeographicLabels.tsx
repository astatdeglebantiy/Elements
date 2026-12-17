import React,{useId,useMemo} from 'react';
import {areaLabelPath,type NaturalFeature} from '../engine/cartography';
import type {Point2D} from '../types/city';
import type {WorldMapData,WorldContinent} from '../types/world';
import {mapName} from '../i18n';
export interface GeographicLabel {id:string;name:string;kind:'continent'|'nature'|'river';path:Point2D[];feature?:NaturalFeature;continent?:WorldContinent}
export function geographicLabels(world:WorldMapData,nature:NaturalFeature[]):GeographicLabel[]{
 return [...world.continents.filter(c=>c.kind!=='island').map(continent=>({id:continent.id,name:continent.name,kind:'continent' as const,path:areaLabelPath(world,world.cells.filter(c=>c.isLand&&c.continentId===continent.id).map(c=>c.id)),continent})),
 ...nature.map(feature=>({id:feature.id,name:feature.name,kind:feature.path?'river' as const:'nature' as const,path:feature.path??areaLabelPath(world,feature.cellIds??[]),feature}))];
}
export function GeographicLabels({labels,project,scale,showNature,selectedId,onFeature,onContinent}:{labels:GeographicLabel[];project:(p:Point2D)=>Point2D|null;scale:number;showNature:boolean;selectedId?:string;onFeature:(n:NaturalFeature)=>void;onContinent:(c:WorldContinent)=>void}){
 const prefix=useId().replace(/:/g,'');
 return <g>{labels.filter(l=>l.kind==='continent'||showNature).map(l=>{
  // Only label the longest visible segment; never join across a globe's hidden hemisphere.
  let run:Point2D[]=[],pts:Point2D[]=[];const length=(p:Point2D[])=>p.slice(1).reduce((n,q,i)=>n+Math.hypot(q.x-p[i].x,q.y-p[i].y),0);
  for(const p of l.path){const q=project(p);if(q)run.push(q);else{if(length(run)>length(pts))pts=run;run=[];}}if(length(run)>length(pts))pts=run;
  if(pts.length<2)return null;
  if(pts[0].x>pts[pts.length-1].x)pts=[...pts].reverse();
  const extent=length(pts),name=l.kind==='continent'?mapName(l.name).toUpperCase():mapName(l.name);
  const preferred=(l.kind==='continent'?18:12)*scale;
  const font=Math.min(preferred,extent/(Math.max(1,name.length)*.71+2));
  const letteringLength=l.kind==='river'?undefined:Math.min(extent*.88,name.length*font*3.2);
  if(font<8*scale&&l.id!==selectedId)return null;
  const id=prefix+l.id, selected=l.id===selectedId,water=l.kind==='river'||/Море|Океан/.test(l.name);
  const d='M'+pts.map(p=>p.x.toFixed(2)+','+p.y.toFixed(2)).join('L');
  return <g key={l.id} data-interactive="true" data-map-info={l.name} onClick={()=>l.feature?onFeature(l.feature):l.continent&&onContinent(l.continent)} className="cursor-pointer">
   <defs><path id={id} d={d}/></defs>
   {selected&&l.kind==='river'&&<path d={d} fill="none" stroke="#f9d46c" strokeWidth={4*scale} opacity=".9" pointerEvents="none"/>}
   <text fontSize={font} fontFamily="Georgia,serif" fontStyle={l.kind==='continent'?'normal':'italic'} letterSpacing={l.kind==='river'?0:font*.07} fontWeight={l.kind==='continent'?600:400} dy={l.kind==='river'?-3*scale:0} fill={selected?'#9a3412':water?(l.kind==='river'?'#254b60':'#c8dce1'):'#344b39'} stroke={l.kind==='continent'?'#e4d9be':'none'} strokeWidth={font*.12} paintOrder="stroke"><textPath textLength={letteringLength} lengthAdjust={letteringLength?'spacing':undefined} href={'#'+id} startOffset="50%" textAnchor="middle">{name}</textPath></text>
  </g>;
 })}</g>;
}
