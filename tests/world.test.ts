import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateWorld, DEFAULT_WORLD_SETTINGS } from '../src/engine/worldGenerator';
import { simulateWorld, worldAtYear, FINAL_YEAR } from '../src/engine/simulation';
import { BIOMES } from '../src/data/elementals';
import { applyWorldEdits, newProject, readProject } from '../src/engine/worldProject';
import { generateCity } from '../src/engine/cityGenerator';

test('world grid size and seeded generation are deterministic',()=>{
  const one=generateWorld(3084,{size:1,landform:'terra'});
  const two=generateWorld(3084);
  assert.equal(two.cols*two.rows,two.cells.length);
  assert.ok(two.cells.length/one.cells.length>1.9);
  assert.deepEqual(two,generateWorld(3084,DEFAULT_WORLD_SETTINGS));
  assert.ok(new Set(two.cells.filter(c=>c.isLand).map(c=>c.biome)).size>7);
  assert.ok(two.cells.every(c=>BIOMES[c.biome]));
});

test('all landforms generate valid cells and settlements across seeds',()=>{
  for(const landform of ['terra','pangaea','archipelago','remote'] as const){
    for(const seed of [1,42,3084,8923]){
      const world=generateWorld(seed,{size:1,landform});
      assert.ok(world.cities.length>0,`${landform} ${seed}`);
      assert.ok(world.cells.some(c=>!c.isLand));
      assert.ok(world.cells.some(c=>c.isLand));
      assert.ok(world.cities.every(c=>world.cells.some(cell=>cell.isLand&&cell.x===c.pos.x&&cell.y===c.pos.y)));
    }
  }
});
test('history has deterministic reachable state and no dangling references',()=>{
  const base=generateWorld(3084);
  const sim=simulateWorld(base);
  assert.deepEqual(sim,simulateWorld(base));
  const early=worldAtYear(base,sim,0);
  const later=worldAtYear(base,sim,FINAL_YEAR);
  assert.equal(early.cities.length,0);
  assert.equal(later.cities.length,base.cities.length);
  assert.ok(later.cities.some(c=>c.eraId!=='tribal_dawn'));
  assert.ok(sim.chronicle.events.some(e=>e.category==='science'));
  for(const frame of sim.frames){
    const w=worldAtYear(base,sim,frame.year);
    const ids=new Set(w.cities.map(c=>c.id));
    const regions=new Set(w.regions.map(r=>r.id));
    assert.ok(w.cities.every(c=>c.foundedYear<=frame.year&&Number.isFinite(c.population)&&c.population!>=30));
    assert.ok(w.tradeRoutes.every(r=>ids.has(r.fromCityId)&&ids.has(r.toCityId)));
    assert.ok(w.cells.every(c=>c.regionId===null||regions.has(c.regionId)));
    assert.ok(w.greatPlaces.every(p=>p.builtYear<=frame.year));
  }
  const pin=later.cities[0];
  const city=generateCity({...pin,populationOverride:pin.population});
  assert.equal(city.metrics.population,pin.population);
});
test('project persistence validates data and changes only the editable snapshot',()=>{
  const base=generateWorld(3084);
  const present=worldAtYear(base,simulateWorld(base),FINAL_YEAR);
  const original=present.cities[0];
  const project=newProject(3084);
  project.edits[original.id]={...original,name:'Тестовое поселение',populationOverride:1000};
  const saved=readProject(JSON.stringify(project));
  const edited=applyWorldEdits(present,saved.edits);
  assert.equal(edited.cities[0].name,'Тестовое поселение');
  assert.equal(edited.cities[0].population,1000);
  assert.notEqual(present.cities[0].name,'Тестовое поселение');
  const removed=applyWorldEdits(present,{[original.id]:null});
  assert.ok(!removed.cities.some(c=>c.id===original.id));
  assert.ok(!removed.tradeRoutes.some(r=>r.fromCityId===original.id||r.toCityId===original.id));
  assert.throws(()=>readProject('{"version":2}'));
});

