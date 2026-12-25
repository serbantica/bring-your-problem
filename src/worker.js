// Cloudflare entry point: connects the handler to the model, the counts, the shelf and the inbox.
// No console output anywhere, and logs are off in wrangler.jsonc: a log line would be a record.
import Anthropic from '@anthropic-ai/sdk';
import { DurableObject } from 'cloudflare:workers';
import { handle } from './handler.js';
import { Ledger } from './ledger.js';
import { Shelf } from './shelf.js';
import { noteFor } from './inbox.js';
import assistant from '../prompts/assistant.md';
import verdictReview from '../prompts/verdict-review.md';
import draft from '../prompts/draft.md';
import draftReview from '../prompts/draft-review.md';
import draftVerify from '../prompts/draft-verify.md';
import discovery from '../prompts/discovery.md';
import discoveryReview from '../prompts/discovery-review.md';

// One instance, so the cap is exact even when several visitors write at once.
export class StoreObject extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.parts = { ledger: new Ledger(ctx.storage), shelf: new Shelf(ctx.storage) };
    this.queue = Promise.resolve();
  }
  run(part, method, arg) {
    const result = this.queue.then(async () => {
      const r = await this.parts[part][method](arg);
      if (method === 'save' && (await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(r.delete_on);
      return r;
    });
    this.queue = result.catch(() => {});
    return result;
  }
  // Cloudflare calls this when the oldest saved draft is due.
  async alarm() {
    const next = await this.parts.shelf.sweep();
    if (next !== null) await this.ctx.storage.setAlarm(next);
  }
}

async function signer(secret) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return async (text) => btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(text)))));
}

async function notify(env, note) {
  const res = await fetch(`https://api.github.com/repos/${env.INBOX_REPO}/issues`, {
    method: 'POST',
    headers: { authorization: `Bearer ${env.INBOX_TOKEN}`, accept: 'application/vnd.github+json', 'user-agent': 'bring-your-problem' },
    body: JSON.stringify(noteFor(note, env.PAGE)),
  });
  if (!res.ok) throw new Error(`inbox ${res.status}`);
}

export default {
  async fetch(request, env) {
    const stub = env.STORE.get(env.STORE.idFromName('store'));
    const remote = (part, methods) => Object.fromEntries(methods.map((m) => [m, (a) => stub.run(part, m, a)]));
    return handle(request, {
      origin: env.SITE_ORIGIN,
      prompts: { assistant, verdictReview, draft, draftReview, draftVerify, discovery, discoveryReview },
      ledger: remote('ledger', ['reserve', 'settle', 'takeSaveSlot', 'stats']),
      shelf: remote('shelf', ['save', 'read', 'answer', 'forget']),
      sign: await signer(env.SIGNING_KEY),
      notify: (note) => notify(env, note),
      // The address is used only as a counter key in Cloudflare's own memory; it is not stored here.
      allow: async (req) => (await env.LIMITER.limit({ key: req.headers.get('cf-connecting-ip') ?? 'unknown' })).success,
      ask: (req) => new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, maxRetries: 1, timeout: 90_000 }).messages.create(req),
    });
  },
};
