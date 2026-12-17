import {tr as translate,mapName} from "../i18n";
import React from 'react';
import type {Point2D,PolityType} from '../types/city';
import type {WorldMapData,WorldCityPin,WorldGreatPlace,WorldContinent,ElementalNode} from '../types/world';
import { getElemental,BIOMES } from '../data/elementals';
import {POLITY_LABELS} from '../data/doctrines';
import {placeMarkers,placeLabels,type NaturalFeature} from '../engine/cartography';
import {MapLabels} from './MapInspector';

type Item={id:string;name:string;pos:Point2D;kind:'city'|'place'|'node'|'continent'|'nature'|'region';priority:number;info:string;color:string;onClick:()=>void;polity?:PolityType;selected?:boolean};
export interface WorldObjectProps{
 world:WorldMapData; cities:WorldCityPin[]; nature:NaturalFeature[]; width:number;height:number;
 project:(p:Point2D)=>Point2D|null; scale:number; selectedId?:string;
 layers:{labels:boolean;places:boolean;ley:boolean;borders:boolean;nature:boolean};
 ink:string;halo:string;
 onCity:(p:WorldCityPin)=>void;onPlace:(p:WorldGreatPlace)=>void;onNode:(p:ElementalNode)=>void;
 onContinent:(p:WorldContinent)=>void;onNature:(p:NaturalFeature)=>void;onRegion:(id:number)=>void;
}
export function WorldMapObjects(p:WorldObjectProps){
 const items:Item[]=[
 ...p.cities.map(c=>({id:c.id,name:c.name,pos:c.pos,kind:'city' as const,priority:c.isCapital?80:60,info:`${POLITY_LABELS[c.polityType].name}: ${translate(c.name)} · ${c.regionName??'Независимое поселение'} · ${translate(BIOMES[c.biome].name)}`,color:getElemental(c.elementalId).color,onClick:()=>p.onCity(c),polity:c.polityType})),
 ...(p.layers.places?p.world.greatPlaces.filter(g=>g.status!=='lost').map(g=>({id:g.id,name:g.name,pos:g.pos,kind:'place' as const,priority:55,info:`${translate(g.kindLabel)}: ${translate(g.name)} · ${translate(g.statusLabel)}`,color:getElemental(g.elementalId).color,onClick:()=>p.onPlace(g)})):[]),
 ...(p.layers.ley?p.world.elementalNodes.map(n=>({id:n.id,name:n.name,pos:n.pos,kind:'node' as const,priority:30,info:`Стихийный узел: ${translate(n.name)} · ${getElemental(n.elementalId).nameRu}`,color:getElemental(n.elementalId).color,onClick:()=>p.onNode(n)})):[]),
 ...(p.layers.labels?p.world.continents.map(c=>({id:c.id,name:c.name,pos:c.center,kind:'continent' as const,priority:45,info:`Земля: ${translate(c.name)}`,color:c.color,onClick:()=>p.onContinent(c)})):[]),
 ...(p.layers.nature?p.nature.map(n=>({id:n.id,name:n.name,pos:n.pos,kind:'nature' as const,priority:25,info:`${translate(n.name)} · ${translate(BIOMES[n.biome]?.name)}`,color:'#587466',onClick:()=>p.onNature(n)})):[]),
 ...(p.layers.borders&&p.layers.labels?p.world.regions.map(r=>({id:`region_${r.id}`,name:r.name,pos:r.center,kind:'region' as const,priority:70,info:`Государство: ${translate(r.name)}`,color:r.color,onClick:()=>p.onRegion(r.id)})):[]),
 ].map(item=>({...item,priority:item.id===p.selectedId?110:item.priority,selected:item.id===p.selectedId}));
 const markers=items.flatMap(item=>{const pos=p.project(item.pos);return pos?[{id:item.id,x:pos.x,y:pos.y,radius:(item.kind==='city'?(item.priority>=80?8:6):item.kind==='place'?6:4)*p.scale,priority:item.priority}]:[]});
 const placed=placeMarkers(markers,p.width,p.height);
 const byId=new Map(items.map(i=>[i.id,i]));
 const labels=p.layers.labels?placeLabels(placed.filter(m=>byId.get(m.id)!.kind!=='node'||m.id===p.selectedId).map(m=>{
   const item=byId.get(m.id)!;return {...m,name:item.kind==='continent'?mapName(item.name).toUpperCase():mapName(item.name),style:item.kind,fontSize:(item.kind==='region'||item.kind==='continent'?13:11)*p.scale};
 }),p.width,p.height,placed):[];
 const glyph=(item:Item,r:number)=>{
   if(item.kind==='region')return <rect x={-r*.7} y={-r*.7} width={r*1.4} height={r*1.4} rx={r*.2} fill={item.color}/>;
   if(item.kind==='nature'||item.kind==='continent')return <circle r={r*.6} fill={item.color} stroke={p.halo} strokeWidth={1*p.scale}/>;
   if(item.kind==='node'||item.kind==='place'||item.polity==='city_state')return <path d={`M0 ${-r} L${r} 0 0 ${r} ${-r} 0 Z`} fill={item.color} stroke={p.halo} strokeWidth={1.3*p.scale}/>;
   if(item.polity==='state')return <path d={Array.from({length:10},(_,i)=>{const a=i*Math.PI/5-Math.PI/2,q=i%2?r*.45:r;return `${i?'L':'M'}${Math.cos(a)*q},${Math.sin(a)*q}`;}).join('')+'Z'} fill={item.color} stroke={p.halo} strokeWidth={1.2*p.scale}/>;
   if(item.polity==='village'||item.polity==='tribe')return <path d={`M0 ${-r} L${r} ${r*.8} L${-r} ${r*.8} Z`} fill={item.polity==='tribe'?p.halo:item.color} stroke={item.polity==='tribe'?item.color:p.halo} strokeWidth={1.3*p.scale}/>;
   return <rect x={-r*.75} y={-r*.75} width={r*1.5} height={r*1.5} rx={r*.15} fill={item.color} stroke={p.halo} strokeWidth={1.3*p.scale}/>;
 };
 return <g>
   {placed.map(m=>Math.hypot(m.x-m.originalX,m.y-m.originalY)>1?<line key={m.id} x1={m.originalX} y1={m.originalY} x2={m.x} y2={m.y} stroke={p.ink} strokeWidth={p.scale*.7} strokeOpacity=".65" pointerEvents="none"/>:null)}
   {[...placed].reverse().map(m=>{const item=byId.get(m.id)!;return <g key={m.id} transform={`translate(${m.x},${m.y})`} data-map-info={item.info} data-interactive="true" onClick={item.onClick} className="cursor-pointer">
     <circle r={m.radius+2*p.scale} fill="transparent"/>{item.selected&&<circle r={m.radius+3*p.scale} fill="none" stroke="#f0b84d" strokeWidth={2*p.scale}/>}
     {glyph(item,m.radius)}<title>{item.info}</title>
   </g>})}
   <MapLabels labels={labels} ink={p.ink} halo={p.halo} info={id=>byId.get(id)?.info} onClick={id=>byId.get(id)?.onClick()}/>
 </g>;
}
