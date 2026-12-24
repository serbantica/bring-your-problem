// The script half of the validation layer. It cannot tell whether an idea is good. It can tell
// whether the draft gives the visitor's words where it says so, and it has the last word on that.
const PARTS = ['problem', 'today', 'proposal', 'data', 'criteria', 'unknown'];
const norm = (s) => s.toLowerCase().normalize('NFKC').replace(/[’‘`]/g, "'").replace(/[„“”«»"]/g, '').replace(/\s+/g, ' ').trim();
const digits = (s) => [...s.matchAll(/\d+(?:[.,\s]\d{3})*(?:[.,]\d+)?/g)].map((m) => m[0].replace(/[.,\s]/g, ''));

const L = String.raw`(?<![\p{L}\p{N}])`;
const R = String.raw`(?![\p{L}\p{N}])`;
// Commitments in the owner's name. The visitor's own prices and dates are theirs to state.
const COMMIT = new RegExp(`${L}(?:serban|șerban)\\s+(?:will|va|guarantees?|promises?|garantează|promite)${R}|${L}(?:we|i)\\s+(?:guarantee|promise)${R}|${L}(?:garantez|garantăm|promit|promitem)${R}`, 'giu');

export const commitments = (text) => [...text.matchAll(COMMIT)].map((m) => `commitment: ${m[0]}`);

// Why a "said" item cannot stand, or null.
export function unsupported(it, said) {
  if (it.basis !== 'said') return null;
  const q = norm(it.quote ?? '');
  if (q.length < 3) return 'no quote';
  if (!said.some((s) => norm(s).includes(q))) return 'the quote is not in what the visitor wrote';
  const known = new Set(said.flatMap(digits));
  const extra = digits(it.text).find((d) => !known.has(d));
  return extra ? `the number ${extra} is not in what the visitor wrote` : null;
}

export function checkDraft(d, said) {
  const problems = PARTS.flatMap((p) => d[p].map((it, i) => [unsupported(it, said), `${p} ${i + 1}: "${it.text}"`]).filter(([why]) => why).map(([why, where]) => `${where}: ${why}`));
  const { columns, rows } = d.sample;
  if (rows.length < 3) problems.push('sample: fewer than three rows');
  rows.forEach((r, i) => { if (r.length !== columns.length) problems.push(`sample row ${i + 1}: ${r.length} values for ${columns.length} columns`); });
  rows.forEach((_, i) => {
    const n = d.sample.walkthrough.filter((w) => w.row === i + 1).map((w) => w.outcomes.length);
    if (n.length !== 1 || n[0] !== d.steps.length) problems.push(`walkthrough: row ${i + 1} needs one outcome for each of the ${d.steps.length} steps`);
  });
  d.steps.forEach((s, i) => { if (s.exactly.trim().length < 10) problems.push(`step ${i + 1}: \`exactly\` says nothing`); });
  if (d.steps.length < 2) problems.push('steps: fewer than two');
  if (!d.steps.some((s) => s.by === 'person')) problems.push('steps: no step where a person decides or checks');
  if (!d.screens.length) problems.push('screens: none');
  if (d.criteria.filter((c) => /\d/.test(c.text)).length < 2) problems.push('criteria: fewer than two with a number');
  return [...problems, ...commitments(JSON.stringify(d))];
}

// What the visitor gets, whatever the model wrote: a statement that is not backed by their words
// loses the claim that they said it.
export function finalDraft(d, said) {
  let relabelled = 0;
  const out = structuredClone(d);
  for (const p of PARTS) out[p] = out[p].map((it) => {
    if (!unsupported(it, said)) return it.basis === 'said' ? it : { ...it, quote: '' };
    relabelled += 1;
    return { ...it, basis: 'suggested', quote: '' };
  });
  // Rows keep their numbers, because the walkthrough points at them.
  out.sample.rows = out.sample.rows.map((r) => out.sample.columns.map((_, i) => r[i] ?? ''));
  return { draft: out, relabelled };
}

// Every text of the draft that could say something about the visitor, with a way to replace it.
function texts(d) {
  const at = (o, key, basis = 'suggested') => ({ basis, text: o[key], set: (t) => { o[key] = t; } });
  return [
    at(d, 'title'), ...(d.condition.trim() ? [at(d, 'condition')] : []),
    ...PARTS.flatMap((p) => d[p]).map((it) => ({ ...at(it, 'text', it.basis), quote: it.quote })),
    ...d.steps.flatMap((s) => [at(s, 'text'), at(s, 'exactly')]),
    ...d.screens.map((s) => at(s, 'shows')),
  ];
}
export const statementsOf = (d) => texts(d).map(({ basis, text }) => ({ basis, text }));

// What the third look does not confirm is cut back. A "said" statement becomes the visitor's own
// words, which are in the conversation by then, so it cannot be wrong. One it skipped is treated
// as not confirmed.
export function applyVerify(d, checks) {
  const out = structuredClone(d);
  const byId = new Map(checks.map((c) => [c.id, c]));
  let cut = 0;
  texts(out).forEach((t, i) => {
    const c = byId.get(i + 1);
    if (c?.supported) return;
    if (t.basis === 'said') t.set(`“${t.quote.replace(/[„“”"]/g, '').trim()}”`);
    else if (c?.fix?.trim()) t.set(c.fix.trim());
    else return;
    cut += 1;
  });
  return { draft: out, cut };
}
