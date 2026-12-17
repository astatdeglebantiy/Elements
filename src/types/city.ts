export type IdeologyId =
  | 'imperial'
  | 'communal'
  | 'mercantile'
  | 'technocratic'
  | 'feudal'
  | 'anarchic'
  | 'magocracy'
  | 'stratocracy'
  | 'theocracy'
  | 'tribal_council'
  | 'plutocracy'
  | 'alchemical_guild'
  | 'hermetic'
  | 'necrocracy'
  | 'nomadic_horde'
  | 'guild_republic'
  | 'hive_collectivism'
  | 'shadow_syndicate'
  | 'chronocracy'
  | 'ecocracy'
  | 'federalism'
  | 'meritocracy'
  | 'lotocracy'
  | 'pastoralism'
  | 'hydrocracy'
  | 'archivism';

export type ReligionId =
  | 'solar'
  | 'pantheon'
  | 'mystic'
  | 'animist'
  | 'rationalist'
  | 'ascetic'
  | 'dragon_cult'
  | 'void_heresy'
  | 'forge_faith'
  | 'celestial'
  | 'blood_covenant'
  | 'mechanist_faith'
  | 'sea_depths'
  | 'star_ancestors'
  | 'harmony_dualism'
  | 'dream_cult'
  | 'bio_bloom'
  | 'luck_pantheon'
  | 'ancestor_veneration'
  | 'river_covenant'
  | 'moon_cycle'
  | 'earth_mother'
  | 'silent_path'
  | 'storm_rite';

export type TraditionId =
  | 'guilds'
  | 'aqueducts'
  | 'bastions'
  | 'gardens'
  | 'catacombs'
  | 'caravans'
  | 'assembly'
  | 'clans'
  | 'sky_docks'
  | 'runic_wards'
  | 'arenas'
  | 'scriptoriums'
  | 'pastures'
  | 'monoliths'
  | 'terrace_farms'
  | 'clocktowers'
  | 'alchemy_gardens'
  | 'harbor_chains'
  | 'oracle_wells'
  | 'portal_arches'
  | 'seed_banks'
  | 'public_libraries'
  | 'flood_levees'
  | 'guest_right'
  | 'winter_stores'
  | 'water_councils';

export type TerrainId =
  | 'river_valley'
  | 'coastal_bay'
  | 'mountain_pass'
  | 'plains'
  | 'island_delta';

export type CityScaleId = 'town' | 'free_city' | 'capital' | 'metropolis';

export type PolityType = 'state' | 'city_state' | 'city' | 'village' | 'tribe';

export type EraId =
  | 'tribal_dawn'
  | 'bronze_heroic'
  | 'antiquity_classical'
  | 'feudal_stone'
  | 'arcane_renaissance'
  | 'steam_clockwork'
  | 'astral_technomagic'
  | 'cosmic_mythic'
  | 'iron_age'
  | 'sail_age'
  | 'electric_age'
  | 'network_age';

export type MapThemeId = 'parchment' | 'blueprint' | 'atlas';

export type ContinentIsolationLevel = 'connected' | 'strait' | 'isolated_ocean';

export type AnthemStyleId =
  | 'brass_march'
  | 'celestial_choir'
  | 'clockwork_orchestra'
  | 'arcane_harp'
  | 'tribal_drums';

export type HeraldicShieldShape = 'heater' | 'round' | 'kite' | 'lozenge' | 'banner';
export type HeraldicPattern =
  | 'bicolor_v'
  | 'bicolor_h'
  | 'tricolor'
  | 'quartered'
  | 'saltire'
  | 'chevron'
  | 'sunburst'
  | 'cross';
export type HeraldicCharge =
  | 'crown'
  | 'dragon'
  | 'sun'
  | 'crescent'
  | 'sword'
  | 'crystal'
  | 'gear'
  | 'tree'
  | 'chalice'
  | 'skull'
  | 'eye'
  | 'scales'
  | 'star'
  | 'anvil'
  | 'wave'
  | 'flame'
  | 'eagle' | 'wolf' | 'stag' | 'owl' | 'raven' | 'lion' | 'serpent' | 'fish'
  | 'oak_leaf' | 'wheat' | 'flower' | 'mountain' | 'tower' | 'bridge' | 'anchor' | 'ship'
  | 'book' | 'key' | 'hourglass' | 'hammer' | 'arrow' | 'shield' | 'comet' | 'lightning';

export interface HeraldrySpec {
  shieldShape: HeraldicShieldShape;
  pattern: HeraldicPattern;
  charge: HeraldicCharge;
  primaryColor: string;
  secondaryColor: string;
  chargeColor: string;
}

export interface ScienceProfile {
  allowed: boolean;
  levelLabel: string;
  literacyPercent: number;
  institutionName: string;
  primaryField: string;
  discoveryNote: string;
}

export type CausalCategory =
  | 'rebellion'
  | 'isolation'
  | 'trade'
  | 'plague'
  | 'arcane'
  | 'faith'
  | 'ecology'
  | 'demography';

export interface CausalFactor {
  id: string;
  title: string;
  trigger: string;
  effect: string;
  mapEffect: string;
  category: CausalCategory;
  severity: 'low' | 'medium' | 'high';
  linkedType?: 'ideology' | 'religion' | 'tradition' | 'race' | 'era' | 'elemental';
  linkedId?: string;
}

