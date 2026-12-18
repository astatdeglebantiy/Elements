import React, {useEffect, useMemo, useState} from 'react';
import {BookOpen, Download, Plus, Search, Shuffle, Trash2} from 'lucide-react';
import {CONCEPTS, NOUNS, VERBS, ADJECTIVES, PRONOUNS, DEFAULT_PROFILE, derive, generateLanguage, makeToponym, romanize, pronounce, partOfSpeech, type PartOfSpeech, type NounId, type PronounId, type VerbId, type AdjectiveId, type Derivation, type GeneratedLanguage, type Profile, type RootId, type Word} from '../engine/languages';
import {DEFAULT_CLAUSE, formatClause, randomClause, type Clause, type Tense} from '../engine/languages/syntax';
import type {Language} from '../i18n';

type Section = 'overview' | 'phonology' | 'grammar' | 'dictionary' | 'script' | 'sentences';
type Spec = {seed: number; profile: Profile};
type Workspace = {draft: Spec; saved: Spec[]};
type Form = 'root' | Derivation;
const FORMS: Form[] = ['root','agent','adjective','place','plural'];
const panel = 'rounded-xl border border-[#D4C39C] bg-[#FAF6EC] p-4 sm:p-5';
const field = 'w-full min-w-0 rounded-lg border border-[#CBB68B] bg-[#FFFBF1] px-3 py-2 text-sm';
const button = 'inline-flex items-center justify-center gap-2 rounded-lg border border-[#CBB68B] px-3 py-2 text-sm font-medium hover:bg-[#EDE2C9] disabled:opacity-40 disabled:cursor-not-allowed';
const primary = 'inline-flex items-center justify-center gap-2 rounded-lg bg-[#854D0E] px-3 py-2 text-sm font-semibold text-white hover:bg-[#713F12] disabled:opacity-40 disabled:cursor-not-allowed';
const muted = 'text-[#6B5A42]';
const title = 'font-display text-2xl font-bold';
const keyOf = (spec: Spec) => [spec.seed,spec.profile.consonants,spec.profile.vowels,spec.profile.closedSyllables].join(':');
const specOf = (l: GeneratedLanguage): Spec => ({seed:l.seed,profile:l.profile});
const isSpec = (value: unknown): value is Spec => {
  if (!value || typeof value !== 'object') return false;
  const v = value as Spec;
  return Number.isSafeInteger(v.seed) && !!v.profile &&
    Number.isInteger(v.profile.consonants) && v.profile.consonants >= 6 && v.profile.consonants <= 27 &&
    Number.isInteger(v.profile.vowels) && v.profile.vowels >= 3 && v.profile.vowels <= 9 &&
    Number.isFinite(v.profile.closedSyllables) && v.profile.closedSyllables >= 0 && v.profile.closedSyllables <= 1;
};
const defaultSpec = (worldSeed: number): Spec => ({seed: worldSeed,profile:{...DEFAULT_PROFILE}});
function readWorkspace(worldSeed: number): Workspace {
  const fallback = {draft:defaultSpec(worldSeed),saved:[]};
  try {
    const raw = localStorage.getItem('elements_languages_v1:' + worldSeed);
    if (!raw) return fallback;
    const data = JSON.parse(raw);
    const saved: Spec[] = Array.isArray(data?.saved) ? data.saved.filter(isSpec) : [];
    return {draft:isSpec(data?.draft)?data.draft:fallback.draft,saved:[...new Map(saved.map(s => [keyOf(s),s])).values()]};
  } catch { return fallback; }
}
function nameOf(l: GeneratedLanguage) {
  const name = romanize(l,derive(l,'people','adjective'));
  return name[0].toUpperCase() + name.slice(1);
}
const wordFor = (l: GeneratedLanguage,id: RootId,form: Form): Word => form==='root'?l.roots[id]:derive(l,id,form);

