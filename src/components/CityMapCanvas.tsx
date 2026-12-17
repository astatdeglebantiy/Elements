import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BlockZone,
  GeneratedCity,
  Landmark,
  LayerVisibility,
  MapThemeId,
  Point2D,
} from '../types/city';
import { ERAS, MAP_THEMES, POLITY_LABELS, RACES, TERRAINS } from '../data/doctrines';
import { NavTarget } from '../types/navigation';
import { Download, Layers, Maximize2, Minus, Plus, RotateCcw, X } from 'lucide-react';
import { HeraldryEmblem } from './HeraldryEmblem';
import { CrossLink } from './CrossLink';
import {MapInspector,MapLabels,svgPoint,mapObjects,type InspectorHandle} from './MapInspector';
import {placeLabels,placeMarkers} from '../engine/cartography';

interface CityMapCanvasProps {
  city: GeneratedCity;
  themeId: MapThemeId;
  onThemeChange?: (id: MapThemeId) => void;
  layers: LayerVisibility;
  onToggleLayer?: (key: keyof LayerVisibility) => void;
  onNavigate?: (target: NavTarget) => void;
  compact?: boolean;
  biomeName?:string;
}

function ptsToAttr(pts: Point2D[]): string {
  return pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
}

function smoothPath(pts: Point2D[]): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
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

function polygonCenterAndRadius(pts: Point2D[]): { cx: number; cy: number; r: number } {
  if (pts.length === 0) return { cx: 0, cy: 0, r: 4 };
  let sx = 0;
  let sy = 0;
  for (const p of pts) {
    sx += p.x;
    sy += p.y;
  }
  const cx = sx / pts.length;
  const cy = sy / pts.length;
  let distSum = 0;
  for (const p of pts) {
    distSum += Math.hypot(p.x - cx, p.y - cy);
  }
  return { cx, cy, r: Math.max(3.5, (distSum / pts.length) * 0.78) };
}

function getZoneFill(zone: BlockZone, themeId: MapThemeId): string {
  if (themeId === 'blueprint') {
    switch (zone) {
      case 'citadel':
        return 'rgba(251, 191, 36, 0.22)';
      case 'sacred':
        return 'rgba(245, 158, 11, 0.26)';
      case 'academy':
        return 'rgba(56, 189, 248, 0.28)';
      case 'noble':
        return 'rgba(56, 189, 248, 0.16)';
      case 'merchant':
        return 'rgba(14, 165, 233, 0.22)';
      case 'artisan':
        return 'rgba(99, 102, 241, 0.18)';
      case 'garden':
      case 'commons':
      case 'farmland':
        return 'rgba(52, 211, 153, 0.18)';
      case 'industrial':
        return 'rgba(244, 114, 182, 0.18)';
      case 'necropolis':
        return 'rgba(148, 163, 184, 0.18)';
      case 'caravanserai':
        return 'rgba(251, 146, 60, 0.2)';
      default:
        return 'rgba(147, 197, 253, 0.1)';
    }
  }
  if (themeId === 'atlas') {
    switch (zone) {
      case 'citadel':
        return '#FDE68A';
      case 'sacred':
        return '#FCD34D';
      case 'academy':
        return '#BAE6FD';
      case 'noble':
        return '#DDD6FE';
      case 'merchant':
        return '#FED7AA';
      case 'artisan':
        return '#FECACA';
      case 'garden':
      case 'commons':
        return '#BBF7D0';
      case 'farmland':
        return '#ECFCCB';
      case 'industrial':
        return '#CBD5E1';
      case 'necropolis':
        return '#E2E8F0';
      case 'caravanserai':
        return '#FDE047';
      case 'slums':
        return '#E7E5E4';
      default:
        return '#F1F5F9';
    }
  }
  // parchment fantasy
  switch (zone) {
    case 'citadel':
      return '#DFC59A';
    case 'sacred':
      return '#E8C589';
    case 'academy':
      return '#C6D8DF';
    case 'noble':
      return '#E4D8C3';
    case 'merchant':
      return '#E6CEAC';
    case 'artisan':
      return '#DEC8B6';
    case 'garden':
    case 'commons':
      return '#C7D3B8';
    case 'farmland':
      return '#D6DBB8';
    case 'industrial':
      return '#CFC9BE';
    case 'necropolis':
      return '#D6D1C7';
    case 'caravanserai':
      return '#E5D3A3';
    case 'slums':
      return '#DBD2C2';
    default:
      return '#E9E1D2';
  }
}

function getBuildingFill(zone: BlockZone, themeId: MapThemeId): string {
  if (themeId === 'blueprint') {
    if (zone === 'sacred' || zone === 'citadel') return '#FBBF24';
    if (zone === 'academy') return '#38BDF8';
    return '#60A5FA';
  }
  if (themeId === 'atlas') {
    if (zone === 'sacred') return '#B45309';
    if (zone === 'citadel') return '#991B1B';
    if (zone === 'academy') return '#0369A1';
    if (zone === 'merchant') return '#C2410C';
    if (zone === 'industrial') return '#475569';
    return '#64748B';
  }
  // parchment ink shading
  if (zone === 'sacred') return '#8A3B1E';
  if (zone === 'citadel') return '#5E2B1C';
  if (zone === 'academy') return '#255469';
  if (zone === 'noble') return '#685949';
  if (zone === 'farmland') return '#8B795E';
  return '#7D6E5D';
}

