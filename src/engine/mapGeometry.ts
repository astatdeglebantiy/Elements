import { contours } from 'd3-contour';
import type { MultiPolygon } from 'geojson';
import type { WorldMapData, WorldBiomeId } from '../types/world';
import { createTerrainField, SEA_LEVEL } from './terrainField';

// Contours are renderer-independent vector features. The solver's samples are never
// exposed as individual tiles or drawn as square borders.
export interface MapArea {
  geometry: MultiPolygon;
  path: string;
}
export interface MapGeometry {
  land: MapArea;
  shallows: MapArea;
  relief:{area:MapArea;kind:'shadow'|'light'|'highland';opacity:number}[];
  biomes: {id:WorldBiomeId;area:MapArea}[];
  regions: {id:number;area:MapArea}[];
  continents:{id:string;area:MapArea}[];
}
type Ring=number[][];
function smoothRing(ring:Ring,passes:number):Ring{
  let points=ring.slice(0,-1);
  for(let pass=0;pass<passes;pass++){
    const next:Ring=[];
    for(let i=0;i<points.length;i++){
      const a=points[i],b=points[(i+1)%points.length];
      next.push([0.75*a[0]+0.25*b[0],0.75*a[1]+0.25*b[1]],[0.25*a[0]+0.75*b[0],0.25*a[1]+0.75*b[1]]);
    }
    points=next;
  }
  return points.length?[...points,points[0]]:ring;
}
function areaFor(values:number[],cols:number,rows:number,w:number,h:number,threshold:number,passes=1):MapArea{
  const raw=contours().size([cols,rows]).smooth(true).contour(values,threshold);
  const coordinates=raw.coordinates.map(poly=>poly.map(ring=>smoothRing(ring,passes).map(p=>[p[0]*w/cols,p[1]*h/rows])));
  const path=coordinates.map(poly=>poly.map(ring=>ring.length?'M'+ring.map(p=>p.map(v=>v.toFixed(2)).join(',')).join('L')+'Z':'').join('')).join('');
  return {geometry:{type:'MultiPolygon',coordinates},path};
}
export function buildMapGeometry(world:WorldMapData):MapGeometry{
  // Coast and bathymetry are sampled directly from a continuous function at a
  // finer resolution than the economy model. The resulting iso-lines are smooth.
  const cols=world.cols*3,rows=world.rows*3;
  const field=createTerrainField(world.seed,world.landform);
  const values=Array.from({length:cols*rows},(_,i)=>field((i%cols+0.5)/cols,(Math.floor(i/cols)+0.5)/rows).elevation);
  const land=areaFor(values,cols,rows,world.width,world.height,SEA_LEVEL,1);
  const shallows=areaFor(values,cols,rows,world.width,world.height,0.29,1);
  // Northwest illumination over the continuous height field. Vector bands keep
  // relief inexpensive and exportable without embedding a raster texture.
  const illumination=values.map((v,i)=>{
    const x=i%cols,y=Math.floor(i/cols);
    const dx=values[y*cols+Math.min(cols-1,x+1)]-values[y*cols+Math.max(0,x-1)];
    const dy=values[Math.min(rows-1,y+1)*cols+x]-values[Math.max(0,y-1)*cols+x];
    return v>=SEA_LEVEL?dx+dy:0;
  });
  const relief:MapGeometry['relief']=[
    {area:areaFor(values,cols,rows,world.width,world.height,.60,1),kind:'highland',opacity:.10},
    {area:areaFor(illumination.map(v=>-v),cols,rows,world.width,world.height,.009,1),kind:'shadow',opacity:.13},
    {area:areaFor(illumination.map(v=>-v),cols,rows,world.width,world.height,.020,1),kind:'shadow',opacity:.13},
    {area:areaFor(illumination,cols,rows,world.width,world.height,.010,1),kind:'light',opacity:.16}
  ];
  // Nearest simulation samples define categorical zones. Their masks are blurred
  // before contour extraction so borders are continuous, not tile-edge polylines.
  const biomes=[...new Set(world.cells.filter(c=>c.isLand).map(c=>c.biome))]
    .map(id=>({id,area:maskMapArea(world,i=>world.cells[i].isLand&&world.cells[i].biome===id)}));
  const regions=world.regions.map(region=>({id:region.id,area:maskMapArea(world,i=>world.cells[i].isLand&&world.cells[i].regionId===region.id)}));
  const continents=world.continents.map(c=>({id:c.id,area:maskMapArea(world,i=>world.cells[i].isLand&&world.cells[i].continentId===c.id)}));
  return {land,shallows,biomes,regions,continents,relief};
}
// Convert projected map geometry to lon/lat for the shared orthographic renderer.
// D3 uses clockwise exterior geographic rings (small polygons).
export function geographicArea(area:MapArea,width:number,height:number):MultiPolygon{
  return {type:'MultiPolygon',coordinates:area.geometry.coordinates.map(poly=>poly.map((ring,index)=>{
    const converted=ring.map(([x,y])=>[x/width*360-180,90-y/height*180]);
    let signed=0;
    for(let i=0;i<converted.length-1;i++)signed+=converted[i][0]*converted[i+1][1]-converted[i+1][0]*converted[i][1];
    if((index===0&&signed>0)||(index>0&&signed<0))converted.reverse();
    return converted;
  }))};
}

export function maskMapArea(world:WorldMapData,matches:(i:number)=>boolean):MapArea{
    const c=world.cols,r=world.rows;
    const base=world.cells.map((_,i)=>matches(i)?1:0);
    const blur=base.map((v,i)=>{
      let sum=v*4,weight=4;
      const x=i%c,y=Math.floor(i/c);
      for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]]){
        if(x+dx>=0&&x+dx<c&&y+dy>=0&&y+dy<r){sum+=base[(y+dy)*c+x+dx];weight++;}
      }
      return sum/weight;
    });
    return areaFor(blur,c,r,world.width,world.height,0.40,2);
}
