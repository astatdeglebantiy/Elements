import {tr as translate} from "../i18n";
import React, { useEffect, useMemo, useState } from 'react';
import {
  ERAS,
  IDEOLOGIES,
  POLITY_LABELS,
  RACES,
  RELIGIONS,
  TERRAINS,
  TRADITIONS,
} from '../data/doctrines';
import { BIOMES, ELEMENTALS, ELEMENTAL_CATEGORIES, getElemental } from '../data/elementals';
import {
  CAUSALITY_LAWS,
  CITY_ZONES_CODEX,
  CONTINENT_ARCHETYPES,
  GREAT_PLACE_ARCHETYPES,
  GREAT_PLACE_STATUS_LORE,
  SUNDERING_MECHANICS_LORE,
  SYSTEM_MECHANICS_GUIDE,
  WORLD_EMERGENCE_CANON_LORE,
  WORLD_MAP_ICONS_CODEX,
} from '../data/loreCatalog';
import { ElementalCategory, WorldCityPin, WorldMapData } from '../types/world';
import { CatalogCategory, NavTarget } from '../types/navigation';
import { CrossLink } from './CrossLink';
import {
  BookOpen,
  Compass,
  Flame,
  GitBranch,
  Globe,
  Landmark,
  Search,
  Users,
} from 'lucide-react';

interface CatalogViewProps {
  world: WorldMapData;
  initialCategory?: CatalogCategory;
  initialItemId?: string;
  editable: boolean;
  onNavigate: (target: NavTarget) => void;
}

type ExistenceFilter = 'all' | 'manifested' | 'unmanifested';

const FILTERABLE_CATEGORIES: CatalogCategory[] = [
  'great_places',
  'races',
  'eras',
  'ideologies',
  'religions',
  'traditions',
  'elementals',
];

function renderManifestBadge(
  exists: boolean,
  worldName: string,
  extraLabel?: string
) {
  if (exists) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border border-emerald-700/35 bg-emerald-50 text-emerald-900">
        {extraLabel ? `Есть в мире ${worldName} · ${extraLabel}` : `Есть в мире ${worldName}`}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium border border-[#CBB68B] bg-[#FAF6EC] text-[#6B5A42]">
      {translate("Не возникло в этом мире")}
    </span>
  );
}

function MoreCities({cities,limit,onNavigate}:{cities:WorldCityPin[];limit:number;onNavigate:CatalogViewProps['onNavigate']}){
  const [open,setOpen]=useState(false);
  return <>{cities.slice(0,open?cities.length:limit).map(c=><CrossLink key={c.id} label={translate(c.name)} onClick={()=>onNavigate({tab:'world',focusCityId:c.id})}/>)}
    {cities.length>limit&&<button type="button" aria-expanded={open} onClick={()=>setOpen(v=>!v)} className="text-[#854D0E] underline decoration-dotted font-medium">{open?'Свернуть':`+ ещё ${cities.length-limit}`}</button>}</>;
}

