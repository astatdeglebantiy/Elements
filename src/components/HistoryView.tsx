import React, { useEffect, useState } from 'react';
import { HistoryEventCategory, WorldChronicle, WorldCityPin, WorldMapData } from '../types/world';
import { NavTarget } from '../types/navigation';
import { getElemental } from '../data/elementals';
import { IDEOLOGIES, RACES, RELIGIONS } from '../data/doctrines';
import { CrossLink } from './CrossLink';
import { RefreshCw } from 'lucide-react';

interface HistoryViewProps {
  world: WorldMapData;
  chronicle: WorldChronicle;
  onRegenerateWorld: () => void;
  onOpenCity: (pin: WorldCityPin) => void;
  onNavigate?: (target: NavTarget) => void;
  initialCategory?: HistoryEventCategory | 'all';
}

const CATEGORY_LABELS: Record<HistoryEventCategory, string> = {
  cosmogony: 'Космогония',
  cataclysm: 'Раскол и катаклизмы',
  great_place: 'Великие места',
  empire: 'Основание политий',
  schism: 'Канон и вера',
  rebellion: 'Мятежи и подполье',
  science: 'Наука и академии',
  alliance: 'Союзы и пакты',
  war: 'Войны',
  wonder: 'Великие деяния',
};

export const HistoryView: React.FC<HistoryViewProps> = ({
  world,
  chronicle,
  onRegenerateWorld,
  onOpenCity,
  onNavigate,
  initialCategory = 'all',
}) => {
  const [selectedEra, setSelectedEra] = useState<number | 'all'>('all');
  const [selectedCat, setSelectedCat] = useState<HistoryEventCategory | 'all'>(initialCategory);

  useEffect(() => {
    setSelectedCat(initialCategory);
  }, [initialCategory]);

  const filteredEvents = chronicle.events.filter((ev) => {
    if (selectedEra !== 'all' && ev.eraIndex !== selectedEra) return false;
    if (selectedCat !== 'all' && ev.category !== selectedCat) return false;
    return true;
  });

  return (
    <div className="max-w-[1200px] mx-auto px-3 sm:px-6 py-5 sm:py-6 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-xs text-[#6B5A42]">
            Мировая летопись · Текущий год: <span className="font-mono-tabular">{chronicle.currentYear}</span> от Сотворения
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#1B1610] mt-1">
            История мира {chronicle.worldName}
          </h1>
          <p className="text-sm text-[#5C4B35] mt-1 max-w-2xl">
            Хроника охватывает Великий Раскол континентов, уцелевшие и навсегда утраченные великие места, восстания с катакомбами и все союзы.
          </p>
        </div>

        <button
          type="button"
          onClick={onRegenerateWorld}
          className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] px-4 py-2 text-xs font-medium text-[#1B1610] bg-[#FAF6EC] border border-[#CBB68B] rounded-lg hover:bg-[#EFE4CB] transition-colors whitespace-nowrap"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Создать новый мир и историю
        </button>
      </div>

      {/* Eras Overview Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {chronicle.eras.map((era) => {
          const active = selectedEra === era.index;
          return (
            <button
              key={era.index}
              type="button"
              onClick={() => setSelectedEra(active ? 'all' : era.index)}
              className={`min-h-[44px] text-left p-3.5 rounded-xl border transition-colors ${
                active
                  ? 'bg-[#854D0E] border-[#854D0E] text-white'
                  : 'bg-[#FAF6EC] border-[#D4C39C] text-[#1B1610] hover:bg-[#F3E9D2]'
              }`}
            >
              <div
                className={`text-[11px] font-mono-tabular ${
                  active ? 'text-amber-100' : 'text-[#6B5A42]'
                }`}
              >
                {era.span}
              </div>
              <div className="text-xs font-semibold mt-1">{era.name}</div>
              <div
                className={`text-[11px] mt-1 leading-snug ${
                  active ? 'text-amber-50' : 'text-[#5C4B35]'
                }`}
              >
                {era.theme}
              </div>
            </button>
          );
        })}
      </div>

      {/* Category Filter */}
      <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-[#EDE2C9] border border-[#D4C39C] rounded-lg w-fit">
        <button
          type="button"
          onClick={() => setSelectedCat('all')}
          className={`min-h-[38px] sm:min-h-[30px] px-3 py-1 text-xs font-medium rounded-md transition-colors ${
            selectedCat === 'all'
              ? 'bg-[#FAF6EC] text-[#1B1610] shadow-xs'
              : 'text-[#6B5A42] hover:text-[#1B1610]'
          }`}
        >
          Все события
        </button>
        {(Object.keys(CATEGORY_LABELS) as HistoryEventCategory[]).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCat(cat)}
            className={`min-h-[38px] sm:min-h-[30px] px-3 py-1 text-xs font-medium rounded-md transition-colors ${
              selectedCat === cat
                ? 'bg-[#FAF6EC] text-[#1B1610] shadow-xs'
                : 'text-[#6B5A42] hover:text-[#1B1610]'
            }`}
          >
            {CATEGORY_LABELS[cat]}
          </button>
        ))}
      </div>

      {/* Timeline List */}
      <div className="bg-[#FAF6EC] border border-[#D4C39C] rounded-xl divide-y divide-[#E4D5B7]">
        {filteredEvents.map((ev) => {
          const elem = getElemental(ev.elementalId);
          const linkedCity = ev.relatedCityId
            ? world.cities.find((c) => c.id === ev.relatedCityId)
            : undefined;
          const linkedRace = ev.linkedRaceId
            ? RACES.find((r) => r.id === ev.linkedRaceId)
            : undefined;
          const linkedIdeology = ev.linkedIdeologyId
            ? IDEOLOGIES.find((i) => i.id === ev.linkedIdeologyId)
            : undefined;
          const linkedReligion = ev.linkedReligionId
            ? RELIGIONS.find((r) => r.id === ev.linkedReligionId)
            : undefined;
          const linkedGp = ev.linkedGreatPlaceId
            ? world.greatPlaces.find((g) => g.id === ev.linkedGreatPlaceId)
            : undefined;
          const linkedCont = ev.linkedContinentId
            ? world.continents.find((c) => c.id === ev.linkedContinentId)
            : undefined;

          return (
            <div key={ev.id} className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start gap-4">
              <div className="sm:w-36 shrink-0">
                <div className="text-lg font-bold font-mono-tabular text-[#854D0E]">
                  {ev.year} г.
                </div>
                <div className="text-xs text-[#6B5A42] mt-0.5">
                  {CATEGORY_LABELS[ev.category]}
                </div>
              </div>

              <div className="flex-1 min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B5A42]">
                  <span>{ev.eraName}</span>
                  <span aria-hidden="true">·</span>
                  {onNavigate ? (
                    <CrossLink
                      tone="emerald"
                      prefix="Стихия:"
                      label={elem.nameRu}
                      onClick={() =>
                        onNavigate({ tab: 'catalog', category: 'elementals', itemId: elem.id })
                      }
                    />
                  ) : (
                    <span className="text-[#1B1610] font-medium">Стихия: {elem.nameRu}</span>
                  )}
                </div>

                <h3 className="font-display text-2xl font-bold text-[#1B1610]">
                  {ev.title}
                </h3>

                <p className="text-sm leading-relaxed text-[#3B2F21] max-w-3xl">
                  {ev.summary}
                </p>

                {ev.causalChain && (
                  <div className="text-xs text-[#713F12] bg-[#F5ECD7] px-3 py-2 rounded-lg border border-[#E0CFA8] max-w-3xl">
                    <strong>Причинно-следственная связь:</strong> {ev.causalChain}
                  </div>
                )}

                {onNavigate && (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs pt-1">
                    {linkedReligion && (
                      <CrossLink
                        tone="rust"
                        prefix="Вера:"
                        label={linkedReligion.shortName}
                        onClick={() =>
                          onNavigate({
                            tab: 'scriptures',
                            religionId: linkedReligion.id,
                            elementalId: ev.elementalId,
                            raceId: ev.linkedRaceId,
                          })
                        }
                      />
                    )}
                    {linkedIdeology && (
                      <CrossLink
                        tone="indigo"
                        prefix="Уклад:"
                        label={linkedIdeology.shortName}
                        onClick={() =>
                          onNavigate({
                            tab: 'catalog',
                            category: 'ideologies',
                            itemId: linkedIdeology.id,
                          })
                        }
                      />
                    )}
                    {linkedRace && (
                      <CrossLink
                        tone="indigo"
                        prefix="Народ:"
                        label={linkedRace.pluralName}
                        onClick={() =>
                          onNavigate({
                            tab: 'catalog',
                            category: 'races',
                            itemId: linkedRace.id,
                          })
                        }
                      />
                    )}
                    {linkedGp && (
                      <CrossLink
                        tone="amber"
                        prefix="Объект:"
                        label={`${linkedGp.name} (${linkedGp.statusLabel})`}
                        onClick={() =>
                          linkedGp.status === 'lost'
                            ? onNavigate({
                                tab: 'catalog',
                                category: 'great_places',
                                itemId: linkedGp.id,
                              })
                            : onNavigate({ tab: 'world', focusGreatPlaceId: linkedGp.id })
                        }
                      />
                    )}
                    {linkedCont && (
                      <CrossLink
                        prefix="Материк:"
                        label={linkedCont.label}
                        onClick={() =>
                          onNavigate({
                            tab: 'catalog',
                            category: 'continents',
                            itemId: linkedCont.id,
                          })
                        }
                      />
                    )}
                  </div>
                )}
              </div>

              {linkedCity && (
                <div className="shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenCity(linkedCity)}
                    className="min-h-[42px] sm:min-h-[34px] px-3.5 py-1.5 text-xs font-medium text-[#713F12] bg-[#F3E9D2] border border-[#CBB68B] rounded-lg hover:bg-[#EAE0C5] transition-colors whitespace-nowrap"
                  >
                    Открыть {linkedCity.name}
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