import { buildMapGeometry, geographicArea } from '../src/engine/mapGeometry';
import { geoOrthographic, geoPath } from 'd3-geo';
test('landforms have distinct continuous coastlines and rare elemental biomes',()=>{
  const area=(ring:number[][])=>Math.abs(ring.slice(1).reduce((s,p,i)=>s+ring[i][0]*p[1]-p[0]*ring[i][1],0))/2;
  for(const seed of [1,42,3084,8923]){
    for(const landform of ['terra','pangaea','archipelago','remote'] as const){
      const world=generateWorld(seed,{size:1,landform});
      const map=buildMapGeometry(world);
      const areas=map.land.geometry.coordinates.map(p=>area(p[0])).sort((a,b)=>b-a);
      const total=areas.reduce((a,b)=>a+b,0);
      assert.ok(map.land.path.startsWith('M'));
      if(landform==='pangaea')assert.ok(areas[0]/total>0.9);
      if(landform==='archipelago')assert.ok(areas[0]/total<0.2&&areas.length>12);
      if(landform==='terra'||landform==='remote')assert.ok(areas[0]/total<0.8);
      const land=world.cells.filter(c=>c.isLand);
      const special=land.filter(c=>c.biome.startsWith('elemental_'));
      assert.ok(new Set(special.map(c=>c.biome)).size<=4);
      assert.ok(special.length/land.length<0.2);
      const render=geoPath(geoOrthographic().scale(200).translate([200,200]));
      assert.ok(render(geographicArea(map.land,world.width,world.height)));
    }
  }
});

test('historical sovereignty, diplomacy and territorial ownership stay consistent',()=>{
  let wars=0,alliances=0,transfers=0,migrations=0;
  for(const seed of [1,42,3084,8923]){
    const base=generateWorld(seed,{size:seed===8923?2:1,landform:'terra'});
    const simulation=simulateWorld(base);
    const events=simulation.chronicle.events;
    wars+=events.filter(e=>e.title.startsWith('Конфликт:')).length;
    alliances+=events.filter(e=>e.title.startsWith('Союз:')).length;
    transfers+=events.filter(e=>e.title.startsWith('Переход ')).length;
    migrations+=events.filter(e=>e.title.startsWith('Переселение ')).length;
    const first=structuredClone(simulation.frames[0]);
    assert.equal(first.regions.length,0);
    for(const f of simulation.frames){
      const ids=new Set(f.regions.map(r=>r.id));
      const pins=new Map(f.settlements.map(s=>[s.pin.id,s.pin]));
      assert.equal(ids.size,f.regions.length);
      assert.ok(f.settlements.every(s=>s.pin.regionId===null||ids.has(s.pin.regionId)));
      for(const r of f.regions){
        const cap=pins.get(r.capitalCityId!);
        assert.ok(cap?.isCapital&&cap.regionId===r.id);
        assert.equal(f.settlements.filter(s=>s.pin.regionId===r.id&&s.pin.isCapital).length,1);
        assert.ok(r.foundedYear!<=f.year&&r.stability!>=0&&r.stability!<=1);
      }
      assert.ok(f.relations.every(r=>ids.has(r.fromRegionId)&&ids.has(r.toRegionId)&&r.fromRegionId!==r.toRegionId));
      assert.ok(f.alliances.every(a=>a.memberCityIds.every(id=>pins.has(id))));
      for(const route of f.routes){
        const a=pins.get(route.fromCityId)?.regionId,b=pins.get(route.toCityId)?.regionId;
        assert.ok(!f.relations.some(r=>r.status==='war'&&((r.fromRegionId===a&&r.toRegionId===b)||(r.fromRegionId===b&&r.toRegionId===a))));
      }
    }
    const w=worldAtYear(base,simulation,FINAL_YEAR);
    assert.ok(w.regions.length>0);
    for(const c of w.cities.filter(c=>c.regionId!==null)){
      const cell=w.cells.find(x=>x.x===c.pos.x&&x.y===c.pos.y);
      assert.equal(cell?.regionId,c.regionId);
    }
    assert.ok(w.cells.every(c=>c.isLand||c.regionId===null));
    const capital=w.cities.find(c=>c.isCapital)!;
    const edited=applyWorldEdits(w,{[capital.id]:null});
    const after=new Set(edited.regions.map(r=>r.id));
    assert.ok(edited.relations?.every(r=>after.has(r.fromRegionId)&&after.has(r.toRegionId)));
    assert.ok(edited.regions.every(r=>edited.cities.some(c=>c.id===r.capitalCityId&&c.regionId===r.id)));
    assert.deepEqual(simulation.frames[0],first);
  }
  assert.ok(wars>0&&alliances>0&&transfers>0&&migrations>0);
});

