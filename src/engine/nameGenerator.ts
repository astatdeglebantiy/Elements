import { CityConfig, IdeologyId, PolityType, ReligionId, TerrainId } from '../types/city';
import { ERAS, IDEOLOGIES, POLITY_LABELS, RACES, RELIGIONS, TRADITIONS } from '../data/doctrines';
import { getElemental } from '../data/elementals';

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PREFIXES: Record<IdeologyId, string[]> = {
  imperial: ['Аурел', 'Цезар', 'Импер', 'Власт', 'Держав', 'Регал', 'Август'],
  communal: ['Светло', 'Миро', 'Друж', 'Равно', 'Вече', 'Добро', 'Собор'],
  mercantile: ['Злато', 'Порто', 'Торг', 'Венед', 'Янтар', 'Ладь', 'Купец'],
  technocratic: ['Мерид', 'Сектор', 'Прогрес', 'Кварц', 'Техно', 'Рацио', 'Вектор'],
  feudal: ['Град-', 'Княж', 'Тверд', 'Бело', 'Камен', 'Бояр', 'Страж'],
  anarchic: ['Вольн', 'Слобод', 'Воронь', 'Пестр', 'Бунт', 'Круг', 'Перекрёст'],
  magocracy: ['Аркан', 'Рун', 'Магист', 'Звёзд', 'Эфир', 'Верес', 'Сфер'],
  stratocracy: ['Щит', 'Легион', 'Бастион', 'Желез', 'Марс', 'Копь', 'Гарниз'],
  theocracy: ['Свят', 'Собор', 'Канон', 'Храм', 'Скриж', 'Благ', 'Кель'],
  tribal_council: ['Стан', 'Клык', 'Костёр', 'Вольн', 'Орл', 'Степ', 'Ветер'],
  plutocracy: ['Злат', 'Серебр', 'Крез', 'Монет', 'Банк', 'Казн', 'Дар'],
  alchemical_guild: ['Тигель', 'Рет', 'Кинвар', 'Эликс', 'Сера', 'Ртут', 'Синт'],
  hermetic: ['Тайн', 'Затвор', 'Сумрак', 'Глуб', 'Молч', 'Лабир', 'Тене'],
  necrocracy: ['Прах', 'Кост', 'Склеп', 'Вечн', 'Урн', 'Тиш', 'Могил'],
  nomadic_horde: ['Орда-', 'Улус-', 'Беркут', 'Сайг', 'Кочев', 'Тулпар', 'Хан'],
  guild_republic: ['Цех', 'Мастер', 'Харти', 'Агор', 'Гильд', 'Ратуш', 'Лиг'],
  hive_collectivism: ['Сот', 'Рой', 'Уль', 'Согл', 'Круг', 'Ячей', 'Ритм'],
  shadow_syndicate: ['Шепот', 'Тен', 'Вуал', 'Ноч', 'Кинж', 'Потай', 'Серы'],
  chronocracy: ['Хрон', 'Такт', 'Эон', 'Стрел', 'Маят', 'Цикл', 'Веч'],
  ecocracy: ['Кедр', 'Вереск', 'Берест', 'Рос', 'Листв', 'Ясен', 'Спор'],
  federalism: ["Союз", "Кантон", "Вече"],
  meritocracy: ["Лицей", "Мерит", "Магистр"],
  lotocracy: ["Жребий", "Круг", "Вече"],
  pastoralism: ["Степ", "Трав", "Луг"],
  hydrocracy: ["Вод", "Реч", "Аква"],
  archivism: ["Архив", "Летоп", "Свиток"],
};

const SUFFIXES: Record<ReligionId, string[]> = {
  solar: ['ополь', 'свет', 'гелиос', 'лучи', 'заря', 'солнц'],
  pantheon: ['град', 'храм', 'олимп', 'дары', 'свять', 'алтарь'],
  mystic: ['тишь', 'обитель', 'лабиринт', 'зерцал', 'сень', 'таин'],
  animist: ['бор', 'дубров', 'корни', 'роща', 'камень', 'дол'],
  rationalist: ['меридиан', 'архив', 'сфера', 'полис', 'наука', 'форум'],
  ascetic: ['аббатство', 'пост', 'крест', 'оплот', 'устав', 'затвор'],
  dragon_cult: ['чешуя', 'огонь', 'крыло', 'жар', 'драк', 'пепел'],
  void_heresy: ['бездна', 'затмен', 'провал', 'ночь', 'пустош', 'тень'],
  forge_faith: ['горн', 'молот', 'наковал', 'руда', 'сталь', 'плав'],
  celestial: ['зенит', 'звезд', 'созвезд', 'эфир', 'лира', 'высь'],
  blood_covenant: ['рубин', 'клятв', 'арена', 'чаша', 'багр', 'кров'],
  mechanist_faith: ['маховик', 'хрон', 'шестер', 'привод', 'пар', 'вал'],
  sea_depths: ['пучин', 'прилив', 'коралл', 'бездна', 'грот', 'вал'],
  star_ancestors: ['созвезд', 'слава', 'курган', 'завет', 'стела', 'высь'],
  harmony_dualism: ['весы', 'равен', 'близн', 'лад', 'предел', 'мост'],
  dream_cult: ['грёз', 'сон', 'мираж', 'туман', 'виден', 'дым'],
  bio_bloom: ['спора', 'цвет', 'крон', 'пыльц', 'сад', 'лист'],
  luck_pantheon: ['жребий', 'колес', 'дар', 'удач', 'шанс', 'перекрёст'],
  ancestor_veneration: ["завет", "курган", "род"],
  river_covenant: ["брод", "исток", "река"],
  moon_cycle: ["лун", "серп", "ночь"],
  earth_mother: ["нива", "почва", "сад"],
  silent_path: ["тишь", "обитель", "покой"],
  storm_rite: ["буря", "гром", "ветер"],
};

