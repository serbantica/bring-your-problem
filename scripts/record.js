// The real assistant talks to simulated visitors, exactly as the live server would, and the
// record is committed. Costs money; run by the "real run" workflow.
import { writeFile, mkdir } from 'node:fs/promises';
import Anthropic from '@anthropic-ai/sdk';
import { MODEL, EFFORT } from '../src/config.js';
import { nextStep, run } from '../src/engine.js';
import { costUsd } from '../src/cost.js';
import { toMarkdown } from '../src/render.js';
import { readText, readJson, prompts as load, runKey, IDEAS } from '../src/files.js';
import { pool } from './pool.js';

const client = new Anthropic({ maxRetries: 4 });
const ask = (r) => client.messages.create(r);
const prompts = load();
const visitorPrompt = readText('prompts/test/visitor.md');
let visitorCost = 0;

async function visitorSays(idea, turns) {
  const m = await ask({
    model: MODEL, max_tokens: 1500, output_config: { effort: EFFORT },
    system: `${visitorPrompt.trim()}\n\n# What you know\n\nYour opening message: ${idea.opening}\n\n${idea.facts}`,
    messages: turns.map((t) => ({ role: t.from === 'visitor' ? 'assistant' : 'user', content: t.text })).slice(1),
  });
  visitorCost += costUsd(MODEL, m.usage);
  const text = m.content.filter((b) => b.type === 'text').map((b) => b.text).join('').trim();
  if (m.stop_reason !== 'end_turn' || !text) throw new Error(`visitor: ${m.stop_reason}`);
  return text;
}

const talks = await pool(readJson(IDEAS).ideas, 8, async (idea) => {
  const turns = [{ from: 'visitor', text: idea.opening }];
  const rec = { id: idea.id, turns, usd: 0 };
  try {
    for (;;) {
      const step = nextStep(turns);
      const r = await run({ ask, prompts, turns, step });
      rec.usd += r.usd;
      if (r.kind === 'draft') {
        Object.assign(rec, { draft: r.draft, markdown: toMarkdown(r.draft), first_draft: r.before, relabelled: r.relabelled, cut: r.cut, left: r.left });
        break;
      }
      turns.push({ from: 'assistant', kind: r.kind, text: r.text });
      if (r.kind === 'verdict') {
        Object.assign(rec, { verdict: r.verdict, first_verdict: r.before });
        if (!idea.draft) break;
        turns.push({ from: 'visitor', text: 'Yes, write the draft with me.' });
      } else turns.push({ from: 'visitor', text: await visitorSays(idea, turns) });
    }
  } catch (e) {
    rec.usd += e.spent ?? 0;
    rec.error = `${e.status ?? ''} ${e.name}: ${e.message}`.trim().slice(0, 200);
  }
  return rec;
});
// A run the model service refused (spending limit, wrong key, outage) measures nothing: no record.
const refused = talks.filter((t) => /^\d{3} /.test(t.error ?? ''));
if (refused.length > talks.length / 10) {
  console.error(`::error::No record written: the model service refused ${refused.length} of ${talks.length} talks. First answer: ${refused[0].error}`);
  process.exit(1);
}
const cost = talks.reduce((s, t) => s + t.usd, 0);
await mkdir('runs', { recursive: true });
await writeFile('runs/talks.json', JSON.stringify({ model: MODEL, date: new Date().toISOString().slice(0, 10), key: runKey(), cost_usd: cost, visitor_cost_usd: visitorCost, talks }, null, 1) + '\n');
console.log(`${talks.length} talks, ${talks.filter((t) => t.error).length} errors, ${talks.filter((t) => t.markdown).length} drafts, ${talks.filter((t) => t.verdict && `${t.verdict.verdict}/${t.verdict.tool}` !== t.first_verdict).length} verdicts changed by the second look, ${cost.toFixed(3)} + ${visitorCost.toFixed(3)} USD`);
