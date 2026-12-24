// One step of the conversation: the next question, the verdict or the draft. The live server and
// the recorded runs both use this, so what is tested is what visitors get.
import { MODEL, FIRST_QUESTIONS, MORE_QUESTIONS } from './config.js';
import { buildRequest, buildReview, parseReply } from './prompt.js';
import { checkDraft, finalDraft, commitments } from './check.js';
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
const callsFor = (kind) => (kind === 'verdict' || kind === 'draft' ? 2 : 1);

// The most a step can cost: the second call also holds the first one's output.
export function stepWorstCase(req, kind) {
  const chars = JSON.stringify(req.system).length + JSON.stringify(req.messages).length;
  return worstCaseUsd(MODEL, chars, req.max_tokens) + (callsFor(kind) === 2 ? worstCaseUsd(MODEL, chars + 8 * req.max_tokens, req.max_tokens) : 0);
}
export const requestFor = ({ prompts, turns, step }) => buildRequest({ prompts, messages: toMessages(turns), ...step });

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

  const first = await call(req);
  const reply = parseReply(first) ?? unusable();
  if (kind === 'question' || kind === 'more') {
    if (!reply.question.trim() || commitments(reply.question).length) unusable();
    return { kind: 'question', text: reply.question.trim(), usd };
  }
  if (kind === 'verdict') {
    const found = commitments(verdictText(reply));
    const v = parseReply(await call(buildReview(req, first, prompts.verdictReview, found))) ?? unusable();
    // A condition that is not written down would reach the visitor as a plain yes.
    if (commitments(verdictText(v)).length || (v.verdict === 'conditional' && !v.condition.trim())) unusable();
    return { kind, text: verdictText(v), verdict: v, before: `${reply.verdict}/${reply.tool}`, usd };
  }
  const second = parseReply(await call(buildReview(req, first, prompts.draftReview, checkDraft(reply, said)))) ?? unusable();
  const { draft, relabelled, blocked } = finalDraft(second, said);
  if (blocked.length) unusable();
  return { kind, draft, relabelled, before: reply, left: checkDraft(draft, said), usd };
}