const VILLAGE_PREFIXES = ['Тихие ', 'Старые ', 'Зелёные ', 'Дальние ', 'Речные ', 'Хлебные ', 'Медовые '];
const VILLAGE_NOUNS = ['Мельницы', 'Луга', 'Броды', 'Дубки', 'Ключи', 'Холмы', 'Заводи', 'Нивы'];
const TRIBE_PREFIXES = ['Стан ', 'Кочевье ', 'Урочище ', 'Стойбище ', 'Клан '];
const TRIBE_NOUNS = ['Белых Клыков', 'Вольных Ветров', 'Пепельного Орла', 'Кремнёвого Топора', 'Живых Корней', 'Северной Звезды'];

const TERRAIN_ENDINGS: Record<TerrainId, string[]> = {
  river_valley: ['-на-Реке', '-у-Брода', '-Речной', ''],
  coastal_bay: ['-на-Бухте', '-Портовый', '-Морской', ''],
  mountain_pass: ['-на-Перевале', '-Горный', '-Утёс', ''],
  plains: ['-в-Степи', '-Полевой', ''],
  island_delta: ['-на-Островах', '-Дельтовый', ''],
};

export function generateCityName(
  seed: number,
  ideology: IdeologyId,
  religion: ReligionId,
  terrain: TerrainId,
  polityType: PolityType = 'city'
): string {
  const rng = mulberry32(seed + 917);

  if (polityType === 'village') {
    const p = VILLAGE_PREFIXES[Math.floor(rng() * VILLAGE_PREFIXES.length)];
    const n = VILLAGE_NOUNS[Math.floor(rng() * VILLAGE_NOUNS.length)];
    return `${p}${n}`;
  }

  if (polityType === 'tribe') {
    const p = TRIBE_PREFIXES[Math.floor(rng() * TRIBE_PREFIXES.length)];
    const n = TRIBE_NOUNS[Math.floor(rng() * TRIBE_NOUNS.length)];
    return `${p}${n}`;
  }

  const preList = PREFIXES[ideology] || PREFIXES.imperial;
  const sufList = SUFFIXES[religion] || SUFFIXES.solar;
  const endList = TERRAIN_ENDINGS[terrain];

  const pre = preList[Math.floor(rng() * preList.length)];
  const suf = sufList[Math.floor(rng() * sufList.length)];
  const end = endList[Math.floor(rng() * endList.length)];

  let base = `${pre}${suf}`;
  base = base.charAt(0).toUpperCase() + base.slice(1);
  if (end && rng() > 0.48) {
    return `${base}${end}`;
  }
  return base;
}

