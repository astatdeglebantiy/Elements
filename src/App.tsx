import {tr as translate,setLanguage,type Language} from "./i18n";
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
import { BIOMES, ELEMENTALS, getElemental } from './data/elementals';
import { generateCity } from './engine/cityGenerator';
import { generateCityName } from './engine/nameGenerator';
import { generateWorld, type WorldSettings } from './engine/worldGenerator';
import { simulateWorld, worldAtYear, FINAL_YEAR } from './engine/simulation';
import { newProject, readProject, applyWorldEdits, type WorldProject } from './engine/worldProject';
import { WorldSetup, WorldTimeline, SettlementList } from './components/WorldControls';
import {NatureView} from './components/NatureView';
import { StatesView } from './components/StatesView';
import { CityMapCanvas } from './components/CityMapCanvas';
import { ControlDeck } from './components/ControlDeck';
import { WorldMapView } from './components/WorldMapView';
import { HistoryView } from './components/HistoryView';
import { ScriptureView } from './components/ScriptureView';
import { CatalogView } from './components/CatalogView';
import { ArchiveView } from './components/ArchiveView';
import { LanguagesView } from './components/LanguagesView';
import { CrossLink } from './components/CrossLink';
import { Bookmark, BookOpen, Compass, Globe, Languages, Map as MapIcon, ScrollText } from 'lucide-react';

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
    populationOverride: pin.population,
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
  const [language,setLang]=useState<Language>(()=>localStorage.getItem('elements_language')==='en'?'en':'ru');
  setLanguage(language);
  useEffect(()=>{localStorage.setItem('elements_language',language);document.documentElement.lang=language;},[language]);
  const [activeTab, setActiveTab] = useState<AppTab>('world');
  const [regionFocus,setRegionFocus]=useState<number|undefined>(undefined);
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
    natureId?:string;
    regionId?:number;
  }>({});
  const [historyCat, setHistoryCat] = useState<HistoryEventCategory | 'all'>('all');

  const [project, setProject] = useState<WorldProject>(() => {
    try { const raw=localStorage.getItem('elements_project_v1'); return raw?readProject(raw):newProject(); }
    catch { return newProject(); }
  });
  const [sandbox,setSandbox]=useState(false);
  const [setup,setSetup]=useState(false);
  const [year,setYear]=useState(FINAL_YEAR);
  const canEdit=sandbox&&year===FINAL_YEAR;
  const [storageError,setStorageError]=useState(false);
  useEffect(()=>{try{localStorage.setItem('elements_project_v1',JSON.stringify(project));setStorageError(false);}catch{setStorageError(true);}},[project]);
  const baseWorld = useMemo(() => generateWorld(project.seed,project.settings), [project.seed,project.settings]);
  const simulation = useMemo(()=>simulateWorld(baseWorld),[baseWorld]);
  const historicalWorld = useMemo(()=>worldAtYear(baseWorld,simulation,year),[baseWorld,simulation,year]);
  const world = useMemo(()=>year===FINAL_YEAR?applyWorldEdits(historicalWorld,project.edits):historicalWorld,[historicalWorld,project.edits,year]);
  const worldChronicle=useMemo(()=>({...simulation.chronicle,currentYear:year,events:simulation.chronicle.events.filter(e=>e.year<=year)}),[simulation,year]);

  const [config, setConfig] = useState<CityConfig>(() => {
    const firstCity = world.cities[0];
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

  useEffect(()=>{
    if(canEdit||activeTab!=='city')return;
    const pin=world.cities.find(c=>c.id===config.id);
    if(pin)setConfig(pinToConfig(pin));
  },[world,canEdit,activeTab,config.id]);
  const storagePlan=world.cities.find(c=>c.id===config.id)?.economy?.storage;
  const city = useMemo(() => generateCity(config,storagePlan), [config,storagePlan]);

  const handleToggleLayer = (key: keyof LayerVisibility) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const replaceProject=(next:WorldProject)=>{
    if(Object.keys(project.edits).length&&!window.confirm('Текущий мир содержит ручные изменения. Заменить его? Сначала можно экспортировать проект.'))return;
    setProject(next);setYear(FINAL_YEAR);setWorldFocus({});setScriptureTarget(null);setActiveTab('world');
  };
  const toggleSandbox=()=>{
    if(sandbox){
      if(activeTab==='city'){const pin=world.cities.find(c=>c.id===config.id)??world.cities[0];if(pin)setConfig(pinToConfig(pin));else setActiveTab('settlements');}
      setSandbox(false);return;
    }
    if(window.confirm('Песочница: ручные изменения текущего мира могут не соответствовать его сгенерированной истории. Продолжить?')){setSandbox(true);setYear(FINAL_YEAR);}
  };
  const commitSettlement=()=>{
    if(!sandbox||year!==FINAL_YEAR)return;
    const existing=world.cities.find(c=>c.id===config.id);
    const edit:CityConfig={...config,name:config.name.trim()||'Безымянное поселение',id:existing?.id??`custom_${Date.now()}`};
    if(!existing){edit.regionId=null;edit.regionName=undefined; if(edit.polityType==='state')edit.polityType='city_state';}
    setProject(p=>({...p,edits:{...p.edits,[edit.id]:edit}}));setConfig(edit);
  };
  const deleteSettlement=(id:string)=>{
    if(sandbox&&year===FINAL_YEAR&&window.confirm('Удалить поселение из современного мира?'))setProject(p=>({...p,edits:{...p.edits,[id]:null}}));
  };

  const handleRandomCity = () => {
    if(!canEdit){const pin=world.cities[Math.floor(Math.random()*world.cities.length)];if(pin){setConfig(pinToConfig(pin));setActiveTab('city');}return;}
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
    if(target.tab==='states'){setRegionFocus(target.regionId);setActiveTab('states');}
    else if (target.tab === 'catalog') {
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
        natureId:target.focusNatureId,regionId:target.focusRegionId,
      });
      setActiveTab('world');
    } else if (target.tab === 'history') {
      setHistoryCat(target.category || 'all');
      setActiveTab('history');
    } else if (target.tab === 'city') {
      if (target.cityPin) {
        setConfig(pinToConfig(target.cityPin));
      } else {
        if(!canEdit)return;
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
    { key: 'settlements', label: 'Поселения', mobileLabel: 'Города', icon: <MapIcon className="w-4 h-4" /> },
    { key: 'nature', label: 'Природные объекты', mobileLabel: 'Природа', icon: <Compass className="w-4 h-4" /> },
    { key: 'states', label: 'Государства', mobileLabel: 'Страны', icon: <Compass className="w-4 h-4" /> },
    { key: 'languages', label: 'Языки', mobileLabel: 'Языки', icon: <Languages className="w-4 h-4" /> },
    { key: 'history', label: 'История', mobileLabel: 'История', icon: <ScrollText className="w-4 h-4" /> },
    { key: 'scriptures', label: 'Писания', mobileLabel: 'Писания', icon: <BookOpen className="w-4 h-4" /> },
    { key: 'catalog', label: 'Каталог', mobileLabel: 'Каталог', icon: <Compass className="w-4 h-4" /> },
    { key: 'archive', label: 'Архив', mobileLabel: 'Архив', icon: <Bookmark className="w-4 h-4" /> },
  ];

  return (
    <div className="h-dvh overflow-hidden flex flex-col bg-[#F4ECD8] text-[#1B1610]">
      {/* Strict 3-Zone Top Bar */}
      <header className="bg-[#FAF4E6] border-b border-[#CBB68B] relative shrink-0 z-40">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-6 min-h-14 py-2 flex flex-wrap items-center justify-between gap-2">
          <a
            href="#world"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('world');
            }}
            className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#1B1610] whitespace-nowrap shrink-0"
          >
            Elements
          </a>

          <nav className="hidden md:flex order-last xl:order-none w-full xl:w-auto justify-center flex-wrap items-center gap-2 xl:gap-3 text-sm font-medium">
            {navItems.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => {if(item.key==='world')setWorldFocus({});setActiveTab(item.key);}}
                className={`inline-flex items-center gap-1.5 px-1 py-1.5 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                  (activeTab === item.key || (item.key==='settlements'&&activeTab==='city'))
                    ? 'text-[#1B1610] border-[#854D0E] font-semibold'
                    : 'text-[#6B5A42] border-transparent hover:text-[#1B1610]'
                }`}
              >
                {item.icon}<span className="hidden xl:inline">{translate(item.label)}</span><span className="xl:hidden">{translate(item.mobileLabel)}</span>
              </button>
            ))}
          </nav>

          <div className="shrink-0 flex items-center gap-2"><button aria-label="Language" className="text-xs font-semibold border border-[#CBB68B] px-2 py-1 rounded" onClick={()=>setLang(l=>l==='ru'?'en':'ru')}>{language.toUpperCase()}</button>
            <label className="text-xs flex items-center gap-1 cursor-pointer"><input type="checkbox" role="switch" checked={sandbox} onChange={toggleSandbox} className="accent-[#854D0E]"/>{translate("Песочница")}</label>
            <button
              type="button"
              onClick={()=>setSetup(true)}
              className="min-h-[40px] sm:min-h-[34px] px-3.5 sm:px-4 py-1.5 text-xs font-semibold text-white bg-[#854D0E] rounded-lg hover:bg-[#713F12] transition-colors whitespace-nowrap shrink-0"
            >
              {translate("Новый мир")}
            </button>
          </div>
        </div>
      </header>

      {setup&&<WorldSetup project={project} onClose={()=>setSetup(false)} onGenerate={(seed,settings)=>replaceProject(newProject(seed,settings))} onImport={replaceProject}/>}
      <main className="flex-1 min-h-0 min-w-0 overflow-hidden flex flex-col">
        {storageError&&<p role="alert" className="text-red-800 px-4">Автосохранение недоступно — экспортируйте проект.</p>}
        {(activeTab==='world'||activeTab==='states'||activeTab==='settlements'||activeTab==='nature'||activeTab==='history')&&
          <WorldTimeline world={world} year={year} onYear={setYear}/>}
        <div key={language} className="flex-1 min-h-0 overflow-y-auto atelier-scroll">
        {activeTab==='settlements'&&<SettlementList world={world} onOpen={handleOpenCityFromWorld} onMap={id=>navigateTo({tab:'world',focusCityId:id})} onRandom={handleRandomCity}
           sandbox={canEdit} onDelete={deleteSettlement}/>}
        {activeTab==='states'&&<StatesView key={regionFocus??'all'} world={world} focusRegionId={regionFocus} onMap={id=>navigateTo({tab:'world',focusRegionId:id})} onCity={handleOpenCityFromWorld}/>}
        {activeTab==='nature'&&<NatureView world={world} onMap={id=>navigateTo({tab:'world',focusNatureId:id})}/>}
        {activeTab === 'world' && (
          <WorldMapView
            world={world}
            themeId={themeId}
            onThemeChange={setThemeId}
            onOpenCity={handleOpenCityFromWorld}
            onNavigate={navigateTo}
            activeCityId={config.id}
            focusCityId={worldFocus.cityId}
            focusGreatPlaceId={worldFocus.greatPlaceId}
            focusContinentId={worldFocus.continentId}
            focusNatureId={worldFocus.natureId} focusRegionId={worldFocus.regionId}
          />
        )}

        {activeTab === 'city' && (
          <div className="max-w-[1440px] mx-auto px-3 sm:px-6 py-3 sm:py-4 lg:h-full lg:flex lg:flex-col">
            <div className="flex flex-wrap gap-2 mb-3 items-center">
              <button className="px-3 py-2 border border-[#CBB68B] rounded-lg" onClick={()=>setActiveTab('settlements')}>{translate("← Все поселения")}</button>
              {world.cities.some(c=>c.id===config.id)&&<button className="px-3 py-2 border border-[#CBB68B] rounded-lg" onClick={()=>navigateTo({tab:'world',focusCityId:config.id})}>{translate("На карте")}</button>}

              {sandbox&&year===FINAL_YEAR?<button onClick={commitSettlement} className="px-3 py-2 bg-[#854D0E] text-white rounded-lg">{translate("Записать в мир")}</button>:<span className="text-xs text-[#6B5A42]">Просмотр · ручное редактирование доступно в песочнице в современную эпоху.</span>}
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:flex-1 min-h-0">
              <div className="lg:col-span-8 flex flex-col min-h-[400px] sm:min-h-[520px] lg:h-full gap-2">
                <div className="flex-1 min-h-0">
                  <CityMapCanvas
                    city={city}
                    biomeName={world.cities.find(p=>p.id===config.id)?BIOMES[world.cities.find(p=>p.id===config.id)!.biome]?.name:undefined}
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
                      {translate("Сакральный округ")}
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
                      label={translate(activeElem.nameRu)}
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
                      label={translate("Символы")}
                      onClick={() => navigateTo({ tab: 'catalog', category: 'symbols' })}
                    />
                  </div>
                </div>
              </div>

              <div className="lg:col-span-4 lg:h-full min-h-[540px]">
                <ControlDeck
                  world={world}
                  config={config}
                  city={city}
                  editable={canEdit}
                  onChange={next=>{if(canEdit)setConfig(next);}}
                  onSaveCity={handleSaveCity}
                  isSaved={isSaved}
                  onNavigate={navigateTo}
                />
              </div>
            </div>
          </div>
        )}

        {activeTab === 'languages' && <LanguagesView key={project.seed} worldSeed={project.seed} uiLanguage={language}/> }

        {activeTab === 'history' && (
          <HistoryView
            world={world}
            chronicle={worldChronicle}
            onOpenCity={handleOpenCityFromWorld}
            onNavigate={navigateTo}
            initialCategory={historyCat}
          />
        )}

        {activeTab === 'scriptures' && (
          <ScriptureView
            world={world}
            editable={canEdit}
            initialReligion={scriptureTarget?.religionId || config.religion}
            initialCityName={translate(config.name)}
            initialElementalId={scriptureTarget?.elementalId || config.elementalId}
            initialRaceId={scriptureTarget?.raceId || config.raceId}
            onNavigate={navigateTo}
          />
        )}

        {activeTab === 'catalog' && (
          <CatalogView
            world={world}
            editable={canEdit}
            initialCategory={catalogCat}
            initialItemId={catalogItemId}
            onNavigate={navigateTo}
          />
        )}

        {activeTab === 'archive' && (
          <ArchiveView
            editable={canEdit}
            baseConfig={config}
            savedConfigs={savedConfigs}
            onLoadCity={handleLoadCity}
            onDeleteCity={handleDeleteCity}
            themeId={themeId}
            layers={layers}
          />
        )}
      </div></main>

      {/* Mobile Fixed Bottom Navigation Bar (< md) */}
      <nav
        aria-label="Мобильная навигация"
        className="md:hidden shrink-0 bg-[#FAF4E6]/98 border-t border-[#CBB68B] z-40 grid grid-cols-5 sm:grid-cols-9"
      >
        {navItems.map((item) => {
          const active = activeTab === item.key || (item.key==='settlements'&&activeTab==='city');
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => {if(item.key==='world')setWorldFocus({});setActiveTab(item.key);}}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[9px] sm:text-[10px] font-medium transition-colors ${
                active ? 'text-[#854D0E] font-bold bg-[#EFE1C0]/60' : 'text-[#6B5A42]'
              }`}
            >
              {item.icon}
              <span>{translate(item.mobileLabel)}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
