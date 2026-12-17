import {
  HeraldicCharge,
  HeraldicPattern,
  HeraldicShieldShape,
  HeraldrySpec,
  IdeologyId,
  PolityType,
  ReligionId,
} from '../types/city';
import { getElemental } from '../data/elementals';
import { mulberry32 } from './nameGenerator';

const SHIELD_SHAPES: HeraldicShieldShape[] = ['heater', 'round', 'kite', 'lozenge', 'banner'];
const PATTERNS: HeraldicPattern[] = [
  'bicolor_v',
  'bicolor_h',
  'tricolor',
  'quartered',
  'saltire',
  'chevron',
  'sunburst',
  'cross',
];

const SECONDARY_PALETTE = [
  '#F5E6C4',
  '#1C1917',
  '#1E3A8A',
  '#7F1D1D',
  '#064E3B',
  '#4C1D95',
  '#B45309',
  '#E2E8F0',
];

export function generateHeraldry(
  seed: number,
  elementalId: string,
  ideology: IdeologyId,
  religion: ReligionId,
  polityType: PolityType
): HeraldrySpec {
  const rng = mulberry32(seed + 419);
  const elem = getElemental(elementalId);

  let shieldShape: HeraldicShieldShape = SHIELD_SHAPES[Math.floor(rng() * SHIELD_SHAPES.length)];
  if (polityType === 'tribe') shieldShape = 'round';
  else if (polityType === 'village') shieldShape = 'banner';
  else if (polityType === 'city_state') shieldShape = rng() > 0.5 ? 'heater' : 'lozenge';

  const pattern = PATTERNS[Math.floor(rng() * PATTERNS.length)];

  // Charge strongly influenced by Religion + Ideology + Elemental
  let charge: HeraldicCharge = 'star';
  if (religion === 'solar') charge = 'sun';
  else if (religion === 'dragon_cult') charge = 'dragon';
  else if (religion === 'forge_faith') charge = 'anvil';
  else if (religion === 'blood_covenant') charge = 'chalice';
  else if (religion === 'sea_depths') charge = 'wave';
  else if (religion === 'star_ancestors') charge = 'star';
  else if (religion === 'harmony_dualism') charge = 'scales';
  else if (religion === 'dream_cult') charge = 'eye';
  else if (religion === 'bio_bloom' || ideology === 'ecocracy') charge = 'tree';
  else if (religion === 'luck_pantheon') charge = 'chalice';
  else if (religion === 'void_heresy' || ideology === 'necrocracy') charge = 'skull';
  else if (religion === 'mechanist_faith' || ideology === 'technocratic' || ideology === 'chronocracy') charge = 'gear';
  else if (religion === 'animist' || elem.visualStyle === 'nature') charge = 'tree';
  else if (religion === 'mystic' || religion === 'celestial') charge = rng() > 0.5 ? 'crescent' : 'eye';
  else if (ideology === 'imperial') charge = 'crown';
  else if (ideology === 'stratocracy' || ideology === 'nomadic_horde') charge = 'sword';
  else if (ideology === 'mercantile' || ideology === 'plutocracy' || ideology === 'guild_republic') charge = rng() > 0.5 ? 'scales' : 'wave';
  else if (ideology === 'shadow_syndicate') charge = 'crescent';
  else if (ideology === 'hive_collectivism') charge = 'crystal';
  else if (elem.visualStyle === 'crystal') charge = 'crystal';
  else if (elem.visualStyle === 'flame') charge = 'flame';

  // Deterministic variations keep the symbolism cultural, without one emblem per religion.
  const pools:Record<string,HeraldicCharge[]> = {
    sun:['sun','eagle','comet','flower'],dragon:['dragon','serpent','lion','lightning'],
    anvil:['anvil','hammer','tower','gear'],chalice:['chalice','wheat','flower','key'],
    wave:['wave','anchor','ship','fish','bridge'],star:['star','comet','owl','raven'],
    scales:['scales','key','book','bridge'],eye:['eye','owl','hourglass','book'],
    tree:['tree','oak_leaf','flower','wheat','stag'],skull:['skull','raven','serpent','hourglass'],
    gear:['gear','hammer','hourglass','key'],crescent:['crescent','owl','raven','comet'],
    crown:['crown','lion','eagle','shield','tower'],sword:['sword','wolf','arrow','shield','tower'],
    crystal:['crystal','mountain','comet','key'],flame:['flame','lightning','hammer','comet'],
  };
  const cultural:Partial<Record<ReligionId,HeraldicCharge[]>>={
    ancestor_veneration:['stag','raven','oak_leaf','tower'],river_covenant:['bridge','fish','wave','anchor'],
    moon_cycle:['crescent','owl','comet','hourglass'],earth_mother:['wheat','flower','oak_leaf','mountain'],
    silent_path:['book','mountain','eye','key'],storm_rite:['lightning','eagle','ship','comet'],
  };
  const variants=cultural[religion]??pools[charge]??[charge];
  charge=variants[Math.floor(rng()*variants.length)];

  const primaryColor = elem.color;
  let secondaryColor = SECONDARY_PALETTE[Math.floor(rng() * SECONDARY_PALETTE.length)];
  if (secondaryColor.toLowerCase() === primaryColor.toLowerCase()) {
    secondaryColor = '#1E293B';
  }

  const chargeColor =
    secondaryColor === '#F5E6C4' || secondaryColor === '#E2E8F0'
      ? '#161B22'
      : '#FACC15';

  return {
    shieldShape,
    pattern,
    charge,
    primaryColor,
    secondaryColor,
    chargeColor,
  };
}
