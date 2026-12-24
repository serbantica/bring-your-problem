// One step of the conversation: the next question, the verdict or the draft. The live server and
// the recorded runs both use this, so what is tested is what visitors get.
import { MODEL, FIRST_QUESTIONS, MORE_QUESTIONS, MIN_QUESTIONS, MAX_QUESTION_CHARS, MAX_TOKENS } from './config.js';
import { buildRequest, buildReview, buildVerify, parseReply } from './prompt.js';
import { checkDraft, finalDraft, commitments, statementsOf, applyVerify } from './check.js';
import { costUsd, worstCaseUsd } from './cost.js';

// turns: [{ from: 'visitor', text } | { from: 'assistant', kind: 'question' | 'verdict', text }]
// Which step is next follows from the turns alone.
export function nextStep(turns) {
  const at = turns.findIndex((t) => t.kind === 'verdict');
  const asked = (list) => list.filter((t) => t.kind === 'question').length;
  if (at < 0) return asked(turns) < FIRST_QUESTIONS ? { kind: 'question', left: FIRST_QUESTIONS - asked(turns) } : { kind: 'verdict' };
  const more = asked(turns.slice(at));
  return more < MORE_QUESTIONS ? { kind: 'more', left: MORE_QUESTIONS - more } : { kind: 'draft' };
}

const visitorTexts = (turns) => turns.filter((t) => t.from === 'visitor').map((t) => t.text);
const toMessages = (turns) => turns.map((t) => ({ role: t.from === 'visitor' ? 'user' : 'assistant', content: t.text }));

// The most a step can cost: every call at its longest, each one also holding what came before. A
// question may be written twice, and may turn out to be the verdict or the draft instead. One
// answer may have to be asked for again.
export function stepWorstCase(req, kind) {
  const chars = JSON.stringify(req.system).length + JSON.stringify(req.messages).length + 10_000;
  const calls = { question: ['talk', 'talk', 'talk', 'talk', 'talk'], more: ['talk', 'talk', 'draft', 'draft', 'draft', 'draft'], verdict: ['talk', 'talk', 'talk'], draft: ['draft', 'draft', 'draft', 'draft'] }[kind];
  let before = 0;
  return calls.reduce((usd, c) => {
    const one = worstCaseUsd(MODEL, chars + before, MAX_TOKENS[c]);
    before = Math.max(before, 8 * MAX_TOKENS[c]);
    return usd + one;
  }, 0);
}
export const requestFor = ({ prompts, turns, step }) => buildRequest({ prompts, messages: toMessages(turns), ...step });

const SHORTER = 'This message comes from the site. Write that again as one question to the visitor, in one or two short sentences. No verdict, no advice, no summary of what they said.';

export const verdictText = (v) => [v.reason, v.verdict === 'conditional' && v.condition, v.next_step].filter(Boolean).join('\n\n');

// Throws what the model service throws, with the cost so far in `spent`.
export async function run({ ask, prompts, turns, step = nextStep(turns) }) {
  const { kind } = step;
  const said = visitorTexts(turns);
  const req = requestFor({ prompts, turns, step });
  let usd = 0;
  const call = async (r) => {
    try {
      const m = await ask(r);
      usd += costUsd(MODEL, m.usage);
      return m;
    } catch (e) {
      throw Object.assign(e, { spent: usd });
    }
  };
  const unusable = () => { throw Object.assign(new Error('no usable reply'), { status: 502, spent: usd }); };

  // An answer that was cut off or cannot be read is asked for once more.
  const read = async (r) => {
    let m = await call(r);
    if (!parseReply(m)) m = await call(r);
    return { m, reply: parseReply(m) ?? unusable() };
  };

  const { m: first, reply } = await read(req);
  if (kind === 'question' || kind === 'more') {
    const goOn = async () => {
      try {
        const next = await run({ ask, prompts, turns, step: { kind: kind === 'question' ? 'verdict' : 'draft' } });
        return { ...next, usd: usd + next.usd };
      } catch (e) {
        throw Object.assign(e, { spent: usd + (e.spent ?? 0) });
      }
    };
    const asked = FIRST_QUESTIONS - step.left;
    let q = reply.question.trim();
    // Before the verdict at least two questions. The draft may need none.
    if (reply.enough && (kind === 'more' || asked >= MIN_QUESTIONS)) return goOn();
    if (!q || q.length > MAX_QUESTION_CHARS) q = (await read(buildReview(req, first, SHORTER, []))).reply.question.trim();
    if (!q) return goOn();
    if (q.length > 2 * MAX_QUESTION_CHARS || commitments(q).length) unusable();
    return { kind: 'question', text: q, usd };
  }
  if (kind === 'verdict') {
    const found = commitments(verdictText(reply));
    const v = (await read(buildReview(req, first, prompts.verdictReview, found))).reply;
    // A condition that is not written down would reach the visitor as a plain yes.
    if (commitments(verdictText(v)).length || (v.verdict === 'conditional' && !v.condition.trim())) unusable();
    return { kind, text: verdictText(v), verdict: v, before: `${reply.verdict}/${reply.tool}`, usd };
  }
  const second = (await read(buildReview(req, first, prompts.draftReview, checkDraft(reply, said)))).reply;
  const { draft: labelled, relabelled } = finalDraft(second, said);
  const statements = statementsOf(labelled);
  const looked = (await read(buildVerify({ prompts, said, statements }))).reply;
  const { draft, cut } = applyVerify(labelled, looked.checks);
  const blocked = commitments(JSON.stringify(draft));
  if (blocked.length) unusable();
  return { kind, draft, relabelled, cut, before: reply, left: checkDraft(draft, said), usd };
}