export interface CausalitySummary {
  rebellionIndex: number; // 0..100
  isolationIndex: number; // 0..100
  tradeIndex: number; // 0..100
  arcaneVolatility: number; // 0..100
  plagueRisk: number; // 0..100
  forceCatacombs: boolean;
  forceQuarantineNecropolis: boolean;
  forceGranaryFarmland: boolean;
  forceExtraBridges: boolean;
  suppressCaravans: boolean;
  suppressPublicAcademy: boolean;
  extraUndergroundBranches: number;
  factors: CausalFactor[];
}

export interface CityConfig {
  id: string;
  name: string;
  seed: number;
  polityType: PolityType;
  eraId: EraId;
  raceId: string;
  secondaryRaceId?: string;
  ideology: IdeologyId;
  religion: ReligionId;
  traditions: TraditionId[];
  terrain: TerrainId;
  scale: CityScaleId;
  elementalId: string;
  regionId?: number | null;
  regionName?: string;
  continentId?: string;
  continentName?: string;
  isolationLevel?: ContinentIsolationLevel;
  populationOverride?: number;
  rebellionBoost?: number; // 0..60 optional manual pressure knob
  anthemStyleOverride?: AnthemStyleId;
  eraLabel?: string;
}

export interface Point2D {
  x: number;
  y: number;
}

export type BlockZone =
  | 'citadel'
  | 'sacred'
  | 'noble'
  | 'merchant'
  | 'artisan'
  | 'residential'
  | 'commons'
  | 'industrial'
  | 'slums'
  | 'garden'
  | 'necropolis'
  | 'caravanserai'
  | 'academy'
  | 'farmland';

export interface BuildingFootprint {
  storageKind?: 'granary' | 'warehouse';
  storageUnits?: number;
  storageGranaries?:number; // mixed estate when only one site can be shown
  polygon: Point2D[];
  zone: BlockZone;
  heightTier: 1 | 2 | 3 | 4;
  courtyard?: Point2D[];
  isSacred?: boolean;
  isMonument?: boolean;
  isRound?: boolean;
}

export interface CityBlock {
  id: string;
  polygon: Point2D[];
  center: Point2D;
  zone: BlockZone;
  buildings: BuildingFootprint[];
  trees: Point2D[];
  districtId: string;
}

export interface StreetSegment {
  id: string;
  linear?: boolean;
  gateApproach?: boolean;
  points: Point2D[];
  tier: 'axial' | 'arterial' | 'local' | 'alley' | 'sacred_way' | 'canal' | 'aqueduct';
  name?: string;
}

export interface WallSegment {
  points: Point2D[];
  bastions: Point2D[];
  towers: Point2D[];
  gates: { pos: Point2D; angle: number; name: string }[];
  style: 'medieval' | 'star_fort' | 'inner_keep' | 'palisade';
  hasMoat: boolean;
}

export interface Landmark {
  id: string;
  name: string;
  category: 'ideology' | 'religion' | 'tradition' | 'civic' | 'natural' | 'science' | 'causal';
  iconType:
    | 'palace'
    | 'temple_sun'
    | 'temple_poly'
    | 'cloister'
    | 'sacred_grove'
    | 'observatory'
    | 'fortress_abbey'
    | 'market'
    | 'guildhall'
    | 'bathhouse'
    | 'amphitheater'
    | 'caravanserai'
    | 'mine'
    | 'harbor'
    | 'commune_hall'
    | 'spire'
    | 'academy'
    | 'totem';
  pos: Point2D;
  radius: number;
  description: string;
  reason: string;
}

export interface District {
  id: string;
  name: string;
  zone: BlockZone;
  center: Point2D;
  description: string;
  density: string;
}

export interface WaterBody {
  id: string;
  kind: 'river' | 'sea' | 'lake' | 'canal' | 'moat';
  polygon?: Point2D[];
  polyline?: Point2D[];
  width?: number;
}

export interface TerrainContour {
  elevation: number;
  polygon: Point2D[];
}

export interface GeneratedCity {
  config: CityConfig;
  width: number;
  height: number;
  center: Point2D;
  contours: TerrainContour[];
  waterBodies: WaterBody[];
  forestPatches: Point2D[][];
  streets: StreetSegment[];
  blocks: CityBlock[];
  walls: WallSegment[];
  landmarks: Landmark[];
  districts: District[];
  bridges: { pos: Point2D; angle: number; width: number }[];
  sacredAxes: { from: Point2D; to: Point2D; label: string }[];
  undergroundPaths: Point2D[][];
  elementalOverlay: {
    elementalId: string;
    nameRu: string;
    color: string;
    visualStyle: 'crystal' | 'flame' | 'frost' | 'nature' | 'tech' | 'void' | 'astral' | 'arcane';
    shapes: Point2D[][];
    rings: { center: Point2D; radius: number }[];
  };
  heraldry: HeraldrySpec;
  science: ScienceProfile;
  causality: CausalitySummary;
  metrics: {
    population: number;
    districtsCount: number;
    sacredSitesCount: number;
    greenSharePercent: number;
    streetTopologyLabel: string;
    fortificationLabel: string;
    urbanDensityLabel: string;
  };
  chronicle: {
    motto: string;
    summary: string;
    raceSynergyNote: string;
    spatialNotes: string[];
  };
}

export interface LayerVisibility {
  contours: boolean;
  water: boolean;
  zoning: boolean;
  buildings: boolean;
  streets: boolean;
  walls: boolean;
  sacredAxes: boolean;
  underground: boolean;
  elemental: boolean;
  labels: boolean;
}
