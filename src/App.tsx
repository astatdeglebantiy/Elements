import React, { useEffect, useMemo, useState } from 'react';
import {
  CityConfig,
  CityScaleId,
  EraId,
  IdeologyId,
  LayerVisibility,
  MapThemeId,
  PolityType,
  ReligionId,
  TerrainId,
  TraditionId,
} from './types/city';
import { HistoryEventCategory, WorldCityPin } from './types/world';
import { AppTab, CatalogCategory, NavTarget } from './types/navigation';
import {
  ERAS,
  IDEOLOGIES,
  POLITY_LABELS,
  RACES,
  RELIGIONS,
  SCALES,
  TERRAINS,
  TRADITIONS,
} from './data/doctrines';
import { ELEMENTALS, getElemental } from './data/elementals';
import { generateCity } from './engine/cityGenerator';
import { generateCityName } from './engine/nameGenerator';
import { generateWorld } from './engine/worldGenerator';
import { generateWorldHistory } from './engine/historyGenerator';
import { CityMapCanvas } from './components/CityMapCanvas';
import { ControlDeck } from './components/ControlDeck';
import { WorldMapView } from './components/WorldMapView';
import { HistoryView } from './components/HistoryView';
import { ScriptureView } from './components/ScriptureView';
import { CatalogView } from './components/CatalogView';
import { ArchiveView } from './components/ArchiveView';
import { CrossLink } from './components/CrossLink';
import { Bookmark, BookOpen, Compass, Globe, Map as MapIcon, ScrollText } from 'lucide-react';

const STORAGE_KEY = 'atlas_elemental_saved_v2';

const DEFAULT_LAYERS: LayerVisibility = {
  contours: true,
  water: true,
  zoning: true,
  buildings: true,
  streets: true,
  walls: true,
  sacredAxes: true,
  underground: true,
  elemental: true,
  labels: true,
};

function normalizeConfig(raw: Partial<CityConfig>): CityConfig {
  return {
    id: raw.id || `city_${Date.now()}`,
    name: raw.name || 'Аурелиополь',
    seed: typeof raw.seed === 'number' ? raw.seed : 1047,
    polityType: raw.polityType || 'city',
    eraId: raw.eraId || 'feudal_stone',
    raceId: raw.raceId || 'humans',
    secondaryRaceId: raw.secondaryRaceId,
    ideology: raw.ideology || 'imperial',
    religion: raw.religion || 'solar',
    traditions: Array.isArray(raw.traditions) ? raw.traditions : ['bastions'],
    terrain: raw.terrain || 'river_valley',
    scale: raw.scale || 'free_city',
    elementalId: raw.elementalId || 'solar',
    regionId: raw.regionId ?? null,
    regionName: raw.regionName,
    continentId: raw.continentId,
    continentName: raw.continentName,
    isolationLevel: raw.isolationLevel,
    rebellionBoost: raw.rebellionBoost,
    anthemStyleOverride: raw.anthemStyleOverride,
  };
}

