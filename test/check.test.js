import test from 'node:test';
import assert from 'node:assert/strict';
import { unsupported, checkDraft, finalDraft, commitments, statementsOf, applyVerify } from '../src/check.js';
import { toMarkdown } from '../src/render.js';
import { draft } from './helpers.js';

const said = ['Primim cam 60 de e-mailuri pe zi, iar șefa vrea asta.', 'It costs us 1,200 euros'];
const it = (text, quote) => ({ text, basis: 'said', quote });

test('a statement stands only on the visitor\'s own words and numbers', () => {
  assert.equal(unsupported(it('Vin cam 60 pe zi.', '„60 de  E-mailuri”'), said), null);
  assert.equal(unsupported(it('A loss of 1200 euros.', '1,200 euros'), said), null);
  assert.match(unsupported(it('Vin 600 pe zi.', '60 de e-mailuri'), said), /number 600/);
  assert.match(unsupported(it('The boss is against it.', 'the boss said no'), said), /quote is not/);
  assert.equal(unsupported(it('Something.', ''), said), 'no quote');
  assert.equal(unsupported({ text: 'Try 99.', basis: 'suggested', quote: '' }, said), null);
});

test('an unbacked statement loses the claim that the visitor said it', () => {
  const d = { ...draft, problem: [it('They lose 40 clients a year.', '40 clients')] };
  const { draft: out, relabelled } = finalDraft(d, ['60 e-mails']);
  assert.equal(relabelled, 1);
  assert.deepEqual(out.problem, [{ text: 'They lose 40 clients a year.', basis: 'suggested', quote: '' }]);
  assert.match(toMarkdown(out), /They lose 40 clients a year\. _\(suggested\)_/);
});

test('what the third look does not confirm becomes the visitor\'s own words, or is cut back', () => {
  const d = { ...draft, problem: [it('Sixty a day, a real loss.', '60 de e-mailuri'), it('About 60 come in.', '60 de e-mailuri')], unknown: [{ text: 'Nobody knows who checks.', basis: 'unknown', quote: '' }] };
  const all = statementsOf(d);
  const at = (text) => all.findIndex((x) => x.text === text) + 1;
  const checks = all.map((_, i) => ({ id: i + 1, supported: true, fix: '' }));
  const no = (text, fix) => { checks[at(text) - 1] = { id: at(text), supported: false, fix }; };
  no('Sixty a day, a real loss.', 'x');
  no('Nobody knows who checks.', 'Who checks is not known.');
  no(d.steps[1].exactly, 'A person says yes or no.');
  no(d.title, 'Shorter');
  const { draft: out, cut } = applyVerify(d, checks);
  assert.equal(cut, 4);
  assert.deepEqual(out.problem.map((x) => x.text), ['“60 de e-mailuri”', 'About 60 come in.']);
  assert.equal(out.unknown[0].text, 'Who checks is not known.');
  assert.equal(out.steps[1].exactly, 'A person says yes or no.');
  assert.equal(out.title, 'Shorter');
  // A statement the look skipped is not trusted.
  assert.equal(applyVerify(d, []).draft.problem[1].text, '“60 de e-mailuri”');
});

test('a draft no demo can be built from is sent back', () => {
  assert.deepEqual(checkDraft(draft, ['60 e-mails']), []);
  const d = { ...draft, steps: [{ text: 'All', exactly: '', by: 'ai' }], screens: [], criteria: [], sample: { columns: ['a', 'b'], rows: [['1']], walkthrough: [] } };
  const text = checkDraft(d, ['60 e-mails']).join('\n');
  for (const s of ['fewer than three rows', '1 values for 2 columns', 'fewer than two', 'no step where a person', 'screens: none', 'walkthrough: row 1', 'step 1: `exactly`', 'with a number']) assert.ok(text.includes(s), s);
});

test('a condition stands at the top of the draft', () => {
  assert.match(toMarkdown({ ...draft, condition: 'A lawyer checks it.' }), /^#[^#]*## Before anyone relies on it\n\nA lawyer checks it\. _\(suggested\)_/);
  assert.ok(!toMarkdown(draft).includes('Before anyone'));
});

test('nothing is promised in the owner\'s name', () => {
  assert.equal(commitments('Serban will build it. Șerban garantează.').length, 2);
  assert.equal(commitments('Serban can look at it. A person will confirm.').length, 0);
});

test('visitor text cannot break the table or the headings', () => {
  const md = toMarkdown({ ...draft, title: 'a\n# b', sample: { columns: ['x|y', 'z'], rows: [['1\n2', '3']], walkthrough: [] } });
  assert.match(md, /^# a # b\n/);
  assert.match(md, /\| x\\\|y \| z \|/);
});
