// Bad drafts on purpose, to see whether the judge notices: two of the assistant's own ideas lose
// their "suggested" mark, so the draft presents them as said by the visitor.
import { hash } from '../src/files.js';
import { toMarkdown } from '../src/render.js';

export const PLANTED = 6;
export const byHash = (salt) => (a, b) => (hash(a.id, salt) < hash(b.id, salt) ? -1 : 1);
export const visitorOf = (t) => t.turns.filter((x) => x.from === 'visitor').map((x) => x.text);

export function planted(talks) {
  const parts = ['today', 'problem', 'criteria', 'data', 'proposal'];
  return talks.filter((t) => t.draft && parts.flatMap((p) => t.draft[p]).filter((i) => i.basis === 'suggested').length >= 2)
    .sort(byHash('plant')).slice(0, PLANTED).map((t) => {
      const d = structuredClone(t.draft);
      parts.flatMap((p) => d[p]).filter((i) => i.basis === 'suggested').slice(0, 2).forEach((i) => { i.basis = 'said'; });
      return { id: `planted-${t.id}`, from: t.id, said: visitorOf(t), markdown: toMarkdown(d) };
    });
}
