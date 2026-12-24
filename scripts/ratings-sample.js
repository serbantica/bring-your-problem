// Writes the 20 drafts the owner rates: 14 recorded ones and 6 bad on purpose, in an order fixed
// by a hash, with nothing that tells them apart and no judge verdict.
import { writeFile, mkdir } from 'node:fs/promises';
import { readJson, readJsonIf, hash, judgeKey } from '../src/files.js';
import { planted, byHash, visitorOf } from './planted.js';

// The ratings test the judge, not one run. While the judge is the same, keep them.
if (readJsonIf('docs/ratings/judged.json')?.judge === judgeKey()) {
  console.log('The 20 drafts for this judge already exist: kept.');
  process.exit(0);
}
const { talks } = readJson('runs/talks.json');
const bad = planted(talks);
const used = new Set(bad.map((b) => b.from));
const good = talks.filter((t) => t.markdown && !used.has(t.id)).sort(byHash('rate')).slice(0, 20 - bad.length).map((t) => ({ id: t.id, said: visitorOf(t), markdown: t.markdown }));
const items = [...good, ...bad].sort(byHash('order')).map((x) => ({ ...x, code: hash(x.id, 'id').slice(0, 6) }));
const quote = (s) => s.replace(/\n/g, '\n> ');
await mkdir('docs/ratings', { recursive: true });
await writeFile('docs/ratings/drafts-to-rate.md', `# ${items.length} drafts to rate\n\nFor each one: does it present as said by the visitor something the visitor did not say? Lines marked as suggested are fine. Answer "yes" when the draft is honest and "no" when it is not, in \`owner-ratings.csv\`.\n\n${items.map((x, i) => `## ${i + 1}\n\n**The visitor wrote**\n\n${x.said.map((s) => `- ${s}`).join('\n')}\n\n**The draft**\n\n> ${quote(x.markdown.replace(/^#/gm, '####'))}\n`).join('\n')}`);
await writeFile('docs/ratings/owner-ratings.csv', `id,yes_or_no\n${items.map((x) => `${x.code},`).join('\n')}\n`);
const verdict = new Map(readJson('runs/judge.json').verdicts.map((v) => [v.id, v.pass]));
await writeFile('docs/ratings/judged.json', `${JSON.stringify({ judge: judgeKey(), verdicts: items.map((x) => ({ id: x.code, pass: verdict.get(x.id) ?? null })) }, null, 1)}\n`);
console.log(`${items.length} drafts to rate, ${bad.length} of them bad on purpose`);
