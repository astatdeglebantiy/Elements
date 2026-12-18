// Language generator v1. Its random streams are independent of world generation.
export const LANGUAGE_VERSION = 1;
export type Phoneme = { ipa: string; roman: string; kind: 'vowel' | 'consonant' };
export type Syllable = readonly string[];
export type Word = readonly Syllable[];
export type Profile = { consonants: number; vowels: number; closedSyllables: number };
export const DEFAULT_PROFILE: Profile = { consonants: 16, vowels: 5, closedSyllables: .45 };
export const NOUNS = [
  ['water', 'вода'], ['fire', 'огонь'], ['earth', 'земля'], ['air', 'воздух'],
  ['light', 'свет'], ['darkness', 'тьма'], ['sun', 'солнце'], ['moon', 'луна'],
  ['star', 'звезда'], ['sky', 'небо'], ['mountain', 'гора'], ['river', 'река'],
  ['sea', 'море'], ['forest', 'лес'], ['stone', 'камень'], ['wind', 'ветер'],
  ['city', 'город'], ['village', 'деревня'], ['bridge', 'мост'], ['harbor', 'гавань'],
  ['home', 'дом'], ['road', 'дорога'], ['king', 'правитель'], ['people', 'народ'],
  ['realm', 'страна'], ['life', 'жизнь'], ['death', 'смерть'], ['time', 'время'],
  ['salt', 'соль'], ['iron', 'железо'], ['bread', 'хлеб'], ['magic', 'магия'],
  ['child','ребёнок'], ['mother','мать'], ['father','отец'], ['friend','друг'],
  ['enemy','враг'], ['traveller','путник'], ['healer','целитель'], ['smith','кузнец'],
  ['queen','королева'], ['priest','жрец'], ['merchant','купец'], ['hunter','охотник'],
  ['wolf','волк'], ['bird','птица'], ['fish','рыба'], ['horse','лошадь'],
  ['tree','дерево'], ['flower','цветок'], ['seed','семя'], ['grain','зерно'],
  ['rain','дождь'], ['snow','снег'], ['ice','лёд'], ['storm','буря'],
  ['cloud','облако'], ['lake','озеро'], ['island','остров'], ['valley','долина'],
  ['desert','пустыня'], ['cave','пещера'], ['hill','холм'], ['shore','берег'],
  ['sword','меч'], ['shield','щит'], ['ship','корабль'], ['gate','ворота'],
  ['tower','башня'], ['temple','храм'], ['book','книга'], ['song','песня'],
  ['gold','золото'], ['silver','серебро'], ['wood','древесина'], ['clay','глина'],
  ['food','пища'], ['wine','вино'], ['milk','молоко'], ['herb','трава'],
  ['day','день'], ['night','ночь'], ['year','год'], ['dream','сон'],
  ['soul','душа'], ['name','имя'], ['peace','мир'], ['war','война'],
  ['oath','клятва'], ['law','закон'], ['spirit','дух'], ['knowledge','знание'],
] as const;
export const VERBS = [
  ['see','видеть'], ['hear','слышать'], ['know','знать'], ['love','любить'],
  ['find','находить'], ['carry','нести'], ['build','строить'], ['protect','защищать'],
  ['seek','искать'], ['make','создавать'], ['give','давать'], ['take','брать'],
  ['eat','есть'], ['drink','пить'], ['read','читать'], ['write','писать'],
  ['learn','изучать'], ['remember','помнить'], ['follow','следовать за'], ['cross','пересекать'],
  ['buy','покупать'], ['sell','продавать'], ['open','открывать'], ['close','закрывать'],
  ['call','звать'], ['save','спасать'], ['lose','терять'], ['choose','выбирать'],
] as const;
export const ADJECTIVES = [
  ['old','старый'], ['young','молодой'], ['great','великий'], ['small','маленький'],
  ['cold','холодный'], ['warm','тёплый'], ['bright','яркий'], ['dark','тёмный'],
  ['deep','глубокий'], ['high','высокий'], ['sacred','священный'], ['hidden','скрытый'],
  ['red','красный'], ['white','белый'], ['green','зелёный'], ['blue','синий'],
  ['strong','сильный'], ['quiet','тихий'], ['free','свободный'], ['ancient','древний'],
] as const;
export const PRONOUNS = [
  ['I','я'], ['you','ты'], ['he','он'], ['she','она'], ['we','мы'], ['you all','вы'], ['they','они'],
] as const;
export const CONCEPTS = [...NOUNS, ...VERBS, ...ADJECTIVES, ...PRONOUNS] as const;
export type NounId = typeof NOUNS[number][0];
export type VerbId = typeof VERBS[number][0];
export type AdjectiveId = typeof ADJECTIVES[number][0];
export type PronounId = typeof PRONOUNS[number][0];
export type RootId = typeof CONCEPTS[number][0];
export type PartOfSpeech = 'noun' | 'verb' | 'adjective' | 'pronoun';
export const partOfSpeech = (id: RootId): PartOfSpeech => VERBS.some(([k])=>k===id) ? 'verb' : ADJECTIVES.some(([k])=>k===id) ? 'adjective' : PRONOUNS.some(([k])=>k===id) ? 'pronoun' : 'noun';
export type Inflection = 'past' | 'future' | 'subject' | 'object' | 'negative' | 'first' | 'second' | 'thirdPlural';
export type Morphology = { caseMarking: boolean; verbAgreement: boolean; markers: Record<Inflection,Syllable> };
export type Derivation = 'agent' | 'adjective' | 'place' | 'plural';
export type Glyph = { phoneme: string; path: string };
export interface GeneratedLanguage {
  version: 1;
  seed: number;
  profile: Profile;
  inventory: Phoneme[];
  onsets: string[];
  codas: string[];
  stress: 'initial' | 'penultimate' | 'final';
  grammar: { order: 'SOV' | 'SVO' | 'VSO'; adjectivePosition: 'before' | 'after'; affixPosition: 'prefix' | 'suffix' };
  morphology: Morphology;
  roots: Record<RootId, Word>;
  affixes: Record<Derivation, Syllable>;
  script: { direction: 'ltr' | 'rtl'; glyphs: Glyph[] };
}

