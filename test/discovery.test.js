import test from 'node:test';
import assert from 'node:assert/strict';
import { readJson, prompts } from '../src/files.js';
import { handle } from '../src/handler.js';
import { buildDiscovery, checkDiscovery, finalDiscovery, runDiscovery, discoveryWorstCase, figuresWithoutOrigin, unknownsOf, cleanAnswers, MAX_STARS } from '../src/discovery.js';
import { MONTHLY_CAP_USD } from '../src/config.js';
import { asksOf, toMarkdown, codingPrompt } from '../page/document.js';
import { setup, post, talk, says } from './helpers.js';
import { reply } from './fixtures-discovery.js';

// A copy of one recorded test talk, so that a new run does not change these tests.
const t = readJson('test/go16.json');
const said = t.turns.filter((x) => x.from === 'visitor').map((x) => x.text);
const given = { said, brief: t.markdown };
const change = (f) => { const d = structuredClone(reply); f(d); return d; };
const text = (d) => toMarkdown(d.kit, d.answers);

test('the document has both parts, every unknown of the brief, and at most twelve starred questions', () => {
  const d = finalDiscovery(change((x) => { x.open = []; for (const c of x.categories) for (const q of c.asks) q.star = true; }), given);
  const md = text(d);
  for (const w of ['## Partea 1. Discovery', '## Partea 2. Proiectul', '#### Bonuri greu de citit (șterse', '## După întâlnire']) assert.ok(md.includes(w), w);
  const unknown = unknownsOf(t.markdown);
  assert.equal(unknown.length, 4);
  for (const u of unknown) assert.ok(md.includes(u), u);
  assert.equal(asksOf(d.kit).filter((a) => a.star).length, MAX_STARS);
  const ids = asksOf(d.kit).map((a) => a.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('a good reply passes the check, and each fault is named for the second look', () => {
  assert.deepEqual(checkDiscovery(reply, said), []);
  const faults = [(x) => { x.practical[0].settle = 'o cameră de 48 de megapixeli'; }, (x) => { x.known[0].quote = 'bonurile sunt 300 pe zi'; }, (x) => { x.categories.length = 1; }, (x) => { x.limits[0].q = 'Sunt suficiente 97 din 100?'; }];
  for (const f of faults) assert.ok(checkDiscovery(change(f), said).length, String(f));
});

test('a figure nobody gave is marked, a fact nobody said is dropped', () => {
  const bad = change((x) => { x.practical[0].settle = 'o cameră de 48 de megapixeli'; x.known[0].text = 'Vin 300 de bonuri pe zi.'; });
  const d = finalDiscovery(bad, given);
  assert.match(text(d), /48 de megapixeli \(de verificat\)/);
  assert.ok(!text(d).includes('300'));
  assert.equal(d.dropped, 1);
  assert.deepEqual(figuresWithoutOrigin(d, said), []);
  d.kit.blocks.push({ t: 'p', text: 'Costă 900 de euro.' });
  assert.deepEqual(figuresWithoutOrigin(d, said), ['Costă 900 de euro.']);
});

test('what the visitor does not know is never listed as known', () => {
  const quote = 'Nu știu cum se numește aplicația.';
  const d = finalDiscovery(change((x) => { x.known.push({ text: 'Numele aplicației lipsește.', quote }); }), given);
  assert.equal(d.dropped, 1);
  assert.ok(!text(d).includes('Numele aplicației'));
});

test('facts come filled in with their source, and are not checked yet', () => {
  const md = text(finalDiscovery(reply, given));
  assert.match(md, /Vin 250 de bonuri pe zi\. \| spus în conversație \| neverificat \|/);
  assert.match(md, /Avem voie să folosim poze reale[^|]*\|  \| client sau utilizatori \| de clarificat \|/);
});

test('the model is asked twice, told what the script found, and an unreadable reply once more', async () => {
  const bad = change((x) => { x.practical[0].settle = '48 de megapixeli'; });
  const replies = [says('x', { stop_reason: 'max_tokens' }), says(bad), says(reply)];
  const asked = [];
  const r = await runDiscovery({ ask: async (q) => { asked.push(q); return replies.shift(); }, prompts: prompts(), ...given });
  assert.equal(asked.length, 3);
  assert.match(asked[2].messages.at(-1).content, /A script found these[^]*48/);
  assert.ok(r.usd > 0 && r.left.length === 0);
  await assert.rejects(runDiscovery({ ask: async () => says('x', { stop_reason: 'max_tokens' }), prompts: prompts(), ...given }), (e) => e.status === 502 && e.spent > 0);
});

test('one document can never use up much of the monthly budget', () => {
  assert.ok(discoveryWorstCase(buildDiscovery({ prompts: prompts(), ...given })) < MONTHLY_CAP_USD / 50);
});

test('answers are kept only for questions of this document', () => {
  const { kit } = finalDiscovery(reply, given);
  const a = cleanAnswers(kit, { t1: { text: 'da', from: 'firm', ok: true, more: 1 }, 'c1.1.2': { text: 'x'.repeat(2000), from: 'nobody' }, zz: { text: 'nu' }, t2: 'nu' });
  assert.deepEqual(Object.keys(a), ['t1', 'c1.1.2']);
  assert.deepEqual(a.t1, { text: 'da', from: 'firm', ok: true });
  assert.equal(a['c1.1.2'].text.length, 1000);
  assert.equal(a['c1.1.2'].from, undefined);
  assert.deepEqual(cleanAnswers(kit, null), {});
});

test('the prompt for a coding agent holds the brief, the answers with their source, and what is open', () => {
  const { kit, answers } = finalDiscovery(reply, given);
  const p = codingPrompt(t.markdown, kit, { ...answers, r2: { text: 'În aplicația de facturi', from: 'client', ok: true } });
  assert.ok(p.includes(t.markdown.trim()));
  assert.match(p, /→ În aplicația de facturi \(client or users, checked\)/);
  assert.match(p, /→ Vin 250 de bonuri pe zi\. \(said in the conversation, not checked\)/);
  const open = p.split('# Still open')[1].split('# The brief')[0];
  assert.ok(open.includes('Avem voie să folosim poze reale') && !open.includes('Unde vrea să le vadă'));
  assert.match(codingPrompt(t.markdown, null), /Nothing yet\./);
});

test('the server writes it only for a conversation and a draft of its own, and counts the cost', async () => {
  const s = setup();
  const { r, turns } = await talk(handle, s);
  const spent = () => s.store.map.get('month:2026-12');
  const before = JSON.stringify(spent());
  for (const bad of [{ turns, markdown: 'mine', sig: r.sig }, { turns: [{ text: 'a' }, { kind: 'question', text: 'b', sig: 'c' }, { text: 'd' }], markdown: r.markdown, sig: r.sig }]) {
    assert.equal((await handle(post('/discovery', bad), s.deps)).status, 400);
  }
  assert.equal(JSON.stringify(spent()), before);
  const res = await handle(post('/discovery', { turns, markdown: r.markdown, sig: r.sig }), s.deps);
  assert.equal(res.status, 200);
  const d = await res.json();
  assert.ok(asksOf(d.kit).length > 20 && d.sig);
  assert.notEqual(JSON.stringify(spent()), before);
  s.deps.ledger.reserve = async () => ({ ok: false });
  assert.deepEqual(await (await handle(post('/discovery', { turns, markdown: r.markdown, sig: r.sig }), s.deps)).json(), { closed: true });
});
