import {
  CityConfig,
  CityScaleId,
  ContinentIsolationLevel,
  EraId,
  IdeologyId,
  Point2D,
  PolityType,
  ReligionId,
  TerrainId,
  TraditionId,
} from '../types/city';
import {
  AllianceKind,
  ElementalNode,
  GreatPlaceStatus,
  WorldAlliance,
  WorldBiomeId,
  WorldCell,
  WorldCityPin,
  WorldContinent,
  WorldGreatPlace,
  WorldMapData,
  WorldRegion,
  WorldTradeRoute,
} from '../types/world';
import { BIOMES, ELEMENTALS, getElemental } from '../data/elementals';
import { ERAS, IDEOLOGIES, RACES, RELIGIONS, TRADITIONS } from '../data/doctrines';
import { GREAT_PLACE_ARCHETYPES, GREAT_PLACE_STATUS_LORE } from '../data/loreCatalog';
import { generateCityName, mulberry32 } from './nameGenerator';
import { generateHeraldry } from './heraldry';
import { computeScienceProfile } from './scienceEngine';
import { computeCityCausality } from './causalityEngine';
import { createTerrainField, SEA_LEVEL, fractal } from './terrainField';

const BASE_WORLD_W = 2400;
const BASE_WORLD_H = 1500;
export const WORLD_COLS = 76;
export const WORLD_ROWS = 48;

