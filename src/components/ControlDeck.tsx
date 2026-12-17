import {tr as translate} from "../i18n";
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AnthemStyleId,
  CityConfig,
  CityScaleId,
  ContinentIsolationLevel,
  EraId,
  GeneratedCity,
  IdeologyId,
  PolityType,
  ReligionId,
  TerrainId,
  TraditionId,
} from '../types/city';
import {
  ERAS,
  IDEOLOGIES,
  POLITY_LABELS,
  PRESET_CITIES,
  RACES,
  RELIGIONS,
  SCALES,
  TERRAINS,
  TRADITIONS,
} from '../data/doctrines';
import { ELEMENTALS, ELEMENTAL_CATEGORIES, getElemental } from '../data/elementals';
import { ElementalCategory,type WorldMapData } from '../types/world';
import {EconomyPanel} from './EconomyPanel';
import { NavTarget } from '../types/navigation';
import { generateCityName } from '../engine/nameGenerator';
import {
  ANTHEM_STYLES,
  AnthemLayerMask,
  AnthemPlayer,
  buildAnthem,
} from '../engine/anthemSynthesizer';
import { HeraldryEmblem } from './HeraldryEmblem';
import { CrossLink } from './CrossLink';
import {
  Bookmark,
  GraduationCap,
  Music,
  RefreshCw,
  Shuffle,
  Square,
  Play,
} from 'lucide-react';

interface ControlDeckProps {
  editable: boolean;
  world:WorldMapData;
  config: CityConfig;
  city: GeneratedCity;
  onChange: (next: CityConfig) => void;
  onSaveCity: (config: CityConfig) => void;
  isSaved: boolean;
  onNavigate?: (target: NavTarget) => void;
}

