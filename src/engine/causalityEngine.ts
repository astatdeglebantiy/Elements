import { CausalitySummary, CausalFactor, CityConfig } from '../types/city';
import { getElemental } from '../data/elementals';
import { ERAS, IDEOLOGIES, RACES, RELIGIONS } from '../data/doctrines';
import { mulberry32 } from './nameGenerator';

export function computeCityCausality(config: CityConfig): CausalitySummary {
  const rng = mulberry32(config.seed + 421);
  const elem = getElemental(config.elementalId);
  const race = RACES.find((r) => r.id === config.raceId) || RACES[0];
  const secRace = config.secondaryRaceId
    ? RACES.find((r) => r.id === config.secondaryRaceId)
    : undefined;
  const ideology = IDEOLOGIES.find((i) => i.id === config.ideology) || IDEOLOGIES[0];
  const religion = RELIGIONS.find((r) => r.id === config.religion) || RELIGIONS[0];
  const era = ERAS.find((e) => e.id === config.eraId) || ERAS[2];

  const factors: CausalFactor[] = [];

  // 1. Rebellion Pressure calculation
  let rebellionIndex = 12 + (config.rebellionBoost || 0);
  if (
    config.ideology === 'imperial' ||
    config.ideology === 'stratocracy' ||
    config.ideology === 'plutocracy' ||
    config.ideology === 'necrocracy' ||
    config.ideology === 'shadow_syndicate'
  ) {
    rebellionIndex += 24;
  }
  if (config.religion === 'ascetic' || config.religion === 'blood_covenant') {
    rebellionIndex += 14;
  }
  if (!race.preferredIdeologies.includes(config.ideology)) {
    rebellionIndex += 18;
  }
  if (secRace) {
    rebellionIndex += 12; // cultural friction or underground guilds
  }
  if (config.scale === 'metropolis' || config.scale === 'capital') {
    rebellionIndex += 10;
  }
  if (
    config.ideology === 'communal' ||
    config.ideology === 'hive_collectivism' ||
    config.ideology === 'ecocracy' ||
    config.polityType === 'village'
  ) {
    rebellionIndex -= 16;
  }
  if(config.ideology==='federalism'||config.traditions.includes('guest_right'))rebellionIndex-=12;
  rebellionIndex = Math.max(4, Math.min(98, Math.round(rebellionIndex + rng() * 10)));

  // 2. Continental Isolation calculation
  const isoMode = config.isolationLevel || 'connected';
  let isolationIndex =
    isoMode === 'isolated_ocean' ? 84 : isoMode === 'strait' ? 52 : 16;
  if (config.ideology === 'hermetic') isolationIndex += 14;
  if (
    config.traditions.includes('sky_docks') ||
    config.traditions.includes('portal_arches') ||
    config.eraId === 'astral_technomagic' ||
    config.eraId === 'cosmic_mythic'
  ) {
    isolationIndex -= 30;
  }
  if (config.terrain === 'mountain_pass') isolationIndex += 12;
  isolationIndex = Math.max(5, Math.min(98, isolationIndex));

  // 3. Trade Connectivity calculation
  let tradeIndex = 48;
  if (config.terrain === 'coastal_bay' || config.terrain === 'river_valley' || config.terrain === 'island_delta') {
    tradeIndex += 22;
  }
  if (
    config.ideology === 'mercantile' ||
    config.ideology === 'plutocracy' ||
    config.ideology === 'guild_republic'
  ) {
    tradeIndex += 24;
  }
  if (
    config.traditions.includes('caravans') ||
    config.traditions.includes('guilds') ||
    config.traditions.includes('harbor_chains')
  ) {
    tradeIndex += 16;
  }
  if (config.traditions.includes('sky_docks') || config.traditions.includes('portal_arches')) {
    tradeIndex += 18;
  }
  if (
    isoMode === 'isolated_ocean' &&
    !config.traditions.includes('sky_docks') &&
    !config.traditions.includes('portal_arches')
  ) {
    tradeIndex -= 36;
  }
  if (config.polityType === 'tribe') tradeIndex -= 20;
  if(config.traditions.includes('guest_right'))tradeIndex+=16;
  tradeIndex = Math.max(6, Math.min(98, tradeIndex));

  // 4. Arcane Volatility
  let arcaneVolatility = 18;
  if (
    elem.category === 'arcane' ||
    elem.category === 'chaos' ||
    elem.category === 'abyss' ||
    elem.category === 'cosmos'
  ) {
    arcaneVolatility += 34;
  }
  if (
    config.ideology === 'magocracy' ||
    config.ideology === 'chronocracy' ||
    config.religion === 'void_heresy' ||
    config.religion === 'dream_cult'
  ) {
    arcaneVolatility += 26;
  }
  if (config.traditions.includes('runic_wards') || config.traditions.includes('oracle_wells')) {
    arcaneVolatility -= 10;
  }
  arcaneVolatility = Math.max(5, Math.min(98, Math.round(arcaneVolatility + rng() * 10)));

  // 5. Plague / Sanitation Risk
  let plagueRisk = 10;
  if (
    elem.id === 'poison' ||
    elem.id === 'death' ||
    elem.id === 'corrupt' ||
    elem.id === 'slime' ||
    elem.id === 'mud'
  ) {
    plagueRisk += 38;
  }
  if (config.scale === 'metropolis' && !config.traditions.includes('aqueducts')) plagueRisk += 22;
  if (
    config.traditions.includes('aqueducts') ||
    config.traditions.includes('alchemy_gardens') ||
    config.religion === 'bio_bloom' ||
    elem.id === 'heal'
  ) {
    plagueRisk -= 18;
  }
  if(config.traditions.includes('water_councils')||config.traditions.includes('flood_levees'))plagueRisk-=15;
  plagueRisk = Math.max(4, Math.min(96, Math.round(plagueRisk + rng() * 8)));

  // Trigger concrete causal chains + spatial mutations!
  let forceCatacombs = false;
  let forceQuarantineNecropolis = false;
  let forceGranaryFarmland = false;
  let forceExtraBridges = false;
  let suppressCaravans = false;
  let suppressPublicAcademy = false;
  let extraUndergroundBranches = 0;

  if (rebellionIndex >= 52) {
    forceCatacombs = true;
    extraUndergroundBranches = rebellionIndex >= 72 ? 3 : 2;
    factors.push({
      id: 'c_rebellion',
      title: `Активное подполье и мятеж (${rebellionIndex}%)`,
      trigger: !race.preferredIdeologies.includes(config.ideology)
        ? `Навязывание уклада «${ideology.shortName}» народу «${race.pluralName}» вызвало сопротивление`
        : `Жёсткий контроль власти «${ideology.shortName}» и плотность кварталов породили тайные кружки`,
      effect:
        'Горожане и повстанцы прорыли сеть тайных тоннелей и схронов под жилыми кварталами.',
      mapEffect: 'На карте проложены подпольные катакомбы и узел тайных убежищ.',
      category: 'rebellion',
      severity: rebellionIndex >= 72 ? 'high' : 'medium',
      linkedType: 'ideology',
      linkedId: config.ideology,
    });
  }

  if (isolationIndex >= 58) {
    suppressCaravans = true;
    factors.push({
      id: 'c_isolation',
      title: `Континентальная изоляция (${isolationIndex}%)`,
      trigger:
        isoMode === 'isolated_ocean'
          ? 'Разъединение океаном от основного материка отрезало старые торговые тракты'
          : 'Пролив или герметичная политика ограничивают приток чужеземцев',
      effect:
        'Развилась самобытная архитектура, замкнутые цеха и опора на собственные ресурсы без внешних караванов.',
      mapEffect: 'Внешние караван-сараи подавлены; усилены внутренние замкнутые дворы.',
      category: 'isolation',
      severity: isolationIndex >= 78 ? 'high' : 'medium',
      linkedType: 'era',
      linkedId: config.eraId,
    });
  }

  if (tradeIndex >= 68 && !suppressCaravans) {
    forceExtraBridges = true;
    factors.push({
      id: 'c_trade_boom',
      title: `Торгово-транзитный бум (${tradeIndex}%)`,
      trigger: `Удачный рельеф и уклад «${ideology.shortName}» превратили поселение в перекрёсток караванов`,
      effect:
        'Купеческие гильдии строят дополнительные переправы, склады и притягивают переселенцев.',
      mapEffect: 'Увеличено число мостов, причалов и торговых площадей.',
      category: 'trade',
      severity: 'medium',
      linkedType: 'tradition',
      linkedId: config.traditions[0] || 'caravans',
    });
  }

  if (plagueRisk >= 44) {
    forceQuarantineNecropolis = true;
    factors.push({
      id: 'c_plague',
      title: `Санитарная угроза и моровая тень (${plagueRisk}%)`,
      trigger: `Соседство стихии «${elem.nameRu}» или скученность без акведуков вызвали вспышки болезней`,
      effect:
        'Власти вынесли карантинные лепрозории и некрополь за внешнее кольцо, усилили изоляцию окраин.',
      mapEffect: 'За периметром сформированы карантинные кварталы и некрополи.',
      category: 'plague',
      severity: plagueRisk >= 68 ? 'high' : 'medium',
      linkedType: 'elemental',
      linkedId: config.elementalId,
    });
  }

  if (arcaneVolatility >= 54) {
    factors.push({
      id: 'c_arcane',
      title: `Нестабильный лей-резонанс (${arcaneVolatility}%)`,
      trigger: `Мощь стихии «${elem.nameRu}» вступает в конфликт или резонанс с верой «${religion.shortName}»`,
      effect:
        'Вокруг алтарей возникают защитные контуры, а магические коллегии диктуют облик центра.',
      mapEffect: 'Усилены стихийные разломы/пилоны и охранные круги на карте.',
      category: 'arcane',
      severity: arcaneVolatility >= 75 ? 'high' : 'medium',
      linkedType: 'elemental',
      linkedId: config.elementalId,
    });
  }

  if (
    (config.religion === 'ascetic' || config.ideology === 'theocracy') &&
    config.eraId !== 'tribal_dawn' &&
    config.ideology !== 'technocratic' &&
    config.religion !== 'rationalist' &&
    rebellionIndex > 40
  ) {
    suppressPublicAcademy = true;
    forceCatacombs = true;
    factors.push({
      id: 'c_dogma_clash',
      title: 'Охота на вольнодумцев: наука ушла в подполье',
      trigger: `Жёсткий догмат «${religion.shortName}» вступил в конфликт с тягой жителей к исследованиям`,
      effect:
        'Открытые кафедры закрыты; алхимики и астрономы перенесли библиотеки в подземные катакомбы.',
      mapEffect: 'Тайная подпольная библиотека в катакомбах заменяет открытый университет.',
      category: 'faith',
      severity: 'high',
      linkedType: 'religion',
      linkedId: config.religion,
    });
  }

  if (
    config.terrain === 'mountain_pass' ||
    config.polityType === 'village' ||
    config.scale === 'metropolis'
  ) {
    forceGranaryFarmland = true;
    factors.push({
      id: 'c_food_security',
      title: 'Продовольственное кольцо и террасы',
      trigger:
        config.scale === 'metropolis'
          ? 'Огромное население требует непрерывного пояса пашен и амбаров'
          : 'Суровый горный перевал или сельская автономия требуют собственных запасов зерна',
      effect:
        'Окраинные земли отведены под пахотные террасы и укреплённые житницы.',
      mapEffect: 'На окраинах карты выделены сельскохозяйственные угодья.',
      category: 'ecology',
      severity: 'low',
      linkedType: 'race',
      linkedId: config.raceId,
    });
  }

  if (secRace) {
    factors.push({
      id: 'c_syncretism',
      title: `Межрасовый симбиоз: ${race.name} + ${secRace.pluralName}`,
      trigger: `Два народа делят одно поселение в эпоху «${era.shortName}»`,
      effect:
        'Переплетение ремёсел дало гибридные кварталы и взаимопроникновение научных традиций.',
      mapEffect: 'В застройке соседствуют разные кварталы и общие площади.',
      category: 'demography',
      severity: 'low',
      linkedType: 'race',
      linkedId: secRace.id,
    });
  }

  if(config.traditions.includes('seed_banks')||config.traditions.includes('winter_stores')){
    forceGranaryFarmland=true;
    factors.push({id:'c_reserves',title:'Запасы против голода',trigger:'Обычай хранить семена или пищу',effect:'Общинные амбары обеспечивают пищевую устойчивость.',mapEffect:'Амбары и сельскохозяйственные участки.',category:'ecology',severity:'low',linkedType:'tradition',linkedId:config.traditions.includes('seed_banks')?'seed_banks':'winter_stores'});
  }
  return {
    rebellionIndex,
    isolationIndex,
    tradeIndex,
    arcaneVolatility,
    plagueRisk,
    forceCatacombs,
    forceQuarantineNecropolis,
    forceGranaryFarmland,
    forceExtraBridges,
    suppressCaravans,
    suppressPublicAcademy,
    extraUndergroundBranches,
    factors,
  };
}
