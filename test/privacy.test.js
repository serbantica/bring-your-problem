// Criterion C5: nothing the visitor writes is kept unless they press Save.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { handle } from '../src/handler.js';
import { noteFor } from '../src/inbox.js';
import { LINK_DAYS, KEEP_DAYS } from '../src/config.js';
import { asksOf } from '../page/document.js';
import { setup, post, talk, says, verdict, draft } from './helpers.js';
import { reply as document } from './fixtures-discovery.js';

const SECRET = 'zebra-quilt-4417';
const dump = (s) => JSON.stringify([...s.store.map]);
const DAY = 86_400_000;
const later = (s, days) => { s.clock.now = new Date(Date.parse('2026-12-24T10:00:00Z') + days * DAY); };
// Every part of the draft repeats the visitor.
const leaky = { ...draft, title: SECRET, problem: [{ text: SECRET, basis: 'said', quote: SECRET }] };
const ask = (r) => {
  const p = r.output_config.format.schema.properties;
  return says(p.question ? { question: `${SECRET}?` } : p.verdict ? { ...verdict, reason: SECRET, problem: SECRET, field: SECRET } : p.checks ? { checks: [] } : p.categories ? { ...document, title: SECRET } : leaky);
};
const saved = async (s, extra = {}) => {
  const { r } = await talk(handle, s, { say: () => SECRET });
  return { r, res: await handle(post('/save', { save: true, markdown: r.markdown, sig: r.sig, ...extra }), s.deps) };
};
const read = (s, id) => handle(post('/draft', { id }), s.deps);

test('a whole conversation, up to the draft, leaves no word behind, not even through the labels', async () => {
  const s = setup({ ask });
  await talk(handle, s, { say: () => SECRET });
  assert.ok(!dump(s).includes(SECRET));
  assert.equal(s.notes.length, 0);
  assert.deepEqual([...s.store.map.keys()], ['month:2026-12']);
  const m = s.store.map.get('month:2026-12');
  assert.deepEqual([m.problems, m.fields], [{ other: 1 }, { other: 1 }]);
});

test('a failed step keeps nothing', async () => {
  const s = setup({ ask: () => { throw new Error(SECRET); } });
  const res = await handle(post('/step', { turns: [{ text: SECRET }] }), s.deps);
  assert.ok(!(await res.text()).includes(SECRET) && !dump(s).includes(SECRET));
});

test('without Save nothing is stored, and only a draft written here can be', async () => {
  const s = setup({ ask });
  for (const save of [undefined, false, 'true', 1]) assert.equal((await saved(s, { save })).res.status, 400);
  for (const bad of [{ markdown: SECRET }, { sig: 'x' }]) assert.equal((await saved(s, bad)).res.status, 400);
  assert.ok(!dump(s).includes(SECRET));
});

test('after Save, the draft and the contact are stored, and nothing else of the conversation', async () => {
  const s = setup({ ask });
  const { r, res } = await saved(s, { contact: 'a@b.ro', turns: ['the conversation'] });
  assert.equal(res.status, 200);
  const kept = [...s.store.map].filter(([k]) => k.startsWith('draft:')).map(([, v]) => v);
  assert.equal(kept.length, 1);
  assert.deepEqual(Object.keys(kept[0]).sort(), ['contact', 'delete_on', 'link_until', 'markdown', 'visitor']);
  assert.equal(kept[0].markdown, r.markdown);
  assert.ok(!dump(s).includes('the conversation'));
});

test('the visitor\'s address works for 30 days, the owner\'s until the draft is deleted at 90', async () => {
  const s = setup({ ask });
  const { id } = await (await saved(s, { contact: 'a@b.ro' })).res.json();
  const { owner } = s.notes[0];
  assert.notEqual(id, owner);
  assert.equal((await (await read(s, id)).json()).contact, undefined);
  assert.equal((await (await read(s, owner)).json()).contact, 'a@b.ro');
  later(s, LINK_DAYS);
  assert.equal((await read(s, id)).status, 404);
  assert.equal((await read(s, owner)).status, 200);
  assert.ok(await s.deps.shelf.sweep() > 0);
  later(s, KEEP_DAYS);
  assert.equal((await read(s, owner)).status, 404);
  assert.equal(await s.deps.shelf.sweep(), null);
  assert.ok(!dump(s).includes(SECRET) && !dump(s).includes('a@b.ro'));
});

