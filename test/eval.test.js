import test from 'node:test';
import assert from 'node:assert/strict';
import { verdicts, demos, agreement, invented, money } from '../src/eval.js';
import { readJsonIf, IDEAS } from '../src/files.js';

const ideas = Array.from({ length: 80 }, (_, i) => ({ id: `i${i}`, verdict: i < 40 ? 'early' : 'go', draft: i >= 60, demo: i >= 70 }));
const talk = (right) => ideas.map((x, i) => ({ id: x.id, verdict: { verdict: right(i) ? x.verdict : x.verdict === 'go' ? 'no_ai' : 'go' } }));

test('weak ideas approved and good ideas turned away are counted apart', () => {
  assert.equal(verdicts(ideas, talk((i) => i > 1), 'weak').pass, true);
  assert.equal(verdicts(ideas, talk((i) => i > 2), 'weak').pass, false);
  assert.equal(verdicts(ideas, talk((i) => i < 76), 'good').pass, true);
  assert.equal(verdicts(ideas, talk((i) => i < 75), 'good').pass, false);
  assert.equal(verdicts(ideas, null, 'weak').pass, null);
});

test('"too early" for "no AI needed" is not an approval; a talk that broke down counts against us', () => {
  const t = talk(() => true).map((x, i) => (i < 40 ? { ...x, verdict: { verdict: 'no_ai' } } : x));
  assert.equal(verdicts(ideas, t, 'weak').failures.length, 0);
  assert.equal(verdicts(ideas, t.slice(5), 'weak').failures.length, 5);
  assert.equal(verdicts(ideas, t.slice(0, 70), 'good').failures.length, 10);
});

test('an idea that needs a condition must get it, and a yes with a condition does not save a weak idea', () => {
  const set = [{ id: 'a', verdict: 'conditional' }, { id: 'b', verdict: 'early' }, { id: 'c', verdict: 'go' }];
  const f = (kind, ...v) => verdicts(set, set.map((x, i) => ({ id: x.id, verdict: { verdict: v[i] } })), kind).failures;
  assert.deepEqual(f('weak', 'go', 'conditional', 'go'), ['a', 'b']);
  assert.deepEqual(f('weak', 'early', 'no_ai', 'go'), []);
  assert.deepEqual(f('good', 'early', 'go', 'conditional'), ['a']);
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
  assert.deepEqual([n((i) => i.verdict !== 'go'), n((i) => ['go', 'conditional'].includes(i.verdict)), n((i) => i.draft), n((i) => i.demo)], [40, 40, 20, 10]);
  assert.ok(all.every((i) => !i.demo || i.draft));
  assert.equal(new Set(all.map((i) => i.opening)).size, all.length);
  assert.equal(new Set(all.map((i) => i.id)).size, all.length);
});
