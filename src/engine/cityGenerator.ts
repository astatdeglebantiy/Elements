import {
  BlockZone,
  BuildingFootprint,
  CityBlock,
  CityConfig,
  District,
  GeneratedCity,
  Landmark,
  Point2D,
  StreetSegment,
  TerrainContour,
  WallSegment,
  WaterBody,
} from '../types/city';
import { IDEOLOGIES, RELIGIONS, SCALES } from '../data/doctrines';
import { getElemental } from '../data/elementals';
import { generateChronicle, mulberry32 } from './nameGenerator';
import { generateHeraldry } from './heraldry';
import { computeScienceProfile } from './scienceEngine';
import { computeCityCausality } from './causalityEngine';
import type {StoragePlan,WorldCityPin} from '../types/world';
import {constrainStreets,nearestWallPoint,insidePolygon} from './streetGeometry';

const MAP_W = 1000;
const MAP_H = 800;
const CX = 500;
const CY = 400;

function dist(a: Point2D, b: Point2D): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpPt(a: Point2D, b: Point2D, t: number): Point2D {
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) };
}

function polygonArea(pts: Point2D[]): number {
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    area += pts[i].x * pts[j].y - pts[j].x * pts[i].y;
  }
  return Math.abs(area) / 2;
}

function polygonCentroid(pts: Point2D[]): Point2D {
  let x = 0;
  let y = 0;
  for (const p of pts) {
    x += p.x;
    y += p.y;
  }
  return { x: x / pts.length, y: y / pts.length };
}

function insetPolygon(pts: Point2D[], margin: number): Point2D[] {
  const c = polygonCentroid(pts);
  return pts.map((p) => {
    const d = dist(p, c);
    if (d < 1) return p;
    const factor = Math.max(0.15, (d - margin) / d);
    return {
      x: c.x + (p.x - c.x) * factor,
      y: c.y + (p.y - c.y) * factor,
    };
  });
}

