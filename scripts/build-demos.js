// A coding agent builds a demo from each of ten drafts, with nothing but the draft (C2). Then a
// real browser opens the demo and runs it. The browser decides, not the agent.
import { writeFile, mkdir } from 'node:fs/promises';
import Anthropic from '@anthropic-ai/sdk';
import { chromium } from 'playwright';
import { costUsd } from '../src/cost.js';
import { readText, readJson, hash, builderKey, IDEAS, BUILDER_MODEL as MODEL } from '../src/files.js';
import { pool } from './pool.js';

// Every sample value on the page, every row through every step, no errors, no question left.
export async function tryDemo(browser, html, draft) {
  const context = await browser.newContext({ offline: true });
  const page = await context.newPage();
  const problems = [];
  page.on('pageerror', (e) => problems.push(`page error: ${e.message.slice(0, 120)}`));
  try {
    await page.setContent(html, { timeout: 10_000 });
    const out = await Promise.race([
      page.evaluate(async () => (typeof window.runDemo === 'function' ? JSON.parse(JSON.stringify(await window.runDemo())) : null)),
      new Promise((_, no) => setTimeout(() => no(new Error('runDemo did not finish')), 30_000)),
    ]);
    if (!out) problems.push('no runDemo');
    const rows = out?.rows ?? [];
    if (out && rows.length !== draft.sample.rows.length) problems.push(`${rows.length} rows run, the draft has ${draft.sample.rows.length}`);
    for (const r of rows) {
      const ok = new Set((r.steps ?? []).filter((s) => s.ok === true).map((s) => s.step));
      const lost = draft.steps.map((_, i) => i + 1).filter((n) => !ok.has(n));
      if (lost.length) problems.push(`row ${r.row}: steps ${lost.join(', ')} not done`);
    }
    const flat = (s) => s.replace(/\s+/g, ' ').toLowerCase();
    // Fields count too: a sample text often sits in one.
    const seen = flat(await page.evaluate(() => `${document.body.textContent} ${[...document.querySelectorAll('input,textarea,select')].map((e) => e.value).join(' ')}`));
    const absent = draft.sample.rows.filter((r) => !r[0] || !seen.includes(flat(r[0]).trim())).length;
    if (absent) problems.push(`${absent} sample rows are not on the page`);
  } catch (e) {
    problems.push(String(e.message).slice(0, 160));
  }
  await context.close();
  return problems;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const client = new Anthropic({ maxRetries: 4 });
  const run = readJson('runs/talks.json');
  const wanted = new Set(readJson(IDEAS).ideas.filter((i) => i.demo).map((i) => i.id));
  const format = { type: 'json_schema', schema: { type: 'object', additionalProperties: false, required: ['html', 'missing'], properties: { html: { type: 'string' }, missing: { type: 'array', items: { type: 'string' } } } } };
  const browser = await chromium.launch();
  let cost = 0;
  await mkdir('runs/demos', { recursive: true });
  const demos = await pool(run.talks.filter((t) => wanted.has(t.id)), 5, async (t) => {
    if (!t.markdown) return { id: t.id, pass: false, problems: ['no draft'] };
    try {
      const stream = client.beta.messages.stream({
        model: MODEL, max_tokens: 40_000, output_config: { effort: 'medium', format }, system: readText('prompts/test/builder.md').trim(),
        betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
        messages: [{ role: 'user', content: t.markdown }],
      });
      const m = await stream.finalMessage();
      cost += costUsd(MODEL, m.usage);
      if (m.stop_reason !== 'end_turn') return { id: t.id, pass: false, problems: [`builder: ${m.stop_reason}`] };
      const { html, missing } = JSON.parse(m.content.filter((b) => b.type === 'text').map((b) => b.text).join(''));
      await writeFile(`runs/demos/${t.id}.html`, html);
      const problems = await tryDemo(browser, html, t.draft);
      return { id: t.id, pass: !missing.length && !problems.length, missing, problems };
    } catch (e) {
      return { id: t.id, pass: false, problems: [`${e.status ?? ''} ${e.name}: ${e.message}`.slice(0, 160)] };
    }
  });
  await browser.close();
  await writeFile('runs/demos.json', JSON.stringify({ model: MODEL, key: builderKey(), talks: hash(JSON.stringify(run.talks)), cost_usd: cost, demos }, null, 1) + '\n');
  console.log(`${demos.length} demos, ${demos.filter((d) => d.pass).length} work, ${cost.toFixed(3)} USD`);
}
