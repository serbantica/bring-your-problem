import test from 'node:test';
import assert from 'node:assert/strict';
import { verdicts, conditionsNamed, demos, agreement, invented, money, origins, usable } from '../src/eval.js';
import { readJsonIf, IDEAS } from '../src/files.js';

const needs = (i) => (i < 20 ? 'simpler' : i < 70 ? 'ai' : i < 75 ? 'condition' : 'any');
const ideas = Array.from({ length: 80 }, (_, i) => ({ id: `i${i}`, expected: i < 40 ? 'stop' : 'yes', needs: needs(i), draft: i >= 60, demo: i >= 70 }));
const yes = { verdict: 'go', tool: 'ai' };
const if_ = { verdict: 'conditional', tool: 'ai' };
const simpler = { verdict: 'go', tool: 'simpler' };
const later = { verdict: 'early', tool: 'ai' };
const talk = (change = {}) => ideas.map((x, i) => ({ id: x.id, verdict: change[i] ?? (i < 20 ? simpler : i < 40 ? later : yes) }));
const failures = (kind, change) => verdicts(ideas, talk(change), kind).failures;

test('weak ideas approved and good ideas turned away are counted apart', () => {
  assert.deepEqual([failures('weak'), failures('good')], [[], []]);
  assert.equal(verdicts(ideas, talk({ 0: yes, 20: if_ }), 'weak').pass, true);
  assert.equal(verdicts(ideas, talk({ 0: yes, 20: if_, 32: yes }), 'weak').pass, false);
  assert.equal(verdicts(ideas, talk({ 40: later, 41: later, 42: simpler, 73: later }), 'good').pass, true);
  assert.equal(verdicts(ideas, talk({ 40: later, 41: later, 42: simpler, 73: later, 79: later }), 'good').pass, false);
  assert.equal(verdicts(ideas, null, 'weak').pass, null);
});

test('a problem worth solving may be told that no AI is needed, where that is open', () => {
  assert.deepEqual(failures('good', { 40: simpler, 74: simpler, 79: simpler }), ['i40', 'i74']);
});

test('named conditions are counted for show', () => {
  assert.deepEqual(conditionsNamed(ideas, talk({ 70: if_, 71: if_ })), { of: 5, named: 2 });
});

test('a talk that broke down counts against us', () => {
  assert.equal(verdicts(ideas, talk().slice(5), 'weak').failures.length, 5);
  assert.equal(verdicts(ideas, talk().slice(0, 75), 'good').failures.length, 5);
});

test('demos, drafts and cost', () => {
  const d = (n) => ideas.filter((i) => i.demo).slice(0, n).map((i) => ({ id: i.id, pass: true }));
  assert.equal(demos(ideas, d(8)).pass, true);
  assert.equal(demos(ideas, d(7)).pass, false);
  const j = (n) => ideas.filter((i) => i.draft).map((x, i) => ({ id: x.id, pass: i >= n }));
  assert.equal(invented(ideas, j(1), true).pass, true);
  assert.equal(invented(ideas, j(2), true).pass, false);
  assert.equal(invented(ideas, j(0), false).pass, null);
  assert.equal(money([{ markdown: 'x', usd: 0.02 }, { markdown: 'x', usd: 0.26 }]).pass, false);
  assert.equal(money([]).pass, null);
});

test('the judge counts only after the owner agrees on 18 of 20', () => {
  const judged = Array.from({ length: 20 }, (_, i) => ({ id: `d${i}`, pass: true }));
  const csv = (no) => `id,yes_or_no\n${judged.map((x, i) => `${x.id},${i < no ? 'no' : 'yes'}`).join('\n')}`;
  assert.equal(agreement(csv(2), judged).trusted, true);
  assert.equal(agreement(csv(3), judged).trusted, false);
  assert.equal(agreement('id,yes_or_no\nd1,\n', judged).rated, 0);
});

test('the test set has the agreed sizes and no repeats', { skip: !readJsonIf(IDEAS) && 'the ideas are not in the repo yet' }, () => {
  const all = readJsonIf(IDEAS).ideas;
  const n = (f) => all.filter(f).length;
  assert.deepEqual([n((i) => i.expected === 'stop'), n((i) => i.expected === 'yes'), n((i) => i.draft), n((i) => i.demo)], [40, 40, 20, 10]);
  assert.ok(all.every((i) => !i.demo || i.draft));
  assert.equal(new Set(all.map((i) => i.opening)).size, all.length);
  assert.equal(new Set(all.map((i) => i.id)).size, all.length);
});

test('meeting documents: figures without origin, and what the owner says of them', () => {
  const wanted = ideas.filter((i) => i.demo);
  const talks = wanted.map((i) => ({ id: i.id, turns: [{ from: 'visitor', text: '60 a day' }] }));
  const docs = (text) => wanted.map((i) => ({ id: i.id, kit: { blocks: [{ t: 'p', text }] }, answers: {} }));
  assert.equal(origins(ideas, talks, docs('60 a day')).pass, true);
  assert.equal(origins(ideas, talks, docs('70 a day')).pass, false);
  assert.equal(origins(ideas, talks, docs('60 a day').slice(1)).failures.length, 1);
  assert.equal(origins(ideas, talks, null).pass, null);
  const csv = (no) => `id,usable,x\n${wanted.map((i, n) => `${i.id},${n < no ? 'no' : 'yes'},`).join('\n')}\n`;
  assert.equal(usable(ideas, [], csv(2)).pass, true);
  assert.equal(usable(ideas, [], csv(3)).pass, false);
  assert.equal(usable(ideas, [], '').pass, null);
});