function pointInPolygon(pt: Point2D, poly: Point2D[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect =
      yi > pt.y !== yj > pt.y &&
      pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function distToPolyline(pt: Point2D, line: Point2D[]): number {
  let minD = Infinity;
  for (let i = 0; i < line.length - 1; i++) {
    const a = line[i];
    const b = line[i + 1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    let t = len2 === 0 ? 0 : ((pt.x - a.x) * dx + (pt.y - a.y) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    const proj = { x: a.x + t * dx, y: a.y + t * dy };
    minD = Math.min(minD, dist(pt, proj));
  }
  return minD;
}

function makeRect(cx: number, cy: number, w: number, h: number, angle = 0): Point2D[] {
  const hw = w / 2;
  const hh = h / 2;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const corners = [
    { x: -hw, y: -hh },
    { x: hw, y: -hh },
    { x: hw, y: hh },
    { x: -hw, y: hh },
  ];
  return corners.map((c) => ({
    x: cx + c.x * cos - c.y * sin,
    y: cy + c.x * sin + c.y * cos,
  }));
}

function buildRegularPolygon(cx: number, cy: number, r: number, sides: number, rot = 0): Point2D[] {
  const pts: Point2D[] = [];
  for (let i = 0; i < sides; i++) {
    const a = rot + (i / sides) * Math.PI * 2;
    pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
  }
  return pts;
}

export function generateCity(config: CityConfig, storagePlan:StoragePlan|undefined=(config as Partial<WorldCityPin>).economy?.storage): GeneratedCity {
  const rng = mulberry32(config.seed);
  const scaleMeta = SCALES.find((s) => s.id === config.scale) || SCALES[1];
  const ideologyMeta = IDEOLOGIES.find((i) => i.id === config.ideology) || IDEOLOGIES[0];
  const religionMeta = RELIGIONS.find((r) => r.id === config.religion) || RELIGIONS[0];
  const isVillage = config.polityType === 'village';
  const isTribe = config.polityType === 'tribe';
  const polityScaleFactor = isVillage ? 0.62 : isTribe ? 0.68 : config.polityType === 'city_state' ? 0.94 : 1.0;
  const cityRadius = 215 * scaleMeta.blockScale * polityScaleFactor;
  const hasTrad = (t: CityConfig['traditions'][number]) => config.traditions.includes(t);
  const causality = computeCityCausality(config);

  // 1. TERRAIN & WATER BODIES
  const waterBodies: WaterBody[] = [];
  const contours: TerrainContour[] = [];
  const forestPatches: Point2D[][] = [];

  // Elevation field based on terrain + deterministic hills
  const hill1 = { x: 220 + rng() * 140, y: 170 + rng() * 120, r: 160, h: 1 };
  const hill2 = { x: 640 + rng() * 180, y: 520 + rng() * 140, r: 180, h: 0.9 };

  const elevationAt = (p: Point2D): number => {
    let e = 0.25;
    if (config.terrain === 'mountain_pass') {
      const distFromValley = Math.abs(p.y - (CY + Math.sin(p.x * 0.008) * 35));
      e += Math.min(0.85, (distFromValley / 260) ** 1.4);
    } else {
      const d1 = dist(p, hill1) / hill1.r;
      const d2 = dist(p, hill2) / hill2.r;
      if (d1 < 1) e += (1 - d1 * d1) * 0.55;
      if (d2 < 1) e += (1 - d2 * d2) * 0.45;
    }
    return Math.min(1, e);
  };

  // Generate topographic contours (3 rings/bands)
  if (config.terrain === 'mountain_pass') {
    for (const side of [-1, 1]) {
      for (let tier = 0; tier < 3; tier++) {
        const yBase = CY + side * (165 + tier * 58);
        const pts: Point2D[] = [];
        for (let x = -20; x <= MAP_W + 20; x += 40) {
          const wave = Math.sin(x * 0.011 + tier + seedOffset(config.seed)) * 22;
          pts.push({ x, y: yBase + wave });
        }
        pts.push({ x: MAP_W + 20, y: side > 0 ? MAP_H + 20 : -20 });
        pts.push({ x: -20, y: side > 0 ? MAP_H + 20 : -20 });
        contours.push({ elevation: 0.45 + tier * 0.2, polygon: pts });
      }
    }
  } else {
    for (const hill of [hill1, hill2]) {
      for (let ring = 0; ring < 3; ring++) {
        const rad = hill.r * (0.85 - ring * 0.25);
        const pts: Point2D[] = [];
        const steps = 20;
        for (let i = 0; i < steps; i++) {
          const a = (i / steps) * Math.PI * 2;
          const wobble = 1 + Math.sin(a * 3 + hill.x) * 0.14 + (rng() - 0.5) * 0.08;
          pts.push({
            x: hill.x + Math.cos(a) * rad * wobble,
            y: hill.y + Math.sin(a) * rad * wobble,
          });
        }
        contours.push({ elevation: 0.4 + ring * 0.2, polygon: pts });
      }
    }
  }

  // Water generation
  let mainRiverLine: Point2D[] = [];
  let mainRiverWidth = 46;
  let seaPolygon: Point2D[] | null = null;

  if (config.terrain === 'river_valley' || config.terrain === 'island_delta') {
    const steps = 24;
    const riverYShift = (rng() - 0.5) * 60;
    const amp = config.terrain === 'island_delta' ? 58 : 75;
    mainRiverWidth = config.terrain === 'island_delta' ? 40 : 52;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = -20 + t * (MAP_W + 40);
      const y =
        CY +
        riverYShift +
        Math.sin(t * Math.PI * 2.1 + rng() * 0.3) * amp +
        (t - 0.5) * (rng() > 0.5 ? 90 : -90);
      mainRiverLine.push({ x, y });
    }
    waterBodies.push({
      id: 'river_main',
      kind: 'river',
      polyline: mainRiverLine,
      width: mainRiverWidth,
    });

    if (config.terrain === 'island_delta') {
      const branch: Point2D[] = mainRiverLine.map((p, idx) => {
        const t = idx / steps;
        const split = Math.sin(t * Math.PI) * 145;
        return { x: p.x, y: p.y - split * 0.95 };
      });
      waterBodies.push({
        id: 'river_delta_branch',
        kind: 'river',
        polyline: branch,
        width: 30,
      });
    }
  } else if (config.terrain === 'coastal_bay') {
    const bayPts: Point2D[] = [
      { x: MAP_W + 20, y: -20 },
      { x: 760, y: -20 },
      { x: 730, y: 150 },
      { x: 675, y: 280 },
      { x: 635, y: 390 },
      { x: 660, y: 510 },
      { x: 740, y: 630 },
      { x: 810, y: MAP_H + 20 },
      { x: MAP_W + 20, y: MAP_H + 20 },
    ];
    seaPolygon = bayPts;
    waterBodies.push({ id: 'coastal_sea', kind: 'sea', polygon: bayPts });

    // Tributary stream into bay
    const creek: Point2D[] = [
      { x: -20, y: 220 + rng() * 80 },
      { x: 240, y: 290 },
      { x: 460, y: 350 },
      { x: 685, y: 395 },
    ];
    mainRiverLine = creek;
    mainRiverWidth = 22;
    waterBodies.push({ id: 'creek_bay', kind: 'river', polyline: creek, width: 22 });
  } else if (config.terrain === 'mountain_pass') {
    const stream: Point2D[] = [];
    for (let i = 0; i <= 18; i++) {
      const t = i / 18;
      stream.push({
        x: -20 + t * (MAP_W + 40),
        y: CY + 45 + Math.sin(t * 7) * 20,
      });
    }
    mainRiverLine = stream;
    mainRiverWidth = 24;
    waterBodies.push({ id: 'mountain_stream', kind: 'river', polyline: stream, width: 24 });
  } else {
    // Plains: small central/side spring lake
    const lakePts = buildRegularPolygon(320, 490, 44, 14).map((p) => ({
      x: p.x + (rng() - 0.5) * 12,
      y: p.y + (rng() - 0.5) * 12,
    }));
    waterBodies.push({ id: 'plains_lake', kind: 'lake', polygon: lakePts });
  }

  // Aqueduct & Canal tradition water features
  const canals: Point2D[][] = [];
  if (hasTrad('aqueducts')) {
    const c1: Point2D[] = [
      { x: CX - 130, y: CY - 165 },
      { x: CX - 110, y: CY - 55 },
      { x: CX - 125, y: CY + 85 },
      { x: CX - 80, y: CY + 190 },
    ];
    canals.push(c1);
    waterBodies.push({ id: 'trad_canal_1', kind: 'canal', polyline: c1, width: 13 });
    if (config.scale === 'capital' || config.scale === 'metropolis') {
      const c2: Point2D[] = [
        { x: CX + 95, y: CY - 140 },
        { x: CX + 115, y: CY + 20 },
        { x: CX + 85, y: CY + 165 },
      ];
      canals.push(c2);
      waterBodies.push({ id: 'trad_canal_2', kind: 'canal', polyline: c2, width: 11 });
    }
  }

  const isInWater = (p: Point2D, buffer = 12): boolean => {
    for (const wb of waterBodies) {
      if (wb.polygon && pointInPolygon(p, wb.polygon)) return true;
      if (wb.polyline && distToPolyline(p, wb.polyline) < (wb.width || 24) / 2 + buffer) {
        return true;
      }
    }
    return false;
  };

  // Sacred Grove exclusion zone for Animism
  const sacredGroveCenter: Point2D = {
    x: config.terrain === 'coastal_bay' ? 430 : CX,
    y: config.terrain === 'river_valley' ? CY - 85 : CY,
  };
  const sacredGroveRadius = config.religion === 'animist' ? 66 : 0;

  // Forest patches around outskirts
  for (let f = 0; f < 6; f++) {
    const angle = (f / 6) * Math.PI * 2 + rng() * 0.5;
    const distR = cityRadius + 75 + rng() * 95;
    const fc = {
      x: CX + Math.cos(angle) * distR,
      y: CY + Math.sin(angle) * distR * 0.82,
    };
    if (!isInWater(fc, 25) && fc.x > 30 && fc.x < MAP_W - 30 && fc.y > 30 && fc.y < MAP_H - 30) {
      const poly = buildRegularPolygon(fc.x, fc.y, 35 + rng() * 32, 10).map((pt) => ({
        x: pt.x + (rng() - 0.5) * 18,
        y: pt.y + (rng() - 0.5) * 18,
      }));
      forestPatches.push(poly);
    }
  }
  if (config.religion === 'animist') {
    forestPatches.push(
      buildRegularPolygon(sacredGroveCenter.x, sacredGroveCenter.y, sacredGroveRadius - 4, 14).map((p) => ({
        x: p.x + (rng() - 0.5) * 10,
        y: p.y + (rng() - 0.5) * 10,
      }))
    );
  }

  // City center anchor (shifted slightly west if coastal_bay)
  const cityCenter: Point2D =
    config.terrain === 'coastal_bay' ? { x: 455, y: 400 } : { x: CX, y: CY };

  // 2. STREET NETWORK & BLOCKS BY IDEOLOGY + RELIGION
  const streets: StreetSegment[] = [];
  const blocks: CityBlock[] = [];
  const districts: District[] = [];
  const landmarks: Landmark[] = [];
  const sacredAxes: { from: Point2D; to: Point2D; label: string }[] = [];

  // Helper to shift points away from Animist sacred grove
  const deflectFromGrove = (p: Point2D): Point2D => {
    if (sacredGroveRadius <= 0) return p;
    const d = dist(p, sacredGroveCenter);
    if (d < sacredGroveRadius + 8 && d > 0.1) {
      const push = (sacredGroveRadius + 10) / d;
      return {
        x: sacredGroveCenter.x + (p.x - sacredGroveCenter.x) * push,
        y: sacredGroveCenter.y + (p.y - sacredGroveCenter.y) * push,
      };
    }
    return p;
  };

  // Helper to clamp buildings cleanly into a block polygon
  const populateBlock = (
    id: string,
    poly: Point2D[],
    zone: BlockZone,
    districtId: string
  ): CityBlock | null => {
    const center = polygonCentroid(poly);
    if (isInWater(center, 14)) return null;
    if (config.terrain === 'mountain_pass' && Math.abs(center.y - CY) > 195) return null;
    if (sacredGroveRadius > 0 && dist(center, sacredGroveCenter) < sacredGroveRadius - 6) {
      return null;
    }

    const area = polygonArea(poly);
    if (area < 340) return null;

    const buildings: BuildingFootprint[] = [];
    const trees: Point2D[] = [];

    // Green garden tradition or communal parks
    const isGardenBlock = zone === 'garden' || zone === 'commons';
    const treeCount = isGardenBlock
      ? 5 + Math.floor(rng() * 5)
      : hasTrad('gardens')
      ? 2 + Math.floor(rng() * 3)
      : config.religion === 'ascetic'
      ? 0
      : rng() > 0.65
      ? 1
      : 0;

    for (let t = 0; t < treeCount; t++) {
      const v = poly[Math.floor(rng() * poly.length)];
      trees.push(lerpPt(center, v, 0.3 + rng() * 0.45));
    }

    if (zone === 'garden') {
      return { id, polygon: poly, center, zone, buildings: [], trees, districtId };
    }

    // Generate buildings inside the block depending on ideology/tradition/religion
    const inner = insetPolygon(poly, 5);
    const radiusEst = Math.sqrt(area / Math.PI);

    // Tribal round huts or Village farmsteads
    if (isTribe) {
      const hutCount = 2 + Math.floor(rng() * 3);
      for (let h = 0; h < hutCount; h++) {
        const hp = lerpPt(center, inner[h % inner.length], 0.35 + rng() * 0.25);
        buildings.push({
          polygon: buildRegularPolygon(hp.x, hp.y, 7 + rng() * 4, 8),
          zone,
          heightTier: 1,
          isRound: true,
        });
      }
      return { id, polygon: poly, center, zone, buildings, trees, districtId };
    }

    if (isVillage && zone === 'farmland') {
      const barnPos = lerpPt(center, inner[0], 0.35);
      buildings.push({
        polygon: makeRect(barnPos.x, barnPos.y, 12, 8, rng()),
        zone: 'farmland',
        heightTier: 1,
      });
      return { id, polygon: poly, center, zone, buildings, trees, districtId };
    }

    if (zone === 'citadel' || zone === 'sacred' || zone === 'caravanserai' || zone === 'academy') {
      const bPoly = insetPolygon(inner, 4);
      const courtyard =
        zone === 'caravanserai' || zone === 'academy' || config.religion === 'mystic' || hasTrad('clans')
          ? insetPolygon(bPoly, radiusEst * 0.38)
          : undefined;
      buildings.push({
        polygon: bPoly,
        zone,
        heightTier: zone === 'citadel' || zone === 'sacred' ? 4 : 3,
        courtyard,
        isSacred: zone === 'sacred',
        isMonument: true,
      });
    } else if (hasTrad('clans') && (zone === 'residential' || zone === 'noble')) {
      const subCount = area > 2200 ? 2 : 1;
      for (let s = 0; s < subCount; s++) {
        const subC = subCount === 1 ? center : lerpPt(center, inner[(s * 2) % inner.length], 0.38);
        const w = Math.min(34, radiusEst * (subCount === 1 ? 1.15 : 0.78));
        const h = Math.min(30, radiusEst * (subCount === 1 ? 1.05 : 0.72));
        const ang = Math.atan2(inner[1].y - inner[0].y, inner[1].x - inner[0].x);
        const outerRect = makeRect(subC.x, subC.y, w, h, ang);
        const court = makeRect(subC.x, subC.y, w * 0.44, h * 0.44, ang);
        buildings.push({
          polygon: outerRect,
          zone,
          heightTier: 2,
          courtyard: court,
        });
      }
    } else if (
      ideologyMeta.topologyGroup === 'orthogonal' ||
      config.eraId === 'astral_technomagic' ||
      config.eraId === 'cosmic_mythic'
    ) {
      const count = area > 2400 ? 3 : 2;
      const baseAngle = Math.atan2(poly[1].y - poly[0].y, poly[1].x - poly[0].x);
      for (let b = 0; b < count; b++) {
        const offset = (b - (count - 1) / 2) * (radiusEst * 0.65);
        const bx = center.x + Math.cos(baseAngle + Math.PI / 2) * offset * 0.75;
        const by = center.y + Math.sin(baseAngle + Math.PI / 2) * offset * 0.75;
        const bw = Math.min(44, radiusEst * 1.1);
        const bh = Math.min(16, radiusEst * 0.42);
        buildings.push({
          polygon: makeRect(bx, by, bw, bh, baseAngle),
          zone,
          heightTier: zone === 'industrial' ? 2 : 3,
        });
      }
    } else {
      const count = Math.min(6, Math.max(2, Math.floor(area / 520)));
      for (let i = 0; i < count; i++) {
        const pA = inner[i % inner.length];
        const pB = inner[(i + 1) % inner.length];
        const mid = lerpPt(pA, pB, 0.25 + rng() * 0.5);
        const houseCenter = lerpPt(mid, center, 0.28);
        const edgeAngle = Math.atan2(pB.y - pA.y, pB.x - pA.x);
        const densityBoost =
          config.ideology === 'mercantile' || config.religion === 'ascetic' ? 1.18 : 0.92;
        const w = (10 + rng() * 11) * densityBoost;
        const h = (8 + rng() * 9) * densityBoost;
        const tier: 1 | 2 | 3 =
          zone === 'noble' || zone === 'merchant' ? 3 : zone === 'slums' ? 1 : 2;
        buildings.push({
          polygon: makeRect(houseCenter.x, houseCenter.y, w, h, edgeAngle),
          zone,
          heightTier: tier,
        });
      }
    }

    return { id, polygon: poly, center, zone, buildings, trees, districtId };
  };

  // Determine spatial zoning based on Polity + Ideology + Religion + Traditions + Era
  const assignZone = (pt: Point2D, ringNorm: number, sectorIdx: number): BlockZone => {
    const dCenter = dist(pt, cityCenter);
    const nearWater = isInWater(pt, 46);

    if (isVillage) {
      if (dCenter < 38) return 'commons';
      return ringNorm > 0.52 ? 'farmland' : rng() > 0.45 ? 'garden' : 'residential';
    }
    if (isTribe) {
      if (dCenter < 38) return 'sacred';
      return ringNorm > 0.72 ? 'garden' : 'residential';
    }

    if (
      (config.religion === 'pantheon' ||
        config.ideology === 'necrocracy' ||
        causality.forceQuarantineNecropolis) &&
      ringNorm > 0.8 &&
      sectorIdx % 3 === 1
    ) {
      return 'necropolis';
    }
    if (config.ideology === 'necrocracy' && dCenter < 70) {
      return 'necropolis';
    }
    if (
      causality.forceGranaryFarmland ||
      (hasTrad('terrace_farms') && ringNorm > 0.78 && sectorIdx % 2 === 0)
    ) {
      if (ringNorm > 0.82 && sectorIdx % 2 === 0) return 'farmland';
    }
    if (hasTrad('caravans') && !causality.suppressCaravans && ringNorm > 0.8 && (sectorIdx === 0 || sectorIdx === 4)) {
      return 'caravanserai';
    }

    if (dCenter < 48) {
      if (
        config.religion === 'solar' ||
        config.religion === 'mystic' ||
        config.religion === 'ascetic' ||
        config.religion === 'harmony_dualism' ||
        config.ideology === 'theocracy'
      ) {
        return 'sacred';
      }
      if (config.ideology === 'magocracy' || config.ideology === 'chronocracy' || hasTrad('scriptoriums')) {
        return 'academy';
      }
      if (config.ideology === 'imperial' || config.ideology === 'feudal' || config.ideology === 'stratocracy') {
        return 'citadel';
      }
      if (config.ideology === 'communal' || config.ideology === 'ecocracy') return 'commons';
      if (
        config.ideology === 'mercantile' ||
        config.ideology === 'plutocracy' ||
        config.ideology === 'guild_republic'
      ) {
        return 'merchant';
      }
      return 'noble';
    }

    if (
      (hasTrad('gardens') ||
        hasTrad('pastures') ||
        hasTrad('alchemy_gardens') ||
        config.ideology === 'ecocracy' ||
        config.religion === 'bio_bloom') &&
      ringNorm > 0.52 &&
      ringNorm < 0.7
    ) {
      return 'garden';
    }

    if (config.ideology === 'imperial' || config.ideology === 'theocracy' || config.ideology === 'magocracy' || config.ideology === 'chronocracy') {
      if (ringNorm < 0.35) return config.ideology === 'magocracy' || config.ideology === 'chronocracy' ? 'academy' : 'noble';
      if (ringNorm < 0.65) return sectorIdx % 3 === 0 ? 'merchant' : 'residential';
      return sectorIdx % 2 === 0 ? 'artisan' : 'slums';
    }
    if (config.ideology === 'communal' || config.ideology === 'tribal_council' || config.ideology === 'nomadic_horde' || config.ideology === 'ecocracy') {
      if (sectorIdx % 4 === 0) return 'commons';
      if (nearWater) return 'artisan';
      return ringNorm > 0.7 ? 'garden' : 'residential';
    }
    if (config.ideology === 'mercantile' || config.ideology === 'plutocracy' || config.ideology === 'guild_republic') {
      if (nearWater || ringNorm < 0.4) return config.ideology === 'plutocracy' && ringNorm < 0.32 ? 'noble' : 'merchant';
      if ((hasTrad('guilds') || config.ideology === 'guild_republic') && sectorIdx % 2 === 0) return 'artisan';
      return ringNorm > 0.78 ? 'slums' : 'residential';
    }
    if (ideologyMeta.topologyGroup === 'orthogonal') {
      if (ringNorm < 0.28) return config.ideology === 'stratocracy' ? 'citadel' : 'noble';
      if (sectorIdx % 4 === 2 && ringNorm > 0.55) return config.ideology === 'hive_collectivism' ? 'artisan' : 'industrial';
      if (sectorIdx % 5 === 0) return 'garden';
      return 'residential';
    }
    if (config.ideology === 'feudal') {
      if (ringNorm < 0.42) return 'noble';
      if (ringNorm < 0.72) return hasTrad('guilds') ? 'artisan' : 'residential';
      return 'slums';
    }
    if (config.ideology === 'shadow_syndicate') {
      if (sectorIdx % 3 === 0) return 'merchant';
      if (sectorIdx % 4 === 1) return 'slums';
      return 'artisan';
    }
    if (sectorIdx % 4 === 0) return 'commons';
    if (sectorIdx % 3 === 0) return 'artisan';
    return rng() > 0.7 ? 'garden' : 'residential';
  };

  // --- TOPOLOGY BRANCHES ---
  const topoMode = isTribe
    ? 'polycentric'
    : isVillage
    ? 'organic'
    : ideologyMeta.topologyGroup;

  if (topoMode === 'radial') {
    const isGeometric =
      config.ideology === 'imperial' ||
      config.ideology === 'magocracy' ||
      config.ideology === 'theocracy';
    const numSectors = isGeometric ? 12 : 9;
    const numRings = config.scale === 'town' ? 3 : config.scale === 'metropolis' ? 5 : 4;
    const ringRadii: number[] = [];
    for (let r = 0; r <= numRings; r++) {
      const baseR = r === 0 ? 34 : 34 + (r / numRings) * (cityRadius - 34);
      ringRadii.push(baseR);
    }

    const gridPts: Point2D[][] = [];
    for (let r = 0; r <= numRings; r++) {
      const row: Point2D[] = [];
      for (let s = 0; s < numSectors; s++) {
        const baseA = (s / numSectors) * Math.PI * 2;
        const aJitter = isGeometric ? 0 : (rng() - 0.5) * 0.14;
        const rJitter = isGeometric || r === 0 ? 0 : (rng() - 0.5) * 18;
        const rad = ringRadii[r] + rJitter;
        const pt = deflectFromGrove({
          x: cityCenter.x + Math.cos(baseA + aJitter) * rad,
          y: cityCenter.y + Math.sin(baseA + aJitter) * rad * (config.terrain === 'mountain_pass' ? 0.74 : 0.92),
        });
        row.push(pt);
      }
      gridPts.push(row);
    }

    // Ring Streets
    for (let r = 1; r <= numRings; r++) {
      const ringLine = [...gridPts[r], gridPts[r][0]];
      streets.push({
        id: `ring_${r}`,
        points: ringLine,
        tier: r === numRings || (r === 2 && isGeometric) ? 'arterial' : 'local',
      });
    }

    // Radial Streets
    for (let s = 0; s < numSectors; s++) {
      const radLine: Point2D[] = [];
      for (let r = 0; r <= numRings; r++) {
        radLine.push(gridPts[r][s]);
      }
      const isAxial = isGeometric ? s % 2 === 0 : s % 3 === 0;
      if (isAxial) {
        const last = radLine[radLine.length - 1];
        const prev = radLine[0];
        const ang = Math.atan2(last.y - prev.y, last.x - prev.x);
        radLine.push({
          x: last.x + Math.cos(ang) * 150,
          y: last.y + Math.sin(ang) * 150,
        });
      }
      streets.push({
        id: `rad_${s}`,
        points: radLine,
        tier: isAxial ? 'axial' : 'local',
      });
    }

    // Generate blocks between rings & radials
    let bIdx = 0;
    for (let r = 0; r < numRings; r++) {
      const ringNorm = (r + 0.5) / numRings;
      for (let s = 0; s < numSectors; s++) {
        const sNext = (s + 1) % numSectors;
        const p1 = gridPts[r][s];
        const p2 = gridPts[r][sNext];
        const p3 = gridPts[r + 1][sNext];
        const p4 = gridPts[r + 1][s];
        const poly = [p1, p2, p3, p4];
        const zone = assignZone(polygonCentroid(poly), ringNorm, s);
        const safeZone: BlockZone = zone === ('civic' as BlockZone) ? 'citadel' : zone;
        const blk = populateBlock(`blk_${bIdx++}`, poly, safeZone, `dist_${s % 4}`);
        if (blk) blocks.push(blk);
      }
    }
  } else if (topoMode === 'orthogonal') {
    // Orthogonal Modular Superblock Grid
    const angle = config.religion === 'solar' ? 0 : (rng() - 0.5) * 0.25;
    const step = config.scale === 'metropolis' ? 46 : 52;
    const cols = Math.floor((cityRadius * 2.1) / step);
    const rows = Math.floor((cityRadius * 1.85) / step);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);

    const rotPt = (lx: number, ly: number): Point2D =>
      deflectFromGrove({
        x: cityCenter.x + lx * cos - ly * sin,
        y: cityCenter.y + lx * sin + ly * cos,
      });

    const nodeGrid: Point2D[][] = [];
    for (let r = 0; r <= rows; r++) {
      const rowPts: Point2D[] = [];
      for (let c = 0; c <= cols; c++) {
        const lx = (c - cols / 2) * step;
        const ly = (r - rows / 2) * step;
        rowPts.push(rotPt(lx, ly));
      }
      nodeGrid.push(rowPts);
    }

    // Horizontal & vertical grid streets
    for (let r = 0; r <= rows; r++) {
      const isMajor = r === Math.floor(rows / 2) || r % 3 === 0;
      streets.push({
        id: `grid_h_${r}`,
        points: nodeGrid[r],
        tier: r === Math.floor(rows / 2) ? 'axial' : isMajor ? 'arterial' : 'local',
      });
    }
    for (let c = 0; c <= cols; c++) {
      const colLine = nodeGrid.map((row) => row[c]);
      const isMajor = c === Math.floor(cols / 2) || c % 3 === 0;
      streets.push({
        id: `grid_v_${c}`,
        points: colLine,
        tier: c === Math.floor(cols / 2) ? 'axial' : isMajor ? 'arterial' : 'local',
      });
    }

    let bIdx = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const poly = [
          nodeGrid[r][c],
          nodeGrid[r][c + 1],
          nodeGrid[r + 1][c + 1],
          nodeGrid[r + 1][c],
        ];
        const ctr = polygonCentroid(poly);
        const d = dist(ctr, cityCenter);
        const manhattan = Math.abs(ctr.x - cityCenter.x) + Math.abs(ctr.y - cityCenter.y);
        if (d > cityRadius * 1.06 || manhattan > cityRadius * 1.48) continue;

        const ringNorm = d / cityRadius;
        const zone = assignZone(ctr, ringNorm, r + c);
        const safeZone: BlockZone = zone === ('civic' as BlockZone) ? 'noble' : zone;
        const blk = populateBlock(`blk_${bIdx++}`, poly, safeZone, `dist_${(r + c) % 4}`);
        if (blk) blocks.push(blk);
      }
    }
  } else if (topoMode === 'polycentric') {
    // Polycentric Neighborhood / Tribal Clusters
    const numNodes = config.scale === 'town' ? 4 : 6;
    const nodeCenters: Point2D[] = [];
    for (let i = 0; i < numNodes; i++) {
      const a = (i / numNodes) * Math.PI * 2 + rng() * 0.25;
      const rad = cityRadius * 0.56;
      const nc = {
        x: cityCenter.x + Math.cos(a) * rad,
        y: cityCenter.y + Math.sin(a) * rad * 0.86,
      };
      if (!isInWater(nc, 18)) nodeCenters.push(nc);
      else nodeCenters.push({ x: cityCenter.x + Math.cos(a) * (rad * 0.48), y: cityCenter.y + Math.sin(a) * (rad * 0.48) });
    }

    for (let i = 0; i < nodeCenters.length; i++) {
      const next = nodeCenters[(i + 1) % nodeCenters.length];
      streets.push({
        id: `comm_ring_${i}`,
        points: [nodeCenters[i], lerpPt(nodeCenters[i], next, 0.5), next],
        tier: 'arterial',
      });
      streets.push({
        id: `comm_spoke_${i}`,
        points: [cityCenter, nodeCenters[i]],
        tier: 'local',
      });
    }

    let bIdx = 0;
    nodeCenters.forEach((nc, nIdx) => {
      const subRings = 2;
      const sectors = 6;
      for (let r = 0; r < subRings; r++) {
        const rIn = r === 0 ? 18 : 54;
        const rOut = r === 0 ? 52 : 94;
        for (let s = 0; s < sectors; s++) {
          const a1 = (s / sectors) * Math.PI * 2 + nIdx * 0.3;
          const a2 = ((s + 1) / sectors) * Math.PI * 2 + nIdx * 0.3;
          const poly = [
            deflectFromGrove({ x: nc.x + Math.cos(a1) * rIn, y: nc.y + Math.sin(a1) * rIn }),
            deflectFromGrove({ x: nc.x + Math.cos(a1) * rOut, y: nc.y + Math.sin(a1) * rOut }),
            deflectFromGrove({ x: nc.x + Math.cos(a2) * rOut, y: nc.y + Math.sin(a2) * rOut }),
            deflectFromGrove({ x: nc.x + Math.cos(a2) * rIn, y: nc.y + Math.sin(a2) * rIn }),
          ];
          const ctr = polygonCentroid(poly);
          const zone: BlockZone =
            r === 0 && s % 2 === 0
              ? 'commons'
              : r === 1 && s % 3 === 0
              ? 'garden'
              : assignZone(ctr, dist(ctr, cityCenter) / cityRadius, nIdx + s);
          const blk = populateBlock(
            `blk_${bIdx++}`,
            poly,
            zone === ('civic' as BlockZone) ? 'commons' : zone,
            `dist_${nIdx}`
          );
          if (blk) blocks.push(blk);
        }
      }
    });
  } else {
    // Organic / Cellular Street Web
    const isMercantile = topoMode === 'organic';
    const cellSize = isMercantile ? 44 : 40;
    const cols = Math.floor((cityRadius * 2.15) / cellSize);
    const rows = Math.floor((cityRadius * 1.9) / cellSize);

    const pts: Point2D[][] = [];
    for (let r = 0; r <= rows; r++) {
      const row: Point2D[] = [];
      for (let c = 0; c <= cols; c++) {
        const jitter = isMercantile ? 12 : 16;
        const px = cityCenter.x + (c - cols / 2) * cellSize + (rng() - 0.5) * jitter;
        const py = cityCenter.y + (r - rows / 2) * cellSize + (rng() - 0.5) * jitter;
        row.push(deflectFromGrove({ x: px, y: py }));
      }
      pts.push(row);
    }

    // Winding trade arteries or labyrinth alleys
    for (let r = 0; r <= rows; r++) {
      const isMain = isMercantile && (r === Math.floor(rows / 2) || r === Math.floor(rows / 3));
      streets.push({
        id: `org_h_${r}`,
        points: pts[r],
        tier: isMain ? 'arterial' : isMercantile ? 'local' : 'alley',
      });
    }
    for (let c = 0; c <= cols; c++) {
      const isMain = isMercantile && c === Math.floor(cols / 2);
      streets.push({
        id: `org_v_${c}`,
        points: pts.map((rw) => rw[c]),
        tier: isMain ? 'arterial' : 'alley',
      });
    }

    let bIdx = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        // Anarchic leaves organic pocket squares empty
        if (!isMercantile && rng() > 0.84) continue;
        const poly = [pts[r][c], pts[r][c + 1], pts[r + 1][c + 1], pts[r + 1][c]];
        const ctr = polygonCentroid(poly);
        const d = dist(ctr, cityCenter);
        const noiseR = cityRadius * (0.88 + Math.sin(Math.atan2(ctr.y - cityCenter.y, ctr.x - cityCenter.x) * 3) * 0.14);
        if (d > noiseR) continue;
        const zone = assignZone(ctr, d / cityRadius, r * 3 + c);
        const safeZone: BlockZone =
          zone === ('civic' as BlockZone) ? (isMercantile ? 'merchant' : 'commons') : zone;
        const blk = populateBlock(`blk_${bIdx++}`, poly, safeZone, `dist_${(r + c) % 5}`);
        if (blk) blocks.push(blk);
      }
    }
  }

  // 3. RELIGION SPATIAL MUTATIONS & SACRED GEOMETRY
  if (config.religion === 'solar') {
    // Cut straight East-West Sacred Solar Boulevard
    const leftPt = { x: 40, y: cityCenter.y };
    const rightPt = { x: MAP_W - 40, y: cityCenter.y };
    streets.push({
      id: 'solar_sacred_axis',
      points: [leftPt, cityCenter, rightPt],
      tier: 'sacred_way',
      name: 'Солнечный проспект Света',
    });
    sacredAxes.push({
      from: leftPt,
      to: rightPt,
      label: 'Сакральная ось Восток–Запад',
    });
    // Clear inner solar plaza blocks slightly & elevate central landmark
    for (let i = blocks.length - 1; i >= 0; i--) {
      if (dist(blocks[i].center, cityCenter) < 34) {
        blocks.splice(i, 1);
      }
    }
    landmarks.push({
      id: 'lm_solar_cathedral',
      name: 'Собор Неугасимого Света',
      category: 'religion',
      iconType: 'temple_sun',
      pos: cityCenter,
      radius: 22,
      description: 'Центральная круглая ротонда, ориентированная строго по линии равноденствия.',
      reason: 'Солярный монотеизм требует расчищенной площади и прямой оси Восток–Запад.',
    });
  } else if (config.religion === 'pantheon') {
    // 4-5 Distributed Temples linked by Via Sacra
    const templeSpots: Point2D[] = [
      { x: hill1.x > 160 && hill1.x < 820 ? hill1.x : cityCenter.x - 105, y: hill1.y > 140 ? hill1.y : cityCenter.y - 95 },
      { x: cityCenter.x + 85, y: cityCenter.y - 65 },
      { x: cityCenter.x + 15, y: cityCenter.y + 85 },
      { x: cityCenter.x - 95, y: cityCenter.y + 60 },
    ].map((pt) => (isInWater(pt, 16) ? { x: cityCenter.x + (pt.x - cityCenter.x) * 0.5, y: cityCenter.y + (pt.y - cityCenter.y) * 0.5 } : pt));

    streets.push({
      id: 'via_sacra',
      points: [...templeSpots, templeSpots[0]],
      tier: 'sacred_way',
      name: 'Священный путь процессий',
    });
    const godNames = [
      'Храм Небесного Грома',
      'Святилище Приливов',
      'Алтарь Очага и Жатвы',
      'Пантеон Зари',
    ];
    templeSpots.forEach((pos, idx) => {
      landmarks.push({
        id: `lm_pantheon_${idx}`,
        name: godNames[idx],
        category: 'religion',
        iconType: 'temple_poly',
        pos,
        radius: 15,
        description: 'Храмовый двор одного из покровителей города на возвышении или перекрёстке.',
        reason: 'Политеизм распределяет святыни по разным ландшафтам, связывая их единым шествием.',
      });
    });
  } else if (config.religion === 'mystic') {
    // Spiral Cloister Path at core
    const spiralPts: Point2D[] = [];
    for (let i = 0; i <= 26; i++) {
      const a = i * 0.48;
      const r = 10 + i * 3.4;
      spiralPts.push({
        x: cityCenter.x + Math.cos(a) * r,
        y: cityCenter.y + Math.sin(a) * r,
      });
    }
    streets.push({
      id: 'mystic_spiral',
      points: spiralPts,
      tier: 'sacred_way',
      name: 'Спираль Обителей',
    });
    landmarks.push({
      id: 'lm_mystic_cloister',
      name: 'Внутренняя Обитель Тишины',
      category: 'religion',
      iconType: 'cloister',
      pos: cityCenter,
      radius: 20,
      description: 'Замкнутый лабиринт дворов, зеркальных бассейнов и келий созерцания.',
      reason: 'Синкретический мистицизм скрывает святыню внутри многослойных спиральных кварталов.',
    });
  } else if (config.religion === 'animist') {
    landmarks.push({
      id: 'lm_animist_grove',
      name: 'Заповедная Роща Первопредков',
      category: 'religion',
      iconType: 'sacred_grove',
      pos: sacredGroveCenter,
      radius: 24,
      description: 'Нетронутый древний лес и мегалитический круг, который огибают все улицы.',
      reason: 'Анимизм запрещает застраивать священную землю — город подстраивается под природу.',
    });
    // Outer standing stones
    for (let m = 0; m < 3; m++) {
      const a = (m / 3) * Math.PI * 2 + 0.6;
      const mp = {
        x: cityCenter.x + Math.cos(a) * (cityRadius + 38),
        y: cityCenter.y + Math.sin(a) * (cityRadius + 38),
      };
      if (!isInWater(mp, 16)) {
        landmarks.push({
          id: `lm_megalith_${m}`,
          name: `Межевой курган №${m + 1}`,
          category: 'religion',
          iconType: 'sacred_grove',
          pos: mp,
          radius: 11,
          description: 'Пограничный камень духов земли на подступах к городу.',
          reason: 'Анимистические традиции закрепляют границы поселения древними курганами.',
        });
      }
    }
  } else if (config.religion === 'rationalist') {
    // Astronomical meridian + Observatory + Grand Archive
    sacredAxes.push({
      from: { x: cityCenter.x, y: 45 },
      to: { x: cityCenter.x, y: MAP_H - 45 },
      label: 'Астрономический меридиан',
    });
    sacredAxes.push({
      from: { x: cityCenter.x - 280, y: cityCenter.y - 160 },
      to: { x: cityCenter.x + 280, y: cityCenter.y + 160 },
      label: 'Визирный луч солнцестояния',
    });
    landmarks.push({
      id: 'lm_observatory',
      name: 'Большая Обсерватория',
      category: 'religion',
      iconType: 'observatory',
      pos: cityCenter,
      radius: 20,
      description: 'Купол небесной механики и башня отсчёта городского времени.',
      reason: 'Гражданский атеизм заменяет храмы научными и просветительскими доминантами.',
    });
    landmarks.push({
      id: 'lm_archive',
      name: 'Великий Гражданский Архив',
      category: 'civic',
      iconType: 'amphitheater',
      pos: { x: cityCenter.x + 76, y: cityCenter.y + 48 },
      radius: 14,
      description: 'Хранилище хроник, законов и чертежей открытого общества.',
      reason: 'Рационалистический уклад возводит память и знание в ранг главной городской ценности.',
    });
  } else if (config.religion === 'ascetic') {
    const abbeySpots = [
      cityCenter,
      { x: cityCenter.x - 98, y: cityCenter.y - 68 },
      { x: cityCenter.x + 102, y: cityCenter.y + 62 },
    ];
      abbeySpots.forEach((pos, idx) => {
      if (!isInWater(pos, 16)) {
        landmarks.push({
          id: `lm_abbey_${idx}`,
          name: idx === 0 ? 'Цитадель-Аббатство Ордена' : `Покаянная обитель №${idx}`,
          category: 'religion',
          iconType: 'fortress_abbey',
          pos,
          radius: idx === 0 ? 21 : 14,
          description: 'Суровое каменное укрепление, совмещающее функции монастыря и казармы.',
          reason: 'Эсхатологический орден подчиняет городскую ткань аскетичной дисциплине.',
        });
      }
    });
  } else if (config.religion === 'dragon_cult') {
    landmarks.push({
      id: 'lm_dragon_spire',
      name: 'Гнездовье и Алтарь Драконьего Пламени',
      category: 'religion',
      iconType: 'temple_sun',
      pos: cityCenter,
      radius: 22,
      description: 'Высокая ярусная башня с открытой жаровней и посадочной площадкой для ящеров.',
      reason: 'Драконий Завет требует открытого неба и возвышения в центре поселения.',
    });
  } else if (config.religion === 'void_heresy') {
    for (let i = blocks.length - 1; i >= 0; i--) {
      if (dist(blocks[i].center, cityCenter) < 42) blocks.splice(i, 1);
    }
    landmarks.push({
      id: 'lm_void_maw',
      name: 'Разлом Безмолвной Бездны',
      category: 'religion',
      iconType: 'cloister',
      pos: cityCenter,
      radius: 22,
      description: 'Огороженный обсидиановыми монолитами провал тишины в сердце города.',
      reason: 'Ересь Бездны оставляет центр пустым, поклоняясь небытию.',
    });
  } else if (config.religion === 'forge_faith') {
    landmarks.push({
      id: 'lm_great_forge',
      name: 'Собор Великой Кузни',
      category: 'religion',
      iconType: 'guildhall',
      pos: cityCenter,
      radius: 20,
      description: 'Гигантский храм-литейная, где звук молотов заменяет молитвы.',
      reason: 'Культ Кузни превращает промышленное созидание в главный ритуал.',
    });
  } else if (config.religion === 'celestial') {
    for (let ray = 0; ray < 4; ray++) {
      const a = (ray / 4) * Math.PI;
      sacredAxes.push({
        from: { x: cityCenter.x - Math.cos(a) * 280, y: cityCenter.y - Math.sin(a) * 280 },
        to: { x: cityCenter.x + Math.cos(a) * 280, y: cityCenter.y + Math.sin(a) * 280 },
        label: 'Луч созвездий',
      });
    }
    landmarks.push({
      id: 'lm_celestial_mirror',
      name: 'Храм Небесных Сфер',
      category: 'religion',
      iconType: 'observatory',
      pos: cityCenter,
      radius: 19,
      description: 'Купол со звёздным планетарием и зеркальными бассейнами.',
      reason: 'Гармония Сфер выстраивает восемь звёздных лучей от центра.',
    });
  } else if (config.religion === 'blood_covenant') {
    landmarks.push({
      id: 'lm_blood_ziggurat',
      name: 'Багровый Зиккурат Клятв',
      category: 'religion',
      iconType: 'fortress_abbey',
      pos: cityCenter,
      radius: 21,
      description: 'Ступенчатая пирамида с каналом омовения и ареной испытаний.',
      reason: 'Обет Крови требует монументального алтаря жертвенной доблести.',
    });
  } else if (config.religion === 'mechanist_faith') {
    landmarks.push({
      id: 'lm_clockwork_cathedral',
      name: 'Собор Вечного Маховика',
      category: 'religion',
      iconType: 'spire',
      pos: cityCenter,
      radius: 20,
      description: 'Огромный часовой механизм, задающий ритм работы и молитв всему полису.',
      reason: 'Технотеизм почитает божественную точность шестерён и пара.',
    });
  } else if (config.religion === 'sea_depths') {
    const seaAnchor =
      config.terrain === 'coastal_bay'
        ? { x: 615, y: 385 }
        : { x: cityCenter.x + 28, y: cityCenter.y + 34 };
    landmarks.push({
      id: 'lm_sea_sanctum',
      name: 'Капище Приливов и Левиафана',
      category: 'religion',
      iconType: 'harbor',
      pos: seaAnchor,
      radius: 19,
      description: 'Кораллово-базальтовое святилище у воды с приливным омутом и маяком пророчеств.',
      reason: 'Культ Глубин обращает сакральную ось к морским пучинам.',
    });
  } else if (config.religion === 'star_ancestors') {
    landmarks.push({
      id: 'lm_star_memorial',
      name: 'Пантеон Вознесённых Героев',
      category: 'religion',
      iconType: 'temple_poly',
      pos: cityCenter,
      radius: 19,
      description: 'Открытый мемориальный круг каменных стел под ночным небом в честь первопредков.',
      reason: 'Вера Звёздных Предков возводит память о героях в центр городской жизни.',
    });
  } else if (config.religion === 'harmony_dualism') {
    sacredAxes.push({
      from: { x: cityCenter.x - 180, y: cityCenter.y },
      to: { x: cityCenter.x + 180, y: cityCenter.y },
      label: 'Ось Равновесия Весов',
    });
    landmarks.push({
      id: 'lm_dual_light',
      name: 'Храм Дневной Чаши',
      category: 'religion',
      iconType: 'temple_sun',
      pos: { x: cityCenter.x - 58, y: cityCenter.y },
      radius: 16,
      description: 'Беломраморная палата созидания и закона.',
      reason: 'Дуализм требует уравновесить светлый и теневой полюсы города.',
    });
    landmarks.push({
      id: 'lm_dual_shadow',
      name: 'Храм Вечерней Чаши',
      category: 'religion',
      iconType: 'cloister',
      pos: { x: cityCenter.x + 58, y: cityCenter.y },
      radius: 16,
      description: 'Базальтовый чертог покоя, созерцания и памяти.',
      reason: 'Парная святыня удерживает равновесие Весов на карте.',
    });
  } else if (config.religion === 'dream_cult') {
    landmarks.push({
      id: 'lm_dream_sanctum',
      name: 'Онейромантический Грот Видений',
      category: 'religion',
      iconType: 'cloister',
      pos: cityCenter,
      radius: 18,
      description: 'Тихая обитель курильниц, зеркальных бассейнов и сонных галерей.',
      reason: 'Культ Снов скрывает святилище в лабиринте умиротворённых дворов.',
    });
  } else if (config.religion === 'bio_bloom') {
    landmarks.push({
      id: 'lm_spore_cathedral',
      name: 'Живой Собор Вечного Цветения',
      category: 'religion',
      iconType: 'sacred_grove',
      pos: cityCenter,
      radius: 21,
      description: 'Сплетённый из цветущих корней и светящегося мицелия купол жизни.',
      reason: 'Вечное Цветение преображает центр поселения в живую экосистему.',
    });
  } else if (config.religion === 'luck_pantheon') {
    landmarks.push({
      id: 'lm_fortune_rotunda',
      name: 'Ротонда Колеса Судьбы',
      category: 'religion',
      iconType: 'market',
      pos: cityCenter,
      radius: 18,
      description: 'Круглый храм жребия, весов и счастливых перекрёстков посреди ярмарки.',
      reason: 'Путь Удачи ставит алтарь прямо в гуще торговых и дорожных встреч.',
    });
  }

  // 4. IDEOLOGY & POLITY LANDMARKS
  if (isTribe) {
    landmarks.push({
      id: 'lm_tribe_totem',
      name: 'Великий Тотем и Костёр Племени',
      category: 'ideology',
      iconType: 'totem',
      pos: cityCenter,
      radius: 18,
      description: 'Священный столб предков, вокруг которого сходятся шатры и советы воинов.',
      reason: 'Племенной уклад собирает кланы в круг под открытым небом.',
    });
  } else if (isVillage) {
    landmarks.push({
      id: 'lm_village_mill',
      name: 'Общинная Мельница и Старостат',
      category: 'civic',
      iconType: 'commune_hall',
      pos: { x: cityCenter.x + 28, y: cityCenter.y - 24 },
      radius: 14,
      description: 'Водяная или ветряная мельница, амбар и изба сельского схода.',
      reason: 'Вольное село не имеет цитадели и держится вокруг общего хозяйства.',
    });
  } else if (config.ideology === 'imperial' || config.ideology === 'stratocracy') {
    landmarks.push({
      id: 'lm_imperial_palace',
      name: config.ideology === 'stratocracy' ? 'Преториум и Военный Плац' : 'Императорская Цитадель',
      category: 'ideology',
      iconType: 'palace',
      pos:
        config.religion === 'solar'
          ? { x: cityCenter.x, y: cityCenter.y - 42 }
          : cityCenter,
      radius: 20,
      description: 'Укреплённый центр верховной власти, от которого расходятся парадные проспекты.',
      reason: 'Автократия и стратократия требуют единого командного ядра.',
    });
  } else if (config.ideology === 'technocratic' || config.ideology === 'magocracy') {
    landmarks.push({
      id: 'lm_tech_spire',
      name: config.ideology === 'magocracy' ? 'Башня Высокой Коллегии Магов' : 'Координационный Узел и Шпиль',
      category: 'ideology',
      iconType: 'spire',
      pos: { x: cityCenter.x - 58, y: cityCenter.y - 42 },
      radius: 17,
      description: 'Высотный узел управления инфраструктурой или арканными потоками полиса.',
      reason: `${ideologyMeta.shortName} концентрирует власть в руках учёных или архимагов.`,
    });
  } else if (config.ideology === 'mercantile' || config.ideology === 'plutocracy') {
    const portPos =
      config.terrain === 'coastal_bay'
        ? { x: 638, y: 392 }
        : { x: cityCenter.x + 54, y: cityCenter.y + 42 };
    landmarks.push({
      id: 'lm_grand_bazaar',
      name: config.ideology === 'plutocracy' ? 'Золотая Палата Домов' : 'Большая Биржа и Торговые Ряды',
      category: 'ideology',
      iconType: 'market',
      pos: { x: cityCenter.x - 42, y: cityCenter.y + 28 },
      radius: 16,
      description: 'Шумный узел менял, складов и торговых семей.',
      reason: 'Купеческая власть отдаёт лучшие площади под банки и биржи.',
    });
    landmarks.push({
      id: 'lm_harbor',
      name: 'Главные Причалы и Верфь',
      category: 'civic',
      iconType: 'harbor',
      pos: portPos,
      radius: 15,
      description: 'Каменные пирсы, краны и таможенные пакгаузы.',
      reason: 'Водная логистика питает торговый полис.',
    });
  } else if (config.ideology === 'communal') {
    for (let c = 0; c < 3; c++) {
      const a = (c / 3) * Math.PI * 2 + 0.4;
      const pos = {
        x: cityCenter.x + Math.cos(a) * (cityRadius * 0.54),
        y: cityCenter.y + Math.sin(a) * (cityRadius * 0.48),
      };
      if (!isInWater(pos, 16)) {
        landmarks.push({
          id: `lm_commune_${c}`,
          name: `Дом Общины №${c + 1}`,
          category: 'ideology',
          iconType: 'commune_hall',
          pos,
          radius: 14,
          description: 'Равноправный районный совет с общими мастерскими и трапезной.',
          reason: 'Коммунализм исключает единый дворец, распределяя общественные центры по районам.',
        });
      }
    }
  } else if (config.ideology === 'feudal') {
    landmarks.push({
      id: 'lm_feudal_keep',
      name: 'Княжеский Детинец',
      category: 'ideology',
      iconType: 'palace',
      pos: { x: cityCenter.x - 28, y: cityCenter.y - 34 },
      radius: 18,
      description: 'Каменный донжон и внутренний двор сеньора, окружённый отдельной стеной.',
      reason: 'Феодальная иерархия физически отделяет резиденцию правителя от посада.',
    });
  } else if (config.ideology === 'guild_republic') {
    landmarks.push({
      id: 'lm_guild_hall_rep',
      name: 'Большая Ратуша Выборных Цехов',
      category: 'ideology',
      iconType: 'guildhall',
      pos: { x: cityCenter.x + 36, y: cityCenter.y - 32 },
      radius: 17,
      description: 'Беломраморная палата, где старшины ремёсел и торговцев утверждают хартию.',
      reason: 'Цеховая республика заменяет тронный дворец коллегией мастеров.',
    });
  } else if (config.ideology === 'chronocracy') {
    landmarks.push({
      id: 'lm_chrono_tower',
      name: 'Великий Маятник и Часы Эона',
      category: 'ideology',
      iconType: 'observatory',
      pos: { x: cityCenter.x - 40, y: cityCenter.y - 38 },
      radius: 18,
      description: 'Монументальная астрономическая башня-хронометр в центре двенадцати лучей.',
      reason: 'Хронократия подчиняет жизнь города строгому расчёту циклов времени.',
    });
  } else if (config.ideology === 'ecocracy') {
    landmarks.push({
      id: 'lm_druid_circle',
      name: 'Совет Старейших Друидов',
      category: 'ideology',
      iconType: 'sacred_grove',
      pos: { x: cityCenter.x - 42, y: cityCenter.y + 34 },
      radius: 17,
      description: 'Живая колоннада из сросшихся деревьев, заменяющая министерства и казармы.',
      reason: 'Биократия делает живую природу равноправным субъектом городской власти.',
    });
  } else if (config.ideology === 'hive_collectivism') {
    landmarks.push({
      id: 'lm_hive_core',
      name: 'Соборное Ядро Улья',
      category: 'ideology',
      iconType: 'spire',
      pos: { x: cityCenter.x + 28, y: cityCenter.y + 28 },
      radius: 17,
      description: 'Шестигранный центр координации труда и распределения запасов без частных вилл.',
      reason: 'Ульевой коллективизм выстраивает кварталы симметричными сотами вокруг общего ядра.',
    });
  } else if (config.ideology === 'shadow_syndicate') {
    landmarks.push({
      id: 'lm_shadow_exchange',
      name: 'Негласная Ложа Теневых Домов',
      category: 'ideology',
      iconType: 'caravanserai',
      pos: { x: cityCenter.x - 52, y: cityCenter.y + 44 },
      radius: 15,
      description: 'Невзрачный снаружи, но огромный внутри узел тайных аукционов и подземных сделок.',
      reason: 'Теневой синдикат правит через сеть подпольных кварталов и скрытых переходов.',
    });
  } else if (config.ideology === 'nomadic_horde') {
    landmarks.push({
      id: 'lm_khan_pavilion',
      name: 'Ханская Ставка и Конное Торжище',
      category: 'ideology',
      iconType: 'totem',
      pos: { x: cityCenter.x, y: cityCenter.y - 34 },
      radius: 18,
      description: 'Просторный круг шатров, знамён и выгонов для сотен скакунов.',
      reason: 'Кочевой улус оставляет в сердце поселения пространство для манёвра и сборов.',
    });
  }

  // 4B. SCIENCE & ACADEMIES (if permitted AND not suppressed into underground by dogma)
  const science = computeScienceProfile(config);
  if (science.allowed && !causality.suppressPublicAcademy) {
    const sciPos = { x: cityCenter.x + 74, y: cityCenter.y - 68 };
    if (!isInWater(sciPos, 16)) {
      landmarks.push({
        id: 'lm_science_academy',
        name: science.institutionName,
        category: 'science',
        iconType: 'academy',
        pos: sciPos,
        radius: 16,
        description: `${science.levelLabel} (грамотность ${science.literacyPercent}%). Направление: ${science.primaryField}.`,
        reason: science.discoveryNote,
      });
    }
  } else if (science.allowed && causality.suppressPublicAcademy) {
    const hiddenPos = { x: cityCenter.x - 86, y: cityCenter.y + 72 };
    if (!isInWater(hiddenPos, 14)) {
      landmarks.push({
        id: 'lm_hidden_academy',
        name: 'Тайный Подземный Скрипторий',
        category: 'causal',
        iconType: 'academy',
        pos: hiddenPos,
        radius: 14,
        description: 'Учёные скрылись в катакомбах от религиозного догматизма и тайно продолжают исследования.',
        reason: 'Причинно-следственный конфликт: догматизм закрыл открытые школы, загнав науку под землю.',
      });
    }
  }

  // 5. TRADITION LANDMARKS & SPECIAL LAYERS
  if (hasTrad('aqueducts')) {
    const aqStart = { x: hill1.x, y: hill1.y };
    const aqEnd = { x: cityCenter.x - 20, y: cityCenter.y - 20 };
    streets.push({
      id: 'trad_aqueduct',
      points: [aqStart, lerpPt(aqStart, aqEnd, 0.5), aqEnd],
      tier: 'aqueduct',
      name: 'Большой Каменный Акведук',
    });
    landmarks.push({
      id: 'lm_bathhouse',
      name: 'Городские Термы и Резервуар',
      category: 'tradition',
      iconType: 'bathhouse',
      pos: { x: cityCenter.x - 68, y: cityCenter.y + 58 },
      radius: 14,
      description: 'Купольные купальни и распределительный водный резервуар.',
      reason: 'Культ воды и терм прокладывает акведуки и превращает бани в центры общения.',
    });
  }

  if (hasTrad('guilds')) {
    const gSpots = [
      { x: cityCenter.x + 88, y: cityCenter.y - 25, n: 'Гильдия Кузнецов' },
      { x: cityCenter.x - 75, y: cityCenter.y - 72, n: 'Суконная Гильдия' },
    ];
    gSpots.forEach((gs, i) => {
      if (!isInWater(gs, 16)) {
        landmarks.push({
          id: `lm_guild_${i}`,
          name: gs.n,
          category: 'tradition',
          iconType: 'guildhall',
          pos: { x: gs.x, y: gs.y },
          radius: 13,
          description: 'Цеховой дом с контролем качества, складом и судом мастеров.',
          reason: 'Цеховое право закрепляет целые кварталы за профильными ремёслами.',
        });
      }
    });
  }

  if (hasTrad('assembly')) {
    const aSpots = [
      { x: cityCenter.x + 56, y: cityCenter.y + 92 },
      { x: cityCenter.x - 95, y: cityCenter.y + 15 },
    ];
    aSpots.forEach((as, i) => {
      if (!isInWater(as, 16)) {
        landmarks.push({
          id: `lm_assembly_${i}`,
          name: `Площадь Вече №${i + 1}`,
          category: 'tradition',
          iconType: 'amphitheater',
          pos: as,
          radius: 14,
          description: 'Ступенчатый каменный амфитеатр для открытых народных голосований.',
          reason: 'Вечевая демократия требует открытых форумов в пешей доступности для всех граждан.',
        });
      }
    });
  }

  if (hasTrad('arenas')) {
    const arPos = { x: cityCenter.x + 98, y: cityCenter.y + 52 };
    if (!isInWater(arPos, 16)) {
      landmarks.push({
        id: 'lm_arena',
        name: 'Большой Колизей Испытаний',
        category: 'tradition',
        iconType: 'amphitheater',
        pos: arPos,
        radius: 17,
        description: 'Овальное ристалище для турниров воинов и состязаний магов стихий.',
        reason: 'Традиция арен превращает состязания чести в центральное зрелище полиса.',
      });
    }
  }

  if (hasTrad('sky_docks')) {
    const sdPos = { x: cityCenter.x - 108, y: cityCenter.y - 84 };
    if (!isInWater(sdPos, 14)) {
      landmarks.push({
        id: 'lm_sky_dock',
        name: 'Небесные Причалы и Мачта Ветров',
        category: 'tradition',
        iconType: 'spire',
        pos: sdPos,
        radius: 15,
        description: 'Высокая причальная башня для дирижаблей, ветропланов и крылатых гонцов.',
        reason: 'Традиция воздушных доков связывает полис с небесными торговыми путями.',
      });
    }
  }

  if (hasTrad('caravans') && !causality.suppressCaravans) {
    const cPos = { x: cityCenter.x - cityRadius * 0.92, y: cityCenter.y + 22 };
    if (!isInWater(cPos, 18)) {
      landmarks.push({
        id: 'lm_caravanserai',
        name: 'Большой Внешний Караван-сарай',
        category: 'tradition',
        iconType: 'caravanserai',
        pos: cPos,
        radius: 17,
        description: 'Обширный двор для вьючных животных, купцов и сезонной ярмарки.',
        reason: 'Караванная торговля выносится к главным воротам за пределы тесных улиц.',
      });
    }
  }

  if (hasTrad('clocktowers')) {
    const ctPos = { x: cityCenter.x + 48, y: cityCenter.y - 98 };
    if (!isInWater(ctPos, 14)) {
      landmarks.push({
        id: 'lm_clocktower',
        name: 'Семафорная и Часовая Башня',
        category: 'tradition',
        iconType: 'spire',
        pos: ctPos,
        radius: 13,
        description: 'Высокая башня с оптическим семафором и курантами точного времени.',
        reason: 'Традиция семафоров ускоряет связь между округами и укрепляет научный уклад.',
      });
    }
  }

  if (hasTrad('alchemy_gardens')) {
    const agPos = { x: cityCenter.x - 84, y: cityCenter.y + 92 };
    if (!isInWater(agPos, 14)) {
      landmarks.push({
        id: 'lm_alchemy_garden',
        name: 'Аптекарские Сады и Оранжереи',
        category: 'tradition',
        iconType: 'sacred_grove',
        pos: agPos,
        radius: 14,
        description: 'Стеклянные теплицы лечебных трав и алхимических очистителей воздуха.',
        reason: 'Аптекарские сады подавляют эпидемии и питают городские лечебницы.',
      });
    }
  }

  if (hasTrad('harbor_chains')) {
    const hcPos =
      config.terrain === 'coastal_bay'
        ? { x: 642, y: 346 }
        : { x: cityCenter.x + cityRadius * 0.72, y: cityCenter.y + 52 };
    landmarks.push({
      id: 'lm_harbor_chain',
      name: 'Маяк и Башня Цепной Гавани',
      category: 'tradition',
      iconType: 'harbor',
      pos: hcPos,
      radius: 15,
      description: 'Береговая цитадель с подъёмной железной цепью, запирающей бухту на ночь.',
      reason: 'Традиция цепных гаваней делает порт неприступным и притягивает морские пути.',
    });
  }

  if (hasTrad('oracle_wells')) {
    const owPos = { x: cityCenter.x + 28, y: cityCenter.y + 72 };
    if (!isInWater(owPos, 12)) {
      landmarks.push({
        id: 'lm_oracle_well',
        name: 'Зеркальный Колодец Прорицаний',
        category: 'tradition',
        iconType: 'cloister',
        pos: owPos,
        radius: 13,
        description: 'Глубокий подземный ключ с гладкой поверхностью для гаданий жрецов.',
        reason: 'Колодцы тайн стягивают паломников и смягчают магические всплески.',
      });
    }
  }

  if (hasTrad('portal_arches')) {
    const paPos = { x: cityCenter.x + 88, y: cityCenter.y - 12 };
    if (!isInWater(paPos, 14)) {
      landmarks.push({
        id: 'lm_portal_arch',
        name: 'Портальная Арка Малых Путей',
        category: 'tradition',
        iconType: 'observatory',
        pos: paPos,
        radius: 16,
        description: 'Рунический свод мгновенных переходов, пробивающий изоляцию океанов.',
        reason: 'Портальные арки связывают город с далёкими материками вопреки морской блокаде.',
      });
    }
  }

  if (hasTrad('terrace_farms')) {
    const tfPos = { x: cityCenter.x - cityRadius * 0.78, y: cityCenter.y - 68 };
    if (!isInWater(tfPos, 16)) {
      landmarks.push({
        id: 'lm_terrace_granary',
        name: 'Ирригационные Террасы и Житница',
        category: 'tradition',
        iconType: 'commune_hall',
        pos: tfPos,
        radius: 14,
        description: 'Ступенчатые склоны и каменные амбары продовольственного запаса.',
        reason: 'Традиция горных террас страхует город от осады и голода.',
      });
    }
  }

  const undergroundPaths: Point2D[][] = [];
  if (hasTrad('catacombs') || causality.forceCatacombs) {
    const quarryPos = { x: hill2.x, y: hill2.y };
    const isRebelDriven = causality.forceCatacombs && causality.rebellionIndex >= 52;
    landmarks.push({
      id: 'lm_quarry',
      name: isRebelDriven
        ? 'Тайный Штаб Повстанцев и Ходы'
        : 'Глубокий Карьер и Спуск в Катакомбы',
      category: isRebelDriven ? 'causal' : 'tradition',
      iconType: 'mine',
      pos: quarryPos,
      radius: 15,
      description: isRebelDriven
        ? `Из-за высокой активности повстанцев (${causality.rebellionIndex}%) под городом прорыта разветвлённая сеть укрытий.`
        : 'Террасная выработка камня, переходящая в многокилометровые галереи.',
      reason: isRebelDriven
        ? 'Причинно-следственная связь: сопротивление власти породило подпольные катакомбы и склады.'
        : 'Традиция катакомб и рудников формирует второй, подземный ярус города.',
    });
    const nodes = [
      quarryPos,
      cityCenter,
      { x: cityCenter.x - 115, y: cityCenter.y + 85 },
      { x: cityCenter.x + 125, y: cityCenter.y - 95 },
      { x: cityCenter.x - 45, y: cityCenter.y - 135 },
    ];
    if (causality.extraUndergroundBranches >= 2) {
      nodes.push({ x: cityCenter.x + 92, y: cityCenter.y + 115 });
      nodes.push({ x: cityCenter.x - 140, y: cityCenter.y - 38 });
    }
    for (let i = 0; i < nodes.length - 1; i++) {
      undergroundPaths.push([nodes[i], nodes[i + 1]]);
    }
    undergroundPaths.push([nodes[1], nodes[3]]);
  }

  if (causality.forceQuarantineNecropolis) {
    const qPos = { x: cityCenter.x + cityRadius * 0.9, y: cityCenter.y - 78 };
    if (!isInWater(qPos, 16)) {
      landmarks.push({
        id: 'lm_quarantine',
        name: 'Загородный Карантин и Лазарет',
        category: 'causal',
        iconType: 'cloister',
        pos: qPos,
        radius: 14,
        description: `Вынесенный за стены изолятор из-за риска болезней (${causality.plagueRisk}%).`,
        reason: 'Причинно-следственная связь: скученность или ядовитая стихия потребовали карантинного пояса.',
      });
    }
  }

  // 6. FORTIFICATIONS & WALLS (Dependent on Polity + Era + Ideology + Traditions!)
  const walls: WallSegment[] = [];
  const hasWalls =
    !isVillage &&
    (hasTrad('bastions') ||
      hasTrad('runic_wards') ||
      config.ideology === 'imperial' ||
      config.ideology === 'feudal' ||
      config.ideology === 'stratocracy' ||
      config.ideology === 'hermetic' ||
      config.religion === 'ascetic' ||
      config.polityType === 'city_state' ||
      (isTribe && rng() > 0.4));

  if (hasWalls) {
    const isStarFort =
      hasTrad('bastions') ||
      config.eraId === 'arcane_renaissance' ||
      config.eraId === 'steam_clockwork' ||
      config.eraId === 'cosmic_mythic';
    const wallStyle: WallSegment['style'] = isTribe || config.eraId === 'tribal_dawn'
      ? 'palisade'
      : isStarFort
      ? 'star_fort'
      : 'medieval';
    const wallPoints: Point2D[] = [];
    const bastions: Point2D[] = [];
    const towers: Point2D[] = [];
    const gates: { pos: Point2D; angle: number; name: string }[] = [];

    const numCorners = wallStyle === 'star_fort' ? 8 : wallStyle === 'palisade' ? 16 : 12;
    const wallRadius = cityRadius * 1.07;

    for (let i = 0; i < numCorners; i++) {
      const a = (i / numCorners) * Math.PI * 2;
      const yScale = config.terrain === 'mountain_pass' ? 0.78 : 0.92;
      const rMod = wallStyle === 'star_fort' ? 1 : 0.95 + (rng() - 0.5) * 0.08;
      const vx = cityCenter.x + Math.cos(a) * wallRadius * rMod;
      const vy = cityCenter.y + Math.sin(a) * wallRadius * rMod * yScale;

      if (wallStyle === 'star_fort') {
        const tipR = wallRadius + 34;
        const flankA1 = a - 0.12;
        const flankA2 = a + 0.12;
        wallPoints.push({
          x: cityCenter.x + Math.cos(flankA1) * (wallRadius - 6),
          y: cityCenter.y + Math.sin(flankA1) * (wallRadius - 6) * yScale,
        });
        const tip = {
          x: cityCenter.x + Math.cos(a) * tipR,
          y: cityCenter.y + Math.sin(a) * tipR * yScale,
        };
        wallPoints.push(tip);
        bastions.push(tip);
        wallPoints.push({
          x: cityCenter.x + Math.cos(flankA2) * (wallRadius - 6),
          y: cityCenter.y + Math.sin(flankA2) * (wallRadius - 6) * yScale,
        });
      } else {
        const pt = { x: vx, y: vy };
        wallPoints.push(pt);
        if (wallStyle !== 'palisade') towers.push(pt);
      }

      if (i % (wallStyle === 'star_fort' ? 2 : 3) === 0 && !isInWater({ x: vx, y: vy }, 12)) {
        const gateNames = ['Восточные ворота', 'Южные ворота', 'Западные ворота', 'Северные ворота', 'Торговые ворота'];
        gates.push({
          pos: { x: vx, y: vy },
          angle: a,
          name: gateNames[gates.length % gateNames.length],
        });
      }
    }

    for(const gate of gates)gate.pos=nearestWallPoint(gate.pos,wallPoints).point;
    walls.push({
      points: wallPoints,
      bastions,
      towers,
      gates,
      style: wallStyle,
      hasMoat: wallStyle === 'star_fort',
    });

    if (wallStyle === 'star_fort') {
      waterBodies.push({
        id: 'fortress_moat',
        kind: 'moat',
        polyline: [...wallPoints, wallPoints[0]].map(p=>{const d=dist(p,cityCenter)||1;return lerpPt(cityCenter,p,1+13/d);}),
        width: 14,
      });
    }

    // Feudal inner keep wall!
    if (config.ideology === 'feudal') {
      const innerWallPts = buildRegularPolygon(cityCenter.x, cityCenter.y, cityRadius * 0.42, 8);
      walls.push({
        points: innerWallPts,
        bastions: [],
        towers: innerWallPts,
        gates: [{ pos: innerWallPts[0], angle: 0, name: 'Внутренние ворота' }],
        style: 'inner_keep',
        hasMoat: false,
      });
    }
  }

  // Ordinary streets stop before the defensive perimeter; only marked gate
  // approaches cross it. Keep the actual road geometry valid, including export.
  if(walls.length){
    streets.splice(0,streets.length,...constrainStreets(streets,walls));
    for(const [wi,wall] of walls.entries())for(const [gi,gate] of wall.gates.entries()){
      const dx=gate.pos.x-cityCenter.x,dy=gate.pos.y-cityCenter.y,len=Math.hypot(dx,dy)||1;
      const inner={x:gate.pos.x-dx/len*24,y:gate.pos.y-dy/len*24};
      const outer={x:gate.pos.x+dx/len*(wall.hasMoat?39:22),y:gate.pos.y+dy/len*(wall.hasMoat?39:22)};
      if(outer.x<0||outer.y<0||outer.x>MAP_W||outer.y>MAP_H||isInWater(outer,3))continue;
      const nearby=streets.filter(s=>!s.gateApproach&&s.tier!=='canal'&&s.tier!=='aqueduct').flatMap(s=>s.points)
        .filter(p=>dist(p,inner)<100).sort((a,b)=>dist(a,inner)-dist(b,inner)).slice(0,12);
      for(const p of nearby){
        const candidate:StreetSegment={id:`gate_connector_${wi}_${gi}`,points:[p,inner],tier:'local',linear:true};
        const clipped=constrainStreets([candidate],walls);
        if(clipped.length===1&&dist(clipped[0].points[0],p)<.1&&dist(clipped[0].points.at(-1)!,inner)<.1){streets.push(clipped[0]);break;}
      }
      streets.push({id:`gate_approach_${wi}_${gi}`,points:[inner,gate.pos,outer],tier:'arterial',name:gate.name,linear:true,gateApproach:true});
    }
  }

  // 7. COMPUTE BRIDGES WHERE STREETS CROSS RIVERS
  const bridges: { pos: Point2D; angle: number; width: number }[] = [];
  for(const wall of walls.filter(w=>w.hasMoat))for(const gate of wall.gates){
    const dx=gate.pos.x-cityCenter.x,dy=gate.pos.y-cityCenter.y,d=Math.hypot(dx,dy)||1;
    if(streets.some(s=>s.gateApproach&&s.points[1]===gate.pos))bridges.push({pos:{x:gate.pos.x+dx/d*13,y:gate.pos.y+dy/d*13},angle:Math.atan2(dy,dx),width:9});
  }
  if (mainRiverLine.length > 1) {
    for (const st of streets) {
      if (st.tier === 'alley' || st.tier === 'aqueduct') continue;
      for (let i = 0; i < st.points.length - 1; i++) {
        const a = st.points[i];
        const b = st.points[i + 1];
        const mid = lerpPt(a, b, 0.5);
        if (distToPolyline(mid, mainRiverLine) < mainRiverWidth * 0.48) {
          const dup = bridges.some((br) => dist(br.pos, mid) < 34);
          if (!dup) {
            bridges.push({
              pos: mid,
              angle: Math.atan2(b.y - a.y, b.x - a.x),
              width: st.tier === 'axial' || st.tier === 'sacred_way' ? 14 : 9,
            });
          }
        }
      }
    }
    if (causality.forceExtraBridges && bridges.length < 3 && mainRiverLine.length > 4) {
      const idx = Math.floor(mainRiverLine.length * 0.45);
      const pt = mainRiverLine[idx];
      const nextPt = mainRiverLine[Math.min(mainRiverLine.length - 1, idx + 1)];
      if (!bridges.some((br) => dist(br.pos, pt) < 28)) {
        bridges.push({
          pos: pt,
          angle: Math.atan2(nextPt.y - pt.y, nextPt.x - pt.x) + Math.PI / 2,
          width: 12,
        });
      }
    }
  }

  // 8. DISTRICTS SUMMARY
  const districtTemplates: { id: string; name: string; zone: BlockZone; desc: string }[] = [
    { id: 'dist_0', name: 'Срединный округ', zone: 'citadel', desc: 'Историческое и властное ядро города.' },
    { id: 'dist_1', name: 'Ремесленная слобода', zone: 'artisan', desc: 'Мастерские, лавки и дворы производителей.' },
    { id: 'dist_2', name: 'Торговый посад', zone: 'merchant', desc: 'Ряды купцов, склады и перекрёстки трактов.' },
    { id: 'dist_3', name: 'Верхний квартал', zone: 'noble', desc: 'Усадьбы и просторные жилые блоки.' },
    { id: 'dist_4', name: 'Окраинный округ', zone: 'residential', desc: 'Плотное жильё и садовые наделы у границ.' },
  ];

  districtTemplates.forEach((dt) => {
    const matching = blocks.filter((b) => b.districtId === dt.id);
    if (matching.length > 0) {
      const avg = polygonCentroid(matching.map((m) => m.center));
      districts.push({
        id: dt.id,
        name: dt.name,
        zone: dt.zone,
        center: avg,
        description: dt.desc,
        density: `${matching.length} кварталов`,
      });
    }
  });

  // 9. METRICS & CHRONICLE
  const basePop =
    isVillage
      ? 650
      : isTribe
      ? 1100
      : config.scale === 'town'
      ? 7200
      : config.scale === 'free_city'
      ? 42000
      : config.scale === 'capital'
      ? 185000
      : 540000;
  const densityMod =
    config.ideology === 'mercantile' || config.religion === 'ascetic'
      ? 1.18
      : config.ideology === 'communal' || config.ideology === 'tribal_council'
      ? 0.88
      : 1.0;
  const population = config.populationOverride ?? Math.round((basePop * densityMod + (rng() - 0.5) * basePop * 0.12) / 50) * 50;

  const greenBlocks = blocks.filter((b) => b.zone === 'garden' || b.zone === 'commons' || b.zone === 'farmland').length;
  const greenSharePercent = Math.min(
    76,
    Math.round(
      ((greenBlocks / Math.max(1, blocks.length)) * 100 +
        (hasTrad('gardens') ? 18 : 0) +
        (config.religion === 'animist' ? 14 : 0) +
        (config.ideology === 'communal' ? 12 : 0))
    )
  );

  const topologyLabelMap: Record<typeof topoMode, string> = {
    radial: 'Лучевая концентрическая',
    orthogonal: 'Ортогональная сетка',
    organic: isVillage ? 'Сельская вольная' : 'Торгово-органическая',
    polycentric: isTribe ? 'Племенные круги' : 'Полицентричная сеть',
    cellular: 'Ячеистая мозаика',
  };

  const fortLabel = isVillage
    ? 'Открытое село без стен'
    : walls.length === 0
    ? 'Открытое поселение'
    : walls[0].style === 'palisade'
    ? 'Деревянный частокол'
    : walls[0].style === 'star_fort'
    ? 'Звёздчатые бастионы и ров'
    : walls.length > 1
    ? 'Двухъярусная стена'
    : 'Каменная крепостная стена';

  const densityLabel = isVillage || isTribe
    ? 'Разреженная усадебная'
    : config.ideology === 'mercantile' || config.ideology === 'anarchic'
    ? 'Высокая плотность'
    : config.ideology === 'communal'
    ? 'Разреженно-парковая'
    : 'Регулярная застройка';

  // 8B. ELEMENTAL PATRON MANIFESTATION ON THE MAP
  const elem = getElemental(config.elementalId);
  const elemShapes: Point2D[][] = [];
  const elemRings: { center: Point2D; radius: number }[] = [];

  const elemPos = {
    x: cityCenter.x + (rng() > 0.5 ? 64 : -64),
    y: cityCenter.y + (rng() > 0.5 ? -56 : 56),
  };
  if (!isInWater(elemPos, 14)) {
    landmarks.push({
      id: 'lm_elemental_nexus',
      name: `Алтарь Стихии: ${elem.nameRu}`,
      category: 'religion',
      iconType:
        elem.visualStyle === 'crystal'
          ? 'spire'
          : elem.visualStyle === 'nature'
          ? 'sacred_grove'
          : elem.visualStyle === 'tech'
          ? 'observatory'
          : 'temple_sun',
      pos: elemPos,
      radius: 16,
      description: `${elem.epithet}. ${elem.urbanTrait}`,
      reason: `Покровительствующая стихия «${elem.nameRu}» формирует магический узел и влияет на архитектуру кварталов.`,
    });
  }

  if (elem.visualStyle === 'crystal') {
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + rng() * 0.4;
      const distR = 45 + rng() * (cityRadius * 0.65);
      const sx = cityCenter.x + Math.cos(a) * distR;
      const sy = cityCenter.y + Math.sin(a) * distR;
      elemShapes.push(buildRegularPolygon(sx, sy, 12 + rng() * 12, 6, a));
    }
  } else if (elem.visualStyle === 'flame' || elem.visualStyle === 'void') {
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + rng() * 0.5;
      const rift: Point2D[] = [];
      for (let s = 0; s <= 5; s++) {
        const r = 28 + s * (cityRadius * 0.16);
        const wobble = (rng() - 0.5) * 22;
        rift.push({
          x: cityCenter.x + Math.cos(a) * r - Math.sin(a) * wobble,
          y: cityCenter.y + Math.sin(a) * r + Math.cos(a) * wobble,
        });
      }
      elemShapes.push(rift);
    }
    if (elem.visualStyle === 'void') {
      elemRings.push({ center: cityCenter, radius: 42 });
      elemRings.push({ center: elemPos, radius: 26 });
    }
  } else if (elem.visualStyle === 'frost') {
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      elemShapes.push([
        cityCenter,
        {
          x: cityCenter.x + Math.cos(a) * (cityRadius * 0.85),
          y: cityCenter.y + Math.sin(a) * (cityRadius * 0.85),
        },
      ]);
    }
    elemRings.push({ center: cityCenter, radius: cityRadius * 0.52 });
  } else if (elem.visualStyle === 'tech' || elem.visualStyle === 'astral') {
    elemRings.push({ center: cityCenter, radius: cityRadius * 0.36 });
    elemRings.push({ center: cityCenter, radius: cityRadius * 0.72 });
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      elemShapes.push([
        {
          x: cityCenter.x + Math.cos(a) * (cityRadius * 0.36),
          y: cityCenter.y + Math.sin(a) * (cityRadius * 0.36),
        },
        {
          x: cityCenter.x + Math.cos(a) * (cityRadius * 0.72),
          y: cityCenter.y + Math.sin(a) * (cityRadius * 0.72),
        },
      ]);
    }
  } else if (elem.visualStyle === 'arcane') {
    const oct = buildRegularPolygon(cityCenter.x, cityCenter.y, cityRadius * 0.65, 8);
    elemShapes.push([...oct, oct[0]]);
    elemShapes.push([oct[0], oct[3], oct[6], oct[1], oct[4], oct[7], oct[2], oct[5], oct[0]]);
  } else {
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + 0.3;
      const gx = cityCenter.x + Math.cos(a) * (cityRadius * 0.62);
      const gy = cityCenter.y + Math.sin(a) * (cityRadius * 0.58);
      if (!isInWater({ x: gx, y: gy }, 14)) {
        forestPatches.push(buildRegularPolygon(gx, gy, 24 + rng() * 14, 9));
      }
    }
    elemRings.push({ center: cityCenter, radius: cityRadius * 0.98 });
  }

  // Reuse actual safe building footprints rather than painting new structures
  // on roads, rivers, sacred landmarks or defensive walls. Large storage estates
  // may represent multiple facilities at this city-map scale.
  if(storagePlan&&(storagePlan.granaries||storagePlan.warehouses)){
    const candidates=blocks.flatMap(block=>block.buildings.map(building=>({block,building})))
      .filter(({block,building})=>!building.isMonument&&!building.isSacred&&!['citadel','sacred','necropolis','garden','academy'].includes(block.zone)
        &&building.polygon.every(p=>insidePolygon(p,block.polygon)&&!isInWater(p,3)&&walls.every(w=>nearestWallPoint(p,w.points).distance>(w.hasMoat?15:5))))
      .sort((a,b)=>{const score=(v:typeof a)=>Number(['merchant','industrial','caravanserai','farmland','artisan'].includes(v.block.zone))*1000+polygonArea(v.building.polygon);return score(b)-score(a)||a.block.id.localeCompare(b.block.id);});
    const total=storagePlan.granaries+storagePlan.warehouses;
    const available=candidates.slice(0,total);
    if(available.length===1&&storagePlan.granaries&&storagePlan.warehouses){
      const b=available[0].building;b.storageKind='warehouse';b.storageUnits=total;b.storageGranaries=storagePlan.granaries;b.isRound=false;b.courtyard=undefined;b.heightTier=1;
    }else if(available.length){
      // Reserve one site per type when possible, then distribute remaining units.
      const slots=available.length,granarySlots=storagePlan.granaries===0?0:storagePlan.warehouses===0?slots:Math.min(slots-1,Math.max(1,Math.round(slots*storagePlan.granaries/total)));
      const allocate=(kind:'granary'|'warehouse',count:number,sites:typeof available)=>{
        sites.forEach(({building},i)=>{
          building.storageKind=kind;building.storageUnits=Math.floor(count/sites.length)+(i<count%sites.length?1:0);
          building.isRound=false;building.courtyard=undefined;building.heightTier=1;
        });
      };
      allocate('granary',storagePlan.granaries,available.slice(0,granarySlots));
      allocate('warehouse',storagePlan.warehouses,available.slice(granarySlots));
    }
  }

  const heraldry = generateHeraldry(
    config.seed,
    config.elementalId,
    config.ideology,
    config.religion,
    config.polityType
  );

  return {
    config,
    width: MAP_W,
    height: MAP_H,
    center: cityCenter,
    contours,
    waterBodies,
    forestPatches,
    streets,
    blocks,
    walls,
    landmarks,
    districts,
    bridges,
    sacredAxes,
    undergroundPaths,
    elementalOverlay: {
      elementalId: elem.id,
      nameRu: elem.nameRu,
      color: elem.color,
      visualStyle: elem.visualStyle,
      shapes: elemShapes,
      rings: elemRings,
    },
    heraldry,
    science,
    causality,
    metrics: {
      population,
      districtsCount: blocks.length,
      sacredSitesCount: landmarks.filter((l) => l.category === 'religion').length,
      greenSharePercent,
      streetTopologyLabel: topologyLabelMap[topoMode],
      fortificationLabel: fortLabel,
      urbanDensityLabel: densityLabel,
    },
    chronicle: generateChronicle(config),
  };
}

function seedOffset(seed: number): number {
  return (seed % 97) * 0.1;
}
