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
