import React,{useEffect,useMemo,useRef,useState} from 'react';
import { geoOrthographic, geoPath, geoGraticule10 } from 'd3-geo';
import type { WorldMapData, WorldCityPin, WorldGreatPlace, ElementalNode, WorldContinent, WorldAlliance } from '../types/world';
import type { MapThemeId,Point2D } from '../types/city';
import { BIOMES,getElemental } from '../data/elementals';
import { geographicArea,type MapGeometry } from '../engine/mapGeometry';
import { Minus,Plus,RotateCcw } from 'lucide-react';

interface Props{
  world:WorldMapData; geometry:MapGeometry; themeId:MapThemeId;
  selectedCity?:string; selectedPlace?:string; selectedNode?:string;
  layers:{borders:boolean;alliances:boolean;trade:boolean;places:boolean;ley:boolean;labels:boolean};
  onCity:(p:WorldCityPin)=>void; onPlace:(p:WorldGreatPlace)=>void; onNode:(p:ElementalNode)=>void;
  onContinent:(p:WorldContinent)=>void; onAlliance:(p:WorldAlliance)=>void;
}
const W=900,H=580;
const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,v));
export function WorldGlobe({world,geometry,themeId,selectedCity,selectedPlace,selectedNode,layers,onCity,onPlace,onNode,onContinent,onAlliance}:Props){
  const viewport=useRef<HTMLDivElement>(null);
  const [rotation,setRotation]=useState<[number,number]>([0,-8]);
  const [zoom,setZoom]=useState(1);
  const pointers=useRef(new Map<number,{x:number;y:number}>());
  const projection=useMemo(()=>geoOrthographic().translate([W/2,H/2]).scale(248*zoom).rotate(rotation).clipAngle(90).precision(0.4),[rotation,zoom]);
  const path=geoPath(projection);
  const areas=useMemo(()=>({
    land:geographicArea(geometry.land,world.width,world.height),
    shallow:geographicArea(geometry.shallows,world.width,world.height),
    biomes:geometry.biomes.map(b=>({...b,geo:geographicArea(b.area,world.width,world.height)})),
    regions:geometry.regions.map(r=>({...r,geo:geographicArea(r.area,world.width,world.height)}))
  }),[geometry,world.width,world.height]);
  const geo=(p:Point2D):[number,number]=>[p.x/world.width*360-180,90-p.y/world.height*180];
  const point=(pos:Point2D)=>{
    const coords=geo(pos), lon=(coords[0]+rotation[0])*Math.PI/180,lat=coords[1]*Math.PI/180,tilt=rotation[1]*Math.PI/180;
    // Orthographic projection returns coordinates even on the hidden side.
    const depth=Math.cos(lat)*Math.cos(lon)*Math.cos(tilt)-Math.sin(lat)*Math.sin(tilt);
    return depth>0.025?projection(coords):null;
  };
  const line=(pts:Point2D[])=>path({type:'LineString',coordinates:pts.map(geo)})??'';
  const fill=(id:keyof typeof BIOMES)=>themeId==='blueprint'?BIOMES[id].blueprintColor:themeId==='atlas'?BIOMES[id].atlasColor:BIOMES[id].color;
  useEffect(()=>{const el=viewport.current;if(!el)return;const wheel=(e:WheelEvent)=>{e.preventDefault();e.stopPropagation();setZoom(z=>clamp(z*Math.exp(-e.deltaY*.001),.65,3));};el.addEventListener('wheel',wheel,{passive:false});return()=>el.removeEventListener('wheel',wheel);},[]);
  const rotate=(dx:number,dy:number)=>setRotation(([lon,lat])=>[lon+dx*.34/zoom,clamp(lat-dy*.34/zoom,-89,89)]);
  const reset=()=>{setRotation([0,-8]);setZoom(1);};
  const markers=world.cities.map(c=>({c,p:point(c.pos)})).filter(x=>x.p!==null);
  return <div ref={viewport} className="absolute inset-0 overflow-hidden touch-none select-none bg-[#122630]" tabIndex={0} aria-label="Глобус: перетаскивание для вращения, колесо или щипок для масштаба"
    onPointerDown={e=>{if(e.button!==0||(e.target as Element).closest('[data-interactive]'))return;e.currentTarget.setPointerCapture(e.pointerId);pointers.current.set(e.pointerId,{x:e.clientX,y:e.clientY});}}
    onPointerMove={e=>{const old=pointers.current.get(e.pointerId);if(!old)return;const other=[...pointers.current.entries()].find(([id])=>id!==e.pointerId)?.[1];pointers.current.set(e.pointerId,{x:e.clientX,y:e.clientY});if(other){const a=Math.hypot(old.x-other.x,old.y-other.y),b=Math.hypot(e.clientX-other.x,e.clientY-other.y);if(a>5)setZoom(z=>clamp(z*b/a,.65,3));}else rotate(e.clientX-old.x,e.clientY-old.y);}}
    onPointerUp={e=>pointers.current.delete(e.pointerId)} onPointerCancel={e=>pointers.current.delete(e.pointerId)} onLostPointerCapture={e=>pointers.current.delete(e.pointerId)}
    onKeyDown={e=>{if(e.target!==e.currentTarget)return;const moves:Record<string,[number,number]>={ArrowRight:[25,0],ArrowLeft:[-25,0],ArrowUp:[0,-25],ArrowDown:[0,25]};if(moves[e.key]){e.preventDefault();rotate(...moves[e.key]);}else if(e.key==='+'||e.key==='-'){e.preventDefault();setZoom(z=>clamp(z*(e.key==='+'?1.2:.8),.65,3));}else if(e.key==='Home')reset();}}>
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-full block cursor-grab active:cursor-grabbing">
      <defs>
        <radialGradient id="globeAtmosphere"><stop offset="0.92" stopColor="#63A4C9" stopOpacity="0"/><stop offset="1" stopColor="#9CDBFF" stopOpacity=".7"/></radialGradient>
        <radialGradient id="globeShade" cx=".30" cy=".26" r=".79"><stop offset="0" stopColor="#fff" stopOpacity=".09"/><stop offset=".64" stopColor="#000" stopOpacity="0"/><stop offset="1" stopColor="#041423" stopOpacity=".55"/></radialGradient>
        <clipPath id="globeLand"><path d={path(areas.land)??''}/></clipPath>
      </defs>
      <path d={path({type:'Sphere'})??''} fill={fill('deep_ocean')} stroke="#90BCD1" strokeWidth=".8"/>
      <path d={path(areas.shallow)??''} fill={fill('shallow_sea')}/>
      <path d={path(areas.land)??''} fill={fill('temperate_grassland')}/>
      <g clipPath="url(#globeLand)">
        {areas.biomes.map(({id,geo})=><path key={id} d={path(geo)??''} fill={fill(id)} stroke={fill(id)} strokeWidth=".4"/>)}
        {layers.borders&&areas.regions.map(({id,geo})=><path key={id} d={path(geo)??''} fill={world.regions.find(r=>r.id===id)?.color??'#333'} fillOpacity=".12" stroke={world.regions.find(r=>r.id===id)?.color??'#333'} strokeWidth="1.2" strokeDasharray="4 2"/>)}
      </g>
      <path d={path(areas.land)??''} fill="none" stroke="#243F36" strokeWidth=".8"/>
      <path d={path(geoGraticule10())??''} stroke="#D7E7E7" strokeOpacity=".14" strokeWidth=".6" fill="none"/>
      {world.rivers.map((r,i)=><path key={i} d={line(r)} fill="none" stroke="#78ABC8" strokeWidth=".9"/>)}
      {layers.trade&&world.tradeRoutes.map(r=>{const a=world.cities.find(c=>c.id===r.fromCityId),b=world.cities.find(c=>c.id===r.toCityId);return a&&b?<path key={r.id} d={line([a.pos,b.pos])} stroke={r.blockedByIsolation?'#DC2626':r.color} fill="none" strokeWidth="1.2" strokeDasharray="3 3"/>:null;})}
      {layers.ley&&world.leyLines.map((l,i)=><path key={i} d={line([l.from,l.to])} stroke={getElemental(l.elementalId).color} strokeDasharray="4 4" strokeWidth=".8" fill="none"/>)}
      {layers.alliances&&world.alliances.map(a=>{const members=a.memberCityIds.map(id=>world.cities.find(c=>c.id===id)).filter((c):c is WorldCityPin=>!!c);return members.length>1?<path key={a.id} d={line(members.map(c=>c.pos))} stroke={a.color} strokeWidth="2" strokeDasharray="5 3" fill="none" data-interactive="" onClick={()=>onAlliance(a)} className="cursor-pointer"/>:null;})}
      <path d={path({type:'Sphere'})??''} fill="url(#globeShade)" pointerEvents="none"/>
      <circle cx={W/2} cy={H/2} r={248*zoom} fill="url(#globeAtmosphere)" opacity=".5" pointerEvents="none"/>
      {layers.labels&&world.continents.map(c=>{const p=point(c.center);return p?<text key={c.id} x={p[0]} y={p[1]} textAnchor="middle" fontSize="12" fill="#F4EAD6" stroke="#1B2927" strokeWidth="3" paintOrder="stroke" data-interactive="" onClick={()=>onContinent(c)} className="cursor-pointer">{c.label}</text>:null;})}
      {layers.ley&&world.elementalNodes.map(n=>{const p=point(n.pos);return p?<g key={n.id} transform={`translate(${p.join(',')})`} data-interactive="" onClick={()=>onNode(n)} className="cursor-pointer"><circle r={selectedNode===n.id?7:5} fill={getElemental(n.elementalId).color} stroke="#FFF" strokeWidth="1.4"/><title>{n.name}</title></g>:null;})}
      {layers.places&&world.greatPlaces.filter(g=>g.status!=='lost').map(g=>{const p=point(g.pos);return p?<g key={g.id} transform={`translate(${p.join(',')})`} data-interactive="" onClick={()=>onPlace(g)} className="cursor-pointer"><path d="M0 -5 5 0 0 5 -5 0 Z" fill={selectedPlace===g.id?'#FFF3AE':getElemental(g.elementalId).color} stroke="#FFF" strokeWidth="1.3"/><title>{g.name}</title></g>:null;})}
      {markers.map(({c,p})=><g key={c.id} transform={`translate(${p!.join(',')})`} data-interactive="" onClick={()=>onCity(c)} className="cursor-pointer">
        {selectedCity===c.id&&<circle r="9" stroke="#FFF3AE" strokeWidth="2" fill="none"/>}<circle r={c.isCapital?4.5:3} fill="#F6E8BE" stroke="#35261D" strokeWidth="1.2"/>
        {(layers.labels&&(c.isCapital||selectedCity===c.id))&&<text x="7" y="-5" fill="#FFF" stroke="#24382F" strokeWidth="2.5" paintOrder="stroke" fontSize="10">{c.name}</text>}<title>{c.name}</title></g>)}
    </svg>
    <div className="absolute bottom-2 right-2 flex gap-1 p-1 bg-[#FAF6EC] rounded-lg text-sm shadow" data-interactive="">
      <button aria-label="Уменьшить" className="p-2" onClick={()=>setZoom(z=>clamp(z/1.2,.65,3))}><Minus size={16}/></button>
      <span className="self-center text-xs">{Math.round(zoom*100)}%</span>
      <button aria-label="Увеличить" className="p-2" onClick={()=>setZoom(z=>clamp(z*1.2,.65,3))}><Plus size={16}/></button>
      <button aria-label="Сбросить" className="p-2" onClick={reset}><RotateCcw size={16}/></button>
    </div>
  </div>;
}