function hash2D(ix: number, iy: number, seed: number): number {
  let n = (Math.imul(ix,374761393) + Math.imul(iy,668265263) + Math.imul(seed,1442695041)) | 0;
  n = Math.imul(n ^ (n >>> 13),1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

function valueNoise2D(x: number, y: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = smoothstep(x - ix);
  const fy = smoothstep(y - iy);

  const a = hash2D(ix, iy, seed);
  const b = hash2D(ix + 1, iy, seed);
  const c = hash2D(ix, iy + 1, seed);
  const d = hash2D(ix + 1, iy + 1, seed);

  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

function fbm(x: number, y: number, seed: number, octaves = 5): number {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    val += valueNoise2D(x * freq, y * freq, seed + i * 101) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.05;
  }
  return val / norm;
}

function shuffleWithRng<T>(arr: readonly T[], rng: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

const WORLD_PREFIXES = [
  'Аэ', 'Эль', 'Вал', 'Сол', 'Тар', 'Крис', 'Мир', 'Огн', 'Лун', 'Зер', 'Драк', 'Нор', 'Гал', 'Тен',
];
const WORLD_SUFFIXES = [
  'гард', 'ория', 'тис', 'ланд', 'дор', 'ария', 'хейм', 'полис', 'мира', 'вель', 'даль', 'он',
];

const REGION_TEMPLATES = [
  'Империя ',
  'Королевство ',
  'Республика ',
  'Магический Домен ',
  'Держава ',
  'Союз ',
  'Орден ',
  'Княжество ',
  'Ханство ',
];

const REGION_ROOTS = [
  'Зари', 'Алых Гор', 'Северных Ветров', 'Златых Врат', 'Древних Сфер',
  'Изумрудных Долин', 'Пепельного Трона', 'Тихих Вод', 'Кристальной Короны', 'Свободных Морей',
];

const REGION_COLORS = [
  '#B45309', '#1D4ED8', '#0F766E', '#7C3AED', '#BE123C',
  '#3F6212', '#0369A1', '#9333EA', '#C2410C', '#475569',
];

export type Landform = 'terra' | 'pangaea' | 'archipelago' | 'remote';
export interface WorldSettings { size: 1 | 2 | 4; landform: Landform }
export const DEFAULT_WORLD_SETTINGS: WorldSettings = { size: 2, landform: 'terra' };

export function generateWorld(seed: number, settings: WorldSettings = DEFAULT_WORLD_SETTINGS): WorldMapData {
  const scale = Math.sqrt(settings.size);
  const WORLD_W = Math.round(BASE_WORLD_W * scale);
  const WORLD_H = Math.round(BASE_WORLD_H * scale);
  const WORLD_COLS = Math.round(76 * scale);
  const WORLD_ROWS = Math.round(48 * scale);
  const rng = mulberry32(seed);
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rng() * arr.length)];

  const worldName = pick(WORLD_PREFIXES) + pick(WORLD_SUFFIXES);

  // 0. MANIFESTATION SUBSET: NOT everything from the static Catalog exists in a single world!
  const allElemShuffled = shuffleWithRng(ELEMENTALS, rng);
  const manifestedElemCount = 20 + Math.floor(rng() * 8); // ~20-27 of 100
  const manifestedElementalIds = allElemShuffled.slice(0, manifestedElemCount).map((e) => e.id);
  const dominantElementalIds = manifestedElementalIds.slice(0, 10);
  const westElemPool = manifestedElementalIds.slice(0, 7);
  const eastElemPool = manifestedElementalIds.slice(7, 15);
  const southElemPool = manifestedElementalIds.slice(14, Math.min(manifestedElemCount, 22));

  // Eras: always keep tribal_dawn & bronze_heroic + pick 3..4 from remaining 6 (5-6 of 8 eras)
  const laterEras = shuffleWithRng(
    ERAS.filter((e) => e.id !== 'tribal_dawn' && e.id !== 'bronze_heroic'),
    rng
  );
  const extraEraCount = 3 + Math.floor(rng() * 2); // 3 or 4 -> total 5 or 6 of 8
  const manifestedEraIds: EraId[] = [
    'tribal_dawn',
    'bronze_heroic',
    ...laterEras.slice(0, extraEraCount).map((e) => e.id),
  ];

  // Races: 13..15 of 22
  const raceCount = 13 + Math.floor(rng() * 3);
  const manifestedRaces = shuffleWithRng(RACES, rng).slice(0, raceCount);

  // Ideologies: 12..14 of 20, split cleanly across continents!
  const idealCount = 12 + Math.floor(rng() * 3);
  const manifestedIdeologies = shuffleWithRng(IDEOLOGIES, rng).slice(0, idealCount);
  const manifestedIdeologyIds: IdeologyId[] = manifestedIdeologies.map((i) => i.id);
  const halfId = Math.ceil(manifestedIdeologyIds.length / 2);
  const westIdeologies = manifestedIdeologyIds.slice(0, halfId);
  const eastIdeologies = manifestedIdeologyIds.slice(halfId);

  // Religions: 10..12 of 18, split cleanly across continents!
  const relCount = 10 + Math.floor(rng() * 3);
  const manifestedReligions = shuffleWithRng(RELIGIONS, rng).slice(0, relCount);
  const manifestedReligionIds: ReligionId[] = manifestedReligions.map((r) => r.id);
  const halfRel = Math.ceil(manifestedReligionIds.length / 2);
  const westReligions = manifestedReligionIds.slice(0, halfRel);
  const eastReligions = manifestedReligionIds.slice(halfRel);

  // Traditions: 12..15 of 20
  const tradCount = 12 + Math.floor(rng() * 4);
  const manifestedTraditionIds: TraditionId[] = shuffleWithRng(TRADITIONS, rng)
    .slice(0, tradCount)
    .map((t) => t.id);

  // Great Place Archetypes: 7..9 of 12
  const gpArchetypeCount = Math.min(GREAT_PLACE_ARCHETYPES.length, 7 + Math.floor(rng() * 3) + settings.size - 1);
  const selectedGpArchetypes = shuffleWithRng(GREAT_PLACE_ARCHETYPES, rng).slice(0, gpArchetypeCount);

  // Determine how the continents became separated (from dawn vs cataclysmic sundering!)
  const sunderedLate = rng() > 0.38;
  const sunderingNote = settings.landform === 'archipelago' ? 'Цепи островов разделены морями; мореходство и локальная культура определяют их развитие.' : settings.landform === 'remote' ? 'Редкие далеко разнесённые материки отделены широким океаном.' : settings.landform === 'pangaea' ? 'Единый материк объединяет несколько историко-культурных областей; сухопутные связи способствуют обмену.' : sunderedLate
    ? 'Некогда западный и восточный материки были соединены Великим Перешейком, по которому расселились древние народы. Во II эпоху океанский пролом расколол сушу, породив две несхожие цивилизации.'
    : 'С самого Сотворения материки были разделены Бездонным Проливом. Различные стихии и изоляция породили на них совершенно разные науки, веры и общественные уклады.';

  const continents: WorldContinent[] = [
    {
      id: 'cont_west',
      name: 'Западный Материк (Старый Свет)',
      label: 'Старый Свет',
      isolationLevel: 'connected',
      separationEra: sunderedLate ? 'До II эпохи соединялся с Востоком' : 'Изначальный континент',
      separationCause: sunderedLate
        ? 'Собран вокруг древних лей-узлов, после Потопа остался оплотом плотных империй и цехов.'
        : 'Единое ядро материка обеспечило быстрый обмен ремёслами и религиями.',
      culturalDivergence: 'Склонность к крупным державам, каменным крепостям, гильдиям и торговым лигам.',
      center: { x: WORLD_W * 0.28, y: WORLD_H * 0.45 },
      color: '#B45309',
      dominantElementalIds: westElemPool,
    },
    {
      id: 'cont_east',
      name: 'Заокеанье (Восточный Континент)',
      label: 'Заокеанье',
      isolationLevel: 'isolated_ocean',
      separationEra: sunderedLate ? 'Откололся во II эпоху (Великий Потоп)' : 'Отрезан океаном с начала времён',
      separationCause: sunderedLate
        ? 'Обрушение Великого Перешейка отрезало восточные общины от западных дорог и академий.'
        : 'Бездонный океанский пролом и штормовые течения преградили путь старым флотам.',
      culturalDivergence:
        'Независимая ветвь науки, мистические или неординарные религии, самобытные города и закрытые дворы.',
      center: { x: WORLD_W * 0.78, y: WORLD_H * 0.42 },
      color: '#0369A1',
      dominantElementalIds: eastElemPool,
    },
    {
      id: 'cont_south',
      name: 'Южный Архипелаг Туманов',
      label: 'Южные Острова',
      isolationLevel: 'strait',
      separationEra: 'Полуостровной архипелаг проливов',
      separationCause: 'Цепь проливов и горных гряд защитила местные племена и вольные сёла.',
      culturalDivergence: 'Высокая доля вольных племён, древних мегалитов и независимых деревень.',
      center: { x: WORLD_W * 0.52, y: WORLD_H * 0.84 },
      color: '#15803D',
      dominantElementalIds: southElemPool.length > 0 ? southElemPool : dominantElementalIds.slice(0, 4),
    },
  ];

  if (settings.landform === 'pangaea') {
    for (const continent of continents) {
      continent.name = continent.id === 'cont_west' ? 'Запад Пангея' : continent.id === 'cont_east' ? 'Восток Пангея' : 'Юг Пангея';
      continent.label = continent.name;
      continent.isolationLevel = 'connected';
      continent.separationEra = 'Единый материк';
      continent.separationCause = 'Границы культурных областей, а не океанов.';
      continent.culturalDivergence = 'Различия сформированы местной историей и стихиями.';
    }
  }

  if(settings.landform==='archipelago'||settings.landform==='remote'){
    for(const continent of continents){
      const direction=continent.id==='cont_west'?'Западные':continent.id==='cont_east'?'Восточные':'Южные';
      continent.name=direction+(settings.landform==='archipelago'?' острова':' земли');
      continent.label=continent.name;
      continent.isolationLevel=settings.landform==='archipelago'?'strait':'isolated_ocean';
      continent.separationEra='Изначальная география';
      continent.separationCause=settings.landform==='archipelago'?'Морские проливы между островными цепями.':'Широкие океанические пространства.';
    }
  }
  const continentNames=['Астэрра','Вальмир','Кейран','Орисса','Таласса','Нивар','Соларин','Эйдель','Морава','Арден','Иллион','Веспера','Намар','Сильван','Каледон','Искар','Рован','Эридан','Люмен','Теронис','Альвера','Дракен'];
  const geographicRng=mulberry32(seed^0x7c4ea1);
  const chosenNames=shuffleWithRng(continentNames,geographicRng);
  continents.forEach((c,i)=>{c.name=chosenNames[i];c.label=c.name;});
  const dx = WORLD_W / WORLD_COLS;
  const dy = WORLD_H / WORLD_ROWS;

  const verts: Point2D[][] = [];
  for (let r = 0; r <= WORLD_ROWS; r++) {
    const row: Point2D[] = [];
    for (let c = 0; c <= WORLD_COLS; c++) {
      const edgeX = c === 0 || c === WORLD_COLS;
      const edgeY = r === 0 || r === WORLD_ROWS;
      const jx = edgeX ? 0 : (hash2D(c, r, seed + 17) - 0.5) * dx * 0.54;
      const jy = edgeY ? 0 : (hash2D(c, r, seed + 53) - 0.5) * dy * 0.54;
      row.push({ x: c * dx + jx, y: r * dy + jy });
    }
    verts.push(row);
  }

  const sunderingXBase = 0.53;
  const terrainField=createTerrainField(seed,settings.landform);

  const rawCells: WorldCell[] = [];
  let cellId = 0;
  for (let r = 0; r < WORLD_ROWS; r++) {
    for (let c = 0; c < WORLD_COLS; c++) {
      const poly = [verts[r][c], verts[r][c + 1], verts[r + 1][c + 1], verts[r + 1][c]];
      const cx = (poly[0].x + poly[1].x + poly[2].x + poly[3].x) / 4;
      const cy = (poly[0].y + poly[1].y + poly[2].y + poly[3].y) / 4;

      const nx = cx / WORLD_W;
      const ny = cy / WORLD_H;

      const {elevation,zone}=terrainField(nx,ny);
      const moisture = Math.max(0,Math.min(1,0.5+(fractal(nx*5+7,ny*4+3,seed+777,4)-0.5)*1.8));
      const latTemp=1-Math.abs(ny-0.5)*2;
      const temperature=Math.max(0,Math.min(1,latTemp*0.88+0.08-Math.max(0,elevation-0.46)*0.95+(fractal(nx*5,ny*4,seed+300,3)-0.5)*0.10));
      const isLand=elevation>=SEA_LEVEL;
      const continentId=isLand?zone:null;

      rawCells.push({
        id: cellId++,
        x: cx,
        y: cy,
        polygon: poly,
        elevation,
        moisture,
        temperature,
        biome: 'deep_ocean',
        regionId: null,
        continentId,
        isLand,
      });
    }
  }

  // Elemental Ley-Nodes
  const landCells = rawCells.filter(
    (c) => c.isLand && c.x > 130 && c.x < WORLD_W - 130 && c.y > 100 && c.y < WORLD_H - 100
  );
  const elementalNodes: ElementalNode[] = [];
  const nodeCount = Math.min(22, Math.max(9, Math.floor(landCells.length / 170)));

  for (let i = 0; i < nodeCount && landCells.length > 0; i++) {
    let bestCell = landCells[Math.floor(rng() * landCells.length)];
    for (let tryIdx = 0; tryIdx < 16; tryIdx++) {
      const cand = landCells[Math.floor(rng() * landCells.length)];
      const tooClose = elementalNodes.some(
        (n) => Math.hypot(n.pos.x - cand.x, n.pos.y - cand.y) < 150
      );
      if (!tooClose) {
        bestCell = cand;
        break;
      }
    }
    const pool =
      bestCell.continentId === 'cont_east'
        ? eastElemPool
        : bestCell.continentId === 'cont_south' && southElemPool.length > 0
        ? southElemPool
        : westElemPool;
    const elemId = pool[i % pool.length];
    const elem = getElemental(elemId);
    elementalNodes.push({
      id: `enode_${i}`,
      name: `Исток: ${elem.nameRu}`,
      elementalId: elemId,
      pos: { x: bestCell.x, y: bestCell.y },
      intensity: 0.75 + rng() * 0.25,
    });
  }

  const leyLines: { from: Point2D; to: Point2D; elementalId: string }[] = [];
  for (let i = 0; i < elementalNodes.length; i++) {
    const next = elementalNodes[(i + 1) % elementalNodes.length];
    if (elementalNodes.length > 1) {
      leyLines.push({
        from: elementalNodes[i].pos,
        to: next.pos,
        elementalId: elementalNodes[i].elementalId,
      });
    }
  }

  // Climate is the baseline. Only a few powerful, culturally compatible springs can transform it.
  const uniqueNodes=elementalNodes.filter((node,i)=>i%4===0).slice(0,Math.min(4,2+settings.size/2));
  for (const cell of rawCells) {
    const {temperature:t,moisture:m,elevation:e}=cell;
    if(e<0.29){cell.biome='deep_ocean';continue;}
    if(e<SEA_LEVEL){cell.biome='shallow_sea';continue;}
    if(t<0.16)cell.biome='ice_sheet';
    else if(t<0.29)cell.biome='ice_tundra';
    else if(e>0.70)cell.biome=t<0.42?'alpine':'montane_forest';
    else if(t<0.44)cell.biome=m<0.30?'cold_desert':m<0.43?'steppe':m>.80?'boreal_bog':'boreal_taiga';
    else if(t<0.72)cell.biome=m<0.24?'cold_desert':m<0.36?'steppe':m<0.41?'chaparral':m<0.45?'mediterranean':m<0.56?'temperate_grassland':m<0.75?'temperate_forest':'temperate_rainforest';
    else cell.biome=m<0.16?'dunes':m<0.29?'hot_desert':m<0.48?'savanna':m<0.66?'tropical_dry_forest':'tropical_rainforest';
    if(e<0.45&&m>0.72&&t>0.35)cell.biome='salt_marsh';
    else if(e<0.47&&m>0.74&&t>0.35)cell.biome='wetland';
    else if(e<0.44&&m<0.40)cell.biome='rocky_coast';
  }

  // Elemental land sources exist before societies and resist outside settlement.
  for(const node of uniqueNodes){
    const zone=terrainField(node.pos.x/WORLD_W,node.pos.y/WORLD_H).zone;
    const radius=75+node.intensity*45;
    for(const cell of rawCells){
      if(cell.isLand&&cell.continentId===zone&&Math.hypot(cell.x-node.pos.x,cell.y-node.pos.y)<radius*(0.75+fractal(cell.x/90,cell.y/90,seed+19,2)*0.5)){
        cell.biome=`elemental_${node.elementalId}`;
        cell.elementalSourceId=node.id;
      }
    }
  }
  for(const continent of continents){
    const land=rawCells.filter(c=>c.isLand&&c.continentId===continent.id);
    if(land.length)continent.center={x:land.reduce((n,c)=>n+c.x,0)/land.length,y:land.reduce((n,c)=>n+c.y,0)/land.length};
  }
  // Generate 16 Rivers
  const rivers: Point2D[][] = [];
  const highCells = rawCells.filter((c) => c.isLand && c.elevation > 0.62);
  const riverStarts = shuffleWithRng(highCells, rng).slice(0, 16);

  const cellAt = (r: number, c: number) =>
    r >= 0 && r < WORLD_ROWS && c >= 0 && c < WORLD_COLS
      ? rawCells[r * WORLD_COLS + c]
      : null;

  for (const start of riverStarts) {
    const path: Point2D[] = [{ x: start.x, y: start.y }];
    let curr = start;
    const visited = new Set<number>([curr.id]);

    for (let step = 0; step < 44; step++) {
      const cr = Math.floor(curr.id / WORLD_COLS);
      const cc = curr.id % WORLD_COLS;
      const neighbors: WorldCell[] = [];
      for (const [dr, dc] of [
        [-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1],
      ]) {
        const nb = cellAt(cr + dr, cc + dc);
        if (nb && !visited.has(nb.id)) neighbors.push(nb);
      }
      if (neighbors.length === 0) break;
      neighbors.sort((a, b) => a.elevation - b.elevation);
      const next = neighbors[0];
      path.push({ x: next.x, y: next.y });
      visited.add(next.id);
      if (!next.isLand) break;
      curr = next;
    }
    if (path.length >= 4) rivers.push(path);
  }

  const finalLand = rawCells.filter(
    (c) => c.isLand && !c.elementalSourceId && c.x > 95 && c.x < WORLD_W - 95 && c.y > 85 && c.y < WORLD_H - 85
  );

  // Track counters so manifested concepts get well-distributed coverage across cities!
  let raceRoll = 0;
  let idWestRoll = 0;
  let idEastRoll = 0;
  let relWestRoll = 0;
  let relEastRoll = 0;
  let tradRoll = 0;
  let elemRoll = 0;
  let eraRoll = 0;

  const buildSettlement = (
    id: string,
    cell: WorldCell,
    polityType: PolityType,
    region: WorldRegion | null,
    isCapital: boolean,
    idxSeed: number
  ): WorldCityPin => {
    const cr = Math.floor(cell.id / WORLD_COLS);
    const cc = cell.id % WORLD_COLS;
    const touchesSea = [-1, 0, 1].some((dr) =>
      [-1, 0, 1].some((dc) => {
        const nb = cellAt(cr + dr, cc + dc);
        return nb && !nb.isLand;
      })
    );
    const terrain: TerrainId = touchesSea ? 'coastal_bay' : BIOMES[cell.biome].cityTerrain;

    const continent =
      continents.find((ct) => ct.id === cell.continentId) || continents[0];

    const race =
      (cell.elementalSourceId?manifestedRaces.find(r=>r.preferredElementals.includes(cell.biome.slice(10))):undefined) ?? (region && rng() > 0.45
        ? manifestedRaces.find((r) => r.id === region.raceId) || manifestedRaces[raceRoll++ % manifestedRaces.length]
        : manifestedRaces[raceRoll++ % manifestedRaces.length]);
    const secCandidates = manifestedRaces.filter((r) => r.id !== race.id);
    const secondaryRace =
      rng() > 0.52 && secCandidates.length > 0 ? pick(secCandidates) : undefined;

    const pickIdeologyForCont = (): IdeologyId => {
      if (continent.id === 'cont_east') return eastIdeologies[idEastRoll++ % eastIdeologies.length];
      if (continent.id === 'cont_west') return westIdeologies[idWestRoll++ % westIdeologies.length];
      return manifestedIdeologyIds[(idWestRoll + idEastRoll++) % manifestedIdeologyIds.length];
    };

    const pickReligionForCont = (): ReligionId => {
      if (continent.id === 'cont_east') return eastReligions[relEastRoll++ % eastReligions.length];
      if (continent.id === 'cont_west') return westReligions[relWestRoll++ % westReligions.length];
      return manifestedReligionIds[(relWestRoll + relEastRoll++) % manifestedReligionIds.length];
    };

    const tribeIdeologies = manifestedIdeologyIds.filter((i) =>
      i === 'tribal_council' || i === 'nomadic_horde' || i === 'ecocracy' || i === 'communal'
    );
    const ideology: IdeologyId =
      polityType === 'tribe'
        ? tribeIdeologies.length > 0 && rng() > 0.25
          ? pick(tribeIdeologies)
          : pickIdeologyForCont()
        : region && rng() > 0.38
        ? region.ideology
        : pickIdeologyForCont();

    const tribeReligions = manifestedReligionIds.filter((r) =>
      r === 'animist' || r === 'star_ancestors' || r === 'bio_bloom' || r === 'dragon_cult'
    );
    const religion: ReligionId =
      polityType === 'tribe' && tribeReligions.length > 0 && rng() > 0.25
        ? pick(tribeReligions)
        : region && rng() > 0.38
        ? region.religion
        : pickReligionForCont();

    const contElems =
      continent.dominantElementalIds.length > 0
        ? continent.dominantElementalIds
        : manifestedElementalIds;
    const elementalId =
      cell.elementalSourceId?cell.biome.slice(10):
      region && rng() > 0.48
        ? region.elementalId
        : rng() > 0.35
        ? contElems[elemRoll % contElems.length]
        : manifestedElementalIds[elemRoll++ % manifestedElementalIds.length];

    const villageEras = manifestedEraIds.filter((e) => e !== 'tribal_dawn' && e !== 'cosmic_mythic');
    const eraId: EraId =
      polityType === 'tribe'
        ? rng() > 0.35
          ? 'tribal_dawn'
          : 'bronze_heroic'
        : polityType === 'village'
        ? villageEras.length > 0
          ? pick(villageEras)
          : 'bronze_heroic'
        : region && rng() > 0.35
        ? region.eraId
        : manifestedEraIds[eraRoll++ % manifestedEraIds.length];

    const traditions: TraditionId[] = [];
    const tradCountTarget = polityType === 'village' || polityType === 'tribe' ? 1 : 2 + (rng() > 0.6 ? 1 : 0);
    // Prefer race traditions that ARE manifested in this world, then cycle through manifestedTraditionIds
    const raceManifestedTrads = race.preferredTraditions.filter((t) =>
      manifestedTraditionIds.includes(t)
    );
    if (raceManifestedTrads.length > 0 && rng() > 0.35) {
      traditions.push(pick(raceManifestedTrads));
    }
    while (traditions.length < tradCountTarget) {
      const cand = manifestedTraditionIds[tradRoll++ % manifestedTraditionIds.length];
      if (!traditions.includes(cand)) traditions.push(cand);
      if (traditions.length >= manifestedTraditionIds.length) break;
    }

    const scale: CityScaleId = isCapital
      ? rng() > 0.55
        ? 'metropolis'
        : 'capital'
      : polityType === 'city_state'
      ? 'free_city'
      : polityType === 'city'
      ? rng() > 0.5
        ? 'free_city'
        : 'town'
      : 'town';

    const citySeed = seed * 17 + idxSeed * 313 + 29;
    const name = generateCityName(citySeed, ideology, religion, terrain, polityType);
    const heraldry = generateHeraldry(citySeed, elementalId, ideology, religion, polityType);

    const cfg: CityConfig = {
      id,
      name,
      seed: citySeed,
      polityType,
      eraId,
      raceId: race.id,
      secondaryRaceId: secondaryRace?.id,
      ideology,
      religion,
      traditions,
      terrain,
      scale,
      elementalId,
      regionId: region ? region.id : null,
      regionName: region?.name,
      continentId: continent.id,
      continentName: continent.name,
      isolationLevel: continent.isolationLevel,
    };

    const science = computeScienceProfile(cfg);
    const causality = computeCityCausality(cfg);

    return {
      id,
      name,
      polityType,
      eraId,
      raceId: race.id,
      secondaryRaceId: secondaryRace?.id,
      pos: { x: cell.x, y: cell.y },
      biome: cell.biome,
      terrain,
      scale,
      ideology,
      religion,
      traditions,
      elementalId,
      regionId: region ? region.id : null,
      regionName: region?.name,
      continentId: continent.id,
      continentName: continent.name,
      isolationLevel: continent.isolationLevel,
      foundedYear:
        polityType === 'tribe'
          ? 30 + Math.floor(rng() * 350)
          : 150 + Math.floor(rng() * 1100),
      seed: citySeed,
      isCapital,
      heraldry,
      science,
      rebellionScore: causality.rebellionIndex,
      causalHighlights: causality.factors.slice(0, 3),
    };
  };

  // 1. States & City-States placed on West, East and South continents
  const regions: WorldRegion[] = [];
  const cities: WorldCityPin[] = [];

  const westLand = finalLand.filter((c) => c.continentId === 'cont_west');
  const eastLand = finalLand.filter((c) => c.continentId === 'cont_east');
  const southLand = finalLand.filter((c) => c.continentId === 'cont_south');

  const polityPlacements: { pool: WorldCell[]; isCityState: boolean; contId: string }[] = [
    { pool: westLand, isCityState: false, contId: 'cont_west' },
    { pool: westLand, isCityState: false, contId: 'cont_west' },
    { pool: westLand, isCityState: false, contId: 'cont_west' },
    { pool: westLand, isCityState: true, contId: 'cont_west' },
    { pool: eastLand, isCityState: false, contId: 'cont_east' },
    { pool: eastLand, isCityState: false, contId: 'cont_east' },
    { pool: eastLand, isCityState: true, contId: 'cont_east' },
    { pool: eastLand, isCityState: true, contId: 'cont_east' },
    { pool: southLand.length > 10 ? southLand : finalLand, isCityState: true, contId: 'cont_south' },
  ];

  for (let i=0;i<Math.round(5*(settings.size-1));i++) {
    const pool=[westLand,eastLand,southLand][i%3];
    polityPlacements.push({pool,isCityState:i%3===2,contId:continents[i%3].id});
  }

  const stateEraCandidates = manifestedEraIds.filter((e) => e !== 'tribal_dawn');

  polityPlacements.forEach((slot, i) => {
    const preferred = slot.pool.filter(c=>!cities.some(p=>p.pos.x===c.x&&p.pos.y===c.y));
    const pool = preferred.length ? preferred : finalLand.filter(c=>!cities.some(p=>p.pos.x===c.x&&p.pos.y===c.y));
    if (pool.length === 0) return;

    let capCell = pool[Math.floor(rng() * pool.length)];
    for (let t = 0; t < 20; t++) {
      const cand = pool[Math.floor(rng() * pool.length)];
      if (regions.every((rg) => Math.hypot(rg.center.x - cand.x, rg.center.y - cand.y) > 250)) {
        capCell = cand;
        break;
      }
    }

    const contId = capCell.continentId || slot.contId;
    const isEast = contId === 'cont_east';
    const race = manifestedRaces[raceRoll++ % manifestedRaces.length];
    const ideology = isEast
      ? eastIdeologies[idEastRoll++ % eastIdeologies.length]
      : westIdeologies[idWestRoll++ % westIdeologies.length];
    const religion = isEast
      ? eastReligions[relEastRoll++ % eastReligions.length]
      : westReligions[relWestRoll++ % westReligions.length];
    const contElems = (continents.find((c) => c.id === contId) || continents[0]).dominantElementalIds;
    const elemId = contElems[elemRoll++ % contElems.length] || manifestedElementalIds[0];
    const eraId =
      stateEraCandidates.length > 0
        ? stateEraCandidates[i % stateEraCandidates.length]
        : 'bronze_heroic';

    const regName = slot.isCityState
      ? `Вольный полис ${REGION_ROOTS[i % REGION_ROOTS.length]}`
      : `${REGION_TEMPLATES[i % REGION_TEMPLATES.length]}${REGION_ROOTS[i % REGION_ROOTS.length]}`;

    const heraldry = generateHeraldry(
      seed + i * 97,
      elemId,
      ideology,
      religion,
      slot.isCityState ? 'city_state' : 'state'
    );

    const region: WorldRegion = {
      id: i,
      name: regName,
      polityType: slot.isCityState ? 'city_state' : 'state',
      eraId,
      raceId: race.id,
      ideology,
      religion,
      elementalId: elemId,
      continentId: contId,
      color: REGION_COLORS[i % REGION_COLORS.length],
      center: { x: capCell.x, y: capCell.y },
      heraldry,
    };
    regions.push(region);

    cities.push(
      buildSettlement(
        `wpolity_${i}`,
        capCell,
        slot.isCityState ? 'city_state' : 'state',
        region,
        !slot.isCityState,
        i + 1
      )
    );
  });

  // Assign land cells to closest region ON THE SAME CONTINENT!
  for (const cell of rawCells) {
    if (!cell.isLand) continue;
    let bestReg: WorldRegion | null = null;
    let bestDist = Infinity;
    for (const rg of regions) {
      if (rg.continentId !== cell.continentId) continue;
      const d = Math.hypot(cell.x - rg.center.x, cell.y - rg.center.y);
      const maxReach = rg.polityType === 'city_state' ? 140 : 420;
      if (d < maxReach && d < bestDist) {
        bestDist = d;
        bestReg = rg;
      }
    }
    cell.regionId = bestReg ? bestReg.id : null;
  }

  // 2. Provincial Cities
  const stateCells = finalLand.filter((c) => {
    const rg = regions.find((r) => r.id === c.regionId);
    return rg && rg.polityType === 'state';
  });
  for (let j = 0; j < 11 * settings.size && stateCells.length > 0; j++) {
    const available=stateCells.filter(c=>!cities.some(p=>p.pos.x===c.x&&p.pos.y===c.y));
    if(!available.length)break;
    let cCell = pick(available);
    for (let t = 0; t < 15; t++) {
      const cand = pick(available);
      if (cities.every((ct) => Math.hypot(ct.pos.x - cand.x, ct.pos.y - cand.y) > 155)) {
        cCell = cand;
        break;
      }
    }
    const rg = regions.find((r) => r.id === cCell.regionId) || null;
    cities.push(buildSettlement(`wcity_${j}`, cCell, 'city', rg, false, 30 + j));
  }

  // 3. Unbound Free Villages (regionId: null)
  for (let v = 0; v < 7 * settings.size && finalLand.length > 0; v++) {
    const available=finalLand.filter(c=>!cities.some(p=>p.pos.x===c.x&&p.pos.y===c.y));
    if(!available.length)break;
    let vCell = pick(available);
    for (let t = 0; t < 18; t++) {
      const cand = pick(available);
      if (cities.every((ct) => Math.hypot(ct.pos.x - cand.x, ct.pos.y - cand.y) > 135)) {
        vCell = cand;
        break;
      }
    }
    cities.push(buildSettlement(`wvillage_${v}`, vCell, 'village', null, false, 70 + v));
  }

  // 4. Independent Tribes (regionId: null)
  const wildCells = finalLand.filter((c) => c.regionId === null);
  const tribePool = wildCells.length >= 10 ? wildCells : finalLand;
  for (let tr = 0; tr < 6 * settings.size && tribePool.length > 0; tr++) {
    const available=tribePool.filter(c=>!cities.some(p=>p.pos.x===c.x&&p.pos.y===c.y));
    if(!available.length)break;
    let tCell = pick(available);
    for (let t = 0; t < 18; t++) {
      const cand = pick(available);
      if (cities.every((ct) => Math.hypot(ct.pos.x - cand.x, ct.pos.y - cand.y) > 145)) {
        tCell = cand;
        break;
      }
    }
    cities.push(buildSettlement(`wtribe_${tr}`, tCell, 'tribe', null, false, 100 + tr));
  }

  for(const node of uniqueNodes){
    const local=rawCells.filter(c=>c.elementalSourceId===node.id);
    if(local.length&&rng()<.55&&manifestedRaces.some(r=>r.preferredElementals.includes(node.elementalId))){
      const cell=local[Math.floor(rng()*local.length)];
      cities.push(buildSettlement(`source_${node.id}`,cell,'tribe',null,false,400+cities.length));
    }
  }
  // Settlement biome follows its actual environment.
  const cellSizeX=WORLD_W/WORLD_COLS,cellSizeY=WORLD_H/WORLD_ROWS;
  for(const city of cities){
    const cell=rawCells[Math.min(WORLD_ROWS-1,Math.floor(city.pos.y/cellSizeY))*WORLD_COLS+Math.min(WORLD_COLS-1,Math.floor(city.pos.x/cellSizeX))];
    if(cell?.isLand)city.biome=cell.biome;
  }

  // 5. GREAT PLACES (Drawn strictly from manifested GREAT_PLACE_ARCHETYPES!)
  const seaCells = rawCells.filter(
    (c) => !c.isLand && Math.abs(c.x / WORLD_W - sunderingXBase) < 0.08 && c.y > 220 && c.y < WORLD_H - 350
  );

  const greatPlaces: WorldGreatPlace[] = selectedGpArchetypes.map((arch, idx) => {
    const isSea = Boolean(arch.inSea) && seaCells.length > 0;
    let pCell = isSea
      ? seaCells[Math.floor(rng() * seaCells.length)]
      : finalLand[Math.floor(rng() * finalLand.length)];

    if (!isSea && finalLand.length > 0) {
      for (let t = 0; t < 20; t++) {
        const cand = pick(finalLand);
        const farFromCities = cities.every(
          (ct) => Math.hypot(ct.pos.x - cand.x, ct.pos.y - cand.y) > 95
        );
        if (farFromCities) {
          pCell = cand;
          break;
        }
      }
    }

    const elemId = manifestedElementalIds[idx % manifestedElementalIds.length];
    const race = manifestedRaces[idx % manifestedRaces.length];
    // Vary status slightly around canonical typicalStatus so some worlds lose or preserve wonders differently
    const statusRoll = rng();
    const status: GreatPlaceStatus =
      idx === 0
        ? 'intact'
        : idx === selectedGpArchetypes.length - 1
        ? 'lost'
        : statusRoll > 0.72
        ? 'lost'
        : statusRoll > 0.42
        ? arch.typicalStatus
        : 'intact';

    const builtYear = 15 + Math.floor(rng() * 340);
    const lostYear = status === 'lost' ? builtYear + 320 + Math.floor(rng() * 550) : undefined;
    const statusLabel = GREAT_PLACE_STATUS_LORE[status].label;

    return {
      id: `gp_${idx}`,
      name: arch.name,
      kind: arch.kind,
      kindLabel: arch.categoryLabel,
      status,
      statusLabel,
      pos: { x: pCell?.x || WORLD_W * 0.5, y: pCell?.y || WORLD_H * 0.5 },
      builtYear,
      lostYear,
      builderRaceId: race.id,
      elementalId: elemId,
      continentId: pCell?.continentId || 'cont_west',
      description: arch.canonicalLore,
      historyNote:
        status === 'lost'
          ? `Воздвигнуто народом «${race.pluralName}» около ${builtYear} г., но исчезло к ${lostYear} г. Память о месте хранят лишь древние свитки мира ${worldName}.`
          : `Воздвигнуто народом «${race.pluralName}» около ${builtYear} г. вдали от крупных столиц под знаком стихии «${getElemental(elemId).nameRu}».`,
      causalImpact: arch.mechanicAura,
    };
  });

  // 6. Alliances
  const alliances: WorldAlliance[] = [];
  const allianceDefs: { kind: AllianceKind; label: string; color: string; names: string[] }[] = [
    { kind: 'trade', label: 'Торговая лига', color: '#D97706', names: ['Золотой Караванный Союз', 'Лига Свободных Гаваней'] },
    { kind: 'defense', label: 'Военный пакт', color: '#DC2626', names: ['Железный Пакт Границ', 'Братство Бастионов'] },
    { kind: 'sacred', label: 'Сакральный конкордат', color: '#9333EA', names: ['Священный Конкордат Веры', 'Собор Светлой Оси'] },
    { kind: 'arcane', label: 'Коллегия стихий', color: '#0284C7', names: ['Тайный Круг Элементалей', 'Союз Высших Академий'] },
    { kind: 'tribal', label: 'Союз племён и сёл', color: '#15803D', names: ['Вече Вольных Земель', 'Круг Кочевых Костров'] },
  ];

  const sovereignOrCities = cities.filter((c) => c.polityType !== 'village' && c.polityType !== 'tribe');
  const freeFolk = cities.filter((c) => c.polityType === 'village' || c.polityType === 'tribe');

  allianceDefs.forEach((def, idx) => {
    const pool = def.kind === 'tribal' ? freeFolk : sovereignOrCities;
    if (pool.length < 2) return;
    const anchor = pool[(idx * 3) % pool.length];
    const partners = pool
      .filter((p) => p.id !== anchor.id)
      .sort((a, b) => {
        const sameContA = a.continentId === anchor.continentId ? 5 : 0;
        const sameContB = b.continentId === anchor.continentId ? 5 : 0;
        const scoreA =
          sameContA +
          (a.religion === anchor.religion ? 3 : 0) +
          (a.raceId === anchor.raceId ? 2 : 0) +
          (a.elementalId === anchor.elementalId ? 2 : 0);
        const scoreB =
          sameContB +
          (b.religion === anchor.religion ? 3 : 0) +
          (b.raceId === anchor.raceId ? 2 : 0) +
          (b.elementalId === anchor.elementalId ? 2 : 0);
        return scoreB - scoreA;
      })
      .slice(0, 2);

    if (partners.length > 0) {
      const members = [anchor, ...partners];
      const sharedElem = getElemental(anchor.elementalId);
      const sharedRace = RACES.find((r) => r.id === anchor.raceId);
      const reason =
        def.kind === 'sacred'
          ? `Общая вера и почитание стихии «${sharedElem.nameRu}»`
          : def.kind === 'arcane'
          ? `Обмен научными свитками и исследования стихии «${sharedElem.nameRu}»`
          : def.kind === 'tribal'
          ? `Взаимовыручка вольных общин и защита от экспансии держав`
          : `Совместная торговля и защита путей (${sharedRace?.pluralName || 'смешанные народы'})`;

      alliances.push({
        id: `ally_${idx}`,
        name: def.names[idx % def.names.length],
        kind: def.kind,
        kindLabel: def.label,
        color: def.color,
        memberCityIds: members.map((m) => m.id),
        reason,
        treatyText: `${members.map((m) => m.name).join(', ')} заключили «${def.names[idx % def.names.length]}». Причина: ${reason}.`,
      });
    }
  });

  // 7. Trade Routes
  const tradeRoutes: WorldTradeRoute[] = [];
  const westCities = cities.filter((c) => c.continentId === 'cont_west' && c.polityType !== 'tribe');
  const eastCities = cities.filter((c) => c.continentId === 'cont_east' && c.polityType !== 'tribe');
  const goodsList = [
    'кристаллы стихий и шёлк',
    'руда, сталь и алхимия',
    'зерно, мёд и меха',
    'свитки, пряности и стекло',
  ];

  for (let i = 0; i < Math.min(4, westCities.length - 1); i++) {
    const a = westCities[i];
    const b = westCities[(i + 1) % westCities.length];
    tradeRoutes.push({
      id: `tr_w_${i}`,
      name: `Западный тракт: ${a.name} — ${b.name}`,
      fromCityId: a.id,
      toCityId: b.id,
      isMaritime: a.terrain === 'coastal_bay' || b.terrain === 'coastal_bay',
      blockedByIsolation: false,
      goods: goodsList[i % goodsList.length],
      color: '#B45309',
    });
  }
  for (let i = 0; i < Math.min(3, eastCities.length - 1); i++) {
    const a = eastCities[i];
    const b = eastCities[(i + 1) % eastCities.length];
    tradeRoutes.push({
      id: `tr_e_${i}`,
      name: `Восточный путь: ${a.name} — ${b.name}`,
      fromCityId: a.id,
      toCityId: b.id,
      isMaritime: true,
      blockedByIsolation: false,
      goods: goodsList[(i + 1) % goodsList.length],
      color: '#0284C7',
    });
  }
  if (westCities[0] && eastCities[0]) {
    const bridged =
      westCities[0].traditions.includes('sky_docks') ||
      eastCities[0].traditions.includes('sky_docks') ||
      westCities[0].traditions.includes('portal_arches') ||
      eastCities[0].traditions.includes('portal_arches') ||
      westCities[0].eraId === 'astral_technomagic' ||
      eastCities[0].eraId === 'astral_technomagic' ||
      westCities[0].eraId === 'cosmic_mythic' ||
      eastCities[0].eraId === 'cosmic_mythic';
    tradeRoutes.push({
      id: 'tr_transoceanic',
      name: bridged
        ? `Небесный или портальный мост: ${westCities[0].name} — ${eastCities[0].name}`
        : `Разорванный путь Раскола: ${westCities[0].name} ✕ ${eastCities[0].name}`,
      fromCityId: westCities[0].id,
      toCityId: eastCities[0].id,
      isMaritime: true,
      blockedByIsolation: !bridged,
      goods: bridged ? 'редкие артефакты Заокеанья' : 'торговля прервана океанской изоляцией',
      color: bridged ? '#0F766E' : '#991B1B',
    });
  }

  // Exact manifested sets reflecting both selected pools & actual world emergence
  const usedRaces = new Set<string>();
  const usedEras = new Set<EraId>();
  const usedIdeologies = new Set<IdeologyId>();
  const usedReligions = new Set<ReligionId>();
  const usedTraditions = new Set<TraditionId>();
  const usedElementals = new Set<string>(dominantElementalIds);

  cities.forEach((c) => {
    usedRaces.add(c.raceId);
    if (c.secondaryRaceId) usedRaces.add(c.secondaryRaceId);
    usedEras.add(c.eraId);
    usedIdeologies.add(c.ideology);
    usedReligions.add(c.religion);
    c.traditions.forEach((t) => usedTraditions.add(t));
    usedElementals.add(c.elementalId);
  });
  regions.forEach((r) => {
    usedRaces.add(r.raceId);
    usedEras.add(r.eraId);
    usedIdeologies.add(r.ideology);
    usedReligions.add(r.religion);
    usedElementals.add(r.elementalId);
  });
  elementalNodes.forEach((n) => usedElementals.add(n.elementalId));
  greatPlaces.forEach((gp) => {
    usedRaces.add(gp.builderRaceId);
    usedElementals.add(gp.elementalId);
  });

  return {
    seed,
    landform: settings.landform,
    cols: WORLD_COLS,
    rows: WORLD_ROWS,
    worldName,
    width: WORLD_W,
    height: WORLD_H,
    sunderingNote,
    dominantElementalIds,
    manifested: {
      eraIds: Array.from(usedEras),
      raceIds: Array.from(usedRaces),
      ideologyIds: Array.from(usedIdeologies),
      religionIds: Array.from(usedReligions),
      traditionIds: Array.from(usedTraditions),
      elementalIds: Array.from(usedElementals),
      greatPlaceKinds: Array.from(new Set(greatPlaces.map((g) => g.kind))),
    },
    continents,
    cells: rawCells,
    regions,
    rivers,
    elementalNodes,
    leyLines,
    cities,
    greatPlaces,
    alliances,
    tradeRoutes,
  };
}