test('the visitor can delete the draft at once', async () => {
  const s = setup({ ask });
  const { id } = await (await saved(s)).res.json();
  assert.equal((await handle(post('/forget', { id }), s.deps)).status, 200);
  assert.ok(!dump(s).includes(SECRET));
  for (const x of [id, s.notes[0].owner, 'month:2026-12', undefined, { a: 1 }]) assert.equal((await read(s, x)).status, 404);
});

// With the meeting document, as the page sends it.
const withKit = async (s, extra = {}) => {
  const { r, turns } = await talk(handle, s, { say: () => SECRET });
  const d = await (await handle(post('/discovery', { turns, markdown: r.markdown, sig: r.sig }), s.deps)).json();
  const res = await handle(post('/save', { save: true, markdown: r.markdown, sig: r.sig, kit: d.kit, kitSig: d.sig, answers: d.answers, ...extra }), s.deps);
  return { d, res };
};

test('the meeting document leaves no word behind without Save, and a changed one cannot be saved', async () => {
  const s = setup({ ask });
  const { d, res } = await withKit(s, { save: false });
  assert.ok(JSON.stringify(d.kit).includes(SECRET));
  assert.equal(res.status, 400);
  assert.equal((await withKit(s, { kitSig: 'x' })).res.status, 400);
  assert.ok(!dump(s).includes(SECRET));
});

test('answers are kept only after Save and by pressing it, add up from both addresses, and are deleted with the draft', async () => {
  const s = setup({ ask });
  const { d, res } = await withKit(s);
  const { id } = await res.json();
  const { owner } = s.notes[0];
  const [a, b] = asksOf(d.kit).filter((q) => q.from === 'client');
  const add = (id, answers, save = true) => handle(post('/answers', { save, id, answers }), s.deps);
  assert.equal((await add(id, { [a.id]: { text: 'first-answer' } }, undefined)).status, 200);
  for (const save of [false, 'true']) assert.equal((await add(id, { [b.id]: { text: 'not-sent' } }, save)).status, 400);
  assert.equal((await add('0'.repeat(32), { [a.id]: { text: 'lost' } })).status, 404);
  assert.equal((await add(owner, { [b.id]: { text: 'second-answer', from: 'firm', ok: true }, other: { text: 'stray' } })).status, 200);
  const { answers } = await (await read(s, id)).json();
  assert.deepEqual([answers[a.id].text, answers[b.id]], ['first-answer', { text: 'second-answer', from: 'firm', ok: true }]);
  assert.ok(!/not-sent|lost|stray/.test(dump(s)));
  later(s, LINK_DAYS);
  assert.equal((await add(id, { [a.id]: { text: 'late' } })).status, 404);
  await handle(post('/forget', { id: owner }), s.deps);
  assert.ok(!/first-answer|second-answer|zebra/.test(dump(s)));
});

test('the note to the owner holds an address and a date, not the visitor\'s words', async () => {
  const s = setup({ ask });
  await saved(s, { contact: 'a@b.ro' });
  const note = JSON.stringify(noteFor(s.notes[0], 'https://x.test/'));
  assert.ok(!note.includes(SECRET) && !note.includes('a@b.ro') && note.includes('2027-03-24'));
});

test('server logs are off and the server code writes none', () => {
  assert.match(readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8'), /"observability":\s*\{\s*"enabled":\s*false\s*\}/);
  const src = new URL('../src/', import.meta.url);
  for (const f of readdirSync(src).filter((f) => f !== 'eval.js')) assert.ok(!/console\./.test(readFileSync(new URL(f, src), 'utf8')), f);
});

test('the page says what is kept before the first answer, and saves only from the Save form', () => {
  const page = readFileSync(new URL('../page/index.html', import.meta.url), 'utf8');
  assert.ok(page.indexOf('id="notice"') > 0 && page.indexOf('id="notice"') < page.indexOf('id="answer"'));
  for (const w of ['You are talking to an AI', 'Anthropic', 'never your words', 'only if you say so', '90 days']) assert.ok(page.includes(w), w);
  assert.equal(page.match(/post\('\/save'/g).length, 1);
  assert.equal(page.match(/post\('\/answers'/g).length, 1);
  assert.ok(!/localStorage|sessionStorage|document\.cookie/.test(page));
});
