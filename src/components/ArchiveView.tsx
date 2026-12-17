import {tr as translate} from "../i18n";
import React, { useMemo, useState } from 'react';
import { CityConfig, LayerVisibility, MapThemeId } from '../types/city';
import { ERAS, IDEOLOGIES, POLITY_LABELS, RACES, RELIGIONS, TERRAINS } from '../data/doctrines';
import { getElemental } from '../data/elementals';
import { generateCity } from '../engine/cityGenerator';
import { CityMapCanvas } from './CityMapCanvas';
import { ComparisonView } from './ComparisonView';
import { HeraldryEmblem } from './HeraldryEmblem';
import { Trash2 } from 'lucide-react';

interface ArchiveViewProps {
  editable:boolean;
  baseConfig: CityConfig;
  savedConfigs: CityConfig[];
  onLoadCity: (cfg: CityConfig) => void;
  onDeleteCity: (id: string) => void;
  themeId: MapThemeId;
  layers: LayerVisibility;
}

export const ArchiveView: React.FC<ArchiveViewProps> = ({
  editable,
  baseConfig,
  savedConfigs,
  onLoadCity,
  onDeleteCity,
  themeId,
  layers,
}) => {
  const [subMode, setSubMode] = useState<'saved' | 'compare'>('saved');

  const cities = useMemo(
    () => savedConfigs.map((c) => generateCity(c)),
    [savedConfigs]
  );

  return (
    <div className="max-w-[1440px] mx-auto px-3 sm:px-6 py-5 sm:py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#1B1610]">
            {(subMode === 'saved'||!editable) ? 'Архив поселений и знамён' : 'Сравнение укладов, эпох и рас'}
          </h1>
          <p className="text-sm text-[#5C4B35] mt-1">
            {(subMode === 'saved'||!editable)
              ? 'Сохранённые планы городов, сёл и племён с их геральдикой и стихиями.'
              : 'Сопоставьте два поселения на одном рельефе с разными расами, эпохами, идеологиями и верами.'}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#EDE2C9] border border-[#D4C39C] rounded-lg">
          <button
            type="button"
            onClick={() => setSubMode('saved')}
            className={`min-h-[40px] sm:min-h-[32px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              (subMode === 'saved'||!editable)
                ? 'bg-[#FAF6EC] text-[#1B1610] shadow-xs'
                : 'text-[#6B5A42] hover:text-[#1B1610]'
            }`}
          >
            Сохранённые ({savedConfigs.length})
          </button>
          {editable&&<button
            type="button"
            disabled={!editable}
            onClick={() => setSubMode('compare')}
            className={`min-h-[40px] sm:min-h-[32px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              subMode === 'compare'
                ? 'bg-[#FAF6EC] text-[#1B1610] shadow-xs'
                : 'text-[#6B5A42] hover:text-[#1B1610]'
            }`}
          >
            {translate("Сравнение укладов")}
          </button>}
        </div>
      </div>

      {subMode === 'compare' && editable ? (
        <ComparisonView baseConfig={baseConfig} themeId={themeId} layers={layers} />
      ) : cities.length === 0 ? (
        <div className="p-10 sm:p-12 text-center bg-[#FAF6EC] border border-[#D4C39C] rounded-xl">
          <h2 className="font-display text-2xl font-semibold text-[#1B1610]">
            {translate("Архив пока пуст")}
          </h2>
          <p className="text-sm text-[#5C4B35] mt-2 max-w-md mx-auto">
            Откройте любое поселение на вкладке «Город» и нажмите «Сохранить», чтобы добавить его карту и герб в коллекцию.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {cities.map((city) => {
            const ideology = IDEOLOGIES.find((i) => i.id === city.config.ideology);
            const religion = RELIGIONS.find((r) => r.id === city.config.religion);
            const terrain = TERRAINS.find((t) => t.id === city.config.terrain);
            const race = RACES.find((r) => r.id === city.config.raceId);
            const era = ERAS.find((e) => e.id === city.config.eraId);
            const elem = getElemental(city.config.elementalId);
            return (
              <div
                key={city.config.id}
                className="flex flex-col bg-[#FAF6EC] border border-[#D4C39C] rounded-xl overflow-hidden"
              >
                <div className="h-56">
                  <CityMapCanvas city={city} themeId={themeId} layers={layers} compact />
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[11px] font-medium text-[#854D0E]">
                        {POLITY_LABELS[city.config.polityType].name} · {era?.shortName}
                      </div>
                      <h3 className="font-display text-2xl font-bold text-[#1B1610] truncate">
                        {translate(city.config.name)}
                      </h3>
                      <div className="text-xs text-[#5C4B35] mt-1">
                        {race?.name} · {ideology?.shortName} · {religion?.shortName} · {translate(elem.nameRu)} · {terrain?.name}
                      </div>
                    </div>
                    <HeraldryEmblem spec={city.heraldry} variant="shield" size={34} />
                  </div>
                  <div className="flex items-center justify-between pt-3 border-t border-[#E4D5B7]">
                    <button
                      type="button"
                      onClick={() => onLoadCity(city.config)}
                      className="min-h-[40px] sm:min-h-[34px] px-3.5 py-1.5 text-xs font-medium text-white bg-[#854D0E] rounded-lg hover:bg-[#713F12] transition-colors"
                    >
                      {translate("Открыть на карте")}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteCity(city.config.id)}
                      aria-label={`Удалить ${translate(city.config.name)}`}
                      className="min-w-[40px] min-h-[40px] flex items-center justify-center text-[#6B5A42] hover:text-[#DC2626] rounded-md transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
