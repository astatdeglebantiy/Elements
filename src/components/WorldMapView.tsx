import {tr as translate,mapName} from "../i18n";
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ElementalNode,
  WorldAlliance,
  WorldBiomeId,
  WorldCityPin,
  WorldContinent,
  WorldGreatPlace,
  WorldMapData,
} from '../types/world';
import { MapThemeId, Point2D, PolityType } from '../types/city';
import { NavTarget } from '../types/navigation';
import { BIOMES, ELEMENTALS, getElemental } from '../data/elementals';
import { ERAS, IDEOLOGIES, MAP_THEMES, POLITY_LABELS, RACES, RELIGIONS } from '../data/doctrines';
import { HeraldryEmblem } from './HeraldryEmblem';
import { CrossLink } from './CrossLink';
import { buildMapGeometry,maskMapArea } from '../engine/mapGeometry';
import { WorldGlobe } from './WorldGlobe';
import {exportMap} from './mapExport';
import {MapExportMenu} from './MapExportMenu';
import { WorldMapObjects } from './WorldMapObjects';
import {GeographicLabels,geographicLabels} from './GeographicLabels';
import { naturalFeatures,cellAtPoint,type NaturalFeature } from '../engine/cartography';
import { MapInspector,type InspectorHandle,svgPoint,mapObjects,worldInfo } from './MapInspector';
import {
  BookOpen,
  Compass,
  Download,
  GraduationCap,
  Handshake,
  Landmark as LandmarkIcon,
  Minus,
  Plus,
  RotateCcw,
  Shuffle,
  X,
} from 'lucide-react';

interface WorldMapViewProps {
  world: WorldMapData;
  themeId: MapThemeId;
  onThemeChange: (id: MapThemeId) => void;
  onOpenCity: (pin: WorldCityPin) => void;
  onNavigate?: (target: NavTarget) => void;
  activeCityId?: string;
  focusCityId?: string;
  focusGreatPlaceId?: string;
  focusContinentId?: string;
  focusNatureId?:string;
  focusRegionId?:number;
}

function ptsToAttranslate(pts: Point2D[]): string {
  return pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
}

function smoothPath(pts: Point2D[]): string {
  if (pts.length === 0) return '';
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const xc = (pts[i].x + pts[i + 1].x) / 2;
    const yc = (pts[i].y + pts[i + 1].y) / 2;
    d += ` Q ${pts[i].x.toFixed(1)} ${pts[i].y.toFixed(1)} ${xc.toFixed(1)} ${yc.toFixed(1)}`;
  }
  const last = pts[pts.length - 1];
  d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  return d;
}