export const ControlDeck: React.FC<ControlDeckProps> = ({
  editable,
  world,
  config,
  city,
  onChange,
  onSaveCity,
  isSaved,
  onNavigate,
}) => {
  const [activeTab, setActiveTab] = useState<
    'doctrines' | 'causality' | 'heraldry' | 'geography' | 'chronicle' | 'economy'
  >('doctrines');
  const [elemCategory, setElemCategory] = useState<ElementalCategory | 'all'>('all');
  const [elemSearch, setElemSearch] = useState('');

  // Procedural Spore-like Anthem Player
  const anthem = useMemo(() => buildAnthem(config), [config]);
  const playerRef = useRef<AnthemPlayer | null>(null);
  const [isPlayingAnthem, setIsPlayingAnthem] = useState(false);
  const [activeBeat, setActiveBeat] = useState(-1);
  const [anthemLayers, setAnthemLayers] = useState<AnthemLayerMask>({
    lead: true,
    pad: true,
    bass: true,
    percussion: true,
  });

  useEffect(() => {
    playerRef.current = new AnthemPlayer();
    return () => {
      playerRef.current?.stop();
    };
  }, []);

  useEffect(()=>{if(!editable)setAnthemLayers({lead:true,pad:true,bass:true,percussion:true});},[editable]);
  useEffect(() => {
    playerRef.current?.setLayers(anthemLayers);
  }, [anthemLayers]);

  // Restart or stop cleanly when city config changes during playback
  useEffect(() => {
    if (isPlayingAnthem && playerRef.current) {
      playerRef.current.start(anthem, setActiveBeat, anthemLayers);
    }
  }, [anthem, isPlayingAnthem]);

  const toggleAnthem = () => {
    if (!playerRef.current) return;
    if (isPlayingAnthem) {
      playerRef.current.stop();
      setIsPlayingAnthem(false);
      setActiveBeat(-1);
    } else {
      setIsPlayingAnthem(true);
      playerRef.current.start(anthem, setActiveBeat, anthemLayers);
    }
  };

  const activeIdeology = IDEOLOGIES.find((i) => i.id === config.ideology) || IDEOLOGIES[0];
  const activeReligion = RELIGIONS.find((r) => r.id === config.religion) || RELIGIONS[0];
  const activeRace = RACES.find((r) => r.id === config.raceId) || RACES[0];
  const activeEra = ERAS.find((e) => e.id === config.eraId) || ERAS[2];
  const activeElemental = getElemental(config.elementalId);

  const filteredElementals = ELEMENTALS.filter((el) => {
    if (elemCategory !== 'all' && el.category !== elemCategory) return false;
    if (elemSearch.trim()) {
      const q = elemSearch.trim().toLowerCase();
      return el.nameRu.toLowerCase().includes(q) || el.nameEn.toLowerCase().includes(q);
    }
    return true;
  });

  const updateField = <K extends keyof CityConfig>(key: K, value: CityConfig[K]) => {
    if(editable)onChange({ ...config, [key]: value });
  };

  const toggleTradition = (id: TraditionId) => {
    const exists = config.traditions.includes(id);
    let next: TraditionId[];
    if (exists) {
      next = config.traditions.filter((t) => t !== id);
    } else if (config.traditions.length >= 3) {
      next = [...config.traditions.slice(1), id];
    } else {
      next = [...config.traditions, id];
    }
    updateField('traditions', next);
  };

  const rerollSeed = () => {
    if(!editable)return;
    const nextSeed = Math.floor(1000 + Math.random() * 8999);
    const nextName = generateCityName(
      nextSeed,
      config.ideology,
      config.religion,
      config.terrain,
      config.polityType
    );
    onChange({
      ...config,
      seed: nextSeed,
      name: nextName,
    });
  };

  const regenerateName = () => {
    const nextName = generateCityName(
      config.seed + Math.floor(Math.random() * 500),
      config.ideology,
      config.religion,
      config.terrain,
      config.polityType
    );
    updateField('name', nextName);
  };

  return (
    <aside className="flex flex-col h-full [&_button:disabled]:opacity-55 [&_button:disabled]:cursor-default bg-[#FAF6EC] border border-[#D4C39C] rounded-xl overflow-hidden">
      {/* City Header + Quick Actions */}
      <div className="p-3.5 sm:p-4 border-b border-[#E4D5B7] bg-[#F5ECD7]">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <HeraldryEmblem spec={city.heraldry} variant="shield" size={26} />
            <span className="text-xs font-semibold text-[#5C4B35] truncate">
              {POLITY_LABELS[config.polityType].name}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={toggleAnthem}
              title={isPlayingAnthem ? 'Остановить гимн' : 'Проиграть гимн (повтор)'}
              className={`inline-flex items-center gap-1 min-h-[38px] sm:min-h-[30px] px-2.5 py-1 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                isPlayingAnthem
                  ? 'bg-[#854D0E] border-[#854D0E] text-white'
                  : 'bg-[#FAF6EC] border-[#CBB68B] text-[#1B1610] hover:bg-[#EFE4CB]'
              }`}
            >
              <Music className="w-3.5 h-3.5" />
              {isPlayingAnthem ? 'Стоп' : 'Гимн'}
            </button>
            <button
              type="button"
              onClick={() => onSaveCity(config)}
              className={`inline-flex items-center gap-1.5 min-h-[38px] sm:min-h-[30px] px-2.5 py-1 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                isSaved
                  ? 'bg-[#EFE1C0] border-[#B4822C] text-[#713F12]'
                  : 'bg-[#FAF6EC] border-[#CBB68B] text-[#1B1610] hover:bg-[#EFE4CB]'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" />
              {isSaved ? 'В архиве' : 'Сохранить'}
            </button>
          </div>
        </div>

        {editable?<>
        {/* Name & Seed Row */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <input
            readOnly={!editable}
            type="text"
            value={translate(config.name)}
            disabled={!editable}
            onChange={(e) => updateField('name', e.target.value)}
            aria-label="Название поселения"
            className="flex-1 min-w-0 min-h-[42px] sm:min-h-[36px] px-3 py-1.5 text-sm font-semibold text-[#1B1610] bg-[#FAF6EC] border border-[#CBB68B] rounded-lg focus:outline-none focus:border-[#854D0E]"
          />
          <button
            type="button"
            disabled={!editable}
            onClick={regenerateName}
            title="Подобрать другое название по культуре"
            aria-label="Новое название"
            className="min-w-[42px] min-h-[42px] sm:min-w-[36px] sm:min-h-[36px] flex items-center justify-center text-[#5C4B35] bg-[#FAF6EC] border border-[#CBB68B] rounded-lg hover:bg-[#EFE4CB] transition-colors shrink-0"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={!editable}
            onClick={rerollSeed}
            title="Новый seed ландшафта"
            className="inline-flex items-center gap-1 min-h-[42px] sm:min-h-[36px] px-2.5 py-1.5 text-xs font-mono-tabular font-medium text-[#1B1610] bg-[#FAF6EC] border border-[#CBB68B] rounded-lg hover:bg-[#EFE4CB] transition-colors whitespace-nowrap shrink-0"
          >
            <Shuffle className="w-3.5 h-3.5" />
            #{config.seed}
          </button>
        </div>

        </>:<div className="flex justify-between items-center gap-2"><h2 className="font-display text-xl font-semibold">{translate(config.name)}</h2><span className="text-xs text-[#6B5A42]">#{config.seed}</span></div>}
        {/* Key Metrics Strip */}
        <div className="grid grid-cols-3 gap-2 pt-2.5 mt-2.5 border-t border-[#E0CFA8]">
          <div>
            <div className="text-[11px] text-[#6B5A42]">{translate("Население")}</div>
            <div className="text-sm font-semibold font-mono-tabular text-[#1B1610]">
              {city.metrics.population.toLocaleString('ru-RU')}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#6B5A42]">{translate("Кварталы")}</div>
            <div className="text-sm font-semibold font-mono-tabular text-[#1B1610]">
              {city.metrics.districtsCount}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#6B5A42]">{translate("Грамотность")}</div>
            <div className="text-sm font-semibold font-mono-tabular text-[#1B1610]">
              {city.science.literacyPercent}%
            </div>
          </div>
        </div>
      </div>

      {!editable&&<p className="mx-4 mt-2 text-xs text-[#6B5A42]">{translate("Режим чтения: параметры поселения зафиксированы.")}</p>}
      {/* Section Tabs */}
      <div className="grid grid-cols-3 gap-1 p-1 mx-3 mt-3 bg-[#EDE2C9] rounded-lg border border-[#D9C79E]">
        {(
          [
            ['doctrines', 'Уклад'],
            ['causality', 'Связи'],
            ['heraldry', 'Гимн'],
            ['geography', 'Рельеф'],
            ['chronicle', 'Хроника'],
            ['economy', 'Хозяйство'],
          ] as const
        ).map(([tabId, label]) => (
          <button
            key={tabId}
            type="button"
            onClick={() => setActiveTab(tabId)}
            className={`min-h-[38px] sm:min-h-[30px] px-1 py-1 text-[11px] font-medium rounded-md transition-colors truncate ${
              activeTab === tabId
                ? 'bg-[#FAF6EC] text-[#1B1610] shadow-xs'
                : 'text-[#6B5A42] hover:text-[#1B1610]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5 atelier-scroll">
        {activeTab === 'doctrines' && !editable&&<div className="space-y-4">{[
          ['Статус',POLITY_LABELS[config.polityType].name,POLITY_LABELS[config.polityType].desc],
          ['Эпоха',activeEra.name,activeEra.desc],['Раса',activeRace.name,activeRace.synergyTrait],
          ['Идеология',activeIdeology.name,activeIdeology.mapEffect],['Религия',activeReligion.name,activeReligion.mapEffect],
          ['Стихия',activeElemental.nameRu,activeElemental.urbanTrait]
        ].map(([label,name,desc])=><section key={label}><div className="text-xs text-[#6B5A42]">{label}</div><h3 className="font-semibold">{name}</h3><p className="text-xs leading-relaxed">{desc}</p></section>)}<section><h3 className="font-semibold text-sm">{translate("Традиции")}</h3><ul className="space-y-1 text-xs">{TRADITIONS.filter(t=>config.traditions.includes(t.id)).map(t=><li key={t.id}>{translate(t.name)}</li>)}</ul></section>{config.secondaryRaceId&&<p className="text-xs">Союзный народ: {onNavigate?<CrossLink label={RACES.find(r=>r.id===config.secondaryRaceId)?.name??config.secondaryRaceId} onClick={()=>onNavigate({tab:'catalog',category:'races',itemId:config.secondaryRaceId})}/>:RACES.find(r=>r.id===config.secondaryRaceId)?.name}</p>}</div>}
        {activeTab === 'doctrines' && editable && (
          <>
            {/* 01. Polity Type */}
            <section>
              <div className="flex items-baseline justify-between mb-2">
                <h3 className="text-sm font-semibold text-[#1B1610]">01. Статус и полития</h3>
                <span className="text-[11px] text-[#6B5A42]">привязка к государству</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {(Object.keys(POLITY_LABELS) as PolityType[]).map((pt) => {
                  const active = config.polityType === pt;
                  return (
                    <button
                      key={pt}
                      type="button"
                      disabled={!editable}
                      onClick={() => updateField('polityType', pt)}
                      className={`min-h-[42px] sm:min-h-[34px] text-left px-2.5 py-1.5 rounded-lg border text-xs transition-colors ${
                        active
                          ? 'bg-[#854D0E] border-[#854D0E] text-white font-medium'
                          : 'bg-[#F5ECD7] border-[#DCCB9E] text-[#1B1610] hover:bg-[#EDE0C4]'
                      }`}
                    >
                      <div className="truncate">{POLITY_LABELS[pt].name}</div>
                    </button>
                  );
                })}
              </div>
              <p className="mt-1.5 text-xs text-[#5C4B35]">
                {POLITY_LABELS[config.polityType].desc}
              </p>
            </section>

            <hr className="border-[#E4D5B7]" />

            {/* 02. Era */}
            <section>
              <div className="flex items-baseline justify-between mb-2">
                <h3 className="text-sm font-semibold text-[#1B1610]">02. Эпоха развития</h3>
                <span className="text-[11px] text-[#6B5A42]">{activeEra.yearsSpan}</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {ERAS.map((er) => {
                  const active = config.eraId === er.id;
                  return (
                    <button
                      key={er.id}
                      type="button"
                      disabled={!editable}
                      onClick={() => updateField('eraId', er.id as EraId)}
                      className={`min-h-[42px] sm:min-h-[34px] text-left px-2.5 py-1.5 rounded-lg border text-xs transition-colors ${
                        active
                          ? 'bg-[#3F6212] border-[#3F6212] text-white font-medium'
                          : 'bg-[#F5ECD7] border-[#DCCB9E] text-[#1B1610] hover:bg-[#EDE0C4]'
                      }`}
                    >
                      <div className="truncate">{translate(er.shortName)}</div>
                    </button>
                  );
                })}
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[#5C4B35]">
                {activeEra.desc} Оборона: {activeEra.wallUpgrade}.
              </p>
            </section>

            <hr className="border-[#E4D5B7]" />

            {/* 03. Race & Secondary Race Synergy */}
            <section>
              <div className="flex items-baseline justify-between mb-2">
                <h3 className="text-sm font-semibold text-[#1B1610]">
                  03. Раса и союзный народ
                </h3>
                <span className="text-[11px] text-[#6B5A42]">{RACES.length} рас</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label htmlFor="race-main" className="block text-[11px] text-[#6B5A42] mb-1">
                    {translate("Основная раса")}
                  </label>
                  <select
                    id="race-main"
                    value={config.raceId}
                    disabled={!editable}
                    onChange={(e) => updateField('raceId', e.target.value)}
                    className="w-full min-h-[42px] sm:min-h-[36px] px-2.5 py-1.5 text-xs font-medium bg-[#F5ECD7] border border-[#CBB68B] rounded-lg text-[#1B1610]"
                  >
                    {RACES.map((r) => (
                      <option key={r.id} value={r.id}>
                        {translate(r.name)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="race-sec" className="block text-[11px] text-[#6B5A42] mb-1">
                    {translate("Союзная община")}
                  </label>
                  <select
                    id="race-sec"
                    value={config.secondaryRaceId || ''}
                    disabled={!editable}
                    onChange={(e) =>
                      updateField('secondaryRaceId', e.target.value || undefined)
                    }
                    className="w-full min-h-[42px] sm:min-h-[36px] px-2.5 py-1.5 text-xs font-medium bg-[#F5ECD7] border border-[#CBB68B] rounded-lg text-[#1B1610]"
                  >
                    <option value="">{translate("Без второй расы")}</option>
                    {RACES.filter((r) => r.id !== config.raceId).map((r) => (
                      <option key={r.id} value={r.id}>
                        {translate(r.pluralName)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#5C4B35]">
                <strong className="text-[#1B1610] font-medium">{translate(activeRace.name)}:</strong>{' '}
                {activeRace.synergyTrait}{' '}
                {onNavigate && (
                  <CrossLink
                    label="Статья в Каталоге"
                    tone="indigo"
                    onClick={() =>
                      onNavigate({ tab: 'catalog', category: 'races', itemId: activeRace.id })
                    }
                  />
                )}
              </p>
            </section>

            <hr className="border-[#E4D5B7]" />

            {/* 04. Ideology (14 options) */}
            <section>
              <div className="flex items-baseline justify-between mb-2">
                <h3 className="text-sm font-semibold text-[#1B1610]">
                  04. Идеология и власть
                </h3>
                {onNavigate ? (
                  <CrossLink
                    label={`Все ${IDEOLOGIES.length} в Каталоге`}
                    tone="indigo"
                    className="text-[11px]"
                    onClick={() =>
                      onNavigate({
                        tab: 'catalog',
                        category: 'ideologies',
                        itemId: activeIdeology.id,
                      })
                    }
                  />
                ) : (
                  <span className="text-[11px] text-[#6B5A42]">{IDEOLOGIES.length} вариантов</span>
                )}
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {IDEOLOGIES.map((item) => {
                  const active = config.ideology === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={!editable}
                      onClick={() => updateField('ideology', item.id as IdeologyId)}
                      className={`min-h-[40px] sm:min-h-[32px] text-left px-2.5 py-1.5 rounded-lg border text-xs transition-colors ${
                        active
                          ? 'bg-[#1E40AF] border-[#1E40AF] text-white font-medium'
                          : 'bg-[#F5ECD7] border-[#DCCB9E] text-[#1B1610] hover:bg-[#EDE0C4]'
                      }`}
                    >
                      <div className="truncate">{translate(item.shortName)}</div>
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#5C4B35]">
                <strong className="text-[#1B1610] font-medium">{translate(activeIdeology.name)}:</strong>{' '}
                {activeIdeology.mapEffect}
              </p>
            </section>

            <hr className="border-[#E4D5B7]" />

            {/* 05. Religion (12 options) */}
            <section>
              <div className="flex items-baseline justify-between mb-2">
                <h3 className="text-sm font-semibold text-[#1B1610]">
                  05. Религия и святыни
                </h3>
                {onNavigate ? (
                  <CrossLink
                    label="Писания веры"
                    tone="rust"
                    className="text-[11px]"
                    onClick={() =>
                      onNavigate({
                        tab: 'scriptures',
                        religionId: activeReligion.id,
                        elementalId: config.elementalId,
                        raceId: config.raceId,
                      })
                    }
                  />
                ) : (
                  <span className="text-[11px] text-[#6B5A42]">{RELIGIONS.length} конфессий</span>
                )}
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {RELIGIONS.map((item) => {
                  const active = config.religion === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={!editable}
                      onClick={() => updateField('religion', item.id as ReligionId)}
                      className={`min-h-[40px] sm:min-h-[32px] text-left px-2.5 py-1.5 rounded-lg border text-xs transition-colors ${
                        active
                          ? 'bg-[#9A3412] border-[#9A3412] text-white font-medium'
                          : 'bg-[#F5ECD7] border-[#DCCB9E] text-[#1B1610] hover:bg-[#EDE0C4]'
                      }`}
                    >
                      <div className="truncate">{translate(item.shortName)}</div>
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#5C4B35]">
                <strong className="text-[#1B1610] font-medium">{translate(activeReligion.name)}:</strong>{' '}
                {activeReligion.mapEffect}
              </p>
            </section>

            <hr className="border-[#E4D5B7]" />

            {/* 06. Traditions (14 options, up to 3) */}
            <section>
              <div className="flex items-baseline justify-between mb-2">
                <h3 className="text-sm font-semibold text-[#1B1610]">
                  06. Культурные традиции
                </h3>
                <span className="text-xs font-mono-tabular text-[#6B5A42]">
                  {config.traditions.length}/3 выбрано
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {TRADITIONS.map((item) => {
                  const active = config.traditions.includes(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={!editable}
                      onClick={() => toggleTradition(item.id)}
                      className={`min-h-[40px] sm:min-h-[32px] text-left px-2.5 py-1.5 rounded-lg border text-xs transition-colors ${
                        active
                          ? 'bg-[#0F766E] border-[#0F766E] text-white font-medium'
                          : 'bg-[#F5ECD7] border-[#DCCB9E] text-[#1B1610] hover:bg-[#EDE0C4]'
                      }`}
                    >
                      <div className="truncate">{translate(item.shortName)}</div>
                    </button>
                  );
                })}
              </div>
            </section>

            <hr className="border-[#E4D5B7]" />

            {/* 07. Elemental Patron (100 Elementals) */}
            <section>
              <div className="flex items-baseline justify-between mb-2">
                <h3 className="text-sm font-semibold text-[#1B1610]">
                  07. Стихия-покровитель
                </h3>
                <span className="text-xs font-mono-tabular text-[#6B5A42]">
                  {ELEMENTALS.length} сил
                </span>
              </div>

              <div className="flex items-center gap-2 mb-2">
                <input
                  type="text"
                  value={elemSearch}
                  onChange={(e) => setElemSearch(e.target.value)}
                  placeholder="Поиск стихии..."
                  className="flex-1 min-w-0 min-h-[38px] sm:min-h-[32px] px-2.5 py-1 text-xs bg-[#F5ECD7] border border-[#CBB68B] rounded-lg focus:outline-none focus:border-[#854D0E]"
                />
                <select
                  value={elemCategory}
                  onChange={(e) => setElemCategory(e.target.value as ElementalCategory | 'all')}
                  aria-label="Семейство стихий"
                  className="min-h-[38px] sm:min-h-[32px] px-2 py-1 text-xs bg-[#F5ECD7] border border-[#CBB68B] rounded-lg text-[#1B1610]"
                >
                  <option value="all">{translate("Все")}</option>
                  {ELEMENTAL_CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {translate(cat.name)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="max-h-40 overflow-y-auto grid grid-cols-3 gap-1 pr-1 atelier-scroll">
                {filteredElementals.map((el) => {
                  const active = config.elementalId === el.id;
                  return (
                    <button
                      key={el.id}
                      type="button"
                      disabled={!editable}
                      onClick={() => updateField('elementalId', el.id)}
                      className={`min-h-[34px] sm:min-h-[28px] flex items-center gap-1.5 px-2 py-1 rounded-md border text-[11px] transition-colors truncate ${
                        active
                          ? 'bg-[#1B1610] border-[#1B1610] text-white font-medium'
                          : 'bg-[#F5ECD7] border-[#DCCB9E] text-[#1B1610] hover:bg-[#EAE0C5]'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-xs shrink-0"
                        style={{ backgroundColor: el.color }}
                      />
                      <span className="truncate">{translate(el.nameRu)}</span>
                    </button>
                  );
                })}
              </div>

              <p className="mt-2 text-xs leading-relaxed text-[#5C4B35]">
                <strong className="text-[#1B1610] font-medium">
                  {translate(activeElemental.nameRu)} ({activeElemental.nameEn}):
                </strong>{' '}
                {activeElemental.urbanTrait}{' '}
                {onNavigate && (
                  <CrossLink
                    label="Подробнее о стихии"
                    tone="emerald"
                    onClick={() =>
                      onNavigate({
                        tab: 'catalog',
                        category: 'elementals',
                        itemId: activeElemental.id,
                      })
                    }
                  />
                )}
              </p>
            </section>
          </>
        )}

        {activeTab === 'causality' && (
          <div className="space-y-5">
            {/* Causal Pressure Controls */}
            {editable&&<section className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#1B1610]">
                  Живые рычаги причинности
                </h3>
                {onNavigate && (
                  <CrossLink
                    label="Законы мира"
                    onClick={() => onNavigate({ tab: 'catalog', category: 'causality' })}
                  />
                )}
              </div>

              <div>
                <div className="text-xs font-medium text-[#1B1610] mb-1.5">
                  Связность континента и изоляция
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      ['connected', 'Материк'],
                      ['strait', 'Пролив'],
                      ['isolated_ocean', 'За океаном'],
                    ] as [ContinentIsolationLevel, string][]
                  ).map(([iso, label]) => {
                    const active = (config.isolationLevel || 'connected') === iso;
                    return (
                      <button
                        key={iso}
                        type="button"
                        disabled={!editable}
                        onClick={() => updateField('isolationLevel', iso)}
                        className={`min-h-[38px] px-2 py-1 text-[11px] font-medium rounded-lg border transition-colors ${
                          active
                            ? 'bg-[#854D0E] border-[#854D0E] text-white'
                            : 'bg-[#F5ECD7] border-[#DCCB9E] text-[#1B1610] hover:bg-[#EDE0C4]'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[#F3E9D2] border border-[#DECBA1] space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#1B1610]">
                    Накал мятежей и подполья
                  </span>
                  <span className="font-mono-tabular font-semibold text-[#9A3412]">
                    +{config.rebellionBoost || 0}% (итого {city.causality.rebellionIndex}%)
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={60}
                  step={5}
                  value={config.rebellionBoost || 0}
                  disabled={!editable}
                  onChange={(e) => updateField('rebellionBoost', Number(e.target.value))}
                  aria-label="Усиление подполья и повстанцев"
                  className="w-full accent-[#9A3412] cursor-pointer"
                />
                <p className="text-[11px] text-[#5C4B35]">
                  При мятеже ≥ 52% горожане роют подземные катакомбы и тайный штаб прямо на карте города.
                </p>
              </div>
            </section>

            }
            {/* Telemetry Meters */}
            <section className="grid grid-cols-2 gap-2 text-xs">
              {[
                ['Мятежность', city.causality.rebellionIndex, '#9A3412'],
                ['Изоляция', city.causality.isolationIndex, '#1E40AF'],
                ['Торговля', city.causality.tradeIndex, '#854D0E'],
                ['Мор / санитария', city.causality.plagueRisk, '#475569'],
              ].map(([lbl, val, col]) => (
                <div
                  key={String(lbl)}
                  className="p-2.5 rounded-lg bg-[#F5ECD7] border border-[#DFCEAA]"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[#5C4B35]">{lbl}</span>
                    <span className="font-mono-tabular font-semibold text-[#1B1610]">{val}%</span>
                  </div>
                  <div className="h-1.5 bg-[#E4D5B7] rounded-full mt-1.5 overflow-hidden">
                    <div
                      className="h-full transition-all"
                      style={{ width: `${val}%`, backgroundColor: String(col) }}
                    />
                  </div>
                </div>
              ))}
            </section>

            <hr className="border-[#E4D5B7]" />

            {/* Active Causal Chains */}
            <section className="space-y-2.5">
              <h4 className="text-xs font-semibold text-[#1B1610]">
                Действующие цепочки причин ({city.causality.factors.length})
              </h4>
              {city.causality.factors.length === 0 ? (
                <p className="text-xs text-[#5C4B35] p-3 rounded-lg bg-[#F5ECD7] border border-[#DFCEAA]">
                  Обстановка в поселении спокойна. Попробуйте сменить расу, усилить мятеж или изолировать материк океаном!
                </p>
              ) : (
                city.causality.factors.map((cf) => (
                  <div
                    key={cf.id}
                    className="p-3 rounded-xl bg-[#F5ECD7] border border-[#DECBA1] space-y-1.5 text-xs"
                  >
                    <div className="font-semibold text-[#9A3412]">{cf.title}</div>
                    <p className="text-[#3B2F21]">
                      <strong>{translate("Причина:")}</strong> {cf.trigger}.
                    </p>
                    <p className="text-[#3B2F21]">
                      <strong>{translate("Следствие:")}</strong> {cf.effect}
                    </p>
                    <div className="text-[11px] font-medium text-[#0F766E]">
                      На карте: {cf.mapEffect}
                    </div>
                    {onNavigate && cf.linkedType && cf.linkedId && (
                      <div className="pt-1">
                        <CrossLink
                          label="Перейти к источнику в Каталоге"
                          onClick={() => {
                            const catMap = {
                              ideology: 'ideologies',
                              religion: 'religions',
                              tradition: 'traditions',
                              race: 'races',
                              era: 'eras',
                              elemental: 'elementals',
                            } as const;
                            onNavigate({
                              tab: 'catalog',
                              category: catMap[cf.linkedType!],
                              itemId: cf.linkedId,
                            });
                          }}
                        />
                      </div>
                    )}
                  </div>
                ))
              )}
            </section>
          </div>
        )}

        {activeTab === 'heraldry' && (
          <div className="space-y-5">
            {/* Heraldry: Coat of Arms + Flag */}
            <section className="space-y-3">
              <div className="flex items-baseline justify-between">
                <h3 className="text-sm font-semibold text-[#1B1610]">{translate("Герб и Знамя")}</h3>
                <span className="text-[11px] text-[#6B5A42]">процедурная геральдика</span>
              </div>
              <div className="flex items-center justify-around gap-4 p-4 rounded-xl bg-[#F3E9D2] border border-[#DECBA1]">
                <div className="flex flex-col items-center gap-1.5">
                  <HeraldryEmblem spec={city.heraldry} variant="shield" size={74} />
                  <span className="text-[11px] font-medium text-[#5C4B35]">{translate("Гербовый щит")}</span>
                </div>
                <div className="flex flex-col items-center gap-1.5">
                  <HeraldryEmblem spec={city.heraldry} variant="flag" size={64} />
                  <span className="text-[11px] font-medium text-[#5C4B35]">{translate("Стяг политии")}</span>
                </div>
              </div>
              <p className="text-xs leading-relaxed text-[#5C4B35]">
                Цвета щита и стяга рождены стихией «{translate(activeElemental.nameRu)}», форма щита — статусом «{POLITY_LABELS[config.polityType].name}», а символ отражает идеологию «{translate(activeIdeology.shortName)}» и веру «{translate(activeReligion.shortName)}».
              </p>
            </section>

            <hr className="border-[#E4D5B7]" />

            {/* Science & Education */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#1B1610] flex items-center gap-1.5">
                  <GraduationCap className="w-4 h-4 text-[#854D0E]" />
                  {translate("Наука и просвещение")}
                </h3>
                <span className="text-xs font-mono-tabular font-semibold text-[#854D0E]">
                  {city.science.literacyPercent}% грам.
                </span>
              </div>

              <div className="p-3 rounded-xl bg-[#F3E9D2] border border-[#DECBA1] space-y-1.5 text-xs">
                <div className="font-semibold text-[#1B1610]">
                  {city.science.institutionName}
                </div>
                <div className="text-[#854D0E] font-medium">
                  {city.science.allowed
                    ? `Статус: ${city.science.levelLabel}`
                    : `Ограничение: ${city.science.levelLabel}`}
                </div>
                <div className="text-[#3B2F21]">
                  <strong>{translate("Направление:")}</strong> {city.science.primaryField}
                </div>
                <p className="text-[#5C4B35] leading-relaxed pt-1">
                  {city.science.discoveryNote}
                </p>
              </div>
            </section>

            <hr className="border-[#E4D5B7]" />

            {/* Spore Civilization-Stage Style Symphonic Anthem Studio */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#1B1610] flex items-center gap-1.5">
                  <Music className="w-4 h-4 text-[#854D0E]" />
                  {translate("Симфония гимна (стиль Spore)")}
                </h3>
                <span className="text-xs font-mono-tabular text-[#6B5A42]">
                  {anthem.bpm} уд/мин
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-[#F3E9D2] border border-[#DECBA1] space-y-3">
                <div>
                  <div className="text-xs font-semibold text-[#1B1610]">
                    {anthem.styleName} · {anthem.modeName}
                  </div>
                  <div className="text-[11px] text-[#5C4B35]">{anthem.instrumentLabel}</div>
                </div>

                {editable&&<>
                {/* Orchestral Style Selector */}
                <div className="grid grid-cols-2 gap-1.5">
                  {ANTHEM_STYLES.map((st) => {
                    const active = anthem.styleId === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        disabled={!editable}
                        onClick={() => updateField('anthemStyleOverride', st.id as AnthemStyleId)}
                        className={`min-h-[34px] px-2 py-1 text-left text-[11px] font-medium rounded-md border transition-colors truncate ${
                          active
                            ? 'bg-[#854D0E] border-[#854D0E] text-white'
                            : 'bg-[#FAF6EC] border-[#CBB68B] text-[#1B1610] hover:bg-white'
                        }`}
                      >
                        {translate(st.name)}
                      </button>
                    );
                  })}
                </div>

                {/* 4 Live Track Toggles (Choir Pad / Lead / Bass / Timpani) */}
                <div>
                  <div className="text-[11px] text-[#6B5A42] mb-1">
                    {translate("Дорожки оркестра (вкл/выкл в реальном времени):")}
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {(
                      [
                        ['pad', 'Хор/Пэд'],
                        ['lead', 'Соло'],
                        ['bass', 'Бас'],
                        ['percussion', 'Литавры'],
                      ] as [keyof AnthemLayerMask, string][]
                    ).map(([trackKey, trackLabel]) => {
                      const on = anthemLayers[trackKey];
                      return (
                        <button
                          key={trackKey}
                          type="button"
                          disabled={!editable}
                          aria-pressed={on}
                          title={!editable?"Редактирование доступно в песочнице":undefined}
                          onClick={() =>
                            editable && setAnthemLayers((prev) => ({ ...prev, [trackKey]: !prev[trackKey] }))
                          }
                          className={`disabled:cursor-not-allowed disabled:opacity-60 min-h-[34px] px-1.5 py-1 text-[11px] font-medium rounded-md border transition-colors ${
                            on
                              ? 'bg-[#0F766E] border-[#0F766E] text-white'
                              : 'bg-[#FAF6EC]/70 border-[#CBB68B] text-[#6B5A42]'
                          }`}
                        >
                          {trackLabel}
                        </button>
                      );
                    })}
                  </div>
                </div>

                </>}
                {/* Current sixteen-step phrase visualizer */}
                <div className="grid grid-cols-16 gap-0.5 h-8 items-end">
                  {anthem.melodyMidi.slice(Math.max(0,Math.floor(activeBeat/16))*16,Math.max(0,Math.floor(activeBeat/16))*16+16).map((m, idx) => {
                    const isRest = m === -1;
                    const isHold = m === -2;
                    const isCurrent = activeBeat>=0 && activeBeat%16===idx;
                    const heightPct = isRest ? 18 : isHold ? 62 : Math.min(100, 42 + ((m - 52) % 16) * 4);
                    return (
                      <div
                        key={idx}
                        className={`rounded-xs transition-all ${
                          isCurrent
                            ? 'bg-[#B45309]'
                            : isRest
                            ? 'bg-[#D9C79E]'
                            : 'bg-[#854D0E]/55'
                        }`}
                        style={{ height: `${heightPct}%` }}
                      />
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={toggleAnthem}
                  className={`w-full min-h-[44px] flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-colors ${
                    isPlayingAnthem
                      ? 'bg-[#9A3412] text-white hover:bg-[#7C2D12]'
                      : 'bg-[#854D0E] text-white hover:bg-[#713F12]'
                  }`}
                >
                  {isPlayingAnthem ? (
                    <>
                      <Square className="w-3.5 h-3.5 fill-current" />
                      {translate("Остановить симфонию гимна")}
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 fill-current" />
                      {translate("Слушать оркестровый гимн (повтор)")}
                    </>
                  )}
                </button>

                <div className="space-y-1 pt-1 border-t border-[#DFCEAA]">
                  {anthem.stanzas.map((line, i) => (
                    <p key={i} className="text-xs italic text-[#3B2F21]">
                      «{line}»
                    </p>
                  ))}
                </div>
              </div>
            </section>
          </div>
        )}

        {activeTab === 'geography' && !editable&&<div className="space-y-4"><section><h3 className="text-xs text-[#6B5A42]">{translate("Ландшафт основания")}</h3><strong>{TERRAINS.find(t=>t.id===config.terrain)?.name}</strong><p className="text-xs">{TERRAINS.find(t=>t.id===config.terrain)?.desc}</p></section><section><h3 className="text-xs text-[#6B5A42]">{translate("Масштаб поселения")}</h3><strong>{SCALES.find(s=>s.id===config.scale)?.name}</strong><p className="text-xs">{city.metrics.urbanDensityLabel} · {city.metrics.fortificationLabel}</p></section></div>}
        {activeTab === 'geography' && editable && (
          <>
            {/* Terrain */}
            <section>
              <h3 className="text-sm font-semibold text-[#1B1610] mb-2">
                {translate("Ландшафт основания")}
              </h3>
              <div className="space-y-1.5">
                {TERRAINS.map((tr) => {
                  const active = config.terrain === tr.id;
                  return (
                    <button
                      key={tr.id}
                      type="button"
                      disabled={!editable}
                      onClick={() => updateField('terrain', tr.id as TerrainId)}
                      className={`w-full min-h-[44px] text-left px-3 py-2 rounded-lg border transition-colors ${
                        active
                          ? 'bg-[#EFE1C0] border-[#854D0E] text-[#1B1610]'
                          : 'bg-[#F5ECD7] border-[#DCCB9E] text-[#1B1610] hover:bg-[#EDE0C4]'
                      }`}
                    >
                      <div className="text-xs font-semibold">{translate(tr.name)}</div>
                      <div className="text-[11px] text-[#5C4B35] mt-0.5">{tr.desc}</div>
                    </button>
                  );
                })}
              </div>
            </section>

            <hr className="border-[#E4D5B7]" />

            {/* Scale */}
            <section>
              <h3 className="text-sm font-semibold text-[#1B1610] mb-2">
                {translate("Масштаб поселения")}
              </h3>
              <div className="grid grid-cols-2 gap-1.5">
                {SCALES.map((sc) => {
                  const active = config.scale === sc.id;
                  return (
                    <button
                      key={sc.id}
                      type="button"
                      disabled={!editable}
                      onClick={() => updateField('scale', sc.id as CityScaleId)}
                      className={`min-h-[44px] text-left px-3 py-2 rounded-lg border transition-colors ${
                        active
                          ? 'bg-[#854D0E] border-[#854D0E] text-white'
                          : 'bg-[#F5ECD7] border-[#DCCB9E] text-[#1B1610] hover:bg-[#EDE0C4]'
                      }`}
                    >
                      <div className="text-xs font-semibold">{translate(sc.name)}</div>
                      <div
                        className={`text-[11px] font-mono-tabular ${
                          active ? 'text-amber-100' : 'text-[#6B5A42]'
                        }`}
                      >
                        {sc.popRange}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            <hr className="border-[#E4D5B7]" />

            {/* Presets */}
            <section>
              <h3 className="text-sm font-semibold text-[#1B1610] mb-2">
                Готовые архетипы фэнтези-мира
              </h3>
              <div className="space-y-1.5">
                {PRESET_CITIES.map((pr) => (
                  <button
                    key={translate(pr.label)}
                    type="button"
                    disabled={!editable}
                    onClick={() =>
                      onChange({
                        ...config,
                        name: pr.name,
                        polityType: pr.polityType,
                        eraId: pr.eraId,
                        raceId: pr.raceId,
                        secondaryRaceId: undefined,
                        ideology: pr.ideology,
                        religion: pr.religion,
                        traditions: pr.traditions,
                        terrain: pr.terrain,
                        scale: pr.scale,
                        elementalId: pr.elementalId,
                        seed: pr.seed,
                      })
                    }
                    className="w-full min-h-[42px] flex items-center justify-between px-3 py-2 text-left rounded-lg border border-[#DCCB9E] bg-[#F5ECD7] hover:bg-[#EDE0C4] transition-colors"
                  >
                    <span className="text-xs font-semibold text-[#1B1610]">{translate(pr.label)}</span>
                    <span className="text-[11px] text-[#6B5A42]">{translate(pr.name)}</span>
                  </button>
                ))}
              </div>
            </section>
          </>
        )}

        {activeTab==='economy'&&<EconomyPanel economy={world.cities.find(c=>c.id===config.id)?.economy} routes={world.completedTrade??world.tradeRoutes} cityId={config.id} cities={world.cities}/>}
        {activeTab === 'chronicle' && (
          <div className="space-y-4">
            <div>
              <div className="text-xs text-[#6B5A42]">{translate("Девиз поселения")}</div>
              <p className="font-display text-xl italic font-semibold text-[#1B1610] mt-1">
                «{city.chronicle.motto}»
              </p>
            </div>

            <p className="text-xs leading-relaxed text-[#3B2F21]">{city.chronicle.summary}</p>

            <div className="p-2.5 rounded-lg bg-[#F3E9D2] border border-[#DECBA1] text-xs leading-relaxed text-[#3B2F21]">
              {city.chronicle.raceSynergyNote}
            </div>

            <hr className="border-[#E4D5B7]" />

            <div>
              <h4 className="text-xs font-semibold text-[#1B1610] mb-2">
                {translate("Градостроительные следствия на карте")}
              </h4>
              <ul className="space-y-2">
                {city.chronicle.spatialNotes.map((note, idx) => (
                  <li key={idx} className="text-xs leading-relaxed text-[#5C4B35]">
                    {note}
                  </li>
                ))}
              </ul>
            </div>

            <hr className="border-[#E4D5B7]" />

            <div>
              <h4 className="text-xs font-semibold text-[#1B1610] mb-2">
                Ключевые доминанты ({city.landmarks.length})
              </h4>
              <div className="space-y-2">
                {city.landmarks.map((lm) => (
                  <div key={lm.id} className="py-1.5 border-b border-[#E6D9BD] last:border-0">
                    <div className="text-xs font-semibold text-[#1B1610]">{translate(lm.name)}</div>
                    <div className="text-[11px] text-[#5C4B35] mt-0.5">{lm.description}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
