import {ADJECTIVES, partOfSpeech, romanize, pronounce, type GeneratedLanguage, type RootId, type NounId, type PronounId, type VerbId, type AdjectiveId, type Syllable, type Word, type Inflection} from './index';

export type Tense = 'present' | 'past' | 'future';
export type NounPhrase = {root: NounId | PronounId; plural?: boolean; adjective?: AdjectiveId};
export type Clause = {subject: NounPhrase; verb: VerbId; object: NounPhrase; tense: Tense; negative: boolean};
export type GlossedWord = {word: Word; root: RootId; gloss: string; role: 'S'|'V'|'O'; morphemes: {word: Word; gloss: string}[]};
export const DEFAULT_CLAUSE: Clause = {subject:{root:'traveller'},verb:'see',object:{root:'mountain',adjective:'ancient'},tense:'past',negative:false};
const markerGloss: Record<Inflection,string> = {past:'PST',future:'FUT',subject:'NOM',object:'ACC',negative:'NEG',first:'1',second:'2',thirdPlural:'3PL'};

function inflect(language: GeneratedLanguage, root: RootId, role: GlossedWord['role'], markers: {syllable:Syllable; gloss:string}[]) : GlossedWord {
  const base = {word:language.roots[root],gloss:root};
  const affixes = markers.map(m=>({word:[m.syllable],gloss:m.gloss}));
  const morphemes = language.grammar.affixPosition==='prefix' ? [...affixes,base] : [base,...affixes];
  return {root,role,morphemes,word:morphemes.flatMap(m=>m.word),gloss:morphemes.map(m=>m.gloss).join('-')};
}
const marker = (language:GeneratedLanguage,key:Inflection) => ({syllable:language.morphology.markers[key],gloss:markerGloss[key]});
function numberOf(phrase:NounPhrase) {
  return partOfSpeech(phrase.root)==='pronoun' ? ['we','you all','they'].includes(phrase.root) : !!phrase.plural;
}
function nounPhrase(language:GeneratedLanguage, phrase:NounPhrase, role:'S'|'O'): GlossedWord[] {
  const noun = partOfSpeech(phrase.root)==='noun';
  const markers = [];
  if(noun && phrase.plural) markers.push({syllable:language.affixes.plural,gloss:'PL'});
  if(language.morphology.caseMarking) markers.push(marker(language,role==='S'?'subject':'object'));
  const head = inflect(language,phrase.root,role,markers);
  if(!noun || !phrase.adjective) return [head];
  const modifier = inflect(language,phrase.adjective,role,[]);
  return language.grammar.adjectivePosition==='before'?[modifier,head]:[head,modifier];
}
export function realizeClause(language:GeneratedLanguage, clause:Clause): GlossedWord[] {
  const subject = nounPhrase(language,clause.subject,'S');
  const object = nounPhrase(language,clause.object,'O');
  const markers = [];
  if(language.morphology.verbAgreement) {
    const key = clause.subject.root==='I'||clause.subject.root==='we'?'first':clause.subject.root==='you'||clause.subject.root==='you all'?'second':numberOf(clause.subject)?'thirdPlural':null;
    if(key) markers.push(marker(language,key));
  }
  if(clause.tense!=='present') markers.push(marker(language,clause.tense));
  if(clause.negative) markers.push(marker(language,'negative'));
  const verb = [inflect(language,clause.verb,'V',markers)];
  const constituents={S:subject,V:verb,O:object};
  return [...language.grammar.order].flatMap(role=>constituents[role as keyof typeof constituents]);
}
export function formatClause(language:GeneratedLanguage, clause:Clause) {
  const words=realizeClause(language,clause);
  const surface=words.map(w=>romanize(language,w.word)).join(' ');
  return {words, text:surface.charAt(0).toUpperCase()+surface.slice(1)+'.', ipa:words.map(w=>pronounce(language,w.word)).join(' '), gloss:words.map(w=>w.gloss).join(' ')};
}
// Structured random clauses (not a free-text translator). Semantic slots remain stable across languages.
export function randomClause(random:()=>number=Math.random): Clause {
  const choose=<T>(items:readonly T[])=>items[Math.floor(random()*items.length)];
  const subjects: readonly (NounId|PronounId)[]=['traveller','child','king','queen','merchant','hunter','friend','I','we','they'];
  const frames: readonly (readonly [VerbId,readonly NounId[]])[] = [
    ['see',['mountain','forest','river','wolf','ship']],['read',['book','law','oath']],
    ['cross',['river','bridge','forest','desert']],['protect',['friend','city','gate','child']],
    ['build',['gate','tower','temple','bridge']],['seek',['friend','gold','herb','knowledge']],
    ['remember',['name','song','dream','oath']],['carry',['book','sword','shield','bread']],
    ['open',['gate','book']],['buy',['horse','bread','ship','herb']],['find',['island','cave','gold','friend']],
  ];
  const [verb,objects]=choose(frames);
  return {subject:{root:choose(subjects),plural:random()<.25},verb,object:{root:choose(objects),plural:random()<.25, adjective:random()<.5?choose(ADJECTIVES)[0]:undefined},tense:choose(['past','present','future'] as const),negative:random()<.25};
}