function pinToConfig(pin: WorldCityPin): CityConfig {
  return {
    id: pin.id,
    name: pin.name,
    seed: pin.seed,
    polityType: pin.polityType,
    eraId: pin.eraId,
    raceId: pin.raceId,
    secondaryRaceId: pin.secondaryRaceId,
    ideology: pin.ideology,
    religion: pin.religion,
    traditions: pin.traditions,
    terrain: pin.terrain,
    scale: pin.scale,
    elementalId: pin.elementalId,
    regionId: pin.regionId,
    regionName: pin.regionName,
    continentId: pin.continentId,
    continentName: pin.continentName,
    isolationLevel: pin.isolationLevel,
  };
}

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('world');
  const [themeId, setThemeId] = useState<MapThemeId>('parchment');
  const [layers, setLayers] = useState<LayerVisibility>(DEFAULT_LAYERS);

  // Cross-linking focus states
  const [catalogCat, setCatalogCat] = useState<CatalogCategory>('symbols');
  const [catalogItemId, setCatalogItemId] = useState<string | undefined>(undefined);
  const [scriptureTarget, setScriptureTarget] = useState<{
    religionId: ReligionId;
    elementalId?: string;
    raceId?: string;
  } | null>(null);
  const [worldFocus, setWorldFocus] = useState<{
    cityId?: string;
    greatPlaceId?: string;
    continentId?: string;
  }>({});
  const [historyCat, setHistoryCat] = useState<HistoryEventCategory | 'all'>('all');

  const [worldSeed, setWorldSeed] = useState<number>(3084);
  const world = useMemo(() => generateWorld(worldSeed), [worldSeed]);
  const worldChronicle = useMemo(() => generateWorldHistory(world), [world]);

  const [config, setConfig] = useState<CityConfig>(() => {
    const initWorld = generateWorld(3084);
    const firstCity = initWorld.cities[0];
    return firstCity
      ? pinToConfig(firstCity)
      : {
          id: 'city_initial',
          name: 'Аурелиополь',
          seed: 1047,
          polityType: 'state',
          eraId: 'arcane_renaissance',
          raceId: 'aasimars',
          ideology: 'imperial',
          religion: 'solar',
          traditions: ['bastions', 'aqueducts'],
          terrain: 'river_valley',
          scale: 'capital',
          elementalId: 'solar',
        };
  });

  const [savedConfigs, setSavedConfigs] = useState<CityConfig[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as Partial<CityConfig>[];
      return Array.isArray(parsed) ? parsed.map(normalizeConfig) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedConfigs));
    } catch {
      // Ignore storage quota errors
    }
  }, [savedConfigs]);

  const city = useMemo(() => generateCity(config), [config]);

  const handleToggleLayer = (key: keyof LayerVisibility) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleGenerateNewWorld = () => {
    const nextSeed = Math.floor(1000 + Math.random() * 8999);
    const nextWorld = generateWorld(nextSeed);
    setWorldSeed(nextSeed);
    setWorldFocus({});
    const cap = nextWorld.cities[0];
    if (cap) {
      setConfig(pinToConfig(cap));
    }
  };

  const handleRandomCity = () => {
    const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
    const seed = Math.floor(1000 + Math.random() * 8999);
    const polityType = pick(Object.keys(POLITY_LABELS) as PolityType[]);
    const eraId =
      polityType === 'tribe' ? 'tribal_dawn' : (pick(ERAS).id as EraId);
    const race = pick(RACES);
    const ideology = (
      Math.random() > 0.35 ? pick(race.preferredIdeologies) : pick(IDEOLOGIES).id
    ) as IdeologyId;
    const religion = (
      Math.random() > 0.35 ? pick(race.preferredReligions) : pick(RELIGIONS).id
    ) as ReligionId;
    const elementalId =
      Math.random() > 0.4 ? pick(race.preferredElementals) : pick(ELEMENTALS).id;
    const terrain = pick(TERRAINS).id as TerrainId;
    const scale: CityScaleId =
      polityType === 'village' || polityType === 'tribe'
        ? 'town'
        : polityType === 'state'
        ? 'capital'
        : (pick(SCALES).id as CityScaleId);

    const tradPool = [...TRADITIONS].sort(() => Math.random() - 0.5);
    const tradCount = 1 + Math.floor(Math.random() * 3);
    const traditions = tradPool.slice(0, tradCount).map((t) => t.id as TraditionId);
    const secondaryRaceId =
      Math.random() > 0.65 ? pick(RACES.filter((r) => r.id !== race.id)).id : undefined;

    const name = generateCityName(seed, ideology, religion, terrain, polityType);
    setConfig({
      id: `city_${seed}_${Date.now()}`,
      name,
      seed,
      polityType,
      eraId,
      raceId: race.id,
      secondaryRaceId,
      ideology,
      religion,
      traditions,
      terrain,
      scale,
      elementalId,
      regionId: null,
      isolationLevel: Math.random() > 0.65 ? 'isolated_ocean' : 'connected',
      rebellionBoost: Math.random() > 0.65 ? 35 : 0,
    });
    setActiveTab('city');
  };

  const handleOpenCityFromWorld = (pin: WorldCityPin) => {
    setConfig(pinToConfig(pin));
    setActiveTab('city');
  };

  // Universal Cross-Link Navigator
  const navigateTo = (target: NavTarget) => {
    if (target.tab === 'catalog') {
      setCatalogCat(target.category);
      setCatalogItemId(target.itemId);
      setActiveTab('catalog');
    } else if (target.tab === 'scriptures') {
      setScriptureTarget({
        religionId: target.religionId,
        elementalId: target.elementalId,
        raceId: target.raceId,
      });
      setActiveTab('scriptures');
    } else if (target.tab === 'world') {
      setWorldFocus({
        cityId: target.focusCityId,
        greatPlaceId: target.focusGreatPlaceId,
        continentId: target.focusContinentId,
      });
      setActiveTab('world');
    } else if (target.tab === 'history') {
      setHistoryCat(target.category || 'all');
      setActiveTab('history');
    } else if (target.tab === 'city') {
      if (target.cityPin) {
        setConfig(pinToConfig(target.cityPin));
      } else {
        setConfig((prev) => ({
          ...prev,
          ideology: target.applyIdeology ?? prev.ideology,
          religion: target.applyReligion ?? prev.religion,
          raceId: target.applyRaceId ?? prev.raceId,
          eraId: target.applyEraId ?? prev.eraId,
          elementalId: target.applyElementalId ?? prev.elementalId,
          polityType: target.applyPolityType ?? prev.polityType,
          traditions: target.applyTradition
            ? prev.traditions.includes(target.applyTradition)
              ? prev.traditions
              : [...prev.traditions.slice(-2), target.applyTradition]
            : prev.traditions,
        }));
      }
      setActiveTab('city');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const isSaved = savedConfigs.some(
    (c) =>
      c.seed === config.seed &&
      c.polityType === config.polityType &&
      c.eraId === config.eraId &&
      c.raceId === config.raceId &&
      c.ideology === config.ideology &&
      c.religion === config.religion &&
      c.elementalId === config.elementalId &&
      c.terrain === config.terrain &&
      c.name === config.name
  );

  const handleSaveCity = (cfg: CityConfig) => {
    if (isSaved) return;
    const entry: CityConfig = {
      ...cfg,
      id: `saved_${Date.now()}_${cfg.seed}`,
    };
    setSavedConfigs((prev) => [entry, ...prev]);
  };

  const handleLoadCity = (cfg: CityConfig) => {
    setConfig(normalizeConfig(cfg));
    setActiveTab('city');
  };

  const handleDeleteCity = (id: string) => {
    setSavedConfigs((prev) => prev.filter((c) => c.id !== id));
  };

  const activeElem = getElemental(config.elementalId);

  const navItems: { key: AppTab; label: string; mobileLabel: string; icon: React.ReactNode }[] = [
    { key: 'world', label: 'Карта мира', mobileLabel: 'Мир', icon: <Globe className="w-4 h-4" /> },
    { key: 'city', label: 'Поселение', mobileLabel: 'Город', icon: <MapIcon className="w-4 h-4" /> },
    { key: 'history', label: 'История', mobileLabel: 'История', icon: <ScrollText className="w-4 h-4" /> },
    { key: 'scriptures', label: 'Писания', mobileLabel: 'Писания', icon: <BookOpen className="w-4 h-4" /> },
    { key: 'catalog', label: 'Каталог', mobileLabel: 'Каталог', icon: <Compass className="w-4 h-4" /> },
    { key: 'archive', label: 'Архив', mobileLabel: 'Архив', icon: <Bookmark className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F4ECD8] text-[#1B1610]">
      {/* Strict 3-Zone Top Bar */}
      <header className="bg-[#FAF4E6] border-b border-[#CBB68B] relative md:sticky md:top-0 z-40">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-4 sm:gap-8">
          <a
            href="#world"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('world');
            }}
            className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#1B1610] whitespace-nowrap shrink-0"
          >
            Атлас Элементов
          </a>

          <nav className="hidden md:flex items-center gap-5 lg:gap-6 text-sm font-medium">
            {navItems.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveTab(item.key)}
                className={`py-1.5 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                  activeTab === item.key
                    ? 'text-[#1B1610] border-[#854D0E] font-semibold'
                    : 'text-[#6B5A42] border-transparent hover:text-[#1B1610]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={
                activeTab === 'world' || activeTab === 'history' || activeTab === 'catalog'
                  ? handleGenerateNewWorld
                  : handleRandomCity
              }
              className="min-h-[40px] sm:min-h-[34px] px-3.5 sm:px-4 py-1.5 text-xs font-semibold text-white bg-[#854D0E] rounded-lg hover:bg-[#713F12] transition-colors whitespace-nowrap shrink-0"
            >
              {activeTab === 'world' || activeTab === 'history' || activeTab === 'catalog'
                ? 'Новый мир'
                : 'Случайный полис'}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 pb-16 md:pb-0">
        {activeTab === 'world' && (
          <WorldMapView
            world={world}
            themeId={themeId}
            onThemeChange={setThemeId}
            onNewWorld={handleGenerateNewWorld}
            onOpenCity={handleOpenCityFromWorld}
            onNavigate={navigateTo}
            activeCityId={config.id}
            focusCityId={worldFocus.cityId}
            focusGreatPlaceId={worldFocus.greatPlaceId}
            focusContinentId={worldFocus.continentId}
          />
        )}

        {activeTab === 'city' && (
          <div className="max-w-[1440px] mx-auto px-3 sm:px-6 py-3 sm:py-4">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:h-[calc(100vh-5.5rem)]">
              <div className="lg:col-span-8 flex flex-col min-h-[400px] sm:min-h-[520px] lg:h-full gap-2">
                <div className="flex-1 min-h-0">
                  <CityMapCanvas
                    city={city}
                    themeId={themeId}
                    onThemeChange={setThemeId}
                    layers={layers}
                    onToggleLayer={handleToggleLayer}
                    onNavigate={navigateTo}
                  />
                </div>

                {/* Unboxed Compact Cartographic Legend Strip */}
                <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#FAF6EC] border border-[#D4C39C] rounded-xl text-[11px] sm:text-xs text-[#5C4B35]">
                  <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#8A3B1E]" />
                      Сакральный округ
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#7C3AED]" />
                      Катакомбы ({city.undergroundPaths.length})
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#DC2626]" />
                      Следы причин ({city.causality.factors.length})
                    </span>
                    <CrossLink
                      tone="emerald"
                      prefix="Стихия:"
                      label={activeElem.nameRu}
                      onClick={() =>
                        navigateTo({
                          tab: 'catalog',
                          category: 'elementals',
                          itemId: activeElem.id,
                        })
                      }
                    />
                  </div>
                  <div className="flex items-center gap-3 text-[11px] font-mono-tabular text-[#6B5A42]">
                    <span>
                      {city.landmarks.length} доминант · {city.bridges.length} мостов
                    </span>
                    <CrossLink
                      label="Символы"
                      onClick={() => navigateTo({ tab: 'catalog', category: 'symbols' })}
                    />
                  </div>
                </div>
              </div>

              <div className="lg:col-span-4 lg:h-full min-h-[540px]">
                <ControlDeck
                  config={config}
                  city={city}
                  onChange={setConfig}
                  onSaveCity={handleSaveCity}
                  isSaved={isSaved}
                  onNavigate={navigateTo}
                />
              </div>
            </div>
          </div>
        )}

        {activeTab === 'history' && (
          <HistoryView
            world={world}
            chronicle={worldChronicle}
            onRegenerateWorld={handleGenerateNewWorld}
            onOpenCity={handleOpenCityFromWorld}
            onNavigate={navigateTo}
            initialCategory={historyCat}
          />
        )}

        {activeTab === 'scriptures' && (
          <ScriptureView
            world={world}
            initialReligion={scriptureTarget?.religionId || config.religion}
            initialCityName={config.name}
            initialElementalId={scriptureTarget?.elementalId || config.elementalId}
            initialRaceId={scriptureTarget?.raceId || config.raceId}
            onNavigate={navigateTo}
          />
        )}

        {activeTab === 'catalog' && (
          <CatalogView
            world={world}
            initialCategory={catalogCat}
            initialItemId={catalogItemId}
            onNavigate={navigateTo}
          />
        )}

        {activeTab === 'archive' && (
          <ArchiveView
            baseConfig={config}
            savedConfigs={savedConfigs}
            onLoadCity={handleLoadCity}
            onDeleteCity={handleDeleteCity}
            themeId={themeId}
            layers={layers}
          />
        )}
      </main>

      {/* Mobile Fixed Bottom Navigation Bar (< md) */}
      <nav
        aria-label="Мобильная навигация"
        className="md:hidden fixed bottom-0 inset-x-0 h-14 bg-[#FAF4E6]/98 border-t border-[#CBB68B] z-40 grid grid-cols-6"
      >
        {navItems.map((item) => {
          const active = activeTab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setActiveTab(item.key)}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
                active ? 'text-[#854D0E] font-bold bg-[#EFE1C0]/60' : 'text-[#6B5A42]'
              }`}
            >
              {item.icon}
              <span>{item.mobileLabel}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