const ZONE_NAMES: Record<BlockZone, string> = {
  citadel: 'Цитадель и власть',
  sacred: 'Сакральный округ',
  academy: 'Академии и кафедры',
  noble: 'Знать и усадьбы',
  merchant: 'Торговый посад',
  artisan: 'Ремесленные цеха',
  residential: 'Жилые кварталы',
  commons: 'Общинные дворы',
  industrial: 'Промышленный сектор',
  slums: 'Окраинная слобода',
  garden: 'Сады и зелёный пояс',
  farmland: 'Пашни и выгоны',
  necropolis: 'Загородный некрополь',
  caravanserai: 'Караван-сарай и ярмарка',
};

export const CityMapCanvas: React.FC<CityMapCanvasProps> = ({
  city,
  themeId,
  onThemeChange,
  layers,
  onToggleLayer,
  onNavigate,
  compact = false,
  biomeName,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  // Unified pointer state for mouse + 1-finger drag + 2-finger pinch zoom
  const activePointers = useRef<Map<number, { x: number; y: number }>>(new Map());
  const gestureRef = useRef<{
    startX: number;
    startY: number;
    panX: number;
    panY: number;
    pinchStartDist: number;
    pinchStartZoom: number;
  }>({
    startX: 0,
    startY: 0,
    panX: 0,
    panY: 0,
    pinchStartDist: 0,
    pinchStartZoom: 1,
  });

  const hover=useRef<InspectorHandle>(null);
  const [selectedLandmark, setSelectedLandmark] = useState<Landmark | null>(null);
  const [selectedZoneInfo, setSelectedZoneInfo] = useState<{
    zone: BlockZone;
    x: number;
    y: number;
  } | null>(null);
  const [layersOpen, setLayersOpen] = useState(false);

  const theme = useMemo(
    () => MAP_THEMES.find((t) => t.id === themeId) || MAP_THEMES[0],
    [themeId]
  );

  const raceMeta = useMemo(
    () => RACES.find((r) => r.id === city.config.raceId) || RACES[0],
    [city.config.raceId]
  );
  const eraMeta = useMemo(
    () => ERAS.find((e) => e.id === city.config.eraId) || ERAS[2],
    [city.config.eraId]
  );
  const polityMeta = POLITY_LABELS[city.config.polityType];

  const inspect=(e:React.PointerEvent<HTMLDivElement>)=>{
    const svg=svgRef.current,p=svgPoint(svg,e.clientX,e.clientY);
    if(!svg||!p||p.x<0||p.y<0||p.x>city.width||p.y>city.height){hover.current?.setLines([]);return;}
    const objects=mapObjects(e.clientX,e.clientY,svg);
    hover.current?.setLines([...objects,biomeName?`Биом: ${biomeName}`:`Местность: ${TERRAINS.find(t=>t.id===city.config.terrain)?.name??city.config.terrain}`,`Государство: ${city.config.regionName??'Не указано / независимое поселение'}`,`Поселение: ${city.config.name}`]);
  };
  const placedLandmarks=useMemo(()=>placeMarkers(city.landmarks.map(l=>({id:l.id,x:l.pos.x,y:l.pos.y,radius:12,priority:l.id===selectedLandmark?.id?100:65})),city.width,city.height),[city,selectedLandmark]);
  const landmarkPositions=new Map(placedLandmarks.map(l=>[l.id,l]));
  const labels=useMemo(()=>placeLabels([
    ...placedLandmarks.map(m=>({...m,name:city.landmarks.find(l=>l.id===m.id)!.name,fontSize:10/Math.sqrt(zoom)})),
    ...city.districts.map(d=>({id:d.id,name:d.name,...d.center,priority:30,fontSize:9/Math.sqrt(zoom)}))
  ],city.width,city.height,placedLandmarks),[city,placedLandmarks,zoom]);
  const viewportRef=useRef<HTMLDivElement>(null);
  const zoomAt=(x:number,y:number,factor:number)=>{
    const element=viewportRef.current;if(!element)return;
    const rect=element.getBoundingClientRect();
    const next=Math.max(0.75,Math.min(4.0,zoom*factor));
    const ratio=next/zoom;
    const px=x-rect.left-rect.width/2,py=y-rect.top-rect.height/2;
    setPan({x:px-(px-pan.x)*ratio,y:py-(py-pan.y)*ratio});
    setZoom(next);
  };
  useEffect(()=>{
    if (compact) return;
    const element=viewportRef.current;if(!element)return;
    const wheel=(e:WheelEvent)=>{e.preventDefault();zoomAt(e.clientX,e.clientY,Math.exp(-e.deltaY*0.0015));};
    element.addEventListener('wheel',wheel,{passive:false});
    return()=>element.removeEventListener('wheel',wheel);
  },[zoom,pan,compact]);
  const keyboardMap=(e:React.KeyboardEvent<HTMLDivElement>)=>{
    if (compact) return;
    if(e.target!==e.currentTarget)return;
    const move={ArrowLeft:[60,0],ArrowRight:[-60,0],ArrowUp:[0,60],ArrowDown:[0,-60]}[e.key];
    if(move){e.preventDefault();setPan(p=>({x:p.x+move[0],y:p.y+move[1]}));}
    if(e.key==='+'||e.key==='='||e.key==='-'){e.preventDefault();setZoom(z=>Math.max(0.75,Math.min(4.0,z*(e.key==='-'?0.8:1.25))));}
    if(e.key==='Home'){e.preventDefault();setZoom(1);setPan({x:0,y:0});}
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (compact) return;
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
    if (compact || !activePointers.current.has(e.pointerId)) return;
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
        0.75,
        Math.min(4.0, Number((gestureRef.current.pinchStartZoom * scale).toFixed(2)))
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

  const resetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const exportSvg = () => {
    if (!svgRef.current) return;
    const serializer = new XMLSerializer();
    const source = serializer.serializeToString(svgRef.current);
    const blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${city.config.name.toLowerCase().replace(/\s+/g, '_')}_map.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportPng = () => {
    if (!svgRef.current) return;
    const serializer = new XMLSerializer();
    const source = serializer.serializeToString(svgRef.current);
    const img = new Image();
    const svgBlob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 2000;
      canvas.height = 1600;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, 2000, 1600);
        const pngUrl = canvas.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = pngUrl;
        a.download = `${city.config.name.toLowerCase().replace(/\s+/g, '_')}_map.png`;
        a.click();
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  return (
    <div className="relative flex flex-col w-full h-full overflow-hidden rounded-xl border border-[#D4C39C] bg-[#EFE3C8]">
      {/* Map Top Toolbar */}
      {!compact && (
        <div className="flex flex-wrap items-center justify-between gap-2.5 px-3 sm:px-4 py-2 bg-[#FAF4E6] border-b border-[#DCCB9E] z-10">
          <div className="flex items-center gap-2.5 min-w-0">
            <HeraldryEmblem spec={city.heraldry} variant="shield" size={30} />
            <div className="min-w-0">
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1B1610] truncate leading-tight">
                {city.config.name}
              </h2>
              <div className="text-[11px] text-[#6B5A42] truncate">
                {polityMeta.name} · {raceMeta.name} · {eraMeta.shortName}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 flex-wrap">
            {/* Cartographic Style Switcher */}
            {onThemeChange && (
              <div className="flex items-center p-0.5 bg-[#EDE2C9] rounded-lg border border-[#D5C39A]">
                {MAP_THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onThemeChange(t.id)}
                    className={`min-h-[36px] sm:min-h-[30px] px-2 sm:px-2.5 py-1 text-[11px] sm:text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      themeId === t.id
                        ? 'bg-[#FAF6EC] text-[#1B1610] shadow-xs'
                        : 'text-[#6B5A42] hover:text-[#1B1610]'
                    }`}
                  >
                    {t.id === 'parchment' ? 'Пергамент' : t.id === 'blueprint' ? 'Синька' : 'Атлас'}
                  </button>
                ))}
              </div>
            )}

            {/* Layers dropdown */}
            {onToggleLayer && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setLayersOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 min-h-[36px] sm:min-h-[30px] px-2.5 py-1 text-xs font-medium text-[#1B1610] bg-[#FAF6EC] border border-[#CBB68B] rounded-lg hover:bg-[#F3E9D2] transition-colors whitespace-nowrap shrink-0"
                >
                  <Layers className="w-3.5 h-3.5" />
                  Слои
                </button>
                {layersOpen && (
                  <div className="absolute right-0 mt-1.5 w-60 p-2.5 bg-[#FAF6EC] border border-[#CBB68B] rounded-xl shadow-lg z-30">
                    <div className="flex items-center justify-between px-2 py-1 text-xs font-semibold text-[#6B5A42]">
                      <span>Слои карты</span>
                      <button
                        type="button"
                        onClick={() => setLayersOpen(false)}
                        className="p-1 text-[#6B5A42] hover:text-[#1B1610]"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {(
                      [
                        ['contours', 'Рельеф и изолинии'],
                        ['water', 'Реки, каналы и рвы'],
                        ['zoning', 'Цветовое зонирование'],
                        ['buildings', 'Застройка и дворы'],
                        ['streets', 'Уличная сеть'],
                        ['walls', 'Стены, частокол и бастионы'],
                        ['sacredAxes', 'Сакральные оси'],
                        ['elemental', 'Проявления стихии'],
                        ['underground', 'Подземные катакомбы'],
                        ['labels', 'Подписи доминант'],
                      ] as [keyof LayerVisibility, string][]
                    ).map(([key, label]) => (
                      <label
                        key={key}
                        className="flex items-center justify-between px-2 py-2 sm:py-1.5 text-xs text-[#1B1610] rounded-md hover:bg-[#EFE4CB] cursor-pointer"
                      >
                        <span>{label}</span>
                        <input
                          type="checkbox"
                          checked={layers[key]}
                          onChange={() => onToggleLayer(key)}
                          className="accent-[#854D0E] w-4 h-4 sm:w-3.5 sm:h-3.5"
                        />
                      </label>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Exports */}
            <button
              type="button"
              onClick={exportSvg}
              title="Скачать векторный SVG"
              className="hidden sm:inline-flex items-center gap-1 min-h-[30px] px-2.5 py-1 text-xs font-medium text-[#1B1610] bg-[#FAF6EC] border border-[#CBB68B] rounded-lg hover:bg-[#F3E9D2] transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              SVG
            </button>
            <button
              type="button"
              onClick={exportPng}
              title="Скачать изображение PNG"
              className="hidden sm:inline-flex items-center gap-1 min-h-[30px] px-2.5 py-1 text-xs font-medium text-[#1B1610] bg-[#FAF6EC] border border-[#CBB68B] rounded-lg hover:bg-[#F3E9D2] transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              PNG
            </button>
          </div>
        </div>
      )}

      {/* Interactive SVG Viewport with Touch Pinch/Pan */}
      <div
        className={`relative flex-1 w-full overflow-hidden select-none touch-none ${
          compact ? 'cursor-default' : isDragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
        style={{ backgroundColor: theme.bg }}
        ref={viewportRef}
              tabIndex={compact?-1:0}
              aria-label="Карта: стрелки для перемещения, плюс и минус для масштаба, Home для сброса"
              onKeyDown={keyboardMap}
              onDoubleClick={e=>{if (compact) return; if(!(e.target as Element).closest('[data-interactive="true"]'))zoomAt(e.clientX,e.clientY,1.4);}}
        onPointerDown={handlePointerDown}
        onPointerMove={e=>{handlePointerMove(e);if(!activePointers.current.size)inspect(e);}}
        onPointerLeave={()=>hover.current?.setLines([])}
        onPointerUp={e=>{handlePointerUp(e);inspect(e);}}
        onPointerCancel={handlePointerUp}
              onLostPointerCapture={handlePointerUp}
      >
        <svg
          ref={svgRef}
          viewBox={`0 0 ${city.width} ${city.height}`}
          className="w-full h-full block"
          style={{
            transform: compact
              ? undefined
              : `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: 'center center',
            transition: 'none',
          }}
        >
          {/* Background paper/canvas */}
          <rect x="0" y="0" width={city.width} height={city.height} fill={theme.bg} />

          {/* Subtle Cartographic Grid */}
          <g opacity={themeId === 'blueprint' ? 0.22 : 0.08}>
            {[200, 400, 600, 800].map((gx) => (
              <line
                key={`gx_${gx}`}
                x1={gx}
                y1={0}
                x2={gx}
                y2={city.height}
                stroke={theme.ink}
                strokeWidth="0.6"
                strokeDasharray="4 4"
              />
            ))}
            {[200, 400, 600].map((gy) => (
              <line
                key={`gy_${gy}`}
                x1={0}
                y1={gy}
                x2={city.width}
                y2={gy}
                stroke={theme.ink}
                strokeWidth="0.6"
                strokeDasharray="4 4"
              />
            ))}
          </g>

          {/* 1. Topographic Contours */}
          {layers.contours && (
            <g>
              {city.contours.map((c, idx) => (
                <polygon
                  key={`cnt_${idx}`} data-map-info={`Линия рельефа · уровень ${c.elevation.toFixed(1)}`}
                  points={ptsToAttr(c.polygon)}
                  fill={themeId === 'parchment' ? '#E8DEC7' : 'none'}
                  fillOpacity={0.35}
                  stroke={theme.contour}
                  strokeWidth="1.2"
                  strokeDasharray="6 3"
                />
              ))}
            </g>
          )}

          {/* 2. Forests & Sacred Groves */}
          <g>
            {city.forestPatches.map((fp, idx) => (
              <polygon
                key={`forest_${idx}`} data-map-info="Лес / роща"
                points={ptsToAttr(fp)}
                fill={themeId === 'blueprint' ? 'rgba(52, 211, 153, 0.14)' : '#B8C9A9'}
                fillOpacity={0.65}
                stroke={themeId === 'blueprint' ? '#34D399' : '#7C946B'}
                strokeWidth="1"
              />
            ))}
          </g>

          {/* 3. Water Bodies */}
          {layers.water && (
            <g>
              {city.waterBodies.map((wb) => {
                if (wb.polygon) {
                  return (
                    <polygon
                      key={wb.id} data-map-info={({river:"Река",sea:"Море",lake:"Озеро",canal:"Канал",moat:"Ров"})[wb.kind]}
                      points={ptsToAttr(wb.polygon)}
                      fill={theme.water}
                      stroke={theme.waterStroke}
                      strokeWidth="1.8"
                    />
                  );
                }
                if (wb.polyline) {
                  return (
                    <g key={wb.id} data-map-info={({river:"Река",sea:"Море",lake:"Озеро",canal:"Канал",moat:"Ров"})[wb.kind]}>
                      <path
                        d={wb.kind==="moat"?wb.polyline.map((p,i)=>`${i?"L":"M"} ${p.x} ${p.y}`).join(" "):smoothPath(wb.polyline)}
                        fill="none"
                        stroke={theme.waterStroke}
                        strokeWidth={(wb.width || 24) + 3}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        opacity={0.65}
                      />
                      <path
                        d={wb.kind==="moat"?wb.polyline.map((p,i)=>`${i?"L":"M"} ${p.x} ${p.y}`).join(" "):smoothPath(wb.polyline)}
                        fill="none"
                        stroke={theme.water}
                        strokeWidth={wb.width || 24}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </g>
                  );
                }
                return null;
              })}
            </g>
          )}

          {/* 4. Zoning Block Polygons */}
          {layers.zoning && (
            <g>
              {city.blocks.map((blk) => (
                <polygon
                  key={`zone_${blk.id}`} data-map-info={`${ZONE_NAMES[blk.zone]} · ${city.districts.find(d=>d.id===blk.districtId)?.name??""}`}
                  data-interactive="true"
                  onClick={() => {
                    setSelectedLandmark(null);
                    setSelectedZoneInfo({ zone: blk.zone, x: blk.center.x, y: blk.center.y });
                  }}
                  points={ptsToAttr(blk.polygon)}
                  fill={getZoneFill(blk.zone, themeId)}
                  stroke={theme.ink}
                  strokeOpacity={0.14}
                  strokeWidth="0.7"
                  className="cursor-pointer hover:opacity-85 transition-opacity"
                />
              ))}
            </g>
          )}

          {/* 5. Streets & Aqueducts */}
          {layers.streets && (
            <g>
              {city.streets.map((st) => {
                const sw =
                  st.tier === 'axial'
                    ? 8
                    : st.tier === 'sacred_way'
                    ? 7.5
                    : st.tier === 'arterial'
                    ? 5.5
                    : st.tier === 'aqueduct'
                    ? 4.5
                    : st.tier === 'local'
                    ? 3.2
                    : 2;

                const strokeCol =
                  st.tier === 'sacred_way'
                    ? theme.sacredAxis
                    : st.tier === 'aqueduct'
                    ? theme.waterStroke
                    : st.tier === 'axial' || st.tier === 'arterial'
                    ? theme.streetMajor
                    : theme.streetMinor;

                return (
                  <g key={st.id} data-map-info={st.name??({axial:"Главная улица",arterial:"Магистраль",local:"Улица",alley:"Переулок",sacred_way:"Священный путь",canal:"Канал",aqueduct:"Акведук"})[st.tier]}>
                    {(st.tier === 'axial' || st.tier === 'arterial') && (
                      <path
                        d={st.linear?st.points.map((p,i)=>`${i?"L":"M"} ${p.x} ${p.y}`).join(" "):smoothPath(st.points)}
                        fill="none"
                        stroke={theme.ink}
                        strokeOpacity={0.25}
                        strokeWidth={sw + 2}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    )}
                    <path
                      d={st.linear?st.points.map((p,i)=>`${i?"L":"M"} ${p.x} ${p.y}`).join(" "):smoothPath(st.points)}
                      fill="none"
                      stroke={strokeCol}
                      strokeWidth={sw}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeDasharray={st.tier === 'aqueduct' ? '6 3' : undefined}
                      opacity={st.tier === 'sacred_way' ? 0.85 : 1}
                    />
                  </g>
                );
              })}
            </g>
          )}

          {/* 6. Bridges */}
          {layers.water && (
            <g>
              {city.bridges.map((br, idx) => (
                <g
                  key={`br_${idx}`} data-map-info="Мост"
                  transform={`translate(${br.pos.x}, ${br.pos.y}) rotate(${(br.angle * 180) / Math.PI})`}
                >
                  <rect
                    x="-18"
                    y={-br.width / 2}
                    width="36"
                    height={br.width}
                    fill={theme.streetMajor}
                    stroke={theme.wall}
                    strokeWidth="1.5"
                    rx="1.5"
                  />
                </g>
              ))}
            </g>
          )}

          {/* 7. Buildings (including round tribal huts) & Trees */}
          {layers.buildings && (
            <g>
              {city.blocks.map((blk) => (
                <g key={`bldg_grp_${blk.id}`}>
                  {blk.buildings.map((b, bIdx) => {
                    if (b.isRound) {
                      const { cx, cy, r } = polygonCenterAndRadius(b.polygon);
                      return (
                        <g key={`b_${blk.id}_${bIdx}`} data-map-info={`${b.isRound?"Круглая хижина":b.isSacred?"Сакральное здание":b.isMonument?"Монумент":"Здание"} · ${ZONE_NAMES[b.zone]} · высота ${b.heightTier}`}>
                          <circle
                            cx={cx}
                            cy={cy}
                            r={r}
                            fill={getBuildingFill(b.zone, themeId)}
                            fillOpacity={0.85}
                            stroke={theme.ink}
                            strokeOpacity={0.55}
                            strokeWidth="0.7"
                          />
                          <circle cx={cx} cy={cy} r={1.2} fill={theme.bg} />
                        </g>
                      );
                    }
                    return (
                      <g key={`b_${blk.id}_${bIdx}`} data-map-info={`${b.isRound?"Круглая хижина":b.isSacred?"Сакральное здание":b.isMonument?"Монумент":"Здание"} · ${ZONE_NAMES[b.zone]} · высота ${b.heightTier}`}>
                        {themeId!=='blueprint'&&<polygon points={ptsToAttr(b.polygon.map(p=>({x:p.x+b.heightTier*.75,y:p.y+b.heightTier*.9})))} fill="#352918" opacity=".20" pointerEvents="none"/>}
                        <polygon
                          points={ptsToAttr(b.polygon)}
                          fill={getBuildingFill(b.zone, themeId)}
                          fillOpacity={b.heightTier === 4 ? 0.95 : 0.88}
                          stroke={theme.ink}
                          strokeOpacity={0.45}
                          strokeWidth={b.isMonument ? 1.1 : 0.55}
                        />
                        {b.courtyard && (
                          <polygon
                            points={ptsToAttr(b.courtyard)}
                            fill={theme.bg}
                            stroke={theme.ink}
                            strokeOpacity={0.35}
                            strokeWidth="0.5"
                          />
                        )}
                      </g>
                    );
                  })}
                  {blk.trees.map((tr, tIdx) => (
                    <circle
                      key={`tr_${blk.id}_${tIdx}`} data-map-info="Дерево"
                      cx={tr.x}
                      cy={tr.y}
                      r={3.2}
                      fill={themeId === 'blueprint' ? '#34D399' : '#6A8E55'}
                      opacity={0.78}
                    />
                  ))}
                </g>
              ))}
            </g>
          )}

          {/* 8. Sacred Axes */}
          {layers.sacredAxes && (
            <g>
              {city.sacredAxes.map((ax, i) => (
                <line
                  key={`ax_${i}`} data-map-info={ax.label}
                  x1={ax.from.x}
                  y1={ax.from.y}
                  x2={ax.to.x}
                  y2={ax.to.y}
                  stroke={theme.sacredAxis}
                  strokeWidth="1.6"
                  strokeDasharray="10 5"
                  opacity={0.85}
                />
              ))}
            </g>
          )}

          {/* 8B. Elemental Patron Overlay */}
          {layers.elemental && city.elementalOverlay && (
            <g opacity={0.75}>
              {city.elementalOverlay.rings.map((ring, idx) => (
                <circle
                  key={`el_ring_${idx}`} data-map-info={`Круг влияния стихии: ${city.elementalOverlay.nameRu}`}
                  cx={ring.center.x}
                  cy={ring.center.y}
                  r={ring.radius}
                  fill="none"
                  stroke={city.elementalOverlay.color}
                  strokeWidth="1.8"
                  strokeDasharray="6 4"
                />
              ))}
              {city.elementalOverlay.shapes.map((shape, idx) => {
                const isClosed =
                  city.elementalOverlay.visualStyle === 'crystal' && shape.length >= 3;
                return isClosed ? (
                  <polygon
                    key={`el_shp_${idx}`} data-map-info={`Проявление стихии: ${city.elementalOverlay.nameRu}`}
                    points={ptsToAttr(shape)}
                    fill={city.elementalOverlay.color}
                    fillOpacity={0.22}
                    stroke={city.elementalOverlay.color}
                    strokeWidth="1.6"
                  />
                ) : (
                  <polyline
                    key={`el_shp_${idx}`} data-map-info={`Проявление стихии: ${city.elementalOverlay.nameRu}`}
                    points={ptsToAttr(shape)}
                    fill="none"
                    stroke={city.elementalOverlay.color}
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeDasharray={
                      city.elementalOverlay.visualStyle === 'arcane' ? '5 3' : undefined
                    }
                  />
                );
              })}
            </g>
          )}

          {/* 9. Underground Catacombs Layer */}
          {layers.underground && city.undergroundPaths.length > 0 && (
            <g>
              {city.undergroundPaths.map((path, idx) => (
                <g key={`ug_${idx}`} data-map-info="Подземный ход / катакомбы">
                  <polyline
                    points={ptsToAttr(path)}
                    fill="none"
                    stroke={themeId === 'blueprint' ? '#F472B6' : '#7C3AED'}
                    strokeWidth="2.2"
                    strokeDasharray="4 4"
                    opacity={0.82}
                  />
                  {path.map((pt, pIdx) => (
                    <rect
                      key={`ug_node_${idx}_${pIdx}`}
                      x={pt.x - 3}
                      y={pt.y - 3}
                      width="6"
                      height="6"
                      transform={`rotate(45 ${pt.x} ${pt.y})`}
                      fill={themeId === 'blueprint' ? '#F472B6' : '#7C3AED'}
                    />
                  ))}
                </g>
              ))}
            </g>
          )}

          {/* 10. Walls, Palisades, Bastions, Towers, Gates */}
          {layers.walls && (
            <g>
              {city.walls.map((w, idx) => (
                <g key={`wall_${idx}`} data-map-info="Укрепление">
                  <polygon
                    points={ptsToAttr(w.points)}
                    fill="none"
                    stroke={w.style === 'palisade' ? '#784825' : theme.wall}
                    strokeWidth={
                      w.style === 'star_fort'
                        ? 4
                        : w.style === 'palisade'
                        ? 2.8
                        : w.style === 'inner_keep'
                        ? 2.5
                        : 3.5
                    }
                    strokeDasharray={w.style === 'palisade' ? '4 2' : undefined}
                    strokeLinejoin="miter"
                  />
                  {w.towers.map((t, tIdx) => (
                    <circle
                      key={`tw_${idx}_${tIdx}`} data-map-info="Оборонительная башня"
                      cx={t.x}
                      cy={t.y}
                      r={w.style === 'inner_keep' ? 3.5 : w.style === 'palisade' ? 2.8 : 4.8}
                      fill={w.style === 'palisade' ? '#784825' : theme.wall}
                      stroke={theme.bg}
                      strokeWidth="1"
                    />
                  ))}
                  {w.bastions.map((b, bIdx) => (
                    <circle
                      key={`bs_${idx}_${bIdx}`} data-map-info="Бастион"
                      cx={b.x}
                      cy={b.y}
                      r={3.5}
                      fill={theme.sacredAxis}
                    />
                  ))}
                  {w.gates.map((g, gIdx) => (
                    <g
                      key={`gt_${idx}_${gIdx}`} data-map-info={`Ворота: ${g.name}`}
                      transform={`translate(${g.pos.x}, ${g.pos.y}) rotate(${(g.angle * 180) / Math.PI})`}
                    >
                      <rect
                        x="-5"
                        y="-7"
                        width="10"
                        height="14"
                        fill={theme.streetMajor}
                        stroke={theme.wall}
                        strokeWidth="1.6"
                      />
                    </g>
                  ))}
                </g>
              ))}
            </g>
          )}

          {/* 11. Landmarks & Monuments */}
          <g>
            {city.landmarks.map((lm) => {
              const isSelected = selectedLandmark?.id === lm.id;
              const placed=landmarkPositions.get(lm.id)!;
              const dx=placed.x-lm.pos.x,dy=placed.y-lm.pos.y;
              const ringColor =
                lm.category === 'causal'
                  ? '#DC2626'
                  : lm.category === 'religion'
                  ? theme.sacredAxis
                  : lm.category === 'science'
                  ? '#0284C7'
                  : lm.category === 'ideology'
                  ? '#854D0E'
                  : '#0F766E';
              return (
                <g
                  key={lm.id}
                  data-map-info={`Достопримечательность: ${lm.name}`}
                  data-interactive="true"
                  onClick={() => {
                    setSelectedZoneInfo(null);
                    setSelectedLandmark(lm);
                  }}
                  className="cursor-pointer"
                >
                  {(dx||dy)?<line x1={lm.pos.x} y1={lm.pos.y} x2={placed.x} y2={placed.y} stroke={theme.ink} strokeOpacity=".6" strokeWidth=".8"/>:null}
                  <g transform={`translate(${dx},${dy})`}>
                    <circle cx={lm.pos.x} cy={lm.pos.y} r={isSelected?13:11} fill={theme.labelBg} fillOpacity=".85" stroke={ringColor} strokeWidth={isSelected?2:1}/>
                    <LandmarkGlyph lm={lm} ink={theme.ink} bg={theme.bg} accent={ringColor}/>
                  </g>
                </g>
              );
            })}
          </g>

          {layers.labels&&!compact&&<MapLabels labels={labels} ink={theme.ink} halo={theme.labelBg} info={id=>city.landmarks.find(l=>l.id===id)?.name??city.districts.find(d=>d.id===id)?.name} onClick={id=>{const lm=city.landmarks.find(l=>l.id===id);if(lm){setSelectedZoneInfo(null);setSelectedLandmark(lm);}else{const dist=city.districts.find(d=>d.id===id);if(dist){setSelectedLandmark(null);setSelectedZoneInfo({zone:dist.zone,x:dist.center.x,y:dist.center.y});}}}}/>}
          {/* 12. Ornate Fantasy Map Border Frame & Compass Rose */}
          <rect
            x="10"
            y="10"
            width={city.width - 20}
            height={city.height - 20}
            fill="none"
            stroke="#8B6834"
            strokeOpacity={0.55}
            strokeWidth="2"
          />
          <rect
            x="16"
            y="16"
            width={city.width - 32}
            height={city.height - 32}
            fill="none"
            stroke={theme.ink}
            strokeOpacity={0.25}
            strokeWidth="0.8"
          />
          {/* Corner Diamonds */}
          {[
            [16, 16],
            [city.width - 16, 16],
            [16, city.height - 16],
            [city.width - 16, city.height - 16],
          ].map(([cx, cy], idx) => (
            <polygon
              key={`cn_${idx}`}
              points={`${cx},${cy - 5} ${cx + 5},${cy} ${cx},${cy + 5} ${cx - 5},${cy}`}
              fill="#B4822C"
              stroke={theme.ink}
              strokeWidth="0.6"
            />
          ))}

          {/* Compass Rose */}
          <g transform={`translate(${city.width - 54}, 54)`} opacity={0.88}>
            <circle
              cx="0"
              cy="0"
              r="22"
              fill={theme.labelBg}
              stroke="#8B6834"
              strokeWidth="1.2"
            />
            <polygon points="0,-18 4,-4 0,-7 -4,-4" fill={theme.sacredAxis} />
            <polygon points="0,18 4,4 0,7 -4,4" fill={theme.ink} opacity="0.45" />
            <polygon points="18,0 4,4 7,0 4,-4" fill={theme.ink} opacity="0.45" />
            <polygon points="-18,0 -4,4 -7,0 -4,-4" fill={theme.ink} opacity="0.45" />
            <text x="0" y="-25" textAnchor="middle" fontSize="9" fontWeight="700" fill={theme.ink}>
              С
            </text>
          </g>

          {/* Scale Bar */}
          {!compact && (
            <g transform={`translate(34, ${city.height - 34})`} opacity={0.88}>
              <rect x="-6" y="-16" width="124" height="26" rx="4" fill={theme.labelBg} />
              <line x1="0" y1="0" x2="100" y2="0" stroke={theme.ink} strokeWidth="2" />
              <line x1="0" y1="-4" x2="0" y2="4" stroke={theme.ink} strokeWidth="1.5" />
              <line x1="50" y1="-3" x2="50" y2="3" stroke={theme.ink} strokeWidth="1.2" />
              <line x1="100" y1="-4" x2="100" y2="4" stroke={theme.ink} strokeWidth="1.5" />
              <text x="0" y="-6" fontSize="8" fill={theme.ink} fontFamily="IBM Plex Mono, monospace">
                0
              </text>
              <text x="44" y="-6" fontSize="8" fill={theme.ink} fontFamily="IBM Plex Mono, monospace">
                250м
              </text>
              <text x="86" y="-6" fontSize="8" fill={theme.ink} fontFamily="IBM Plex Mono, monospace">
                500м
              </text>
            </g>
          )}
        </svg>

        {/* Zoom Controls (Bottom Right, touch-friendly >=44px on mobile) */}
        <MapInspector ref={hover}/>
        {!compact && (
          <div className="absolute bottom-3 right-3 flex items-center gap-1 p-1 bg-[#FAF6EC]/95 border border-[#CBB68B] rounded-lg shadow-sm z-20">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.25).toFixed(2))))}
              aria-label="Уменьшить"
              className="min-w-[40px] min-h-[40px] sm:min-w-[30px] sm:min-h-[30px] flex items-center justify-center text-[#1B1610] hover:bg-[#EFE4CB] rounded-md transition-colors"
            >
              <Minus className="w-4 h-4" />
            </button>
            <span className="px-1.5 text-xs font-mono-tabular text-[#5C4B35] min-w-[44px] text-center">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(4.0, Number((z + 0.25).toFixed(2))))}
              aria-label="Увеличить"
              className="min-w-[40px] min-h-[40px] sm:min-w-[30px] sm:min-h-[30px] flex items-center justify-center text-[#1B1610] hover:bg-[#EFE4CB] rounded-md transition-colors"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={resetView}
              title="Сбросить масштаб"
              aria-label="Сбросить масштаб"
              className="min-w-[40px] min-h-[40px] sm:min-w-[30px] sm:min-h-[30px] flex items-center justify-center text-[#1B1610] hover:bg-[#EFE4CB] rounded-md transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Selected Landmark / Zone Inspector Overlay */}
        {!compact && (selectedLandmark || selectedZoneInfo) && (
          <div className="absolute top-3 left-3 w-80 max-w-[calc(100%-1.5rem)] bg-[#FAF6EC]/98 border border-[#CBB68B] rounded-xl shadow-lg p-4 z-20">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-xs font-medium text-[#6B5A42]">
                  {selectedLandmark
                    ? selectedLandmark.category === 'causal'
                      ? 'Причинно-следственный объект'
                      : selectedLandmark.category === 'religion'
                      ? 'Сакральная доминанта'
                      : selectedLandmark.category === 'science'
                      ? 'Наука и просвещение'
                      : selectedLandmark.category === 'ideology'
                      ? 'Идеологический узел'
                      : 'Культурный объект'
                    : 'Квартал поселения'}
                </div>
                <h3 className="font-display text-xl font-bold text-[#1B1610] mt-0.5">
                  {selectedLandmark ? selectedLandmark.name : ZONE_NAMES[selectedZoneInfo!.zone]}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedLandmark(null);
                  setSelectedZoneInfo(null);
                }}
                aria-label="Закрыть карточку"
                className="min-w-[36px] min-h-[36px] flex items-center justify-center text-[#6B5A42] hover:text-[#1B1610] rounded-md hover:bg-[#EFE4CB]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {selectedLandmark ? (
              <div className="mt-2.5 space-y-2 text-xs leading-relaxed text-[#3B2F21]">
                <p>{selectedLandmark.description}</p>
                <div className="pt-2 border-t border-[#E6D9BD] text-[#854D0E] font-medium">
                  Почему здесь: {selectedLandmark.reason}
                </div>
                {onNavigate && (
                  <div className="pt-1">
                    <CrossLink
                      label="Подробнее о причинных законах в Каталоге"
                      onClick={() =>
                        onNavigate({
                          tab: 'catalog',
                          category:
                            selectedLandmark.category === 'causal' ? 'causality' : 'symbols',
                        })
                      }
                    />
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-2 space-y-2 text-xs leading-relaxed text-[#3B2F21]">
                <p>
                  Квартал сформирован сочетанием эры, политии, идеологии и ландшафта.
                </p>
                {onNavigate && (
                  <CrossLink
                    label="Справочник зон и знаков карты"
                    onClick={() => onNavigate({ tab: 'catalog', category: 'symbols' })}
                  />
                )}
              </div>
            )}
          </div>
        )}

        {/* Hint bar */}
        {!compact && !selectedLandmark && !selectedZoneInfo && (
          <div className="hidden md:flex items-center gap-1.5 absolute bottom-3 left-3 px-3 py-1.5 bg-[#FAF6EC]/90 border border-[#CBB68B] rounded-lg text-xs text-[#5C4B35] pointer-events-none">
            <Maximize2 className="w-3.5 h-3.5" />
            <span>Нажмите на доминанту или квартал · Перетаскивание и зум двумя пальцами</span>
          </div>
        )}
      </div>
    </div>
  );
};

