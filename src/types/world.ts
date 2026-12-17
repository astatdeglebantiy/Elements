import {
  CausalFactor,
  CityScaleId,
  ContinentIsolationLevel,
  EraId,
  HeraldrySpec,
  IdeologyId,
  Point2D,
  PolityType,
  ReligionId,
  ScienceProfile,
  TerrainId,
  TraditionId,
} from '../types/city';

export type ElementalCategory =
  | 'primal'
  | 'cosmos'
  | 'abyss'
  | 'matter'
  | 'life'
  | 'arcane'
  | 'tech'
  | 'chaos';

export interface ElementalPower {
  id: string;
  nameRu: string;
  nameEn: string;
  category: ElementalCategory;
  color: string;
  epithet: string;
  urbanTrait: string;
  biomeAffinity: WorldBiomeId;
  visualStyle: 'crystal' | 'flame' | 'frost' | 'nature' | 'tech' | 'void' | 'astral' | 'arcane';
}

export type WorldBiomeId =
  | 'deep_ocean'
  | 'shallow_sea'
  | 'ice_tundra'
  | 'boreal_taiga'
  | 'emerald_plains'
  | 'enchanted_forest'
  | 'sun_desert'
  | 'ash_volcano'
  | 'crystal_peaks'
  | 'mist_swamp'
  | 'temperate_grassland' | 'temperate_forest' | 'temperate_rainforest' | 'tropical_rainforest'
  | 'tropical_dry_forest' | 'savanna' | 'hot_desert' | 'cold_desert' | 'steppe'
  | 'mediterranean' | 'wetland' | 'alpine' | 'ice_sheet' | 'montane_forest'
  | 'coastal_lowland' | 'boreal_bog' | 'chaparral' | 'dunes' | 'salt_marsh' | 'rocky_coast'
  | 'void_rift'
  | `elemental_${string}`;

export interface WorldBiomeMeta {
  id: WorldBiomeId;
  name: string;
  color: string;
  blueprintColor: string;
  atlasColor: string;
  cityTerrain: TerrainId;
  desc: string;
}

export interface WorldContinent {
  kind?: 'continent' | 'island';
  id: string;
  name: string;
  label: string;
  isolationLevel: ContinentIsolationLevel;
  separationEra: string;
  separationCause: string;
  culturalDivergence: string;
  center: Point2D;
  color: string;
  dominantElementalIds: string[];
}

export type GreatPlaceKind =
  | 'megalith_ring'
  | 'sunken_bridge'
  | 'sky_citadel'
  | 'elemental_crater'
  | 'ancient_library'
  | 'living_tree'
  | 'obsidian_monolith'
  | 'star_observatory'
  | 'floating_spire'
  | 'leviathan_bones'
  | 'whispering_canyon'
  | 'eternal_forge'
  | 'frozen_archive' | 'giant_gate' | 'glass_desert' | 'tidal_clock'
  | 'root_labyrinth' | 'meteor_vault' | 'mirror_lake' | 'wind_organ'
  | 'underground_sea' | 'moon_stairs' | 'opal_beacon' | 'cloud_gardens';

export type GreatPlaceStatus = 'intact' | 'ruined' | 'lost';

export interface WorldGreatPlace {
  id: string;
  name: string;
  kind: GreatPlaceKind;
  kindLabel: string;
  status: GreatPlaceStatus;
  statusLabel: string;
  pos: Point2D;
  builtYear: number;
  lostYear?: number;
  builderRaceId: string;
  elementalId: string;
  continentId: string;
  description: string;
  historyNote: string;
  causalImpact: string;
}

export interface WorldTradeRoute {
  id: string;
  name: string;
  fromCityId: string;
  toCityId: string;
  isMaritime: boolean;
  blockedByIsolation: boolean;
  goods: string;
  path?: Point2D[];
  distance?: number;
  capacity?: number;
  shipments?: TradeShipment[];
  color: string;
}

export interface WorldCell {
  id: number;
  x: number;
  y: number;
  polygon: Point2D[];
  elevation: number;
  moisture: number;
  temperature: number;
  biome: WorldBiomeId;
  elementalSourceId?: string;
  regionId: number | null;
  continentId: string | null;
  isLand: boolean;
}

export interface WorldRegion {
  id: number;
  capitalCityId?: string;
  foundedYear?: number;
  stability?: number;
  budget?: StateBudget;
  integration?: number;
  name: string;
  polityType: 'state' | 'city_state';
  eraId: EraId;
  raceId: string;
  ideology: IdeologyId;
  religion: ReligionId;
  elementalId: string;
  continentId: string;
  color: string;
  center: Point2D;
  heraldry: HeraldrySpec;
}

export type AllianceKind = 'trade' | 'defense' | 'sacred' | 'arcane' | 'tribal';

export interface WorldAlliance {
  id: string;
  name: string;
  kind: AllianceKind;
  kindLabel: string;
  color: string;
  memberCityIds: string[];
  reason: string;
  treatyText: string;
}

export interface ElementalNode {
  id: string;
  name: string;
  elementalId: string;
  pos: Point2D;
  intensity: number;
}