export const CatalogView: React.FC<CatalogViewProps> = ({
  world,
  initialCategory = 'symbols',
  initialItemId,
  editable,
  onNavigate,
}) => {
  const [category, setCategory] = useState<CatalogCategory>(initialCategory);
  const [search, setSearch] = useState('');
  const [elemFamily, setElemFamily] = useState<ElementalCategory | 'all'>('all');
  const [existenceFilter, setExistenceFilter] = useState<ExistenceFilter>('all');

  useEffect(() => {
    setCategory(initialCategory);
    if (initialItemId && initialCategory === 'elementals') {
      const el = getElemental(initialItemId);
      setSearch(el.nameRu);
      setExistenceFilter('all');
    } else if (!initialItemId) {
      setSearch('');
    }
  }, [initialCategory, initialItemId]);

  const q = search.trim().toLowerCase();
  const matchText = (text: string) => !q || text.toLowerCase().includes(q);

  // Dynamic World Manifestation Sets & Entity Indexes
  const worldIndex = useMemo(() => {
    const raceSet = new Set(world.manifested.raceIds);
    const eraSet = new Set(world.manifested.eraIds);
    const ideologySet = new Set(world.manifested.ideologyIds);
    const religionSet = new Set(world.manifested.religionIds);
    const traditionSet = new Set(world.manifested.traditionIds);
    const elementalSet = new Set(world.manifested.elementalIds);
    const greatPlaceKindSet = new Set(world.manifested.greatPlaceKinds);

    const citiesByRace = new Map<string, WorldCityPin[]>();
    const citiesByEra = new Map<string, WorldCityPin[]>();
    const citiesByIdeology = new Map<string, WorldCityPin[]>();
    const citiesByReligion = new Map<string, WorldCityPin[]>();
    const citiesByTradition = new Map<string, WorldCityPin[]>();
    const citiesByElemental = new Map<string, WorldCityPin[]>();

    const pushMap = (map: Map<string, WorldCityPin[]>, key: string, city: WorldCityPin) => {
      const list = map.get(key);
      if (list) list.push(city);
      else map.set(key, [city]);
    };

    world.cities.forEach((c) => {
      pushMap(citiesByRace, c.raceId, c);
      if (c.secondaryRaceId) pushMap(citiesByRace, c.secondaryRaceId, c);
      pushMap(citiesByEra, c.eraId, c);
      pushMap(citiesByIdeology, c.ideology, c);
      pushMap(citiesByReligion, c.religion, c);
      c.traditions.forEach((t) => pushMap(citiesByTradition, t, c));
      pushMap(citiesByElemental, c.elementalId, c);
    });

    const biomeCounts = new Map<string, number>();
    world.cells.forEach((cell) => {
      if (cell.isLand) {
        biomeCounts.set(cell.biome, (biomeCounts.get(cell.biome) || 0) + 1);
      }
    });

    return {
      raceSet,
      eraSet,
      ideologySet,
      religionSet,
      traditionSet,
      elementalSet,
      greatPlaceKindSet,
      citiesByRace,
      citiesByEra,
      citiesByIdeology,
      citiesByReligion,
      citiesByTradition,
      citiesByElemental,
      biomeCounts,
    };
  }, [world]);

  const categories = useMemo(
    () => [
      { id: 'symbols' as CatalogCategory, label: 'Канон и Обозначения' },
      { id: 'causality' as CatalogCategory, label: 'Причины и связи', count: `${CAUSALITY_LAWS.length}` },
      { id: 'continents' as CatalogCategory, label: 'Континенты', count: `${CONTINENT_ARCHETYPES.length}` },
      {
        id: 'great_places' as CatalogCategory,
        label: 'Великие места',
        count: `${worldIndex.greatPlaceKindSet.size}/${GREAT_PLACE_ARCHETYPES.length}`,
      },
      {
        id: 'races' as CatalogCategory,
        label: 'Расы',
        count: `${worldIndex.raceSet.size}/${RACES.length}`,
      },
      {
        id: 'eras' as CatalogCategory,
        label: 'Эпохи',
        count: `${worldIndex.eraSet.size}/${ERAS.length}`,
      },
      {
        id: 'ideologies' as CatalogCategory,
        label: 'Идеологии',
        count: `${worldIndex.ideologySet.size}/${IDEOLOGIES.length}`,
      },
      {
        id: 'religions' as CatalogCategory,
        label: 'Религии',
        count: `${worldIndex.religionSet.size}/${RELIGIONS.length}`,
      },
      {
        id: 'traditions' as CatalogCategory,
        label: 'Традиции',
        count: `${worldIndex.traditionSet.size}/${TRADITIONS.length}`,
      },
      {
        id: 'elementals' as CatalogCategory,
        label: '100 Стихий',
        count: `${worldIndex.elementalSet.size}/${ELEMENTALS.length}`,
      },
      { id: 'polities' as CatalogCategory, label: 'Политии и союзы' },
    ],
    [worldIndex]
  );

  const passesExistence = (exists: boolean) => {
    if (existenceFilter === 'manifested') return exists;
    if (existenceFilter === 'unmanifested') return !exists;
    return true;
  };

  const filteredElementals = useMemo(() => {
    return ELEMENTALS.filter((el) => {
      const exists = worldIndex.elementalSet.has(el.id);
      if (!passesExistence(exists)) return false;
      if (elemFamily !== 'all' && el.category !== elemFamily) return false;
      if (!q) return true;
      return (
        el.nameRu.toLowerCase().includes(q) ||
        el.nameEn.toLowerCase().includes(q) ||
        el.urbanTrait.toLowerCase().includes(q) ||
        el.epithet.toLowerCase().includes(q)
      );
    });
  }, [elemFamily, q, existenceFilter, worldIndex]);

  const causalityMatches = useMemo(() => {
    const map: Record<string, WorldCityPin[]> = {
      reserves: world.cities.filter(c=>c.traditions.includes('seed_banks')||c.traditions.includes('winter_stores')),
      guest_right: world.cities.filter(c=>c.traditions.includes('guest_right')),
      water_management: world.cities.filter(c=>c.traditions.includes('water_councils')||c.traditions.includes('flood_levees')),
      rebellion_catacombs: world.cities.filter((c) => c.rebellionScore >= 52),
      ocean_isolation: world.cities.filter(
        (c) => c.isolationLevel === 'isolated_ocean' || c.ideology === 'hermetic'
      ),
      dogma_underground: world.cities.filter(
        (c) =>
          c.causalHighlights.some((h) => h.id === 'c_dogma_clash') ||
          ((c.religion === 'ascetic' || c.ideology === 'theocracy') &&
            c.eraId !== 'tribal_dawn' &&
            c.ideology !== 'technocratic' &&
            c.religion !== 'rationalist' &&
            c.rebellionScore > 40)
      ),
      plague_quarantine: world.cities.filter(
        (c) =>
          c.causalHighlights.some((h) => h.id === 'c_plague') ||
          ['poison', 'death', 'corrupt', 'slime', 'mud'].includes(c.elementalId)
      ),
      trade_bridges: world.cities.filter(
        (c) =>
          c.causalHighlights.some((h) => h.id === 'c_trade_boom') ||
          (['mercantile', 'plutocracy', 'guild_republic'].includes(c.ideology) &&
            c.isolationLevel !== 'isolated_ocean')
      ),
      food_terraces: world.cities.filter(
        (c) =>
          c.causalHighlights.some((h) => h.id === 'c_food_security') ||
          c.terrain === 'mountain_pass' ||
          c.polityType === 'village' ||
          c.scale === 'metropolis' ||
          c.traditions.includes('terrace_farms')
      ),
      arcane_resonance: world.cities.filter(
        (c) =>
          c.causalHighlights.some((h) => h.id === 'c_arcane') ||
          ['magocracy', 'chronocracy'].includes(c.ideology) ||
          ['void_heresy', 'dream_cult'].includes(c.religion)
      ),
      interracial_symbiosis: world.cities.filter((c) => Boolean(c.secondaryRaceId)),
    };
    return map;
  }, [world.cities]);

  const renderCityLinks = (cities: WorldCityPin[] | undefined, prefix = 'В этом мире:') => {
    if (!cities || cities.length === 0) return null;
    return (
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] pt-1.5 border-t border-[#DFCEAA]">
        <span className="text-[#6B5A42] font-medium">{prefix}</span>
        <MoreCities cities={cities} limit={4} onNavigate={onNavigate}/>
      </div>
    );
  };

  const showExistenceBar = FILTERABLE_CATEGORIES.includes(category);

  return (
    <div className="max-w-[1320px] mx-auto px-3 sm:px-6 py-5 sm:py-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Navigation Index */}
        <aside className="lg:col-span-3 bg-[#FAF6EC] border border-[#D4C39C] rounded-xl p-3.5 space-y-3 lg:sticky lg:top-18">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#1B1610]">
              {translate("Вечный Каталог")}
            </h1>
            <p className="text-xs text-[#5C4B35] mt-0.5 leading-relaxed">
              Неизменный фундаментальный лор и законы механик, соотнесённые с тем, что реально возникло в мире{' '}
              <strong className="text-[#1B1610]">{world.worldName}</strong>.
            </p>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#6B5A42] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={translate("Поиск по канону...")}
              className="w-full min-h-[40px] sm:min-h-[34px] pl-8 pr-3 py-1.5 text-xs bg-[#F5ECD7] border border-[#CBB68B] rounded-lg focus:outline-none focus:border-[#854D0E]"
            />
          </div>

          <div className="space-y-3">
            {([{name:'География',ids:['continents','great_places','elementals']},{name:'Общество',ids:['races','eras','ideologies','religions','traditions','polities']},{name:'Механики',ids:['symbols','causality']}]).map(group=><div key={group.name}><h3 className="text-xs font-semibold uppercase tracking-wider text-[#6B5A42] mb-1">{translate(group.name)}</h3><div className="grid grid-cols-2 lg:grid-cols-1 gap-1">{categories.filter(cat=>group.ids.includes(cat.id)).map((cat) => {
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {setCategory(cat.id);setSearch('');setExistenceFilter('all');}}
                  className={`min-h-[40px] sm:min-h-[34px] flex items-center justify-between px-3 py-1.5 rounded-lg text-xs font-medium transition-colors text-left ${
                    active
                      ? 'bg-[#854D0E] text-white'
                      : 'bg-[#F5ECD7] text-[#1B1610] hover:bg-[#EDE0C4]'
                  }`}
                >
                  <span className="truncate">{translate(cat.label)}</span>
                  {cat.count && (
                    <span
                      className={`text-[11px] font-mono-tabular ml-1.5 shrink-0 ${
                        active ? 'text-amber-100' : 'text-[#6B5A42]'
                      }`}
                    >
                      {cat.count}
                    </span>
                  )}
                </button>
              );
            })}</div></div>)}
          </div>
        </aside>

        {/* Right Article Stage */}
        <section className="lg:col-span-9 bg-[#FAF6EC] border border-[#D4C39C] rounded-xl p-4 sm:p-6 space-y-6">
          {/* Existence Filter Bar for Canon vs World Manifestation */}
          {showExistenceBar && (
            <div className="p-3 rounded-xl bg-[#F5ECD7] border border-[#DECBA1] flex flex-wrap items-center justify-between gap-2.5">
              <div className="text-xs text-[#3B2F21]">
                <strong>Проявление в мире {world.worldName}:</strong> показан вечный Канон и отметка о том, что реально существует на текущей карте.
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: 'all' as ExistenceFilter, label: 'Весь Канон' },
                  { id: 'manifested' as ExistenceFilter, label: `Есть в ${world.worldName}` },
                  { id: 'unmanifested' as ExistenceFilter, label: 'Не возникло в мире' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setExistenceFilter(opt.id)}
                    className={`min-h-[36px] sm:min-h-[30px] px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                      existenceFilter === opt.id
                        ? 'bg-[#854D0E] text-white border-[#854D0E]'
                        : 'bg-[#FAF6EC] text-[#3B2F21] border-[#CBB68B] hover:bg-white'
                    }`}
                  >
                    {translate(opt.label)}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 1. CANON, SYMBOLS & MECHANICS */}
          {category === 'symbols' && (
            <div className="space-y-6">
              <div className="border-b border-[#E4D5B7] pb-4">
                <div className="text-xs text-[#6B5A42] flex items-center gap-1.5">
                  <Compass className="w-3.5 h-3.5 text-[#854D0E]" />
                  {translate("Фундаментальный лор, картография и законы Вселенной")}
                </div>
                <h2 className="font-display text-3xl font-bold text-[#1B1610] mt-1">
                  {translate("Канон мира, условные знаки и устройство механик")}
                </h2>
                <p className="text-sm text-[#5C4B35] mt-1">
                  Этот свод не меняется при пересоздании мира. Но рядом с каждым законом видны ссылки на то, как он проявился в текущем мире {world.worldName}.
                </p>
              </div>

              {/* World Emergence Law Summary */}
              <div className="p-4 rounded-xl bg-[#F5ECD7] border border-[#DECBA1] space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#1B1610]">
                  <BookOpen className="w-4 h-4 text-[#854D0E]" />
                  {WORLD_EMERGENCE_CANON_LORE.title}
                </div>
                <p className="text-xs text-[#3B2F21] leading-relaxed">
                  {WORLD_EMERGENCE_CANON_LORE.intro}
                </p>
                <ul className="space-y-1 text-xs text-[#5C4B35] list-disc pl-5">
                  {WORLD_EMERGENCE_CANON_LORE.rules.map((r, idx) => (
                    <li key={idx}>{r}</li>
                  ))}
                </ul>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
                  {[
                    {
                      label: 'Эпохи',
                      val: `${worldIndex.eraSet.size}/${ERAS.length}`,
                      cat: 'eras' as CatalogCategory,
                    },
                    {
                      label: 'Расы',
                      val: `${worldIndex.raceSet.size}/${RACES.length}`,
                      cat: 'races' as CatalogCategory,
                    },
                    {
                      label: 'Идеологии',
                      val: `${worldIndex.ideologySet.size}/${IDEOLOGIES.length}`,
                      cat: 'ideologies' as CatalogCategory,
                    },
                    {
                      label: 'Религии',
                      val: `${worldIndex.religionSet.size}/${RELIGIONS.length}`,
                      cat: 'religions' as CatalogCategory,
                    },
                    {
                      label: 'Традиции',
                      val: `${worldIndex.traditionSet.size}/${TRADITIONS.length}`,
                      cat: 'traditions' as CatalogCategory,
                    },
                    {
                      label: '100 Стихий',
                      val: `${worldIndex.elementalSet.size}/${ELEMENTALS.length}`,
                      cat: 'elementals' as CatalogCategory,
                    },
                    {
                      label: 'Великие места',
                      val: `${worldIndex.greatPlaceKindSet.size}/${GREAT_PLACE_ARCHETYPES.length}`,
                      cat: 'great_places' as CatalogCategory,
                    },
                    {
                      label: 'Города мира',
                      val: `${world.cities.length}`,
                      cat: 'polities' as CatalogCategory,
                    },
                  ].map((stat) => (
                    <button
                      key={translate(stat.label)}
                      type="button"
                      onClick={() => setCategory(stat.cat)}
                      className="p-2.5 rounded-lg bg-[#FAF6EC] border border-[#D4C39C] hover:border-[#854D0E] text-left transition-colors"
                    >
                      <div className="text-[11px] text-[#6B5A42]">{translate(stat.label)}</div>
                      <div className="text-base font-bold font-mono-tabular text-[#1B1610]">
                        {stat.val}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* System Mechanics Guides */}
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-[#1B1610]">
                  {translate("Как работают ключевые системы симуляции")}
                </h3>
                <div className="grid grid-cols-1 gap-3">
                  {SYSTEM_MECHANICS_GUIDE.map((guide) => (
                    <div
                      key={guide.id}
                      className="p-4 rounded-xl bg-[#F5ECD7] border border-[#DECBA1] space-y-2"
                    >
                      <div className="font-display text-xl font-bold text-[#1B1610]">
                        {guide.title}
                      </div>
                      <p className="text-xs text-[#5C4B35]">{guide.summary}</p>
                      <ul className="space-y-1 text-xs text-[#3B2F21] list-disc pl-5">
                        {guide.rules.map((rl, i) => (
                          <li key={i} className="leading-relaxed">
                            {rl}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>

              {/* World Map Icons */}
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-[#1B1610]">{translate("Знаки карты мира")}</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {WORLD_MAP_ICONS_CODEX.map((item) => (
                    <div
                      key={item.title}
                      className="p-3 rounded-lg bg-[#F5ECD7] border border-[#E0CFA8] flex items-start gap-3"
                    >
                      <div className="w-9 h-9 rounded-lg bg-[#FAF6EC] border border-[#CBB68B] flex items-center justify-center font-bold text-lg text-[#854D0E] shrink-0">
                        {item.symbol}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#1B1610]">{item.title}</div>
                        <p className="text-[11px] text-[#5C4B35] mt-0.5 leading-relaxed">
                          {item.desc}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* City Map Zones & Layers */}
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-[#1B1610]">
                  {translate("Зоны и слои на плане поселения")}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 text-xs">
                  {CITY_ZONES_CODEX.map((z) => (
                    <div
                      key={translate(z.name)}
                      className="p-2.5 rounded-lg bg-[#F5ECD7] border border-[#E0CFA8] flex items-center gap-2.5"
                    >
                      <span
                        className="w-4 h-4 rounded-xs border border-black/25 shrink-0"
                        style={{ backgroundColor: z.color }}
                      />
                      <div className="min-w-0">
                        <div className="font-semibold text-[#1B1610] truncate">{translate(z.name)}</div>
                        <div className="text-[11px] text-[#5C4B35] truncate">{z.desc}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Biomes & Terrains */}
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-[#1B1610]">
                  {translate("Биомы мира и природные ландшафты городов")}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 text-xs">
                  {Object.values(BIOMES).map((b) => {
                    const count = worldIndex.biomeCounts.get(b.id) || 0;
                    return (
                      <div
                        key={b.id}
                        className="p-2.5 rounded-lg bg-[#F5ECD7] border border-[#E0CFA8] flex items-start gap-2.5"
                      >
                        <span
                          className="w-4 h-4 rounded-xs border border-black/25 shrink-0 mt-0.5"
                          style={{ backgroundColor: b.color }}
                        />
                        <div className="min-w-0">
                          <div className="font-semibold text-[#1B1610]">{translate(b.name)}</div>
                          <div className="text-[11px] text-[#5C4B35]">{b.desc}</div>
                          {b.id !== 'deep_ocean' && b.id !== 'shallow_sea' && (
                            <div className="text-[10px] font-mono-tabular text-[#6B5A42] mt-0.5">
                              В мире {world.worldName}: {count} яч. суши
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 text-xs pt-2">
                  {TERRAINS.map((tr) => (
                    <div
                      key={tr.id}
                      className="p-2.5 rounded-lg bg-[#F5ECD7] border border-[#E0CFA8]"
                    >
                      <div className="font-semibold text-[#1B1610]">{translate(tr.name)}</div>
                      <div className="text-[11px] text-[#5C4B35] mt-0.5">{tr.desc}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 2. CAUSALITY RULES (Static Laws + Live World Examples) */}
          {category === 'causality' && (
            <div className="space-y-5">
              <div className="border-b border-[#E4D5B7] pb-4">
                <div className="text-xs text-[#6B5A42] flex items-center gap-1.5">
                  <GitBranch className="w-3.5 h-3.5 text-[#854D0E]" />
                  Постоянные законы симуляции и их проявления в мире {world.worldName}
                </div>
                <h2 className="font-display text-3xl font-bold text-[#1B1610] mt-1">
                  Причинно-следственные связи ({CAUSALITY_LAWS.length})
                </h2>
                <p className="text-sm text-[#5C4B35] mt-1">
                  История, география и политическое напряжение неизменно перестраивают облик поселений по единым правилам Вселенной.
                </p>
              </div>

              <div className="space-y-3">
                {CAUSALITY_LAWS.filter(
                  (m) => matchText(m.title) || matchText(m.trigger) || matchText(m.effect)
                ).map((m) => {
                  const matchedCities = causalityMatches[m.id] || [];
                  return (
                    <div
                      key={m.id}
                      className="p-4 rounded-xl bg-[#F5ECD7] border border-[#DECBA1] space-y-2.5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <h3 className="font-display text-xl font-bold text-[#1B1610]">{m.title}</h3>
                        {renderManifestBadge(
                          matchedCities.length > 0,
                          world.worldName,
                          matchedCities.length > 0 ? `${matchedCities.length} посел.` : undefined
                        )}
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs pt-1">
                        <div>
                          <div className="font-semibold text-[#854D0E]">{translate("Причина (Условие)")}</div>
                          <p className="text-[#3B2F21] mt-0.5 leading-relaxed">{m.trigger}</p>
                        </div>
                        <div>
                          <div className="font-semibold text-[#9A3412]">{translate("Следствие")}</div>
                          <p className="text-[#3B2F21] mt-0.5 leading-relaxed">{m.effect}</p>
                        </div>
                        <div>
                          <div className="font-semibold text-[#0F766E]">{translate("Отражение на карте")}</div>
                          <p className="text-[#3B2F21] mt-0.5 leading-relaxed">{m.mapSignal}</p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#DFCEAA] text-xs">
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                          <span className="text-[#6B5A42]">
                            Срабатывает в мире {world.worldName}:
                          </span>
                          {matchedCities.length > 0 ? (
                            <MoreCities cities={matchedCities} limit={4} onNavigate={onNavigate}/>
                          ) : (
                            <span className="text-[#6B5A42] italic">
                              В текущем мире ни одно поселение не достигло порога
                            </span>
                          )}
                        </div>
                        <CrossLink
                          tone="indigo"
                          label="К разделу канона"
                          onClick={() => setCategory(m.linkedCategory)}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 3. CONTINENTS & SUNDERING (Static Archetypes + World Embodiment) */}
          {category === 'continents' && (
            <div className="space-y-5">
              <div className="border-b border-[#E4D5B7] pb-4">
                <div className="text-xs text-[#6B5A42] flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-[#854D0E]" />
                  Фундаментальная география и тектонический раскол
                </div>
                <h2 className="font-display text-3xl font-bold text-[#1B1610] mt-1">
                  Канонические континенты и механика Раскола
                </h2>
                <p className="text-sm text-[#5C4B35] mt-1">{SUNDERING_MECHANICS_LORE.summary}</p>
              </div>

              <div className="p-4 rounded-xl bg-[#F5ECD7] border border-[#DECBA1] space-y-2">
                <div className="text-sm font-semibold text-[#1B1610]">
                  {SUNDERING_MECHANICS_LORE.title}
                </div>
                <ul className="space-y-1 text-xs text-[#3B2F21] list-disc pl-5">
                  {SUNDERING_MECHANICS_LORE.rules.map((r, i) => (
                    <li key={i} className="leading-relaxed">
                      {r}
                    </li>
                  ))}
                </ul>
                <div className="p-2.5 rounded-lg bg-[#FAF6EC] border border-[#E0CFA8] text-xs text-[#713F12] mt-2">
                  <strong>Хроника текущего мира {world.worldName}:</strong> {world.sunderingNote}
                </div>
              </div>

              <div className="space-y-4">
                {CONTINENT_ARCHETYPES.filter(
                  (a) => matchText(a.title) || matchText(a.tectonicLore) || matchText(a.mechanicRule)
                ).map((arch) => {
                  const cont = world.continents.find((c) => c.id === arch.continentIdMatch);
                  const citiesHere = cont
                    ? world.cities.filter((c) => c.continentId === cont.id)
                    : [];
                  const gpHere = cont
                    ? world.greatPlaces.filter((g) => g.continentId === cont.id)
                    : [];
                  return (
                    <div
                      key={arch.id}
                      className="p-4 rounded-xl bg-[#F5ECD7] border border-[#DECBA1] space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="text-xs font-medium text-[#854D0E]">
                            Канонический архетип · {arch.isolationType}
                          </div>
                          <h3 className="font-display text-2xl font-bold text-[#1B1610] mt-0.5">
                            {arch.title}
                          </h3>
                        </div>
                        {cont && (
                          <button
                            type="button"
                            onClick={() =>
                              onNavigate({ tab: 'world', focusContinentId: cont.id })
                            }
                            className="min-h-[38px] px-3 py-1.5 text-xs font-medium bg-[#FAF6EC] border border-[#CBB68B] rounded-lg hover:bg-white text-[#1B1610]"
                          >
                            Показать на карте {world.worldName}
                          </button>
                        )}
                      </div>

                      <p className="text-xs text-[#3B2F21] leading-relaxed">
                        <strong>Фундаментальный лор:</strong> {arch.tectonicLore}
                      </p>
                      <p className="text-xs text-[#3B2F21] leading-relaxed">
                        <strong>Закон механики:</strong> {arch.mechanicRule}
                      </p>
                      <p className="text-xs text-[#5C4B35] leading-relaxed">
                        <strong>Типичный облик культур:</strong> {arch.culturalTendency}
                      </p>

                      {cont && (
                        <div className="p-3 rounded-lg bg-[#FAF6EC] border border-[#DFCEAA] space-y-2 text-xs">
                          <div className="font-semibold text-[#1B1610] flex items-center gap-2">
                            <span
                              className="w-3 h-3 rounded-xs shrink-0"
                              style={{ backgroundColor: cont.color }}
                            />
                            Проявление в мире {world.worldName}: {translate(cont.name)} ({cont.separationEra})
                          </div>
                          <p className="text-[#5C4B35]">{cont.separationCause}</p>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                            <span className="text-[#6B5A42]">Поселения ({citiesHere.length}):</span>
                            <MoreCities cities={citiesHere} limit={6} onNavigate={onNavigate}/>
                          </div>
                          {gpHere.length > 0 && (
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                              <span className="text-[#6B5A42]">Великие места:</span>
                              {gpHere.map((g) => (
                                <CrossLink
                                  key={g.id}
                                  tone="rust"
                                  label={`${translate(g.name)} (${translate(g.statusLabel)})`}
                                  onClick={() =>
                                    g.status === 'lost'
                                      ? onNavigate({ tab: 'history', category: 'great_place' })
                                      : onNavigate({ tab: 'world', focusGreatPlaceId: g.id })
                                  }
                                />
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 4. GREAT PLACES (12 Static Archetypes + Current World Instances) */}
          {category === 'great_places' && (
            <div className="space-y-5">
              <div className="border-b border-[#E4D5B7] pb-4">
                <div className="text-xs text-[#6B5A42] flex items-center gap-1.5">
                  <Landmark className="w-3.5 h-3.5 text-[#854D0E]" />
                  {GREAT_PLACE_ARCHETYPES.length} архетипов древних чудес вне городских стен
                </div>
                <h2 className="font-display text-3xl font-bold text-[#1B1610] mt-1">
                  Великие места Канона ({worldIndex.greatPlaceKindSet.size} из{' '}
                  {GREAT_PLACE_ARCHETYPES.length} в мире {world.worldName})
                </h2>
                <p className="text-sm text-[#5C4B35] mt-1">
                  Не каждое древнее чудо возникает в отдельно взятом мире. Те, что возникли, могут сохраниться, обратиться в руины или остаться только в летописях.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
                {(Object.keys(GREAT_PLACE_STATUS_LORE) as ('intact' | 'ruined' | 'lost')[]).map(
                  (st) => (
                    <div
                      key={st}
                      className="p-2.5 rounded-lg bg-[#F5ECD7] border border-[#E0CFA8]"
                    >
                      <div className="font-semibold text-[#1B1610]">
                        {GREAT_PLACE_STATUS_LORE[st].label}
                      </div>
                      <p className="text-[11px] text-[#5C4B35] mt-0.5">
                        {GREAT_PLACE_STATUS_LORE[st].desc}
                      </p>
                    </div>
                  )
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {GREAT_PLACE_ARCHETYPES.filter((arch) => {
                  const instance = world.greatPlaces.find((g) => g.kind === arch.kind);
                  if (!passesExistence(Boolean(instance))) return false;
                  return (
                    matchText(arch.name) ||
                    matchText(arch.canonicalLore) ||
                    matchText(arch.categoryLabel) ||
                    matchText(arch.mechanicAura)
                  );
                }).map((arch) => {
                  const gp = world.greatPlaces.find((g) => g.kind === arch.kind);
                  const isSelected = Boolean(gp && initialItemId === gp.id) || initialItemId === arch.kind;
                  const elem = gp ? getElemental(gp.elementalId) : null;
                  const race = gp ? RACES.find((r) => r.id === gp.builderRaceId) : null;
                  const cont = gp ? world.continents.find((c) => c.id === gp.continentId) : null;

                  return (
                    <div
                      key={arch.kind}
                      className={`p-4 rounded-xl border space-y-2.5 ${
                        isSelected
                          ? 'bg-[#EFE1C0] border-[#854D0E]'
                          : 'bg-[#F5ECD7] border-[#DECBA1]'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="text-[11px] font-semibold text-[#854D0E]">
                            {arch.categoryLabel}
                          </div>
                          <h3 className="font-display text-xl font-bold text-[#1B1610] mt-0.5">
                            {translate(arch.name)}
                          </h3>
                        </div>
                        {renderManifestBadge(Boolean(gp), world.worldName, gp?.statusLabel)}
                      </div>

                      <p className="text-xs text-[#3B2F21] leading-relaxed">
                        {arch.canonicalLore}
                      </p>
                      <div className="text-[11px] text-[#5C4B35]">
                        <strong>Зодчие канона:</strong> {arch.builderLore}
                      </div>
                      <div className="text-[11px] text-[#713F12] bg-[#FAF6EC] p-2 rounded-lg border border-[#E0CFA8]">
                        <strong>Механика ауры:</strong> {arch.mechanicAura}
                      </div>

                      {gp && (
                        <div className="p-2.5 rounded-lg bg-[#FAF6EC] border border-[#DFCEAA] space-y-1.5 text-xs">
                          <div className="flex items-center justify-between text-[11px] text-[#5C4B35]">
                            <span>Судьба в мире {world.worldName}:</span>
                            <span className="font-mono-tabular">
                              {gp.builtYear} г.{gp.lostYear ? ` — †${gp.lostYear} г.` : ''}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#3B2F21] italic">{gp.historyNote}</p>
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-1">
                            {race && (
                              <CrossLink
                                prefix="Зодчие:"
                                label={translate(race.pluralName)}
                                tone="indigo"
                                onClick={() =>
                                  onNavigate({
                                    tab: 'catalog',
                                    category: 'races',
                                    itemId: race.id,
                                  })
                                }
                              />
                            )}
                            {elem && (
                              <CrossLink
                                prefix="Стихия:"
                                label={translate(elem.nameRu)}
                                tone="emerald"
                                onClick={() =>
                                  onNavigate({
                                    tab: 'catalog',
                                    category: 'elementals',
                                    itemId: elem.id,
                                  })
                                }
                              />
                            )}
                            {cont && (
                              <CrossLink
                                label={translate(cont.label)}
                                onClick={() =>
                                  onNavigate({ tab: 'world', focusContinentId: cont.id })
                                }
                              />
                            )}
                            {gp.status !== 'lost' ? (
                              <CrossLink
                                label="На карте мира"
                                tone="rust"
                                onClick={() =>
                                  onNavigate({ tab: 'world', focusGreatPlaceId: gp.id })
                                }
                              />
                            ) : (
                              <CrossLink
                                label="Читать в Истории"
                                tone="rust"
                                onClick={() =>
                                  onNavigate({ tab: 'history', category: 'great_place' })
                                }
                              />
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 5. RACES */}
          {category === 'races' && (
            <div className="space-y-4">
              <div className="border-b border-[#E4D5B7] pb-4">
                <div className="text-xs text-[#6B5A42] flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-[#854D0E]" />
                  Все народы Вселенной и их расселение в мире {world.worldName}
                </div>
                <h2 className="font-display text-3xl font-bold text-[#1B1610] mt-1">
                  Расы Канона ({worldIndex.raceSet.size} из {RACES.length} в мире {world.worldName})
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {RACES.filter((r) => {
                  const exists = worldIndex.raceSet.has(r.id);
                  if (!passesExistence(exists)) return false;
                  return matchText(r.name) || matchText(r.desc) || matchText(r.synergyTrait);
                }).map((r) => {
                  const exists = worldIndex.raceSet.has(r.id);
                  const citiesWithRace = worldIndex.citiesByRace.get(r.id);
                  return (
                    <div
                      key={r.id}
                      className={`p-4 rounded-xl border space-y-2.5 ${
                        initialItemId === r.id
                          ? 'bg-[#EFE1C0] border-[#854D0E]'
                          : 'bg-[#F5ECD7] border-[#DECBA1]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="mb-1">
                            {renderManifestBadge(exists, world.worldName)}
                          </div>
                          <h3 className="font-display text-2xl font-bold text-[#1B1610]">{translate(r.name)}</h3>
                          <div className="text-[11px] text-[#6B5A42]">
                            Бонус к науке: {r.scienceBonus >= 0 ? `+${r.scienceBonus}` : r.scienceBonus}
                          </div>
                        </div>
                        {editable&&<button
                          type="button"
                          disabled={!editable}
                          title={!editable ? "Доступно в песочнице" : undefined}
                          onClick={() => onNavigate({ tab: 'city', applyRaceId: r.id })}
                          className="disabled:opacity-40 disabled:cursor-not-allowed min-h-[34px] px-2.5 py-1 text-[11px] font-semibold bg-[#854D0E] text-white rounded-md hover:bg-[#713F12] shrink-0"
                        >
                          {translate("Заселить город")}
                        </button>}
                      </div>
                      <p className="text-xs text-[#3B2F21] leading-relaxed">{r.desc}</p>
                      <p className="text-xs text-[#5C4B35] leading-relaxed">{r.synergyTrait}</p>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] pt-1 border-t border-[#DFCEAA]">
                        {r.preferredIdeologies.slice(0, 2).map((idId) => {
                          const meta = IDEOLOGIES.find((i) => i.id === idId);
                          if (!meta) return null;
                          return (
                            <CrossLink
                              key={idId}
                              tone="indigo"
                              label={translate(meta.shortName)}
                              onClick={() =>
                                onNavigate({ tab: 'catalog', category: 'ideologies', itemId: idId })
                              }
                            />
                          );
                        })}
                        {r.preferredReligions.slice(0, 2).map((relId) => {
                          const meta = RELIGIONS.find((rl) => rl.id === relId);
                          if (!meta) return null;
                          return (
                            <CrossLink
                              key={relId}
                              tone="rust"
                              label={translate(meta.shortName)}
                              onClick={() =>
                                onNavigate({
                                  tab: 'scriptures',
                                  religionId: relId,
                                  raceId: r.id,
                                  elementalId: r.preferredElementals[0],
                                })
                              }
                            />
                          );
                        })}
                      </div>

                      {renderCityLinks(citiesWithRace, 'Обитают в городах:')}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 6. ERAS */}
          {category === 'eras' && (
            <div className="space-y-4">
              <div className="border-b border-[#E4D5B7] pb-4">
                <h2 className="font-display text-3xl font-bold text-[#1B1610]">
                  Эпохи Канона ({worldIndex.eraSet.size} из {ERAS.length} в мире {world.worldName})
                </h2>
                <p className="text-sm text-[#5C4B35] mt-1">
                  Каждая эра задаёт укрепления, доступность академий, гимн и плотность кварталов. Не все эпохи пробудились в конкретном мире.
                </p>
              </div>
              <div className="space-y-3">
                {ERAS.filter((er) => {
                  const exists = worldIndex.eraSet.has(er.id);
                  if (!passesExistence(exists)) return false;
                  return matchText(er.name) || matchText(er.desc) || matchText(er.wallUpgrade);
                }).map((er) => {
                  const exists = worldIndex.eraSet.has(er.id);
                  const citiesHere = worldIndex.citiesByEra.get(er.id);
                  return (
                    <div
                      key={er.id}
                      className={`p-4 rounded-xl border space-y-2 ${
                        initialItemId === er.id
                          ? 'bg-[#EFE1C0] border-[#854D0E]'
                          : 'bg-[#F5ECD7] border-[#DECBA1]'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            {renderManifestBadge(exists, world.worldName)}
                            <span className="text-xs font-semibold text-[#854D0E]">
                              {er.yearsSpan} ·{' '}
                              {er.scienceUnlocked ? 'Наука открыта' : 'Дописьменный уклад'}
                            </span>
                          </div>
                          <h3 className="font-display text-2xl font-bold text-[#1B1610]">
                            {translate(er.name)}
                          </h3>
                          <p className="text-xs text-[#3B2F21]">{er.desc}</p>
                          <div className="text-[11px] text-[#5C4B35]">
                            <strong>{translate("Фортификация:")}</strong> {er.wallUpgrade}
                          </div>
                        </div>
                        {editable&&<button
                          type="button"
                          disabled={!editable}
                          title={!editable ? "Доступно в песочнице" : undefined}
                          onClick={() => onNavigate({ tab: 'city', applyEraId: er.id })}
                          className="disabled:opacity-40 disabled:cursor-not-allowed min-h-[38px] px-3.5 py-1.5 text-xs font-semibold bg-[#854D0E] text-white rounded-lg hover:bg-[#713F12] shrink-0"
                        >
                          {translate("Перенести город в эпоху")}
                        </button>}
                      </div>
                      {renderCityLinks(citiesHere, 'Поселения этой эпохи:')}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 7. IDEOLOGIES */}
          {category === 'ideologies' && (
            <div className="space-y-4">
              <div className="border-b border-[#E4D5B7] pb-4">
                <h2 className="font-display text-3xl font-bold text-[#1B1610]">
                  Идеологии Канона ({worldIndex.ideologySet.size} из {IDEOLOGIES.length} в мире{' '}
                  {world.worldName})
                </h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {IDEOLOGIES.filter((i) => {
                  const exists = worldIndex.ideologySet.has(i.id);
                  if (!passesExistence(exists)) return false;
                  return matchText(i.name) || matchText(i.mapEffect) || matchText(i.subtitle);
                }).map((item) => {
                  const exists = worldIndex.ideologySet.has(item.id);
                  const citiesHere = worldIndex.citiesByIdeology.get(item.id);
                  return (
                    <div
                      key={item.id}
                      className={`p-4 rounded-xl border space-y-2 ${
                        initialItemId === item.id
                          ? 'bg-[#EFE1C0] border-[#1E40AF]'
                          : 'bg-[#F5ECD7] border-[#DECBA1]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="mb-1">
                            {renderManifestBadge(exists, world.worldName)}
                          </div>
                          <div className="text-[11px] text-[#1E40AF] font-semibold">
                            Геометрия: {item.topologyGroup} · Наука:{' '}
                            {item.scienceModifier >= 0
                              ? `+${item.scienceModifier}`
                              : item.scienceModifier}
                          </div>
                          <h3 className="font-display text-xl font-bold text-[#1B1610]">
                            {translate(item.name)}
                          </h3>
                        </div>
                        {editable&&<button
                          type="button"
                          disabled={!editable}
                          title={!editable ? "Доступно в песочнице" : undefined}
                          onClick={() => onNavigate({ tab: 'city', applyIdeology: item.id })}
                          className="disabled:opacity-40 disabled:cursor-not-allowed min-h-[34px] px-2.5 py-1 text-[11px] font-semibold bg-[#1E40AF] text-white rounded-md hover:bg-[#1E3A8A] shrink-0"
                        >
                          {translate("Применить")}
                        </button>}
                      </div>
                      <p className="text-xs italic text-[#5C4B35]">{item.subtitle}</p>
                      <p className="text-xs text-[#3B2F21] leading-relaxed">{item.mapEffect}</p>
                      {renderCityLinks(citiesHere, 'Принята в городах:')}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 8. RELIGIONS */}
          {category === 'religions' && (
            <div className="space-y-4">
              <div className="border-b border-[#E4D5B7] pb-4">
                <h2 className="font-display text-3xl font-bold text-[#1B1610]">
                  Религии Канона ({worldIndex.religionSet.size} из {RELIGIONS.length} в мире{' '}
                  {world.worldName})
                </h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {RELIGIONS.filter((r) => {
                  const exists = worldIndex.religionSet.has(r.id);
                  if (!passesExistence(exists)) return false;
                  return matchText(r.name) || matchText(r.mapEffect) || matchText(r.subtitle);
                }).map((item) => {
                  const exists = worldIndex.religionSet.has(item.id);
                  const citiesHere = worldIndex.citiesByReligion.get(item.id);
                  return (
                    <div
                      key={item.id}
                      className={`p-4 rounded-xl border space-y-2.5 ${
                        initialItemId === item.id
                          ? 'bg-[#EFE1C0] border-[#9A3412]'
                          : 'bg-[#F5ECD7] border-[#DECBA1]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="mb-1">
                            {renderManifestBadge(exists, world.worldName)}
                          </div>
                          <h3 className="font-display text-xl font-bold text-[#1B1610]">
                            {translate(item.name)}
                          </h3>
                          <p className="text-[11px] italic text-[#5C4B35]">{item.subtitle}</p>
                        </div>
                        {editable&&<button
                          type="button"
                          disabled={!editable}
                          title={!editable ? "Доступно в песочнице" : undefined}
                          onClick={() => onNavigate({ tab: 'city', applyReligion: item.id })}
                          className="disabled:opacity-40 disabled:cursor-not-allowed min-h-[34px] px-2.5 py-1 text-[11px] font-semibold bg-[#9A3412] text-white rounded-md hover:bg-[#7C2D12] shrink-0"
                        >
                          {translate("Применить")}
                        </button>}
                      </div>
                      <p className="text-xs text-[#3B2F21] leading-relaxed">{item.mapEffect}</p>
                      <div className="pt-1 border-t border-[#DFCEAA]">
                        <CrossLink
                          label="Читать священные писания этой веры"
                          tone="rust"
                          onClick={() => onNavigate({ tab: 'scriptures', religionId: item.id })}
                        />
                      </div>
                      {renderCityLinks(citiesHere, 'Исповедуется в:')}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 9. TRADITIONS */}
          {category === 'traditions' && (
            <div className="space-y-4">
              <div className="border-b border-[#E4D5B7] pb-4">
                <h2 className="font-display text-3xl font-bold text-[#1B1610]">
                  Градостроительные традиции ({worldIndex.traditionSet.size} из{' '}
                  {TRADITIONS.length} в мире {world.worldName})
                </h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {TRADITIONS.filter((t) => {
                  const exists = worldIndex.traditionSet.has(t.id);
                  if (!passesExistence(exists)) return false;
                  return matchText(t.name) || matchText(t.mapEffect);
                }).map((t) => {
                  const exists = worldIndex.traditionSet.has(t.id);
                  const citiesHere = worldIndex.citiesByTradition.get(t.id);
                  return (
                    <div
                      key={t.id}
                      className={`p-4 rounded-xl border space-y-2 ${
                        initialItemId === t.id
                          ? 'bg-[#EFE1C0] border-[#0F766E]'
                          : 'bg-[#F5ECD7] border-[#DECBA1]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="mb-1">
                            {renderManifestBadge(exists, world.worldName)}
                          </div>
                          <h3 className="font-display text-xl font-bold text-[#1B1610]">
                            {translate(t.name)}
                          </h3>
                        </div>
                        {editable&&<button
                          type="button"
                          disabled={!editable}
                          title={!editable ? "Доступно в песочнице" : undefined}
                          onClick={() => onNavigate({ tab: 'city', applyTradition: t.id })}
                          className="disabled:opacity-40 disabled:cursor-not-allowed min-h-[34px] px-2.5 py-1 text-[11px] font-semibold bg-[#0F766E] text-white rounded-md hover:bg-[#115E59] shrink-0"
                        >
                          {translate("Добавить в город")}
                        </button>}
                      </div>
                      <p className="text-xs text-[#3B2F21] leading-relaxed">{t.mapEffect}</p>
                      {renderCityLinks(citiesHere, 'Построено в:')}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 10. 100 ELEMENTALS */}
          {category === 'elementals' && (
            <div className="space-y-5">
              <div className="border-b border-[#E4D5B7] pb-4 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <div className="text-xs text-[#6B5A42] flex items-center gap-1.5">
                    <Flame className="w-3.5 h-3.5 text-[#854D0E]" />
                    Неизменный кодекс ста первосил Вселенной
                  </div>
                  <h2 className="font-display text-3xl font-bold text-[#1B1610] mt-1">
                    100 Стихий ({worldIndex.elementalSet.size} пробуждены в {world.worldName} · показано {filteredElementals.length})
                  </h2>
                </div>
                <select
                  value={elemFamily}
                  onChange={(e) => setElemFamily(e.target.value as ElementalCategory | 'all')}
                  className="min-h-[38px] px-3 py-1.5 text-xs font-medium bg-[#F5ECD7] border border-[#CBB68B] rounded-lg text-[#1B1610]"
                >
                  <option value="all">{translate("Все семейства стихий")}</option>
                  {ELEMENTAL_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {translate(c.name)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filteredElementals.map((el) => {
                  const exists = worldIndex.elementalSet.has(el.id);
                  const citiesHere = worldIndex.citiesByElemental.get(el.id);
                  return (
                    <div
                      key={el.id}
                      className={`p-3.5 rounded-xl border space-y-2 ${
                        initialItemId === el.id
                          ? 'bg-[#EFE1C0] border-[#854D0E]'
                          : 'bg-[#F5ECD7] border-[#DECBA1]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="mb-1">
                            {renderManifestBadge(exists, world.worldName)}
                          </div>
                          <div className="text-xs font-semibold text-[#1B1610] flex items-center gap-2">
                            <span
                              className="w-3 h-3 rounded-xs shrink-0"
                              style={{ backgroundColor: el.color }}
                            />
                            {translate(el.nameRu)} ({el.nameEn})
                          </div>
                          <div className="text-[11px] italic text-[#6B5A42] mt-0.5">
                            {el.epithet}
                          </div>
                        </div>
                        {editable&&<button
                          type="button"
                          disabled={!editable}
                          title={!editable ? "Доступно в песочнице" : undefined}
                          onClick={() => onNavigate({ tab: 'city', applyElementalId: el.id })}
                          className="min-h-[32px] px-2.5 py-1 text-[11px] font-semibold bg-[#1B1610] text-white rounded-md hover:bg-[#3B2F21] shrink-0"
                        >
                          {translate("В город")}
                        </button>}
                      </div>
                      <p className="text-xs text-[#3B2F21] leading-relaxed">{el.urbanTrait}</p>
                      <div className="text-[11px] text-[#5C4B35]">
                        {translate("Родной биом:")} <strong>{translate(BIOMES[el.biomeAffinity].name)}</strong>
                      </div>
                      {renderCityLinks(citiesHere, 'Почитается в городах:')}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 11. POLITIES, ALLIANCES & TRADE ROUTES */}
          {category === 'polities' && (
            <div className="space-y-6">
              <div className="border-b border-[#E4D5B7] pb-4">
                <h2 className="font-display text-3xl font-bold text-[#1B1610]">
                  Политические формы Канона, Альянсы и Пути мира {world.worldName}
                </h2>
                <p className="text-sm text-[#5C4B35] mt-1">
                  Канонические типы государственности и их живые объединения на текущей карте.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(Object.keys(POLITY_LABELS) as (keyof typeof POLITY_LABELS)[]).map((pt) => {
                  const sampleCities = world.cities.filter((c) => c.polityType === pt);
                  return (
                    <div
                      key={pt}
                      className="p-3.5 rounded-xl bg-[#F5ECD7] border border-[#DECBA1] space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-display text-xl font-bold text-[#1B1610]">
                          {POLITY_LABELS[pt].name}
                        </h3>
                        {editable&&<button
                          type="button"
                          disabled={!editable}
                          title={!editable ? "Доступно в песочнице" : undefined}
                          onClick={() => onNavigate({ tab: 'city', applyPolityType: pt })}
                          className="min-h-[32px] px-2.5 py-1 text-[11px] font-semibold bg-[#854D0E] text-white rounded-md"
                        >
                          {translate("Выбрать")}
                        </button>}
                      </div>
                      <p className="text-xs text-[#3B2F21]">{POLITY_LABELS[pt].desc}</p>
                      {renderCityLinks(sampleCities, `Примеры (${sampleCities.length}):`)}
                    </div>
                  );
                })}
              </div>

              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-[#1B1610]">
                  Действующие альянсы мира {world.worldName} ({world.alliances.length})
                </h3>
                {world.alliances.map((al) => (
                  <div
                    key={al.id}
                    className="p-3.5 rounded-xl bg-[#F5ECD7] border border-[#DECBA1] space-y-1.5 text-xs"
                  >
                    <div className="font-semibold text-[#1B1610] flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-xs"
                        style={{ backgroundColor: al.color }}
                      />
                      {translate(al.name)} · {translate(al.kindLabel)}
                    </div>
                    <p className="text-[#3B2F21]">{al.treatyText}</p>
                    <div className="flex flex-wrap gap-x-3 gap-y-1 pt-1">
                      <span className="text-[#6B5A42]">{translate("Участники:")}</span>
                      {al.memberCityIds.map((id) => {
                        const pin = world.cities.find((c) => c.id === id);
                        if (!pin) return null;
                        return (
                          <CrossLink
                            key={id}
                            label={translate(pin.name)}
                            onClick={() => onNavigate({ tab: 'world', focusCityId: pin.id })}
                          />
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-[#1B1610]">
                  Торговые пути и морские барьеры ({world.tradeRoutes.length})
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {world.tradeRoutes.map((rt) => (
                    <div
                      key={rt.id}
                      className="p-3 rounded-lg bg-[#F5ECD7] border border-[#DECBA1] text-xs space-y-1"
                    >
                      <div className="font-semibold text-[#1B1610]">
                        {translate(rt.name)}{' '}
                        {rt.blockedByIsolation && (
                          <span className="text-[#9A3412]">(Перекрыт океаном)</span>
                        )}
                      </div>
                      <p className="text-[#5C4B35]">{rt.goods}</p>{rt.shipments?.length?<p className="text-[11px]">Перевезено: {rt.shipments.reduce((sum,s)=>sum+s.quantity,0).toLocaleString("ru-RU")} ед. · лимит {rt.capacity} ед.</p>:null}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
