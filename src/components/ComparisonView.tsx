import {tr as translate} from "../i18n";
import React, { useMemo, useState } from 'react';
import {
  CityConfig,
  EraId,
  IdeologyId,
  LayerVisibility,
  MapThemeId,
  PolityType,
  ReligionId,
  TerrainId,
} from '../types/city';
import { ERAS, IDEOLOGIES, POLITY_LABELS, RACES, RELIGIONS, TERRAINS } from '../data/doctrines';
import { ELEMENTALS } from '../data/elementals';
import { generateCity } from '../engine/cityGenerator';
import { CityMapCanvas } from './CityMapCanvas';
import { HeraldryEmblem } from './HeraldryEmblem';

interface ComparisonViewProps {
  baseConfig: CityConfig;
  themeId: MapThemeId;
  layers: LayerVisibility;
}

export const ComparisonView: React.FC<ComparisonViewProps> = ({
  baseConfig,
  themeId,
  layers,
}) => {
  const [sharedTerrain, setSharedTerrain] = useState<TerrainId>(baseConfig.terrain);

  const [leftPolity, setLeftPolity] = useState<PolityType>(baseConfig.polityType || 'state');
  const [leftEra, setLeftEra] = useState<EraId>(baseConfig.eraId || 'arcane_renaissance');
  const [leftRace, setLeftRace] = useState<string>(baseConfig.raceId || 'high_elves');
  const [leftIdeology, setLeftIdeology] = useState<IdeologyId>('imperial');
  const [leftReligion, setLeftReligion] = useState<ReligionId>('solar');
  const [leftElemental, setLeftElemental] = useState<string>(baseConfig.elementalId || 'solar');

  const [rightPolity, setRightPolity] = useState<PolityType>('tribe');
  const [rightEra, setRightEra] = useState<EraId>('tribal_dawn');
  const [rightRace, setRightRace] = useState<string>('wood_elves');
  const [rightIdeology, setRightIdeology] = useState<IdeologyId>('tribal_council');
  const [rightReligion, setRightReligion] = useState<ReligionId>('animist');
  const [rightElemental, setRightElemental] = useState<string>('nature');

  const leftCity = useMemo(
    () =>
      generateCity({
        ...baseConfig,
        id: 'cmp_left',
        name: 'Вариант А',
        terrain: sharedTerrain,
        polityType: leftPolity,
        eraId: leftEra,
        raceId: leftRace,
        ideology: leftIdeology,
        religion: leftReligion,
        elementalId: leftElemental,
      }),
    [baseConfig, sharedTerrain, leftPolity, leftEra, leftRace, leftIdeology, leftReligion, leftElemental]
  );

  const rightCity = useMemo(
    () =>
      generateCity({
        ...baseConfig,
        id: 'cmp_right',
        name: 'Вариант Б',
        terrain: sharedTerrain,
        polityType: rightPolity,
        eraId: rightEra,
        raceId: rightRace,
        ideology: rightIdeology,
        religion: rightReligion,
        elementalId: rightElemental,
      }),
    [baseConfig, sharedTerrain, rightPolity, rightEra, rightRace, rightIdeology, rightReligion, rightElemental]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-[#5C4B35]">
          Один рельеф и seed #{baseConfig.seed} — сравните влияние расы, эпохи, политии, идеологии и веры на структуру поселения.
        </p>

        <div className="flex items-center gap-2">
          <label htmlFor="cmp-terrain" className="text-xs font-medium text-[#5C4B35]">
            Общий рельеф:
          </label>
          <select
            id="cmp-terrain"
            value={sharedTerrain}
            onChange={(e) => setSharedTerrain(e.target.value as TerrainId)}
            className="min-h-[40px] sm:min-h-[34px] px-3 py-1.5 text-xs font-medium bg-[#FAF6EC] border border-[#CBB68B] rounded-lg text-[#1B1610]"
          >
            {TERRAINS.map((t) => (
              <option key={t.id} value={t.id}>
                {translate(t.name)}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Left Column */}
        <div className="flex flex-col bg-[#FAF6EC] border border-[#D4C39C] rounded-xl p-4 space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <div>
              <label className="block text-[11px] text-[#6B5A42] mb-1">Полития (А)</label>
              <select
                value={leftPolity}
                onChange={(e) => setLeftPolity(e.target.value as PolityType)}
                className="w-full min-h-[38px] sm:min-h-[32px] px-2 py-1 text-xs font-medium bg-[#F5ECD7] border border-[#CBB68B] rounded-lg"
              >
                {(Object.keys(POLITY_LABELS) as PolityType[]).map((pt) => (
                  <option key={pt} value={pt}>
                    {POLITY_LABELS[pt].name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[#6B5A42] mb-1">Эпоха (А)</label>
              <select
                value={leftEra}
                onChange={(e) => setLeftEra(e.target.value as EraId)}
                className="w-full min-h-[38px] sm:min-h-[32px] px-2 py-1 text-xs font-medium bg-[#F5ECD7] border border-[#CBB68B] rounded-lg"
              >
                {ERAS.map((er) => (
                  <option key={er.id} value={er.id}>
                    {translate(er.shortName)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[#6B5A42] mb-1">Раса (А)</label>
              <select
                value={leftRace}
                onChange={(e) => setLeftRace(e.target.value)}
                className="w-full min-h-[38px] sm:min-h-[32px] px-2 py-1 text-xs font-medium bg-[#F5ECD7] border border-[#CBB68B] rounded-lg"
              >
                {RACES.map((r) => (
                  <option key={r.id} value={r.id}>
                    {translate(r.name)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[#6B5A42] mb-1">Идеология (А)</label>
              <select
                value={leftIdeology}
                onChange={(e) => setLeftIdeology(e.target.value as IdeologyId)}
                className="w-full min-h-[38px] sm:min-h-[32px] px-2 py-1 text-xs font-medium bg-[#F5ECD7] border border-[#CBB68B] rounded-lg"
              >
                {IDEOLOGIES.map((i) => (
                  <option key={i.id} value={i.id}>
                    {translate(i.shortName)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[#6B5A42] mb-1">Религия (А)</label>
              <select
                value={leftReligion}
                onChange={(e) => setLeftReligion(e.target.value as ReligionId)}
                className="w-full min-h-[38px] sm:min-h-[32px] px-2 py-1 text-xs font-medium bg-[#F5ECD7] border border-[#CBB68B] rounded-lg"
              >
                {RELIGIONS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {translate(r.shortName)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[#6B5A42] mb-1">Стихия (А)</label>
              <select
                value={leftElemental}
                onChange={(e) => setLeftElemental(e.target.value)}
                className="w-full min-h-[38px] sm:min-h-[32px] px-2 py-1 text-xs font-medium bg-[#F5ECD7] border border-[#CBB68B] rounded-lg"
              >
                {ELEMENTALS.map((el) => (
                  <option key={el.id} value={el.id}>
                    {translate(el.nameRu)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="h-[380px] sm:h-[420px]">
            <CityMapCanvas city={leftCity} themeId={themeId} layers={layers} compact />
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#5C4B35]">
              <span className="font-semibold text-[#1B1610]">{leftCity.metrics.streetTopologyLabel}</span>
              <span aria-hidden="true">·</span>
              <span>Население: <strong className="font-mono-tabular">{leftCity.metrics.population.toLocaleString('ru-RU')}</strong></span>
              <span aria-hidden="true">·</span>
              <span>Наука: <strong className="font-mono-tabular">{leftCity.science.literacyPercent}%</strong></span>
            </div>
            <HeraldryEmblem spec={leftCity.heraldry} variant="shield" size={28} />
          </div>
        </div>

        {/* Right Column */}
        <div className="flex flex-col bg-[#FAF6EC] border border-[#D4C39C] rounded-xl p-4 space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <div>
              <label className="block text-[11px] text-[#6B5A42] mb-1">Полития (Б)</label>
              <select
                value={rightPolity}
                onChange={(e) => setRightPolity(e.target.value as PolityType)}
                className="w-full min-h-[38px] sm:min-h-[32px] px-2 py-1 text-xs font-medium bg-[#F5ECD7] border border-[#CBB68B] rounded-lg"
              >
                {(Object.keys(POLITY_LABELS) as PolityType[]).map((pt) => (
                  <option key={pt} value={pt}>
                    {POLITY_LABELS[pt].name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[#6B5A42] mb-1">Эпоха (Б)</label>
              <select
                value={rightEra}
                onChange={(e) => setRightEra(e.target.value as EraId)}
                className="w-full min-h-[38px] sm:min-h-[32px] px-2 py-1 text-xs font-medium bg-[#F5ECD7] border border-[#CBB68B] rounded-lg"
              >
                {ERAS.map((er) => (
                  <option key={er.id} value={er.id}>
                    {translate(er.shortName)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[#6B5A42] mb-1">Раса (Б)</label>
              <select
                value={rightRace}
                onChange={(e) => setRightRace(e.target.value)}
                className="w-full min-h-[38px] sm:min-h-[32px] px-2 py-1 text-xs font-medium bg-[#F5ECD7] border border-[#CBB68B] rounded-lg"
              >
                {RACES.map((r) => (
                  <option key={r.id} value={r.id}>
                    {translate(r.name)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[#6B5A42] mb-1">Идеология (Б)</label>
              <select
                value={rightIdeology}
                onChange={(e) => setRightIdeology(e.target.value as IdeologyId)}
                className="w-full min-h-[38px] sm:min-h-[32px] px-2 py-1 text-xs font-medium bg-[#F5ECD7] border border-[#CBB68B] rounded-lg"
              >
                {IDEOLOGIES.map((i) => (
                  <option key={i.id} value={i.id}>
                    {translate(i.shortName)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[#6B5A42] mb-1">Религия (Б)</label>
              <select
                value={rightReligion}
                onChange={(e) => setRightReligion(e.target.value as ReligionId)}
                className="w-full min-h-[38px] sm:min-h-[32px] px-2 py-1 text-xs font-medium bg-[#F5ECD7] border border-[#CBB68B] rounded-lg"
              >
                {RELIGIONS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {translate(r.shortName)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[#6B5A42] mb-1">Стихия (Б)</label>
              <select
                value={rightElemental}
                onChange={(e) => setRightElemental(e.target.value)}
                className="w-full min-h-[38px] sm:min-h-[32px] px-2 py-1 text-xs font-medium bg-[#F5ECD7] border border-[#CBB68B] rounded-lg"
              >
                {ELEMENTALS.map((el) => (
                  <option key={el.id} value={el.id}>
                    {translate(el.nameRu)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="h-[380px] sm:h-[420px]">
            <CityMapCanvas city={rightCity} themeId={themeId} layers={layers} compact />
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#5C4B35]">
              <span className="font-semibold text-[#1B1610]">{rightCity.metrics.streetTopologyLabel}</span>
              <span aria-hidden="true">·</span>
              <span>Население: <strong className="font-mono-tabular">{rightCity.metrics.population.toLocaleString('ru-RU')}</strong></span>
              <span aria-hidden="true">·</span>
              <span>Наука: <strong className="font-mono-tabular">{rightCity.science.literacyPercent}%</strong></span>
            </div>
            <HeraldryEmblem spec={rightCity.heraldry} variant="shield" size={28} />
          </div>
        </div>
      </div>
    </div>
  );
};
