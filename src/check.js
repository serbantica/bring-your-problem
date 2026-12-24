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
  out.sample.rows = out.sample.rows.filter((r) => r.length === out.sample.columns.length);
  return { draft: out, relabelled, blocked: commitments(JSON.stringify(out)) };
}