import {naturalFeatures,placeLabels,placeMarkers} from '../src/engine/cartography';
test('cartographic labels and displaced markers do not overlap in dense clusters',()=>{
  const markers=Array.from({length:12},(_,i)=>({id:String(i),x:400+(i%3),y:300,radius:9,priority:100-i}));
  const placed=placeMarkers(markers,800,600);
  assert.equal(placed.length,markers.length);
  assert.equal(placed[0].x,markers[0].x);
  for(let i=0;i<placed.length;i++)for(let j=i+1;j<placed.length;j++){
    const a=placed[i],b=placed[j];
    assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>=a.radius+b.radius);
  }
  const labels=placeLabels(placed.map(p=>({...p,name:'Название '+p.id,fontSize:12})),800,600,placed);
  assert.ok(labels.length>0);
  const overlaps=(a:{left:number;top:number;width:number;height:number},b:{left:number;top:number;width:number;height:number})=>a.left<b.left+b.width&&a.left+a.width>b.left&&a.top<b.top+b.height&&a.top+a.height>b.top;
  for(let i=0;i<labels.length;i++){
    const a=labels[i];
    assert.ok(a.left>=0&&a.top>=0&&a.left+a.width<=800&&a.top+a.height<=600);
    for(let j=i+1;j<labels.length;j++)assert.ok(!overlaps(a,labels[j]));
    for(const p of placed)assert.ok(!overlaps(a,{left:p.x-p.radius,top:p.y-p.radius,width:2*p.radius,height:2*p.radius}));
  }
});
test('natural names are deterministic and correspond to generated geography',()=>{
  for(const landform of ['terra','pangaea','archipelago','remote'] as const){
    const world=generateWorld(3084,{size:1,landform});
    const features=naturalFeatures(world);
    assert.deepEqual(features,naturalFeatures(world));
    assert.ok(features.length>=8);
    assert.equal(new Set(features.map(n=>n.name)).size,features.length);
    for(const f of features){
      assert.ok(f.pos.x>=0&&f.pos.y>=0&&f.pos.x<world.width&&f.pos.y<world.height);
      assert.ok(BIOMES[f.biome]);
      if(f.kind==='Море'||f.kind==='Океаническая область')assert.ok(f.biome==='deep_ocean'||f.biome==='shallow_sea');
    }
    assert.deepEqual(features,naturalFeatures(worldAtYear(world,simulateWorld(world),FINAL_YEAR)));
  }
});

import {insidePolygon,nearestWallPoint,constrainStreets} from '../src/engine/streetGeometry';
import {RESOURCE_IDS} from '../src/engine/economy';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {ControlDeck} from '../src/components/ControlDeck';
import {CatalogView} from '../src/components/CatalogView';
import {ScriptureView} from '../src/components/ScriptureView';

