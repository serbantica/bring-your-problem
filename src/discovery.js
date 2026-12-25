// The document for the first meeting with a client. The skeleton is fixed and written here; the
// model fills in only what depends on the problem; a script has the last word on both.
import { MODEL, EFFORT } from './config.js';
import { parseReply } from './prompt.js';
import { commitments, unsupported } from './check.js';
import { costUsd, worstCaseUsd } from './cost.js';
import { SOURCES, asksOf } from '../page/document.js';

export const MAX_TOKENS = 16_000; // at 9,000, two of five Romanian documents were cut off
export const MAX_STARS = 12; // of which FIXED_STARS are always there
const FIXED_STARS = 2;
export const MAX_ANSWER = 1000;

const str = { type: 'string' };
const obj = (properties) => ({ type: 'object', additionalProperties: false, required: Object.keys(properties), properties });
const list = (items) => ({ type: 'array', items });
const from = { type: 'string', enum: SOURCES.slice(1) };
const ask = obj({ q: str, star: { type: 'boolean' }, from });
const SCHEMA = obj({
  language: str, title: str, aim: str, bring: str, known: list(obj({ text: str, quote: str })), today: list(ask),
  categories: list(obj({ name: str, examples: str, asks: list(ask) })), inputs: list(ask), result: list(ask), limits: list(ask),
  proposal: str, flow: list(str), not_proved: str, later: list(str), practical: list(obj({ aspect: str, settle: str, from })), test: str,
  open: list(obj({ n: { type: 'integer' }, from, who: str })),
});