const LandmarkGlyph: React.FC<{
  lm: Landmark;
  ink: string;
  bg: string;
  accent: string;
}> = ({ lm, ink, bg, accent }) => {
  const { x, y } = lm.pos;
  switch (lm.iconType) {
    case 'temple_sun':
      return (
        <g transform={`translate(${x}, ${y})`}>
          <circle r="9" fill={accent} stroke={bg} strokeWidth="1.5" />
          <circle r="4" fill={bg} />
        </g>
      );
    case 'palace':
    case 'fortress_abbey':
      return (
        <g transform={`translate(${x}, ${y})`}>
          <rect x="-7" y="-7" width="14" height="14" fill={accent} stroke={bg} strokeWidth="1.2" />
          <rect x="-3" y="-3" width="6" height="6" fill={bg} />
        </g>
      );
    case 'sacred_grove':
      return (
        <g transform={`translate(${x}, ${y})`}>
          <circle cx="-3" cy="2" r="5" fill="#2E6F40" stroke={bg} strokeWidth="1" />
          <circle cx="4" cy="2" r="4.5" fill="#3B8750" stroke={bg} strokeWidth="1" />
          <circle cx="0" cy="-3" r="5.5" fill="#245C33" stroke={bg} strokeWidth="1" />
        </g>
      );
    case 'academy':
      return (
        <g transform={`translate(${x}, ${y})`}>
          <polygon points="0,-9 9,-2 0,5 -9,-2" fill="#0284C7" stroke={bg} strokeWidth="1.2" />
          <rect x="-5" y="3" width="10" height="4" fill="#0369A1" stroke={bg} strokeWidth="0.9" />
        </g>
      );
    case 'totem':
      return (
        <g transform={`translate(${x}, ${y})`}>
          <polygon points="0,-10 7,7 -7,7" fill="#9A3412" stroke={bg} strokeWidth="1.2" />
          <circle cx="0" cy="1" r="2.2" fill="#FDE68A" />
        </g>
      );
    case 'observatory':
    case 'spire':
      return (
        <g transform={`translate(${x}, ${y})`}>
          <polygon points="0,-10 8,6 -8,6" fill={accent} stroke={bg} strokeWidth="1.2" />
          <circle cx="0" cy="1" r="2.5" fill={bg} />
        </g>
      );
    default:
      return (
        <g transform={`translate(${x}, ${y})`}>
          <rect
            x="-6"
            y="-6"
            width="12"
            height="12"
            transform="rotate(45)"
            fill={accent}
            stroke={bg}
            strokeWidth="1.2"
          />
          <circle r="2.2" fill={ink === '#E2EFFA' ? bg : '#FFFFFF'} />
        </g>
      );
  }
};
