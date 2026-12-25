// The server's logic, without anything specific to Cloudflare or to the model's SDK, so the
// tests run it whole. deps: { ask, ledger, shelf, notify, allow, sign, prompts, origin }
import { FIRST_QUESTIONS, MORE_QUESTIONS, MAX_ANSWER_CHARS, MAX_CONTACT_CHARS } from './config.js';
import { nextStep, requestFor, stepWorstCase, run } from './engine.js';
import { toMarkdown } from './render.js';
import { buildDiscovery, discoveryWorstCase, runDiscovery, cleanAnswers } from './discovery.js';

const isText = (v, max) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;
const MAX_TURNS = 2 * (FIRST_QUESTIONS + MORE_QUESTIONS) + 3;

// The conversation lives in the visitor's browser and is sent back at each step. The assistant's
// turns carry a signature, so nobody can invent them and skip the questions or the verdict.
async function readTurns(turns, sign) {
  if (!Array.isArray(turns) || turns.length % 2 === 0 || turns.length > MAX_TURNS) return null;
  const out = [];
  let before = '';
  for (const [i, t] of turns.entries()) {
    if (i % 2 === 0) {
      if (!isText(t?.text, MAX_ANSWER_CHARS)) return null;
      out.push({ from: 'visitor', text: t.text });
      before = JSON.stringify([before, t.text]);
    } else {
      if (!isText(t?.text, 8000) || !['question', 'verdict'].includes(t.kind)) return null;
      before = JSON.stringify([before, t.kind, t.text]);
      if (t.sig !== (await sign(before))) return null;
      before = t.sig;
      out.push({ from: 'assistant', kind: t.kind, text: t.text });
    }
  }
  return { turns: out, before };
}

export async function handle(request, deps) {
  const headers = {
    'access-control-allow-origin': deps.origin,
    'access-control-allow-methods': 'GET, POST, OPTIONS',
    'access-control-allow-headers': 'content-type',
    'cache-control': 'no-store',
    vary: 'origin',
  };
  const reply = (status, body) => Response.json(body, { status, headers });
  const { pathname } = new URL(request.url);
  const routes = { '/step': step, '/discovery': discovery, '/save': save, '/answers': answers, '/draft': read, '/forget': forget };

  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (request.method === 'GET' && pathname === '/stats') return reply(200, await deps.ledger.stats());
  if (request.method !== 'POST' || !Object.hasOwn(routes, pathname)) return reply(404, { error: 'not found' });
  if (request.headers.get('origin') !== deps.origin) return reply(403, { error: 'origin' });
  if (!(await deps.allow(request))) return reply(429, { error: 'slow down' });
  let body;
  try { body = await request.json(); } catch { return reply(400, { error: 'json' }); }
  return routes[pathname](body, deps, reply);
}

async function step(body, deps, reply) {
  const talk = await readTurns(body?.turns, deps.sign);
  if (!talk) return reply(400, { error: 'conversation' });
  const { turns, before } = talk;
  const next = nextStep(turns);
  const held = stepWorstCase(requestFor({ prompts: deps.prompts, turns, step: next }), next.kind);
  const slot = await deps.ledger.reserve(held);
  if (!slot.ok) return reply(200, { closed: true });

  let r;
  try {
    r = await run({ ask: deps.ask, prompts: deps.prompts, turns, step: next });
  } catch (e) {
    // The service refused the call: only what came before it was spent. No reply at all: assume the worst.
    await deps.ledger.settle({ key: slot.key, held, spent: e?.status ? e.spent : held });
    return reply(502, { error: 'model' });
  }
  await deps.ledger.settle({ key: slot.key, held, spent: r.usd, step: (turns.length + 1) / 2, verdict: r.verdict, draft: r.kind === 'draft' });
  if (r.kind === 'draft') {
    const markdown = toMarkdown(r.draft);
    return reply(200, { kind: 'draft', markdown, sig: await deps.sign(JSON.stringify(['draft', markdown])) });
  }
  return reply(200, {
    kind: r.kind, text: r.text, sig: await deps.sign(JSON.stringify([before, r.kind, r.text])),
    ...(r.verdict ? { verdict: r.verdict.verdict, tool: r.verdict.tool } : { left: next.left - 1 }),
  });
}

// The document for the first meeting, from a conversation and a draft that were both written here.
async function discovery(body, deps, reply) {
  const talk = await readTurns(body?.turns, deps.sign);
  if (!talk || !(await isOurDraft(body, deps))) return reply(400, { error: 'conversation' });
  const said = talk.turns.filter((t) => t.from === 'visitor').map((t) => t.text);
  const given = { prompts: deps.prompts, said, brief: body.markdown };
  const held = discoveryWorstCase(buildDiscovery(given));
  const slot = await deps.ledger.reserve(held);
  if (!slot.ok) return reply(200, { closed: true });
  let r;
  try {
    r = await runDiscovery({ ask: deps.ask, ...given });
  } catch (e) {
    await deps.ledger.settle({ key: slot.key, held, spent: e?.status ? e.spent : held });
    return reply(502, { error: 'model' });
  }
  await deps.ledger.settle({ key: slot.key, held, spent: r.usd });
  return reply(200, { kit: r.kit, answers: r.answers, sig: await deps.sign(JSON.stringify(['kit', r.kit])) });
}

const isOurDraft = async (body, deps) => isText(body?.markdown, 60_000) && body.sig === (await deps.sign(JSON.stringify(['draft', body.markdown])));

async function save(body, deps, reply) {
  // The page sends this only from the Save button, under the draft and the notice.
  if (body?.save !== true) return reply(400, { error: 'not saved by the visitor' });
  if (!(await isOurDraft(body, deps))) return reply(400, { error: 'draft' });
  if (body.kit && body.kitSig !== (await deps.sign(JSON.stringify(['kit', body.kit])))) return reply(400, { error: 'document' });
  if (body.contact !== undefined && body.contact !== '' && !isText(body.contact, MAX_CONTACT_CHARS)) return reply(400, { error: 'contact' });
  if (!(await deps.ledger.takeSaveSlot()).ok) return reply(429, { error: 'full' });
  const s = await deps.shelf.save({ markdown: body.markdown, ...(body.kit ? { kit: body.kit, answers: cleanAnswers(body.kit, body.answers) } : {}), contact: body.contact?.trim() || null });
  let told = true;
  // The visitor's draft is safe whatever happens here; the owner only misses the note.
  try { await deps.notify({ owner: s.owner, delete_on: s.delete_on }); } catch { told = false; }
  return reply(200, { id: s.visitor, link_until: s.link_until, delete_on: s.delete_on, told });
}

// Answers added later, to a document that was saved. Only from the Save button of that page.
async function answers(body, deps, reply) {
  if (body?.save !== true) return reply(400, { error: 'not saved by the visitor' });
  return (await deps.shelf.answer({ id: body.id, answers: body.answers })) ? reply(200, { ok: true }) : reply(404, { error: 'gone' });
}

async function read(body, deps, reply) {
  const d = await deps.shelf.read(body?.id);
  return d ? reply(200, d) : reply(404, { error: 'gone' });
}

async function forget(body, deps, reply) {
  return (await deps.shelf.forget(body?.id)) ? reply(200, { ok: true }) : reply(404, { error: 'gone' });
}
