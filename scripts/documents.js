// Writes the meeting documents for the test drafts already recorded in runs/talks.json, exactly as
// the live server would. Costs money; run by the "real run" workflow.
import { writeFile, mkdir } from 'node:fs/promises';
import Anthropic from '@anthropic-ai/sdk';
import { runDiscovery } from '../src/discovery.js';
import { readJson, prompts as load, runKey, documentKey, hash, IDEAS } from '../src/files.js';
import { toMarkdown } from '../page/document.js';
import { pool } from './pool.js';

const client = new Anthropic({ maxRetries: 4 });
const prompts = load();
const run = readJson('runs/talks.json');
if (run.key !== runKey()) throw new Error('runs/talks.json belongs to another version: record the talks first');
const wanted = new Set(readJson(IDEAS).ideas.filter((i) => i.demo).map((i) => i.id));

const documents = await pool(run.talks.filter((t) => wanted.has(t.id) && t.markdown), 5, async (t) => {
  try {
    const said = t.turns.filter((x) => x.from === 'visitor').map((x) => x.text);
    return { id: t.id, ...(await runDiscovery({ ask: (r) => client.messages.create(r), prompts, said, brief: t.markdown })) };
  } catch (e) {
    return { id: t.id, usd: e.spent ?? 0, error: `${e.status ?? ''} ${e.name}: ${e.message}`.trim().slice(0, 200) };
  }
});
if (!documents.length || documents.every((d) => d.error)) {
  console.error(`::error::No record written. First answer: ${documents[0]?.error}`);
  process.exit(1);
}
const cost = documents.reduce((s, d) => s + d.usd, 0);
await writeFile('runs/documents.json', JSON.stringify({ date: new Date().toISOString().slice(0, 10), key: documentKey(), talks: hash(JSON.stringify(run.talks)), cost_usd: cost, documents }, null, 1) + '\n');
await mkdir('runs/documents', { recursive: true });
for (const d of documents) if (d.kit) await writeFile(`runs/documents/${d.id}.md`, toMarkdown(d.kit, d.answers));
// Empty, for the owner: yes = would take it to a client unchanged. The header ties it to this record.
await writeFile('docs/ratings/document-ratings.csv', `id,usable,${hash(JSON.stringify(documents))}\n${documents.map((d) => `${d.id},,`).join('\n')}\n`);
console.log(`${documents.filter((d) => d.kit).length} documents, ${documents.filter((d) => d.error).length} errors, ${documents.reduce((s, d) => s + (d.marked ?? 0), 0)} figures marked, ${documents.reduce((s, d) => s + (d.dropped ?? 0), 0)} facts dropped, ${cost.toFixed(3)} USD`);