const C = [['p','p'],['b','b'],['t','t'],['d','d'],['k','k'],['g','g'],['m','m'],['n','n'],
 ['s','s'],['z','z'],['f','f'],['v','v'],['h','h'],['l','l'],['r','r'],['j','y'],['w','w'],
 ['ʃ','sh'],['ʒ','zh'],['x','kh'],['ŋ','ng'],['θ','th'],['ð','dh'],['q','q'],['ɣ','gh'],['ts','ts'],['tʃ','ch']] as const;
const V = [['a','a'],['i','i'],['u','u'],['e','e'],['o','o'],['ɛ','ë'],['y','ü'],['ɑ','â'],['ə','ə']] as const;
const CORE_C = ['t','k','m','n','s','l'];
const CORE_V = ['a','i','u'];
const CODA_POOL = ['m','n','ŋ','l','r','s','t','k','p','ʃ','x'];
const DERIVATIONS: Derivation[] = ['agent','adjective','place','plural'];

function stream(seed: number, namespace: string) {
  let state = 2166136261;
  for (const ch of String(seed) + ':' + namespace) state = Math.imul(state ^ ch.charCodeAt(0), 16777619) >>> 0;
  return () => {
    let t = state = (state + 0x6d2b79f5) >>> 0;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
type Rng = ReturnType<typeof stream>;
const pick = <T>(a: readonly T[], rng: Rng): T => a[Math.floor(rng() * a.length)];
function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i],a[j]] = [a[j],a[i]]; }
  return a;
}
function bounded(value: number, min: number, max: number, fallback: number, integer = false) {
  const v = Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback;
  return integer ? Math.round(v) : v;
}
function inventory(seed: number, profile: Profile): Phoneme[] {
  const select = (pool: ReadonlyArray<readonly [string,string]>, core: string[], count: number, kind: Phoneme['kind']) =>
    [...pool.filter(p => core.includes(p[0])), ...shuffle(pool.filter(p => !core.includes(p[0])), stream(seed, kind)).slice(0, count - core.length)]
      .map(([ipa, roman]) => ({ ipa, roman, kind }));
  return [...select(C, CORE_C, profile.consonants, 'consonant'), ...select(V, CORE_V, profile.vowels, 'vowel')];
}
function syllable(language: Pick<GeneratedLanguage,'inventory'|'onsets'|'codas'|'profile'>, rng: Rng, open = false): Syllable {
  const vowel = pick(language.inventory.filter(p => p.kind === 'vowel'), rng).ipa;
  const onset = pick(language.onsets, rng);
  const coda = !open && language.codas.length && rng() < language.profile.closedSyllables ? pick(language.codas, rng) : '';
  return [onset, vowel, coda].filter(Boolean);
}
const wordKey = (word: Word) => word.flat().join('|');
function writing(seed: number, phonemes: Phoneme[]): GeneratedLanguage['script'] {
  const rng = stream(seed, 'writing');
  // A shared stroke grammar; unique masks select a subset of strokes.
  const angular = rng() < .5;
  const parts = angular
    ? ['M3 3L3 21','M3 3L12 3','M3 12L12 3','M3 12L12 12','M3 21L12 12','M3 21L12 21','M12 3L12 21','M12 12L20 7','M12 12L20 18']
    : ['M3 3Q1 12 3 21','M3 3Q9 0 12 3','M3 12Q5 3 12 3','M3 12Q8 8 12 12','M3 21Q5 12 12 12','M3 21Q9 24 12 21','M12 3Q15 12 12 21','M12 12Q18 12 20 7','M12 12Q18 12 20 18'];
  const masks = shuffle(Array.from({length: 255}, (_,i) => i+1).filter(m => m.toString(2).replace(/0/g,'').length >= 2 && m.toString(2).replace(/0/g,'').length <= 4), rng);
  return { direction: rng() < .75 ? 'ltr' : 'rtl', glyphs: phonemes.map((p,i) => ({
    phoneme: p.ipa, path: parts[0] + parts.slice(1).filter((_,j) => masks[i] & (1 << j)).join('')
  })) };
}
export function generateLanguage(seed: number, options: Partial<Profile> = {}): GeneratedLanguage {
  if (!Number.isSafeInteger(seed)) throw new RangeError('Language seed must be a safe integer');
  const profile = {
    consonants: bounded(options.consonants ?? 16, CORE_C.length, C.length, 16, true),
    vowels: bounded(options.vowels ?? 5, CORE_V.length, V.length, 5, true),
    closedSyllables: bounded(options.closedSyllables ?? .45, 0, 1, .45),
  };
  const phonemes = inventory(seed,profile);
  const onsets = phonemes.filter(p => p.kind === 'consonant').map(p => p.ipa);
  const codas = onsets.filter(c => CODA_POOL.includes(c));
  const grammarRng = stream(seed, 'grammar');
  const skeleton = {inventory: phonemes, onsets, codas, profile};
  const roots = {} as Record<RootId, Word>;
  const used = new Set<string>();
  for (const [id] of CONCEPTS) {
    const rng = stream(seed, 'root:' + id);
    let root: Word;
    do { root = Array.from({length: rng() < .35 ? 1 : 2}, () => syllable(skeleton,rng)); } while (used.has(wordKey(root)));
    used.add(wordKey(root)); roots[id] = root;
  }
  const affixes = {} as Record<Derivation,Syllable>;
  const affixUsed = new Set<string>();
  for (const id of DERIVATIONS) {
    const rng = stream(seed,'affix:' + id);
    let affix: Syllable;
    do { affix = syllable(skeleton,rng,true); } while (affixUsed.has(wordKey([affix])));
    affixUsed.add(wordKey([affix])); affixes[id] = affix;
  }
  const morphologyRng = stream(seed, 'inflection');
  const caseMarking = morphologyRng() < .55;
  const verbAgreement = morphologyRng() < .65;
  const openSyllables = shuffle(onsets.flatMap(c => phonemes.filter(p=>p.kind==='vowel').map(v=>[c,v.ipa])), morphologyRng)
    .filter(s=>!affixUsed.has(wordKey([s])));
  const markerIds: Inflection[] = ['past','future','subject','object','negative','first','second','thirdPlural'];
  const markers = {} as Morphology['markers'];
  markerIds.forEach((id,i)=>{markers[id]=openSyllables[i];});
  return {version: LANGUAGE_VERSION, seed, ...skeleton, morphology: {caseMarking,verbAgreement,markers},
    stress: pick(['initial','penultimate','final'] as const, grammarRng),
    grammar: {order: pick(['SOV','SVO','VSO'] as const, grammarRng),
      adjectivePosition: pick(['before','after'] as const, grammarRng),
      affixPosition: pick(['prefix','suffix'] as const, grammarRng)},
    roots, affixes, script: writing(seed,phonemes)};
}

export function derive(language: GeneratedLanguage, root: RootId, rule: Derivation): Word {
  const base = language.roots[root], affix = language.affixes[rule];
  return language.grammar.affixPosition === 'prefix' ? [affix,...base] : [...base,affix];
}
export function romanize(language: GeneratedLanguage, word: Word): string {
  const table = new Map(language.inventory.map(p => [p.ipa,p.roman]));
  return word.flat().map(p => { const value = table.get(p); if (value === undefined) throw new Error('Unknown phoneme: ' + p); return value; }).join('');
}
export function makeToponym(language: GeneratedLanguage, feature: RootId, kind: RootId = 'city'): string {
  const word = [...language.roots[feature], ...language.roots[kind]];
  const text = romanize(language,word);
  return text[0].toUpperCase() + text.slice(1);
}

// IPA uses the stored syllable boundaries rather than trying to parse romanized digraphs.
export function pronounce(language: GeneratedLanguage, word: Word): string {
  const stressed = language.stress === 'initial' ? 0 : language.stress === 'final' ? word.length - 1 : Math.max(0,word.length - 2);
  return word.map((s,i)=>(i===stressed ? 'ˈ' : '')+s.join('')).join('.');
}