test('minor streets stop within fortified perimeters, including a concave star fort',()=>{
  const polygon=[{x:0,y:0},{x:100,y:0},{x:100,y:100},{x:60,y:100},{x:50,y:50},{x:40,y:100},{x:0,y:100}];
  const clipped=constrainStreets([{id:'road',tier:'alley',points:[{x:-20,y:70},{x:120,y:70}]}],[{points:polygon,bastions:[],towers:[],gates:[],style:'star_fort',hasMoat:true}]);
  assert.ok(clipped.length>=2);
  let fortified=0,minor=0;
  const world=generateWorld(3084);
  for(const pin of world.cities.slice(0,20)){
    const city=generateCity({...pin,populationOverride:pin.population,traditions:[...new Set([...pin.traditions,'bastions' as const])]});
    if(!city.walls.length)continue;fortified++;
    for(const s of city.streets.filter(s=>!s.gateApproach&&s.tier!=='aqueduct'&&s.tier!=='canal')){
      if(s.tier==='alley'||s.tier==='local')minor++;
      for(let i=1;i<s.points.length;i++){
        const a=s.points[i-1],b=s.points[i],steps=Math.ceil(Math.hypot(b.x-a.x,b.y-a.y));
        for(let k=0;k<=steps;k++){
          const t=k/Math.max(1,steps),p={x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};
          assert.ok(insidePolygon(p,city.walls[0].points));
          assert.ok(city.walls.every(w=>nearestWallPoint(p,w.points).distance>=(w.hasMoat?13:5)));
        }
      }
    }
    for(const wall of city.walls)assert.ok(wall.gates.every(g=>nearestWallPoint(g.pos,wall.points).distance<.01));
  }
  assert.ok(fortified>0&&minor>0);
});
test('multigood stocks, inputs and payments balance and trade follows terrain',()=>{
  let shipped=0,sea=0,land=0;
  for(const landform of ['terra','archipelago'] as const){
    const base=generateWorld(8923,{size:2,landform}),sim=simulateWorld(base);
    const prev=new Map<string,import('../src/types/world').SettlementEconomy>();
    for(const frame of sim.frames){
      let revenue=0,expense=0;
      const importTotal=Object.fromEntries(RESOURCE_IDS.map(r=>[r,0])),exportTotal={...importTotal};
      for(const s of frame.settlements){
        const e=s.economy,a=e.resources!;
        assert.equal(e.wealth,e.treasuryOpening!+e.tradeRevenue!-e.tradeExpense!-(e.taxPaid??0)+(e.publicPayments??0)+(e.treasuryRelief??0));
        assert.ok(e.wealth>=0);
        revenue+=e.tradeRevenue!;expense+=e.tradeExpense!;
        for(const r of RESOURCE_IDS){
          const v=a[r];assert.ok(Object.values(v).every(n=>Number.isSafeInteger(n)&&n>=0));
          assert.equal(v.stock,v.opening+v.produced+v.imported-v.exported-v.consumed-v.input-v.lost-(v.construction??0)-(v.publicUse??0));
          assert.ok(v.consumed<=v.demand);
          if(prev.has(s.pin.id))assert.equal(v.opening,prev.get(s.pin.id)!.resources![r].stock);
          importTotal[r]+=v.imported;exportTotal[r]+=v.exported;
        }
        prev.set(s.pin.id,e);
      }
      assert.equal(revenue,expense);
      for(const r of RESOURCE_IDS)assert.equal(importTotal[r],exportTotal[r]);
      for(const r of frame.completedTrade){
        assert.ok(r.path&&r.path.length>1);
        const sold=r.shipments!.reduce((sum,s)=>sum+s.quantity,0);shipped+=sold;
        assert.ok(sold<=(r.capacity??0));
        if(r.isMaritime)sea++;else {
          land++;
          for(const p of r.path!){
            const x=Math.min(base.cols-1,Math.max(0,Math.floor(p.x/base.width*base.cols))),y=Math.min(base.rows-1,Math.max(0,Math.floor(p.y/base.height*base.rows)));
            assert.ok(base.cells[y*base.cols+x].isLand);
          }
        }
      }
    }
  }
  assert.ok(shipped>0&&sea>0&&land>0);
});
test('read-only panels render data instead of sandbox editor buttons',()=>{
  const world=generateWorld(3084),pin=world.cities[0],city=generateCity(pin);
  const noop=()=>{};
  const deck=(editable:boolean)=>renderToStaticMarkup(React.createElement(ControlDeck,{world,city,config:pin,editable,onChange:noop,onSaveCity:noop,isSaved:false}));
  assert.doesNotMatch(deck(false),/Подобрать другое название|Новый seed ландшафта|disabled=""/);
  assert.match(deck(true),/Подобрать другое название/);
  const catalog=(editable:boolean)=>renderToStaticMarkup(React.createElement(CatalogView,{world,initialCategory:'races',editable,onNavigate:noop}));
  assert.doesNotMatch(catalog(false),/Заселить город/);
  assert.match(catalog(true),/Заселить город/);
  const scriptures=(editable:boolean)=>renderToStaticMarkup(React.createElement(ScriptureView,{world,editable,initialReligion:pin.religion,initialRaceId:pin.raceId,initialElementalId:pin.elementalId,initialCityName:pin.name}));
  assert.doesNotMatch(scriptures(false),/Новый список|<select/);
  assert.match(scriptures(true),/Новый список/);
});

test('Terra has three major land masses and elemental lands precede settlement',()=>{
  for(const seed of [1,42,3084,8923,445566]){
    const world=generateWorld(seed,{size:1,landform:'terra'});
    const areas=buildMapGeometry(world).land.geometry.coordinates.map(p=>Math.abs(p[0].slice(1).reduce((s,q,i)=>s+p[0][i][0]*q[1]-q[0]*p[0][i][1],0))/2).sort((a,b)=>b-a);
    const total=areas.reduce((a,b)=>a+b,0);
    assert.equal(areas.filter(v=>v/total>.07).length,3);
    const sources=world.cells.filter(c=>c.elementalSourceId);
    assert.ok(sources.length>0);
    for(const c of sources){
      const node=world.elementalNodes.find(n=>n.id===c.elementalSourceId);
      assert.ok(node&&c.biome===`elemental_${node.elementalId}`);
    }
    for(const city of world.cities){
      const c=world.cells.find(c=>c.x===city.pos.x&&c.y===city.pos.y);
      if(c?.elementalSourceId)assert.equal(c.biome,`elemental_${city.elementalId}`);
    }
  }
});