export const WorldMapView: React.FC<WorldMapViewProps> = ({
  world,
  themeId,
  onThemeChange,
  onOpenCity,
  onNavigate,
  activeCityId,
  focusCityId,
  focusGreatPlaceId,
  focusContinentId,focusNatureId,focusRegionId,
}) => {
  const [globe,setGlobe]=useState(false);
  const globeSvg=useRef<SVGSVGElement>(null);
  const maxZoom=6*Math.max(1,Math.round((world.cols/76)**2));
  const nature=useMemo(()=>naturalFeatures(world),[world]);
  const geographic=useMemo(()=>geographicLabels(world,nature),[world,nature]);
  const [showNature,setShowNature]=useState(true);
  const [selectedNature,setSelectedNature]=useState<NaturalFeature|null>(null);
  const hover=useRef<InspectorHandle>(null);
  const setHover=(lines:string[])=>hover.current?.setLines(lines);
  const geometry=useMemo(()=>buildMapGeometry(world),[world]);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [markerScale,setMarkerScale]=useState(1.65);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const moved=useRef(false);
  const activePointers = useRef<Map<number, { x: number; y: number }>>(new Map());
  const gestureRef = useRef({
    startX: 0,
    startY: 0,
    panX: 0,
    panY: 0,
    pinchStartDist: 0,
    pinchStartZoom: 1,
  });

  const [showBorders, setShowBorders] = useState(true);
  const [showAlliances, setShowAlliances] = useState(true);
  const [showTradeRoutes, setShowTradeRoutes] = useState(true);
  const [showGreatPlaces, setShowGreatPlaces] = useState(true);
  const [showLeyLines, setShowLeyLines] = useState(true);
  const [showLabels, setShowLabels] = useState(true);


  const [selectedCity, setSelectedCity] = useState<WorldCityPin | null>(
    () => null
  );
  const [selectedTradeId,setSelectedTradeId]=useState<string|null>(null);
  const [selectedLeyIndex,setSelectedLeyIndex]=useState<number|null>(null);
  const selectedTrade=world.tradeRoutes.find(r=>r.id===selectedTradeId);
  const selectedLey=selectedLeyIndex!==null?world.leyLines[selectedLeyIndex]:undefined;
  const [selectedRegionId,setSelectedRegionId]=useState<number|null>(null);
  const selectedRegion=world.regions.find(r=>r.id===selectedRegionId);
  const [selectedNode, setSelectedNode] = useState<ElementalNode | null>(null);
  const [selectedAlliance, setSelectedAlliance] = useState<WorldAlliance | null>(null);
  const [selectedGreatPlace, setSelectedGreatPlace] = useState<WorldGreatPlace | null>(null);
  const [selectedContinent, setSelectedContinent] = useState<WorldContinent | null>(null);
  const [codexOpen, setCodexOpen] = useState(false);

  useEffect(() => {
    setSelectedNature(prev=>prev?nature.find(n=>n.id===prev.id)??null:null);
    setSelectedCity(prev => prev ? world.cities.find(c=>c.id===prev.id)??null : null);
    setSelectedNode(prev=>prev?world.elementalNodes.find(c=>c.id===prev.id)??null:null);
    setSelectedAlliance(prev=>prev?world.alliances.find(c=>c.id===prev.id)??null:null);
    setSelectedGreatPlace(prev=>prev?world.greatPlaces.find(c=>c.id===prev.id)??null:null);
    setSelectedContinent(prev=>prev?world.continents.find(c=>c.id===prev.id)??null:null);
  },[world]);

  const theme = useMemo(
    () => MAP_THEMES.find((t) => t.id === themeId) || MAP_THEMES[0],
    [themeId]
  );

  const presentBiomes = useMemo(() => {
    const set = new Set<WorldBiomeId>();
    world.cells.forEach((c) => {
      if (c.isLand) set.add(c.biome);
    });
    return Array.from(set).map((id) => BIOMES[id]);
  }, [world]);

  const getCellFill = (biome: WorldBiomeId) => {
    const meta = BIOMES[biome];
    if (themeId === 'blueprint') return meta.blueprintColor;
    if (themeId === 'atlas') return meta.atlasColor;
    return meta.color;
  };

  const viewportRef=useRef<HTMLDivElement>(null);
  useEffect(()=>{const el=viewportRef.current;if(!el)return;const update=()=>{const ratio=Math.min(el.clientWidth/world.width,el.clientHeight/world.height);if(ratio>0)setMarkerScale(1/ratio);};update();const ro=new ResizeObserver(update);ro.observe(el);return()=>ro.disconnect();},[world.width,world.height]);
  const zoomAt=(x:number,y:number,factor:number)=>{
    const element=viewportRef.current;if(!element)return;
    const rect=element.getBoundingClientRect();
    const next=Math.max(0.85,Math.min(maxZoom,zoom*factor));
    const ratio=next/zoom;
    const px=x-rect.left-rect.width/2,py=y-rect.top-rect.height/2;
    setPan({x:px-(px-pan.x)*ratio,y:py-(py-pan.y)*ratio});
    setZoom(next);
  };
  useEffect(()=>{

    if(globe)return;
    const element=viewportRef.current;if(!element)return;
    const wheel=(e:WheelEvent)=>{e.preventDefault();zoomAt(e.clientX,e.clientY,Math.exp(-e.deltaY*0.0015));};
    element.addEventListener('wheel',wheel,{passive:false});
    return()=>element.removeEventListener('wheel',wheel);
  },[zoom,pan,globe]);
  const keyboardMap=(e:React.KeyboardEvent<HTMLDivElement>)=>{

    if(globe||e.target!==e.currentTarget)return;
    const move={ArrowLeft:[60,0],ArrowRight:[-60,0],ArrowUp:[0,60],ArrowDown:[0,-60]}[e.key];
    if(move){e.preventDefault();setPan(p=>({x:p.x+move[0],y:p.y+move[1]}));}
    if(e.key==='+'||e.key==='='||e.key==='-'){e.preventDefault();setZoom(z=>Math.max(0.85,Math.min(maxZoom,z*(e.key==='-'?0.8:1.25))));}
    if(e.key==='Home'){e.preventDefault();setZoom(1);setPan({x:0,y:0});}
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (globe || e.button!==0 || (e.target as Element).closest('button,input,select,a,[data-interactive="true"]')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    activePointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointers.current.size === 1) {
      moved.current=false;
      setIsDragging(true);
      gestureRef.current.startX = e.clientX;
      gestureRef.current.startY = e.clientY;
      gestureRef.current.panX = pan.x;
      gestureRef.current.panY = pan.y;
    } else if (activePointers.current.size === 2) {
      moved.current=true;
      const pts = Array.from(activePointers.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      gestureRef.current.pinchStartDist = Math.max(10, dist);
      gestureRef.current.pinchStartZoom = zoom;
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!activePointers.current.has(e.pointerId)) return;
    activePointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointers.current.size === 1 && isDragging) {
      if(Math.hypot(e.clientX-gestureRef.current.startX,e.clientY-gestureRef.current.startY)>5)moved.current=true;
      if(!moved.current)return;
      setPan({
        x: gestureRef.current.panX + (e.clientX - gestureRef.current.startX),
        y: gestureRef.current.panY + (e.clientY - gestureRef.current.startY),
      });
    } else if (activePointers.current.size === 2) {
      const pts = Array.from(activePointers.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const scale = dist / Math.max(10, gestureRef.current.pinchStartDist);
      const nextZoom = Math.max(
        0.85,
        Math.min(maxZoom, Number((gestureRef.current.pinchStartZoom * scale).toFixed(2)))
      );
      setZoom(nextZoom);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const tap=e.type==='pointerup'&&activePointers.current.has(e.pointerId)&&activePointers.current.size===1&&!moved.current;
    if(tap){const hit=document.elementsFromPoint(e.clientX,e.clientY).find(el=>el.hasAttribute('data-region-id')&&svgRef.current?.contains(el));if(showBorders&&hit)selectRegion(Number(hit.getAttribute('data-region-id')));else{const p=svgPoint(svgRef.current,e.clientX,e.clientY);if(p)selectAt(p);}}
    activePointers.current.delete(e.pointerId);
    if (activePointers.current.size === 0) {
      setIsDragging(false);
    } else if (activePointers.current.size === 1) {
      const remaining = Array.from(activePointers.current.values())[0];
      gestureRef.current.startX = remaining.x;
      gestureRef.current.startY = remaining.y;
      gestureRef.current.panX = pan.x;
      gestureRef.current.panY = pan.y;
    }
  };

  const exportWorld=(format:'svg'|'png')=>void exportMap(globe?globeSvg.current:svgRef.current,world.worldName+(globe?'_globe':'_map'),format).catch(()=>alert('Не удалось экспортировать карту'));
  const inspect=(e:React.PointerEvent<HTMLDivElement>)=>{
    if(globe||activePointers.current.size)return;
    const svg=svgRef.current,p=svgPoint(svg,e.clientX,e.clientY);
    if(!p||!svg)return;
    setHover([...mapObjects(e.clientX,e.clientY,svg).slice(0,3),...worldInfo(world,p)]);
  };
  const clear=()=>{setSelectedTradeId(null);setSelectedLeyIndex(null);setSelectedRegionId(null);setSelectedCity(null);setSelectedNode(null);setSelectedAlliance(null);setSelectedGreatPlace(null);setSelectedContinent(null);setSelectedNature(null);};
  const selectTrade=(id:string)=>{clear();setSelectedTradeId(id);};
  const selectLey=(i:number)=>{clear();setSelectedLeyIndex(i);};
  const selectRegion=(id:number)=>{clear();setSelectedRegionId(id);};
  const selectNature=(n:NaturalFeature)=>{clear();setSelectedNature(n);};
  const selectAt=(p:Point2D)=>{
    const cell=cellAtPoint(world,p);if(!cell){clear();return;}
    if(showBorders&&cell.regionId!==null&&world.regions.some(r=>r.id===cell.regionId)){selectRegion(cell.regionId);return;}
    if(showNature){const feature=nature.find(n=>n.cellIds?.includes(cell.id));if(feature){selectNature(feature);return;}}
    const continent=world.continents.find(c=>c.id===cell.continentId&&cell.isLand);clear();if(continent)setSelectedContinent(continent);
  };
  const selectedArea=useMemo(()=>{
    if(selectedRegion)return geometry.regions.find(r=>r.id===selectedRegion.id)?.area;
    if(selectedContinent)return geometry.continents.find(c=>c.id===selectedContinent.id)?.area;
    const ids=selectedNature?.cellIds??(selectedNode?world.cells.filter(c=>c.elementalSourceId===selectedNode.id).map(c=>c.id):undefined);
    if(ids?.length){const set=new Set(ids);return maskMapArea(world,i=>set.has(world.cells[i].id));}
  },[geometry,world,selectedRegion,selectedContinent,selectedNature,selectedNode]);
  useEffect(()=>{
    const city=world.cities.find(c=>c.id===focusCityId),place=world.greatPlaces.find(c=>c.id===focusGreatPlaceId),continent=world.continents.find(c=>c.id===focusContinentId),feature=nature.find(c=>c.id===focusNatureId),region=world.regions.find(c=>c.id===focusRegionId);
    const p=city?.pos??place?.pos??continent?.center??feature?.pos??region?.center;
    if(!p)return;
    clear();setGlobe(false);
    if(city)setSelectedCity(city);else if(place){setShowGreatPlaces(true);setSelectedGreatPlace(place);}else if(continent)setSelectedContinent(continent);else if(feature){setShowNature(true);setSelectedNature(feature);}else if(region){setShowBorders(true);setSelectedRegionId(region.id);}
    const el=viewportRef.current;if(!el)return;
    const frame=requestAnimationFrame(()=>{const scale=Math.min(el.clientWidth/world.width,el.clientHeight/world.height),z=Math.min(maxZoom,continent?1.6:2.75);setZoom(z);setPan({x:(world.width/2-p.x)*scale*z,y:(world.height/2-p.y)*scale*z});});
    return()=>cancelAnimationFrame(frame);
  },[focusCityId,focusGreatPlaceId,focusContinentId,focusNatureId,focusRegionId,world.seed]);

  const filteredCities=world.cities;

  const selectedCityRegion =
    selectedCity && selectedCity.regionId !== null
      ? world.regions.find((r) => r.id === selectedCity.regionId)
      : null;
  const selectedCityElem = selectedCity ? getElemental(selectedCity.elementalId) : null;
  const selectedCityIdeology = selectedCity
    ? IDEOLOGIES.find((i) => i.id === selectedCity.ideology)
    : null;
  const selectedCityReligion = selectedCity
    ? RELIGIONS.find((r) => r.id === selectedCity.religion)
    : null;
  const selectedCityRace = selectedCity ? RACES.find((r) => r.id === selectedCity.raceId) : null;
  const selectedCitySecRace =
    selectedCity && selectedCity.secondaryRaceId
      ? RACES.find((r) => r.id === selectedCity.secondaryRaceId)
      : null;
  const selectedCityEra = selectedCity ? ERAS.find((e) => e.id === selectedCity.eraId) : null;
  const selectedCityAlliances = selectedCity
    ? world.alliances.filter((al) => al.memberCityIds.includes(selectedCity.id))
    : [];

  return (
    <div className="w-full h-full min-h-0 px-2 sm:px-4 py-2">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:h-full min-h-0">
        {/* Left: Huge Interactive World Map Stage (8 cols) */}
        <div className="lg:col-span-8 flex flex-col min-h-[420px] sm:min-h-[520px] lg:h-full gap-2">
          <div className="relative flex flex-col flex-1 min-h-0 overflow-hidden rounded-xl border border-[#D4C39C] bg-[#EFE3C8]">
            {/* World Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-2 bg-[#FAF4E6] border-b border-[#DCCB9E] z-10">
              <div className="flex items-center gap-2.5 min-w-0">
                <h1 className="font-display text-xl sm:text-2xl font-bold text-[#1B1610] truncate">
                  Мир {world.worldName}
                </h1>
                <span className="hidden md:inline text-xs font-mono-tabular text-[#6B5A42]">
                  {world.cities.length} поселений · {world.regions.length} государств · {world.alliances.length} альянсов
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
                <div className="flex items-center p-0.5 rounded-lg border border-[#D5C39A] bg-[#EDE2C9]">
                  <button className={`px-2 py-1 text-xs rounded ${!globe?'bg-[#FAF6EC]':''}`} aria-pressed={!globe} onClick={()=>setGlobe(false)}>2D</button>
                  <button className={`px-2 py-1 text-xs rounded ${globe?'bg-[#FAF6EC]':''}`} aria-pressed={globe} onClick={()=>setGlobe(true)}>{translate("Глобус")}</button>
                </div>
                <button
                  type="button"
                  onClick={() => setCodexOpen(true)}
                  className="inline-flex items-center gap-1.5 min-h-[36px] sm:min-h-[30px] px-2.5 py-1 text-xs font-medium text-[#1B1610] bg-[#FAF6EC] border border-[#CBB68B] rounded-lg hover:bg-[#F3E9D2] transition-colors whitespace-nowrap"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  {translate("100 стихий")}
                </button>

                <MapExportMenu onExport={exportWorld}/>
              </div>
            </div>

            {/* Huge SVG World Map with Touch Gestures */}
            <div
              className={`relative flex-1 w-full overflow-hidden select-none touch-none ${
                isDragging ? 'cursor-grabbing' : 'cursor-grab'
              }`}
              style={{ backgroundColor: themeId === 'blueprint' ? '#061523' : '#264E6B' }}
              ref={viewportRef}
              tabIndex={0}
              aria-label="Карта: стрелки для перемещения, плюс и минус для масштаба, Home для сброса"
              onKeyDown={keyboardMap}
              onDoubleClick={e=>{ if(!globe&&!(e.target as Element).closest('button,input,select,a,[data-interactive="true"]'))zoomAt(e.clientX,e.clientY,1.4);}}
              onPointerDown={handlePointerDown}
              onPointerMove={e=>{handlePointerMove(e);inspect(e);}}
              onPointerLeave={()=>setHover([])}
              onPointerUp={e=>{handlePointerUp(e);inspect(e);}}
              onPointerCancel={handlePointerUp}
              onLostPointerCapture={handlePointerUp}
            >
              <svg
                ref={svgRef}
                viewBox={`0 0 ${world.width} ${world.height}`}
                className="w-full h-full block"
                style={{
                  display: globe?'none':undefined,
                  transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                  transformOrigin: 'center center',
                  transition: 'none',
                }}
              >
                <defs><clipPath id="world-land-clip"><path d={geometry.land.path} fillRule="evenodd"/></clipPath><linearGradient id="world-ocean" x1="0" y1="0" x2="0.8" y2="1"><stop stopColor={getCellFill("deep_ocean")}/><stop offset="1" stopColor={themeId==="blueprint"?"#041420":"#173d50"}/></linearGradient></defs>
                <rect width={world.width} height={world.height} fill="url(#world-ocean)"/>
                <path d={geometry.shallows.path} fill={getCellFill('shallow_sea')} fillRule="evenodd"/>
                <path d={geometry.land.path} fill={getCellFill('temperate_grassland')} fillRule="evenodd"/>
                <g clipPath="url(#world-land-clip)">
                  {geometry.biomes.map(({id,area})=><path key={id} d={area.path} fill={getCellFill(id)} fillRule="evenodd" stroke={getCellFill(id)} strokeWidth="1.1"/>)}
                  {themeId!=='blueprint'&&geometry.relief.map((r,i)=><path key={i} d={r.area.path} fill={r.kind==='light'?'#fff8db':r.kind==='highland'?'#877358':'#1d352c'} opacity={r.opacity} fillRule="evenodd" pointerEvents="none"/>)}
                  {showBorders&&geometry.regions.map(({id,area})=><path key={id} data-region-id={id} d={area.path} fill={world.regions.find(r=>r.id===id)?.color} fillOpacity=".10" stroke={world.regions.find(r=>r.id===id)?.color??'#5C4033'} strokeWidth="2.2" strokeDasharray="6 3" fillRule="evenodd"/>)}
                </g>
                {selectedArea&&<path data-selected-area="true" d={selectedArea.path} fill="#f6d371" fillOpacity=".35" stroke="#ffdf83" strokeWidth={2.5*markerScale/zoom} fillRule="evenodd" pointerEvents="none"/>}
                {/* 2. Rivers */}
                <g>
                  {world.rivers.map((riv, idx) => (
                    <path
                      key={`riv_${idx}`} data-map-info={nature[idx]?.name??"Река"} data-interactive={showNature?"true":undefined} onClick={()=>showNature&&nature[idx]&&selectNature(nature[idx])}
                      d={smoothPath(riv[0].x>riv[riv.length-1].x?[...riv].reverse():riv)}
                      fill="none"
                      stroke={selectedNature?.id===nature[idx]?.id?'#ffdf83':themeId === 'blueprint' ? '#38BDF8' : '#7CB5D3'}
                      strokeWidth={selectedNature?.id===nature[idx]?.id?5:3.2}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  ))}
                </g>

                <path d={geometry.land.path} fill="none" stroke={themeId==='blueprint'?'#60A5FA':'#334238'} strokeWidth="2.2"/>
                {/* 4B. Trade Routes & Oceanic Isolation Barriers */}
                {showTradeRoutes && (
                  <g>
                    {world.tradeRoutes.map((rt) => {
                      const a = world.cities.find((c) => c.id === rt.fromCityId);
                      const b = world.cities.find((c) => c.id === rt.toCityId);
                      if (!a || !b) return null;
                      const mx = (a.pos.x + b.pos.x) / 2;
                      const my = (a.pos.y + b.pos.y) / 2 + (rt.isMaritime ? 38 : -24);
                      return (
                        <g key={rt.id} data-interactive="true" onClick={()=>selectTrade(rt.id)} className="cursor-pointer" data-map-info={`Торговый путь: ${translate(rt.name)} · ${rt.goods} · ${rt.shipments?.reduce((s,x)=>s+x.quantity,0)??0} ед.`}>
                          <path
                            d={rt.path?.map((p,i)=>`${i?"L":"M"} ${p.x} ${p.y}`).join(" ")??`M ${a.pos.x} ${a.pos.y} Q ${mx} ${my} ${b.pos.x} ${b.pos.y}`}
                            fill="none"
                            stroke={selectedTradeId===rt.id?'#ffdf83':rt.blockedByIsolation ? '#DC2626' : rt.color}
                            strokeWidth={selectedTradeId===rt.id?5:rt.blockedByIsolation ? 2.2 : 2.5}
                            strokeDasharray={rt.blockedByIsolation ? '4 7' : '2 4'}
                            opacity={rt.blockedByIsolation ? 0.72 : 0.78}
                          />
                          {rt.blockedByIsolation && (
                            <g transform={`translate(${mx}, ${(a.pos.y + b.pos.y) / 2 + 18})`}>
                              <circle r="8" fill="#FAF6EC" stroke="#DC2626" strokeWidth="1.5" />
                              <line x1="-4" y1="-4" x2="4" y2="4" stroke="#DC2626" strokeWidth="1.8" />
                              <line x1="4" y1="-4" x2="-4" y2="4" stroke="#DC2626" strokeWidth="1.8" />
                            </g>
                          )}
                        </g>
                      );
                    })}
                  </g>
                )}

                {/* 5. Alliances Layer */}
                {showAlliances && (
                  <g>
                    {world.alliances.map((al) => {
                      const members = al.memberCityIds
                        .map((id) => world.cities.find((c) => c.id === id))
                        .filter((c): c is WorldCityPin => Boolean(c));
                      if (members.length < 2) return null;
                      const isSelAl = selectedAlliance?.id === al.id;
                      const lines: React.ReactNode[] = [];
                      for (let i = 0; i < members.length - 1; i++) {
                        const a = members[i];
                        const b = members[i + 1];
                        const mx = (a.pos.x + b.pos.x) / 2;
                        const my = (a.pos.y + b.pos.y) / 2 - 42;
                        lines.push(
                          <path
                            key={`${al.id}_${i}`} data-map-info={`Союз: ${translate(al.name)}`}
                            data-interactive="true"
                            onClick={() => {
                              clear();setSelectedAlliance(al);
                            }}
                            d={`M ${a.pos.x} ${a.pos.y} Q ${mx} ${my} ${b.pos.x} ${b.pos.y}`}
                            fill="none"
                            stroke={al.color}
                            strokeWidth={isSelAl ? 5 : 3.2}
                            strokeDasharray="10 6"
                            opacity={0.88}
                            className="cursor-pointer"
                          />
                        );
                      }
                      return <g key={al.id}>{lines}</g>;
                    })}
                  </g>
                )}

                {/* 6. Elemental Ley-Lines & Nodes */}
                {showLeyLines && (
                  <g>
                    {world.leyLines.map((ll, idx) => {
                      const el = getElemental(ll.elementalId);
                      return (
                        <line
                          key={`ley_${idx}`} data-interactive="true" onClick={()=>selectLey(idx)} className="cursor-pointer" data-map-info={`Магическая линия: ${translate(el.nameRu)}`}
                          x1={ll.from.x}
                          y1={ll.from.y}
                          x2={ll.to.x}
                          y2={ll.to.y}
                          stroke={selectedLeyIndex===idx?'#ffdf83':el.color}
                          strokeWidth={selectedLeyIndex===idx?5:2.2}
                          strokeDasharray="9 7"
                          opacity={0.58}
                        />
                      );
                    })}
                  </g>
                )}
                {showLabels&&<GeographicLabels labels={geographic} project={p=>p} scale={markerScale/zoom} showNature={showNature} selectedId={selectedNature?.id??selectedContinent?.id} onFeature={selectNature} onContinent={p=>{clear();setSelectedContinent(p);}}/>}
                <WorldMapObjects world={world} cities={filteredCities} nature={nature.filter(n=>n.kind!=='Река')} width={world.width} height={world.height}
                  project={p=>p} scale={markerScale/zoom} selectedId={selectedCity?.id??selectedGreatPlace?.id??selectedNode?.id??(selectedRegion?`region_${selectedRegion.id}`:undefined)}
                  layers={{labels:showLabels,places:showGreatPlaces,ley:showLeyLines,borders:showBorders,nature:showNature}} ink={theme.ink} halo={theme.labelBg}
                  onCity={p=>{clear();setSelectedCity(p);}} onPlace={p=>{clear();setSelectedGreatPlace(p);}} onNode={p=>{clear();setSelectedNode(p);}}
                  onContinent={p=>{clear();setSelectedContinent(p);}} onNature={selectNature} onRegion={selectRegion}/>
                {/* Ornate Double Frame */}
                <rect
                  pointerEvents="none"
                  x="14"
                  y="14"
                  width={world.width - 28}
                  height={world.height - 28}
                  fill="none"
                  stroke="#B4822C"
                  strokeOpacity={0.55}
                  strokeWidth="3"
                />
              </svg>
              {!globe&&<MapInspector ref={hover}/>}
              {globe&&<WorldGlobe svgRef={globeSvg} maxZoom={maxZoom} world={world} nature={nature} cities={filteredCities} selectedNature={selectedNature?.id} onNature={selectNature} onRegion={selectRegion} geometry={geometry} themeId={themeId}
                selectedCity={selectedCity?.id} selectedPlace={selectedGreatPlace?.id} selectedNode={selectedNode?.id} selectedContinent={selectedContinent?.id} selectedRegion={selectedRegion?.id} selectedArea={selectedArea} geographic={geographic} onGround={selectAt} onTrade={selectTrade} onLey={selectLey} selectedTrade={selectedTradeId??undefined} selectedLey={selectedLeyIndex??undefined}
                layers={{borders:showBorders,alliances:showAlliances,trade:showTradeRoutes,places:showGreatPlaces,ley:showLeyLines,labels:showLabels,nature:showNature}}
                onCity={city=>{clear();setSelectedCity(city);}}
                onPlace={place=>{clear();setSelectedGreatPlace(place);}}
                onNode={node=>{clear();setSelectedNode(node);}}
                onContinent={continent=>{clear();setSelectedContinent(continent);}}
                onAlliance={alliance=>{clear();setSelectedAlliance(alliance);}}/>}


              {/* Layer Toggles (Top Left) */}
              <div className="absolute top-2.5 left-2.5 flex flex-wrap items-center gap-1.5 z-20 max-w-[calc(100%-5rem)]">
                <button type="button" aria-pressed={showNature} onClick={()=>setShowNature(v=>!v)} className={`min-h-[36px] sm:min-h-[30px] px-2.5 py-1 text-xs rounded-md border ${showNature?"bg-[#FAF6EC] border-[#CBB68B]":"bg-[#FAF6EC]/75 border-transparent"}`}>{translate("Природа")}</button>
                <button
                  type="button"
                  onClick={() => setShowBorders((v) => !v)}
                  className={`min-h-[36px] sm:min-h-[30px] px-2.5 py-1 text-[11px] sm:text-xs font-medium rounded-md border transition-colors ${
                    showBorders
                      ? 'bg-[#FAF6EC] text-[#1B1610] border-[#CBB68B]'
                      : 'bg-[#FAF6EC]/75 text-[#6B5A42] border-transparent'
                  }`}
                >
                  {translate("Границы")}
                </button>
                <button
                  type="button"
                  onClick={() => setShowAlliances((v) => !v)}
                  className={`min-h-[36px] sm:min-h-[30px] px-2.5 py-1 text-[11px] sm:text-xs font-medium rounded-md border transition-colors ${
                    showAlliances
                      ? 'bg-[#FAF6EC] text-[#1B1610] border-[#CBB68B]'
                      : 'bg-[#FAF6EC]/75 text-[#6B5A42] border-transparent'
                  }`}
                >
                  {translate("Альянсы")}
                </button>
                <button
                  type="button"
                  onClick={() => setShowTradeRoutes((v) => !v)}
                  className={`min-h-[36px] sm:min-h-[30px] px-2.5 py-1 text-[11px] sm:text-xs font-medium rounded-md border transition-colors ${
                    showTradeRoutes
                      ? 'bg-[#FAF6EC] text-[#1B1610] border-[#CBB68B]'
                      : 'bg-[#FAF6EC]/75 text-[#6B5A42] border-transparent'
                  }`}
                >
                  {translate("Пути")}
                </button>
                <button
                  type="button"
                  onClick={() => setShowGreatPlaces((v) => !v)}
                  className={`min-h-[36px] sm:min-h-[30px] px-2.5 py-1 text-[11px] sm:text-xs font-medium rounded-md border transition-colors ${
                    showGreatPlaces
                      ? 'bg-[#FAF6EC] text-[#1B1610] border-[#CBB68B]'
                      : 'bg-[#FAF6EC]/75 text-[#6B5A42] border-transparent'
                  }`}
                >
                  {translate("Великие места")}
                </button>
                <button
                  type="button"
                  onClick={() => setShowLeyLines((v) => !v)}
                  className={`min-h-[36px] sm:min-h-[30px] px-2.5 py-1 text-[11px] sm:text-xs font-medium rounded-md border transition-colors ${
                    showLeyLines
                      ? 'bg-[#FAF6EC] text-[#1B1610] border-[#CBB68B]'
                      : 'bg-[#FAF6EC]/75 text-[#6B5A42] border-transparent'
                  }`}
                >
                  {translate("Лей-линии")}
                </button>
                <button
                  type="button"
                  onClick={() => setShowLabels((v) => !v)}
                  className={`min-h-[36px] sm:min-h-[30px] px-2.5 py-1 text-[11px] sm:text-xs font-medium rounded-md border transition-colors ${
                    showLabels
                      ? 'bg-[#FAF6EC] text-[#1B1610] border-[#CBB68B]'
                      : 'bg-[#FAF6EC]/75 text-[#6B5A42] border-transparent'
                  }`}
                >
                  {translate("Подписи")}
                </button>
              </div>

              {/* Zoom Controls (Bottom Right, >=40px touch buttons) */}
              <div style={{display:globe?'none':undefined}} className="absolute bottom-2.5 right-2.5 flex items-center gap-1 p-1 bg-[#FAF6EC]/95 border border-[#CBB68B] rounded-lg shadow-sm z-20">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.85, Number((z - 0.3).toFixed(2))))}
                  aria-label={translate("Уменьшить")}
                  className="min-w-[40px] min-h-[40px] sm:min-w-[30px] sm:min-h-[30px] flex items-center justify-center text-[#1B1610] hover:bg-[#EFE4CB] rounded-md"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="px-1.5 text-xs font-mono-tabular text-[#5C4B35] min-w-[44px] text-center">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(maxZoom, Number((z + 0.3).toFixed(2))))}
                  aria-label={translate("Увеличить")}
                  className="min-w-[40px] min-h-[40px] sm:min-w-[30px] sm:min-h-[30px] flex items-center justify-center text-[#1B1610] hover:bg-[#EFE4CB] rounded-md"
                >
                  <Plus className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setZoom(1.1);
                    setPan({ x: 0, y: 0 });
                  }}
                  aria-label="Сбросить"
                  className="min-w-[40px] min-h-[40px] sm:min-w-[30px] sm:min-h-[30px] flex items-center justify-center text-[#1B1610] hover:bg-[#EFE4CB] rounded-md"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Legend Strip: Biomes + Icon Key */}
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 px-3 py-2 bg-[#FAF6EC] border border-[#D4C39C] rounded-xl text-[11px] text-[#5C4B35]">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 max-h-24 overflow-y-auto">
              {presentBiomes.map((b) => (
                <span key={b.id} className="inline-flex items-center gap-1.5">
                  <span
                    className="w-2.5 h-2.5 rounded-xs border border-black/20"
                    style={{ backgroundColor: getCellFill(b.id) }}
                  />
                  {translate(b.name)}
                </span>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[#1B1610] font-medium">
              <span>{translate("★ Столица")}</span>
              <span>{translate("◆ Полис")}</span>
              <span>{translate("■ Город")}</span>
              <span>{translate("▲ Село")}</span>
              <span>{translate("△ Племя")}</span>
              <span>{translate("❖ Великое место")}</span>
              {onNavigate && (
                <CrossLink
                  label="Весь каталог знаков"
                  onClick={() => onNavigate({ tab: 'catalog', category: 'symbols' })}
                />
              )}
            </div>
          </div>
        </div>

        {/* Right: Fantasy World, Heraldry, Science & Alliances Inspector (4 cols) */}
        <aside className="lg:col-span-4 flex flex-col lg:h-full min-h-0 bg-[#FAF6EC] border border-[#D4C39C] rounded-xl overflow-hidden">
          <div className="p-3.5 sm:p-4 border-b border-[#E4D5B7] flex items-center justify-between gap-2 bg-[#F5ECD7]">
            <div>
              <div className="text-xs text-[#6B5A42]">{translate("Предпросмотр")}</div>
              <h2 className="font-display text-xl font-bold text-[#1B1610]">{world.worldName}</h2>
            </div>
            {(selectedCity||selectedRegion||selectedNode||selectedAlliance||selectedGreatPlace||selectedContinent||selectedNature||selectedTrade||selectedLey)&&<button className="p-2 rounded hover:bg-[#EFE4CB]" aria-label={translate("Закрыть")} onClick={clear}><X size={18}/></button>}
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-5 atelier-scroll">
            {!selectedCity&&!selectedRegion&&!selectedNode&&!selectedAlliance&&!selectedGreatPlace&&!selectedContinent&&!selectedNature&&!selectedTrade&&!selectedLey&&<p className="text-sm text-[#6B5A42]">{translate("Выберите объект на карте")}</p>}
            {selectedTrade&&<section className="space-y-3"><h3 className="font-display text-xl font-bold">{selectedTrade.name}</h3><p className="text-sm">{selectedTrade.isMaritime?'Морской путь':'Сухопутный путь'} · {selectedTrade.distance?.toFixed(0)??'—'}</p><p className="text-sm">{selectedTrade.goods}</p><p className="text-sm">Вместимость: {selectedTrade.capacity??0} · Поставлено: {selectedTrade.shipments?.reduce((n,s)=>n+s.quantity,0)??0}</p>{!!selectedTrade.shipments?.some(s=>(s.legs??0)>1)&&<p className="text-xs text-[#6B5A42]">{translate("Транзит")}: {selectedTrade.shipments.filter(s=>(s.legs??0)>1).reduce((n,s)=>n+s.quantity,0)} {translate("ед.")}</p>}<div className="flex flex-wrap gap-2">{[selectedTrade.fromCityId,selectedTrade.toCityId].map(id=>{const c=world.cities.find(c=>c.id===id);return c&&<CrossLink key={id} label={c.name} onClick={()=>{clear();setSelectedCity(c);}}/>;})}</div></section>}
            {selectedLey&&<section className="space-y-3"><h3 className="font-display text-xl font-bold">Магическая линия</h3><p className="text-sm">{getElemental(selectedLey.elementalId).nameRu}</p><p className="text-sm">{getElemental(selectedLey.elementalId).urbanTrait}</p>{onNavigate&&<CrossLink label="Стихия в каталоге" onClick={()=>onNavigate({tab:'catalog',category:'elementals',itemId:selectedLey.elementalId})}/>}</section>}
            {selectedRegion&&<section className="space-y-4">
              <div className="flex items-center gap-3"><HeraldryEmblem spec={selectedRegion.heraldry} size={48}/><HeraldryEmblem spec={selectedRegion.heraldry} variant="flag" size={48}/><div><h3 className="font-display font-bold text-xl">{selectedRegion.name}</h3><p className="text-xs text-[#6B5A42]">{selectedRegion.polityType==='state'?'Государство':'Город-государство'}</p></div></div>
              <dl className="grid grid-cols-2 gap-3 text-sm border-y border-[#DFCEAA] py-3">
                <div><dt className="text-xs text-[#6B5A42]">{translate("Жители")}</dt><dd>{world.cities.filter(c=>c.regionId===selectedRegion.id).reduce((n,c)=>n+(c.population??0),0).toLocaleString()}</dd></div>
                <div><dt className="text-xs text-[#6B5A42]">{translate("Поселения")}</dt><dd>{world.cities.filter(c=>c.regionId===selectedRegion.id).length}</dd></div>
                <div><dt className="text-xs text-[#6B5A42]">{translate("Столица")}</dt><dd>{world.cities.find(c=>c.id===selectedRegion.capitalCityId)?.name??'—'}</dd></div>
                <div><dt className="text-xs text-[#6B5A42]">{translate("Стабильность")}</dt><dd>{Math.round((selectedRegion.stability??0)*100)}%</dd></div>
                <div><dt className="text-xs text-[#6B5A42]">{translate("Идеология")}</dt><dd>{translate(IDEOLOGIES.find(x=>x.id===selectedRegion.ideology)?.name)}</dd></div>
                <div><dt className="text-xs text-[#6B5A42]">{translate("Религия")}</dt><dd>{translate(RELIGIONS.find(x=>x.id===selectedRegion.religion)?.name)}</dd></div>
                {selectedRegion.budget&&<><div><dt className="text-xs text-[#6B5A42]">{translate("Государственная казна")}</dt><dd>{selectedRegion.budget.closing.toLocaleString()} {translate("м.")}</dd></div><div><dt className="text-xs text-[#6B5A42]">{translate("Интеграция поселений")}</dt><dd>{Math.round((selectedRegion.integration??0)*100)}%</dd></div><div><dt className="text-xs text-[#6B5A42]">{translate("Военная готовность")}</dt><dd>{Math.round(selectedRegion.budget.readiness*100)}%</dd></div><div><dt className="text-xs text-[#6B5A42]">{translate("Инфраструктура")}</dt><dd>{Math.round(selectedRegion.budget.infrastructure*100)}%</dd></div></>}
              </dl>
              <button className="w-full py-2.5 rounded-lg text-sm bg-[#854D0E] text-white" onClick={()=>onNavigate?.({tab:'states',regionId:selectedRegion.id})}>{translate("Подробнее о государстве")}</button>
            </section>}
            {selectedNature&&<section className="p-3 rounded-lg border border-[#CBB68B] bg-[#F5ECD7] space-y-2"><div className="flex justify-between gap-2"><h3 className="font-display text-xl font-bold">{translate(selectedNature.name)}</h3><button aria-label={translate("Закрыть")}  onClick={()=>setSelectedNature(null)}><X size={16}/></button></div><p className="text-xs">{selectedNature.description}</p><p className="text-xs text-[#6B5A42]">{translate(BIOMES[selectedNature.biome]?.name)}</p></section>}
            {/* Selected Settlement Card */}
            {selectedCity && (
              <section className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-[#854D0E]">
                      {POLITY_LABELS[selectedCity.polityType].name} · {selectedCity.foundedYear} г.
                    </div>
                    <h3 className="font-display text-2xl font-bold text-[#1B1610] mt-0.5 truncate">
                      {translate(selectedCity.name)}
                    </h3>
                    <div className="text-xs text-[#5C4B35] mt-0.5 flex flex-wrap items-center gap-x-2">
                      <span>
                        {selectedCityRegion
                          ? <button className="underline decoration-dotted text-[#854D0E]" onClick={()=>selectRegion(selectedCityRegion.id)}>Государство: {translate(selectedCityRegion.name)}</button>
                          : selectedCity.polityType === 'city_state'
                          ? 'Суверенный город-государство'
                          : 'Свободное поселение без привязки к государству'}
                      </span>
                      {onNavigate && (
                        <CrossLink
                          label={selectedCity.continentName}
                          onClick={() =>
                            onNavigate({
                              tab: 'catalog',
                              category: 'continents',
                              itemId: selectedCity.continentId,
                            })
                          }
                        />
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <HeraldryEmblem spec={selectedCity.heraldry} variant="shield" size={40} />
                    <HeraldryEmblem spec={selectedCity.heraldry} variant="flag" size={34} />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-y-2 gap-x-3 text-xs py-2.5 border-y border-[#E6D9BD]">
                  <div>
                    <span className="text-[#6B5A42]">{translate("Раса:")}</span>{' '}
                    {onNavigate && selectedCityRace ? (
                      <CrossLink
                        tone="indigo"
                        label={translate(selectedCityRace.name)}
                        onClick={() =>
                          onNavigate({
                            tab: 'catalog',
                            category: 'races',
                            itemId: selectedCityRace.id,
                          })
                        }
                      />
                    ) : (
                      <span className="font-medium text-[#1B1610]">{selectedCityRace?.name}</span>
                    )}
                    {selectedCitySecRace&&<> + {onNavigate?<CrossLink tone="indigo" label={translate(selectedCitySecRace.pluralName)} onClick={()=>onNavigate({tab:'catalog',category:'races',itemId:selectedCitySecRace.id})}/>:translate(selectedCitySecRace.pluralName)}</>}
                  </div>
                  <div>
                    <span className="text-[#6B5A42]">{translate("Эпоха:")}</span>{' '}
                    {onNavigate && selectedCityEra ? (
                      <CrossLink
                        label={translate(selectedCityEra.shortName)}
                        onClick={() =>
                          onNavigate({
                            tab: 'catalog',
                            category: 'eras',
                            itemId: selectedCityEra.id,
                          })
                        }
                      />
                    ) : (
                      <span className="font-medium text-[#1B1610]">{selectedCityEra?.shortName}</span>
                    )}
                  </div>
                  <div>
                    <span className="text-[#6B5A42]">{translate("Идеология:")}</span>{' '}
                    {onNavigate && selectedCityIdeology ? (
                      <CrossLink
                        tone="indigo"
                        label={translate(selectedCityIdeology.shortName)}
                        onClick={() =>
                          onNavigate({
                            tab: 'catalog',
                            category: 'ideologies',
                            itemId: selectedCityIdeology.id,
                          })
                        }
                      />
                    ) : (
                      <span className="font-medium text-[#1B1610]">
                        {selectedCityIdeology?.shortName}
                      </span>
                    )}
                  </div>
                  <div>
                    <span className="text-[#6B5A42]">{translate("Религия:")}</span>{' '}
                    {onNavigate && selectedCityReligion ? (
                      <CrossLink
                        tone="rust"
                        label={translate(selectedCityReligion.shortName)}
                        onClick={() =>
                          onNavigate({
                            tab: 'scriptures',
                            religionId: selectedCityReligion.id,
                            elementalId: selectedCity.elementalId,
                            raceId: selectedCity.raceId,
                          })
                        }
                      />
                    ) : (
                      <span className="font-medium text-[#1B1610]">
                        {selectedCityReligion?.shortName}
                      </span>
                    )}
                  </div>
                </div>

                {/* Causal highlights */}
                {selectedCity.causalHighlights.length > 0 && (
                  <div className="p-2.5 rounded-lg bg-[#FAF6EC] border border-[#DFCEAA] text-xs space-y-1">
                    <div className="font-semibold text-[#9A3412] flex items-center justify-between">
                      <span>Причины и последствия ({selectedCity.rebellionScore}% мятеж)</span>
                      {onNavigate && (
                        <CrossLink
                          label={translate("Механики")}
                          onClick={() => onNavigate({ tab: 'catalog', category: 'causality' })}
                        />
                      )}
                    </div>
                    {selectedCity.causalHighlights.slice(0, 2).map((cf) => (
                      <div key={cf.id} className="text-[11px] text-[#3B2F21]">
                        <strong>{cf.title}:</strong> {cf.mapEffect}
                      </div>
                    ))}
                  </div>
                )}

                {/* Science & Literacy status */}
                <div className="p-2.5 rounded-lg bg-[#F3E9D2] border border-[#DECBA1] text-xs space-y-1">
                  <div className="font-semibold text-[#1B1610] flex items-center gap-1.5">
                    <GraduationCap className="w-3.5 h-3.5 text-[#854D0E]" />
                    {selectedCity.science.allowed
                      ? `${selectedCity.science.institutionName} (${selectedCity.science.literacyPercent}% грам.)`
                      : `Учёба: ${selectedCity.science.levelLabel}`}
                  </div>
                  <p className="text-[#4E3E2A] leading-relaxed">
                    {selectedCity.science.allowed
                      ? `${selectedCity.science.primaryField}. ${selectedCity.science.discoveryNote}`
                      : selectedCity.science.discoveryNote}
                  </p>
                </div>

                {/* Alliances */}
                {selectedCityAlliances.length > 0 && (
                  <div className="text-xs space-y-1.5">
                    <div className="font-semibold text-[#1B1610] flex items-center gap-1.5">
                      <Handshake className="w-3.5 h-3.5 text-[#854D0E]" />
                      Союзы и альянсы ({selectedCityAlliances.length})
                    </div>
                    {selectedCityAlliances.map((al) => (
                      <div
                        key={al.id}
                        className="p-2 rounded-lg bg-[#FAF6EC] border border-[#DFCEAA]"
                      >
                        <div className="font-semibold text-[#1B1610] flex items-center gap-1.5">
                          <span
                            className="w-2.5 h-2.5 rounded-xs"
                            style={{ backgroundColor: al.color }}
                          />
                          {translate(al.name)} · {translate(al.kindLabel)}
                        </div>
                        <p className="text-[11px] text-[#5C4B35] mt-0.5">{al.treatyText}</p>
                      </div>
                    ))}
                  </div>
                )}

                {selectedCityElem && (
                  <div className="text-xs leading-relaxed text-[#3B2F21]">
                    <div className="font-semibold text-[#1B1610] flex items-center gap-1.5 mb-0.5">
                      <span
                        className="w-2.5 h-2.5 rounded-xs"
                        style={{ backgroundColor: selectedCityElem.color }}
                      />
                      {onNavigate ? (
                        <CrossLink
                          tone="emerald"
                          prefix="Стихия:"
                          label={`${translate(selectedCityElem.nameRu)} (${selectedCityElem.nameEn})`}
                          onClick={() =>
                            onNavigate({
                              tab: 'catalog',
                              category: 'elementals',
                              itemId: selectedCityElem.id,
                            })
                          }
                        />
                      ) : (
                        <span>
                          Стихия: {translate(selectedCityElem.nameRu)} ({selectedCityElem.nameEn})
                        </span>
                      )}
                    </div>
                    <p>{selectedCityElem.urbanTrait}</p>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => onOpenCity(selectedCity)}
                  className="w-full min-h-[44px] py-2.5 px-4 text-xs font-semibold text-white bg-[#854D0E] rounded-lg hover:bg-[#713F12] transition-colors"
                >
                  {translate("Открыть подробный план и гимн")}
                </button>
              </section>
            )}

            {/* Selected Great Place Card */}
            {selectedGreatPlace && (
              <section className="space-y-2.5 p-3 rounded-lg bg-[#F3E9D2] border border-[#CBB68B]">
                <div className="text-xs font-semibold text-[#9A3412]">
                  {translate(selectedGreatPlace.kindLabel)} · {translate(selectedGreatPlace.statusLabel)}
                </div>
                <h3 className="font-display text-2xl font-bold text-[#1B1610]">
                  {translate(selectedGreatPlace.name)}
                </h3>
                <p className="text-xs text-[#3B2F21] leading-relaxed">
                  {selectedGreatPlace.description}
                </p>
                <p className="text-xs text-[#5C4B35] italic leading-relaxed">
                  {selectedGreatPlace.historyNote}
                </p>
                <div className="text-xs text-[#713F12] bg-[#FAF6EC] p-2 rounded-lg border border-[#E0CFA8]">
                  <strong>{translate("Причинное влияние:")}</strong> {selectedGreatPlace.causalImpact}
                </div>
                {onNavigate && (
                  <div className="flex flex-wrap gap-3 text-xs pt-1">
                    <CrossLink
                      label="Все великие места (включая утраченные)"
                      onClick={() =>
                        onNavigate({
                          tab: 'catalog',
                          category: 'great_places',
                          itemId: selectedGreatPlace.id,
                        })
                      }
                    />
                  </div>
                )}
              </section>
            )}

            {/* Selected Continent Card */}
            {selectedContinent && (
              <section className="space-y-2.5 p-3 rounded-lg bg-[#F3E9D2] border border-[#CBB68B]">
                <div className="text-xs font-semibold text-[#854D0E]">
                  {selectedContinent.kind==='island'?'Остров':'Континент'} · {selectedContinent.separationEra}
                </div>
                <h3 className="font-display text-2xl font-bold text-[#1B1610]">
                  {translate(selectedContinent.name)}
                </h3>
                <p className="text-xs text-[#3B2F21] leading-relaxed">
                  {selectedContinent.separationCause}
                </p>
                <p className="text-xs text-[#5C4B35] leading-relaxed">
                  <strong>{translate("Самобытность:")}</strong> {selectedContinent.culturalDivergence}
                </p>
                {onNavigate && (
                  <CrossLink
                    label="Подробнее в Каталоге континентов"
                    onClick={() =>
                      onNavigate({
                        tab: 'catalog',
                        category: 'continents',
                        itemId: selectedContinent.id,
                      })
                    }
                  />
                )}
              </section>
            )}

            {/* Selected Alliance Card */}
            {selectedAlliance && (
              <section className="space-y-2.5 p-3 rounded-lg bg-[#F3E9D2] border border-[#CBB68B]">
                <div className="text-xs text-[#6B5A42]">{translate(selectedAlliance.kindLabel)}</div>
                <h3 className="font-display text-2xl font-bold text-[#1B1610] flex items-center gap-2">
                  <span
                    className="w-3.5 h-3.5 rounded-xs"
                    style={{ backgroundColor: selectedAlliance.color }}
                  />
                  {translate(selectedAlliance.name)}
                </h3>
                <p className="text-xs text-[#3B2F21] leading-relaxed">
                  {selectedAlliance.treatyText}
                </p>
                <div className="text-[11px] text-[#6B5A42]">
                  Основание союза: {selectedAlliance.reason}
                </div>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {selectedAlliance.memberCityIds.map((id) => {
                    const m = world.cities.find((c) => c.id === id);
                    if (!m) return null;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          setSelectedAlliance(null);
                          setSelectedCity(m);
                        }}
                        className="min-h-[36px] px-2.5 py-1 text-xs font-medium bg-[#FAF6EC] border border-[#CBB68B] rounded-md text-[#1B1610] hover:bg-white"
                      >
                        {translate(m.name)}
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Selected Elemental Node Card */}
            {selectedNode && (
              <section className="space-y-2">
                {(() => {
                  const el = getElemental(selectedNode.elementalId);
                  return (
                    <>
                      <div className="text-xs text-[#6B5A42]">{translate("Источник стихийной силы")}</div>
                      <h3 className="font-display text-2xl font-bold text-[#1B1610] flex items-center gap-2">
                        <span
                          className="w-3.5 h-3.5 rounded-xs"
                          style={{ backgroundColor: el.color }}
                        />
                        {translate(el.nameRu)} ({el.nameEn})
                      </h3>
                      <p className="text-xs font-medium text-[#5C4B35]">{el.epithet}</p>
                      <p className="text-xs leading-relaxed text-[#3B2F21]">
                        {el.urbanTrait} {world.cells.some(c=>c.elementalSourceId===selectedNode.id)?'Исток образует собственную стихийную область.':'Исток не образует отдельной стихийной области.'}
                      </p>
                      {onNavigate && (
                        <CrossLink
                          label="Открыть статью о стихии в Каталоге"
                          onClick={() =>
                            onNavigate({
                              tab: 'catalog',
                              category: 'elementals',
                              itemId: el.id,
                            })
                          }
                        />
                      )}
                    </>
                  );
                })()}
              </section>
            )}

          </div>
        </aside>
      </div>

      {/* Modal: Codex of 100 Elementals */}
      {codexOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-[#FAF6EC] border border-[#CBB68B] rounded-xl max-w-4xl w-full max-h-[88vh] flex flex-col overflow-hidden shadow-xl">
            <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-[#E4D5B7] bg-[#F5ECD7]">
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1B1610]">
                  {translate("Кодекс ста стихий и первосил")}
                </h2>
                <p className="text-xs text-[#6B5A42]">
                  Полный свод элементалей, питающих биомы мира, священные тексты и планировку поселений.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCodexOpen(false)}
                aria-label="Закрыть кодекс"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center text-[#5C4B35] hover:text-[#1B1610] rounded-lg hover:bg-[#EAE0C5]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-5 grid grid-cols-1 gap-6 atelier-scroll">
              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#1B1610]">
                  Толкование стихий для градостроения ({ELEMENTALS.length})
                </div>
                <div className="max-h-[480px] overflow-y-auto pr-2 space-y-2 atelier-scroll">
                  {ELEMENTALS.map((el) => (
                    <div
                      key={el.id}
                      className="p-2.5 rounded-lg bg-[#F5ECD7] border border-[#E2D2AF]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#1B1610] flex items-center gap-1.5">
                          <span
                            className="w-2.5 h-2.5 rounded-xs"
                            style={{ backgroundColor: el.color }}
                          />
                          {translate(el.nameRu)} · {el.nameEn}
                        </span>
                        <span className="text-[11px] text-[#6B5A42]">
                          {translate(BIOMES[el.biomeAffinity].name)}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#4E3E2A] mt-1 leading-relaxed">
                        {el.urbanTrait}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
