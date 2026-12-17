import {tr as translate} from "../i18n";
import React, { useEffect, useMemo, useState } from 'react';
import { ReligionId } from '../types/city';
import { WorldMapData } from '../types/world';
import { NavTarget } from '../types/navigation';
import { RACES, RELIGIONS } from '../data/doctrines';
import { ELEMENTALS, getElemental } from '../data/elementals';
import { generateSacredBooks } from '../engine/scriptureGenerator';
import { CrossLink } from './CrossLink';
import { Download, RefreshCw } from 'lucide-react';

interface ScriptureViewProps {
  editable:boolean;
  world: WorldMapData;
  initialReligion: ReligionId;
  initialCityName: string;
  initialElementalId: string;
  initialRaceId?: string;
  onNavigate?: (target: NavTarget) => void;
}

export const ScriptureView: React.FC<ScriptureViewProps> = ({
  editable,
  world,
  initialReligion,
  initialCityName,
  initialElementalId,
  initialRaceId = 'humans',
  onNavigate,
}) => {
  const [religion, setReligion] = useState<ReligionId>(initialReligion);
  const [elementalId, setElementalId] = useState<string>(initialElementalId);
  const [raceId, setRaceId] = useState<string>(initialRaceId);
  const [selectedBookIdx, setSelectedBookIdx] = useState<number>(0);
  const [variationSeed, setVariationSeed] = useState<number>(0);

  useEffect(() => {
    setReligion(initialReligion);
    setSelectedBookIdx(0);
  }, [initialReligion]);

  useEffect(() => {
    if (initialElementalId) setElementalId(initialElementalId);
  }, [initialElementalId]);

  useEffect(() => {
    if (initialRaceId) setRaceId(initialRaceId);
  }, [initialRaceId]);

  const canonicalCity=world.cities.find(c=>c.religion===religion&&c.name===initialCityName)??world.cities.find(c=>c.religion===religion);
  const readingRace=editable?raceId:canonicalCity?.raceId??initialRaceId;
  const readingElement=editable?elementalId:canonicalCity?.elementalId??initialElementalId;
  const readingCity=editable?initialCityName:canonicalCity?.name??world.worldName;
  useEffect(()=>{if(!editable){setVariationSeed(0);setRaceId(initialRaceId);setElementalId(initialElementalId);}},[editable,initialRaceId,initialElementalId]);
  const books = useMemo(
    () =>
      generateSacredBooks(
        religion,
        world,
        readingCity,
        readingElement,
        editable?variationSeed:0,
        readingRace
      ),
    [religion, world, readingCity, readingElement, variationSeed, readingRace, editable]
  );

  const activeBook = books[selectedBookIdx] || books[0];
  const relMeta = RELIGIONS.find((r) => r.id === religion) || RELIGIONS[0];
  const elemMeta = getElemental(readingElement);
  const raceMeta = RACES.find((r) => r.id === readingRace) || RACES[0];

  const exportBookTxt = () => {
    const lines: string[] = [
      `${activeBook.title.toUpperCase()}`,
      `${activeBook.subtitle}`,
      `Религия: ${translate(relMeta.name)} | Раса: ${translate(raceMeta.pluralName)} | Стихия: ${translate(elemMeta.nameRu)} | Свод: ${activeBook.compiledYear}`,
      '',
    ];
    activeBook.chapters.forEach((ch) => {
      lines.push(`=== ${ch.title} ===`);
      lines.push(`«${ch.epigraph}»`);
      lines.push('');
      ch.verses.forEach((v) => {
        lines.push(`${v.number}  ${v.text}`);
        if (v.scholia) {
          lines.push(`   [Толкование]: ${v.scholia}`);
        }
      });
      lines.push('');
    });

    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeBook.title.toLowerCase().replace(/\s+/g, '_')}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-[1280px] mx-auto px-3 sm:px-6 py-5 sm:py-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Sidebar: Religion + Race + Elemental Selection */}
        <aside className="lg:col-span-4 bg-[#FAF6EC] border border-[#D4C39C] rounded-xl p-4 space-y-5">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#1B1610]">
              {translate("Священные Писания и Своды")}
            </h1>
            <p className="text-xs text-[#5C4B35] mt-1">
              Для каждой из {RELIGIONS.length} религий создаются 3 канонические книги, впитавшие имя мира {world.worldName}, город {readingCity}, народ и стихию.
            </p>
          </div>

          {!editable&&<p className="text-xs text-[#6B5A42]">Чтение канона. Изменение народа, стихии и версии текста — только в песочнице.</p>}
          <hr className="border-[#E4D5B7]" />

          {/* Religion Selector */}
          <div>
            <div className="text-xs font-semibold text-[#1B1610] mb-2">
              01. Выберите религию ({RELIGIONS.length})
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {RELIGIONS.map((r) => {
                const active = religion === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      setReligion(r.id);
                      setSelectedBookIdx(0);
                    }}
                    className={`min-h-[40px] sm:min-h-[32px] text-left px-2.5 py-1.5 rounded-lg border text-xs transition-colors ${
                      active
                        ? 'bg-[#9A3412] border-[#9A3412] text-white font-medium'
                        : 'bg-[#F5ECD7] border-[#DCCB9E] text-[#1B1610] hover:bg-[#EDE0C4]'
                    }`}
                  >
                    <div className="truncate">{translate(r.shortName)}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {editable?<>
          {/* Race + Elemental Selectors */}
          <div className="space-y-3">
            <div>
              <label htmlFor="scr-race" className="block text-xs font-semibold text-[#1B1610] mb-1">
                02. Народ-хранитель канона
              </label>
              <select
                id="scr-race"
                value={readingRace}
                disabled={!editable}
                onChange={(e) => {if(editable)setRaceId(e.target.value);}}
                className="w-full min-h-[42px] sm:min-h-[36px] px-3 py-1.5 text-xs font-medium bg-[#F5ECD7] border border-[#CBB68B] rounded-lg text-[#1B1610]"
              >
                {RACES.map((r) => (
                  <option key={r.id} value={r.id}>
                    {translate(r.pluralName)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="scr-elem" className="block text-xs font-semibold text-[#1B1610] mb-1">
                03. Почитаемая стихия в тексте
              </label>
              <select
                id="scr-elem"
                value={readingElement}
                disabled={!editable}
                onChange={(e) => {if(editable)setElementalId(e.target.value);}}
                className="w-full min-h-[42px] sm:min-h-[36px] px-3 py-1.5 text-xs font-medium bg-[#F5ECD7] border border-[#CBB68B] rounded-lg text-[#1B1610]"
              >
                {ELEMENTALS.map((el) => (
                  <option key={el.id} value={el.id}>
                    {translate(el.nameRu)} ({el.nameEn}) — {el.epithet}
                  </option>
                ))}
              </select>
            </div>
          </div>

          </>:<div className="text-xs space-y-1"><p>Народ: {RACES.find(r=>r.id===readingRace)?.pluralName}</p><p>Стихия: {ELEMENTALS.find(el=>el.id===readingElement)?.nameRu}</p></div>}
          <hr className="border-[#E4D5B7]" />

          {/* Books for Selected Religion */}
          <div>
            <div className="text-xs font-semibold text-[#1B1610] mb-2">
              04. Книги и свитки канона ({books.length})
            </div>
            <div className="space-y-1.5">
              {books.map((bk, idx) => {
                const active = selectedBookIdx === idx;
                return (
                  <button
                    key={bk.id}
                    type="button"
                    onClick={() => setSelectedBookIdx(idx)}
                    className={`w-full min-h-[44px] text-left px-3 py-2 rounded-lg border transition-colors ${
                      active
                        ? 'bg-[#EFE1C0] border-[#854D0E] text-[#1B1610]'
                        : 'bg-[#F5ECD7] border-[#DCCB9E] text-[#1B1610] hover:bg-[#EDE0C4]'
                    }`}
                  >
                    <div className="text-[11px] text-[#6B5A42]">{bk.bookTypeLabel}</div>
                    <div className="text-xs font-semibold mt-0.5">{bk.title}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        {/* Right Manuscript Reader */}
        <article className="lg:col-span-8 bg-[#F7EEDB] border border-[#CBB68B] rounded-xl p-5 sm:p-10 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-[#DECBA1]">
            <div>
              <div className="text-xs text-[#6B5A42] flex flex-wrap items-center gap-x-2">
                {onNavigate ? (
                  <>
                    <CrossLink
                      tone="rust"
                      label={translate(relMeta.name)}
                      onClick={() =>
                        onNavigate({ tab: 'catalog', category: 'religions', itemId: relMeta.id })
                      }
                    />
                    <span>·</span>
                    <CrossLink
                      tone="indigo"
                      label={translate(raceMeta.pluralName)}
                      onClick={() =>
                        onNavigate({ tab: 'catalog', category: 'races', itemId: raceMeta.id })
                      }
                    />
                    <span>·</span>
                    <CrossLink
                      tone="emerald"
                      label={translate(elemMeta.nameRu)}
                      onClick={() =>
                        onNavigate({
                          tab: 'catalog',
                          category: 'elementals',
                          itemId: elemMeta.id,
                        })
                      }
                    />
                  </>
                ) : (
                  <span>
                    {translate(relMeta.name)} · {translate(raceMeta.pluralName)}
                  </span>
                )}
                <span>· {activeBook.bookTypeLabel} · {activeBook.compiledYear}</span>
              </div>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#1B1610] mt-1">
                {activeBook.title}
              </h2>
              <p className="font-display text-lg italic text-[#5C4B35] mt-1">
                {activeBook.subtitle}
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px]">
                {world.manifested.religionIds.includes(religion) ? (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-md font-semibold border border-emerald-700/35 bg-emerald-50 text-emerald-900">
                    Исповедуется в мире {world.worldName}
                  </span>
                ) : (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-md font-medium border border-[#CBB68B] bg-[#FAF6EC] text-[#6B5A42]">
                    Каноническое учение (не возникло в мире {world.worldName})
                  </span>
                )}
                {onNavigate &&
                  world.cities
                    .filter((c) => c.religion === religion)
                    .slice(0, 3)
                    .map((c) => (
                      <CrossLink
                        key={c.id}
                        label={translate(c.name)}
                        onClick={() => onNavigate({ tab: 'world', focusCityId: c.id })}
                      />
                    ))}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {editable&&<button
                type="button"
                disabled={!editable}
                onClick={() => {if(editable)setVariationSeed((s) => s + 1);}}
                className="inline-flex items-center gap-1.5 min-h-[42px] sm:min-h-[34px] px-3 py-1.5 text-xs font-medium text-[#1B1610] bg-[#FAF6EC] border border-[#CBB68B] rounded-lg hover:bg-[#EFE4CB] transition-colors whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                {translate("Новый список")}
              </button>}
              <button
                type="button"
                onClick={exportBookTxt}
                className="inline-flex items-center gap-1.5 min-h-[42px] sm:min-h-[34px] px-3 py-1.5 text-xs font-medium text-white bg-[#854D0E] rounded-lg hover:bg-[#713F12] transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                {translate("Скачать TXT")}
              </button>
            </div>
          </div>

          <div className="space-y-8">
            {activeBook.chapters.map((ch, cIdx) => (
              <section key={cIdx} className="space-y-4">
                <div>
                  <h3 className="font-display text-2xl font-bold text-[#1B1610]">{ch.title}</h3>
                  <p className="text-xs italic text-[#6B5A42] mt-1">«{ch.epigraph}»</p>
                </div>

                <div className="space-y-3.5">
                  {ch.verses.map((v) => (
                    <div key={v.number} className="space-y-1.5">
                      <p className="text-[15px] leading-relaxed text-[#2A2016]">
                        <span className="font-mono-tabular text-xs font-semibold text-[#9A3412] mr-2.5">
                          {v.number}
                        </span>
                        {v.text}
                      </p>
                      {v.scholia && (
                        <p className="text-xs leading-relaxed text-[#5C4B35] pl-8 italic">
                          Толкование зодчих: {v.scholia}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </article>
      </div>
    </div>
  );
};
