import { createHmac } from 'node:crypto';
import { Ledger } from '../src/ledger.js';
import { Shelf } from '../src/shelf.js';
import { reply as document } from './fixtures-discovery.js';

export const ORIGIN = 'https://serbantica.github.io';
const usage = { input_tokens: 800, output_tokens: 300 };
export const says = (reply, extra = {}) => ({ stop_reason: 'end_turn', usage, content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: JSON.stringify(reply) }], ...extra });

export const verdict = { verdict: 'go', tool: 'ai', reason: 'You sort 60 e-mails a day by hand.', condition: '', next_step: 'Show the sorted list.', problem: 'sort-or-prioritise', field: 'office-work', language: 'en' };
const said = (text, quote) => ({ text, basis: 'said', quote });
const idea = (text) => ({ text, basis: 'suggested', quote: '' });
export const draft = {
  title: 'E-mails that reach the right colleague', language: 'en',
  problem: [said('About 60 e-mails a day are sorted by hand.', '60 e-mails')], today: [idea('A list on paper.')], proposal: [idea('It suggests a colleague for each e-mail.')],
  steps: [{ text: 'Read the e-mail', exactly: 'Returns one name from the column Colleague.', by: 'ai' }, { text: 'Confirm', exactly: 'Yes moves on, no asks for another name.', by: 'person' }],
  data: [idea('The text of the e-mail.')], sample: { columns: ['E-mail', 'Colleague'], rows: [['a', 'x'], ['b', 'y'], ['c', 'z']], walkthrough: [1, 2, 3].map((row) => ({ row, outcomes: ['name shown', 'confirmed'] })) },
  criteria: [idea('Right in 9 of 10 e-mails.'), idea('At most 1 in 20 urgent ones missed.')], screens: [{ name: 'List', shows: 'The rows and a Confirm button' }],
  not_in_demo: ['Sending'], condition: '', unknown: [{ text: 'Who covers for an absent colleague.', basis: 'unknown', quote: '' }],
};

export const allFine = { checks: Array.from({ length: 40 }, (_, i) => ({ id: i + 1, supported: true, fix: '' })) };

// Answers by the shape that was asked for.
const byShape = (r) => {
  const p = r.output_config.format.schema.properties;
  return says(p.question ? { question: 'How many a day?', enough: false } : p.verdict ? verdict : p.checks ? allFine : p.categories ? document : draft);
};

export function memory() {
  const map = new Map();
  return { map, get: (k) => structuredClone(map.get(k)), put: (k, v) => void map.set(k, structuredClone(v)), delete: (k) => map.delete(k), list: ({ prefix }) => new Map([...map].filter(([k]) => k.startsWith(prefix))) };
}

export function setup({ ask = byShape } = {}) {
  const store = memory();
  const clock = { now: new Date('2026-12-24T10:00:00Z') };
  const s = { store, clock, notes: [], asked: [] };
  s.deps = {
    origin: ORIGIN, prompts: { assistant: 'A', verdictReview: 'VR', draft: 'D', draftReview: 'DR', draftVerify: 'DV', discovery: 'DD', discoveryReview: 'DDR' },
    ledger: new Ledger(store, () => clock.now), shelf: new Shelf(store, { now: () => clock.now }),
    sign: async (t) => createHmac('sha256', 'test').update(t).digest('base64'),
    allow: async () => true, notify: async (n) => void s.notes.push(n),
    ask: async (r) => { s.asked.push(r); return ask(r); },
  };
  return s;
}

export const post = (path, body, origin = ORIGIN) =>
  new Request(`https://worker.test${path}`, { method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify(body) });

// Talks to the end. `say` gives the visitor's nth text.
export async function talk(handle, s, { say = () => 'I sort 60 e-mails a day.', until = 'draft' } = {}) {
  const turns = [];
  for (let n = 1; ; n++) {
    turns.push({ text: say(n) });
    const r = await (await handle(post('/step', { turns }), s.deps)).json();
    if (r.kind === until || !r.kind) return { r, turns };
    turns.push({ kind: r.kind, text: r.text, sig: r.sig });
  }
}