function WordScript({language,word,large=false}: {language:GeneratedLanguage;word:Word;large?:boolean}) {
  const paths = new Map(language.script.glyphs.map(g=>[g.phoneme,g.path]));
  const phonemes = word.flat();
  return <span className="inline-flex max-w-full flex-wrap gap-0.5 align-middle" dir={language.script.direction} aria-label={romanize(language,word)}>
    {phonemes.map((p,index)=><svg key={index} aria-hidden="true" viewBox="0 0 24 26" className={large?'h-12 sm:h-16 w-auto':'h-7 w-auto'} fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinejoin="round" strokeLinecap="round"><path d={paths.get(p)}/></svg>)}
  </span>;
}
export function LanguagesView({worldSeed,uiLanguage}: {worldSeed:number;uiLanguage:Language}) {
  const t = (ru:string,en:string) => uiLanguage==='en'?en:ru;
  const [workspace,setWorkspace] = useState(()=>readWorkspace(worldSeed));
  const [seedInput,setSeedInput] = useState(String(workspace.draft.seed));
  const [section,setSection] = useState<Section>('overview');
  const [pos,setPos] = useState<PartOfSpeech|'all'>('all');
  const [clause,setClause] = useState<Clause>(DEFAULT_CLAUSE);
  const [query,setQuery] = useState('');
  const [form,setForm] = useState<Form>('root');
  const [wordId,setWordId] = useState<RootId>('light');
  const [wordForm,setWordForm] = useState<Form>('root');
  const [feature,setFeature] = useState<RootId>('river');
  const [place,setPlace] = useState<RootId>('city');
  const [storageError,setStorageError] = useState(false);
  const generated = useMemo(()=>generateLanguage(workspace.draft.seed,workspace.draft.profile),[workspace.draft]);
  const savedLanguageNames = useMemo(()=>workspace.saved.map(spec=>({spec,name:nameOf(generateLanguage(spec.seed,spec.profile))})),[workspace.saved]);
  const saved = workspace.saved.some(spec=>keyOf(spec)===keyOf(workspace.draft));
  useEffect(()=>{
    try {localStorage.setItem('elements_languages_v1:'+worldSeed,JSON.stringify(workspace));setStorageError(false);}
    catch {setStorageError(true);}
  },[worldSeed,workspace]);
  const updateDraft = (spec:Spec) => {setSeedInput(String(spec.seed));setWorkspace(w=>({...w,draft:spec}));};
  const updateProfile = (profile:Partial<Profile>) => setWorkspace(w=>({...w,draft:{...w.draft,profile:{...w.draft.profile,...profile}}}));
  const seedValid = seedInput.trim()!=='' && Number.isSafeInteger(Number(seedInput));
  const sections: [Section,string][] = [
    ['overview',t('Обзор','Overview')],['phonology',t('Фонология','Phonology')],
    ['grammar',t('Грамматика','Grammar')],['sentences',t('Предложения','Sentences')],['dictionary',t('Словарь','Dictionary')],['script',t('Письменность','Writing')],
  ];
  const formNames: Record<Form,string> = {root:t('Корень','Root'),agent:t('Деятель','Agent'),adjective:t('Признак','Adjective'),place:t('Место','Place'),plural:t('Множ. число','Plural')};
  const labelOf = (id:RootId) => uiLanguage==='en'?id:CONCEPTS.find(c=>c[0]===id)![1];
  const posNames: Record<PartOfSpeech,string> = {noun:t('Существительное','Noun'),verb:t('Глагол','Verb'),adjective:t('Прилагательное','Adjective'),pronoun:t('Местоимение','Pronoun')};
  const sentence = formatClause(generated,clause);
  const options = (entries:ReadonlyArray<readonly [RootId,string]>) => entries.map(([id])=><option key={id} value={id}>{labelOf(id)}</option>);
  const dictionary = CONCEPTS.filter(([id])=>(pos==='all'||partOfSpeech(id)===pos)&&(form==='root'||partOfSpeech(id)==='noun'||form==='agent'&&partOfSpeech(id)==='verb')).map(([id])=>({id,label:labelOf(id),word:wordFor(generated,id,form)}))
    .filter(row=>[row.label,row.id,romanize(generated,row.word),row.word.flat().join(''),pronounce(generated,row.word),posNames[partOfSpeech(row.id)]].some(v=>v.toLowerCase().includes(query.trim().toLowerCase())));
  const scriptWord = wordFor(generated,wordId,wordForm);
  const exportLanguage = () => {
    const blob = new Blob([JSON.stringify(generated,null,2)],{type:'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');a.href=url;a.download='elements-language-'+generated.seed+'.json';document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  const renderConceptOptions = () => CONCEPTS.map(([id])=><option key={id} value={id}>{labelOf(id)}</option>);
  return <div className="max-w-[1440px] mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-4">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold">{t('Языки','Languages')}</h1>
        <p className={'text-sm mt-1 '+muted}>{t('Мастерская языков текущего мира. Пока без привязки к народам и территориям.','Language workshop for this world. Languages are not yet assigned to peoples or territories.')}</p>
      </div>
      <button className={button} onClick={exportLanguage}><Download className="w-4 h-4"/>{t('Экспорт JSON','Export JSON')}</button>
    </header>
    {storageError&&<p role="alert" className="text-sm text-red-800">{t('Локальное сохранение недоступно. Экспортируйте язык.','Local storage unavailable. Export the language.')}</p>}
    <div className="grid gap-4 lg:grid-cols-[280px_minmax(0,1fr)] items-start">
      <aside className="space-y-4">
        <section className={panel+' space-y-4'}>
          <h2 className={title}>{t('Генерация','Generation')}</h2>
          <form className="space-y-2" onSubmit={e=>{e.preventDefault();if(seedValid)updateDraft({...workspace.draft,seed:Number(seedInput)});}}>
            <label htmlFor="language-seed" className="text-xs font-semibold">Seed</label>
            <div className="flex gap-2">
              <input id="language-seed" className={field} inputMode="numeric" value={seedInput} onChange={e=>setSeedInput(e.target.value)} aria-invalid={!seedValid}/>
              <button type="submit" className={primary} disabled={!seedValid||Number(seedInput)===generated.seed}>{t('ОК','Apply')}</button>
              <button type="button" title={t('Случайный seed','Random seed')} aria-label={t('Случайный seed','Random seed')} className={button} onClick={()=>updateDraft({...workspace.draft,seed:crypto.getRandomValues(new Uint32Array(1))[0]})}><Shuffle className="w-4 h-4"/></button>
            </div>
            {!seedValid&&<p role="alert" className="text-xs text-red-800">{t('Введите целое число в безопасном диапазоне.','Enter a safe integer.')}</p>}
          </form>
          <label className="block text-sm">{t('Согласные','Consonants')} <strong className="float-right font-mono-tabular">{generated.profile.consonants}</strong>
            <input className="block w-full mt-2 accent-[#854D0E]" type="range" min={6} max={27} value={generated.profile.consonants} onChange={e=>updateProfile({consonants:Number(e.target.value)})}/>
          </label>
          <label className="block text-sm">{t('Гласные','Vowels')} <strong className="float-right font-mono-tabular">{generated.profile.vowels}</strong>
            <input className="block w-full mt-2 accent-[#854D0E]" type="range" min={3} max={9} value={generated.profile.vowels} onChange={e=>updateProfile({vowels:Number(e.target.value)})}/>
          </label>
          <label className="block text-sm">{t('Закрытые слоги','Closed syllables')} <strong className="float-right font-mono-tabular">{Math.round(generated.profile.closedSyllables*100)}%</strong>
            <input className="block w-full mt-2 accent-[#854D0E]" type="range" min={0} max={100} value={Math.round(generated.profile.closedSyllables*100)} onChange={e=>updateProfile({closedSyllables:Number(e.target.value)/100})}/>
          </label>
          <div className="flex flex-col gap-2">
            <button className={primary} disabled={saved} onClick={()=>setWorkspace(w=>({...w,saved:[...w.saved,specOf(generated)]}))}><Plus className="w-4 h-4"/>{saved?t('В коллекции','In collection'):t('Сохранить язык','Save language')}</button>
            <button className={button} onClick={()=>updateDraft(defaultSpec(worldSeed))}>{t('Сбросить профиль','Reset profile')}</button>
          </div>
        </section>
        <section className={panel}>
          <h2 className={title+' mb-3'}>{t('Коллекция','Collection')} <span className="text-sm font-sans font-normal">{workspace.saved.length}</span></h2>
          {!workspace.saved.length?<p className={'text-sm '+muted}>{t('Сохраните понравившийся язык, чтобы вернуться к нему.','Save a language to return to it later.')}</p>:
          <ul className="space-y-2">{savedLanguageNames.map(({spec,name})=><li key={keyOf(spec)} className={'flex items-center gap-1 rounded-lg border '+(keyOf(workspace.draft)===keyOf(spec)?'border-[#854D0E] bg-[#EDE2C9]':'border-[#E4D5B7]')}>
            <button onClick={()=>updateDraft(spec)} className="flex-1 min-w-0 text-left px-3 py-2"><span className="block font-semibold truncate">{name}</span><span className={'block text-xs '+muted}>Seed {spec.seed}</span></button>
            <button className="p-3 text-[#6B5A42] hover:text-red-800" title={t('Убрать из коллекции','Remove from collection')} aria-label={t('Удалить ','Remove ')+name} onClick={()=>setWorkspace(w=>({...w,saved:w.saved.filter(s=>keyOf(s)!==keyOf(spec))}))}><Trash2 className="w-4 h-4"/></button>
          </li>)}</ul>}
        </section>
      </aside>
      <article className="min-w-0 space-y-4">
        <section className={panel+' !p-0 overflow-hidden'}>
          <div className="p-4 sm:p-6 flex flex-wrap justify-between gap-4 items-center border-b border-[#D4C39C]">
            <div className="min-w-0"><div className={'text-xs '+muted}>Seed {generated.seed} · v{generated.version}</div><h2 className="font-display text-4xl sm:text-5xl font-bold break-all">{nameOf(generated)}</h2></div>
            <div className="text-[#854D0E]"><WordScript language={generated} word={derive(generated,'people','adjective')} large/></div>
          </div>
          <nav aria-label={t('Разделы языка','Language sections')} className="flex flex-wrap gap-x-3 gap-y-1 px-4 sm:px-6 bg-[#EDE2C9]/50">
            {sections.map(([id,label])=><button key={id} aria-current={section===id?'page':undefined} className={'py-3 text-sm whitespace-nowrap border-b-2 '+(section===id?'border-[#854D0E] font-semibold text-[#854D0E]':'border-transparent '+muted)} onClick={()=>setSection(id)}>{label}</button>)}
          </nav>
        </section>
        {section==='overview'&&<>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[[generated.inventory.length,t('Фонем','Phonemes')],[CONCEPTS.length,t('Корней','Roots')],[4,t('Части речи','Parts of speech')],[generated.script.glyphs.length,t('Графем','Graphemes')]].map(([value,label])=><div key={label} className={panel+' !p-3'}><div className="font-display text-3xl font-bold">{value}</div><div className={'text-xs '+muted}>{label}</div></div>)}
          </div>
          <section className={panel+' space-y-3'}>
            <h3 className={title}>{t('Образцы лексики','Lexical samples')}</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6">{(['sun','moon','water','fire','forest','magic'] as RootId[]).map(id=><div key={id} className="flex justify-between items-center gap-2 border-b border-[#E4D5B7] py-2"><div><span className="font-display text-xl font-semibold">{romanize(generated,generated.roots[id])}</span><p className={'text-xs '+muted}>{labelOf(id)}</p></div><WordScript language={generated} word={generated.roots[id]}/></div>)}</div>
            <button className={button} onClick={()=>setSection('dictionary')}><BookOpen className="w-4 h-4"/>{t('Открыть словарь','Open dictionary')}</button>
          </section>
          <section className={panel+' space-y-3'}>
            <h3 className={title}>{t('Составление топонимов','Place-name composer')}</h3>
            <div className="grid sm:grid-cols-2 gap-3"><label className="text-sm">{t('Признак','Feature')}<select className={field+' mt-1'} value={feature} onChange={e=>setFeature(e.target.value as RootId)}>{options(NOUNS)}</select></label><label className="text-sm">{t('Тип места','Place type')}<select className={field+' mt-1'} value={place} onChange={e=>setPlace(e.target.value as RootId)}>{options(NOUNS)}</select></label></div>
            <div className="rounded-lg bg-[#EDE2C9]/70 p-3 flex flex-wrap items-center gap-3 justify-between"><div><div className="font-display text-3xl font-bold break-all">{makeToponym(generated,feature,place)}</div><div className={'text-xs '+muted}>{romanize(generated,generated.roots[feature])} + {romanize(generated,generated.roots[place])}</div></div><WordScript language={generated} word={[...generated.roots[feature],...generated.roots[place]]}/></div>
          </section>
        </>}
        {section==='phonology'&&<>
          {(['vowel','consonant'] as const).map(kind=><section className={panel} key={kind}><h3 className={title+' mb-3'}>{kind==='vowel'?t('Гласные','Vowels'):t('Согласные','Consonants')}</h3><div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-8 gap-2">{generated.inventory.filter(p=>p.kind===kind).map(p=><div key={p.ipa} className="border border-[#D4C39C] rounded-lg p-2 text-center"><div className="text-2xl font-display">/{p.ipa}/</div><div className={'text-xs font-mono-tabular '+muted}>{p.roman}</div></div>)}</div></section>)}
          <section className={panel+' space-y-3'}><h3 className={title}>{t('Структура слога','Syllable structure')}</h3>
            <div className="font-mono-tabular text-3xl">{generated.profile.closedSyllables===0?'CV':generated.profile.closedSyllables===1?'CVC · CV':'CV / CVC'}</div>
            <p className={'text-sm '+muted}>{t('C — согласная, V — гласная. Аффиксы всегда открытые.','C — consonant, V — vowel. Affixes are always open syllables.')}</p>
            <dl className="space-y-3 text-sm"><div><dt className="font-semibold">{t('Допустимые начала','Allowed onsets')}</dt><dd className="mt-1 font-mono-tabular break-words">{generated.onsets.join(' · ')}</dd></div><div><dt className="font-semibold">{t('Допустимые окончания','Allowed codas')}</dt><dd className="mt-1 font-mono-tabular">{generated.profile.closedSyllables===0?'—':generated.codas.join(' · ')}</dd></div><div><dt className="font-semibold">{t('Ударение','Stress')}</dt><dd>{({initial:t('Первый слог','First syllable'),penultimate:t('Предпоследний слог','Penultimate syllable'),final:t('Последний слог','Final syllable')})[generated.stress]}</dd></div></dl>
          </section>
        </>}
        {section==='grammar'&&<>
          <section className={panel+' space-y-3'}><h3 className={title}>{t('Порядок слов','Word order')}</h3><div className="flex flex-wrap gap-2">{[...generated.grammar.order].map(ch=><div key={ch} className="border border-[#D4C39C] rounded-lg p-3 flex-1 text-center"><div className="font-display text-3xl font-bold">{ch}</div><div className={'text-xs '+muted}>{({S:t('Подлежащее','Subject'),V:t('Сказуемое','Verb'),O:t('Дополнение','Object')})[ch]}</div></div>)}</div><p className="text-sm">{t('Прилагательное','Adjective')}: {generated.grammar.adjectivePosition==='before'?t('перед существительным','before noun'):t('после существительного','after noun')}</p><p className={'text-xs '+muted}>{t('Этот порядок применяется в конструкторе предложений.','This order is used by the sentence composer.')}</p></section>
          <section className={panel+' space-y-3'}><h3 className={title}>{t('Словообразование','Word formation')}</h3><p className="text-sm">{generated.grammar.affixPosition==='prefix'?t('Префиксы: аффикс перед корнем.','Prefixes: affix precedes the root.'):t('Суффиксы: аффикс после корня.','Suffixes: affix follows the root.')}</p>
          <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className={'border-b border-[#D4C39C] '+muted}><th className="py-2">{t('Функция','Function')}</th><th>{t('Аффикс','Affix')}</th><th>{t('Пример: свет','Example: light')}</th></tr></thead><tbody>{FORMS.slice(1).map(f=>{const rule=f as Derivation;const affix=romanize(generated,[generated.affixes[rule]]);return <tr className="border-b border-[#E4D5B7]" key={rule}><td className="py-3">{formNames[rule]}</td><td className="font-mono-tabular">{generated.grammar.affixPosition==='prefix'?affix+'-':'-'+affix}</td><td className="font-semibold">{romanize(generated,derive(generated,'light',rule))}</td></tr>;})}</tbody></table></div></section>
        </>}
        {section==='grammar'&&<section className={panel+' space-y-3'}><h3 className={title}>{t('Словоизменение','Inflection')}</h3>
          <p className="text-sm">{t('Падежи','Case marking')}: {generated.morphology.caseMarking?t('именительный и винительный','nominative and accusative'):t('нет показателей','unmarked')} · {t('Согласование глагола','Verb agreement')}: {generated.morphology.verbAgreement?t('по лицу и частично числу','person and partial number'):t('нет','none')}</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">{([
            ['past',t('Прошедшее','Past')],['future',t('Будущее','Future')],['negative',t('Отрицание','Negation')],
            ...(generated.morphology.caseMarking?[['subject',t('Именительный','Nominative')],['object',t('Винительный','Accusative')]]:[]),
            ...(generated.morphology.verbAgreement?[['first',t('1-е лицо','First person')],['second',t('2-е лицо','Second person')],['thirdPlural',t('3-е лицо мн. ч.','Third person plural')]]:[])
          ] as [keyof GeneratedLanguage['morphology']['markers'],string][]).map(([id,label])=><div key={id} className="rounded-lg border border-[#D4C39C] p-3"><div className="font-semibold">{romanize(generated,[generated.morphology.markers[id]])}</div><div className={'text-xs '+muted}>{label}</div></div>)}</div>
          <button className={button} onClick={()=>setSection('sentences')}>{t('Применить правила к предложению','Apply rules to a sentence')}</button>
        </section>}
        {section==='sentences'&&<section className={panel+' space-y-4'}>
          <div className="flex flex-wrap items-center justify-between gap-2"><h3 className={title}>{t('Конструктор предложений','Sentence composer')}</h3><button className={button} onClick={()=>setClause(randomClause())}><Shuffle className="w-4 h-4"/>{t('Случайная фраза','Random sentence')}</button></div>
          <p className={'text-sm '+muted}>{t('Составьте смысл фразы: язык сам расставит слова и добавит грамматические показатели.','Choose the meaning; the language determines word order and grammatical markers.')}</p>
          <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
            {(['subject','object'] as const).map(role=><fieldset key={role} className="min-w-0 border border-[#D4C39C] rounded-lg p-3 space-y-2">
              <legend className="px-1 text-sm font-semibold">{role==='subject'?t('Подлежащее','Subject'):t('Дополнение','Object')}</legend>
              <select aria-label={role==='subject'?t('Подлежащее','Subject'):t('Дополнение','Object')} className={field} value={clause[role].root} onChange={e=>setClause(c=>({...c,[role]:{root:e.target.value as NounId|PronounId}}))}>{options(NOUNS)}{options(PRONOUNS)}</select>
              {partOfSpeech(clause[role].root)==='noun'&&<>
                <select aria-label={t('Прилагательное','Adjective')} className={field} value={clause[role].adjective??''} onChange={e=>setClause(c=>({...c,[role]:{...c[role],adjective:e.target.value as AdjectiveId||undefined}}))}><option value="">{t('Без признака','No adjective')}</option>{options(ADJECTIVES)}</select>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-[#854D0E]" checked={!!clause[role].plural} onChange={e=>setClause(c=>({...c,[role]:{...c[role],plural:e.target.checked}}))}/>{t('Множественное число','Plural')}</label>
              </>}
            </fieldset>)}
            <fieldset className="min-w-0 border border-[#D4C39C] rounded-lg p-3 space-y-2">
              <legend className="px-1 text-sm font-semibold">{t('Сказуемое','Verb')}</legend>
              <select aria-label={t('Глагол','Verb')} className={field} value={clause.verb} onChange={e=>setClause(c=>({...c,verb:e.target.value as VerbId}))}>{options(VERBS)}</select>
              <select aria-label={t('Время','Tense')} className={field} value={clause.tense} onChange={e=>setClause(c=>({...c,tense:e.target.value as Tense}))}><option value="present">{t('Настоящее','Present')}</option><option value="past">{t('Прошедшее','Past')}</option><option value="future">{t('Будущее','Future')}</option></select>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-[#854D0E]" checked={clause.negative} onChange={e=>setClause(c=>({...c,negative:e.target.checked}))}/>{t('Отрицание','Negation')}</label>
            </fieldset>
          </div>
          <div className="rounded-lg bg-[#EDE2C9]/70 p-4 space-y-3">
            <p className="font-display text-3xl font-semibold break-words">{sentence.text}</p>
            <div className="flex flex-wrap gap-x-3 gap-y-1 items-center" dir={generated.script.direction}>{sentence.words.map((w,i)=><WordScript key={i} language={generated} word={w.word}/>)}</div>
            <p className={'font-mono-tabular text-sm break-words '+muted}>/{sentence.ipa}/</p>
          </div>
          <h4 className="font-semibold">{t('Разбор по морфемам','Morpheme breakdown')}</h4>
          <div className="flex flex-wrap gap-2">{sentence.words.map((w,i)=><div key={i} className="border border-[#D4C39C] rounded-lg px-3 py-2 min-w-0"><div className="font-semibold break-words">{w.morphemes.map(m=>romanize(generated,m.word)).join('-')}</div><div className={'text-xs break-words '+muted}>{w.gloss}</div><div className="text-xs mt-1">{labelOf(w.root)} · {w.role}</div></div>)}</div>
          <p className={'text-xs '+muted}>{t('PL — мн. число; NOM / ACC — субъект / объект; PST / FUT — прошедшее / будущее; NEG — отрицание; 1 / 2 / 3PL — лицо субъекта. Настоящее время и третье лицо ед. числа могут не иметь показателя.','PL — plural; NOM / ACC — subject / object; PST / FUT — past / future; NEG — negation; 1 / 2 / 3PL — subject agreement. Present tense and third-person singular may be unmarked.')}</p>
          <p className="text-sm">{t('Падежные показатели','Case marking')}: {generated.morphology.caseMarking?t('есть','yes'):t('нет','no')} · {t('Глагольное согласование','Verb agreement')}: {generated.morphology.verbAgreement?t('есть','yes'):t('нет','no')}</p>
        </section>}
        {section==='dictionary'&&<section className={panel+' space-y-3'}>
          <h3 className={title}>{t('Словарь','Dictionary')}</h3>
          <div className="flex flex-wrap gap-2"><label className="flex items-center gap-2 flex-1 min-w-[180px]"><Search className="w-4 h-4 text-[#6B5A42] shrink-0"/><input aria-label={t('Поиск слов','Search words')} placeholder={t('Слово, IPA или значение','Word, IPA or meaning')} className={field} value={query} onChange={e=>setQuery(e.target.value)}/></label><select aria-label={t('Форма слова','Word form')} className={field+' sm:w-auto'} value={form} onChange={e=>setForm(e.target.value as Form)}>{FORMS.map(f=><option key={f} value={f}>{formNames[f]}</option>)}</select></div>
          <select aria-label={t('Часть речи','Part of speech')} className={field+' sm:w-auto'} value={pos} onChange={e=>setPos(e.target.value as PartOfSpeech|'all')}><option value="all">{t('Все части речи','All parts of speech')}</option>{Object.entries(posNames).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select>
          <p className={'text-xs '+muted}>{dictionary.length} / {CONCEPTS.length} · {t('Производные формы обозначены семантической функцией, не готовым переводом.','Derived forms indicate their semantic function, not a finished translation.')}</p>
          <div className="overflow-x-auto"><table className="w-full text-sm text-left"><thead><tr className={'border-b border-[#D4C39C] '+muted}><th className="py-2">{t('Слово','Word')}</th><th>{t('Значение','Meaning')}</th><th>IPA</th><th>{t('Письмо','Script')}</th></tr></thead><tbody>{dictionary.map(row=><tr key={row.id} className="border-b border-[#E4D5B7]"><td className="py-3 pr-3 font-display text-xl font-semibold">{romanize(generated,row.word)}</td><td className="pr-3">{row.label}<span className={'block text-xs '+muted}>{posNames[partOfSpeech(row.id)]}</span>{form!=='root'&&<span className={'block text-xs '+muted}>{formNames[form]}</span>}</td><td className="pr-3 font-mono-tabular text-xs whitespace-nowrap">/{pronounce(generated,row.word)}/</td><td><button className="cursor-pointer hover:text-[#854D0E]" title={t('Открыть образец','Open sample')} onClick={()=>{setWordId(row.id);setWordForm(form);setSection('script');}}><WordScript language={generated} word={row.word}/></button></td></tr>)}</tbody></table></div>
          {!dictionary.length&&<p className={'p-4 text-center '+muted}>{t('Совпадений нет.','No matches.')}</p>}
        </section>}
        {section==='script'&&<>
          <section className={panel+' space-y-3'}><h3 className={title}>{t('Образец письма','Writing sample')}</h3>
            <div className="grid sm:grid-cols-2 gap-2"><label className="text-sm">{t('Слово','Word')}<select className={field+' mt-1'} value={wordId} onChange={e=>setWordId(e.target.value as RootId)}>{renderConceptOptions()}</select></label><label className="text-sm">{t('Форма','Form')}<select className={field+' mt-1'} value={wordForm} onChange={e=>setWordForm(e.target.value as Form)}>{FORMS.map(f=><option key={f} value={f}>{formNames[f]}</option>)}</select></label></div>
            <div className="rounded-lg border border-[#D4C39C] bg-[#EDE2C9]/70 p-5 text-center"><WordScript language={generated} word={scriptWord} large/><div className="font-display text-2xl mt-2">{romanize(generated,scriptWord)}</div></div>
          </section>
          <section className={panel+' space-y-3'}><h3 className={title}>{t('Алфавит','Alphabet')}</h3><p className={'text-sm '+muted}>{generated.script.direction==='ltr'?t('Слева направо','Left to right'):t('Справа налево','Right to left')} · {t('Одна графема на фонему','One grapheme per phoneme')}</p>
            <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-8 gap-2">{generated.inventory.map(p=><div key={p.ipa} className="rounded-lg border border-[#D4C39C] p-2 text-center"><div className="text-[#854D0E]"><WordScript language={generated} word={[[p.ipa]]} large/></div><span className="font-mono-tabular text-sm">/{p.ipa}/</span><span className={'block text-xs '+muted}>{p.roman}</span></div>)}</div>
          </section>
        </>}
      </article>
    </div>
  </div>;
}
