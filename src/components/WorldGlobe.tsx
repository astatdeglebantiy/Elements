import {tr as translate} from "../i18n";
import React,{useEffect,useMemo,useRef,useState} from 'react';
import { geoOrthographic, geoPath, geoGraticule10 } from 'd3-geo';
import type { WorldMapData, WorldCityPin, WorldGreatPlace, ElementalNode, WorldContinent, WorldAlliance } from '../types/world';
import type { MapThemeId,Point2D } from '../types/city';
import { BIOMES,getElemental } from '../data/elementals';
import { geographicArea,type MapGeometry,type MapArea } from '../engine/mapGeometry';
import { Minus,Plus,RotateCcw } from 'lucide-react';
import {WorldMapObjects} from './WorldMapObjects';
import {MapInspector,type InspectorHandle,svgPoint,worldInfo,mapObjects} from './MapInspector';
import {GeographicLabels,type GeographicLabel} from './GeographicLabels';
import type {NaturalFeature} from '../engine/cartography';

interface Props{
  svgRef:React.RefObject<SVGSVGElement|null>;maxZoom:number;world:WorldMapData; cities:WorldCityPin[]; nature:NaturalFeature[];selectedNature?:string;onNature:(n:NaturalFeature)=>void;onRegion:(id:number)=>void; geometry:MapGeometry; themeId:MapThemeId;
  selectedCity?:string; selectedPlace?:string; selectedNode?:string;selectedContinent?:string;selectedRegion?:number;selectedArea?:MapArea;geographic:GeographicLabel[];onGround:(p:Point2D)=>void;onTrade:(id:string)=>void;onLey:(index:number)=>void;selectedTrade?:string;selectedLey?:number;
  layers:{borders:boolean;alliances:boolean;trade:boolean;places:boolean;ley:boolean;labels:boolean;nature:boolean};
  onCity:(p:WorldCityPin)=>void; onPlace:(p:WorldGreatPlace)=>void; onNode:(p:ElementalNode)=>void;
  onContinent:(p:WorldContinent)=>void; onAlliance:(p:WorldAlliance)=>void;
}
const W=900,H=580;
const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,v));
export function WorldGlobe({svgRef,maxZoom,world,cities,nature,selectedNature,onNature,onRegion,geometry,themeId,selectedCity,selectedPlace,selectedNode,selectedContinent,selectedRegion,selectedArea,geographic,onGround,onTrade,onLey,selectedTrade,selectedLey,layers,onCity,onPlace,onNode,onContinent,onAlliance}:Props){
  const viewport=useRef<HTMLDivElement>(null);
  const svg=svgRef;
  const hover=useRef<InspectorHandle>(null);
  const setHover=(lines:string[])=>hover.current?.setLines(lines);
  const [rotation,setRotation]=useState<[number,number]>([0,-8]);
  const [zoom,setZoom]=useState(1);
  const [markerScale,setMarkerScale]=useState(.82);
  useEffect(()=>{const el=viewport.current;if(!el)return;const update=()=>{const ratio=Math.min(el.clientWidth/W,el.clientHeight/H);if(ratio>0)setMarkerScale(1/ratio);};update();const ro=new ResizeObserver(update);ro.observe(el);return()=>ro.disconnect();},[]);
  const moved=useRef(false),start=useRef({x:0,y:0});
  const pointers=useRef(new Map<number,{x:number;y:number}>());
  const projection=useMemo(()=>geoOrthographic().translate([W/2,H/2]).scale(248*zoom).rotate(rotation).clipAngle(90).precision(0.4),[rotation,zoom]);
  const path=geoPath(projection);
  const areas=useMemo(()=>({
    land:geographicArea(geometry.land,world.width,world.height),
    shallow:geographicArea(geometry.shallows,world.width,world.height),
    biomes:geometry.biomes.map(b=>({...b,geo:geographicArea(b.area,world.width,world.height)})),
    regions:geometry.regions.map(r=>({...r,geo:geographicArea(r.area,world.width,world.height)})),
    relief:geometry.relief.map(r=>({...r,geo:geographicArea(r.area,world.width,world.height)}))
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
  useEffect(()=>{const el=viewport.current;if(!el)return;const wheel=(e:WheelEvent)=>{e.preventDefault();e.stopPropagation();setZoom(z=>clamp(z*Math.exp(-e.deltaY*.001),.65,maxZoom));};el.addEventListener('wheel',wheel,{passive:false});return()=>el.removeEventListener('wheel',wheel);},[]);
  const rotate=(dx:number,dy:number)=>setRotation(([lon,lat])=>[lon+dx*.34/zoom,clamp(lat-dy*.34/zoom,-89,89)]);
  const reset=()=>{setRotation([0,-8]);setZoom(1);};
  const inspect=(e:React.PointerEvent<HTMLDivElement>)=>{
    const p=svgPoint(svg.current,e.clientX,e.clientY);
    if(!p||!svg.current||Math.hypot(p.x-W/2,p.y-H/2)>248*zoom){setHover([]);return;}
    const geo=projection.invert?.([p.x,p.y]);if(!geo)return;
    setHover([...mapObjects(e.clientX,e.clientY,svg.current).slice(0,3),...worldInfo(world,{x:(geo[0]+180)/360*world.width,y:(90-geo[1])/180*world.height})]);
  };

  return <div ref={viewport} className="absolute inset-0 overflow-hidden touch-none select-none bg-[#122630]" tabIndex={0} aria-label="Глобус: перетаскивание для вращения, колесо или щипок для масштаба"
    onPointerDown={e=>{if(e.button!==0||(e.target as Element).closest('button,input,select,a,[data-interactive]'))return;e.currentTarget.setPointerCapture(e.pointerId);pointers.current.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.current.size===1){moved.current=false;start.current={x:e.clientX,y:e.clientY};}else moved.current=true;}}
    onPointerMove={e=>{const old=pointers.current.get(e.pointerId);if(!old){inspect(e);return;}if(Math.hypot(e.clientX-start.current.x,e.clientY-start.current.y)>5)moved.current=true;const other=[...pointers.current.entries()].find(([id])=>id!==e.pointerId)?.[1];pointers.current.set(e.pointerId,{x:e.clientX,y:e.clientY});if(other){const a=Math.hypot(old.x-other.x,old.y-other.y),b=Math.hypot(e.clientX-other.x,e.clientY-other.y);if(a>5)setZoom(z=>clamp(z*b/a,.65,maxZoom));}else if(moved.current)rotate(e.clientX-old.x,e.clientY-old.y);}}
    onPointerLeave={()=>setHover([])} onPointerUp={e=>{if(pointers.current.has(e.pointerId)&&pointers.current.size===1&&!moved.current){const p=svgPoint(svg.current,e.clientX,e.clientY);if(p&&Math.hypot(p.x-W/2,p.y-H/2)<=248*zoom){const hit=document.elementsFromPoint(e.clientX,e.clientY).find(el=>el.hasAttribute('data-region-id')&&svg.current?.contains(el));const coords=projection.invert?.([p.x,p.y]);if(layers.borders&&hit)onRegion(Number(hit.getAttribute('data-region-id')));else if(coords)onGround({x:(coords[0]+180)/360*world.width,y:(90-coords[1])/180*world.height});}}pointers.current.delete(e.pointerId);inspect(e);}} onPointerCancel={e=>pointers.current.delete(e.pointerId)} onLostPointerCapture={e=>pointers.current.delete(e.pointerId)}
    onKeyDown={e=>{if(e.target!==e.currentTarget)return;const moves:Record<string,[number,number]>={ArrowRight:[25,0],ArrowLeft:[-25,0],ArrowUp:[0,-25],ArrowDown:[0,25]};if(moves[e.key]){e.preventDefault();rotate(...moves[e.key]);}else if(e.key==='+'||e.key==='-'){e.preventDefault();setZoom(z=>clamp(z*(e.key==='+'?1.2:.8),.65,maxZoom));}else if(e.key==='Home')reset();}}>
    <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="w-full h-full block cursor-grab active:cursor-grabbing">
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
        {themeId!=='blueprint'&&areas.relief.map((r,i)=><path key={i} d={path(r.geo)??''} fill={r.kind==='light'?'#fff8db':r.kind==='highland'?'#877358':'#1d352c'} opacity={r.opacity} pointerEvents="none"/>)}
        {layers.borders&&areas.regions.map(({id,geo})=><path key={id} data-region-id={id} d={path(geo)??''} fill={world.regions.find(r=>r.id===id)?.color??'#333'} fillOpacity=".12" stroke={world.regions.find(r=>r.id===id)?.color??'#333'} strokeWidth="1.2" strokeDasharray="4 2"/>)}
      </g>
      {selectedArea&&<path data-selected-area="true" d={path(geographicArea(selectedArea,world.width,world.height))??''} fill="#f6d371" fillOpacity=".35" stroke="#ffdf83" strokeWidth={2*markerScale} pointerEvents="none"/>}
      <path d={path(areas.land)??''} fill="none" stroke="#243F36" strokeWidth=".8"/>
      <path d={path(geoGraticule10())??''} stroke="#D7E7E7" strokeOpacity=".14" strokeWidth=".6" fill="none"/>
      {world.rivers.map((r,i)=><path key={i} data-map-info={nature[i]?.name??"Река"} data-interactive={layers.nature?"true":undefined} onClick={()=>layers.nature&&nature[i]&&onNature(nature[i])} d={line(r)} fill="none" stroke={selectedNature===nature[i]?.id?'#ffdf83':"#78ABC8"} strokeWidth={selectedNature===nature[i]?.id?3:.9}/>)}
      {layers.trade&&world.tradeRoutes.map(r=>{const a=world.cities.find(c=>c.id===r.fromCityId),b=world.cities.find(c=>c.id===r.toCityId);return a&&b?<path key={r.id} data-interactive="true" onClick={()=>onTrade(r.id)} className="cursor-pointer" data-map-info={`Торговый путь: ${translate(r.name)} · ${r.goods} · ${r.shipments?.reduce((sum,s)=>sum+s.quantity,0)??0} ед.`} d={line(r.path??[a.pos,b.pos])} stroke={selectedTrade===r.id?'#ffdf83':r.blockedByIsolation?'#DC2626':r.color} fill="none" strokeWidth={selectedTrade===r.id?3:1.2} strokeDasharray="3 3"/>:null;})}
      {layers.ley&&world.leyLines.map((l,i)=><path key={i} data-interactive="true" onClick={()=>onLey(i)} className="cursor-pointer" data-map-info={`Магическая линия: ${getElemental(l.elementalId).nameRu}`} d={line([l.from,l.to])} stroke={selectedLey===i?'#ffdf83':getElemental(l.elementalId).color} strokeDasharray="4 4" strokeWidth={selectedLey===i?3:.8} fill="none"/>)}
      {layers.alliances&&world.alliances.map(a=>{const members=a.memberCityIds.map(id=>world.cities.find(c=>c.id===id)).filter((c):c is WorldCityPin=>!!c);return members.length>1?<path key={a.id} data-map-info={`Союз: ${translate(a.name)}`} d={line(members.map(c=>c.pos))} stroke={a.color} strokeWidth="2" strokeDasharray="5 3" fill="none" data-interactive="" onClick={()=>onAlliance(a)} className="cursor-pointer"/>:null;})}
      <path d={path({type:'Sphere'})??''} fill="url(#globeShade)" pointerEvents="none"/>
      <circle cx={W/2} cy={H/2} r={248*zoom} fill="url(#globeAtmosphere)" opacity=".5" pointerEvents="none"/>
      {layers.labels&&<GeographicLabels labels={geographic} project={p=>{const q=point(p);return q?{x:q[0],y:q[1]}:null;}} scale={markerScale} showNature={layers.nature} selectedId={selectedNature??selectedContinent} onFeature={onNature} onContinent={onContinent}/>}
      <WorldMapObjects world={world} cities={cities} nature={nature} width={W} height={H} project={p=>{const q=point(p);return q?{x:q[0],y:q[1]}:null;}} scale={markerScale} selectedId={selectedCity??selectedPlace??selectedNode??(selectedRegion!==undefined?`region_${selectedRegion}`:undefined)}
        layers={layers} ink="#fff9e8" halo="#26392f" onCity={onCity} onPlace={onPlace} onNode={onNode} onContinent={onContinent} onNature={onNature} onRegion={onRegion}/>
    </svg>
    <MapInspector ref={hover}/>
    <div className="absolute bottom-2 right-2 flex gap-1 p-1 bg-[#FAF6EC] rounded-lg text-sm shadow" data-interactive="">
      <button aria-label={translate("Уменьшить")}  className="p-2" onClick={()=>setZoom(z=>clamp(z/1.2,.65,maxZoom))}><Minus size={16}/></button>
      <span className="self-center text-xs">{Math.round(zoom*100)}%</span>
      <button aria-label={translate("Увеличить")}  className="p-2" onClick={()=>setZoom(z=>clamp(z*1.2,.65,maxZoom))}><Plus size={16}/></button>
      <button aria-label="Сбросить" className="p-2" onClick={reset}><RotateCcw size={16}/></button>
    </div>
  </div>;
}