export interface WorldCityPin {
  id: string;
  name: string;
  polityType: PolityType;
  eraId: EraId;
  raceId: string;
  secondaryRaceId?: string;
  pos: Point2D;
  biome: WorldBiomeId;
  terrain: TerrainId;
  scale: CityScaleId;
  ideology: IdeologyId;
  religion: ReligionId;
  traditions: TraditionId[];
  elementalId: string;
  regionId: number | null;
  regionName?: string;
  continentId: string;
  continentName: string;
  isolationLevel: ContinentIsolationLevel;
  foundedYear: number;
  seed: number;
  isCapital: boolean;
  heraldry: HeraldrySpec;
  science: ScienceProfile;
  rebellionScore: number;
  causalHighlights: CausalFactor[];
  population?: number;
  economy?: SettlementEconomy;
  integration?: SettlementIntegration;
}

export interface WorldManifestedCatalog {
  eraIds: EraId[];
  raceIds: string[];
  ideologyIds: IdeologyId[];
  religionIds: ReligionId[];
  traditionIds: TraditionId[];
  elementalIds: string[];
  greatPlaceKinds: GreatPlaceKind[];
}

export type ResourceId='food'|'timber'|'stone'|'ore'|'metal'|'cloth'|'tools';
export interface ResourceAccount {
  opening:number; produced:number; demand:number; consumed:number; input:number;
  imported:number; exported:number; lost:number; stock:number; price:number;
  construction?:number; publicUse?:number; capacity?:number; spoilage?:number; overflow?:number;
}
export interface TradeShipment {resource:ResourceId;fromCityId:string;toCityId:string;quantity:number;unitPrice:number;
  deliveryId?:string; originCityId?:string; destinationCityId?:string; leg?:number; legs?:number;
}
export type LaborSector='farming'|'forestry'|'mining'|'crafts'|'logistics'|'services';
export interface SettlementIntegration {regionId:number;since:number;level:number}
export interface StoragePlan {granaries:number;warehouses:number;builtGranaries:number;builtWarehouses:number}
export interface StateBudget {
  procurementCost?:number; publicResources?:Partial<Record<ResourceId,number>>; supplyCoverage?:number;
  opening:number; taxes:number; administration:number; infrastructureSpending:number; militarySpending:number; closing:number;
  taxRate:number; infrastructure:number; readiness:number; serviceCoverage:number;
}
export interface SettlementEconomy {
  storage?:StoragePlan;
  labor?:Record<LaborSector,number>;
  workforce?:number;
  taxPaid?:number;
  publicPayments?:number;
  treasuryRelief?:number;
  resources?:Record<ResourceId,ResourceAccount>;
  specialization?:string;
  treasuryOpening?:number;
  tradeRevenue?:number;
  tradeExpense?:number;
  food: number;
  ore: number;
  knowledge: number;
  wealth: number;
  shortage: number;
}

export type TreatyKind='commerce'|'nonaggression'|'defense'|'truce';
export interface PoliticalTreaty {kind:TreatyKind;since:number;until:number}
export interface PoliticalRelation {
  treaties?:PoliticalTreaty[];
  fromRegionId: number;
  toRegionId: number;
  score: number;
  status: 'neutral' | 'allied' | 'war';
  since: number;
}

export interface WorldMapData {
  relations?: PoliticalRelation[];
  landform: 'terra' | 'pangaea' | 'archipelago' | 'remote';
  cols: number;
  rows: number;
  seed: number;
  worldName: string;
  width: number;
  height: number;
  sunderingNote: string;
  dominantElementalIds: string[];
  manifested: WorldManifestedCatalog;
  continents: WorldContinent[];
  cells: WorldCell[];
  regions: WorldRegion[];
  rivers: Point2D[][];
  elementalNodes: ElementalNode[];
  leyLines: { from: Point2D; to: Point2D; elementalId: string }[];
  cities: WorldCityPin[];
  greatPlaces: WorldGreatPlace[];
  alliances: WorldAlliance[];
  tradeRoutes: WorldTradeRoute[];
  completedTrade?:WorldTradeRoute[];
}

export type HistoryEventCategory =
  | 'cosmogony'
  | 'cataclysm'
  | 'empire'
  | 'schism'
  | 'war'
  | 'wonder'
  | 'alliance'
  | 'science'
  | 'rebellion'
  | 'great_place';

export interface HistoryEvent {
  id: string;
  year: number;
  eraIndex: number;
  eraName: string;
  title: string;
  category: HistoryEventCategory;
  summary: string;
  elementalId: string;
  relatedCityId?: string;
  relatedCityName?: string;
  linkedReligionId?: ReligionId;
  linkedIdeologyId?: IdeologyId;
  linkedRaceId?: string;
  linkedGreatPlaceId?: string;
  linkedContinentId?: string;
  causalChain?: string;
}

export interface WorldChronicle {
  worldName: string;
  currentYear: number;
  eras: { index: number; name: string; span: string; theme: string }[];
  events: HistoryEvent[];
}

export interface SacredVerse {
  number: string;
  text: string;
  scholia?: string;
}

export interface SacredChapter {
  title: string;
  epigraph: string;
  verses: SacredVerse[];
}

export interface SacredBook {
  id: string;
  religion: ReligionId;
  bookType: 'cosmogony' | 'canon' | 'psalms';
  bookTypeLabel: string;
  title: string;
  subtitle: string;
  compiledYear: string;
  chapters: SacredChapter[];
}
