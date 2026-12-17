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
  onNewWorld: () => void;
  onOpenCity: (pin: WorldCityPin) => void;
  onNavigate?: (target: NavTarget) => void;
  activeCityId?: string;
  focusCityId?: string;
  focusGreatPlaceId?: string;
  focusContinentId?: string;
}

function ptsToAttr(pts: Point2D[]): string {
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
  onNewWorld,
  onOpenCity,
  onNavigate,
  activeCityId,
  focusCityId,
  focusGreatPlaceId,
  focusContinentId,
}) => {
  const WORLD_COLS = world.cols;
  const WORLD_ROWS = world.rows;
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [zoom, setZoom] = useState(1.1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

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
  const [polityFilter, setPolityFilter] = useState<PolityType | 'all'>('all');

  const [selectedCity, setSelectedCity] = useState<WorldCityPin | null>(
    () => world.cities.find((c) => c.id === activeCityId) || world.cities[0] || null
  );
  const [selectedNode, setSelectedNode] = useState<ElementalNode | null>(null);
  const [selectedAlliance, setSelectedAlliance] = useState<WorldAlliance | null>(null);
  const [selectedGreatPlace, setSelectedGreatPlace] = useState<WorldGreatPlace | null>(null);
  const [selectedContinent, setSelectedContinent] = useState<WorldContinent | null>(null);
  const [codexOpen, setCodexOpen] = useState(false);

  useEffect(() => {
    setSelectedCity(prev => prev ? world.cities.find(c=>c.id===prev.id)??null : null);
    setSelectedNode(prev=>prev?world.elementalNodes.find(c=>c.id===prev.id)??null:null);
    setSelectedAlliance(prev=>prev?world.alliances.find(c=>c.id===prev.id)??null:null);
    setSelectedGreatPlace(prev=>prev?world.greatPlaces.find(c=>c.id===prev.id)??null:null);
    setSelectedContinent(prev=>prev?world.continents.find(c=>c.id===prev.id)??null:null);
  },[world]);

  useEffect(() => {
    if (focusCityId) {
      const found = world.cities.find((c) => c.id === focusCityId);
      if (found) {
        setSelectedNode(null);
        setSelectedAlliance(null);
        setSelectedGreatPlace(null);
        setSelectedContinent(null);
        setSelectedCity(found);
      }
    }
  }, [focusCityId, world.cities]);

  useEffect(() => {
    if (focusGreatPlaceId) {
      const gp = world.greatPlaces.find((g) => g.id === focusGreatPlaceId);
      if (gp) {
        setSelectedCity(null);
        setSelectedNode(null);
        setSelectedAlliance(null);
        setSelectedContinent(null);
        setSelectedGreatPlace(gp);
      }
    }
  }, [focusGreatPlaceId, world.greatPlaces]);

  useEffect(() => {
    if (focusContinentId) {
      const ct = world.continents.find((c) => c.id === focusContinentId);
      if (ct) {
        setSelectedCity(null);
        setSelectedNode(null);
        setSelectedAlliance(null);
        setSelectedGreatPlace(null);
        setSelectedContinent(ct);
      }
    }
  }, [focusContinentId, world.continents]);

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

  // Coastlines & Political Borders across huge WORLD_COLS x WORLD_ROWS grid
  const { coastlines, realmBorders } = useMemo(() => {
    const coast: [Point2D, Point2D][] = [];
    const borders: { a: Point2D; b: Point2D; color: string }[] = [];

    for (let r = 0; r < WORLD_ROWS; r++) {
      for (let c = 0; c < WORLD_COLS; c++) {
        const cell = world.cells[r * WORLD_COLS + c];
        if (!cell) continue;
        if (c + 1 < WORLD_COLS) {
          const right = world.cells[r * WORLD_COLS + (c + 1)];
          if (right) {
            if (cell.isLand !== right.isLand) {
              coast.push([cell.polygon[1], cell.polygon[2]]);
            } else if (
              cell.isLand &&
              right.isLand &&
              cell.regionId !== right.regionId &&
              (cell.regionId !== null || right.regionId !== null)
            ) {
              const rg = world.regions.find(
                (x) => x.id === (cell.regionId !== null ? cell.regionId : right.regionId)
              );
              borders.push({
                a: cell.polygon[1],
                b: cell.polygon[2],
                color: rg?.color || '#5C4033',
              });
            }
          }
        }
        if (r + 1 < WORLD_ROWS) {
          const bottom = world.cells[(r + 1) * WORLD_COLS + c];
          if (bottom) {
            if (cell.isLand !== bottom.isLand) {
              coast.push([cell.polygon[3], cell.polygon[2]]);
            } else if (
              cell.isLand &&
              bottom.isLand &&
              cell.regionId !== bottom.regionId &&
              (cell.regionId !== null || bottom.regionId !== null)
            ) {
              const rg = world.regions.find(
                (x) => x.id === (cell.regionId !== null ? cell.regionId : bottom.regionId)
              );
              borders.push({
                a: cell.polygon[3],
                b: cell.polygon[2],
                color: rg?.color || '#5C4033',
              });
            }
          }
        }
      }
    }
    return { coastlines: coast, realmBorders: borders };
  }, [world]);

  const getCellFill = (biome: WorldBiomeId) => {
    const meta = BIOMES[biome];
    if (themeId === 'blueprint') return meta.blueprintColor;
    if (themeId === 'atlas') return meta.atlasColor;
    return meta.color;
  };

  const viewportRef=useRef<HTMLDivElement>(null);
  const zoomAt=(x:number,y:number,factor:number)=>{
    const element=viewportRef.current;if(!element)return;
    const rect=element.getBoundingClientRect();
    const next=Math.max(0.85,Math.min(4.2,zoom*factor));
    const ratio=next/zoom;
    const px=x-rect.left-rect.width/2,py=y-rect.top-rect.height/2;
    setPan({x:px-(px-pan.x)*ratio,y:py-(py-pan.y)*ratio});
    setZoom(next);
  };
  useEffect(()=>{

    const element=viewportRef.current;if(!element)return;
    const wheel=(e:WheelEvent)=>{e.preventDefault();zoomAt(e.clientX,e.clientY,Math.exp(-e.deltaY*0.0015));};
    element.addEventListener('wheel',wheel,{passive:false});
    return()=>element.removeEventListener('wheel',wheel);
  },[zoom,pan]);
  const keyboardMap=(e:React.KeyboardEvent<HTMLDivElement>)=>{

    if(e.target!==e.currentTarget)return;
    const move={ArrowLeft:[60,0],ArrowRight:[-60,0],ArrowUp:[0,60],ArrowDown:[0,-60]}[e.key];
    if(move){e.preventDefault();setPan(p=>({x:p.x+move[0],y:p.y+move[1]}));}
    if(e.key==='+'||e.key==='='||e.key==='-'){e.preventDefault();setZoom(z=>Math.max(0.85,Math.min(4.2,z*(e.key==='-'?0.8:1.25))));}
    if(e.key==='Home'){e.preventDefault();setZoom(1);setPan({x:0,y:0});}
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button!==0 || (e.target as Element).closest('[data-interactive="true"]')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    activePointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointers.current.size === 1) {
      setIsDragging(true);
      gestureRef.current.startX = e.clientX;
      gestureRef.current.startY = e.clientY;
      gestureRef.current.panX = pan.x;
      gestureRef.current.panY = pan.y;
    } else if (activePointers.current.size === 2) {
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
        Math.min(4.2, Number((gestureRef.current.pinchStartZoom * scale).toFixed(2)))
      );
      setZoom(nextZoom);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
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

  const exportWorldSvg = () => {
    if (!svgRef.current) return;
    const serializer = new XMLSerializer();
    const source = serializer.serializeToString(svgRef.current);
    const blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${world.worldName.toLowerCase()}_world_map.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredCities = useMemo(() => {
    if (polityFilter === 'all') return world.cities;
    return world.cities.filter((c) => c.polityType === polityFilter);
  }, [world.cities, polityFilter]);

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
    <div className="max-w-[1440px] mx-auto px-3 sm:px-6 py-3 sm:py-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:h-[calc(100vh-5.5rem)]">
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
                  {world.cols}×{world.rows} ячеек · {world.cities.length} поселений · {world.alliances.length} альянсов
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
                <div className="flex items-center p-0.5 bg-[#EDE2C9] rounded-lg border border-[#D5C39A]">
                  {MAP_THEMES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onThemeChange(t.id)}
                      className={`min-h-[36px] sm:min-h-[30px] px-2 sm:px-2.5 py-1 text-[11px] sm:text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        themeId === t.id
                          ? 'bg-[#FAF6EC] text-[#1B1610] shadow-xs'
                          : 'text-[#6B5A42] hover:text-[#1B1610]'
                      }`}
                    >
                      {t.id === 'parchment' ? 'Пергамент' : t.id === 'blueprint' ? 'Синька' : 'Атлас'}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setCodexOpen(true)}
                  className="inline-flex items-center gap-1.5 min-h-[36px] sm:min-h-[30px] px-2.5 py-1 text-xs font-medium text-[#1B1610] bg-[#FAF6EC] border border-[#CBB68B] rounded-lg hover:bg-[#F3E9D2] transition-colors whitespace-nowrap"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  100 стихий
                </button>

                <button
                  type="button"
                  onClick={exportWorldSvg}
                  className="hidden sm:inline-flex items-center gap-1 min-h-[30px] px-2.5 py-1 text-xs font-medium text-[#1B1610] bg-[#FAF6EC] border border-[#CBB68B] rounded-lg hover:bg-[#F3E9D2] transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  SVG
                </button>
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
              onDoubleClick={e=>{ if(!(e.target as Element).closest('[data-interactive="true"]'))zoomAt(e.clientX,e.clientY,1.4);}}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onLostPointerCapture={handlePointerUp}
            >
              <svg
                ref={svgRef}
                viewBox={`0 0 ${world.width} ${world.height}`}
                className="w-full h-full block"
                style={{
                  transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                  transformOrigin: 'center center',
                  transition: 'none',
                }}
              >
                {/* 1. Biome Cells */}
                <g>
                  {world.cells.map((cell) => {
                    const fill = getCellFill(cell.biome);
                    return (
                      <polygon
                        key={cell.id}
                        points={ptsToAttr(cell.polygon)}
                        fill={fill}
                        stroke={fill}
                        strokeWidth="0.9"
                      />
                    );
                  })}
                </g>

                {/* 2. Rivers */}
                <g>
                  {world.rivers.map((riv, idx) => (
                    <path
                      key={`riv_${idx}`}
                      d={smoothPath(riv)}
                      fill="none"
                      stroke={themeId === 'blueprint' ? '#38BDF8' : '#7CB5D3'}
                      strokeWidth="3.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  ))}
                </g>

                {/* 3. Coastlines */}
                <g>
                  {coastlines.map(([a, b], idx) => (
                    <line
                      key={`cst_${idx}`}
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      stroke={themeId === 'blueprint' ? '#60A5FA' : '#211810'}
                      strokeWidth="2"
                      strokeOpacity={0.75}
                    />
                  ))}
                </g>

                {/* 4. Political Borders */}
                {showBorders && (
                  <g>
                    {realmBorders.map((br, idx) => (
                      <line
                        key={`rb_${idx}`}
                        x1={br.a.x}
                        y1={br.a.y}
                        x2={br.b.x}
                        y2={br.b.y}
                        stroke={br.color}
                        strokeWidth="3.5"
                        strokeDasharray="8 5"
                        strokeOpacity={0.85}
                      />
                    ))}
                  </g>
                )}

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
                        <g key={rt.id}>
                          <path
                            d={`M ${a.pos.x} ${a.pos.y} Q ${mx} ${my} ${b.pos.x} ${b.pos.y}`}
                            fill="none"
                            stroke={rt.blockedByIsolation ? '#DC2626' : rt.color}
                            strokeWidth={rt.blockedByIsolation ? 2.2 : 2.5}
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
                            key={`${al.id}_${i}`}
                            data-interactive="true"
                            onClick={() => {
                              setSelectedCity(null);
                              setSelectedNode(null);
                              setSelectedGreatPlace(null);
                              setSelectedContinent(null);
                              setSelectedAlliance(al);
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
                          key={`ley_${idx}`}
                          x1={ll.from.x}
                          y1={ll.from.y}
                          x2={ll.to.x}
                          y2={ll.to.y}
                          stroke={el.color}
                          strokeWidth="2.2"
                          strokeDasharray="9 7"
                          opacity={0.58}
                        />
                      );
                    })}
                    {world.elementalNodes.map((node) => {
                      const el = getElemental(node.elementalId);
                      const isSel = selectedNode?.id === node.id;
                      return (
                        <g
                          key={node.id}
                          data-interactive="true"
                          onClick={() => {
                            setSelectedCity(null);
                            setSelectedAlliance(null);
                            setSelectedGreatPlace(null);
                            setSelectedContinent(null);
                            setSelectedNode(node);
                          }}
                          className="cursor-pointer"
                        >
                          <circle
                            cx={node.pos.x}
                            cy={node.pos.y}
                            r={isSel ? 26 : 20}
                            fill={el.color}
                            fillOpacity={0.26}
                            stroke={el.color}
                            strokeWidth="2"
                          />
                          <polygon
                            points={`${node.pos.x},${node.pos.y - 10} ${node.pos.x + 8},${node.pos.y} ${node.pos.x},${node.pos.y + 10} ${node.pos.x - 8},${node.pos.y}`}
                            fill={el.color}
                            stroke="#FFFFFF"
                            strokeWidth="1.4"
                          />
                        </g>
                      );
                    })}
                  </g>
                )}

                {/* 6B. Great Places outside cities (Intact & Ruined; Lost exist only in History/Catalog) */}
                {showGreatPlaces && (
                  <g>
                    {world.greatPlaces
                      .filter((gp) => gp.status !== 'lost')
                      .map((gp) => {
                        const el = getElemental(gp.elementalId);
                        const isSelGp = selectedGreatPlace?.id === gp.id;
                        const isRuined = gp.status === 'ruined';
                        return (
                          <g
                            key={gp.id}
                            data-interactive="true"
                            onClick={() => {
                              setSelectedCity(null);
                              setSelectedNode(null);
                              setSelectedAlliance(null);
                              setSelectedContinent(null);
                              setSelectedGreatPlace(gp);
                            }}
                            className="cursor-pointer"
                          >
                            <circle
                              cx={gp.pos.x}
                              cy={gp.pos.y}
                              r={isSelGp ? 19 : 14}
                              fill="#FAF6EC"
                              fillOpacity={0.85}
                              stroke={isRuined ? '#78716C' : '#B45309'}
                              strokeWidth={isSelGp ? 3 : 1.8}
                              strokeDasharray={isRuined ? '3 2' : undefined}
                            />
                            {/* Stonehenge / Megalith arch glyph */}
                            <g transform={`translate(${gp.pos.x}, ${gp.pos.y})`}>
                              <rect x="-6" y="-2" width="3" height="8" fill={el.color} />
                              <rect x="3" y="-2" width="3" height="8" fill={el.color} />
                              <rect
                                x="-8"
                                y="-6"
                                width="16"
                                height="3.5"
                                fill={isRuined ? '#78716C' : '#854D0E'}
                              />
                            </g>
                            {showLabels && (
                              <text
                                x={gp.pos.x}
                                y={gp.pos.y + 23}
                                textAnchor="middle"
                                fontSize="9.5"
                                fontWeight="600"
                                fill={themeId === 'blueprint' ? '#FDE68A' : '#5C2D0C'}
                              >
                                ❖ {gp.name}
                              </text>
                            )}
                          </g>
                        );
                      })}
                  </g>
                )}

                {/* 6C. Continent Labels */}
                {showLabels && (
                  <g>
                    {world.continents.map((cont) => (
                      <g
                        key={cont.id}
                        data-interactive="true"
                        onClick={() => {
                          setSelectedCity(null);
                          setSelectedNode(null);
                          setSelectedAlliance(null);
                          setSelectedGreatPlace(null);
                          setSelectedContinent(cont);
                        }}
                        transform={`translate(${cont.center.x}, ${cont.center.y - 80})`}
                        className="cursor-pointer"
                      >
                        <rect
                          x={-cont.name.length * 4.5 - 12}
                          y="-14"
                          width={cont.name.length * 9 + 24}
                          height="24"
                          rx="5"
                          fill="#FAF6EC"
                          fillOpacity={0.78}
                          stroke={cont.color}
                          strokeWidth="1.4"
                        />
                        <text
                          textAnchor="middle"
                          y="2"
                          fontSize="12.5"
                          fontWeight="700"
                          fill="#1B1610"
                        >
                          {cont.name}
                        </text>
                      </g>
                    ))}
                  </g>
                )}

                {/* 7. World Settlements with Distinct Fantasy Icons by PolityType */}
                <g>
                  {world.cities.map((pin) => {
                    const el = getElemental(pin.elementalId);
                    const isSel = selectedCity?.id === pin.id;
                    return (
                      <g
                        key={pin.id}
                        data-interactive="true"
                        onClick={() => {
                          setSelectedNode(null);
                          setSelectedAlliance(null);
                          setSelectedGreatPlace(null);
                          setSelectedContinent(null);
                          setSelectedCity(pin);
                        }}
                        className="cursor-pointer"
                      >
                        <SettlementMapIcon
                          pin={pin}
                          color={el.color}
                          isSelected={isSel}
                        />
                        {showLabels && (
                          <g transform={`translate(${pin.pos.x}, ${pin.pos.y + 24})`}>
                            <rect
                              x={-pin.name.length * 4.2 - 7}
                              y="-11"
                              width={pin.name.length * 8.4 + 14}
                              height="19"
                              rx="4"
                              fill={theme.labelBg}
                              stroke={isSel ? '#854D0E' : '#2C1F14'}
                              strokeOpacity={isSel ? 0.9 : 0.3}
                              strokeWidth={isSel ? '1.5' : '0.8'}
                            />
                            <text
                              textAnchor="middle"
                              y="2"
                              fontSize={pin.polityType === 'state' ? '12.5' : '11'}
                              fontWeight={pin.polityType === 'state' || pin.polityType === 'city_state' ? '700' : '600'}
                              fill={theme.ink}
                            >
                              {pin.name}
                            </text>
                          </g>
                        )}
                      </g>
                    );
                  })}
                </g>

                {/* Ornate Double Frame */}
                <rect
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

              {/* Layer Toggles (Top Left) */}
              <div className="absolute top-2.5 left-2.5 flex flex-wrap items-center gap-1.5 z-20 max-w-[calc(100%-5rem)]">
                <button
                  type="button"
                  onClick={() => setShowBorders((v) => !v)}
                  className={`min-h-[36px] sm:min-h-[30px] px-2.5 py-1 text-[11px] sm:text-xs font-medium rounded-md border transition-colors ${
                    showBorders
                      ? 'bg-[#FAF6EC] text-[#1B1610] border-[#CBB68B]'
                      : 'bg-[#FAF6EC]/75 text-[#6B5A42] border-transparent'
                  }`}
                >
                  Границы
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
                  Альянсы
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
                  Пути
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
                  Великие места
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
                  Лей-линии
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
                  Подписи
                </button>
              </div>

              {/* Zoom Controls (Bottom Right, >=40px touch buttons) */}
              <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1 p-1 bg-[#FAF6EC]/95 border border-[#CBB68B] rounded-lg shadow-sm z-20">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.85, Number((z - 0.3).toFixed(2))))}
                  aria-label="Уменьшить"
                  className="min-w-[40px] min-h-[40px] sm:min-w-[30px] sm:min-h-[30px] flex items-center justify-center text-[#1B1610] hover:bg-[#EFE4CB] rounded-md"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="px-1.5 text-xs font-mono-tabular text-[#5C4B35] min-w-[44px] text-center">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(4.2, Number((z + 0.3).toFixed(2))))}
                  aria-label="Увеличить"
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
                  {b.name}
                </span>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[#1B1610] font-medium">
              <span>★ Столица</span>
              <span>◆ Полис</span>
              <span>■ Город</span>
              <span>▲ Село</span>
              <span>△ Племя</span>
              <span>❖ Великое место</span>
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
        <aside className="lg:col-span-4 flex flex-col lg:h-full bg-[#FAF6EC] border border-[#D4C39C] rounded-xl overflow-hidden">
          <div className="p-3.5 sm:p-4 border-b border-[#E4D5B7] flex items-center justify-between gap-2 bg-[#F5ECD7]">
            <div>
              <div className="text-xs text-[#6B5A42]">Летопись и политии</div>
              <h2 className="font-display text-2xl font-bold text-[#1B1610]">
                {world.worldName}
              </h2>
            </div>
            <button
              type="button"
              onClick={onNewWorld}
              className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[34px] px-3 py-1.5 text-xs font-medium text-[#1B1610] bg-[#FAF6EC] border border-[#CBB68B] rounded-lg hover:bg-[#EFE4CB] transition-colors whitespace-nowrap"
            >
              <Shuffle className="w-3.5 h-3.5" />
              Новый мир
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-5 atelier-scroll">
            {/* Selected Settlement Card */}
            {selectedCity && (
              <section className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-[#854D0E]">
                      {POLITY_LABELS[selectedCity.polityType].name} · {selectedCity.foundedYear} г.
                    </div>
                    <h3 className="font-display text-2xl font-bold text-[#1B1610] mt-0.5 truncate">
                      {selectedCity.name}
                    </h3>
                    <div className="text-xs text-[#5C4B35] mt-0.5 flex flex-wrap items-center gap-x-2">
                      <span>
                        {selectedCityRegion
                          ? `Государство: ${selectedCityRegion.name}`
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
                    <span className="text-[#6B5A42]">Раса:</span>{' '}
                    {onNavigate && selectedCityRace ? (
                      <CrossLink
                        tone="indigo"
                        label={selectedCityRace.name}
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
                    {selectedCitySecRace ? ` + ${selectedCitySecRace.pluralName}` : ''}
                  </div>
                  <div>
                    <span className="text-[#6B5A42]">Эпоха:</span>{' '}
                    {onNavigate && selectedCityEra ? (
                      <CrossLink
                        label={selectedCityEra.shortName}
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
                    <span className="text-[#6B5A42]">Идеология:</span>{' '}
                    {onNavigate && selectedCityIdeology ? (
                      <CrossLink
                        tone="indigo"
                        label={selectedCityIdeology.shortName}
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
                    <span className="text-[#6B5A42]">Религия:</span>{' '}
                    {onNavigate && selectedCityReligion ? (
                      <CrossLink
                        tone="rust"
                        label={selectedCityReligion.shortName}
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
                          label="Механики"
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
                          {al.name} · {al.kindLabel}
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
                          label={`${selectedCityElem.nameRu} (${selectedCityElem.nameEn})`}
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
                          Стихия: {selectedCityElem.nameRu} ({selectedCityElem.nameEn})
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
                  Открыть подробный план и гимн
                </button>
              </section>
            )}

            {/* Selected Great Place Card */}
            {selectedGreatPlace && (
              <section className="space-y-2.5 p-3 rounded-lg bg-[#F3E9D2] border border-[#CBB68B]">
                <div className="text-xs font-semibold text-[#9A3412]">
                  {selectedGreatPlace.kindLabel} · {selectedGreatPlace.statusLabel}
                </div>
                <h3 className="font-display text-2xl font-bold text-[#1B1610]">
                  {selectedGreatPlace.name}
                </h3>
                <p className="text-xs text-[#3B2F21] leading-relaxed">
                  {selectedGreatPlace.description}
                </p>
                <p className="text-xs text-[#5C4B35] italic leading-relaxed">
                  {selectedGreatPlace.historyNote}
                </p>
                <div className="text-xs text-[#713F12] bg-[#FAF6EC] p-2 rounded-lg border border-[#E0CFA8]">
                  <strong>Причинное влияние:</strong> {selectedGreatPlace.causalImpact}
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
                  Континент · {selectedContinent.separationEra}
                </div>
                <h3 className="font-display text-2xl font-bold text-[#1B1610]">
                  {selectedContinent.name}
                </h3>
                <p className="text-xs text-[#3B2F21] leading-relaxed">
                  {selectedContinent.separationCause}
                </p>
                <p className="text-xs text-[#5C4B35] leading-relaxed">
                  <strong>Самобытность:</strong> {selectedContinent.culturalDivergence}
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
                <div className="text-xs text-[#6B5A42]">{selectedAlliance.kindLabel}</div>
                <h3 className="font-display text-2xl font-bold text-[#1B1610] flex items-center gap-2">
                  <span
                    className="w-3.5 h-3.5 rounded-xs"
                    style={{ backgroundColor: selectedAlliance.color }}
                  />
                  {selectedAlliance.name}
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
                        {m.name}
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
                      <div className="text-xs text-[#6B5A42]">Источник стихийной силы</div>
                      <h3 className="font-display text-2xl font-bold text-[#1B1610] flex items-center gap-2">
                        <span
                          className="w-3.5 h-3.5 rounded-xs"
                          style={{ backgroundColor: el.color }}
                        />
                        {el.nameRu} ({el.nameEn})
                      </h3>
                      <p className="text-xs font-medium text-[#5C4B35]">{el.epithet}</p>
                      <p className="text-xs leading-relaxed text-[#3B2F21]">
                        {el.urbanTrait} Исток формирует ближайший биом «{BIOMES[el.biomeAffinity].name}».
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

            <hr className="border-[#E4D5B7]" />

            {/* Great Places & Lost Monuments Quick Strip */}
            <section className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#1B1610] flex items-center gap-1.5">
                  <LandmarkIcon className="w-3.5 h-3.5 text-[#854D0E]" />
                  Великие места ({world.greatPlaces.length})
                </span>
                {onNavigate && (
                  <CrossLink
                    label="Все в Каталоге"
                    onClick={() => onNavigate({ tab: 'catalog', category: 'great_places' })}
                  />
                )}
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                {world.greatPlaces.slice(0, 5).map((gp) => (
                  <button
                    key={gp.id}
                    type="button"
                    onClick={() => {
                      if (gp.status === 'lost' && onNavigate) {
                        onNavigate({ tab: 'history', category: 'great_place' });
                      } else {
                        setSelectedCity(null);
                        setSelectedNode(null);
                        setSelectedAlliance(null);
                        setSelectedContinent(null);
                        setSelectedGreatPlace(gp);
                      }
                    }}
                    className="w-full min-h-[36px] flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-left text-xs bg-[#F5ECD7] border border-[#E0CFA8] hover:bg-[#EFE1C0]"
                  >
                    <span className="truncate font-medium text-[#1B1610]">
                      {gp.status === 'lost' ? '† ' : '❖ '}
                      {gp.name}
                    </span>
                    <span
                      className={`text-[10px] shrink-0 ${
                        gp.status === 'lost' ? 'text-[#9A3412]' : 'text-[#6B5A42]'
                      }`}
                    >
                      {gp.statusLabel}
                    </span>
                  </button>
                ))}
              </div>
            </section>

            <hr className="border-[#E4D5B7]" />

            {/* Settlements Filter & Quick List */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-semibold text-[#1B1610]">
                  Поселения мира ({filteredCities.length})
                </h4>
              </div>

              <div className="flex flex-wrap gap-1">
                {(
                  [
                    ['all', 'Все'],
                    ['state', 'Державы'],
                    ['city_state', 'Полисы'],
                    ['city', 'Города'],
                    ['village', 'Сёла'],
                    ['tribe', 'Племена'],
                  ] as [PolityType | 'all', string][]
                ).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setPolityFilter(k)}
                    className={`min-h-[34px] sm:min-h-[26px] px-2 py-1 text-[11px] font-medium rounded-md border transition-colors ${
                      polityFilter === k
                        ? 'bg-[#854D0E] border-[#854D0E] text-white'
                        : 'bg-[#F3E9D2] border-[#DCCB9E] text-[#4E3E2A] hover:bg-[#EAE0C5]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="space-y-1 max-h-64 overflow-y-auto pr-1 atelier-scroll">
                {filteredCities.map((c) => {
                  const el = getElemental(c.elementalId);
                  const isSel = selectedCity?.id === c.id;
                  const race = RACES.find((r) => r.id === c.raceId);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setSelectedNode(null);
                        setSelectedAlliance(null);
                        setSelectedCity(c);
                      }}
                      className={`w-full min-h-[42px] sm:min-h-[34px] flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-left text-xs transition-colors ${
                        isSel
                          ? 'bg-[#EFE1C0] text-[#713F12] font-semibold border border-[#CBB68B]'
                          : 'hover:bg-[#F3E9D2] text-[#1B1610]'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <HeraldryEmblem spec={c.heraldry} variant="shield" size={20} />
                        <div className="min-w-0">
                          <div className="truncate">{c.name}</div>
                          <div className="text-[10px] text-[#6B5A42] truncate">
                            {POLITY_LABELS[c.polityType].name} · {race?.pluralName}
                          </div>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#5C4B35] shrink-0">
                        <span
                          className="w-2 h-2 rounded-xs"
                          style={{ backgroundColor: el.color }}
                        />
                        {el.nameRu}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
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
                  Кодекс ста стихий и первосил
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

            <div className="flex-1 overflow-y-auto p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 gap-6 atelier-scroll">
              <div className="space-y-3">
                <div className="text-xs font-semibold text-[#1B1610]">
                  Скрижаль первосил (оригинальный атлас)
                </div>
                <div className="rounded-lg overflow-hidden border border-[#CBB68B] bg-[#111]">
                  <img
                    src="/assets/aistudio/ca0895c7235a37f81fe45e722f80a8ce_dd2c7bf2.jpg"
                    alt="Таблица ста стихий и сил элементалей"
                    referrerPolicy="no-referrer"
                    className="w-full h-auto object-contain"
                  />
                </div>
              </div>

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
                          {el.nameRu} · {el.nameEn}
                        </span>
                        <span className="text-[11px] text-[#6B5A42]">
                          {BIOMES[el.biomeAffinity].name}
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

const SettlementMapIcon: React.FC<{
  pin: WorldCityPin;
  color: string;
  isSelected: boolean;
}> = ({ pin, color, isSelected }) => {
  const { x, y } = pin.pos;
  const stroke = isSelected ? '#F59E0B' : color;
  const fill = isSelected ? '#854D0E' : '#FAF6EC';
  const inner = isSelected ? '#FFFFFF' : '#1B1610';

  switch (pin.polityType) {
    case 'state':
      // Crowned Star-Shield Bastion
      return (
        <g transform={`translate(${x}, ${y})`}>
          <circle r={isSelected ? 18 : 15} fill={color} fillOpacity={0.22} />
          <polygon
            points="0,-14 4,-5 14,-4 7,3 9,13 0,8 -9,13 -7,3 -14,-4 -4,-5"
            fill={fill}
            stroke={stroke}
            strokeWidth={isSelected ? 3 : 2.2}
          />
          <circle r="3.5" fill={inner} />
        </g>
      );
    case 'city_state':
      // Sovereign Octagon / Diamond Ring
      return (
        <g transform={`translate(${x}, ${y})`}>
          <polygon
            points="0,-12 12,0 0,12 -12,0"
            fill={fill}
            stroke={stroke}
            strokeWidth={isSelected ? 3 : 2.2}
          />
          <circle r="3.5" fill={inner} />
        </g>
      );
    case 'village':
      // Free Village (Unbound Pitched Cottage)
      return (
        <g transform={`translate(${x}, ${y})`}>
          <polygon
            points="0,-10 10,0 7,0 7,9 -7,9 -7,0 -10,0"
            fill={fill}
            stroke={stroke}
            strokeWidth={isSelected ? 2.6 : 1.8}
          />
          <rect x="-2" y="3" width="4" height="6" fill={inner} />
        </g>
      );
    case 'tribe':
      // Nomadic Tribe (Totem / Tent)
      return (
        <g transform={`translate(${x}, ${y})`}>
          <polygon
            points="0,-11 10,9 -10,9"
            fill={fill}
            stroke={stroke}
            strokeWidth={isSelected ? 2.8 : 2}
          />
          <line x1="0" y1="-15" x2="0" y2="-10" stroke={stroke} strokeWidth="2" />
          <circle cx="0" cy="4" r="2.2" fill={inner} />
        </g>
      );
    default:
      // Provincial City (Walled Square)
      return (
        <g transform={`translate(${x}, ${y})`}>
          <rect
            x="-9"
            y="-9"
            width="18"
            height="18"
            rx="2"
            fill={fill}
            stroke={stroke}
            strokeWidth={isSelected ? 3 : 2.2}
          />
          <rect x="-3" y="-3" width="6" height="6" fill={inner} />
        </g>
      );
  }
};