import {areaLabelPath,cellAtPoint} from '../src/engine/cartography';
import {geographicLabels} from '../src/components/GeographicLabels';
import {WorldMapView} from '../src/components/WorldMapView';
import {NatureView} from '../src/components/NatureView';
import {HeraldryEmblem} from '../src/components/HeraldryEmblem';
import {generateHeraldry} from '../src/engine/heraldry';
import {civicInstitution} from '../src/engine/civicInstitutions';
import {IDEOLOGIES,RELIGIONS} from '../src/data/doctrines';
test('geographic labels use river paths and connected areas, with a separate nature directory',()=>{
  const world=generateWorld(3084,{size:1,landform:'terra'});
  const features=naturalFeatures(world);
  const labels=geographicLabels(world,features);
  assert.equal(labels.filter(l=>l.kind==='river').length,world.rivers.length);
  assert.deepEqual(labels.filter(l=>l.kind==='river').map(l=>l.path),world.rivers);
  for(const f of features.filter(f=>f.cellIds?.length)){
    const ids=new Set(f.cellIds);
    const path=areaLabelPath(world,f.cellIds!);
    assert.ok(path.length>1);
    if(path.length>2)assert.ok(path.every(p=>ids.has(cellAtPoint(world,p)!.id)));
  }
  const noop=()=>{};
  const html=renderToStaticMarkup(React.createElement(WorldMapView,{world,themeId:'parchment',onThemeChange:noop,onOpenCity:noop,onNavigate:noop}));
  assert.match(html,/<textPath/);
  assert.match(html,/data-region-id=/);
  assert.match(html,/Сохранить в/);
  assert.doesNotMatch(html,/Поселения мира/);
  assert.match(html,/Выберите объект на карте/);
  const natureHtml=renderToStaticMarkup(React.createElement(NatureView,{world,onMap:noop}));
  assert.match(natureHtml,/Природные объекты/);
  assert.match(natureHtml,/На карте/);
});
test('heraldry is seeded, diverse, and rendered in both flag and shield',()=>{
  const charges=new Set<string>();
  for(let seed=0;seed<200;seed++){
    const religion=RELIGIONS[seed%RELIGIONS.length].id,ideology=IDEOLOGIES[seed%IDEOLOGIES.length].id;
    const spec=generateHeraldry(seed,'solar',ideology,religion,'state');
    charges.add(spec.charge);
    assert.deepEqual(spec,generateHeraldry(seed,'solar',ideology,religion,'state'));
    for(const variant of ['shield','flag'] as const)assert.match(renderToStaticMarkup(React.createElement(HeraldryEmblem,{spec,variant})),/<svg/);
  }
  assert.ok(charges.size>=30);
  assert.ok(civicInstitution('federalism').autonomy>civicInstitution('imperial').autonomy);
  assert.ok(civicInstitution('stratocracy').mobilization>civicInstitution('mercantile').mobilization);
});

import {landGroups} from '../src/engine/geography';
import {buildAnthem} from '../src/engine/anthemSynthesizer';
import {generateCountryName} from '../src/engine/nameGenerator';
test('seed changes the landmass geometry, and every geographical name belongs to one connected component',()=>{
  for(const landform of ['terra','pangaea','archipelago','remote'] as const){
    let previous:ReturnType<typeof generateWorld>|undefined;
    for(const seed of [1,42,3084,8923,445566]){
      const w=generateWorld(seed,{size:1,landform});
      const groups=landGroups(w.cells,w.cols,w.rows);
      assert.equal(groups.length,w.continents.length);
      assert.equal(new Set(w.continents.map(c=>c.name)).size,w.continents.length);
      for(const group of groups){
        assert.equal(new Set(group.map(c=>c.continentId)).size,1);
        const c=w.continents.find(c=>c.id===group[0].continentId)!;
        assert.ok(c&&group.some(v=>v.x===c.center.x&&v.y===c.center.y));
        if(c.kind==='island')assert.ok(!geographicLabels(w,[]).some(l=>l.id===c.id));
      }
      assert.ok(w.cities.every(p=>w.cells.find(c=>c.x===p.pos.x&&c.y===p.pos.y)?.continentId===p.continentId));
      const coast=w.cells.filter(c=>c.biome==='coastal_lowland');
      assert.ok(coast.length>0);
      for(const c of coast){
        const x=c.id%w.cols,y=Math.floor(c.id/w.cols);
        assert.ok(w.cells.some(v=>!v.isLand&&Math.abs(v.id%w.cols-x)+Math.abs(Math.floor(v.id/w.cols)-y)<=2));
      }
      if(previous){const prev=previous;const union=w.cells.filter((c,i)=>c.isLand||prev.cells[i].isLand).length;
        assert.ok(w.cells.filter((c,i)=>c.isLand!==prev.cells[i].isLand).length/union>.22);}
      previous=w;
    }
  }
});
test('original anthem arrangements vary, have independent tracks and a complete extended loop',()=>{
  const world=generateWorld(3084);
  const lengths=new Set<number>(),patterns=new Set<string>(),progressions=new Set<string>(),names=new Set<string>();
  for(const pin of world.cities){
    const a=buildAnthem(pin),n=a.melodyMidi.length;
    assert.deepEqual(a,buildAnthem(pin));
    assert.ok(n===64||n===96);
    for(const track of [a.harmonyMidi,a.bassMidi,a.counterMidi,a.accentMidi,a.rhythm])assert.equal(track.length,n);
    assert.equal(a.chords.length*4,n);
    assert.ok(a.counterMidi.some((v,i)=>v>0&&a.melodyMidi[i]!==-1));
    assert.ok(a.accentMidi.some(v=>v>0));
    lengths.add(n);patterns.add(a.rhythm.join(','));progressions.add(a.chords.map(c=>c.rootMidi-a.chords[0].rootMidi).join(','));
    names.add(generateCountryName(pin.seed,pin.name,pin.ideology).split(' «')[0]);
  }
  assert.equal(lengths.size,2);assert.ok(patterns.size>=3&&progressions.size>=8&&names.size>=8);
  const later=worldAtYear(world,simulateWorld(world),FINAL_YEAR);
  assert.ok(later.regions.every(r=>!r.name.startsWith('Вольные земли ')&&!r.name.startsWith('Вольный полис ')));
});
test('regional labels span real connected feature areas',()=>{
 const w=generateWorld(3084);
 const features=naturalFeatures(w),labels=geographicLabels(w,features);
 const regions=features.filter(f=>f.cellIds&&f.cellIds.length>30);
 assert.ok(regions.length>0);
 for(const f of regions){
  const l=labels.find(l=>l.id===f.id)!;
  const ids=new Set(f.cellIds);
  assert.ok(l.path.every(p=>ids.has(cellAtPoint(w,p)!.id)));
 }
 const markup=renderToStaticMarkup(React.createElement(WorldMapView,{world:w,themeId:'parchment',onThemeChange:()=>{},onOpenCity:()=>{},onNavigate:()=>{}}));
 assert.match(markup,/textLength=/);
 assert.match(markup,/lengthAdjust="spacing"/);
});