export function generateChronicle(config: CityConfig): {
  motto: string;
  summary: string;
  raceSynergyNote: string;
  spatialNotes: string[];
} {
  const rng = mulberry32(config.seed + 111);
  const ideology = IDEOLOGIES.find((i) => i.id === config.ideology) || IDEOLOGIES[0];
  const religion = RELIGIONS.find((r) => r.id === config.religion) || RELIGIONS[0];
  const race = RACES.find((r) => r.id === config.raceId) || RACES[0];
  const secRace = config.secondaryRaceId
    ? RACES.find((r) => r.id === config.secondaryRaceId)
    : undefined;
  const era = ERAS.find((e) => e.id === config.eraId) || ERAS[2];
  const polity = POLITY_LABELS[config.polityType];
  const activeTraditions = TRADITIONS.filter((t) => config.traditions.includes(t.id));
  const elem = getElemental(config.elementalId);

  const mottoTemplates = [
    `Силой «${elem.nameRu}» и законом «${ideology.shortName}» стоим в веках`,
    `${race.pluralName} хранят завет: ${religion.shortName} превыше страха`,
    `От истоков «${elem.nameRu}» к вершинам эпохи «${era.shortName}»`,
    `Едины в вере «${religion.shortName}», нерушимы в укладе «${ideology.shortName}»`,
  ];
  const motto = mottoTemplates[Math.floor(rng() * mottoTemplates.length)];

  const stateBinding =
    config.polityType === 'village' || config.polityType === 'tribe'
      ? 'Поселение существует независимо и не подчиняется ни одному государству.'
      : config.polityType === 'city_state'
      ? 'Суверенный город-государство со своим знаменем и дипломатией.'
      : config.regionName
      ? `Входит в состав державы «${config.regionName}».`
      : '';

  const tradText =
    activeTraditions.length > 0
      ? ` Культурный облик дополняют: ${activeTraditions.map((t) => t.shortName.toLowerCase()).join(', ')}.`
      : '';

  const summary = `${config.name} (${polity.name}, эра: ${era.shortName}). Основной народ — ${race.pluralName.toLowerCase()}${
    secRace ? ` в союзе с общиной (${secRace.pluralName.toLowerCase()})` : ''
  }. ${stateBinding} Уклад определяют «${ideology.shortName}», вера «${religion.shortName}» и стихия «${elem.nameRu}».${tradText}`;

  // Race synergy check
  const matchesId = race.preferredIdeologies.includes(config.ideology);
  const matchesRel = race.preferredReligions.includes(config.religion);
  const matchesEl = race.preferredElementals.includes(config.elementalId);

  let raceSynergyNote = `${race.name}: ${race.synergyTrait}`;
  if (matchesId || matchesRel || matchesEl) {
    raceSynergyNote += ` Естественная гармония расы с местными традициями усиливает устойчивость поселения.`;
  } else {
    raceSynergyNote += ` Необычное сочетание для этого народа породило самобытный гибрид архитектуры и нравов.`;
  }

  const spatialNotes: string[] = [
    `Эпоха (${era.shortName}): ${era.desc}`,
    `Планировка (${ideology.shortName}): ${ideology.mapEffect}`,
    `Сакральный порядок (${religion.shortName}): ${religion.mapEffect}`,
    `Стихия (${elem.nameRu}): ${elem.urbanTrait}`,
  ];

  activeTraditions.forEach((tr) => {
    spatialNotes.push(`${tr.shortName}: ${tr.mapEffect}`);
  });

  return {
    motto,
    summary,
    raceSynergyNote,
    spatialNotes,
  };
}

// Political form reflects institutions, not the fact of independence.
export function generateCountryName(seed:number,settlement:string,ideology:IdeologyId,cityState=false):string{
 const forms:Partial<Record<IdeologyId,string[]>>={
  imperial:['Империя','Держава','Доминат'],feudal:['Королевство','Княжество','Герцогство'],
  communal:['Республика','Содружество','Союз общин'],mercantile:['Торговая лига','Республика','Конфедерация'],
  technocratic:['Директорат','Технократия','Содружество'],anarchic:['Союз общин','Вольная земля','Федерация'],
  magocracy:['Магический домен','Арканат','Магистрат'],stratocracy:['Военная республика','Протекторат','Держава'],
  theocracy:['Теократия','Священное царство','Орден'],tribal_council:['Союз родов','Вече','Конфедерация'],
  plutocracy:['Олигархия','Республика','Торговый дом'],alchemical_guild:['Коллегия','Союз гильдий','Директорат'],
  hermetic:['Орден','Домен','Княжество'],necrocracy:['Царство','Домен','Династия'],nomadic_horde:['Ханство','Улус','Орда'],
  guild_republic:['Цеховая республика','Лига','Федерация'],hive_collectivism:['Коллектив','Союз','Содружество'],
  shadow_syndicate:['Синдикат','Домен','Совет'],chronocracy:['Директорат','Домен','Хронат'],
  ecocracy:['Союз рощ','Содружество','Конфедерация'],federalism:['Федерация','Союз','Конфедерация'],
  meritocracy:['Республика','Директорат','Содружество'],lotocracy:['Республика','Совет','Вече'],
  pastoralism:['Союз родов','Улус','Конфедерация'],hydrocracy:['Речной союз','Домен','Республика'],archivism:['Коллегия','Архонтат','Республика']
 };
 const rng=mulberry32(seed^0x784aa9);
 const pool=cityState&&rng()<.55?['Полис','Город-государство','Городская республика','Коммуна']:forms[ideology]??['Держава','Республика','Союз'];
 return rng()<.12?settlement:`${pool[Math.floor(rng()*pool.length)]} «${settlement}»`;
}
