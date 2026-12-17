import {tr as translate} from "../i18n";
import React,{useState,useImperativeHandle} from 'react';
import type {WorldMapData} from '../types/world';
import type {Point2D} from '../types/city';
import {BIOMES} from '../data/elementals';
import type {LabelPlacement} from '../engine/cartography';
export function svgPoint(svg:SVGSVGElement|null,x:number,y:number):Point2D|null{
  const matrix=svg?.getScreenCTM();if(!matrix)return null;
  const p=new DOMPoint(x,y).matrixTransform(matrix.inverse());return {x:p.x,y:p.y};
}
export function mapObjects(x:number,y:number,root:Element){
  const found=new Set<string>();
  for(const el of document.elementsFromPoint(x,y)){
    if(!root.contains(el))continue;
    const info=el.closest('[data-map-info]')?.getAttribute('data-map-info');
    if(info)found.add(info);
  }
  return [...found];
}
export function worldInfo(world:WorldMapData,p:Point2D):string[]{
  if(p.x<0||p.y<0||p.x>=world.width||p.y>=world.height)return [];
  const col=Math.floor(p.x/world.width*world.cols),row=Math.floor(p.y/world.height*world.rows);
  const cell=world.cells[row*world.cols+col];if(!cell)return [];
  const region=world.regions.find(r=>r.id===cell.regionId);
  const continent=world.continents.find(r=>r.id===cell.continentId);
  return [`Биом: ${BIOMES[cell.biome]?.name??cell.biome}`,cell.isLand?region?`Государство: ${translate(region.name)}`:'Независимые земли':'Акватория',...(continent&&cell.isLand?[`Область: ${translate(continent.name)}`]:[]),`Относительная высота: ${Math.round(cell.elevation*100)}% · Влажность: ${Math.round(cell.moisture*100)}%`];
}
export type InspectorHandle={setLines:(lines:string[])=>void};
export const MapInspector=React.forwardRef<InspectorHandle>((_,ref)=>{
  const [lines,setLines]=useState<string[]>([]);
  useImperativeHandle(ref,()=>({setLines:next=>setLines(prev=>prev.join('\n')===next.join('\n')?prev:next)}),[]);
  if(!lines.length)return null;
  return <div className="absolute bottom-2 left-2 z-10 pointer-events-none max-w-[min(52%,340px)] px-2.5 py-1.5 rounded-md border border-[#a8997d]/70 bg-[#fbf6e9]/95 text-[10px] sm:text-[11px] leading-snug text-[#32291d] shadow-sm">
    {[...new Set(lines)].slice(0,7).map((s,i)=><div key={s} className={i===0?'font-semibold':''}>{s}</div>)}
  </div>;
});
export function MapLabels({labels,ink,halo,info,onClick}:{labels:LabelPlacement[];ink:string;halo:string;info?:(id:string)=>string|undefined;onClick?:(id:string)=>void}){
  return <g>{labels.map(l=><text key={l.id} pointerEvents={onClick?"auto":"none"} data-interactive={onClick?"true":undefined} data-map-info={info?.(l.id)} onClick={onClick?()=>onClick(l.id):undefined} className={onClick?"cursor-pointer":undefined} x={l.left+l.width/2} y={l.top+l.height/2+(l.fontSize??12)*.34} textAnchor="middle" fontSize={l.fontSize??12} fontFamily={l.style==='city'?'system-ui, sans-serif':'Georgia, serif'} fontStyle={l.style==='nature'?'italic':'normal'} letterSpacing={l.style==='continent'?(l.fontSize??12)*.12:0} fontWeight={l.style==='region'||l.priority>=80?700:500} fill={l.style==='nature'?'#344c43':ink} stroke={l.style==='nature'?'none':halo} strokeWidth={(l.fontSize??12)*.22} strokeLinejoin="round" paintOrder="stroke">{translate(l.name)}</text>)}</g>;
}
