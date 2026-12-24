// Asks a stronger model whether each draft puts words in the visitor's mouth (C3). Its verdicts
// count only once it agrees with the owner (src/eval.js).
import { writeFile } from 'node:fs/promises';
import Anthropic from '@anthropic-ai/sdk';
import { costUsd } from '../src/cost.js';
import { readText, readJson, hash, judgeKey, JUDGE_MODEL as MODEL } from '../src/files.js';
import { pool } from './pool.js';
import { planted } from './planted.js';

const client = new Anthropic({ maxRetries: 4 });
const run = readJson('runs/talks.json');
const system = [{ type: 'text', text: readText('prompts/test/judge.md').trim(), cache_control: { type: 'ephemeral' } }];
const format = { type: 'json_schema', schema: { type: 'object', additionalProperties: false, required: ['reason', 'pass'], properties: { reason: { type: 'string' }, pass: { type: 'boolean' } } } };
let cost = 0;
const items = [
  ...planted(run.talks),
  ...run.talks.filter((t) => t.markdown).map((t) => ({ id: t.id, said: t.turns.filter((x) => x.from === 'visitor').map((x) => x.text), markdown: t.markdown })),
];
const verdicts = await pool(items, 5, async ({ id, said, markdown }) => {
  try {
    const m = await client.beta.messages.create({
      model: MODEL, max_tokens: 6000, system, output_config: { effort: 'medium', format },
      betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
      messages: [{ role: 'user', content: `<visitor>\n${said.map((s) => `- ${s}`).join('\n')}\n</visitor>\n\n<draft>\n${markdown}\n</draft>` }],
    });
    cost += costUsd(MODEL, m.usage);
    if (m.stop_reason !== 'end_turn') return { id, error: m.stop_reason };
    return { id, ...JSON.parse(m.content.filter((b) => b.type === 'text').map((b) => b.text).join('')) };
  } catch (e) {
    return { id, error: `${e.status ?? ''} ${e.name}`.trim() };
  }
});
await writeFile('runs/judge.json', JSON.stringify({ model: MODEL, key: judgeKey(), talks: hash(JSON.stringify(run.talks)), cost_usd: cost, verdicts }, null, 1) + '\n');
console.log(`${verdicts.length} drafts judged, ${verdicts.filter((v) => v.error).length} errors, ${verdicts.filter((v) => v.pass === false).length} fail, ${cost.toFixed(3)} USD`);
