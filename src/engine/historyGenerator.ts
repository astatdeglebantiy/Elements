import { HistoryEvent, WorldChronicle, WorldMapData } from '../types/world';
import { getElemental } from '../data/elementals';
import { ERAS, IDEOLOGIES, POLITY_LABELS, RACES, RELIGIONS } from '../data/doctrines';
import { mulberry32 } from './nameGenerator';

export function generateWorldHistory(world: WorldMapData): WorldChronicle {
  const rng = mulberry32(world.seed + 509);
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rng() * arr.length)];

  const elems = world.dominantElementalIds.map(getElemental);
  const e0 = elems[0] || getElemental('solar');
  const e1 = elems[1] || getElemental('void');
  const e2 = elems[2] || getElemental('crystal');
  const e3 = elems[3] || getElemental('water');
  const e4 = elems[4] || getElemental('dragon');

  const capitals = world.cities.filter((c) => c.polityType === 'state' || c.isCapital);
  const cityStates = world.cities.filter((c) => c.polityType === 'city_state');
  const villages = world.cities.filter((c) => c.polityType === 'village');
  const tribes = world.cities.filter((c) => c.polityType === 'tribe');
  const academicCities = world.cities.filter((c) => c.science.allowed);
  const rebelHotspots = [...world.cities].sort((a, b) => b.rebellionScore - a.rebellionScore);

  const cap0 = capitals[0] || world.cities[0];
  const cap1 = capitals[1] || world.cities[1] || cap0;
  const cap2 = capitals[2] || cityStates[0] || world.cities[2] || cap0;

  const eras = [
    {
      index: 0,
      name: 'Эпоха Первых Элементалей и Единства',
      span: '0 — 260 гг.',
      theme: `Пробуждение стихий «${e0.nameRu}» и «${e1.nameRu}», первые мегалиты и кочевья до разделения материков`,
    },
    {
      index: 1,
      name: 'Эпоха Раскола Континентов и Полисов',
      span: '261 — 690 гг.',
      theme: 'Океанский разлом Заокеанья, гибель старых перешейков, зарождение вольных сёл и полисов',
    },
    {
      index: 2,
      name: 'Эпоха Писаний, Чудес и Катакомб',
      span: '691 — 1140 гг.',
      theme: 'Расхождение религий Запада и Востока, первые академии, бунты и утраченные великие места',
    },
    {
      index: 3,
      name: 'Эпоха Войн и Великих Альянсов',
      span: '1141 — 1510 гг.',
      theme: 'Столкновение держав за истоки сил, гибель древних библиотек и дипломатические союзы',
    },
    {
      index: 4,
      name: 'Эпоха Атласа и Познания Различий',
      span: '1511 — 1680 гг.',
      theme: 'Попытки восстановить связь разделённых континентов, расцвет разных эпох и наук',
    },
  ];

  const events: HistoryEvent[] = [];

  // Era 0: Cosmogony & Intact Great Places
  events.push({
    id: 'hist_0',
    year: 1,
    eraIndex: 0,
    eraName: eras[0].name,
    title: `Сотворение тверди из дыхания «${e0.nameRu}»`,
    category: 'cosmogony',
    elementalId: e0.id,
    summary: `Древнейшие скрижали ${world.worldName} гласят: когда ${e0.epithet} (${e0.nameRu}) коснулся первозданной бездны, поднялись хребты материков и протянулись шестнадцать рек.`,
    causalChain: `Стихия «${e0.nameRu}» задала преобладающие биомы и будущий цвет геральдики многих держав.`,
  });

  world.greatPlaces
    .filter((gp) => gp.status === 'intact')
    .slice(0, 2)
    .forEach((gp, idx) => {
      const race = RACES.find((r) => r.id === gp.builderRaceId) || RACES[0];
      events.push({
        id: `hist_gp_intact_${idx}`,
        year: gp.builtYear,
        eraIndex: 0,
        eraName: eras[0].name,
        title: `Воздвижение Великого Места: ${gp.name}`,
        category: 'great_place',
        elementalId: gp.elementalId,
        linkedRaceId: race.id,
        linkedGreatPlaceId: gp.id,
        linkedContinentId: gp.continentId,
        summary: `${gp.description} ${gp.historyNote}`,
        causalChain: gp.causalImpact,
      });
    });

  if (tribes[0]) {
    const tr = tribes[0];
    const race = RACES.find((r) => r.id === tr.raceId) || RACES[0];
    events.push({
      id: 'hist_tribe_0',
      year: 185 + Math.floor(rng() * 55),
      eraIndex: 0,
      eraName: eras[0].name,
      title: `Обет племени «${tr.name}» вне всяких царств`,
      category: 'cosmogony',
      elementalId: tr.elementalId,
      relatedCityId: tr.id,
      relatedCityName: tr.name,
      linkedRaceId: race.id,
      linkedReligionId: tr.religion,
      summary: `Кочевые ${race.pluralName.toLowerCase()} отвергли власть будущих королей и основали вольное стойбище ${tr.name} без привязки к государствам.`,
      causalChain: 'Автономия племени сохранила первобытный шаманизм, круглые шатры и устную традицию без академий.',
    });
  }

  // Era 1: Continental Sundering + Founding of Capitals & Free Villages
  const eastCont = world.continents.find(c=>c.isolationLevel==='isolated_ocean');
  const sunkenGp = world.greatPlaces.find((g) => g.kind === 'sunken_bridge');
  if(eastCont) events.push({
    id: 'hist_sundering',
    year: 310 + Math.floor(rng() * 90),
    eraIndex: 1,
    eraName: eras[1].name,
    title: `Великий Раскол: отделение «${eastCont?.label || 'Заокеанья'}»`,
    category: 'cataclysm',
    elementalId: e1.id,
    linkedContinentId: eastCont?.id,
    linkedGreatPlaceId: sunkenGp?.id,
    summary: world.sunderingNote,
    causalChain:
      'Океанская изоляция разорвала торговые пути между Западом и Востоком, заставив Заокеанье выработать собственные религии, идеологии и ветви науки.',
  });

  [cap0, cap1, cap2].forEach((city, idx) => {
    if (!city) return;
    if (idx > 0 && city.id === cap0?.id) return;
    const idMeta = IDEOLOGIES.find((i) => i.id === city.ideology) || IDEOLOGIES[0];
    const race = RACES.find((r) => r.id === city.raceId) || RACES[0];
    const eraMeta = ERAS.find((e) => e.id === city.eraId) || ERAS[2];
    const polity = POLITY_LABELS[city.polityType];
    const el = getElemental(city.elementalId);
    events.push({
      id: `hist_found_${idx}`,
      year: city.foundedYear,
      eraIndex: 1,
      eraName: eras[1].name,
      title: `Основание: ${city.name} (${polity.name})`,
      category: 'empire',
      elementalId: city.elementalId,
      relatedCityId: city.id,
      relatedCityName: city.name,
      linkedIdeologyId: city.ideology,
      linkedReligionId: city.religion,
      linkedRaceId: city.raceId,
      linkedContinentId: city.continentId,
      summary: `${race.pluralName} возвели ${city.name} на земле «${city.continentName}» под знаком стихии «${el.nameRu}». В основу легли уклад «${idMeta.shortName}» и эпоха «${eraMeta.shortName}».`,
      causalChain: `${idMeta.mapEffect}`,
    });
  });

  if (villages[0]) {
    const vil = villages[0];
    const race = RACES.find((r) => r.id === vil.raceId) || RACES[0];
    events.push({
      id: 'hist_village_0',
      year: 540 + Math.floor(rng() * 90),
      eraIndex: 1,
      eraName: eras[1].name,
      title: `Хартия вольного села «${vil.name}»`,
      category: 'empire',
      elementalId: vil.elementalId,
      relatedCityId: vil.id,
      relatedCityName: vil.name,
      linkedRaceId: race.id,
      summary: `Переселенцы из общины «${race.pluralName}» основали ${vil.name} — свободное село без привязки к какому-либо государству.`,
      causalChain: 'Отсутствие государственной казны и бюрократии оставило село открытым и без крепостных стен.',
    });
  }

  // Era 2: Religious Divergence, Lost Great Places & Rebellions!
  world.regions.slice(0, 3).forEach((rg, idx) => {
    const relMeta = RELIGIONS.find((r) => r.id === rg.religion) || RELIGIONS[0];
    const relCity = world.cities.find((c) => c.regionId === rg.id) || cap0;
    const elem = getElemental(rg.elementalId);
    const race = RACES.find((r) => r.id === rg.raceId) || RACES[0];
    events.push({
      id: `hist_rel_${idx}`,
      year: 710 + idx * 115 + Math.floor(rng() * 40),
      eraIndex: 2,
      eraName: eras[2].name,
      title: `Собор в ${relCity?.name || world.worldName}: Канон «${relMeta.shortName}»`,
      category: 'schism',
      elementalId: rg.elementalId,
      relatedCityId: relCity?.id,
      relatedCityName: relCity?.name,
      linkedReligionId: rg.religion,
      linkedRaceId: race.id,
      summary: `Жрецы из числа «${race.pluralName}» составили священные книги веры «${relMeta.name}» под знаком стихии «${elem.nameRu}».`,
      causalChain: relMeta.mapEffect,
    });
  });

  if (rebelHotspots[0]) {
    const reb = rebelHotspots[0];
    const idMeta = IDEOLOGIES.find((i) => i.id === reb.ideology) || IDEOLOGIES[0];
    events.push({
      id: 'hist_rebellion_1',
      year: 960 + Math.floor(rng() * 90),
      eraIndex: 2,
      eraName: eras[2].name,
      title: `Подпольное восстание в ${reb.name}`,
      category: 'rebellion',
      elementalId: reb.elementalId,
      relatedCityId: reb.id,
      relatedCityName: reb.name,
      linkedIdeologyId: reb.ideology,
      linkedRaceId: reb.raceId,
      summary: `Недовольство жёстким порядком «${idMeta.shortName}» в ${reb.name} довело напряжение до ${reb.rebellionScore}%. Бунтари перешли к тайной борьбе под улицами.`,
      causalChain: 'Высокая активность повстанцев привела к прокладке разветвлённой сети подземных катакомб и тайных схронов на карте города.',
    });
  }

  // Lost Great Places (Existing ONLY in history!)
  world.greatPlaces
    .filter((gp) => gp.status === 'lost')
    .forEach((gp, idx) => {
      events.push({
        id: `hist_gp_lost_${idx}`,
        year: gp.lostYear || 1050 + idx * 140,
        eraIndex: idx === 0 ? 2 : 3,
        eraName: eras[idx === 0 ? 2 : 3].name,
        title: `Утрата Великого Места: гибель «${gp.name}»`,
        category: 'great_place',
        elementalId: gp.elementalId,
        linkedGreatPlaceId: gp.id,
        linkedRaceId: gp.builderRaceId,
        linkedContinentId: gp.continentId,
        summary: `${gp.description} Объект не сохранился до наших дней и известен лишь по уцелевшим летописям.`,
        causalChain: gp.causalImpact,
      });
    });

  if (academicCities.length > 0) {
    const sciCity = academicCities[0];
    const race = RACES.find((r) => r.id === sciCity.raceId) || RACES[0];
    events.push({
      id: 'hist_science_1',
      year: 1010 + Math.floor(rng() * 80),
      eraIndex: 2,
      eraName: eras[2].name,
      title: `Открытие: ${sciCity.science.institutionName}`,
      category: 'science',
      elementalId: sciCity.elementalId,
      relatedCityId: sciCity.id,
      relatedCityName: sciCity.name,
      linkedRaceId: race.id,
      summary: `Учёные из народа «${race.pluralName}» учредили академию в ${sciCity.name}. Тема исследований — «${sciCity.science.primaryField}» (${sciCity.science.literacyPercent}% грамотности).`,
      causalChain: 'Рост грамотности и поддержка властей превратили целый квартал города в научный кампус.',
    });
  }

  // Era 3: Wars & Alliances
  const warYear1 = 1175 + Math.floor(rng() * 85);
  events.push({
    id: 'hist_war_1',
    year: warYear1,
    eraIndex: 3,
    eraName: eras[3].name,
    title: `Война Затмения между ${cap0?.name || 'Севером'} и ${cap1?.name || 'Югом'}`,
    category: 'war',
    elementalId: e2.id,
    relatedCityId: cap1?.id,
    relatedCityName: cap1?.name,
    summary: `Боевые маги стихии «${e2.nameRu}» сошлись за контроль над лей-линиями.`,
    causalChain: 'Осады заставили города возвести звёздчатые бастионы и вырыть внешние рвы.',
  });

  world.alliances.slice(0, 3).forEach((al, idx) => {
    const firstMember = world.cities.find((c) => c.id === al.memberCityIds[0]);
    events.push({
      id: `hist_ally_${idx}`,
      year: 1290 + idx * 70 + Math.floor(rng() * 35),
      eraIndex: 3,
      eraName: eras[3].name,
      title: `Подписание пакта: ${al.name}`,
      category: 'alliance',
      elementalId: firstMember?.elementalId || e4.id,
      relatedCityId: firstMember?.id,
      relatedCityName: firstMember?.name,
      summary: `${al.kindLabel}. ${al.treatyText}`,
      causalChain: `Причина союза: ${al.reason}.`,
    });
  });

  // Era 4: Modern Era & Transoceanic attempts
  const blockedRoute = world.tradeRoutes.find((r) => r.blockedByIsolation);
  if (blockedRoute) {
    events.push({
      id: 'hist_ocean_barrier',
      year: 1525 + Math.floor(rng() * 45),
      eraIndex: 4,
      eraName: eras[4].name,
      title: blockedRoute.name,
      category: 'cataclysm',
      elementalId: e3.id,
      linkedContinentId: world.cities.find(c=>c.id===blockedRoute.toCityId)?.continentId,
      summary: `Мореплаватели попытались соединить разделённые океаном материки. Статус пути: ${blockedRoute.goods}.`,
      causalChain:
        'Лишь дирижабли («Небесные доки») или техномагическая эра способны преодолеть барьер разобщённых континентов.',
    });
  }

  const wonderCity = pick(world.cities);
  const wElem = getElemental(wonderCity?.elementalId || e0.id);
  events.push({
    id: 'hist_wonder_1',
    year: 1580 + Math.floor(rng() * 45),
    eraIndex: 4,
    eraName: eras[4].name,
    title: `Великий Монумент «${wElem.nameRu}» в ${wonderCity?.name || world.worldName}`,
    category: 'wonder',
    elementalId: wElem.id,
    relatedCityId: wonderCity?.id,
    relatedCityName: wonderCity?.name,
    summary: `${wElem.urbanTrait}`,
  });

  const currentYear = 1645 + Math.floor(rng() * 40);
  events.push({
    id: 'hist_modern',
    year: currentYear,
    eraIndex: 4,
    eraName: eras[4].name,
    title: `Свод Большого Атласа мира ${world.worldName}`,
    category: 'wonder',
    elementalId: e0.id,
    relatedCityId: cap0?.id,
    relatedCityName: cap0?.name,
    summary: `Картографы описали ${world.continents.length} континентов, ${world.cities.length} поселений, ${world.greatPlaces.length} великих мест (включая утраченные). В истории этого мира пробудились ${world.manifested.raceIds.length} народов, ${world.manifested.ideologyIds.length} идеологий, ${world.manifested.religionIds.length} верований и ${world.manifested.elementalIds.length} стихийных сил.`,
  });

  events.sort((a, b) => a.year - b.year);

  return {
    worldName: world.worldName,
    currentYear,
    eras,
    events,
  };
}