import {allocateBudget,initialBudget,apportion} from '../src/engine/publicFinance';
import {LABOR_SECTORS} from '../src/engine/workforce';
import {nextTreaties} from '../src/engine/treaties';
import {StatesView} from '../src/components/StatesView';
import {EconomyPanel} from '../src/components/EconomyPanel';
test('government taxes and expenditure conserve money globally including collapsed states',()=>{
  let totalTaxes=0,liquidations=0,integrated=0;
  for(const landform of ['terra','pangaea','archipelago','remote'] as const){
    const sim=simulateWorld(generateWorld(3084,{size:2,landform}));
    let previousReserves=0,previous=new Map<string,number>(),previousRegions=new Map<number,number>();
    for(const f of sim.frames){
      let opening=previousReserves,closing=0;
      for(const s of f.settlements){
        const e=s.economy;
        assert.equal(e.treasuryOpening,previous.get(s.pin.id)??e.treasuryOpening);
        opening+=e.treasuryOpening!;closing+=e.wealth;
        assert.equal(s.pin.economy,e);
        assert.equal(e.workforce,LABOR_SECTORS.reduce((n,id)=>n+e.labor![id],0));
        assert.ok(e.workforce!<=s.population&&Object.values(e.labor!).every(n=>Number.isSafeInteger(n)&&n>=0));
        liquidations+=e.treasuryRelief??0;
        if(s.pin.regionId===null){assert.equal(s.pin.integration,undefined);assert.equal(e.taxPaid??0,0);}
        else {const i=s.pin.integration!;assert.equal(i.regionId,s.pin.regionId);assert.ok(i.level>=0&&i.level<=1&&i.since<=f.year);if(!s.pin.isCapital&&i.level>.6)integrated++;}
      }
      let reserves=0;
      for(const r of f.regions){
        const b=r.budget!,group=f.settlements.filter(s=>s.pin.regionId===r.id);
        assert.equal(b.opening,previousRegions.get(r.id)??0);
        assert.equal(b.taxes,group.reduce((n,s)=>n+(s.economy.taxPaid??0),0));
        const out=b.administration+b.infrastructureSpending+b.militarySpending;
        assert.equal(out,group.reduce((n,s)=>n+(s.economy.publicPayments??0),0));
        assert.equal(b.closing,b.opening+b.taxes-out);
        assert.ok([b.closing,b.taxes,b.opening,b.administration,b.infrastructureSpending,b.militarySpending].every(n=>Number.isSafeInteger(n)&&n>=0));
        assert.ok([b.infrastructure,b.readiness,b.serviceCoverage,r.integration!].every(n=>n>=0&&n<=1));
        totalTaxes+=b.taxes;reserves+=b.closing;
      }
      assert.equal(closing+reserves,opening,`${landform} year ${f.year}`);
      previousReserves=reserves;previous=new Map(f.settlements.map(s=>[s.pin.id,s.economy.wealth]));previousRegions=new Map(f.regions.map(r=>[r.id,r.budget!.closing]));
    }
  }
  assert.ok(totalTaxes>0&&liquidations>0&&integrated>0);
});
test('fiscal priorities affect spending, labor allocation and treaty lifecycle',()=>{
 const base=generateWorld(3084);
 const pin=base.cities[0],group=[{pin,population:1000,technology:2,economy:{food:1000,ore:10,knowledge:0,wealth:10000,shortage:0}}];
 const peace=allocateBudget(initialBudget(),group,pin,false,.8).budget;
 const war=allocateBudget(initialBudget(),group,pin,true,.8).budget;
 assert.ok(war.taxes>peace.taxes&&war.militarySpending>peace.militarySpending);
 assert.equal(apportion(37,[2,4,7]).reduce((a,b)=>a+b,0),37);
 assert.equal(group[0].economy.wealth,10000);
 const relation={fromRegionId:1,toRegionId:2,score:60,status:'allied' as const,since:100,treaties:nextTreaties(undefined,'allied',60,100,true)};
 assert.deepEqual(new Set(relation.treaties.map(t=>t.kind)),new Set(['commerce','nonaggression','defense']));
 assert.deepEqual(nextTreaties(relation,'war',-70,120,false),[]);
 const ended={...relation,status:'war' as const,treaties:[]};
 assert.deepEqual(nextTreaties(ended,'neutral',-25,180,false),[{kind:'truce',since:180,until:300}]);
 const truce={...relation,status:'neutral' as const,treaties:nextTreaties(ended,'neutral',-25,180,false)};
 assert.deepEqual(nextTreaties(truce,'neutral',-40,300,false),[]);
 const simulation=simulateWorld(base);
 let treatyKinds=new Set<string>();
 for(let i=0;i<simulation.frames.length;i++){
  const step=simulation.frames[i],previous=simulation.frames[i-1];
  for(const r of step.relations){
   const before=previous?.relations.find(p=>p.fromRegionId===r.fromRegionId&&p.toRegionId===r.toRegionId||p.fromRegionId===r.toRegionId&&p.toRegionId===r.fromRegionId);
   if(r.status==='war'){assert.equal(r.treaties?.length,0);assert.ok(!before?.treaties?.some(t=>t.kind==='truce'&&t.until>step.year));}
   for(const t of r.treaties??[]){assert.ok(t.since<=step.year&&t.until>step.year);treatyKinds.add(t.kind);}
  }
 }
 assert.equal(treatyKinds.size,4);
 const w=worldAtYear(base,simulation,FINAL_YEAR);
 const country=renderToStaticMarkup(React.createElement(StatesView,{world:w,onMap:()=>{},onCity:()=>{}}));
 assert.match(country,/Государственный бюджет/);
 assert.match(country,/Государственная казна/);
 const c=w.cities.find(c=>c.regionId!==null)!;
 const economy=renderToStaticMarkup(React.createElement(EconomyPanel,{economy:c.economy,routes:w.completedTrade!,cityId:c.id,cities:w.cities}));
 assert.match(economy,/Рабочая сила/);assert.match(economy,/Налоги в бюджет/);
});

