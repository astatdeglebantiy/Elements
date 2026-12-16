import { CityConfig, ScienceProfile } from '../types/city';
import { ERAS, IDEOLOGIES, RACES, RELIGIONS, TRADITIONS } from '../data/doctrines';
import { getElemental } from '../data/elementals';
import { mulberry32 } from './nameGenerator';

export function computeScienceProfile(config: CityConfig): ScienceProfile {
  const rng = mulberry32(config.seed + 883);
  const era = ERAS.find((e) => e.id === config.eraId) || ERAS[2];
  const race = RACES.find((r) => r.id === config.raceId) || RACES[0];
  const ideology = IDEOLOGIES.find((i) => i.id === config.ideology) || IDEOLOGIES[0];
  const religion = RELIGIONS.find((r) => r.id === config.religion) || RELIGIONS[0];
  const elem = getElemental(config.elementalId);

  // Tribes & Villages usually do not sustain formal state academies
  if (config.polityType === 'tribe') {
    return {
      allowed: false,
      levelLabel: 'Устная традиция шаманов',
      literacyPercent: 6 + Math.floor(rng() * 12),
      institutionName: 'Круг старейшин и костры знаний',
      primaryField: `Тотемное знание стихии «${elem.nameRu}»`,
      discoveryNote:
        'Племенной уклад передаёт ремёсла и обряды устно; формальных школ и научных кафедр нет.',
    };
  }

  if (config.polityType === 'village') {
    return {
      allowed: false,
      levelLabel: 'Приходская и ремесленная выучка',
      literacyPercent: 14 + Math.floor(rng() * 18),
      institutionName: 'Сельская школа травников и плотников',
      primaryField: 'Прикладное земледелие и наблюдение за погодой',
      discoveryNote:
        'Вольное село живёт вне академической иерархии держав; знания ограничиваются ремеслом и хозяйством.',
    };
  }

  if (!era.scienceUnlocked) {
    return {
      allowed: false,
      levelLabel: 'Дописьменная эпоха',
      literacyPercent: 8 + Math.floor(rng() * 10),
      institutionName: 'Святилище устных хроник',
      primaryField: 'Первичная обработка камня и бронзы',
      discoveryNote: `Эпоха «${era.shortName}» ещё не породила систематических академий и библиотек.`,
    };
  }

  // Formal science IS permitted for states, city-states, and cities in Bronze+ eras!
  const tradBonus = TRADITIONS.filter((t) => config.traditions.includes(t.id)).reduce(
    (sum, t) => sum + t.scienceModifier,
    0
  );
  const eraTier = Math.max(1, ERAS.findIndex((e) => e.id === config.eraId)); // 1..7
  const score =
    eraTier * 11 +
    (ideology.scienceModifier + religion.scienceModifier + race.scienceBonus + tradBonus) * 6;

  const literacyPercent = Math.max(18, Math.min(98, 20 + Math.round(score * 0.72 + rng() * 11)));

  let levelLabel = 'Скриптории и гильдейские школы';
  if (literacyPercent >= 82) levelLabel = 'Надзвёздный научный оплот';
  else if (literacyPercent >= 66) levelLabel = 'Передовая научная держава';
  else if (literacyPercent >= 48) levelLabel = 'Развитые университеты и коллегии';
  else if (literacyPercent >= 32) levelLabel = 'Учёные цеха и обсерватории';

  const instPrefixes =
    config.ideology === 'magocracy'
      ? ['Высокая Коллегия Арканы', 'Академия Стихийного Круга']
      : config.ideology === 'technocratic' ||
        config.religion === 'mechanist_faith' ||
        config.ideology === 'chronocracy'
      ? ['Политехнический Институт', 'Инженерный Синдикат', 'Хроно-Академия']
      : config.religion === 'rationalist' || config.eraId === 'antiquity_classical'
      ? ['Великий Гражданский Лицей', 'Обсерватория Разума', 'Философская Агора']
      : config.ideology === 'ecocracy' || config.religion === 'bio_bloom'
      ? ['Ботанический Коллегиум', 'Садовая Академия Споры']
      : config.eraId === 'cosmic_mythic'
      ? ['Астральный Нексус Познания', 'Космический Синтез-Институт']
      : ['Королевский Университет', 'Соборная Схоластика', 'Коллегиум Мудрецов'];

  const institutionName = `${instPrefixes[Math.floor(rng() * instPrefixes.length)]} (${config.name})`;

  const fields = [
    `Изучение резонанса стихии «${elem.nameRu}»`,
    `Картография и градостроительная геометрия`,
    `Алхимия и трансмутация материалов (${race.pluralName})`,
    `Механика осадных систем и акведуков`,
    `Астрономия небесных сфер и хронометрия`,
  ];
  const primaryField = fields[Math.floor(rng() * fields.length)];

  const breakthroughs = [
    `Учёные ${config.name} разработали метод стабилизации энергии «${elem.nameRu}» для городского освещения и обороны.`,
    `В стенах ${institutionName} составлен трактат о связи расовых традиций (${race.name.toLowerCase()}) и планировки кварталов.`,
    `Местные исследователи вывели формулу очистки воды с помощью кристаллов и фильтров эпохи «${era.shortName}».`,
  ];

  return {
    allowed: true,
    levelLabel,
    literacyPercent,
    institutionName,
    primaryField,
    discoveryNote: breakthroughs[Math.floor(rng() * breakthroughs.length)],
  };
}
