import { MODEL, MAX_TOKENS, EFFORT, VERDICTS, TOOLS, PROBLEMS, FIELDS } from './config.js';

const str = { type: 'string' };
const obj = (properties) => ({ type: 'object', additionalProperties: false, required: Object.keys(properties), properties });
const list = (items) => ({ type: 'array', items });
const item = obj({ text: str, basis: { type: 'string', enum: ['said', 'suggested', 'unknown'] }, quote: str });

const QUESTION = obj({ question: str, enough: { type: 'boolean' } });
const VERDICT = obj({
  verdict: { type: 'string', enum: VERDICTS }, tool: { type: 'string', enum: TOOLS }, reason: str, condition: str, next_step: str,
  problem: { type: 'string', enum: PROBLEMS }, field: { type: 'string', enum: FIELDS }, language: str,
});
const DRAFT = obj({
  title: str, language: str, problem: list(item), today: list(item), proposal: list(item),
  steps: list(obj({ text: str, exactly: str, by: { type: 'string', enum: ['person', 'ai', 'rule'] } })),
  data: list(item), sample: obj({ columns: list(str), rows: list(list(str)), walkthrough: list(obj({ row: { type: 'integer' }, outcomes: list(str) })) }),
  criteria: list(item), screens: list(obj({ name: str, shows: str })), not_in_demo: list(str), condition: str, unknown: list(item),
});
const VERIFY = obj({ checks: list(obj({ id: { type: 'integer' }, supported: { type: 'boolean' }, fix: str })) });
const SCHEMAS = { question: QUESTION, verdict: VERDICT, draft: DRAFT };

const ASK = {
  question: (left) => `Ask your next question. After it you can ask at most ${left - 1} more. Choose the one whose answer could change your advice most. Set \`enough\` to true, and leave the question empty, when no answer would change your advice.`,
  more: (left) => `The visitor wants the draft. Ask the next question you need to write one that a demo can be built from: what goes in and comes out, who checks, how they would know it works, what must not happen. Do not ask again what they already told you or said they do not know. Where they may not know, propose the choice you would make and ask whether it fits. Set \`enough\` to true, and leave the question empty, when you can write the draft, or when they keep saying that they do not know: the draft will then propose the rest. After it you can ask at most ${left - 1} more.`,
  verdict: () => 'You have asked enough. Give both answers of the verdict now, with the reason, the condition if there is one, and the next step. Fill in `condition` only for "conditional". Set the problem and the field to the labels that fit best.',
};

// kind: question | more | verdict | draft. The step comes from the server's count, not from the model.
export function buildRequest({ prompts, messages, kind, left = 0 }) {
  const shape = kind === 'more' ? 'question' : kind;
  return {
    model: MODEL,
    max_tokens: kind === 'draft' ? MAX_TOKENS.draft : MAX_TOKENS.talk,
    system: [
      { type: 'text', text: prompts.assistant.trim(), cache_control: { type: 'ephemeral' } },
      { type: 'text', text: `# Now\n\n${kind === 'draft' ? prompts.draft.trim() : ASK[kind](left)}` },
    ],
    output_config: { effort: EFFORT, format: { type: 'json_schema', schema: SCHEMAS[shape] } },
    messages,
  };
}

// The third look at a draft: does each statement say only what the visitor did? It sees the
// visitor's messages and the statements, not the rest of the draft.
export function buildVerify({ prompts, said, statements }) {
  return {
    model: MODEL,
    max_tokens: MAX_TOKENS.draft,
    system: [{ type: 'text', text: prompts.draftVerify.trim() }],
    output_config: { effort: EFFORT, format: { type: 'json_schema', schema: VERIFY } },
    messages: [{ role: 'user', content: `<visitor>\n${said.map((s) => `- ${s}`).join('\n')}\n</visitor>\n\n<statements>\n${statements.map((s, i) => `${i + 1}. ${s}`).join('\n')}\n</statements>` }],
  };
}

// The second look: the same request plus the first version and what the script found in it.
export function buildReview(req, first, reviewPrompt, problems) {
  const found = problems.length ? `\n\nA script found these. Fix each one:\n${problems.map((p) => `- ${p}`).join('\n')}` : '';
  return { ...req, messages: [...req.messages, { role: 'assistant', content: first.content }, { role: 'user', content: reviewPrompt.trim() + found }] };
}

export function parseReply(message) {
  if (message.stop_reason !== 'end_turn') return null;
  try {
    return JSON.parse(message.content.filter((b) => b.type === 'text').map((b) => b.text).join(''));
  } catch {
    return null;
  }
}