import {clearTrade,type TradingMarket} from '../src/engine/logistics';
import {GRANARY_CAPACITY,WAREHOUSE_CAPACITY} from '../src/engine/storage';
import type {ResourceAccount,ResourceId,WorldTradeRoute} from '../src/types/world';
test('multi-hop cargo respects capacity, embargo, accounts and transit payments',()=>{
 const market=(stock:number,need:number,wealth:number):TradingMarket=>{
  const a:ResourceAccount={opening:stock,produced:0,demand:need,consumed:0,input:0,imported:0,exported:0,lost:0,stock,price:2};
  return {accounts:Object.fromEntries(RESOURCE_IDS.map(r=>[r,{...a}])) as Record<ResourceId,ResourceAccount>,wealth,revenue:0,expense:0};
 };
 const route=(id:string,from:string,to:string,cap:number):WorldTradeRoute=>({id,name:id,fromCityId:from,toCityId:to,capacity:cap,shipments:[],goods:'',color:'',isMaritime:false,blockedByIsolation:false});
 const a=market(100,10,0),b=market(0,0,0),c=market(0,80,100);
 const routes=[route('ab','a','b',30),route('bc','b','c',20)];
 clearTrade(new Map([['a',a],['b',b],['c',c]]),routes,['food'],()=>2);
 assert.equal(a.accounts.food.stock,80);assert.equal(b.accounts.food.stock,0);assert.equal(c.accounts.food.stock,20);
 assert.equal(a.wealth,40);assert.equal(b.wealth,20);assert.equal(c.wealth,40);
 assert.equal(routes[0].shipments![0].legs,2);assert.equal(routes[1].shipments![0].leg,2);
 assert.equal(routes[0].shipments![0].deliveryId,routes[1].shipments![0].deliveryId);
 const denied=[route('ab','a','b',30),route('bc','b','c',20)];
 clearTrade(new Map([['a',market(100,10,0)],['b',market(0,0,0)],['c',market(0,80,100)]]),denied,['food'],()=>2,(from,to)=>!(from==='a'&&to==='c'));
 assert.ok(denied.every(r=>!r.shipments?.length));
});
test('persistent storage, public procurement and multi-leg deliveries agree with resource and payment ledgers',()=>{
 let storageCount=0,physicalProcurement=0,multi=0;
 for(const landform of ['terra','archipelago'] as const){
  const base=generateWorld(3084,{size:2,landform}),sim=simulateWorld(base);
  const previous=new Map<string,NonNullable<import('../src/types/world').SettlementEconomy['storage']>>();
  for(const f of sim.frames){
   const deliveries=new Map<string,import('../src/types/world').TradeShipment[]>();
   for(const route of f.completedTrade)for(const s of route.shipments??[]){
    assert.ok([route.fromCityId,route.toCityId].includes(s.fromCityId)&&[route.fromCityId,route.toCityId].includes(s.toCityId)&&s.fromCityId!==s.toCityId);
    assert.ok(s.deliveryId);const arr=deliveries.get(s.deliveryId!)??[];arr.push(s);deliveries.set(s.deliveryId!,arr);
   }
   for(const legs of deliveries.values()){
    legs.sort((a,b)=>a.leg!-b.leg!);assert.equal(legs.length,legs[0].legs);
    assert.equal(legs[0].fromCityId,legs[0].originCityId);assert.equal(legs.at(-1)!.toCityId,legs[0].destinationCityId);
    for(let i=0;i<legs.length;i++){assert.equal(legs[i].leg,i+1);assert.equal(legs[i].quantity,legs[0].quantity);if(i){assert.equal(legs[i].fromCityId,legs[i-1].toCityId);assert.equal(legs[i].unitPrice,legs[i-1].unitPrice+1);}}
    if(legs.length>1)multi++;
   }
   for(const s of f.settlements){
    const plan=s.economy.storage!,prev=previous.get(s.pin.id),a=s.economy.resources!;
    assert.equal(plan.granaries,(prev?.granaries??0)+plan.builtGranaries);assert.equal(plan.warehouses,(prev?.warehouses??0)+plan.builtWarehouses);
    assert.equal(a.timber.construction??0,plan.builtGranaries*55+plan.builtWarehouses*70);
    assert.equal(a.stone.construction??0,plan.builtGranaries*35+plan.builtWarehouses*50);
    assert.equal(a.tools.construction??0,plan.builtGranaries*3+plan.builtWarehouses*4);
    assert.ok(a.food.capacity!>=plan.granaries*GRANARY_CAPACITY);
    assert.ok(RESOURCE_IDS.every(r=>a[r].stock<=a[r].capacity!&&a[r].lost===(a[r].overflow??0)+(a[r].spoilage??0)));
    storageCount+=plan.builtGranaries+plan.builtWarehouses;previous.set(s.pin.id,plan);
   }
   for(const country of f.regions){
    const b=country.budget!,members=f.settlements.filter(s=>s.pin.regionId===country.id);
    let cost=0;
    for(const r of RESOURCE_IDS){
     const actual=members.reduce((n,s)=>n+(s.economy.resources![r].publicUse??0),0);
     assert.equal(actual,b.publicResources?.[r]??0);
     cost+=members.reduce((n,s)=>n+(s.economy.resources![r].publicUse??0)*s.economy.resources![r].price,0);
    }
    assert.equal(b.procurementCost,cost);assert.ok(cost<=b.administration+b.infrastructureSpending+b.militarySpending);physicalProcurement+=cost;
   }
  }
  const w=worldAtYear(base,sim,FINAL_YEAR);
  for(const pin of w.cities.filter(c=>c.economy?.storage&&(c.economy.storage.granaries+c.economy.storage.warehouses)>0).slice(0,25)){
   const city=generateCity({...pin,populationOverride:pin.population});
   const buildings=city.blocks.flatMap(b=>b.buildings).filter(b=>b.storageKind);
   assert.equal(buildings.reduce((n,b)=>n+(b.storageUnits??0),0),pin.economy!.storage!.granaries+pin.economy!.storage!.warehouses);
  }
  assert.ok(sim.chronicle.events.some(e=>e.title.startsWith('Транзитный узел:'))&&sim.chronicle.events.some(e=>e.title.startsWith('Зернохранилище:')));
 }
 assert.ok(storageCount>0&&physicalProcurement>0&&multi>0);
});
