import test from 'node:test';
import assert from 'node:assert/strict';
import {CONCEPTS, generateLanguage, derive, romanize, makeToponym, type Word} from '../src/engine/languages/index.ts';

test('language generation is deterministic and uses independent seeds', () => {
  assert.deepEqual(generateLanguage(3084), generateLanguage(3084));
  assert.notDeepEqual(generateLanguage(3084).roots, generateLanguage(3085).roots);
  assert.deepEqual(JSON.parse(JSON.stringify(generateLanguage(0))), generateLanguage(0));
});
test('inventories, phonotactics, morphology and script remain consistent across seeds', () => {
  for (let seed = 0; seed < 100; seed++) for (const profile of [
    {consonants: 6, vowels: 3, closedSyllables: 0},
    {consonants: 16, vowels: 5, closedSyllables: .45},
    {consonants: 27, vowels: 9, closedSyllables: 1},
  ]) {
    const l = generateLanguage(seed,profile);
    const vowels = l.inventory.filter(p => p.kind === 'vowel').map(p => p.ipa);
    assert.equal(l.inventory.length, profile.consonants + profile.vowels);
    const valid = (word: Word) => {
      for (const s of word) {
        assert.ok(l.onsets.includes(s[0]));
        assert.ok(vowels.includes(s[1]));
        assert.ok(s.length === 2 || s.length === 3 && l.codas.includes(s[2]));
        if (profile.closedSyllables === 0) assert.equal(s.length, 2);
      }
      assert.ok(romanize(l,word));
    };
    assert.equal(new Set(Object.values(l.roots).map(w => w.flat().join('|'))).size,CONCEPTS.length);
    for (const [id] of CONCEPTS) {
      valid(l.roots[id]);
      for (const rule of ['agent','adjective','place','plural'] as const) {
        const word = derive(l,id,rule);
        valid(word);
        assert.deepEqual(l.grammar.affixPosition === 'prefix' ? word.slice(1) : word.slice(0,-1), l.roots[id]);
      }
    }
    assert.equal(new Set(l.script.glyphs.map(g => g.path)).size,l.inventory.length);
    assert.deepEqual(l.script.glyphs.map(g=>g.phoneme),l.inventory.map(p=>p.ipa));
    assert.ok(makeToponym(l,'river','city'));
  }
});
test('profile inputs are bounded and invalid seeds rejected', () => {
  assert.throws(() => generateLanguage(NaN), RangeError);
  const language = generateLanguage(1,{consonants: -1,vowels: 999,closedSyllables: Infinity});
  assert.equal(language.profile.consonants,6);
  assert.equal(language.profile.vowels,9);
  assert.equal(language.profile.closedSyllables,.45);
});

import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {LanguagesView} from '../src/components/LanguagesView';

test('language workshop renders the generated data and both interface languages', () => {
  const language = generateLanguage(3084);
  const ru = renderToStaticMarkup(React.createElement(LanguagesView,{worldSeed:3084,uiLanguage:'ru'}));
  const en = renderToStaticMarkup(React.createElement(LanguagesView,{worldSeed:3084,uiLanguage:'en'}));
  for (const html of [ru,en]) {
    assert.ok(html.includes('Seed 3084'));
    assert.ok(html.includes(romanize(language,language.roots.sun)));
    assert.ok(html.includes(makeToponym(language,'river','city')));
    assert.ok(html.includes(language.script.glyphs.find(g=>g.phoneme===language.roots.sun[0][0])!.path));
  }
  assert.match(ru,/Языки/);assert.match(ru,/Фонология/);assert.match(ru,/Сохранить язык/);
  assert.match(en,/Languages/);assert.match(en,/Phonology/);assert.match(en,/Save language/);
});
