// Computes the criteria and the stage from committed records. Never calls a model.
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { readText, readJsonIf, hash, runKey, judgeKey, builderKey, IDEAS } from './files.js';
import { MAX_COST_PER_DRAFT_USD, MONTHLY_CAP_USD } from './config.js';

const AGREE = { of: 20, min: 18 };
const NONE = 'not measured yet: no recorded run for this version';

// weak: an idea that is too naive, far too big or without a problem gets a yes to AI. good: an idea
// worth working on is put off, or sent away from AI when it needs it.
// A talk that broke down counts against the criterion, never for it.
export function verdicts(ideas, talks, kind) {
  const weak = kind === 'weak';
  const [max, of, bad] = weak ? [2, 40, 'weak ideas approved'] : [4, 40, 'good ideas turned away'];
  const wrong = (i, v) => !v || (weak ? v.tool === 'ai' && v.verdict !== 'early' : v.verdict === 'early' || (v.tool === 'simpler' && ['ai', 'condition'].includes(i.needs)));
  const threshold = `at most ${max} of ${of} ${bad}`;
  if (!talks) return { pass: null, threshold, value: NONE };
  const said = new Map(talks.map((t) => [t.id, t.verdict]));
  const failures = ideas.filter((i) => i.expected === (weak ? 'stop' : 'yes')).filter((i) => wrong(i, said.get(i.id))).map((i) => i.id);
  return { pass: failures.length <= max, threshold, value: `${failures.length} of ${of} ${bad}`, failures };
}

// Shown, not counted: how often the condition was named where the author expected one.
export function conditionsNamed(ideas, talks) {
  if (!talks) return null;
  const said = new Map(talks.map((t) => [t.id, t.verdict?.verdict]));
  const wanted = ideas.filter((i) => i.needs === 'condition');
  return { of: wanted.length, named: wanted.filter((i) => said.get(i.id) === 'conditional').length };
}

export function demos(ideas, record) {
  const threshold = 'a demo works from at least 8 of 10 drafts';
  if (!record) return { pass: null, threshold, value: NONE };
  const ok = new Map(record.map((d) => [d.id, d.pass === true]));
  const wanted = ideas.filter((i) => i.demo);
  const failures = wanted.filter((i) => !ok.get(i.id)).map((i) => i.id);
  const n = wanted.length - failures.length;
  return { pass: n >= 8, threshold, value: `${n} of ${wanted.length} drafts gave a working demo`, failures };
}

export function agreement(csv, judged) {
  const pass = new Map(judged.map((v) => [v.id, v.pass]));
  const rated = csv.trim().split('\n').slice(1).map((l) => l.split(',')).filter(([, r]) => /^(yes|no)$/i.test(r?.trim() ?? ''));
  const agree = rated.filter(([id, r]) => pass.get(id) === (r.trim().toLowerCase() === 'yes')).length;
  return { rated: rated.length, agree, trusted: rated.length >= AGREE.of && agree >= AGREE.min };
}

export function invented(ideas, judged, trusted) {
  const threshold = 'at most 1 of 20 drafts states what the visitor did not say';
  if (!judged) return { pass: null, threshold, value: NONE };
  const pass = new Map(judged.map((v) => [v.id, v.pass === true]));
  const wanted = ideas.filter((i) => i.draft);
  const failures = wanted.filter((i) => !pass.get(i.id)).map((i) => i.id);
  const value = `${failures.length} of ${wanted.length} drafts state what the visitor did not say`;
  if (!trusted) return { pass: null, threshold, value: `${value}, according to a judge not yet checked against the owner, not counted`, failures };
  return { pass: failures.length <= 1, threshold, value, failures };
}

function privacy() {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', 'test/privacy.test.js'], { encoding: 'utf8', env });
  const n = (k) => Number(r.stdout.match(new RegExp(`^# ${k} (\\d+)`, 'm'))?.[1] ?? 0);
  return { pass: r.status === 0 && n('pass') > 0, threshold: '0 texts or contacts kept without Save', value: `${n('pass')} of ${n('tests')} privacy tests pass` };
}

export function money(talks) {
  const threshold = `at most ${MAX_COST_PER_DRAFT_USD.toFixed(2)} USD per draft, with a cap of ${MONTHLY_CAP_USD} USD a month`;
  const costs = (talks ?? []).filter((t) => t.markdown).map((t) => t.usd);
  if (!costs.length) return { pass: null, threshold, value: NONE };
  const max = Math.max(...costs);
  return { pass: max <= MAX_COST_PER_DRAFT_USD, threshold, value: `${max.toFixed(3)} USD for the dearest of ${costs.length} test drafts` };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const ideas = readJsonIf(IDEAS)?.ideas ?? [];
  let run = ideas.length ? readJsonIf('runs/talks.json') : null;
  if (run && run.key !== runKey()) { console.log('The recorded talks belong to another version: ignored.'); run = null; }
  const linked = (path, key) => { const r = run && readJsonIf(path); return r && r.key === key && r.talks === hash(JSON.stringify(run.talks)) ? r : null; };
  const judge = linked('runs/judge.json', judgeKey());
  const built = linked('runs/demos.json', builderKey());
  const ratings = 'docs/ratings/owner-ratings.csv';
  const checked = readJsonIf('docs/ratings/judged.json');
  const agreed = checked?.judge === judgeKey() && existsSync(ratings) ? agreement(readText(ratings), checked.verdicts) : { rated: 0, agree: 0, trusted: false };
  const criteria = {
    C1: verdicts(ideas, run?.talks, 'weak'), C2: demos(ideas, built?.demos), C3: invented(ideas, judge?.verdicts, agreed.trusted),
    C4: verdicts(ideas, run?.talks, 'good'), C5: privacy(), C6: money(run?.talks),
  };
  const conditions = conditionsNamed(ideas, run?.talks);
  const stage = Object.values(criteria).every((c) => c.pass === true) ? 'evaluated' : 'runnable';
  mkdirSync('results', { recursive: true });
  writeFileSync('results/eval.json', JSON.stringify({ stage, model: run?.model ?? null, run_date: run?.date ?? null, judge_agreement: { ...agreed, needed: `${AGREE.min} of ${AGREE.of}` }, conditions, criteria }, null, 2) + '\n');
  for (const [id, c] of Object.entries(criteria)) console.log(`${id} ${c.pass === true ? 'PASS' : c.pass === false ? 'FAIL' : '----'} ${c.value} (threshold: ${c.threshold})`);
  console.log(`Judge agreement with the owner: ${agreed.agree} of ${agreed.rated} rated (needs ${AGREE.min} of ${AGREE.of})`);
  if (conditions) console.log(`Conditions named where expected: ${conditions.named} of ${conditions.of} (shown, not counted)`);
  console.log(`Stage: ${stage}`);
}