// What the brief lists as not known yet. It is always the last part, in every language.
export const unknownsOf = (brief) => brief.split(/^## /m).at(-1).split('\n').filter((l) => l.startsWith('- ')).map((l) => l.slice(2).trim()).filter((l) => l && l !== '-');

export function buildDiscovery({ prompts, said, brief }) {
  return {
    model: MODEL,
    max_tokens: MAX_TOKENS,
    system: [{ type: 'text', text: prompts.discovery.trim(), cache_control: { type: 'ephemeral' } }],
    output_config: { effort: EFFORT, format: { type: 'json_schema', schema: SCHEMA } },
    messages: [{ role: 'user', content: `<visitor>\n${said.map((s) => `- ${s}`).join('\n')}\n</visitor>\n\n<brief>\n${brief}\n</brief>\n\n<not_known>\n${unknownsOf(brief).map((u, i) => `${i + 1}. ${u}`).join('\n')}\n</not_known>` }],
  };
}

const numbers = (s) => [...s.matchAll(/\d+(?:[.,\s]\d{3})*(?:[.,]\d+)?/g)].map((m) => m[0].replace(/[.,\s]/g, ''));
// The texts in which a figure would read as a fact. In `limits` a count such as "out of 10" is the
// way to ask, not a claim.
function* claims(d) {
  for (const k of ['title', 'aim', 'bring', 'proposal', 'not_proved', 'test']) yield [d, k];
  for (const k of ['flow', 'later']) for (const i of d[k].keys()) yield [d[k], i];
  for (const c of d.categories) for (const k of ['name', 'examples']) yield [c, k];
  for (const a of [...d.today, ...d.inputs, ...d.result, ...d.categories.flatMap((c) => c.asks)]) yield [a, 'q'];
  for (const p of d.practical) for (const k of ['aspect', 'settle']) yield [p, k];
  for (const o of d.open) yield [o, 'who'];
}
// Counts to ask with, such as "out of 10".
const COUNTS = ['10', '20', '50', '100'];
const strange = (text, said) => { const known = new Set(said.flatMap(numbers)); return numbers(text).filter((n) => !known.has(n)); };

// "I do not know" is not a fact: it belongs under "still to clarify".
const NOT_A_FACT = /\b(I|we) (don['’]t|do not) (know|have)\b|\bnot (yet )?known\b|(?<!\p{L})nu (știu|știm|se știe|am idee)(?!\p{L})/iu;
const isFact = (k, said) => !NOT_A_FACT.test(`${k.quote} ${k.text}`) && !unsupported({ ...k, basis: 'said' }, said);

export function checkDiscovery(d, said) {
  const p = [];
  for (const a of d.limits) for (const n of strange(a.q, said).filter((x) => !COUNTS.includes(x))) p.push(`"${a.q}": the figure ${n} is not in what the visitor wrote`);
  for (const [o, k] of claims(d)) for (const n of strange(o[k], said)) p.push(`"${o[k]}": the figure ${n} is not in what the visitor wrote`);
  for (const k of d.known) { const why = unsupported({ ...k, basis: 'said' }, said); if (why) p.push(`known "${k.text}": ${why}`); else if (!isFact(k, said)) p.push(`known "${k.text}": something the visitor does not know is not a fact`); }
  if (d.categories.length < 2 || d.categories.length > 4) p.push(`categories: ${d.categories.length}, not two to four`);
  for (const c of d.categories) if (c.asks.length < 3) p.push(`category "${c.name}": fewer than three questions`);
  for (const k of ['today', 'inputs', 'result', 'limits']) if (d[k].length < 2) p.push(`${k}: fewer than two questions`);
  if (d.practical.length < 3) p.push('practical: fewer than three aspects');
  return [...p, ...commitments(JSON.stringify(d))];
}

const TEXT = {
  en: {
    check: 'to check', title: (t) => `${t}: first meeting`, how: 'How to use this document',
    use: ['Nobody has all the answers now. Write down what you know, and add the rest over time: from the client, from your own experience, or from a public source that you then check.', 'Each answer shows where it comes from and whether somebody checked it. Rely only on the checked ones.', '“I do not know” is a good answer. It stays open until somebody can tell.', 'The categories are proposals. Cross out, rename or add.'],
    time: 'Short of time? Start with the questions marked ★.', bring: 'Ask for this before the meeting:', part1: 'Part 1. Discovery: the form to fill in together',
    known: 'What we know already', knownNote: 'From the conversation. Correct what is wrong.', today: 'How it works today',
    cost: 'Tell us about the last time it went wrong. What did it cost?', pay: 'Who decides whether to use a solution, and who pays for it?', do: 'If you knew sooner or better, what would you do differently that same day?',
    kinds: 'What we have to tell apart', kindsNote: 'For each kind, at most three cases, the most important ones.', other: 'Another kind, named by the client', otherAsks: ['What is it, and why does it matter?', 'How would we recognise it?', 'Who confirms it?'],
    inputs: 'Data and tools', result: 'The result you need', good: 'When it is good, and when it is not', worse: 'What is worse: a case it misses, or an alarm for nothing?', quit: 'What would make you stop using it after a month?', never: 'What must it never do on its own?',
    open: 'Still to clarify', openHead: ['What we do not know yet', 'Who could answer'], part2: 'Part 2. The project, as we see it now', part2Note: 'All of this is a proposal until Part 1 is answered.', flow: 'How it would work', demo: 'What the demo shows, and what it does not',
    demoNote: 'The demo shows the screens and the steps, with made-up data.', later: 'Left out of the first version:', measure: 'How we find out that it works', measureNote: 'The person who knows the work judges the test cases before seeing the system’s answers. Otherwise nobody finds out what it missed. The limits come from Part 1.', practical: 'What we need in practice', practicalNote: 'No figure stands here without its origin. What has to be settled:', practicalHead: ['Aspect', 'What to settle', 'Find out from'],
    after: 'After the meeting', steps: ['Send the filled-in form to the client, so that they can correct what we misunderstood.', 'Choose one problem and one kind of case to begin with.', '', 'Decide together: go on, change something or stop. Stopping here is a good result, because nothing was built in vain.', 'Build the demo, then try it on real cases against the limits from Part 1.'],
    decision: ['What did we decide at the end of the meeting?', 'Who takes the next step, and by when?'],
  },
  ro: {
    check: 'de verificat', title: (t) => `${t}: prima întâlnire`, how: 'Cum folosim documentul',
    use: ['Nimeni nu are acum toate răspunsurile. Notați ce știți și adăugați restul pe parcurs: de la client, din experiența voastră sau dintr-o sursă publică pe care apoi o verificați.', 'Fiecare răspuns arată de unde vine și dacă l-a verificat cineva. Bazați-vă doar pe cele verificate.', '„Nu știu” este un răspuns bun. Rămâne deschis până când poate răspunde cineva.', 'Categoriile sunt propuneri. Se pot tăia, redenumi sau adăuga.'],
    time: 'Dacă timpul e scurt, începeți cu întrebările marcate cu ★.', bring: 'De cerut înainte de întâlnire:', part1: 'Partea 1. Discovery: formularul de completat împreună',
    known: 'Ce știm deja', knownNote: 'Din conversație. Corectați ce este greșit.', today: 'Cum se lucrează azi',
    cost: 'Povestiți ultima dată când a mers prost. Cât a costat?', pay: 'Cine hotărăște dacă se folosește o soluție și cine o plătește?', do: 'Dacă ați afla mai devreme sau mai exact, ce ați face altfel chiar în ziua aceea?',
    kinds: 'Ce trebuie să deosebim', kindsNote: 'Pentru fiecare categorie, cel mult trei cazuri, cele mai importante.', other: 'Altă categorie, propusă de client', otherAsks: ['Care este și de ce contează?', 'După ce am recunoaște-o?', 'Cine o confirmă?'],
    inputs: 'Date și unelte', result: 'Rezultatul de care aveți nevoie', good: 'Când e bun și când nu', worse: 'Ce e mai grav: un caz ratat sau o alarmă degeaba?', quit: 'Ce v-ar face să renunțați după o lună?', never: 'Ce nu trebuie să facă niciodată singur?',
    open: 'De clarificat', openHead: ['Ce nu știm încă', 'Cine ar putea răspunde'], part2: 'Partea 2. Proiectul, așa cum îl vedem acum', part2Note: 'Totul este o propunere, până la răspunsurile din Partea 1.', flow: 'Cum ar funcționa', demo: 'Ce arată demoul și ce nu',
    demoNote: 'Demoul arată ecranele și pașii, cu date inventate.', later: 'Rămân în afara primei versiuni:', measure: 'Cum aflăm că merge', measureNote: 'Omul care cunoaște munca judecă întâi cazurile de test, fără să vadă răspunsurile sistemului. Altfel nu aflăm ce a ratat. Limitele vin din Partea 1.', practical: 'Ce ne trebuie practic', practicalNote: 'Aici nu apare nicio cifră fără origine. De stabilit:', practicalHead: ['Aspect', 'Ce trebuie stabilit', 'De unde aflăm'],
    after: 'După întâlnire', steps: ['Trimiteți clientului formularul completat, ca să corecteze ce s-a înțeles greșit.', 'Alegeți o singură problemă și un singur fel de caz pentru început.', '', 'Hotărâți împreună: continuați, schimbați ceva sau vă opriți. Oprirea aici este un rezultat bun, pentru că nu s-a construit nimic degeaba.', 'Construiți demoul, apoi încercați-l pe cazuri reale, cu limitele din Partea 1.'],
    decision: ['Ce am hotărât la finalul întâlnirii?', 'Cine face următorul pas și până când?'],
  },
};
const FROM = { en: { client: 'client or users', firm: 'own experience', public: 'public source, then check' }, ro: { client: 'client sau utilizatori', firm: 'experiența firmei', public: 'sursă publică, apoi verificare' } };

// From the model's reply to what the visitor gets. Whatever the model wrote: a figure of unknown
// origin says so, a "known" fact without the visitor's words is dropped, and everything the brief
// does not know stands under "still to clarify".
export function finalDiscovery(reply, { said, brief }) {
  const d = structuredClone(reply);
  const lang = d.language?.slice(0, 2) === 'ro' ? 'ro' : 'en';
  const w = TEXT[lang];
  let marked = 0;
  for (const [o, k] of claims(d)) if (strange(o[k], said).length) { o[k] = `${o[k].trim()} (${w.check})`; marked += 1; }
  for (const a of d.limits) if (strange(a.q, said).some((x) => !COUNTS.includes(x))) { a.q = `${a.q.trim()} (${w.check})`; marked += 1; }
  const known = d.known.filter((k) => isFact(k, said));
  const id = (p) => (a, i) => ({ id: `${p}${i + 1}`, q: a.q, from: a.from, star: a.star });
  const fixed = (key, extra = {}) => ({ q: w[key], from: 'client', star: false, ...extra });
  let left = MAX_STARS - FIXED_STARS;
  const few = (asks) => asks.map((a) => ({ ...a, star: a.star && left-- > 0 }));
  const asks = (p, items) => ({ t: 'asks', asks: items.map(id(p)) });
  const h = (n, text) => ({ t: `h${n}`, text });
  const p = (text) => ({ t: 'p', text });
  const open = unknownsOf(brief).map((text, i) => [text, d.open.find((o) => o.n === i + 1)]);
  const blocks = [
    h(1, w.title(d.title)), p(d.aim), h(2, w.how), { t: 'ul', items: w.use }, p(w.time), p(`${w.bring} ${d.bring}`),
    h(2, w.part1),
    ...(known.length ? [h(3, w.known), p(w.knownNote), { t: 'asks', asks: known.map((k, i) => ({ id: `k${i + 1}`, q: `${lang === 'ro' ? '„' : '“'}${k.quote.replace(/[„“”"]/g, '').trim()}”`, from: 'chat', star: false })) }] : []),
    h(3, w.today), asks('t', [...few(d.today), fixed('do', { star: true }), fixed('cost'), fixed('pay')]),
    h(3, w.kinds), p(w.kindsNote),
    ...d.categories.slice(0, 4).map((c, i) => ({ t: 'grid', about: c.name, note: c.examples, asks: few(c.asks.slice(0, 6)).map(id(`c${i + 1}.`)) })),
    { t: 'grid', about: w.other, note: '', asks: w.otherAsks.map((q) => ({ q, from: 'client', star: false })).map(id('o')) },
    h(3, w.inputs), asks('d', few(d.inputs)), h(3, w.result), asks('r', few(d.result)),
    h(3, w.good), asks('g', [...few(d.limits), fixed('worse'), fixed('quit', { star: true }), fixed('never')]),
    ...(open.length ? [h(3, w.open), { t: 'asks', asks: open.map(([text, o], i) => ({ id: `u${i + 1}`, q: text + (o?.who?.trim() && !/\)\.?$|answer|răspun/i.test(text) ? ` (${o.who.trim()})` : '') + (strange(text, said).length ? ` (${w.check})` : ''), from: o?.from ?? 'client', star: false })) }] : []),
    h(2, w.part2), p(w.part2Note), p(d.proposal), h(3, w.flow), { t: 'ol', items: d.flow }, h(3, w.demo), p(`${w.demoNote} ${d.not_proved}`), p(w.later), { t: 'ul', items: d.later },
    h(3, w.measure), p(w.measureNote), h(3, w.practical), p(w.practicalNote), { t: 'table', head: w.practicalHead, rows: d.practical.map((x) => [x.aspect, x.settle, FROM[lang][x.from]]) },
    h(2, w.after), { t: 'ol', items: w.steps.map((s) => s || d.test) }, asks('z', w.decision.map((q) => ({ q, from: 'client', star: false }))),
  ];
  // The grid's heading holds the kind and its examples.
  const out = blocks.flatMap((b) => (b.t === 'grid' ? [h(4, b.about + (b.note?.trim() ? ` (${b.note.trim().replace(/^\(|\)$/g, '')})` : '')), { t: 'grid', about: b.about, asks: b.asks }] : [b]));
  const answers = Object.fromEntries(known.map((k, i) => [`k${i + 1}`, { text: k.text, from: 'chat', ok: false }]));
  return { kit: { language: lang, title: d.title, blocks: out }, answers, marked, dropped: d.known.length - known.length };
}

// Criterion C7, over the finished document: texts with a figure that neither the visitor gave nor
// the document marks. Our own fixed texts and counts in questions are left out.
export function figuresWithoutOrigin({ kit, answers }, said) {
  const w = Object.values(TEXT).flatMap((t) => Object.values(t).flat()).filter((t) => typeof t === 'string');
  const texts = [...Object.values(answers).map((a) => a.text), ...kit.blocks.flatMap((b) => [b.text, ...(b.items ?? []), ...(b.rows ?? []).flat(), ...(b.asks ?? []).map((a) => a.q)])].filter(Boolean);
  const marks = Object.values(TEXT).map((t) => `(${t.check})`);
  const counts = new Set(kit.blocks.flatMap((b) => (b.asks ?? []).filter((a) => a.id.startsWith('g')).map((a) => a.q)));
  return texts.filter((t) => !w.includes(t) && !marks.some((m) => t.includes(m)) && strange(t, said).some((n) => !(counts.has(t) && COUNTS.includes(n))));
}

export function discoveryWorstCase(req) {
  const chars = JSON.stringify(req.system).length + JSON.stringify(req.messages).length + 10_000;
  return [0, 0, 1, 1].reduce((usd, second) => usd + worstCaseUsd(MODEL, chars + second * 8 * MAX_TOKENS, MAX_TOKENS), 0);
}

// Two looks, as for the draft. Throws what the model service throws, with the cost so far in `spent`.
export async function runDiscovery({ ask: call, prompts, said, brief }) {
  let usd = 0;
  const read = async (req) => {
    for (let n = 0; n < 2; n++) {
      let m;
      try { m = await call(req); } catch (e) { throw Object.assign(e, { spent: usd }); }
      usd += costUsd(MODEL, m.usage);
      const reply = parseReply(m);
      if (reply) return { m, reply };
    }
    throw Object.assign(new Error('no usable reply'), { status: 502, spent: usd });
  };
  const req = buildDiscovery({ prompts, said, brief });
  const { m, reply } = await read(req);
  const problems = checkDiscovery(reply, said);
  const found = problems.length ? `\n\nA script found these. Fix each one:\n${problems.map((x) => `- ${x}`).join('\n')}` : '';
  const second = (await read({ ...req, messages: [...req.messages, { role: 'assistant', content: m.content }, { role: 'user', content: prompts.discoveryReview.trim() + found }] })).reply;
  if (commitments(JSON.stringify(second)).length) throw Object.assign(new Error('no usable reply'), { status: 502, spent: usd });
  return { ...finalDiscovery(second, { said, brief }), left: checkDiscovery(second, said), usd };
}

// Only answers to questions that this document asks.
export function cleanAnswers(kit, given) {
  const ids = new Set(asksOf(kit).flatMap((a) => [a.id, ...a.cells]));
  const out = {};
  for (const [id, a] of Object.entries(given && typeof given === 'object' ? given : {})) {
    if (!ids.has(id) || typeof a?.text !== 'string') continue;
    out[id] = { text: a.text.slice(0, MAX_ANSWER), ...(SOURCES.includes(a.from) ? { from: a.from } : {}), ok: a.ok === true };
  }
  return out;
}
